# Project Status Tracker (`STATUS.md`)

**Current Phase**: `Slice 0A Complete — Tooling, Guardrails, Day-1 Skills & Typed Domain Layer`  
**Last Updated**: 2026-12-05

---

## Completed Slices
* **Slice 0A**:
  * Installed `zod`, `zustand`, `react-error-boundary`, `typescript`, `vitest`, `knip`.
  * Configured strict TypeScript (`tsconfig.json`), `vitest.config.ts`, `.oxlintrc.json` (`no-explicit-any`), `knip.json`, and `npm run gate`.
  * Built `scripts/arch-eval.mjs` enforcing layer boundaries, circular dependency checks, <= 300-line ceiling, zero escape hatches, and CSS/sync UI rules.
  * Trimmed `AGENTS.md` (< 40 lines) and added Day-1 progressive-disclosure skills (`slice-workflow`, `layout-css-standards`).
  * Built pure TypeScript `src/domain/` (`types.ts`, `mathTypes.ts`, `schemas.ts`, `geoMath.ts`, `pacingMath.ts`, `tripAudit.ts`, `urlState.ts`).
  * Verified `npm run gate`: `tsc --noEmit`, `oxlint` (0 warnings/errors), `arch-eval` (7 TS files), `vitest` (5 files / 16 tests passed), `vite build`.

## Preserved Existing Assets
* **Seed Catalog**: `src/data/initialCatalog.json` (46 parks, 328 embedded coasters — **locked read-only**)
* **Firebase Backend**: Project `coast-to-coaster`, Google Auth enabled, 2-member household security rules deployed in `firestore.rules`, credentials in local `.env.local`

## Active Planning Documents
* **Product Spec**: [docs/SPEC.md](file:///home/bobrien/projects/coast-to-coasters/docs/SPEC.md)
* **Architecture & Slice Plan**: [docs/ARCHITECTURE_AND_PLAN.md](file:///home/bobrien/projects/coast-to-coasters/docs/ARCHITECTURE_AND_PLAN.md)

## Next Action
* Execute **Slice 0B** (Drop Redux Toolkit; build unified `DataTransport` with Firestore + LocalStorage fallback, `src/state/sync/`, `src/state/ui/`, `src/state/actions/`, and Vitest transport/store tests; retire legacy `planningMath.js`, `src/store/*`, `firebase.js`, `geminiService.js`, `App.css`, starter SVGs).
