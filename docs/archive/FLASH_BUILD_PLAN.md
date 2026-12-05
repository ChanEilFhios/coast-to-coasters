# FLASH_BUILD_PLAN.md — Step-by-Step UI Implementation Guide for Flash Medium

All core data compilation, deterministic math/geometry, Redux slices, Firebase `arrayUnion` sync, and the 3-tool BYOK Gemini pipeline are **already implemented and tested**. Do NOT rewrite the foundation modules—import and use them directly.

---

## Foundation Modules Already Built (DO NOT REWRITE)

1. **`src/data/initialCatalog.json`**:
   - Pre-compiled array of all **46 parks** with **328 embedded coasters** matching `SPEC.md` Section 14.1 (`id`, `name`, `former_names`, `city`, `state`, `timezone`, `coordinates`, `chain`, `has_water_park`, `freshness`, `intelligence_markdown`, and `coasters: [...]`).

2. **`src/utils/planningMath.js`**:
   - `calculateHaversineMiles(coordA, coordB)`
   - `estimateRoadDrive(coordA, coordB)` -> `{ straightLineMiles, roadMiles, driveHours, driveMinutes, formattedDriveTime }`
   - `findSisterParksWithinRadius(park, allParks, radiusMiles)`
   - `evaluatePassPrivilegesForPark(park, activeSeasonPasses)`
   - `calculateParkBaselineHours(park, options)` -> `{ durationHours, durationMinutes, visitClassification, activeCoasterCount, eligibleChildCoasterCount, riderSwapCoasterCount }`
   - `calculateUnriddenYield(park, householdCredits, memberUids)` -> `{ operatingTotal, unriddenTotal, unriddenAnchors, unriddenHeadliners, unriddenByMember }`
   - `evaluateCorridorDetour(originCoords, destCoords, waypointCoords, maxDetourMinutes, maxCrossTrackMiles)` -> `{ isForwardProgress, projectionRatio, crossTrackMiles, addedDetourMinutes, isValidCorridorStop }`
   - `detectActiveGeofences(userCoords, parks, accuracyMeters)` -> `{ activeParkGeofenceId, nearbyCoasterId, distanceToParkMiles }`
   - `auditTrip(tripDoc, household, parksById)` -> `{ isValid, warnings, dayMetrics }`

3. **`src/store/` (Redux Store + 4 Minimal Slices)**:
   - `src/store/householdSlice.js`:
     - Selectors: `selectHousehold`, `selectAuthUser`, `selectHouseholdCredits`, `selectHouseholdPreferences`, `selectGeminiApiKey`, `selectCreditStats` (`{ userCount, wifeCount, bothCount, memberCounts, totalOperatingCoasters, parkCompletionById }`).
   - `src/store/catalogSlice.js`:
     - Selectors: `selectParksById`, `selectParkIds`, `selectAllParks`, `selectEnrichedParks` (auto-computes `distance_miles`, `drive_hours`, `drive_time_text`, `operating_coaster_count`, `calculated_duration_hours`, `visit_classification`, `pass_privileges`, `unridden_yield`, `sister_parks`), `selectAllCoastersFlattened`.
   - `src/store/tripsSlice.js`:
     - Selectors: `selectTripsById`, `selectAllTrips`, `selectDraftTrip`.
   - `src/store/uiSlice.js`:
     - Actions: `toggleOutdoorHighContrast()`, `setGeofenceState({ activeParkGeofenceId, nearbyCoasterId })`, `stagePendingApproval(proposal)`, `resolvePendingApproval(patchId)`.
     - Selectors: `selectOutdoorHighContrast`, `selectActiveParkGeofenceId`, `selectNearbyCoasterId`, `selectPendingApprovals`.

4. **`src/services/firebase.js` & `src/services/geminiService.js`**:
   - `logCoasterRide({ coasterId, memberUids, date, timeOfDay, notes, neverAgain })`
   - `updateCoasterCreditMeta({ coasterId, memberUid, neverAgain, notes })`
   - `updateHouseholdSettings(partialHousehold)`
   - `saveTripDocument(tripDoc)` -> `{ trip, audit }`
   - `applyApprovedPatch(patch)`
   - `sendCoordinatorMessage({ messages, store, parkDetailContext })` -> `{ text, toolEvents }`

---

## Strict UI & Ergonomic Rules (`AGENTS.md` & `SPEC.md` Section 12)
- **Pure ES6+ JavaScript ONLY** (`.js`, `.jsx`). Never create `.ts` or `.tsx` files.
- **Typography Floor**: Minimum `text-base` (`16px`) for secondary labels/badges; default `text-lg` (`18px`) for body copy; `text-xl`/`text-2xl` (`20px–24px`) for ride/park titles; `tabular-nums` on all numeric stats. Never use `text-xs` (`12px`).
- **Touch Targets**: Minimum `min-h-12 min-w-12` (`48x48px`) on all interactive buttons, pills, and toggles.
- **Outdoor Sunlight High-Contrast Mode**: Respect `selectOutdoorHighContrast` across the root shell (`bg-slate-950 text-white` default vs. ultra-high-contrast `bg-black text-white border-amber-400` in sunlight mode).
- **Pixel Fold 10 Responsive Layout (`100dvh`)**:
  - Folded Outer Screen (`< 640px`): Single-column view with sticky bottom navigation bar (`h-16`).
  - Unfolded Inner Display (`md: >= 641px`): Left-edge vertical icon navigation rail (`w-16`) + split 2-column master-detail workspace (`grid-cols-12`: 5 cols master list, 7 cols detail pane).
- **Atomic Git Commits**: Run `npm run lint` (`oxlint`) after each step and commit with Conventional Commits (`feat: ...`).

---

## Step-by-Step Build Order for Flash Medium

### Step 1: Root Layout Shell, Markdown Renderer & GPS Quick-Log Banner
1. **`src/components/MarkdownBlock.jsx`**:
   - Lightweight pure-JS component that renders structured `*_markdown` strings (`### Heading`, `- **Label**: Value` bullets, numbered lists, and bold/italic spans) with readable `text-lg` typography.
2. **`src/components/GpsQuickLogBanner.jsx`**:
   - Button/banner that invokes `navigator.geolocation.getCurrentPosition(..., { enableHighAccuracy: true, maximumAge: 90000, timeout: 5000 })`, passes coordinates to `detectActiveGeofences(coords, parks, accuracy)`, dispatches `setGeofenceState`, and renders a one-tap **[Log for Both of Us]** / **[Log for Bob]** / **[Log for Wife]** Day/Night quick-log drawer when inside a park (`activeParkGeofenceId`) or coaster exit (`nearbyCoasterId`).
3. **`src/components/LayoutShell.jsx` & `src/App.jsx`**:
   - Header with Household Credit Counter badge (`userCount` / `wifeCount` / `bothCount`), Outdoor Sunlight High-Contrast toggle (`Sun` icon), and Pending AI Approvals badge.
   - Responsive navigation (bottom bar on `< 640px`, left `w-16` vertical rail on `md:` unfolded Pixel Fold).
   - Clean URL hash or `window.history` route switcher for `/`, `/parks`, `/coasters`, `/credits`, `/trips`, `/chat`, and `/settings`.
- *Verify with `npm run lint` & commit: `feat: build responsive Pixel Fold layout shell, markdown renderer, and GPS quick-log banner`.*

### Step 2: Parks Explorer & Park Intelligence Detail View (`/parks`)
1. **`src/views/ParksExplorerView.jsx`**:
   - Uses `selectEnrichedParks` and `selectCreditStats`.
   - Search bar indexing both `park.name`, `park.city`, `park.state`, and `park.former_names`.
   - Filter pills: Chain (`All`, `Six Flags`, `Herschend`, `United Parks`, `Independent`), Visit Classification (`Half-Day Squeeze`, `Solid Single Day`, `Full-Throttle Day`), Pass Included (`hasPassAdmission`), and Unridden Only (`unriddenTotal > 0`).
   - Sort options: Distance from Home (`distance_miles`), Unridden Credits (`unriddenTotal`), Operating Coasters (`operating_coaster_count`).
   - On unfolded Pixel Fold (`md:grid-cols-12`), clicking a park opens `ParkDetailPane` in the right 7-column pane without losing scroll position.
2. **`src/components/ParkDetailPane.jsx`**:
   - Displays park header, `former_names` subtitle, distance/drive hours from Mason, OH, Passholder badges (Admission, Dining, Fast Lane), and interactive **Time-to-Conquer Calculator** (allowing on-the-fly toggling of `touringStyle`, `partyPace`, `fastpassStrategy`, and Child Height/Rider Swap via `calculateParkBaselineHours`).
   - Renders `park.intelligence_markdown` via `<MarkdownBlock />` and lists nearby `sister_parks`.
   - Renders the embedded `park.coasters` roster with one-tap ride logging (`logCoasterRide`) and expandable coaster `intelligence_markdown`.
- *Verify with `npm run lint` & commit: `feat: implement Parks Explorer and Park Intelligence detail pane with live pacing calculator`.*

### Step 3: Coaster Matrix (`/coasters`) & His-and-Hers Credit Matrix (`/credits`)
1. **`src/views/CoastersMatrixView.jsx`**:
   - Uses `selectAllCoastersFlattened`.
   - Search indexing `coaster.name`, `coaster.former_names`, `coaster.park_name`, and `coaster.type`.
   - Filter by Prestige Tier (`anchor`, `headliner`, `supporting`, `kiddie`), Status (`operating`, `sbno`, `defunct`), and Unridden status.
2. **`src/views/CreditsMatrixView.jsx`**:
   - Side-by-side His-and-Hers matrix for Bob (`usr_01hk000001`) and Wife (`usr_01hk000002`).
   - Filter pills: **All**, **Credit Gaps (One Rode, Other Hasn't)**, **Both Ridden**, **Unridden by Both**, **Night Rides Logged**, and **One-and-Done (`never_again`)**.
   - One-tap buttons on each row: **[Log Both (Day)]**, **[Log Both (Night)]**, individual member log toggles, `never_again` toggle, and inline personal ride notes editor (`updateCoasterCreditMeta`).
- *Verify with `npm run lint` & commit: `feat: build Coaster Matrix and His-and-Hers Credit Matrix with one-tap dual logging`.*

### Step 4: Digital TripTik Hub & Expedition Builder (`/trips`)
1. **`src/views/TripsHubView.jsx`**:
   - Lists active and planned trips from `selectAllTrips` + button to create a new TripTik (`saveTripDocument`).
   - **Digital TripTik Viewer**:
     - Day selector tabs (`?day=1`, `?day=2`, etc.).
     - Displays deterministic **Constraint Auditor** badges (`auditTrip`) at the top of the trip (highlighting any driving ceiling, double-header transit,combined fatigue, or extrapolated calendar warnings).
     - Renders each day's **Road Strip** (`drive_legs` with `duration_hours`, `distance_miles`, and `road_strip_markdown`), **Park Battle-Plan Strip** (`parks` with `calculated_duration_hours`, `calendar_source` badge, target coasters, and `park_strip_markdown`), and **Evening Strip** (`evening_strip_markdown`).
     - Interactive **Corridor Detour Calculator** widget allowing the user to test any candidate waypoint park between two stops using `evaluateCorridorDetour`.
     - Interactive **Packing Checklist** with one-tap checkboxes persisted via `saveTripDocument`.
- *Verify with `npm run lint` & commit: `feat: implement Digital TripTik Expedition Hub, constraint auditor badges, and corridor detour widget`.*

### Step 5: BYOK Gemini AI Coordinator (`/chat`) & Household Settings (`/settings`)
1. **`src/views/ChatCoordinatorView.jsx`**:
   - Conversational chat interface calling `sendCoordinatorMessage({ messages, store, parkDetailContext })`.
   - Quick-prompt starter chips (e.g., *"Plan a 4-day Pennsylvania coaster loop"*, *"What's the magic seat on Magnum XL-200?"*, *"Verify 2026 operating status for Top Thrill 2"*, *"Backfill all operating coasters at Kings Island for both of us"*).
   - Renders grounded search citations when `searchWeb` fires, TripTik links when `saveTrip` fires, and interactive **[Approve Patch] / [Reject]** diff cards for items in `selectPendingApprovals` (calling `applyApprovedPatch`).
2. **`src/views/HouseholdSettingsView.jsx`**:
   - Form editing `household.home_base`, `household.preferences` (driving ceilings, detour minutes, pacing style, brand blacklist), `household.active_season_passes` (including `fastlane_excluded_park_ids` and `dining_excluded_park_ids`), and the BYOK `gemini_api_key` input (`updateHouseholdSettings`).
3. **`src/views/DashboardView.jsx` (`/`)**:
   - High-impact overview combining Household Credit Summary (`selectCreditStats`), Active TripTik countdown card, Top Unridden High-Yield Parks within driving range, and quick navigation.
- *Verify with `npm run lint` & `npm run build`, then commit: `feat: complete AI Travel Coordinator chat, diff approval cards, dashboard, and household settings`.*

