# AGENTS.md — Coast to Coasters Invariants

## 1. Workflow & Cadence
- Build one micro-slice at a time per [docs/SPEC.md](docs/SPEC.md) and [docs/ARCHITECTURE_AND_PLAN.md](docs/ARCHITECTURE_AND_PLAN.md).
- Start every fresh conversation working on UI slices by launching Vite (`npm run dev -- --port 5173 --strictPort`) and verifying Chrome DevTools (`9222`) per `.agents/skills/slice-workflow/SKILL.md`.
- Update `STATUS.md` after every completed slice and make atomic Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`).

## 2. Stack & Strict Unidirectional Layering
- **Stack**: React 19, TypeScript (`strict: true`), Vite 8, Tailwind CSS v4, `lucide-react`, Zustand, Zod, `react-error-boundary`, Firebase, Vitest, Oxlint.
- **Layering** (enforced by `scripts/arch-eval.mjs`, max 300 lines/file):
  - `src/domain/`: Pure TS types, Zod schemas, math, URL state. Zero React/DOM/I/O/state imports.
  - `src/services/`: `DataTransport` (Firestore + LocalStorage), Auth, GPS, Geocode, Gemini. Imports `domain/` only.
  - `src/state/sync/`: Read-only snapshot projections populated solely by `DataTransport`. Zero UI mutators.
  - `src/state/ui/`: Ephemeral UI toggles only. Cannot import `state/sync/` or `services/`.
  - `src/state/actions/`: Synchronous (`void`) command coordinators owning pending/error state.
  - `src/ui/`: Synchronous React components. Imports `domain/` & `state/` ONLY. Zero `services/`, `fetch()`, or `async`/`await`.

## 3. CSS & Layout Contract
- Use CSS Grid for 2D page/pane shells and Flexbox for 1D strips only.
- Zero `position: fixed`, `z-[...]`, `!important`, or `pb-20` spacing hacks (only explicit modal overlays allow fixed backdrops).
- Include `min-w-0` / `min-h-0` on scrollable grid/flex children; use `isolate` around Leaflet map panes.
- Use `lucide-react` icons only (no inline SVG coordinate hacks, no heavy UI component suites).

## 4. Quality Gate, Protected Data & Context Hygiene
- Run `npm run gate` (`tsc --noEmit && oxlint && node scripts/arch-eval.mjs && vitest run && vite build`) before every commit; zero `as any`, `@ts-ignore`, `@ts-expect-error`, or lint suppressions.
- Ratchet up `scripts/arch-eval.mjs` when repeatable, mechanically detectable anti-patterns appear; NEVER weaken rules, remove checks, or expand allowlists in `arch-eval.mjs`, `tsconfig.json`, or `.oxlintrc.json` without explicit user approval.
- `src/data/initialCatalog.json` is strictly READ-ONLY (`chmod a-w`) unless explicitly instructed by the user.
- Never inspect `node_modules/` or `dist/`; delegate large file reads (such as `initialCatalog.json`) to the `research` subagent.
