# Project Status Tracker (`STATUS.md`)

**Current Phase**: `Slice 0B Complete — Unified DataTransport, Partitioned Zustand Stores & Redux Retired`  
**Last Updated**: 2026-12-05

---

## Completed Slices
* **Slice 0A**:
  * Installed `zod`, `zustand`, `react-error-boundary`, `typescript`, `vitest`, `knip`.
  * Configured strict TypeScript, Oxlint (`no-explicit-any`), Vitest, `knip`, `scripts/arch-eval.mjs`, slim `AGENTS.md`, Day-1 skills (`slice-workflow`, `layout-css-standards`), and pure TS `src/domain/` (`16` tests passed).
* **Slice 0B**:
  * Added the ratchet / anti-tamper guardrail to `AGENTS.md` and `slice-workflow/SKILL.md`.
  * Added `CreditLogInput`, `CreditMetaUpdateInput`, `PendingApproval`, and `loadSeedCatalog()` (`src/domain/seedCatalog.ts`).
  * Built unified `DataTransport` layer (`src/services/dataTransport.ts`, `localStorageTransport.ts`, `firestoreTransport.ts`, `transportRegistry.ts`) validating all snapshots with Zod and seamlessly routing signed-out sessions through `LocalStorageTransport`.
  * Built strictly partitioned Zustand stores (`src/state/sync/syncStores.ts` private stores behind read-only hooks + `syncInternal` guarded by `arch-eval` to `syncBootstrap.ts`, `src/state/ui/uiStore.ts` ephemeral flags, `src/state/actions/actionStatusStore.ts` & `domainActions.ts` synchronous `void` command coordinators).
  * Uninstalled `@reduxjs/toolkit` and `react-redux`; retired legacy `src/store/*`, `src/utils/planningMath.js`, `src/services/*.js`, `LayoutShell.jsx`, `GpsQuickLogBanner.jsx`, `App.jsx`, `main.jsx`, `App.css`, and starter SVGs; wired `<ErrorBoundary>` + `App.tsx` + `main.tsx`.
  * Verified `npm run gate`: `tsc --noEmit`, `oxlint` (0 warnings/errors on 34 files), `arch-eval` (21 TS/TSX files), `vitest` (7 files / 27 tests passed), `vite build`.
  * Hardening pass (`A.1–A.5`, `B.6–B.8`): locked `actionStatusStore` behind read-only `useActionStatus`, closed unauthorized-folder/layer/escape-hatch/multi-line `fixed`/`.then()` bypasses in `scripts/arch-eval.mjs`, fixed API key removal on clear, added Firestore household auto-bootstrap + nested `setDoc` merge writes, and removed `SAMPLE_TRIP` in favor of clean `[]` empty trip state.
  * Foundation fixes (`#2–#5`): added `removeCreditRide` (`arrayRemove`), safe Firebase HMR singleton init (`firebaseApp.ts`), strict `HouseholdSettingsPatchSchema` validation, and `entry`/quote-aware brace checks in `arch-eval.mjs`.

## Preserved Existing Assets
* **Seed Catalog**: `src/data/initialCatalog.json` (46 parks, 328 embedded coasters — **locked read-only**)
* **Firebase Backend**: Project `coast-to-coaster`, Google Auth enabled, 2-member household security rules deployed in `firestore.rules`, credentials in local `.env.local`
* **Deferred Port**: `src/components/MarkdownBlock.jsx` preserved until **Slice 2A** (`src/ui/shared/MarkdownBlock.tsx`).

## Active Planning Documents
* **Product Spec**: [docs/SPEC.md](file:///home/bobrien/projects/coast-to-coasters/docs/SPEC.md)
* **Architecture & Slice Plan**: [docs/ARCHITECTURE_AND_PLAN.md](file:///home/bobrien/projects/coast-to-coasters/docs/ARCHITECTURE_AND_PLAN.md)

## Next Action
* Execute **Slice 1A** (3-Breakpoint CSS Grid Shell, 3-Pillar + AI Navigation, URL hash routing, and GPS location pill + Browser UAT across 390×844, 840×700, 1440×900).
