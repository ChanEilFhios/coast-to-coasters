# Coast to Coasters (C2C) — Architecture & Micro-Slice Plan

> **Status**: `DRAFT — Pending Adversarial Red-Team Review before Slice 0A`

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
* **Quality & Verification**: `tsc --noEmit`, `oxlint`, `vitest`, `scripts/arch-eval.mjs`, and milestone `knip` dead-code audits.
* **Explicitly Excluded**:
  * *TanStack Query* (conflicts with Firestore's real-time `onSnapshot` + IndexedDB sync engine).
  * *React Hook Form* (unnecessary ceremony for map, dial, and 1-tap toggle UI; controlled inputs + `zod` suffice).
  * *Playwright + MSW in Slice 0* (Vitest + Antigravity's Chrome `browser` subagent give better coverage without Firebase WebChannel mock fragility).
  * *Heavy ESLint + Husky stack* (replaced by `tsc` + `oxlint` + `scripts/arch-eval.mjs`).

---

## 2. Strict Unidirectional Data Flow (UDF) Layer Boundaries

Dependencies flow strictly downward (`ui -> state -> services -> domain`), enforced mechanically by `scripts/arch-eval.mjs`:

| Directory | Responsibility | Permitted Imports | Prohibited |
| :--- | :--- | :--- | :--- |
| `src/domain/` | Pure TS types, Zod schemas, `planningMath.ts`, `urlState.ts`, pure filters/selectors | None external (`zod` allowed) | I/O, state stores, React, DOM, `fetch` |
| `src/services/` | `DataTransport` (Firestore + Local Demo adapter), Auth, GPS, Reverse Geocode, Gemini client (`transport -> zod.parse -> domain`) | `domain/` | UI state, React components, raw unvalidated returns |
| `src/state/sync/` | Read-only in-memory snapshot mirrors (`catalog`, `household`, `trips`) populated solely by `DataTransport` subscriptions | `domain/` | UI-callable domain mutators, `services/` imports |
| `src/state/ui/` | Ephemeral UI flags (`aiPanelOpen`, `mobileExploreMode`, `gpsStatus`) | `domain/` | Importing `state/sync/` or `services/`, duplicating URL state |
| `src/state/actions/` | Synchronous (`void`) command coordinators: double-tap pending guards, Zod validation, `try/catch/finally`, declarative errors | `domain/`, `services/`, `state/sync/` | Returning raw promises to JSX handlers |
| `src/ui/` | Pure synchronous presentation (`layout/`, `map/`, `explore/`, `trips/`, `log/`, `ai/`, `settings/`) | `domain/`, `state/` | Importing `services/`, calling `fetch()`, `async/await` in event handlers |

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
| **0A** | TypeScript (`strict: true`), `vitest`, `zod`, `react-error-boundary`, `knip`, slim `AGENTS.md`, Day-1 skills, `scripts/arch-eval.mjs`, `src/domain/` types/schemas/`planningMath.ts`/`urlState.ts` + unit tests | `npm run gate` green on new `domain/` layer |
| **0B** | Drop Redux Toolkit; implement `DataTransport` (Firestore + LocalStorage Demo fallback), `src/state/sync/`, `src/state/ui/`, `src/state/actions/` + store/transport unit tests | `npm run gate` green; round-trip read/write verified in Vitest |
| **1A** | 3-Breakpoint CSS Grid Shell (`Explore`, `Trips`, `Log` + desktop/unfolded AI drawer toggle + mobile `AI` tab + `Settings`), URL hash routing, GPS location pill | Browser check at 390×844, 840×700, 1440×900 with placeholder views |
| **1B** | Install `leaflet`; build isolated `<ParkMap />` (`isolate` wrapper + `ResizeObserver`), all 46 chain-colored pins centered on Mason, OH, click popup with drive time | Interactive pan/zoom, pin clicks, AI drawer toggle resize without gray tiles |
| **1C** | Unified park+coaster search, filter pills (`Chain`, `Max Drive`, `Visit Length`), `Color By` switcher, mobile `Map \| List` toggle, sister-park distance highlights | Search `"Maverick"`, test chain/drive filters, inspect sister-park distances |
| **2A** | Park Strategy Sheet (read-only): interactive Time-to-Conquer dial, park intel (vibe, shade, dining), sister-park chips, experience-first coaster cards | Tune pace/day/Fast Lane toggles and verify duration classification updates |
| **2B** | Google Sign-In, Minimal Settings (home base, season passes, defaults), live His-and-Hers credit toggles, Night Rides, Never Again, and notes via `DataTransport` | Log rides & personal notes; refresh & verify persistence (demo + Firestore) |
| **2C** | Automatic In-Park Mode (GPS geofence auto-focus + manual toggle + slimmed `GpsQuickLogBanner` shortcut) | Spoof Kings Island coordinates in Chrome DevTools and verify one-handed checklist |
| **3A** | Trip Creator & Route Map (`Trips` v1: create/save loops, order parks across days, loop polylines, leg drive times, Google Maps handoff) | Create a multi-day loop from Mason, OH and verify route geometry |
| **3B** | Corridor stepping-stone suggestions, `planningMath` driving-cap & double-header feasibility badges, editable day/hotel notes | Pressure-test a real 2026 loop with double-header & detour checks |
| **4A** | Contextual AI Co-Planner (`@google/genai` BYOK key + docked right pane on desktop/unfolded & mobile `AI` tab aware of active park/trip) | Ask park/trip questions side-by-side with the map and strategy sheet |
| **4B** | AI Staged Approvals (`[Approve] / [Reject]` cards for trip edits, catalog patches, and bulk historical credit backfills) + header pending badge | Stage, approve, and reject a sample patch with live persistence |
| **5** | Shared History & Memory View (`Log`: His-and-Hers totals, visited parks, global ride/note search, `Credit Gaps` / `Notes` / `Never Again` / `Unridden Anchors`, fast backfill) | UAT browsing, gap checking, note review, and bulk park backfill |
| **6** | Offline PWA (`vite-plugin-pwa`), graceful offline map fallback, `knip` dead-code cleanup, final field polish | Offline reload verification & full gate pass |
