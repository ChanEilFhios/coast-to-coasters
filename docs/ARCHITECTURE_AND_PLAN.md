# Coast to Coasters (C2C) — Architecture & Micro-Slice Plan

> **Status**: `APPROVED — Active Engineering Blueprint`

---

## 1. Target Tech Stack (Applied Across Slices 0A–1B)

Selected to convert runtime surprises into instant compile/check errors while keeping real-time Firebase sync clean and simple:

* **UI & Language**: React 19 + **TypeScript (`strict: true`)** + Vite 8 + Tailwind CSS v4 + `lucide-react`.
* **Runtime Boundary Validation**: `zod` on all untrusted boundaries (Firestore snapshots, local storage hydration, Gemini JSON payloads, geocode responses).
* **State & URL Architecture**:
  * **Zustand** replacing Redux Toolkit (`@reduxjs/toolkit` and `react-redux` dropped), physically split into read-only synced domain projections (`src/state/sync/`), ephemeral UI toggles (`src/state/ui/`), and fire-and-forget (`void`) command coordinators (`src/state/actions/`).
  * Navigable/shareable state (active route, selected park slug, active trip ID) in URL hash state (`src/domain/urlState.ts`).
* **Error Resilience**: `react-error-boundary` wrapping major panes (Map, Strategy Sheet, Trips, Log, AI) with clean recovery fallbacks.
* **Mapping**: Vanilla `leaflet` wrapped inside a single isolated `<ParkMap />` adapter (added in **Slice 1B**).
* **Backend & AI**: Firebase Auth (Google Sign-In) + Cloud Firestore (`onSnapshot` + IndexedDB offline persistence), BYOK `@google/genai`.
* **Quality & Verification**: `tsc --noEmit`, `oxlint`, `vitest`, `scripts/arch-eval.mjs`, and `knip` dead-code audits (advisory at Slice 2C and 4B, blocking in `npm run gate` starting Slice 5).
* **Explicitly Excluded**:
  * *TanStack Query* (conflicts with Firestore's real-time `onSnapshot` + IndexedDB sync engine).
  * *React Hook Form* (unnecessary ceremony for map, dial, and 1-tap toggle UI; controlled inputs + `zod` suffice).
  * *Playwright + MSW in Slice 0* (Vitest + Antigravity's Chrome `browser` subagent give better coverage without Firebase WebChannel mock fragility).
  * *Heavy ESLint + Husky stack* (replaced by `tsc` + `oxlint` + `scripts/arch-eval.mjs`).

---

## 2. Strict Unidirectional Data Flow (UDF) Layer Boundaries & Hardened Defenses

Dependencies flow strictly downward (`ui -> state -> services -> domain`), enforced mechanically by `scripts/arch-eval.mjs`:

| Directory | Responsibility | Permitted Imports | Prohibited |
| :--- | :--- | :--- | :--- |
| `src/domain/` | Pure TS types, Zod schemas, `geoMath.ts`, `pacingMath.ts`, `tripAudit.ts`, `urlState.ts` | None external (`zod` allowed) | I/O, state stores, React, DOM, `fetch` |
| `src/services/` | Unified `DataTransport` (Firestore + LocalStorage Demo adapter), Auth, GPS, Reverse Geocode, Gemini client (`transport -> zod.parse -> domain`) | `domain/` | UI state, React components, raw unvalidated returns |
| `src/state/sync/` | Read-only in-memory snapshot mirrors (`catalog`, `household`, `trips`) populated solely by `DataTransport` subscriptions | `domain/` | UI-callable domain mutators, `services/` imports |
| `src/state/ui/` | Ephemeral UI flags (`aiPanelOpen`, `mobileExploreMode`, `gpsStatus`) | `domain/` | Importing `state/sync/` or `services/`, duplicating URL state |
| `src/state/actions/` | Synchronous (`void`) command coordinators: double-tap pending guards, Zod validation, `try/catch/finally`, declarative errors | `domain/`, `services/`, `state/sync/` | Returning raw promises to JSX handlers |
| `src/ui/` | Pure synchronous presentation (`layout/`, `map/`, `explore/`, `trips/`, `log/`, `ai/`, `settings/`) | `domain/`, `state/` | Importing `services/`, calling `fetch()`, `async/await` in event handlers |

### Red-Team Hardened Defenses
1. **Unified `DataTransport` (`src/services/`)**: `FirestoreAdapter` (signed in) and `LocalStorageAdapter` (signed out / automated browser UAT) implement the exact same `subscribe(cb)` + write contract so `src/state/sync/` stays strictly read-only in both modes.
2. **Synchronous Form Validation + `void` Commands**: Local-first Firestore writes validate synchronously via `zod.safeParse()` in the submit handler, then fire a `void` command and close/navigate immediately; truly remote-only calls (Google Sign-In, Gemini chat) render declaratively from `isPending` / `error` state—zero `async`/`await` or `useEffect` watchers in `src/ui/`.
3. **Cohesive 4-Layer UDF + 300-Line Ceiling**: Strict downward imports (`ui -> state -> services -> domain`), cohesive modules per domain (no artificial micro-file shredding), max 300 lines per non-test `.ts`/`.tsx` file.
4. **Precision `arch-eval.mjs` + Named Allowlists**: Hard-ban unconditionally unsafe patterns (`as any`, `@ts-ignore`, `@ts-expect-error`, `oxlint-disable`, `eslint-disable`, `fetch(` or Firebase imports in `src/ui/`, arbitrary `z-[`, `!important`, `pb-20`, circular imports, `async`/`await` in `src/ui/`), while explicitly allowlisting named imperative adapter files (e.g., `src/ui/map/ParkMap.tsx`) and pairing with fresh-context `code-auditor` reviews.
5. **Leaflet Grid Protections (Slice 1B)**: Wrap `<ParkMap />` in `isolate` (`isolation: isolate`) so Leaflet's `z-index: 400–1000` panes never bleed over Tailwind headers/drawers, and bind a `ResizeObserver` calling `map.invalidateSize()` when columns/AI drawer resize.
6. **`knip` Graduation Schedule**: Advisory `npm run audit:deadcode` run at **end of Slice 2C** and **end of Slice 4B**; **graduates permanently into blocking `npm run gate` starting at Slice 5** (once all 4 surfaces `Explore`, `Trips`, `AI`, `Log` are wired).

---

## 3. Master Mechanical Gate (`npm run gate`) & Anti-Cheating Audit

Every slice must pass `npm run gate` before UAT or commit:

```bash
tsc --noEmit && oxlint && node scripts/arch-eval.mjs && vitest run && vite build
```

`scripts/arch-eval.mjs` mechanically fails the build if it detects:
1. Escape hatches: `as any`, `@ts-ignore`, `@ts-expect-error`, `oxlint-disable`, `eslint-disable`.
2. Unidirectional import violations across `domain/`, `services/`, `state/sync/`, `state/ui/`, `state/actions/`, and `ui/`.
3. Circular imports across `src/`.
4. Non-test source files exceeding ~300 lines (forces focused modules; `initialCatalog.json` exempt).
5. Banned CSS hacks: `position: fixed` / Tailwind `fixed` outside allowlisted overlays, arbitrary `z-[...]`, `!important`, `pb-20` spacing compensations, or inline `style={{ position: 'fixed' }}`.
6. Imperative leaks in `src/ui/`: `fetch(`, Firebase imports, or `async`/`await` inside component/JSX handlers (with explicit named allowlisting for `<ParkMap />` DOM lifecycle).

---

## 4. Antigravity Customizations & Token Hygiene

* **Slim `AGENTS.md` (< 60 lines)**: Holds only non-negotiable invariants (`npm run gate`, UDF layering, CSS Grid/Flex rules, `initialCatalog.json` protection), migrated in **Slice 0A**.
* **Progressive-Disclosure Skills (`.agents/skills/`)**:
  * **Day-1 (Slice 0A)**: `slice-workflow/SKILL.md` and `layout-css-standards/SKILL.md` only.
  * **Deferred On Demand**: `leaflet-map-patterns/SKILL.md` added in Slice 1B; `firebase-gemini-sync/SKILL.md` added in Slice 2B/4A.
* **Two-Speed Subagent Strategy**:
  * Small localized tweaks (`<= 3` files) executed directly.
  * Large read-only surveys (`initialCatalog.json`, archived `SPEC.md`) delegated to `research` subagent.
  * End-of-slice `git diff` reviewed by a fresh-context `code-auditor` subagent.
  * Live UI verified by built-in `browser` subagent across **390×844** (folded phone), **840×700** (unfolded Pixel Fold), and **1440×900** (desktop) checking zero console errors and zero horizontal overflow.
* **Thread Hygiene**: Track progress in `STATUS.md`; start a fresh chat session every 2–3 slices.

---

## 5. Micro-Slice Backlog (Slices 0A through 6)

| Slice | Scope | Verification / UAT Checkpoint |
| :--- | :--- | :--- |
| **0A** | TypeScript (`strict: true`), `vitest`, `zod`, `react-error-boundary`, `knip`, slim `AGENTS.md`, Day-1 skills, `scripts/arch-eval.mjs`, `src/domain/` types/schemas/math/`urlState.ts` + unit tests | `npm run gate` green on new `domain/` layer |
| **0B** | Drop Redux Toolkit; implement `DataTransport` (Firestore + LocalStorage Demo fallback), `src/state/sync/`, `src/state/ui/`, `src/state/actions/` + store/transport unit tests | `npm run gate` green; round-trip read/write verified in Vitest |
| **1A** | 3-Breakpoint CSS Grid Shell (`Explore`, `Trips`, `Log` + desktop/unfolded AI drawer toggle + mobile `AI` tab + `Settings`), URL hash routing, GPS location pill | Browser check at 390×844, 840×700, 1440×900 with placeholder views |
| **1B** | Install `leaflet`; build isolated `<ParkMap />` (`isolate` wrapper + `ResizeObserver`), all 46 chain-colored pins centered on Mason, OH, click popup with drive time | Interactive pan/zoom, pin clicks, AI drawer toggle resize without gray tiles |
| **1C** | Unified park+coaster search, filter pills (`Chain`, `Max Drive`, `Visit Length`), `Color By` switcher, mobile `Map \| List` toggle, sister-park distance highlights | Search `"Maverick"`, test chain/drive filters, inspect sister-park distances |
| **2A** | Park Strategy Sheet (read-only): destination overview with curated visit-day badge (`1/2 Day` / `Full Day` / `2 Days` / `3 Days`), park intel (logistics, reliability/weather notes, flat & dark ride highlights, dining, shade), sister-park chips, experience-first coaster cards with per-ride loose-article badges, `MarkdownBlock` port | Verify overview, visit-day badge/filter sync, intel accordions, flat-ride highlights, and expandable coaster cards |
| **2B** | Google Sign-In, Minimal Settings (home base, defaults), live His-and-Hers credit toggles, Night Rides, Never Again, and notes via `DataTransport` | Log rides & personal notes; refresh & verify persistence (demo + Firestore) |
| **2C** | Automatic In-Park Mode (GPS geofence auto-focus + manual toggle + slimmed `GpsQuickLogBanner` shortcut) | Spoof Kings Island coordinates in Chrome DevTools and verify one-handed checklist |
| **3A** | Trip Creator & Route Map (`Trips` v1: create/save loops, order parks across days, loop polylines, leg drive times, Google Maps handoff, interactive Time-to-Conquer trip pacing seeded from Household Defaults) | Create a multi-day loop from Mason, OH and verify route geometry and trip pacing |
| **3B** | Corridor stepping-stone suggestions, `planningMath` driving-cap & double-header feasibility badges, per-day crowd/date overrides, editable day/hotel notes | Pressure-test a real 2026 loop with double-header & detour checks |
| **4A** | Contextual AI Co-Planner (`@google/genai` BYOK key + docked right pane on desktop/unfolded & mobile `AI` tab aware of active park/trip) | Ask park/trip questions side-by-side with the map and strategy sheet |
| **4B** | AI Staged Approvals (`[Approve] / [Reject]` cards for trip edits, catalog patches guided by `docs/CATALOG_EDITORIAL_STANDARDS.md` + `auditCatalogPatch` lint, and bulk historical credit backfills) + header pending badge | Stage, approve, and reject a sample patch with live persistence |
| **5** | Shared History & Memory View (`Log`: His-and-Hers totals, visited parks, global ride/note search, `Credit Gaps` / `Notes` / `Never Again` / `Unridden Anchors`, fast backfill) | UAT browsing, gap checking, note review, and bulk park backfill |
| **6** | Offline PWA (`vite-plugin-pwa`), graceful offline map fallback, `knip` dead-code cleanup, final field polish | Offline reload verification & full gate pass |

> **Slice 2B Firebase Data-Model Decisions**: (1) `src/data/initialCatalog.json` is strictly a one-time initial seed into Firestore `/parks` (triggered only on a server-confirmed `!fromCache` empty collection via an atomic batch) and read-only signed-out local demo fallback; afterward, Firestore `/parks/{parkId}` is the sole live catalog updated strictly per-park in situ. (2) Keep one shared household settings document (`/households/{householdId}`) and isolate each real member's profile and ride credits into `/households/{householdId}/members/{memberUid}` with matching `firestore.rules` allowing both verified household emails read/write access.

---

## 6. Legacy Code Retirement Schedule

* **Keep Permanently**: `src/data/initialCatalog.json` (locked read-only), `scripts/compileSeedCatalog.js`, `seed_data/`, `firestore.rules`, `.env.local`.
* **Port & Retire in Slice 0B**: `src/utils/planningMath.js` (ported to `src/domain/` in Slice 0A), `src/store/*` (replaced by Zustand sync/ui/actions), `src/services/firebase.js` (replaced by `DataTransport`), `src/services/geminiService.js` (3-tool grounded search pattern preserved in git history until Slice 4A), unused `src/App.css`, and starter SVGs.
* **Port & Retire in Slice 1A**: `src/components/LayoutShell.jsx` (Nominatim reverse-geocode + `maximumAge: 0` manual GPS refresh ported to `src/services/locationService.ts`), `GpsQuickLogBanner.jsx`, `App.jsx`, `main.jsx`.
* **Port & Retire in Slice 2A**: `src/components/MarkdownBlock.jsx` → `src/ui/shared/MarkdownBlock.tsx`.
