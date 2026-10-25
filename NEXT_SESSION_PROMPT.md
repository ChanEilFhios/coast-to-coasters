# Next Session Handoff Prompt (Argon Medium -> Flash Medium Prep)

Copy and paste the block below if starting a fresh chat session tomorrow morning:

---

```text
Please read `AGENTS.md` and `SPEC.md` carefully. We have finalized and simplified our architecture in `SPEC.md` (3 Firestore collections: `parks` with embedded `coasters`, `households` with `arrayUnion` credits, and `trips`; hybrid discrete-fields + `*_markdown` intelligence schema; and a 3-tool BYOK Gemini pipeline).

Before I switch models to Flash Medium to build out the React UI components, I want you (Argon Medium) to build the 4 high-leverage foundation & guardrail pieces so Flash Medium has zero ambiguity:

1. **Compile Seed Data to Match Section 14.1 (`src/data/initialCatalog.json`)**:
   - Write and run a deterministic Node script (`scripts/compileSeedCatalog.js`) that merges `seed_data/parse_master_catalog.json` (46 parks) and `seed_data/region_1_rides.json` through `region_6_rides.json` (328 coasters) into `src/data/initialCatalog.json`.
   - Each park object must match Section 14.1 of `SPEC.md` (`id`, `name`, `former_names`, `city`, `state`, `country`, `timezone`, `coordinates`, `chain`, `has_water_park`, `freshness`, `intelligence_markdown`, and embedded `coasters: [...]` where each coaster has discrete stats + `intelligence_markdown`).

2. **Pure-JS Deterministic Math & Geometry Engine (`src/utils/planningMath.js`)**:
   - Implement clean, exported pure functions matching Sections 10 & 14 of `SPEC.md`:
     - Haversine distance (`1.28x` winding factor, `58 mph` average speed) & sister park clustering within `sister_park_cluster_radius_miles`.
     - Park Time-to-Conquer `T_baseline` calculator (prestige tier weights, low-capacity bottleneck penalty `+20m`, base buffer `+90m`, `M_style`, `M_pace`, `M_fastpass`, and child height / rider-swap `+25m` adders).
     - Unridden credit-yield counts (`{ unriddenTotal, unriddenAnchors, unriddenHeadliners }`).
     - 2D vector cross-track corridor projection (`0 < proj_AB(W) < |AB|` and `d_cross <= 18-22 miles`).
     - Deterministic Constraint Auditor (`auditTrip(tripDoc, household, parksById)`) that validates driving ceilings (`4.5h` park day / `7.5h` travel day), double-header transit (`<= 90m` + Half-Day Squeeze), and corridor detours.

3. **Core State, Firebase & AI Plumbing**:
   - `src/services/firebase.js`: Firestore initialization with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })`, single-path `onSnapshot` listeners, and atomic `arrayUnion` credit logging helper.
   - `src/store/`: Redux store + the 4 minimal slices (`householdSlice.js`, `catalogSlice.js` with `selectEnrichedParks`, `tripsSlice.js`, `uiSlice.js`).
   - `src/services/geminiService.js`: BYOK `@google/genai` client implementing the 3-tool pipeline (`searchWeb` isolated in a grounded sub-call, `saveTrip` wired to `auditTrip`, and `proposeCatalogOrCreditPatch` dispatching to `uiSlice.pendingApprovals`), plus compact pre-computed park context injection and the split epistemic system prompt from Section 13.6.

4. **Flash Medium Implementation Checklist (`FLASH_BUILD_PLAN.md`)**:
   - Create a concise, step-by-step UI implementation checklist with exact file paths, component responsibilities, and imports so I can hand the rest of the UI coding over to Flash Medium step by step.

Follow all rules in `AGENTS.md` (pure ES6+ JS only, verify with `npm run lint`, atomic Conventional Commits).
```
