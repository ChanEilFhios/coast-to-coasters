# Coast to Coasters (C2C) — Living Product Specification (v2)

> **Status**: Active Product Spec (supersedes archived baseline in [SPEC.md](file:///home/bobrien/projects/coast-to-coasters/docs/archive/SPEC.md))

---

## 1. Product Purpose & Personas

Coast to Coasters is a spatial theme-park strategy, road-trip loop planner, and shared roller coaster memory Progressive Web App (PWA) for a two-person household based in **Mason, OH** (Brendan & wife).

* **Brendan (Strategist / Planner)**: Primarily uses Desktop and Unfolded Pixel Fold to explore regional park clusters on a map, tune Time-to-Conquer pacing, evaluate driving feasibility, and build multi-day road trips alongside an AI co-planner.
* **Wife (In-Park & Memory Viewer)**: Primarily uses a folded phone at parks for one-handed ride logging and food/shade tips, and browses shared ride history, notes, and credit gaps off-site without wading through route math.

---

## 2. Feature Priority Hierarchy

1. **Park Strategy (Highest Priority)**: Curated recommended visit days (`1/2 Day` / `Full Day` / `2 Days` / `3 Days`, shifted by Household `Touring Style` defaults) paired with reliability/weather notes, park vibe, shade/heat strategy, notable flat & dark ride highlights, signature dining gems, nearby sister-park clusters, park- and ride-level loose-article policies, and experience-first ride profiles (*why* a coaster is memorable—not raw stat spreadsheets).
2. **Road Trips**: Spatial park clusters color-coded by chain, multi-day circular loops returning to Mason, OH, interactive Time-to-Conquer trip & day modeling (`Touring Style`, `Party Pace`, `Day/Crowds` tied to trip dates, and `Credit Scope`, seeded from Household Defaults), driving-cap and sister-park double-header feasibility rules, "on-the-way" corridor stepping-stones, day/hotel notes, and one-tap Google Maps leg handoff.
3. **Credits & Ride Memory**: Shared His-and-Hers ride tracking, credit gaps ("one rode, other hasn't"), night rides, `never_again` flags, and personal ride notes that feed directly back into future return-trip planning.

---

## 3. Information Architecture & Smart Default Landing

* **No Standalone Dashboard Tab**: Users should never click past generic summary cards to reach what they opened the app to do.
* **Smart Default Landing**:
  * **At a Park (GPS Geofence Active)**: Opens directly into that park's **In-Park View**, with a one-tap `← Map` action and persistent navigation so any tool remains reachable at all times.
  * **Off-Site**: Opens directly into **`Explore`** (Map-First Atlas) centered on Mason, OH. When a saved trip spans today's date, a compact top banner offers a one-tap jump to that active trip.
* **Top-Level Navigation**:
  * **Desktop / Unfolded (`>= 768px`)**: Left vertical navigation rail with **3 pillars** (`Explore`, `Trips`, `Log`), a toggleable **AI Panel** control, and **Settings** pinned at the bottom.
  * **Folded Phone (`< 768px`)**: Fixed bottom grid row with **4 tabs** (`Explore`, `Trips`, `Log`, `AI`), with **Settings** in the top-right header.
* **3-Breakpoint Responsive Workspace**:
  * **`< 768px` (Folded Phone)**: Focused single-task views (`Explore` uses a `Map | List` toggle with a slide-up Park sheet; dedicated `AI` tab).
  * **`768px–1023px` (Unfolded Pixel Fold)**: Two-column split — Left (~55%) stacks the Map above scrollable Park/Trip details; Right (~45%) displays the collapsible Docked AI Chat.
  * **`>= 1024px` (Desktop)**: Three-pane studio — Map + Park/Trip Strategy Pane + collapsible Docked AI Chat visible simultaneously.

---

## 4. Core Views

* **`Explore` (Spatial Park Atlas & Strategy Dossier)**:
  * Interactive chain-colored park map (`Color By`: Chain / Visit Length / Visited).
  * Unified search bar matching both parks and coasters (e.g., searching a ride selects its park and highlights the ride).
  * Filter pills for chain, max drive time from home, visit duration tier, and unridden headliners; clicking a park reveals drive times from home and highlights nearby sister parks.
  * Dual-mode Park Sheet (**Strategy Mode** off-site: destination overview with curated visit-day badge, park intel including reliability/weather notes, notable flat & dark rides, sister parks, experience-first ride roster with per-ride loose-article badges + His-and-Hers credit/note updates; **In-Park Mode** on-site: one-handed checklist at the top with quick ride/note/dining tabs).
* **`Trips` (Road Trip Loops & Feasibility)**:
  * Interactive route loops drawn on the map showing directed leg drive times, interactive Time-to-Conquer trip/day pacing & crowd controls (seeded from Household Defaults in `Settings`), corridor stepping-stone parks along highway arteries, `planningMath` constraint health badges (driving caps, double-header rules), day/hotel notes, and Google Maps handoff.
* **`Log` (Shared Ride Memory & History — Wife-Friendly View)**:
  * His-and-Hers progress snapshot (`X / 46` parks, personal and shared credit counts), visited park cards, global ride/note search, filters (`Credit Gaps`, `Our Notes`, `Night Rides`, `Never Again`, `Unridden Anchors`), and fast park-level credit backfill.
* **`AI` (Context-Aware Co-Planner)**:
  * BYOK Gemini assistant seeded automatically with whichever park or trip is currently open, featuring inline `[Approve] / [Reject]` cards for staged trip updates, catalog patches, and bulk credit backfills.
* **`Settings`**:
  * Google Sign-In, household home base, default pacing/driving limits, brand exclusions, and BYOK Gemini API key management. (Season Passes, Fast Lane, Meal Plan modeling, expanded flat-ride features beyond current highlights, and optional water-park ride coverage are intentionally deferred until future discussions.)

---

## 5. Explicit Non-Goals

* Not an RCDB-style statistical comparison spreadsheet.
* Not an over-engineered AAA turn-by-turn TripTik brochure or live turn-by-turn GPS navigator.
* No standalone `Dashboard` tab.
* No multi-tenant SaaS backend (strictly a 2-member Firebase household with offline persistence).
