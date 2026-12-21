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

function collectFiles(dir, extRe) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      results.push(...collectFiles(full, extRe));
    } else if (entry.isFile() && extRe.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      results.push(full);
    }
  }
  return results.sort();
}

function toRel(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join('/');
}

function getLayer(relPath) {
  if (relPath === 'src/App.tsx') return 'ui';
  if (relPath === 'src/main.tsx') return 'entry';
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

function lineNumberAt(text, index) {
  return text.slice(0, index).split('\n').length;
}

function extractClassNameBlocks(codeOnly) {
  const blocks = [];
  const re = /\bclassName\s*=\s*/g;
  let match;
  while ((match = re.exec(codeOnly)) !== null) {
    let idx = match.index + match[0].length;
    const ch = codeOnly[idx];
    if (ch === '"' || ch === "'") {
      const start = idx;
      idx += 1;
      while (idx < codeOnly.length && codeOnly[idx] !== ch) {
        if (codeOnly[idx] === '\\') idx += 2;
        else idx += 1;
      }
      blocks.push({ line: lineNumberAt(codeOnly, start), text: codeOnly.slice(start, idx + 1) });
    } else if (ch === '{') {
      const start = idx;
      let depth = 1;
      let quote = null;
      idx += 1;
      while (idx < codeOnly.length && depth > 0) {
        const cur = codeOnly[idx];
        if (cur === '\\') {
          idx += 2;
          continue;
        }
        if (quote) {
          if (cur === quote) quote = null;
        } else if (cur === '"' || cur === "'" || cur === '`') {
          quote = cur;
        } else if (cur === '{') {
          depth += 1;
        } else if (cur === '}') {
          depth -= 1;
        }
        idx += 1;
      }
      blocks.push({ line: lineNumberAt(codeOnly, start), text: codeOnly.slice(start, idx) });
    }
  }
  return blocks;
}

function checkEscapeHatches(relPath, content, errors) {
  const rules = [
    { re: /\bas\s+any\b/g, msg: 'Forbidden `as any` escape hatch' },
    { re: /\bas\s+unknown\s+as\b/g, msg: 'Forbidden `as unknown as` type-laundering cast' },
    { re: /@ts-ignore/g, msg: 'Forbidden `@ts-ignore` suppression' },
    { re: /@ts-expect-error/g, msg: 'Forbidden `@ts-expect-error` suppression' },
    { re: /@ts-nocheck/g, msg: 'Forbidden `@ts-nocheck` file suppression' },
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

const LAYER_FORBIDDEN_TARGETS = {
  domain: new Set(['services', 'state/sync', 'state/ui', 'state/actions', 'ui', 'entry']),
  services: new Set(['state/sync', 'state/ui', 'state/actions', 'ui', 'entry']),
  'state/sync': new Set(['state/ui', 'state/actions', 'services', 'ui', 'entry']),
  'state/ui': new Set(['state/sync', 'state/actions', 'services', 'ui', 'entry']),
  'state/actions': new Set(['ui', 'entry']),
  ui: new Set(['services', 'entry']),
  entry: new Set(['services']),
};

const LAYER_FORBIDDEN_PACKAGES = {
  domain: ['react', 'react-dom', 'firebase', '@google/genai', 'leaflet', 'zustand'],
  services: ['react', 'react-dom', 'leaflet', 'zustand'],
  'state/sync': ['react', 'react-dom', 'firebase', '@google/genai', 'leaflet'],
  'state/ui': ['react', 'react-dom', 'firebase', '@google/genai', 'leaflet'],
  'state/actions': ['react', 'react-dom', 'firebase', '@google/genai', 'leaflet'],
  ui: ['firebase', '@google/genai'],
  entry: ['firebase', '@google/genai', 'leaflet'],
};

function checkLayerImports(relPath, layer, spec, resolvedRel, errors) {
  const isPkg = (prefix) => spec === prefix || spec.startsWith(`${prefix}/`);
  const targetLayer = resolvedRel ? getLayer(resolvedRel) : null;

  const forbiddenTargets = LAYER_FORBIDDEN_TARGETS[layer];
  if (forbiddenTargets && targetLayer && forbiddenTargets.has(targetLayer)) {
    errors.push(`${relPath}: ${layer}/ cannot import ${resolvedRel}`);
  }

  for (const pkg of LAYER_FORBIDDEN_PACKAGES[layer] || []) {
    if (isPkg(pkg)) errors.push(`${relPath}: ${layer}/ cannot import external package '${spec}'`);
  }

  if (layer === 'ui' && isPkg('leaflet') && !UI_LEAFLET_ALLOWLIST.has(relPath)) {
    errors.push(`${relPath}: leaflet may only be imported inside allowlisted map adapter`);
  }
}

function checkLayerGlobals(relPath, layer, codeOnly, errors) {
  const lines = codeOnly.split('\n');

  if (!SYNC_INTERNAL_ALLOWLIST.has(relPath)) {
    lines.forEach((line, idx) => {
      if (/\bsyncInternal\b/.test(line)) {
        errors.push(`${relPath}:${idx + 1}: syncInternal allowed only in syncStores.ts and syncBootstrap.ts`);
      }
    });
  }

  if (layer !== 'state/actions') {
    lines.forEach((line, idx) => {
      if (/\b(actionStatusInternal|runCommand)\b/.test(line)) {
        errors.push(`${relPath}:${idx + 1}: actionStatusInternal/runCommand allowed only in src/state/actions/`);
      }
    });
  }

  if (layer === 'domain') {
    lines.forEach((line, idx) => {
      const ln = idx + 1;
      if (/\b(window|document|localStorage|sessionStorage|indexedDB|XMLHttpRequest|navigator)\b/.test(line) || /\bfetch\s*\(/.test(line) || /import\.meta\.env/.test(line)) {
        errors.push(`${relPath}:${ln}: domain/ cannot reference browser globals, env, or I/O`);
      }
      if (/\.toISOString\(\)\s*\.slice\(\s*0\s*,\s*10\s*\)/.test(line)) {
        errors.push(`${relPath}:${ln}: use formatLocalDateIso() instead of UTC toISOString().slice(0, 10)`);
      }
    });
  }

  if (layer === 'services' && /^src\/services\/(firestore|firebase)/.test(relPath)) {
    lines.forEach((line, idx) => {
      const ln = idx + 1;
      if (/\b(localStorage|sessionStorage|writeStoredGeminiKey)\b/.test(line)) {
        errors.push(`${relPath}:${ln}: Firestore/Firebase services must not write/read Web Storage or mirror Gemini keys`);
      }
    });
  }

  if (layer === 'services' || layer === 'state/sync' || layer === 'state/ui' || layer === 'state/actions') {
    lines.forEach((line, idx) => {
      const ln = idx + 1;
      if (/\.toISOString\(\)\s*\.slice\(\s*0\s*,\s*10\s*\)/.test(line)) {
        errors.push(`${relPath}:${ln}: use formatLocalDateIso() instead of UTC toISOString().slice(0, 10)`);
      }
    });
  }

  if (layer === 'state/sync' || layer === 'state/ui' || layer === 'state/actions' || layer === 'ui') {
    lines.forEach((line, idx) => {
      const ln = idx + 1;
      if (/\bDEFAULT_HOUSEHOLD\b/.test(line)) {
        errors.push(`${relPath}:${ln}: DEFAULT_HOUSEHOLD (placeholder members) banned in ${layer}/ (use SIGNED_OUT_HOUSEHOLD or DEFAULT_HOUSEHOLD_SETTINGS)`);
      }
    });
  }

  if (layer === 'ui') {
    const allowFixed = UI_OVERLAY_ALLOWLIST.has(relPath);
    lines.forEach((line, idx) => {
      const ln = idx + 1;
      if (/\.toISOString\(\)\s*\.slice\(\s*0\s*,\s*10\s*\)/.test(line)) {
        errors.push(`${relPath}:${ln}: use formatLocalDateIso() instead of UTC toISOString().slice(0, 10)`);
      }
      if (/\bfetch\s*\(/.test(line)) errors.push(`${relPath}:${ln}: ui/ cannot call fetch() directly`);
      if (/\bXMLHttpRequest\b/.test(line)) errors.push(`${relPath}:${ln}: ui/ cannot use XMLHttpRequest`);
      if (/\.then\s*\(/.test(line)) errors.push(`${relPath}:${ln}: ui/ cannot chain .then() promises`);
      if (/\basync\b/.test(line) || /\bawait\b/.test(line)) errors.push(`${relPath}:${ln}: ui/ must stay synchronous`);
      if (/\b(localStorage|sessionStorage|indexedDB)\b/.test(line)) errors.push(`${relPath}:${ln}: ui/ cannot access Web Storage or IndexedDB`);
      if (/\bnavigator\.(geolocation|permissions)\b/.test(line)) errors.push(`${relPath}:${ln}: ui/ cannot call navigator.geolocation/permissions directly`);
      if (relPath.startsWith('src/ui/map/') && /divIcon\s*\([^)]*\bhtml\s*:\s*['"`]/.test(line)) {
        errors.push(`${relPath}:${ln}: L.divIcon html must be a safe DOM element, not a raw string`);
      }
      if (/\.(innerHTML|outerHTML|insertAdjacentHTML)\b|\bdangerouslySetInnerHTML\b/.test(line)) {
        errors.push(`${relPath}:${ln}: raw HTML injection sink banned in ui/ (use safe DOM nodes/React)`);
      }
      if (relPath.startsWith('src/ui/map/') && /\.(?:bind(?:Popup|Tooltip)|set(?:Popup|Tooltip)Content)\s*\(\s*['"`]/.test(line)) {
        errors.push(`${relPath}:${ln}: Leaflet bindPopup/bindTooltip/setPopupContent/setTooltipContent must use a DOM element builder, not a raw string`);
      }
      if (/z-\[/.test(line)) errors.push(`${relPath}:${ln}: arbitrary z-[...] banned (use z-10/z-20/z-30)`);
      if (/!important/.test(line)) errors.push(`${relPath}:${ln}: !important banned`);
      if (/\bpb-20\b/.test(line)) errors.push(`${relPath}:${ln}: pb-20 spacing hack banned (use CSS Grid)`);
      if (!allowFixed && /position\s*:\s*['"]fixed['"]/.test(line)) {
        errors.push(`${relPath}:${ln}: inline position:'fixed' banned outside allowlisted modals`);
      }
    });

    for (const block of extractClassNameBlocks(codeOnly)) {
      if (!allowFixed && /(?:^|[\s"'`:])fixed(?=$|[\s"'`])/.test(block.text)) {
        errors.push(`${relPath}:${block.line}: Tailwind 'fixed' banned in className outside modals`);
      }
      if (/(?:^|[\s"'`])[a-z0-9-]+:c2c-[a-z0-9-]+/.test(block.text)) {
        errors.push(`${relPath}:${block.line}: Tailwind variant prefix on custom '.c2c-*' class silently fails unless registered via @utility`);
      }
    }
  }
}

function detectCycles(graph, errors) {
  const state = new Map();
  const stack = [];

  function dfs(node) {
    state.set(node, 1);
    stack.push(node);
    for (const next of graph.get(node) || []) {
      const nextState = state.get(next) || 0;
      if (nextState === 1) {
        errors.push(`Circular dependency detected: ${[...stack.slice(stack.indexOf(next)), next].join(' -> ')}`);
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
  const files = collectFiles(SRC_DIR, /\.(ts|tsx)$/);
  const cssFiles = collectFiles(SRC_DIR, /\.css$/);
  const errors = [];
  const graph = new Map();

  for (const absPath of files) {
    const relPath = toRel(absPath);
    const layer = getLayer(relPath);
    const content = fs.readFileSync(absPath, 'utf8');
    const lineCount = content.split('\n').length;

    if (layer === 'other') {
      errors.push(`${relPath}: unauthorized TS/TSX file outside UDF directories`);
    }
    if (lineCount > MAX_LINES) {
      errors.push(`${relPath}: ${lineCount} lines exceeds max ${MAX_LINES} lines`);
    }

    checkEscapeHatches(relPath, content, errors);
    const codeOnly = stripComments(content);

    const edges = [];
    for (const spec of extractImports(codeOnly)) {
      const resolvedRel = resolveImportTarget(absPath, spec);
      if (resolvedRel && /\.(ts|tsx)$/.test(resolvedRel)) edges.push(resolvedRel);
      checkLayerImports(relPath, layer, spec, resolvedRel, errors);
    }
    graph.set(relPath, edges);
    checkLayerGlobals(relPath, layer, codeOnly, errors);
  }

  detectCycles(graph, errors);

  for (const absCssPath of cssFiles) {
    const relCssPath = toRel(absCssPath);
    const cssCodeOnly = stripComments(fs.readFileSync(absCssPath, 'utf8'));
    cssCodeOnly.split('\n').forEach((line, idx) => {
      const ln = idx + 1;
      if (/!important/.test(line)) errors.push(`${relCssPath}:${ln}: !important banned in CSS`);
      if (/\bposition\s*:\s*fixed\b/.test(line)) {
        errors.push(`${relCssPath}:${ln}: position: fixed banned in CSS`);
      }
    });
  }

  if (errors.length > 0) {
    console.error(`arch-eval failed with ${errors.length} violation(s):`);
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }

  console.log(`arch-eval passed on ${files.length} TS/TSX file(s).`);
}

main();
