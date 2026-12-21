# Catalog Editorial Standards (`docs/CATALOG_EDITORIAL_STANDARDS.md`)

> **Status**: Active Reference — Mandatory spec for all park/coaster updates and the **Slice 4B** in-app AI catalog tools (`add_park`, `enrich_park`).  
> **Schema Source of Truth**: [src/domain/schemas.ts](file:///home/bobrien/projects/coast-to-coasters/src/domain/schemas.ts) (`ParkSchema` / `CoasterSchema`).

---

## 1. Voice, Tone & Calibration

* **Consensus-first, never personal**: Write for any enthusiast couple using the app, grounded in broad enthusiast consensus and awards (e.g., Golden Ticket Awards Top 50 Steel/Wood, widely held ride reputation) — never reference a user's personal ride history, home location, or private opinions.
* **Balanced ride appreciation**: Value pacing, sweeping terrain flow, laterals, theming, heritage, night-ride atmosphere, and family charm equally alongside raw airtime or intensity. Avoid ejector-only hype.
* **Positive & matter-of-fact**: Describe what makes a park or coaster distinctive without snark, sarcasm, or calling out specific "bad" rides by name inside park-level summaries.
* **Neutral factual scope**: Record objective operational facts (`skip_the_line_name`, `parking_note`, `loose_article_policy`). Do **not** add season-pass tiers, Fast Lane pricing, or meal-plan modeling (deferred).
* **Structured JSON only**: Populate every schema field directly. Never concatenate facts into glued markdown blobs.

---

## 2. Park-Level Editorial Rules (`ParkSchema`)

| Field | Editorial Standard |
| :--- | :--- |
| `overview` | **Destination-first** (2–3 concise sentences). Capture the whole park — heritage, atmosphere, setting, standout non-coaster draws, food culture, and vibe — not just its coaster count. |
| `lineup_summary` | **High-level, name-free, positive** (1 sentence). Characterize coaster variety, scale, and standout styles shown at the top of the `Coasters` tab. **Never** list individual coaster names (the sorted roster sits directly beneath it) and **never** single out weak rides by name. |
| `recommended_days` | One of `0.5 \| 1 \| 2 \| 3`, calibrated to a **balanced** enthusiast visit (the UI shifts this dynamically by the household's `touring_style`). Example anchors: `3` = Cedar Point; `2` = Kings Island, Hersheypark, Dollywood, Silver Dollar City, Canada's Wonderland, SFGAm, SFGAdv. |
| `operating_calendar` | `{ summary, daily_window, weekend_only_windows }` — keep `daily_window` and `weekend_only_windows` clean and concise (`null` when not applicable). |
| `seasonal_events` | Array of `{ name, when, description }` — factual, concise, verified against official park sources. |
| `reliability_and_weather_note` | Operational uptime and wind/rain/temperature closure risk (displayed under **Strategy & Tips**, not Calendar). Leave `""` if no notable park-wide quirk exists. |
| `loose_article_policy` & `loose_article_note` | Enum `'bins' \| 'free_lockers' \| 'paid_lockers' \| 'mixed'` plus concise practical advice (backpack/pocket guidance for **Before You Go**). |
| `parking_note` & `skip_the_line_name` | Concise factual notes (displayed under **Before You Go**). Avoid volatile ticket dollar prices unless helpful as general context. |
| `shade_rating` & `topography` | Enum values (`Excellent \| Good \| Moderate \| Poor \| Indoor`; `Flat \| Rolling Hills \| Steep / Mountain`). |
| `beyond_coasters` | Short, high-signal bullet list of non-coaster draws (water park, shows, heritage icons, dark rides, scenery). |
| `notable_flat_rides` | Array of `{ name, category, note }` (`thrill_flat \| dark_ride \| classic_flat \| water_ride \| observation`) — highlight genuinely standout flats/dark rides only. |
| `rope_drop_strategy` | Concise, actionable morning game plan (under **Strategy & Tips**). |
| `shade_and_heat_notes` | Practical midday cooling/indoor/shade strategy (under **Strategy & Tips**). |
| `dining` | Structured `{ overview, must_eats[], best_times_and_tips }` — favor signature park/local gems over generic chain food. |
| `lodging_and_area` | Brief area/overnight guidance (no fabricated prices; the UI supplies a live Google Hotels search link). |
| `other_notes` | Catch-all for genuinely useful park quirks that don't fit above (otherwise `""`). |
| `freshness` | Always populate `{ last_verified_at: "YYYY-MM-DD", verification_source, status_notes }`. |

---

## 3. Coaster-Level Editorial Rules (`CoasterSchema`)

* **Experience-first `ride_profile`**: Focus on *why* the ride is memorable — sensation, layout flow, setting, pacing, signature moments, and atmosphere — rather than repeating raw stat numbers that already appear in the Specs grid.
* **Orthogonal classification (do not conflate)**:
  * `tier`: `'world_class' | 'standout' | 'solid' | 'filler'` — anchored to Golden Ticket Awards Top 50 Steel/Wood & broad enthusiast consensus.
  * `audience`: `'thrill' | 'family' | 'kiddie'`.
  * `typical_wait`: `'high' | 'moderate' | 'low'` — decoupled from `tier` (a `solid` low-capacity ride can be `'high'`; a high-capacity headliner can be `'moderate'`).
  * `night_ride_tier`: `'legendary' | 'great' | 'standard'`.
* **Complete metadata on every operating coaster**:
  * Always populate `manufacturer`, `opened_year`, `restraint_type`, `consensus_rating` (`0–5`), `thrill_intensity` (`1–5`), `capacity_tier` (`High | Medium | Low`), and `is_indoor`.
  * Populate `clone_model` whenever the ride is a cloned/production layout (e.g., Vekoma Boomerang, Premier Sky Rocket II, B&M Batman invert).
  * Populate per-coaster `loose_article_policy` (`bins | zipper_pockets | free_lockers | paid_lockers | metal_detector`) on **every** operating coaster at `mixed` and `paid_lockers` parks.
* **Accurate status tracking**:
  * Use `operating | sbno | under_retrack | closed_for_season | defunct`.
  * Populate `closed_year` for `defunct` rides and a concise `status_note` for any non-operating coaster.

---

## 4. Golden Reference Examples

### `lineup_summary`
* **Good (Kings Island):**
  > `"Deep, remarkably balanced collection spanning five world-class wood and steel headliners alongside classic family, indoor launched, and heritage coasters."`
* **Bad:**
  > `"Deep collection anchored by The Beast, Orion, Diamondback, Mystic Timbers, and Banshee with no weak links outside Invertigo."` *(Lists specific coaster names redundant with the list below + negatively singles out a ride.)*

### `overview`
* **Good (destination-first):**
  > `"One of North America's most balanced regional theme parks, combining classic Coney Island heritage, strong Cincinnati local dining, reliable operations, and deep coaster variety."`
* **Bad:**
  > `"15 operating roller coasters including a giga, hyper, and wooden coaster."` *(Reads like a coaster checklist instead of describing the destination.)*

### `ride_profile`
* **Good (experience-first):**
  > `"540° enclosed double helix, 35 wooded acres, subterranean tunnels, legendary night rides"`
* **Bad:**
  > `"110 ft tall, 64.8 mph, 7,361 ft long wooden coaster opened in 1979."` *(Duplicates the structured Specs grid.)*

---

## 5. Slice 4B In-App AI Enforcement Pipeline

When `add_park` and `enrich_park` Gemini tools are wired in **Slice 4B**, enforce these standards across **4 layers**:

1. **System Prompt Injection**: Load a concise `src/domain/` prompt constant derived directly from Sections 1–3 into every catalog-proposal Gemini call.
2. **Few-Shot Golden Examples**: Include the Section 4 good/bad examples verbatim so length, tone, and calibration stay anchored.
3. **Google Search Grounding**: Require live web search grounding for factual fields (operating status, opening/closing years, manufacturers, loose-article policies, seasonal events, calendars) and stamp `freshness.last_verified_at` + `verification_source`.
4. **Automated Lint (`auditCatalogPatch` in `src/domain/`) + Human Approval**:
   * Every AI proposal must pass `ParkSchema.safeParse()` first.
   * Run pure mechanical checks before surfacing `[Approve] / [Reject]` diff cards (never auto-write directly to Firestore `/parks`):
     * **Name-leak check**: Flag if `lineup_summary` mentions any of the park's own `coaster.name` values.
     * **Completeness check**: Flag operating coasters missing `manufacturer`, `opened_year`, or `restraint_type` (or missing `loose_article_policy` at `mixed`/`paid_lockers` parks).
     * **Calibration check**: Flag outliers such as `world_class` coasters rated `< 4.5` or unexpected negative phrasing in `lineup_summary`.
   * Surface any lint warnings directly on the `[Approve] / [Reject]` review card so Brendan can reject or refine before committing to Firestore.
