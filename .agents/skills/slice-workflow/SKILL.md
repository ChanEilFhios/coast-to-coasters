---
name: slice-workflow
description: >-
  Checklist for executing vertical micro-slices in Coast to Coasters. Use whenever
  starting, verifying, or finishing a numbered slice (0A through 6) against docs/ARCHITECTURE_AND_PLAN.md.
---

# Vertical Micro-Slice Workflow

Follow this checklist for every slice in [docs/ARCHITECTURE_AND_PLAN.md](../../../docs/ARCHITECTURE_AND_PLAN.md):

1. **Lock Scope**: Read `STATUS.md` and verify the exact slice deliverables and out-of-scope deferrals before writing code.
2. **Fresh-Session UAT Startup**: Before UI verification in a new conversation, start the local Vite dev server daemon (`npm run dev -- --port 5173 --strictPort`). If the `browser` subagent reports Chrome DevTools unreachable (e.g., after a WSL restart), launch headless Chrome in WSL (`google-chrome-stable --headless=new --remote-debugging-port=9222 --user-data-dir=/tmp/chrome-debug`) and write a regular (non-symlink) 2-line `/home/bobrien/.config/google-chrome/DevToolsActivePort` file (`9222` on line 1, the `/devtools/browser/<id>` path from `http://127.0.0.1:9222/json/version` on line 2). Never skip 3-viewport Chrome DevTools UAT.
3. **Enforce Layering**: Place pure types/math/URL logic in `src/domain/`, transport/I/O in `src/services/`, state in `src/state/{sync,ui,actions}/`, and synchronous components in `src/ui/`.
4. **Add Unit Tests**: Cover new pure `src/domain/`, `src/services/`, or `src/state/` logic in `tests/unit/*.test.ts`.
5. **Run Mechanical Gate**: Execute `npm run gate` (`tsc --noEmit && oxlint && node scripts/arch-eval.mjs && npm test && npm run build`). Fix all failures cleanly with zero escape hatches, and never loosen gate rules to turn a failing check green. Also run the scheduled advisory `npm run audit:deadcode` (`knip`) audit at the end of Slice 2C and Slice 4B (graduating into blocking `npm run gate` starting at Slice 5).
6. **Fresh-Context Audit (for multi-file or architectural slices)**: Run `git diff` review via a fresh read-only subagent checking for UDF leaks, derived-state `useEffect`, or CSS positioning hacks. If an audit uncovers a repeatable, low-false-positive anti-pattern, propose tightening `scripts/arch-eval.mjs`.
7. **Viewport UAT (for UI slices)**: Verify rendered views with the `browser` subagent across:
   - Folded phone: `390x844`
   - Unfolded Pixel Fold: `840x700`
   - Desktop: `1440x900`
   Confirm zero console errors, zero Chrome DevTools Issues (e.g., missing form `id`/`name`/labels), and zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`).
8. **Update & Commit**: Update `STATUS.md`, inspect `git status`, and create an atomic Conventional Commit.
