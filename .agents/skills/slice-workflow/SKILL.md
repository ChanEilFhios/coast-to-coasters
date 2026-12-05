---
name: slice-workflow
description: >-
  Checklist for executing vertical micro-slices in Coast to Coasters. Use whenever
  starting, verifying, or finishing a numbered slice (0A through 6) against docs/ARCHITECTURE_AND_PLAN.md.
---

# Vertical Micro-Slice Workflow

Follow this checklist for every slice in [docs/ARCHITECTURE_AND_PLAN.md](../../../docs/ARCHITECTURE_AND_PLAN.md):

1. **Lock Scope**: Read `STATUS.md` and verify the exact slice deliverables and out-of-scope deferrals before writing code.
2. **Enforce Layering**: Place pure types/math/URL logic in `src/domain/`, transport/I/O in `src/services/`, state in `src/state/{sync,ui,actions}/`, and synchronous components in `src/ui/`.
3. **Add Unit Tests**: Cover new pure `src/domain/`, `src/services/`, or `src/state/` logic in `tests/unit/*.test.ts`.
4. **Run Mechanical Gate**: Execute `npm run gate` (`tsc --noEmit && oxlint && node scripts/arch-eval.mjs && npm test && npm run build`). Fix all failures cleanly with zero escape hatches, and never loosen gate rules to turn a failing check green.
5. **Fresh-Context Audit (for multi-file or architectural slices)**: Run `git diff` review via a fresh read-only subagent checking for UDF leaks, derived-state `useEffect`, or CSS positioning hacks. If an audit uncovers a repeatable, low-false-positive anti-pattern, propose tightening `scripts/arch-eval.mjs`.
6. **Viewport UAT (for UI slices)**: Verify rendered views with the `browser` subagent across:
   - Folded phone: `390x844`
   - Unfolded Pixel Fold: `840x700`
   - Desktop: `1440x900`
   Confirm zero console errors and zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`).
7. **Update & Commit**: Update `STATUS.md`, inspect `git status`, and create an atomic Conventional Commit.
