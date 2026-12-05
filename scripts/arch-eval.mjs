import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const MAX_LINES = 300;
const UI_OVERLAY_ALLOWLIST = new Set(['src/ui/shared/Modal.tsx']);
const UI_LEAFLET_ALLOWLIST = new Set(['src/ui/map/ParkMap.tsx']);
const SYNC_INTERNAL_ALLOWLIST = new Set([
  'src/state/sync/syncStores.ts',
  'src/state/actions/syncBootstrap.ts',
]);

function collectTsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      results.push(full);
    }
  }
  return results.sort();
}

function toRel(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join('/');
}

function getLayer(relPath) {
  if (relPath.startsWith('src/domain/')) return 'domain';
  if (relPath.startsWith('src/services/')) return 'services';
  if (relPath.startsWith('src/state/sync/')) return 'state/sync';
  if (relPath.startsWith('src/state/ui/')) return 'state/ui';
  if (relPath.startsWith('src/state/actions/')) return 'state/actions';
  if (relPath.startsWith('src/ui/')) return 'ui';
  return 'other';
}

function resolveImportTarget(fromAbs, spec) {
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromAbs), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
      return toRel(cand);
    }
  }
  return null;
}

function extractImports(content) {
  const specs = [];
  const staticRe = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const dynamicRe = /import\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const re of [staticRe, dynamicRe]) {
    let m;
    while ((m = re.exec(content)) !== null) {
      specs.push(m[1]);
    }
  }
  return specs;
}

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function checkEscapeHatches(relPath, content, errors) {
  const rules = [
    { re: /\bas\s+any\b/g, msg: 'Forbidden `as any` escape hatch' },
    { re: /@ts-ignore/g, msg: 'Forbidden `@ts-ignore` suppression' },
    { re: /@ts-expect-error/g, msg: 'Forbidden `@ts-expect-error` suppression' },
    { re: /eslint-disable/g, msg: 'Forbidden `eslint-disable` suppression' },
    { re: /oxlint-disable/g, msg: 'Forbidden `oxlint-disable` suppression' },
  ];
  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    for (const rule of rules) {
      if (rule.re.test(line)) {
        errors.push(`${relPath}:${idx + 1}: ${rule.msg}`);
      }
      rule.re.lastIndex = 0;
    }
  });
}

function checkLayerImports(relPath, layer, spec, resolvedRel, errors) {
  const isPkg = (prefix) => spec === prefix || spec.startsWith(`${prefix}/`);
  const targetLayer = resolvedRel ? getLayer(resolvedRel) : null;

  if (layer === 'domain') {
    if (targetLayer && ['services', 'state/sync', 'state/ui', 'state/actions', 'ui'].includes(targetLayer)) {
      errors.push(`${relPath}: domain/ cannot import ${resolvedRel}`);
    }
    for (const pkg of ['react', 'firebase', 'leaflet', 'zustand']) {
      if (isPkg(pkg)) errors.push(`${relPath}: domain/ cannot import external package '${spec}'`);
    }
  } else if (layer === 'services') {
    if (targetLayer && ['state/sync', 'state/ui', 'state/actions', 'ui'].includes(targetLayer)) {
      errors.push(`${relPath}: services/ cannot import ${resolvedRel}`);
    }
    if (isPkg('react')) errors.push(`${relPath}: services/ cannot import '${spec}'`);
  } else if (layer === 'state/sync') {
    if (targetLayer && ['services', 'ui'].includes(targetLayer)) {
      errors.push(`${relPath}: state/sync/ cannot import ${resolvedRel}`);
    }
    for (const pkg of ['react', 'firebase']) {
      if (isPkg(pkg)) errors.push(`${relPath}: state/sync/ cannot import '${spec}'`);
    }
  } else if (layer === 'state/ui') {
    if (targetLayer && ['state/sync', 'services', 'ui'].includes(targetLayer)) {
      errors.push(`${relPath}: state/ui/ cannot import ${resolvedRel}`);
    }
    if (isPkg('firebase')) errors.push(`${relPath}: state/ui/ cannot import '${spec}'`);
  } else if (layer === 'state/actions') {
    if (targetLayer === 'ui') {
      errors.push(`${relPath}: state/actions/ cannot import ${resolvedRel}`);
    }
    if (isPkg('firebase')) errors.push(`${relPath}: state/actions/ cannot import '${spec}'`);
  } else if (layer === 'ui') {
    if (targetLayer === 'services') {
      errors.push(`${relPath}: ui/ cannot import ${resolvedRel} (route writes through state/actions/)`);
    }
    if (isPkg('firebase')) errors.push(`${relPath}: ui/ cannot import '${spec}'`);
    if (isPkg('leaflet') && !UI_LEAFLET_ALLOWLIST.has(relPath)) {
      errors.push(`${relPath}: leaflet may only be imported inside allowlisted map adapter`);
    }
  }
}

function checkUiPatterns(relPath, content, errors) {
  const codeOnly = stripComments(content);
  const lines = codeOnly.split('\n');
  const allowFixed = UI_OVERLAY_ALLOWLIST.has(relPath);

  lines.forEach((line, idx) => {
    const ln = idx + 1;
    if (/\bfetch\s*\(/.test(line)) {
      errors.push(`${relPath}:${ln}: ui/ cannot call fetch() directly`);
    }
    if (/\basync\b/.test(line) || /\bawait\b/.test(line)) {
      errors.push(`${relPath}:${ln}: ui/ must stay synchronous (no async/await)`);
    }
    if (/z-\[/.test(line)) {
      errors.push(`${relPath}:${ln}: arbitrary z-[...] banned (use z-10/z-20/z-30 ladder)`);
    }
    if (/!important/.test(line)) {
      errors.push(`${relPath}:${ln}: !important banned`);
    }
    if (/\bpb-20\b/.test(line)) {
      errors.push(`${relPath}:${ln}: pb-20 spacing hack banned (use CSS Grid rows)`);
    }
    if (!allowFixed) {
      if (/position\s*:\s*['"]fixed['"]/.test(line)) {
        errors.push(`${relPath}:${ln}: inline position:'fixed' banned outside allowlisted modals`);
      }
      if (/['"`\s]fixed['"`\s]/.test(line) && /(className|cn\(|clsx)/.test(line)) {
        errors.push(`${relPath}:${ln}: Tailwind 'fixed' positioning banned outside allowlisted modals`);
      }
    }
  });
}

function detectCycles(graph, errors) {
  const state = new Map(); // 0=unvisited, 1=visiting, 2=done
  const stack = [];

  function dfs(node) {
    state.set(node, 1);
    stack.push(node);
    for (const next of graph.get(node) || []) {
      const nextState = state.get(next) || 0;
      if (nextState === 1) {
        const cycleStart = stack.indexOf(next);
        const cycle = [...stack.slice(cycleStart), next].join(' -> ');
        errors.push(`Circular dependency detected: ${cycle}`);
      } else if (nextState === 0 && graph.has(next)) {
        dfs(next);
      }
    }
    stack.pop();
    state.set(node, 2);
  }

  for (const node of graph.keys()) {
    if ((state.get(node) || 0) === 0) dfs(node);
  }
}

function main() {
  const files = collectTsFiles(SRC_DIR);
  const errors = [];
  const graph = new Map();

  for (const absPath of files) {
    const relPath = toRel(absPath);
    const layer = getLayer(relPath);
    const content = fs.readFileSync(absPath, 'utf8');
    const lineCount = content.split('\n').length;

    if (lineCount > MAX_LINES) {
      errors.push(`${relPath}: ${lineCount} lines exceeds max ${MAX_LINES} lines`);
    }

    checkEscapeHatches(relPath, content, errors);

    if (!SYNC_INTERNAL_ALLOWLIST.has(relPath)) {
      const codeLines = stripComments(content).split('\n');
      codeLines.forEach((line, idx) => {
        if (/\bsyncInternal\b/.test(line)) {
          errors.push(
            `${relPath}:${idx + 1}: syncInternal may only be referenced in syncStores.ts and syncBootstrap.ts`
          );
        }
      });
    }

    const edges = [];
    for (const spec of extractImports(content)) {
      const resolvedRel = resolveImportTarget(absPath, spec);
      if (resolvedRel && /\.(ts|tsx)$/.test(resolvedRel)) {
        edges.push(resolvedRel);
      }
      checkLayerImports(relPath, layer, spec, resolvedRel, errors);
    }
    graph.set(relPath, edges);

    if (layer === 'ui') {
      checkUiPatterns(relPath, content, errors);
    }
  }

  detectCycles(graph, errors);

  if (errors.length > 0) {
    console.error(`arch-eval failed with ${errors.length} violation(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(`arch-eval passed on ${files.length} TS/TSX file(s).`);
}

main();
