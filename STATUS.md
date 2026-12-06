# Project Status Tracker (`STATUS.md`)

**Current Phase**: `Slice 1A Complete — 3-Breakpoint CSS Grid Shell, Navigation, URL Routing & GPS Pill`  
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
* **Slice 1A**:
  * Built `src/services/locationService.ts` (GPS permission check, fresh coordinate query, Zod-validated Nominatim reverse-geocode) and synchronous `void` commands in `src/state/actions/locationActions.ts`.
  * Built `useSyncExternalStore` URL hash router (`src/ui/shared/useUrlRoute.ts`) with zero `useEffect`.
  * Built 3-breakpoint CSS Grid shell (`AppShell.tsx`, `TopHeader.tsx`, `GpsPermissionBanner.tsx`, `WorkspaceGrid.tsx`) with desktop/unfolded 3-pillar + AI toggle rail, mobile bottom 4-tab bar + top-right Settings, and location pill.
  * Verified `npm run gate`: `tsc --noEmit`, `oxlint` (0 warnings/errors on 42 files), `arch-eval` (28 TS/TSX files), `vitest` (8 files / 29 tests passed), `vite build`.
  * Verified live Chrome DevTools UAT across `1440x900` (2-pane → 3-pane AI toggle), `840x700` (2-column Fold split), and `390x844` (bottom nav pinned, hash routing `#/trips`, `#/log`, `#/ai`, `#/settings`, `#/explore`) with `0` console errors and `0` horizontal overflow.
  * Slice 1A visual & hardening pass (`#1–#4`): added cobalt-blue slide-animated `DockedAiDrawer`, removed redundant canvas buttons, added 4s `AbortSignal.timeout` + immediate spinner clear on GPS, added `useMemo`, fixed mobile map row min-height (`minmax(16rem,55dvh)`), and enabled seamless folded `#/ai` → unfolded `840x700` continuity.

## Pending Decisions Noted for Upcoming Slices
* **Slice 2B Auth / Member Model (Brendan's Choice — Option B)**: Gate credit/trip writes behind real Google sign-in; show strictly signed-in real household members with multi-select user checkboxes/chips (no placeholder members and no "Log Both" button).

## Preserved Existing Assets
* **Seed Catalog**: `src/data/initialCatalog.json` (46 parks, 328 embedded coasters — **locked read-only**)
* **Firebase Backend**: Project `coast-to-coaster`, Google Auth enabled, 2-member household security rules deployed in `firestore.rules`, credentials in local `.env.local`
* **Deferred Port**: `src/components/MarkdownBlock.jsx` preserved until **Slice 2A** (`src/ui/shared/MarkdownBlock.tsx`).

## Active Planning Documents
* **Product Spec**: [docs/SPEC.md](file:///home/bobrien/projects/coast-to-coasters/docs/SPEC.md)
* **Architecture & Slice Plan**: [docs/ARCHITECTURE_AND_PLAN.md](file:///home/bobrien/projects/coast-to-coasters/docs/ARCHITECTURE_AND_PLAN.md)

## Next Action
* Execute **Slice 1B** (install `leaflet`, create `.agents/skills/leaflet-map-patterns/SKILL.md`, build isolated `<ParkMap />` with `isolate` wrapper + `ResizeObserver`, and render all 46 chain-colored park pins centered on Mason, OH).
