# Project Status Tracker (`STATUS.md`)

**Current Phase**: `Slice 1C Complete — Explore Search, Filters, Color Modes & Sister Parks`  
**Last Updated**: 2026-12-06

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
* **Slice 1B**:
  * Installed `leaflet` + `@types/leaflet` and created `.agents/skills/leaflet-map-patterns/SKILL.md`.
  * Built `src/domain/parkColors.ts` (dark-tile high-contrast chain palette, legend builder, operating coaster count) + `tests/unit/parkColors.test.ts`.
  * Built isolated `<ParkMap />` adapter (`src/ui/map/ParkMap.tsx` + `src/ui/map/mapDom.ts`) wrapped in Tailwind `isolate` with `ResizeObserver`, `L.circleMarker` rendering for Home Base + all 46 parks, safe DOM-built popups/tooltips (`textContent`), offline tile badge fallback, Reset View control, and URL `?park=<slug>` sync in `WorkspaceGrid.tsx`.
  * Hardened after fresh-context code audit: switched `bindTooltip` to safe DOM spans, split `homeLayer` from `parkLayer` so GPS updates preserve active park selection, closed popups cleanly on unknown `?park=` slugs, and ratcheted `scripts/arch-eval.mjs` to ban raw HTML sinks, string Leaflet overlays, and `.css` `!important` / `position: fixed`.
  * Verified `npm run gate` (`tsc --noEmit`, `oxlint` 0 warnings/errors on 47 files, `arch-eval` on 32 TS/TSX files + CSS, `vitest` 9 files / 33 tests passed, `vite build`) and live 3-viewport Chrome DevTools UAT (`1440x900`, `840x700`, `390x844`: 46/46 pins, 20/20 CartoDB tiles, `Kings Island` popup + hash sync, AI drawer CSS Grid resize, `0` console errors/warnings).
  * Basemap hotfix: switched from CARTO (`basemaps.cartocdn.com`, which watermarks keyless HTTP 200 tiles with `"API KEY REQUIRED"`) to keyless OpenStreetMap tiles (`tile.openstreetmap.org`) with a tile-only dark CSS filter on `.c2c-map .leaflet-tile-pane`, updated `leaflet-map-patterns/SKILL.md`, and re-verified `npm run gate` + visual 3-viewport Chrome DevTools UAT (`20/20`, `6/6`, `9/9` OSM tiles, crisp non-inverted pins, `0` console errors/overflow).
  * Zoom animation fix: replaced `L.circleMarker` (whose SVG renderer scales dots during zoom transitions before snapping back on `zoomend`) with `L.marker` + DOM-constructed `L.divIcon` CSS circle dots (`buildPinDotElement`), verified constant `14px × 14px` mid-zoom pixel size across `.leaflet-zoom-anim` frames, `npm run gate`, and 3-viewport Chrome DevTools UAT.
  * Codebase hardening pass (`#3, #5, #6, #9–#12, #15`): synced map popup `×`/Escape close with selection state, extracted `MapOverlays` + `PaneErrorFallback`, stabilized offline tile detection and synced Home Base recentering, scoped concurrent credit/settings pending keys, counted defunct/SBNO coasters in lifetime credit totals, checked 3+ park transit legs + Fast Lane/`never_again` in `auditTrip`, improved GPS city-level abbreviation/dismissal/timeout feedback, added `locationActions` + `firestoreTransport` unit tests (`11` files / `40` tests), removed unused `public/icons.svg`, and verified `npm run gate` + 3-viewport UAT.
  * Sync & UX hardening follow-up (`#1, #4, #6c, #7`): gated Firestore `DEFAULT_HOUSEHOLD` auto-bootstrap on server-confirmed misses (`!fromCache`), preserved open map popups across park-list rebuilds, scoped error banner clearing to matching command keys, replaced trip saves wholesale with recursive `undefined` stripping and single-spot Gemini key storage cleared on sign-out (`11` files / `42` tests, `npm run gate`, and 3-viewport UAT green).
* **Slice 1C**:
  * Built `src/domain/exploreFilters.ts` (closest-first park summary items, unified park/coaster/former-name search, `Chain` / `Max Drive` / `Visit Length` filtering, `getVisitLengthTier`, `getAvailableChains`) and extended `src/domain/urlState.ts` (`visitLength`) + `src/domain/parkColors.ts` (`resolveParkPinColor` & `buildMapLegend` across `chain`, `duration`, `pass`, `visited`).
  * Built `src/ui/explore/` (`ExploreFilterBar`, `ExploreParkList`, `ExploreParkSummary`, `ExploreWorkspace`) and wired into `WorkspaceGrid.tsx` with mobile `Map | List` toggle and clickable sister-park distance cards.
  * Extended `ParkMap.tsx` + `MapOverlays.tsx` + `mapDom.ts` with in-place `Color By` updates (preserving open popups), dashed amber sister-park connector lines + pin glow, matched coaster popup notes, and `"0 parks match filters"` overlay.
  * Hardened after fresh-context code audit and live UAT: preserved spaces in `q`, made URL navigation synchronous (`history.pushState` / `replaceState`) to fix live typing races, unified `formatDriveMinutes` in `geoMath.ts`, guarded empty `Enter` submission, and re-panned selected pins after mobile container resizes.
  * Verified `npm run gate` (`12` files / `47` tests, `38` TS/TSX files in `arch-eval`, `0` oxlint issues) and live 3-viewport Chrome DevTools UAT (`1440x900`, `840x700`, `390x844`: live `"Cedar Point"` / `"Maverick"` typing, all filters, all 4 color modes, sister-park connectors, mobile `Map | List`, `0` console errors, `0` horizontal overflow).
  * Map UX polish pass: removed blocking click popups in favor of hover tooltips + summary sheet, added smart-anchored concentric drive-time rings (`2h`, `4.5h`, `7.5h` via `buildDriveRingSpecs`) with `Rings` toggle, replaced the yellow Home Base dot with a white rounded-square `<Home />` icon badge + matching legend badge, added an inline Sister Parks radius selector (`60`/`85`/`120`/`150 mi`), isolated the inner Leaflet container (`isolate z-0`) so map overlays paint cleanly above Leaflet panes, and verified `npm run gate` (`12` files / `48` tests) + 3-viewport UAT (`0` console errors/overflow).
  * Map pin-interaction refinement: made the Home Base badge clickable to deselect parks and re-center drive rings on Home Base, added deterministic 18px screen-pixel overlap cycling (`resolveOverlapCycleTarget`) across overlapping parks and Home Base on repeated clicks, and verified `npm run gate` (`12` files / `49` tests) + 3-viewport UAT (`0` console errors/overflow).
  * Drive-ring tuning: extended concentric drive-time rings to `9h` max range (`2h`, `4.5h`, `7.5h`, `9h`), boosted stroke width/opacity and ring label contrast, and verified `npm run gate` (`12` files / `49` tests) + live Chrome DevTools visual check (`0` console errors/overflow).
  * Drive-time calibration & 10h ring: set outer drive-time ring to `10h` (`2h`, `4.5h`, `7.5h`, `10h`) for balanced spacing and calibrated `estimateRoadDrive` interstate defaults (`1.16` route factor, `64 mph`) so long drives like `Worlds of Fun` (~9h52m) and `Six Flags Great Adventure` (~9h33m) match real-world road times and sit inside the `10h` ring (`npm run gate` 12 files / 49 tests + Chrome visual check green).

## Pending Decisions Noted for Upcoming Slices
* **Slice 2B Auth / Member Model (Brendan's Choice — Option B)**: Gate credit/trip writes behind real Google sign-in; show strictly signed-in real household members with multi-select user checkboxes/chips (no placeholder members and no "Log Both" button).
* **Slice 2B One-Time Parks Seeding & Live Master Catalog**: `src/data/initialCatalog.json` (46 parks) is strictly a one-time initial seed into Firebase `/parks` (plus read-only signed-out local demo fallback). Wait for a server-confirmed empty `/parks` collection (`!fromCache`) before atomic batch seeding once; afterward Firebase is the sole master catalog and updates to one park document never touch or replace any other park. Deferred until Slice 2B so seeding can be tested live against Firebase.
* **Slice 2B Separated Per-Member Cloud Records**: Keep one shared household settings document (`home_base`, `active_season_passes`, `preferences`, `gemini_api_key`) and split each real signed-in household member's profile and ride log (`displayName`, `email`, `credits`) into its own document under `/households/{householdId}/members/{memberUid}` with matching `firestore.rules` allowing both verified household emails read/write access (preserving one-phone His-and-Hers logging while eliminating cross-phone write collisions). Deferred until Slice 2B alongside Google Sign-In.
* **Slice 4A Folded-Mobile AI Context UX**: Full-screen `#/ai` hides the active park/trip context on `< 768px`; evaluate adding an explicit context pill at the top of `#/ai` vs a collapsible bottom mini-chat overlay once real AI prompts and Strategy/Trip panes exist.

## Preserved Existing Assets
* **Seed Catalog**: `src/data/initialCatalog.json` (46 parks, 328 embedded coasters — **locked read-only**)
* **Firebase Backend**: Project `coast-to-coaster`, Google Auth enabled, 2-member household security rules deployed in `firestore.rules`, credentials in local `.env.local`
* **Deferred Port**: `src/components/MarkdownBlock.jsx` preserved until **Slice 2A** (`src/ui/shared/MarkdownBlock.tsx`).

## Active Planning Documents
* **Product Spec**: [docs/SPEC.md](file:///home/bobrien/projects/coast-to-coasters/docs/SPEC.md)
* **Architecture & Slice Plan**: [docs/ARCHITECTURE_AND_PLAN.md](file:///home/bobrien/projects/coast-to-coasters/docs/ARCHITECTURE_AND_PLAN.md)

## Next Action
* Execute **Slice 2A** (read-only Park Strategy Sheet: interactive Time-to-Conquer dial, park intel for vibe/shade/dining, sister-park chips, experience-first coaster cards, and `MarkdownBlock.tsx` port).
