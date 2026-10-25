# Coast to Coasters (C2C) - System Architecture & Product Specification

## 1. Project Overview & Vision
"coast-to-coasters" is a progressive web application (PWA) designed for couples and families to:
1. **Track Coaster Credits**: Log individual and joint coaster rides in real-time with an intuitive, unified His-and-Hers matrix.
2. **Plan Expeditions & Road Trips**: Build realistic, multi-day theme park itineraries backed by mathematical pacing models and road-tested driving safety constraints.
3. **Explore Parks with High-Density Intelligence**: Access rich park and coaster intelligence (visit classifications, crowd multipliers, signature food, shade ratings, and sister park clusters).
4. **AI-Powered Travel Coordinator (BYOK)**: Use an integrated Gemini chat assistant that can autonomously query catalog data, evaluate trip pacing, generate hotel/restroom logistics, and expand the park/coaster catalog on demand.

---

## 2. Technology Stack & Architectural Constraints

* **Frontend Framework**: React 19 (Pure ES6+ JavaScript, strictly NO TypeScript).
* **Build Tooling & Dev Server**: Vite 8 with `@vitejs/plugin-react` (Oxc engine) and Oxlint for lightning-fast linting.
* **Styling**: Tailwind CSS v4 (configured via `@tailwindcss/vite`) with semantic HTML and responsive, mobile-first design.
* **UI Icons**: `lucide-react` (tree-shaken by Vite). No heavy third-party UI component suites.
* **State Management**: Redux Toolkit (`createSlice`) with pure synchronous reducers. 
  - Strictly no RTK Query or Axios.
  - Immer-driven direct state mutations inside slice reducers.
  - Real-time data synchronization directly bridging Firebase `onSnapshot` listeners to synchronous Redux actions.
* **Authentication**: Firebase Authentication with Google Sign-In.
* **Database & Offline Sync**: Cloud Firestore with offline persistence enabled (IndexedDB backing).
* **PWA & Offline Asset Caching**: `vite-plugin-pwa` with Workbox for zero-latency app shell loading in cellular dead zones.
* **AI Engine**: Google Gemini API via client-side Bring-Your-Own-Key (BYOK) with structured tool calling.

---

## 3. Mathematical "Time-to-Conquer" Pacing Engine

The engine models realistic visit duration using ride inventory weighting, touring scope, group pace, calendar congestion, and queue-bypass status.

### 3.1 The Baseline Calculation Formula
$$T_{\text{baseline}} = \left( T_{\text{coasters}} \times M_{\text{lap}} + T_{\text{flats}} + T_{\text{waterpark}} + T_{\text{transit}} \right) \times M_{\text{calendar}} \times M_{\text{fastpass}}$$

### 3.2 Component Definitions & Multipliers

#### A. Coaster Time Component ($T_{\text{coasters}}$) & Active Roster Filtering
Before summing coaster times, the engine filters the park's coaster roster to an **Active Target Set ($C_{\text{active}}$)**:
1. **Operational Filter**: Strictly exclude coasters where `status !== "operating"` (excludes `sbno`, `under_retrack`, `closed_for_season`, `defunct`).
2. **Preference & Safety Filter**: Exclude coasters where all active riders have flagged `never_again: true`, or coasters exceeding child height limits when `rider_swap_enabled === false`.
3. **Credit Scope Filter**: In `"1-and-Done"` mode ($M_{\text{lap}} = 1.00$), optionally scope $C_{\text{active}}$ strictly to **unridden credits** (plus explicit re-ride selections); in `"Balanced"` or `"Marathon"` modes, include all unridden credits plus ridden `anchor` and `headliner` coasters.

Coaster queues and dispatch cycle times scale by ride prestige, physical complexity, and demand across $C_{\text{active}}$:
$$T_{\text{coasters}} = (N_{\text{giga/hyper/RMC}} \times 50\text{ min}) + (N_{\text{mid-tier}} \times 30\text{ min}) + (N_{\text{kiddie/family}} \times 15\text{ min}) + (N_{\text{low-capacity-shuttle}} \times 20\text{ min})$$
* **$N_{\text{giga/hyper/RMC}}$ (Anchor Titans)**: Marquee headliners with high demand. Budget $50\text{ minutes}$ each (queue, dispatch, ride cycle, exit).
* **$N_{\text{mid-tier}}$ (Headliners & Classics)**: Standard adult coasters, loopers, mine trains, and woodies. Budget $30\text{ minutes}$ each.
* **$N_{\text{kiddie/family}}$ (Junior & Gateways)**: Secondary family attractions and junior coasters. Budget $15\text{ minutes}$ each.
* **$N_{\text{low-capacity-shuttle}}$ (Capacity Bottlenecks)**: Low-throughput rides (Euro-Fighters, wild mice, S&S Free Spins, single-train shuttles). Budget $+20\text{ minutes}$ over standard mid-tier times during peak midday hours.

#### B. Re-Ride / Lapping Multiplier ($M_{\text{lap}}$)
* **Single-Credit Hunter ("1-and-Done")**: $M_{\text{lap}} = 1.00$ (Ride each coaster once, move on).
* **Balanced Visit**: $M_{\text{lap}} = 1.25$ (Re-ride 1–2 favorites; standard family approach).
* **Enthusiast Marathon**: $M_{\text{lap}} = 1.60$ (Lap the top 3–4 headliners multiple times, including night rides).

#### C. Attraction Scope Add-Ons ($T_{\text{flats}}, T_{\text{waterpark}}$)
* **Coasters Only**: $T_{\text{flats}} = 0\text{ min}$, $T_{\text{waterpark}} = 0\text{ min}$.
* **Coasters + Signature Dark Rides & Top Flats**: $+90\text{ minutes}$ (Adds signature drop towers, giant frisbees, and indoor dark rides).
* **Full Park Completion**: $+180\text{ minutes}$ (Adds secondary flat rides, live stunt/musical shows, and scenic transport rides).
* **Integrated Water Park Combo**: $+210\text{ minutes}$ (Dedicated $3.5\text{ hours}$ for water coasters, wave pools, and slide complexes).

#### D. Party Pace & Midway Transit Buffer ($T_{\text{transit}}$)
* **Agile Adults / Solo Traveler**: $+30\text{ minutes}$ (Minimal resting, brisk walking pace, quick counter meals).
* **Family with Young Children / Stroller**: $+90\text{ minutes}$ (Stroller parking, bathroom stops, rider-swap splits, midway snack rests).

#### E. Day-of-Week & Seasonality Multiplier ($M_{\text{calendar}}$)
* **Midweek Shoulder Season** (Tue/Wed in May, June, late August): $M_{\text{calendar}} = 0.75$ (Walk-on conditions; queues rarely exceed 15–20 min).
* **Standard Summer Weekday** (Mon/Thu): $M_{\text{calendar}} = 1.00$ (Baseline expectations; headliners run 30–45 min).
* **Peak Summer Weekend** (Friday / Sunday in July): $M_{\text{calendar}} = 1.30$ (Headliners reach 60–75 min).
* **Peak Saturday Summer**: $M_{\text{calendar}} = 1.55$ (Heavy midway congestion; headliners reach 75–90 min).
* **October Saturday / Halloween Haunt**: $M_{\text{calendar}} = 1.85$ (Extreme congestion; 90–120+ min queues; security checkpoints congested).

#### F. Skip-the-Line Multiplier ($M_{\text{fastpass}}$)
* **Standby Queue Only**: $M_{\text{fastpass}} = 1.00$.
* **Top-Tier Skip-the-Line Pass** (Fast Lane Plus / Flash Pass Ultimate): $M_{\text{fastpass}} = 0.55$ (Bypasses $45\%$ of gross wait time).

### 3.3 Park Visit Classifications
Based on calculated $T_{\text{baseline}}$, every park is classified into one of four logistical duration tiers:

| Classification | Duration Budget | Representative Regional Examples |
| :--- | :--- | :--- |
| **1. Half-Day Squeeze** | $\le 4.5\text{ Hours}$ | Stricker's Grove, Camden Park, DelGrosso's, Lakemont Park, Columbus Zoo, Bay Beach, Little Amerricka, Memphis Kiddie Park |
| **2. Solid Single Day** | $5.0\text{ to }8.5\text{ Hours}$ | Kentucky Kingdom, Holiday World, Waldameer, Indiana Beach, Six Flags St. Louis, Knoebels, Dorney Park, Darien Lake, Seabreeze |
| **3. Full-Throttle Day** | $9.0\text{ to }12.0\text{ Hours}$ | Kings Island, Carowinds, Dollywood, Hersheypark, Kings Dominion, Six Flags Great America, Busch Gardens Williamsburg, Six Flags Great Adventure, Silver Dollar City |
| **4. Multi-Day Required** | $14.0+\text{ Hours}$ ($1.5\text{ to }2.0\text{ Days}$) | Cedar Point, Canada's Wonderland |

---

## 4. Road Trip & Expedition Driving Rules Engine

When assembling multiple amusement parks into a continuous multi-day itinerary, strict rules apply to prevent exhaustion and route burnout:

### Rule 1: The Daily Driving Ceiling
* **Park Day Driving Cap**: Maximum continuous highway travel is strictly capped at $4.0\text{ to }4.5\text{ hours}$ maximum ($\approx 250 - 300\text{ miles}$) when a park visit of $5+\text{ hours}$ is scheduled on the same calendar day.
* **Pure Travel Day Driving Cap**: Relaxed to $7.0\text{ to }8.0\text{ hours}$ maximum for dedicated transition/driving days with scheduled pitstops.

### Rule 2: The Sister Park Double-Header Constraint
Two parks may only be scheduled on the same calendar day if **all** conditions are satisfied:
1. **Duration Balance**: At least one of the two parks must be classified as a "Half-Day Squeeze ($\le 4.5\text{h}$)". Never pair two "Full-Throttle" or "Solid Single Day" parks on the same date.
2. **Transit Time Ceiling**: The inter-gate driving transit time must be $\le 90\text{ minutes}$ (prioritizing realistic highway driving time over arbitrary straight-line mileage).
3. **Total Day Budget**: Combined touring time + inter-park transit must not exceed $12.5\text{ hours}$.

### Rule 3: Circular Loop Geometry & Route Math
* Multi-day road trips follow continuous circular loops returning to the home origin (Mason, OH epicenter).
* Routes progress geographically in a consistent direction (clockwise or counter-clockwise) without doubling back over previously driven highway legs.
* **Corridor Stepping-Stones vs. Destination Clusters ("On-the-Way" Parks)**:
  * A trip is composed of two distinct park roles:
    1. **Regional Destination Clusters**: Dense clusters of sister parks within the $\le 90\text{-minute}$ transit limit (e.g., Kennywood + Idlewild, or Kings Island + Cedar Point over a weekend).
    2. **Corridor Stepping-Stones ("On-the-Way" Waypoints)**: Parks that sit along the highway artery connecting distant destinations, even if separated by $3 - 5\text{ hours}$ of driving.
    * *Example*: Heading west to **Worlds of Fun** in Kansas City, MO ($\approx 9\text{ hours}$ from Cincinnati). **Six Flags St. Louis / Six Flags Mid-America** sits directly along the I-70 highway corridor. It serves as an optimal **Day 1 Stepping-Stone** ($\approx 5\text{ hours}$ drive, half/full day visit), followed by a Day 2 morning transit to Kansas City ($\approx 3.5\text{ hours}$).
  * **Directed-Leg Corridor Detour & Cross-Track Geometry**:
    To prevent circular loop zero-outs ($\text{Origin} = \text{Destination}$) and Pythagorean hypotenuse underestimation on long highway legs, candidate stepping-stone parks ($W$) are evaluated **per individual directed leg ($A \to B$)** using three mandatory geometric guards:
    1. **Bounding Projection Guard**: The scalar projection of $W$ onto vector $\vec{AB}$ must satisfy $0 < \text{proj}_{AB}(W) < |AB|$ (ensuring $W$ lies strictly between $A$ and $B$ rather than behind $A$ or past $B$).
    2. **Triangle Detour Time Ceiling**:
       $$\Delta T_{\text{detour}}(A \to W \to B) = T(A \to W) + T(W \to B) - T(A \to B) \le \text{max\_en\_route\_detour\_minutes}$$
    3. **Cross-Track Perpendicular Distance Ceiling ($d_{\text{cross}}$)**:
       Because straight-line triangles underestimate perpendicular exit-ramp detours on long legs, the perpendicular cross-track distance from $W$ to the great-circle path $AB$ must also satisfy:
       $$d_{\text{cross}}(W, AB) \le \frac{1}{2} \times v_{\text{highway}} \times \left(\frac{\text{max\_en\_route\_detour\_minutes}}{60}\right) \approx 18 - 22\text{ miles}$$
* **Calibrated Great-Circle / Haversine Engine**:
  * Uses straight-line distance scaled by an Appalachian/Midwest blended winding factor ($1.28\times$) and nominal transit speed ($58\text{ mph}$) for zero-latency, offline routing.
* **Toll Road Avoidance Awareness**:
  * Route profiles flag turnpike toll segments (e.g., PA Turnpike, Ohio Turnpike, NY Thruway) so users can toggle "Avoid Tolls" and see adjusted driving times before handing off to Google Maps/Waze.
* **Time Zone & International Border Crossings**:
  * **Time Zone Clocks**: Explicitly calculates local clock times across time zone boundaries (e.g., Eastern $\leftrightarrow$ Central shifts when visiting Holiday World or Six Flags Great America), accounting for lost/gained hours on arrival and departure.
  * **International Border Protocols**: Flags passport requirements, border wait time buffers ($\approx 45 - 60\text{ min}$ at Niagara/Detroit bridges), and currency differences when routing to Canada's Wonderland.
* **Companion App Handoff (Not a Turn-by-Turn GPS)**:
  * The TripTik serves as the strategic flight plan. Each leg features a single-tap `"Open in Google Maps / Waze"` link pre-populated with toll preference parameters.

### Rule 4: Operating Calendar Resolution & Fallback Logic
* **Target-Year Resolution**: Operating hours must match the specific year, month, and day of the planned trip.
* **Prior-Season Extrapolation Fallback**: If an upcoming season's official calendar has not yet been published by the park, extrapolate operating hours and schedule patterns using the matching day-of-week and week-of-month from the most recent published season.
* **Mandatory Status Labeling**: Every scheduled park day on an itinerary must explicitly indicate whether its operating hours are based on:
  * 🟢 **"Official Target-Year Calendar"** (confirmed by park feed/calendar).
  * 🟡 **"Extrapolated from Prior Season"** (unconfirmed projection; alerts user to verify as season approaches).

### Rule 5: Comfort, Pitstop & Lodging Amenities
* **High-Confidence Pitstops**: Route engine incorporates verified clean restroom and fuel stops (Love's, Sheetz, Wawa, Buc-ee's, state turnpike service plazas).
* **Brand Blacklist & Exclusion Filtering**: Users can define a brand exclusion blacklist (e.g., exclude Buc-ee's, specific hotel chains, or toll authorities). Excluded brands are strictly filtered out of route stop suggestions.
* **Lodging Positioning**: Hotel recommendations are anchored near the morning park gate to maximize rope-drop efficiency and minimize morning rush driving.

### Rule 6: The Modern Digital "TripTik" & Visual Map Engine
Inspired by the classic AAA spiral-bound TripTik route books, the expedition output emphasizes visual, spatial storytelling over raw spreadsheet tables:
* **Offline-First Vector Route & Corridor Map**:
  * Bundles a lightweight, zero-dependency **GeoJSON / SVG Vector Basemap** (US/Canadian state boundaries and primary interstate arteries I-70, I-71, I-75, I-76, I-80, I-90 at $< 120\text{ KB}$) directly inside the PWA asset shell so the TripTik map renders 100% offline in cellular dead zones without broken raster map tiles.
  * When online, optionally enhances with interactive street-level tile layers.
  * Park nodes color-coded by visit classification (Purple for *Full-Throttle*, Blue for *Solid Single Day*, Orange for *Half-Day Squeeze*).
  * Pinpoints high-value unridden coaster icons along the route.
  * Overlays highway service plazas, high-confidence clean restrooms, and overnight hotel pins directly along the route line.
* **Modern Digital TripTik Strip Cards**:
  * A day-by-day, card-based navigation flow mimicking a TripTik flip-book:
    * **Top Strip (The Road)**: Highway driving segment graphic with mileage, drive time, and clean restroom/fuel pitstop markers.
    * **Middle Strip (The Park)**: In-park battle plan card displaying Rope Drop targets, midday AC shelter locations, and night ride priorities.
    * **Bottom Strip (The Evening)**: Curated local foodie staple, overnight hotel details, and next-morning rope drop departure notes.
  * Designed for in-car co-pilot navigation on a phone or tablet while on the road.

### Rule 7: Trip Scope & Evening Experience Toggles
Expedition itineraries must adapt dynamically to the intended nature of the trip:
* **"Park-to-Close" vs. "Evening Off-Property" Mode**:
  * **Park-to-Close Mode (Default for Enthusiast/Night Ride Days)**: When the party chooses to close down the park (e.g. staying until 10:00 PM or 11:00 PM for night rides and fireworks), off-property nightlife and restaurant recommendations are suppressed. The itinerary transitions directly to quick post-close lodging check-in.
  * **Early Exit / Evening Leisure Mode**: If leaving by 6:00 PM – 7:00 PM, the engine unlocks curated dinner spots, local craft breweries, and evening attractions.
* **"Water Park Inclusion" Toggle**:
  * Parks with integrated or adjacent water parks (e.g., Splashin' Safari at Holiday World, Soak City at Kings Island/Cedar Point, Hurricane Harbor):
    * **Water Park OFF (Default Coaster Hunter)**: Excludes water park time component ($T_{\text{waterpark}} = 0$) and water park packing items.
    * **Water Park ON**: 
      * **Pacing & Duration Recalibration**: Directly adds $T_{\text{waterpark}} = +210\text{ minutes}$ ($3.5\text{ hours}$) into the "Time-to-Conquer" equation ($T_{\text{baseline}}$).
      * **Park Tier Elevation**: Automatically elevates park classification thresholds (e.g., shifts a "Solid Single Day" park like *Holiday World* into a "Full-Throttle Day" ($9-12\text{h}$) or even a multi-day candidate).
      * **Midday Heat Scheduling**: Automatically schedules the water park block during peak heat and high UV hours ($12:00\text{ PM} - 3:30\text{ PM}$) as a cooling break between morning rope drops and evening coasters.
      * **Gear Activation**: Adds water gear to the trip packing checklist.
* **"En Route Quirky Attractions" Toggle**:
  * Allows users to enable or disable roadside oddities, scenic overlooks, scenic railways, or mini-golf along the highway corridor. Suppressed when the trip priority is strictly high-efficiency coaster transit.

### Rule 8: Dynamic Expedition Packing Generator
The system generates a customized packing checklist tailored to the trip's parameters, weather forecasts, and park attributes:
* **Core Coaster Essentials**:
  * Zipper/cargo-pocket shorts or secure fanny pack (mandatory for loose-article policies on gigas/hypers).
  * Athletic shoes with arch support (calibrated to expected park mileage: $4.2 - 5.2\text{ miles/day}$).
  * Portable power bank & phone charging cable (heavy camera/app usage).
  * Sunscreen, UPF cooling shirts, sunglasses with neck strap.
  * Motion sickness relief (Dramamine/Bonine/relief bands for intense spinning or multiple inversions).
  * Hand sanitizer & blister prevention bandages (Moleskin).
* **Weather-Triggered Gear**:
  * **Cold Floor Forecast ($< 50^\circ\text{F}$)**: Thermal layers, lightweight gloves, and windbreakers for high-speed night rides.
  * **Rain Forecast**: Compact packable rain ponchos (avoiding bulky umbrellas on rides).
* **Water Park Add-On (When Enabled)**:
  * Swimwear, quick-dry microfiber towels, waterproof phone pouch, and slip-resistant water shoes.
* **Vehicle & Road Trip Kit**:
  * Toll transponder (E-ZPass), car trash bags, high-protein travel snacks, cooler for bottled drinks.

---

## 5. Midway Operational & In-Park Touring Engine

Midway crowd flows follow predictable human psychological patterns. The in-park touring engine optimizes ride order of attack to maximize credits and eliminate queue stagnation:

### 5.1 Rope Drop Priority: The Capacity-Bottleneck Rule
* **The Principle**: Low hourly capacity coasters ($< 800\text{ riders/hour}$) develop long, slow-moving queues by 1:00 PM that rarely clear until park close. High-capacity people-eaters process crowds steadily all day.
* **Execution**: Prioritize low-capacity, single-car, or low-throughput attractions within the first $45\text{ minutes}$ of park opening.
  * **High-Priority Rope Drop Targets**: Euro-Fighters (*Tantrum, Dare Devil Dive, Hydrus*), Gerstlauer Infinity coasters (*The Monster*), S&S Free Spins (*Tumbili, Joker*), wild mice, and single-track shuttles (*Sandy's Blasting Bronco*).
  * **Midday People-Eaters**: High-capacity coasters (B&M Hypers, Gigas, and Inverts running 3 trains at $1,400+\text{ rph}$) are scheduled for peak midday ($1:00\text{ PM} - 4:00\text{ PM}$) when their queues move continuously despite heavy gate crowds.

### 5.2 The Mechanical Risk Mitigation Rule
* **The Principle**: Complex prototypes, hydraulic launches, magnetic switch tracks, and pneumatic systems suffer frequent midday sensor/block resets and weather shutdowns.
* **Execution**: Marquee coasters with high mechanical volatility must be cleared within the first $90\text{ minutes}$ of park opening.
  * **High Downtime Watchlist**: *Top Thrill 2, Maverick, Siren's Curse, Lightning Rod, Storm Runner, Maxx Force, Mr. Freeze*.
  * Clearing volatile headliners early eliminates the risk of missing a bucket-list credit due to an afternoon breakdown.

### 5.3 Low-Backtracking Geographic Sequencing
* **The Principle**: Massive park footprints (e.g., Cedar Point at 364 acres, Kings Island at 364 acres, Canada's Wonderland) cause severe physical exhaustion if guests zig-zag across midways.
* **Execution**: Itineraries sequence attractions in a continuous perimeter loop (e.g., Front Gate $\to$ Action Zone $\to$ Rivertown $\to$ Backwoods $\to$ Front Gate).
* **Transit Integration**: The engine maps and leverages internal transit systems (steam trains, Skyrides, monorails) to bridge distant themed zones without walking penalties.

### 5.4 Night Ride Prioritization
* **The Principle**: World-class coasters undergo a dramatic transformation after dark due to pitch-black terrain, cooling wheel-track friction, and sensory deprivation.
* **Execution**: The final $60\text{ minutes}$ before park close is automatically reserved for designated "Night Ride Titans":
  * **The Beast** (*Kings Island*) — Pitch-black, isolated 35 wooded acres; legendary double helix.
  * **The Voyage** (*Holiday World*) — Total darkness through 5 subterranean tunnels.
  * **Phantom's Revenge** (*Kennywood*) — Plunging into the dark ravine below Thunderbolt.
  * **Millennium Force** (*Cedar Point*) — High-speed blast along the pitch-black Lake Erie shoreline.
  * **Dr. Diabolical's / Iron Rattler** (*Fiesta Texas*) — Illuminated quarry wall canyon drops.

---

## 6. Environmental, Thermal & Walkability Factors

Midway endurance requires managing heat, topography, and seasonal operating limits:

### 6.1 Thermal & Shade Management
* **Midday Heat Hazards**: Summer temperatures ($88^\circ\text{F} - 98^\circ\text{F}$) on unshaded concrete elevate rider irritability and heat exhaustion risks.
* **Shade Rating Classifications**:
  * **Excellent (Dense Forest Canopy)**: *Knoebels, Idlewild, Dollywood, Holiday World, Camden Park*.
  * **Moderate (Scattered Canopies / Themed Plazas)**: *Kings Island, Busch Gardens Williamsburg, Kennywood, Kings Dominion*.
  * **Poor (High Heat / Exposed Asphalt Island)**: *Cedar Point (peninsula midways), Kentucky Kingdom, Six Flags Great America, Morey's Piers, Casino Pier*.
* **Unshaded Sun-Trap Queues (Avoid 12:00 PM to 3:30 PM)**:
  * Open outdoor switchbacks without overhead shade (*Magnum XL-200, Valravn, Nitro, Ride of Steel*).
* **Midday Air-Conditioned Cool-Down Refuges (Schedule 1:00 PM to 3:30 PM)**:
  * **Enclosed Dark Rides**: *Flight of Fear, Blazing Fury, Underground, Skull Mountain*.
  * **AC Dining Halls**: *Miami River Brewhouse (KI), Das Festhaus (BGW), Farmhouse Kitchen (CP)*.
  * Indoor musical/stunt theater productions.

### 6.2 Seasonal Operating Floors & Weather Shutdown Thresholds
* **Cold-Weather Operating Floors ($< 40^\circ\text{F} - 45^\circ\text{F}$)**:
  * Steel hyper and giga coasters face increased bearing grease viscosity and wheel resistance in low temperatures, creating valleying hazards.
  * Early spring (April/May) or late October Haunts: Major steel headliners (*Millennium Force, Diamondback, Orion, Candymonium*) shut down if ambient temperatures drop below $40^\circ\text{F} - 45^\circ\text{F}$.
* **High-Altitude Wind Exposure Thresholds ($> 25 - 30\text{ mph}$)**:
  * Coasters exceeding $200\text{ ft}$ (*Top Thrill 2, Fury 325, Millennium Force, Pantherian, Skyrush*) halt operations if sustained lakefront or ridge winds exceed $25 - 30\text{ mph}$.
* **Climatological Risk Index & Historical Weather Baselines**:
  * The planning engine and AI assistant cross-reference historical meteorological data (e.g., NOAA/NWS climate norms, Open-Meteo historical averages) to compute seasonal shutdown probabilities:
    * **Lakeside Wind/Gale Hazard (e.g., Cedar Point in May/early June)**: High probability of lakeside squalls and sustained $> 25\text{ mph}$ gusts off Lake Erie shutting down 200ft+ rides.
    * **Midwestern Afternoon Convective Storms (July/August)**: High likelihood of 2:00 PM – 5:00 PM lightning closures across Ohio Valley, Pennsylvania, and Virginia parks.
    * **Mountain Ridge Cold Fronts (Dollywood, Silver Dollar City in Nov/Dec)**: Freezing evening ridge temperatures dropping below mechanical operating floors.
  * **Planning Engine Alert**: Trips scheduled during historically vulnerable weeks/months display automated weather caution advisories (e.g., ⚠️ *"Early June at Cedar Point: 34% historical frequency of wind speeds > 25 mph affecting Millennium Force & TT2"*).

### 6.3 Topography & Walkability Grading
* **Severely Hilly / Ravine Grading**: *Dollywood, Silver Dollar City, Busch Gardens Williamsburg, Six Flags St. Louis*.
  * **Planning Rule**: Pace ascents slowly; flag ADA-accessible ramps; guide stroller routes along switchback paths instead of steep direct stairs.
* **Flat but High-Mileage Footprints**:
  * *Cedar Point* ($5.2\text{ walking miles}$ full circuit), *Canada's Wonderland* ($4.8\text{ miles}$), *Kings Island* ($4.2\text{ miles}$).
  * **Planning Rule**: Budget mid-afternoon shade rests; schedule internal transit (steam trains, skyrides) to preserve physical endurance for night rides.

---

## 7. Curated Culinary & Dining Strategy

Theme park dining directly impacts expedition quality. Generic concession stands (frozen heat-lamp chicken tenders and soggy pizza) cause poor value and energy crashes. The system models three levels of dining:

### 7.1 Iconic Signature Must-Eats
Every park profile and itinerary highlights its culturally defining food items:
* **Kings Island**: Blueberry "Blue" Soft-Serve Ice Cream (Planet Snoopy & Rivertown); Skyline Cheese Coneys.
* **Dollywood**: Fresh Skillet Cinnamon Bread (The Grist Mill); 25-lb Apple Pie; Southern Fried Chicken.
* **Silver Dollar City**: Cast-iron Skillet Sausage & Succotash; Hot Cinnamon Bread; Eva & Delilah's Pastries.
* **Knoebels**: Fresh Potato Cakes; Old-Fashioned Cesari’s Pizza; Pure Birch Beer on draft.
* **Cedar Point**: Fresh-Cut French Fries with malt vinegar; Farmhouse Kitchen Smoked Flank Steak.
* **Kennywood**: The Potato Patch Fries loaded with warm cheddar and bacon.
* **Holiday World**: Plymouth Rock Cafe Thanksgiving Dinner; Hand-dipped fudge.
* **Canada's Wonderland**: Fresh Maple BeaverTails & Authentic Poutine.
* **Six Flags Great Adventure / Dorney**: Chickie’s & Pete’s Crabfries with cheese sauce; Pork Roll sandwiches.

### 7.2 Venue Quality & Meal Plan Optimization
* **Scratch-Kitchen Routing**: Steers users toward higher-quality scratch kitchens and AC dining rather than midway fry shacks:
  * *Kings Island*: Miami River Brewhouse (AC sit-down, craft beer), Grain & Grill.
  * *Cedar Point*: Farmhouse Kitchen & Grill, BackBeatQue Smokehouse.
  * *Hersheypark*: Spring House Smokehouse, The Chocolatier (full-service overlooking coaster plaza).
  * *Busch Gardens Williamsburg*: Das Festhaus (indoor German sausages, pretzels, air conditioning).
* **Dining Pass Badging**: Tracks whether venues accept standard park dining passes for restaurant-quality entrées.

### 7.3 Local Off-Property Foodie Staples
For post-park dinner or pre-park breakfast, itineraries map legendary local independent eateries within $10\text{ to }15\text{ minutes}$ of the park gates:
* **Near Kings Island (Mason, OH)**: Skyline Chili, Graeter's Ice Cream, Sonder Brewing.
* **Near Cedar Point (Sandusky, OH)**: Berardi’s Family Kitchen (historical founders of original Cedar Point fries).
* **Near Kennywood (Pittsburgh, PA)**: Primanti Bros (coleslaw & fries in sandwich), DeFalco’s Deli.
* **Near Hersheypark (Hershey, PA)**: Tröegs Independent Brewing (craft brews & scratch kitchen directly adjacent to park property).
* **Near Knoebels (Elysburg, PA)**: The Alamo Restaurant (homestyle Pennsylvania Dutch comfort dining).

---

## 8. Family Safety, Rider Profiles & Group Logistics

Touring plans adapt automatically to party composition, child height milestones, and rider-swap logistics:

### 8.1 Child Height Eligibility & Milestone Thresholds
Ride hardware enforces rigid physical safety constraints. Itineraries filter attractions against the shortest active family member’s height:

| Height Threshold | Category & Accessible Hardware | Representative Coasters |
| :--- | :--- | :--- |
| **36" ($3.0\text{ ft}$)** | Early Elementary / Family Starter | *Woodstock Express, Fire In The Hole, Whizzer, classic junior woodies* |
| **39" – 40" ($3.3\text{ ft}$)** | Stepping-Stone Crossover | *Big Bear Mountain, Zambezi Zinger, FireChaser Express, Dragonflier, Kentucky Flyer* |
| **42" ($3.5\text{ ft}$)** | Moderate Thrill | *Jack Rabbit, Leap-The-Dips, Demon, classic runaway mine trains* |
| **46" – 48" ($3.8 - 4.0\text{ ft}$)** | **Major Thrill Milestone** ("First Big Coaster") | *The Beast, Mystic Timbers, Millennium Force, The Voyage, Magnum XL-200, Wildcat's Revenge, Storm Chaser* (Steel Vengeance at 52") |
| **52" – 54" ($4.3 - 4.5\text{ ft}$)** | Full Unrestricted Thrill | *Orion, Fury 325, Diamondback, Banshee, Alpengeist, Inverts & Flying Coasters* |

### 8.2 Whole-Family Rides vs. Parent Rider-Swap Splits
* **"Whole Family Conquered" Mode**: Flags attractions where the minimum height requirement is $\le$ the shortest child's height, allowing all party members to ride together in the same dispatch cycle.
* **"Parent Thrill Swap" Logistics**: When a headliner requires $54''$ and a younger child is $40''$:
  1. Parent A + Older child enter the Standby or Fast Lane queue.
  2. Parent B waits at a designated nearby family ride (e.g., carousel or train) or shaded seating with the younger child.
  3. Parent A completes ride and hands off the park's Rider-Swap voucher.
  4. Parent B walks directly onto the attraction via the exit ramp/Fast Lane line without waiting in the primary queue.

---

## 9. Secondary Attractions, Flat Rides & Live Entertainment

While roller coasters are the primary credit targets, high-quality flat rides and productions elevate visit satisfaction and serve strategic logistical roles:

### 9.1 Signature & Historic Flat Rides
Parks often feature world-class or rare non-coaster mechanical attractions that justify touring time:
* **Giant Pendulums & Frisbees**: *Delirium (Kings Island), maXXair (Cedar Point), Black Widow (Kennywood)* — high capacity, thrilling, but smooth.
* **Drop Towers & Stratosphere Rides**: *Drop Tower (Kings Island - 315ft), Power Tower (Cedar Point), Falcon's Fury (Busch Gardens Tampa)*.
* **Historic / Rare Curiosities**:
  * *Knoebels*: Grand Carousel (authentic brass ring dispenser), Flying Turns (bobsled), Looper, Whip.
  * *Kennywood*: Kangaroo (world's last operating Flying Coaster flat ride), Noah's Ark (legendary walk-through funhouse), Turtle, Auto Race.
  * *Holiday World*: Gobbler Getaway (interactive dark ride with turkey callers).
  * *Kings Island*: Shake, Rattle & Roll (classic Troika), Kings Mills Antique Autos.
* **Observation Towers & Scenic Skylifts**: *Eiffel Tower (Kings Island), Sky Ride & Giant Wheel (Cedar Point), Skyride (Busch Gardens Williamsburg)* — panoramic photos and essential foot relief.

### 9.2 Live Entertainment as Strategic Heat/Fatigue Refuges
Live shows are scheduled strategically during peak fatigue hours ($1:30\text{ PM} - 4:00\text{ PM}$) to provide seated, air-conditioned recuperation:
* **Marquee Productions Worth Catching**:
  * *Dollywood*: Award-winning bluegrass, gospel, and musical productions (e.g., *Showstreet Palace, Heartsong Theater*).
  * *Silver Dollar City*: Saloon shows, frontier craftsmanship demonstrations, world-class bluegrass showcases.
  * *Busch Gardens Williamsburg*: Celtic Fyre (world-class Irish step-dancing at Abbey Stone Theatre; exceptional AC break).
  * *Kings Island*: Grand Carnivale, Phantom Theater Encore (indoor Kings Island Theater).
  * *Cedar Point*: Lusty Lil's Saloon show, live midway brass bands.
* **Planning Rule**: The engine marks high-production indoor shows with an **"AC Refuge / Rest Recharge"** badge in daily itineraries.

---

## 10. Passholder Synergies, Financial Optimization & Cost Engineering

Expedition planning operates across both individual trips and full season budgeting. Season passes and chain-wide add-ons transform regional economics:

### 10.1 Chain Pass Synergies (The Anchor Park Strategy)
* **All-Park Passport Programs (e.g., Six Flags / Cedar Fair Merger, Herschend, SeaWorld/Busch Gardens)**:
  * Buying an All-Park Passport on a home park pass (e.g., Kings Island Gold/Prestige + All-Park) unlocks unlimited free gate admission and free general parking across dozens of regional sister parks (*Cedar Point, Kings Dominion, Carowinds, Dorney Park, Michigan's Adventure, Six Flags Great America, Six Flags St. Louis*).
  * **Seasonal Itinerary Anchor Rule**: When planning an entire summer season, the engine highlights "Passholder Free-Gate" clusters as the cost-effective backbone for long weekends, saving $\$60 - \$95$ per person in gate admission and $\$30 - \$35$ per visit in parking fees.

### 10.2 All-Park Fast Lane / Flash Pass: Feasibility vs. Vacation Days
* **The Weekend Feasibility Equation**: Taking mid-week vacation days incurs real opportunity costs (burned PTO days), and low-attendance days frequently suffer from operational understaffing (single-train operations, closed secondary food venues, delayed ride openings).
* **The Multi-Park / All-Season Fast Lane Strategy & Park-Level Exclusions**:
  * Investing in an All-Season / All-Park Fast Lane (or single-day Fast Lane Plus on peak Saturdays) allows aggressive, high-efficiency Saturday/Sunday touring during peak summer without queue stagnation.
  * The engine's pacing model recalibrates with $M_{\text{fastpass}} = 0.55$, transforming a 12-hour Saturday queue grind into an effortless 6-hour power-run, preserving vacation days while guaranteeing full-circuit coaster completion.
  * **Granular Park-Level Exclusions**: Pass add-ons support explicit `fastlane_excluded_park_ids` and `dining_excluded_park_ids` arrays (e.g., holding an All-Park Fast Lane that covers Six Flags parks but explicitly excludes *Cedar Point*, or single-ride upcharge exclusions like *Top Thrill 2*). The pacing and campaign engines automatically apply $M_{\text{fastpass}} = 0.55$ at eligible chain parks while reverting to $M_{\text{fastpass}} = 1.00$ (or flagging a single-day paid add-on) at excluded parks.

### 10.3 All-Season Dining & Drink Add-On Amortization
* **All-Park Season Dining Passes**:
  * Provides two meals per visit spaced 4 hours apart at participating scratch-kitchens and food halls across all chain parks.
  * Amortizes to breakeven after roughly 3–4 park visits; on a 10-park season loop, eliminates virtually all food costs ($>\$500$ in dining savings per person).
* **All-Season Drink Plans**: Unlimited refills (fountain drinks or ICEE) every 15 minutes across all parks, preventing expensive dehydration costs in peak summer.

### 10.4 Financial ROI & Trip Cost Estimator
The trip builder tracks and projects total trip expenses:
* **Gate Admission Savings**: Automatically credits $\$0$ for parks covered under active household passes.
* **Parking Amortization**: Highlights free parking coverage (typically saves $\$30 - \$40$/day).
* **Pass Breakeven Tracker**: Calculates cumulative savings across all trips in a calendar year against pass purchase price.

### 10.5 Macro "Season Campaign" Architect (The Meta-Trip Generator)
Rather than planning isolated one-off trips in a vacuum, users often design an entire seasonal campaign around passholder economics (e.g. *"2026 Six Flags All-Park Passport Campaign"* to maximize Prestige Pass, All-Park Fast Lane, and All-Park Dining across unvisited parks):
* **Theme & Goal Prompts**:
  * Users can input high-level seasonal objectives into the Campaign Architect:
    * *"Plan 4 long-weekend loops across our summer season targeting Six Flags/Cedar Fair parks where we have the most unridden credits, maximizing our All-Park Fast Lane and Dining passes."*
    * *"Plan a historic Pennsylvania wooden coaster campaign targeting classic parks (Knoebels, Kennywood, Waldameer, Lakemont, DelGrosso's)."*
* **Macro Clustering & Campaign Breakdown**:
  * The engine cross-references the household's active season passes + unridden credit gaps + home base driving limits.
  * Autonomously generates a portfolio of **3 to 5 coherent expedition proposals** that together cover the campaign theme without regional overlap.
  * Each generated campaign proposal serves as a pre-populated template that can be loaded directly into the primary **TripTik Itinerary Builder** for day-by-day scheduling, lodging, and pitstop fine-tuning.

### 10.6 Seasonal Calendar Optimization, Trade-Off Resolution & Spacing Engine
When scheduling an entire multi-trip season, the system balances competing calendar windows, PTO budgets, and recovery spacing:
* **Unridden Credit-Yield Prioritization**:
  * For every park, a deterministic JS selector computes the household's **Unridden Credit Yield**: `{ unriddenTotal, unriddenAnchors, unriddenHeadliners }`.
  * When prime low-attendance shoulder windows (late May, early June, late August) overlap, the AI Campaign Architect prioritizes parks with the highest concentration of **unridden Anchor Titans** (`prestige_tier: "anchor"`) and longest baseline duration ($T_{\text{baseline}}$), while discounting parks where both riders already hold full completion.
* **The All-Season Fast Lane Leverage Equation (PTO Preservation & Weekend Feasibility)**:
  * Holding an All-Park / All-Season Fast Lane (e.g. for Six Flags / Cedar Fair) fundamentally transforms the scheduling calculus:
    1. **Transforms Saturdays from "Impossible" to "Palatable"**: By locking $M_{\text{fastpass}} = 0.55$, peak Saturday crowd surges ($M_{\text{calendar}} = 1.55$) are neutralized. A 12-hour Saturday queue grind compresses into a manageable $6.5\text{-hour}$ visit.
    2. **PTO Vacation-Day Preservation**: Eliminates the need to burn valuable midweek PTO days (taking Tuesday/Wednesday off). Expeditions can be executed as **Saturday/Sunday or Friday-evening-to-Sunday weekend sprints**, preserving annual vacation quotas.
    3. **Unlocks Expedition Velocity**: Because park duration budgets drop significantly, a weekend can accommodate an aggressive double-header or two full-day parks in 48 hours without endurance collapse, allowing **more total trips across the summer season**.
    4. **Scheduling Flexibility**: Midweek low-attendance trips remain reserved for non-pass parks (e.g., independent parks without effective skip-the-line passes like Knoebels or Holiday World), while passholder parks are deployed flexibly across regular summer weekends.
* **Trip Spacing & Work/Life Fatigue Constraints**:
  * To prevent physical exhaustion, midway burnout, and excessive consecutive work absences:
    * **`min_weeks_between_trips`** (Configurable, defaults to $2 - 3\text{ weeks}$): The campaign scheduler enforces a mandatory resting buffer between multi-day expeditions.
    * **`max_vacation_days_per_month`** (Configurable, defaults to $3 - 4\text{ PTO days}$): Prevents stacking long weekends in the same calendar month.
    * **Holiday Weekend Handling**: Highlights Memorial Day, 4th of July, and Labor Day strictly for travel buffer utility, while cautioning against park gates during maximum holiday surge unless Top-Tier Fast Lane is active.

---

## 11. Configurable Constraint Engine & Validation Matrix

To prevent rigid hardcoding and accommodate varying user preferences, all baseline geographic, temporal, and endurance parameters are fully user-configurable at both the **Household Profile** level and per **Individual Trip**:

### 11.1 User-Configurable Parameters

| Parameter | Default Value | Description & Purpose |
| :--- | :--- | :--- |
| **`home_base`** | Mason, OH ($39.36^\circ\text{N}, 84.31^\circ\text{W}$) | Origin and termination epicenter for circular trip loops. |
| **`max_drive_hours_park_day`** | $4.0 - 4.5\text{ Hours}$ | Driving ceiling on days that combine highway travel with park visits. |
| **`max_drive_hours_travel_day`** | $7.0 - 8.0\text{ Hours}$ | Driving ceiling on dedicated transition/driving days. |
| **`sister_park_cluster_radius_miles`** | $85\text{ Miles}$ | Max distance between two parks to consider them a viable cluster or double-header candidate. |
| **`max_en_route_detour_minutes`** | $30 - 45\text{ Minutes}$ | Maximum allowed deviation off the primary highway corridor to hit an intermediate park or coaster credit. |
| **`default_pacing_style`** | `balanced` ($1.25\times$) | Default lapping multiplier (`1.0x` single credit, `1.25x` balanced, `1.6x` marathon). |
| **`party_transit_pace`** | `agile_adults` ($+30\text{m}$) | Midway walking and rest buffer (`agile_adults` $+30\text{m}$, `family_stroller` $+90\text{m}$). |
| **`max_combined_day_hours`** | $12.5\text{ Hours}$ | Absolute upper bound for combined drive time + park operating time in a 24-hour cycle. |

### 11.2 Automated Constraint Verification & Violation Auditing
Whenever a trip is assembled, modified by the user, or generated by the AI assistant, the engine executes a comprehensive constraint audit against the active configuration:

1. **Driving Ceiling Audit**:
   - Flags legs that exceed `max_drive_hours_park_day` (e.g., 🔴 *"Day 2 driving leg is 5.2h, exceeding your 4.5h limit on a park day"*).
2. **Double-Header Feasibility Audit**:
   - Verifies that one park is a Half-Day Squeeze and inter-gate distance is $\le `sister_park_cluster_radius_miles`$.
3. **Detour Corridor Audit**:
   - Compares the point-to-point route against candidate parks; only surfaces en route additions whose detour time is $\le `max_en_route_detour_minutes`$.
4. **Fatigue & Sun-Trap Warning**:
   - Checks if high-mileage parks or sun-trap queues conflict with extreme summer forecast days.

---

## 12. UI/UX Accessibility, Responsive Form Factors & Display Ergonomics

The application is deployed as a Progressive Web App (PWA) accessed primarily outdoors in direct sunlight and moving environments:

### 12.1 Mobile-First & Pixel Fold / Foldable Tablet Optimization
* **Responsive Breakpoints & Dual Form-Factor Design**:
  * **Compact Mobile (Folded Phone / Standard Mobile $\le 640\text{px}$)**: Single-column vertical stream, bottom app navigation bar, sticky floating actions, full-screen drawer overlays.
  * **Foldable Unfolded / Tablet (e.g. Pixel Fold 10, iPad Mini $641\text{px} - 1024\text{px}$)**: 
    * Adaptive two-pane layout: Left pane displays list/route catalog or TripTik road strip; Right pane displays the interactive map, coaster detail card, or park order-of-attack.
    * **Vertical Navigation Rail & Virtual Keyboard Protection**: On nearly-square unfolded screens ($\approx 700 \times 715\text{ CSS px}$), the horizontal bottom navigation bar transforms into a compact $64\text{px}$ left-edge vertical navigation rail, and layouts strictly use `100dvh` (dynamic viewport height). This prevents the Android virtual keyboard from crushing the scrollable workspace when typing in AI chat or search inputs.
    * **Hinge / Crease Segment Awareness**: Honors CSS Viewport Segments (`env(viewport-segment-width 0 0)`) with a central gutter gap so interactive controls and text never straddle the physical fold crease.
  * **Desktop Browser ($\ge 1025\text{px}$)**: Centered multi-column master-detail workspace, persistent sidebar navigation, expanded high-density planning dashboards.

### 12.2 "No-Reading-Glasses" Outdoor Legibility Standard
Theme park environments make reading glasses impractical and high-risk on rides:
* **Generous Typography Floor**:
  * Absolute minimum body text floor of `text-base` ($16\text{px}$) with standard body defaulting to `text-lg` ($18\text{px}$) on mobile.
  * High-priority real-time information (wait times, coaster names, rope-drop targets, drive-time estimates) rendered in prominent display sizes (`text-2xl` to `text-4xl`, bold weight).
* **Direct-Sunlight Outdoor Contrast**:
  * WCAG AAA contrast compliance across all text and icons ($7:1+$ contrast ratio).
  * High-visibility color tokens (deep slate/black backgrounds with crisp high-contrast cards, sharp vibrant status badges: vivid emerald green, bright amber, electric blue).
* **Touch Targets & Thumb Zones**:
  * Minimum touch target size of $48\times48\text{px}$ (optimally $56\times56\text{px}$) for one-handed operation while walking along noisy midways.

### 12.3 Geolocation-Assisted "Nearby Ride" Quick-Log
To eliminate tedious midway searching and scrolling:
* **Two-Tier Geofencing (Park Level $\to$ Coaster Level)**:
  * **Tier 1 (Macro Park Geofence $\le 2.5\text{ km}$ from `park.coordinates`)**: Immediately identifies which amusement park the user is currently visiting and auto-filters the Quick-Log interface to that park's active, operating coasters sorted by unridden priority.
  * **Tier 2 (Micro Coaster Geofence $\le 100\text{ meters}$ from `coaster.coordinates`)**: When coaster-level coordinates are available, coasters within $\le 100\text{ meters}$ ($\approx 320\text{ feet}$) float to the top in a prominent **"You are near [Coaster Name]"** Quick-Log banner.
* **Self-Healing Coaster Coordinate Capture**:
  * Because initial seed datasets often include park-level coordinates without individual ride coordinates, `coaster.coordinates` is nullable (`{ latitude, longitude } | null`).
  * When a user logs a ride credit while physically inside the park's macro geofence ($\le 2.5\text{ km}$), if `coaster.coordinates` is `null`, the app can automatically pin the exit-ramp GPS fix to that coaster (or enrich via OpenStreetMap Overpass API).
* **Faraday Queue & Station Cache Tolerance**:
  * Steel coaster stations and indoor queues block live satellite fixes. Geolocation queries use `{ enableHighAccuracy: true, maximumAge: 90000, timeout: 5000 }` so a GPS fix acquired on the midway 60–90 seconds prior to entering a station building remains immediately usable without hanging.
* **Streamlined Action Buttons & Battery Optimization**:
  * Dual-choice action buttons: **[Log for Just Me]** or **[Log for Both of Us]**.
  * Geolocation polling activates only when viewing the active park screen or credit log view; sleeps when the app is in the background or during highway transit legs.

### 12.4 Rapid Historical Credit Onboarding & Backfill Wizard
Before using the app for day-to-day tracking, users need an effortless way to enter dozens or hundreds of previously conquered coasters without tapping through 300 individual detail screens:
* **Park-by-Park Rapid Checklist**:
  * An onboarding screen displaying parks grouped by region or chain (e.g. *Kings Island, Cedar Point, Kennywood*).
  * Expanding a park displays a high-density, multi-select checklist of all coasters.
  * Column toggles: **[Check All for Bob]**, **[Check All for Wife]**, or **[Check All for Both]**.
  * Single-tap toggle for individual rides, with a bulk "Approximate Year Ridden" selector (or leave coarse/blank).
* **AI-Assisted Natural Language Backfill**:
  * In the chat assistant: *"We've been going to Kings Island for 15 years and have ridden everything except the kiddie coasters. We've also ridden Millennium Force, Maverick, and Magnum at Cedar Point."*
  * The AI matches the names against the local catalog and prepares a bulk credit batch for one-tap approval.
* **CSV / JSON / Text Importer**:
  * Simple text paste or JSON import (supporting exports from LogRide, Coaster-Count, or personal spreadsheets) automatically mapped to opaque catalog IDs.

---

## 13. Frontend Architecture & Technical System Design

### 13.1 Redux State & Synchronous Firestore Listener Bridge
Per [`AGENTS.md`](file:///home/bobrien/projects/coast-to-coasters/AGENTS.md), state management relies strictly on synchronous Redux Toolkit slices (`createSlice`) with pure synchronous reducers. Real-time Firebase listeners dispatch synchronous actions directly into the store:

```
+-------------------------------------------------------------------+
|                        Cloud Firestore                            |
|          (parks, households, trips) [IndexedDB cache]             |
+---------------------------------+---------------------------------+
                                  |
               onSnapshot() Real-Time Stream Listeners
                                  v
+-------------------------------------------------------------------+
|                   Modular Firebase Service Bridge                 |
|             (subscribes to query, handles Auth context)           |
+---------------------------------+---------------------------------+
                                  |
                   dispatch(syncAction(data))
                                  v
+-------------------------------------------------------------------+
|                     Redux Store (Toolkit)                         |
|  - householdSlice: { user, household, isAuthReady }               |
|  - catalogSlice:   { parksById, parkIds, status }                 |
|  - tripsSlice:     { tripsById, draftTrip }                       |
|  - uiSlice:        { outdoorHighContrast, geofence, approvals }   |
+---------------------------------+---------------------------------+
                                  |
                          useSelector()
                                  v
+-------------------------------------------------------------------+
|                     React 19 View Hierarchy                       |
|           (Pure functional components, Tailwind v4)               |
+-------------------------------------------------------------------+
```

### 13.2 Redux Slice Breakdown & Action Contracts
1. **`householdSlice`** (Unified Auth, Profile, Preferences, Passes & Credits):
   * State: `{ user: null, household: null, isAuthReady: false }`
     *(Note: `household` directly contains `members`, `credits`, `preferences`, `active_season_passes`, and `gemini_api_key` from the single `households/{household_id}` document).*
   * Reducers: `setAuthUser(user)`, `setHouseholdDoc(doc)`.
   * Memoized Selectors:
     - `selectCreditStats`: Derives `{ userCount, wifeCount, bothCount }` and per-park completion percentages directly from `household.credits` and `catalog.parksById`.
2. **`catalogSlice`** (Unified Parks + Embedded Coasters):
   * State: `{ parksById: {}, parkIds: [], status: 'idle' }`
     *(Note: Each park in `parksById` embeds its `coasters: [...]` array directly—eliminating foreign-key joins and cutting initial Firestore catalog reads from 374 down to 46).*
   * Reducers: 
     - `setParks(parks)`: Initial hydration normalizing `id` across all 46 parks and their embedded coasters.
     - `applyParkDiffs(parkChanges)`: Granular `snapshot.docChanges()` updates preserving object reference stability across unchanged parks.
   * Memoized Selectors:
     - `selectEnrichedParks`: Dynamically computes `drive_hours` and `distance_miles` from `household.home_base.coordinates`, nearby sister parks within `sister_park_cluster_radius_miles`, baseline park duration $T_{\text{baseline}}$, and `{ unriddenTotal, unriddenAnchors, unriddenHeadliners }` from `coordinates` and `coasters`.
3. **`tripsSlice`**:
   * State: `{ tripsById: {}, draftTrip: null }`
     *(Note: Active trip ID and current day index live in the URL `/trips/:tripId?day=2`; packing checklist toggles write directly to Firestore via `updateDoc`).*
   * Reducers: `setTrips(tripsList)`, `setDraftTrip(draft)`.
4. **`uiSlice`**:
   * State: 
     - `outdoorHighContrast`: Boolean for direct sunlight mode (persisted to `localStorage`).
     - `activeParkGeofenceId`: Park ID detected via Tier-1 macro geofence ($\le 2.5\text{km}$).
     - `nearbyCoasterId`: Coaster ID detected via Tier-2 micro geofence ($\le 100\text{m}$).
     - `pendingApprovals`: Array of staged AI catalog patches or bulk credit backfills awaiting explicit user confirmation (**[Approve] / [Reject]**).
     *(Note: Responsive single-pane vs. unfolded Pixel Fold dual-pane layout is handled purely by Tailwind CSS `@media` queries, and active tab state lives in the URL router).*
   * Reducers: 
     - `toggleOutdoorHighContrast()`
     - `setGeofenceState({ activeParkGeofenceId, nearbyCoasterId })`
     - `stagePendingApproval(patchProposal)` / `resolvePendingApproval(patchId)`

### 13.3 Offline Persistence Boundary Strategy & Single-Path Optimistic UI
* **Asset Shell & Storage Eviction Protection (Vite + Workbox `vite-plugin-pwa`)**:
  * Caches JS bundles, CSS, Google Fonts, SVG icons, bundled GeoJSON basemap, and HTML entry point.
  * Requests durable storage on boot via `navigator.storage.persist()` so mobile browsers never auto-evict IndexedDB or `localStorage` under disk pressure.
* **Data Storage & Single-Source Optimistic Sync (Cloud Firestore IndexedDB)**:
  * Uses Firestore `persistentLocalCache({ tabManager: persistentMultipleTabManager() })`.
  * All 46 park documents (including all 328 embedded coasters) and the household document are permanently stored in local IndexedDB after the first load.
  * **Eliminating Dual-Dispatch Flicker**: Because Firestore's `persistentLocalCache` fires local `onSnapshot` events synchronously within $< 5\text{ms}$ of any `updateDoc()` / `setDoc()` call (even in airplane mode), UI components write directly to Firestore and let the local `onSnapshot` listener immediately update Redux in $< 5\text{ms}$.

### 13.4 Document-Native Credit Storage (Embedded in `households` with `arrayUnion`)
Rather than maintaining a separate `credits` collection or even a separate document, all household ride credits live directly inside the single **`households/{household_id}`** document under `credits[user_id][coaster_id]`:
* **Zero Credit Keys & Natural Set Union**:
  * A coaster is considered "ridden" if `rides.length > 0`.
  * Logging a ride executes a single native Firestore atomic `updateDoc` with `arrayUnion({ date: 'YYYY-MM-DD', time_of_day: 'night' })`:
    ```js
    updateDoc(householdRef, {
      [`credits.${userId}.${coasterId}.rides`]: arrayUnion({ date, time_of_day })
    });
    ```
  * If both Bob and Wife tap **[Log for Both of Us]** while offline at the ride exit, Firestore's `arrayUnion` automatically merges the arrays when connectivity returns—deduplicating identical `{ date, time_of_day }` entries and keeping distinct ones without any possibility of conflict or data loss.
* **Single-Listener Household Sync**:
  * Your entire household profile, preferences, season passes, BYOK Gemini API key, and lifetime ride credits (< 40 KB total, < 4% of Firestore's 1 MB document limit) sync over **1 single Firestore document listener**.

### 13.5 Gemini BYOK Client Architecture, Pre-Computed Context & 3-Tool Pipeline
To avoid Gemini API `400 INVALID_ARGUMENT` errors caused by mixing native `googleSearch` grounding with custom `functionDeclarations` in the same request, search grounding is encapsulated as an isolated sub-call, pre-computed park math is injected directly into the system prompt, and restricted catalog/credit writes are routed through a staging queue:

```
[User Chat Input + Pre-Computed Park Context (T_baseline, Drive Hours, Unridden Counts)] 
       │
       ▼
[Primary Gemini Coordinator (@google/genai with 3 Function Declarations)]
       │
       ├───> 1. Needs Live Facts? Calls `searchWeb({ query })`
       │           │
       │           ▼
       │     [Dedicated Grounding Sub-Call (configured strictly with { googleSearch: {} })]
       │           │
       │           └───> Returns Grounded Facts + Verified URLs to Primary Coordinator
       │
       ├───> 2. Creates or Updates Trip/Campaign? Calls `saveTrip({ tripDoc })`
       │           │
       │           ▼
       │     [JS Deterministic Constraint Auditor Runs Automatically]
       │     (Checks driving ceilings, double-header transit, & corridor detour math)
       │           │
       │           └───> Writes to Firestore (`setDoc`) + Returns Audit Warnings to Chat
       │
       └───> 3. Proposes Catalog Update or Bulk Credit Backfill? Calls `proposeCatalogOrCreditPatch({ patch })`
                   │
                   ▼
             [Local Tool Dispatcher Intercepts]
                   │
                   └───> Dispatches `stagePendingApproval(diff)` to `uiSlice`
                               │
                               ▼
                   [Interactive Diff Approval Card Rendered in Chat]
                   [User Taps "Approve Patch"] ──> Writes to Firestore
```
* **Household-Synced BYOK Key Storage**: Because the entire Firestore database is strictly locked via Security Rules to the two authenticated household Google accounts (`request.auth.token.email in [...]`), the Gemini API key is stored directly inside `households/{household_id}` (and mirrored to `localStorage` with `navigator.storage.persist()`). This eliminates any separate `user_secrets` collection while automatically syncing the key across your desktop, Pixel Fold, and your wife's phone, and surviving any browser cache clear.

### 13.6 Knowledge Hierarchy, Grounding & Catalog Freshness Engine
To eliminate AI hallucinations on operational facts while preserving instant, deep enthusiast expertise on ad-hoc questions:
* **Split Epistemic Grounding by Question Type**:
  1. **Time-Sensitive Operational Facts (Operating Status, SBNO/Re-Tracking, Park Hours, New Openings)**:
     Strictly enforces the verification hierarchy:
     $$\text{Verified Web Search Results} \gg \text{Local Firestore Database} \gg \text{AI LLM Pre-Trained Memory}$$
     - **Tier 1 (Ultimate Ground Truth)**: **Live Web Search / Official Park News / RCDB** (`searchWeb`). Always overrides both local database records and internal model memory for mutable statuses and schedules.
     - **Tier 2 (Authoritative Operational State)**: **Local Firestore Database**. The curated catalog and household ride credits take precedence over pre-trained model beliefs.
     - **Tier 3 (Fallback)**: **AI Pre-Trained Corpus**. Never trusted unverified for whether a ride is currently open or closed.
  2. **Ad-Hoc Enthusiast, Ride-Dynamics & Historical Questions (e.g., "Best seat on Magnum XL-200?", "Wheel vs. non-wheel seats on PTC trains", restraint quirks, coaster history)**:
     - Answered **immediately and conversationally** by combining local `intelligence_markdown` and household ride notes with Gemini's deep internal pre-trained enthusiast corpus—without wasting latency on unnecessary `searchWeb` round-trips.
     - When an ad-hoc conversation surfaces a high-value tactical insight (e.g., a specific "magic seat" or restraint tip), Gemini can offer to append it permanently to that coaster's `intelligence_markdown` via `proposeCatalogOrCreditPatch`.
* **Continuous Accuracy & Catalog Freshness Strategy**:
  Amusement parks constantly announce new hardware, retire classic woodies, re-track with steel (e.g. Titan Track / RMC), or undergo seasonal SBNO transitions:
  * **On-Demand Grounding via `searchWeb`**:
    When asked about trip planning, ride openings, or closures, Gemini executes `searchWeb` first, compares the findings against the local Firestore catalog, and flags any discrepancy.
  * **Staged Verification via `proposeCatalogOrCreditPatch`**:
    When a user views a park or plans a trip, or when the AI detects that a coaster status in the local DB might be stale (e.g. `last_verified_at > 90 days`), the AI queries the latest official announcements via `searchWeb` and calls `proposeCatalogOrCreditPatch` to present an interactive diff card to the user with the updated status, re-tracking details, and source URL.
  * **Freshness Metadata on Park Documents**:
    Each park document tracks:
    ```json
    "freshness": {
      "last_verified_at": "2026-05-15",
      "verification_source": "https://rcdb.com/...",
      "status_notes": "All 2026 coaster statuses verified"
    }
    ```

### 13.7 LLM Safety Guardrails & Write-Permission Boundaries
To protect against rogue tool calls, hallucinations, or prompt-injection attacks corrupting user data:
* **Strict Autonomous Tool Permissions**:
  * **ALLOWED Autonomous Writes (`saveTrip`)**:
    * Creating or updating draft `trips` (including multi-trip seasonal campaigns), automatically audited by the deterministic JS Constraint Auditor before saving.
  * **RESTRICTED / USER-CONFIRMATION MANDATORY (`proposeCatalogOrCreditPatch`)**:
    * Adding new coasters, updating physical coaster specs (`height_ft`, `speed_mph`, `type`, `status`), updating park `intelligence_markdown`, or staging bulk historical credit backfills from natural language. The AI must stage the diff in `uiSlice.pendingApprovals` for explicit one-tap user confirmation: **[Approve Patch]**.
  * **STRICTLY PROHIBITED (Hardcoded Rejection)**:
    * The LLM tool dispatcher is physically barred from deleting any records from Firestore (`deleteDoc` is disabled for AI tools; only status tagging is permitted).
    * The LLM tool dispatcher is strictly barred from overwriting or clearing existing user credit history (`credits` map).

### 13.8 Historical Aliases & Re-Theming Lineage
Amusement parks and roller coasters frequently change names, re-theme, or re-brand (e.g., *Paramount's Kings Island $\to$ Kings Island*, *Top Thrill Dragster $\to$ Top Thrill 2*, *Mantis $\to$ Rougarou*, *Bizarro $\to$ Medusa / Superman*):
* **Historical Name Array (`former_names`)**:
  Both `parks` and embedded `coasters` maintain a simple string array of former names (`"former_names": ["Mantis (1996-2014)"]`).
* **Unified Alias Search Indexing**:
  Search bars, quick-log filters, and AI prompt matching index `former_names` identically to primary names. Searching for *"Mantis"* immediately surfaces *Rougarou* at Cedar Point with a subtitle: *(Formerly Mantis, 1996–2014)*.
* **Credit Lineage Continuity**:
  Riding a coaster before a re-theme preserves credit integrity because credits reference the immutable coaster `id`.

### 13.9 Application Route Structure & Component Hierarchy
```
/ (Root Layout: Header, Bottom Nav / Dual-Pane Sidebar, Offline Status Badge)
├── /                    --> Dashboard & Live Expedition Widget (Next trip, credit summary)
├── /parks               --> Parks Explorer (Search, filters, distance from home base)
│   └── /parks/:parkId   --> Park Intelligence Card (Time-to-Conquer calculator, shade, food, embedded coasters)
├── /coasters            --> Coaster Matrix (Flattened view across all parks, prestige tiers, unridden filter)
├── /credits             --> His-and-Hers Matrix (Dual-toggle, credit gaps, never-again tags)
├── /trips               --> TripTik Expedition Hub (Active trips, seasonal campaigns, past tours)
│   ├── /trips/new       --> Trip Builder Wizard (Date picker, pace calculator, circular loop audit)
│   └── /trips/:tripId   --> Digital TripTik Viewer (Road strip, park battle-plan, map view)
├── /chat                --> AI Travel Coordinator (BYOK Gemini chat with 3-tool pipeline)
└── /settings            --> Household Profile (Home base, driving ceilings, blacklists, Gemini API Key)
```

---

## 14. Unified Firestore Data Schemas (3 Collections Total)

### The Hybrid Schema Principle: Discrete Code Fields vs. Rich Markdown Intelligence
To prevent brittle over-schematization, every document strictly separates **Discrete Fields** from **Markdown Intelligence**:
1. **Discrete Fields**: Numbers, booleans, coordinates, and strict enums required by deterministic JavaScript code for mathematical equations ($T_{\text{baseline}}$, Haversine distance, cross-track corridor geometry), constraint auditing, map plotting, passholder calculations, and UI filtering/sorting. Derived spatial metrics (`drive_hours`, `distance_miles`, nearby sister parks) are computed dynamically at runtime from `coordinates` and never hardcoded in Firestore.
2. **Markdown Intelligence Fields (`*_markdown`)**: Rich, structured Markdown text (headings, bullet lists, bold callouts) read and synthesized by humans and the AI assistant. This eliminates fragile sub-arrays and allows the AI to capture arbitrary park/ride nuances without schema migrations.

### 14.1 `parks` Collection (With Embedded `coasters` Array)
*(Embedding each park's 5–20 coasters directly inside the park document (~8 KB–18 KB per park) eliminates all foreign-key joins and cuts initial Firestore catalog reads from 374 down to 46).*
```json
{
  "id": "prk_01hk000001",
  "name": "Kings Island",
  "former_names": ["Paramount's Kings Island"],
  "city": "Mason",
  "state": "OH",
  "country": "USA",
  "timezone": "America/New_York",
  "coordinates": { "latitude": 39.3431, "longitude": -84.2667 },
  "chain": "Six Flags",
  "has_water_park": true,
  "freshness": {
    "last_verified_at": "2026-05-15",
    "verification_source": "https://rcdb.com/4540.htm",
    "status_notes": "All 2026 operating statuses verified"
  },
  "intelligence_markdown": "### Overview & Vibe\nHome backyard mega-park featuring the world's longest wooden coaster and elite B&M hyper/giga hardware.\n\n### Shade, Topography & Heat Strategy\n- **Shade**: Moderate (Scattered Canopies)\n- **Topography**: Flat (High-Mileage: 4.2 mi circuit; use KI & Miami Valley Railroad steam train for transit)\n- **Midday AC Refuges**: Miami River Brewhouse, Festhaus, Kings Island Theater (*Phantom Theater Encore*), Flight of Fear indoor queue.\n\n### Curated Dining & Local Gems\n- **Iconic Must-Eats**: Blue Ice Cream (Planet Snoopy & Rivertown); Skyline Cheese Coneys\n- **Best In-Park Scratch Kitchens**: Miami River Brewhouse (AC, craft beer), Grain & Grill\n- **Off-Property Local Staples**: Sonder Brewing (8 min), Graeter's Ice Cream (5 min)\n\n### Notable Flats & Seasonal Weather\n- **Signature Flats**: Delirium (Giant Frisbee), Drop Tower (315ft Gyro Drop)\n- **Weather Risks**: July afternoon convective storms; October Haunt nights drop below 45°F cold operating floor after 8 PM.",
  "coasters": [
    {
      "id": "cst_01hk010001",
      "name": "The Beast",
      "former_names": [],
      "coordinates": { "latitude": 39.3401, "longitude": -84.2652 }, // Nullable; used by Tier-2 <=100m GPS Quick-Log
      "status": "operating", // "operating" | "sbno" | "defunct" (Used by active roster filter)
      "type": "Wooden Terrain Out-and-Back", // Used by catalog filter
      "prestige_tier": "anchor", // "anchor" (50m) | "headliner" (30m) | "supporting" (30m) | "kiddie" (15m)
      "capacity_tier": "High", // "Low" (+20m bottleneck penalty) | "Medium" | "High"
      "min_height_inches": 48, // Used by child height & rider-swap filter
      "height_ft": 110.0,
      "drop_ft": 141.0,
      "speed_mph": 64.8,
      "length_ft": 7361.0,
      "consensus_rating": 4.9,
      "thrill_intensity": 4,
      "intelligence_markdown": "- **Records**: Guinness World Record: Longest wooden roller coaster on Earth (7,361 ft); ACE Landmark.\n- **Notable Elements**: 540° enclosed double helix, 35 wooded acres, subterranean tunnels.\n- **Touring & Strategy**: Mandatory **Night Ride Titan** (reserve final 60 mins before close for pitch-black woods ride). Retracked by Gravity Group with Titan Track in 2024.\n- **Weather & Operations**: High reliability; pauses briefly during dusk fireworks."
    }
  ]
}
```

### 14.2 `households` Collection (Single Document Syncing Profile, Passes, Preferences, Key & Credits)
*(Remains discrete because preferences, pass exclusions, and credit timestamp arrays are directly evaluated by deterministic JS math and `arrayUnion`).*
```json
{
  "id": "hsh_01hk000001",
  "name": "Brien Household",
  "gemini_api_key": "AIzaSy...", // Protected by 2-member household security rule & mirrored to localStorage
  "members": [
    { "uid": "usr_01hk000001", "displayName": "Bob", "email": "..." },
    { "uid": "usr_01hk000002", "displayName": "Wife", "email": "..." }
  ],
  "home_base": {
    "city": "Mason",
    "state": "OH",
    "coordinates": { "latitude": 39.3601, "longitude": -84.3099 }
  },
  "active_season_passes": [
    {
      "chain": "Six Flags",
      "pass_tier": "Prestige + All-Park Passport",
      "valid_year": 2026,
      "includes_parking": true,
      "includes_all_park_dining": true,
      "dining_excluded_park_ids": [],
      "includes_all_park_fastlane": true,
      "fastlane_excluded_park_ids": ["prk_01hk000005"],
      "holders": ["usr_01hk000001", "usr_01hk000002"]
    }
  ],
  "preferences": {
    "max_drive_hours_park_day": 4.5,
    "max_drive_hours_travel_day": 7.5,
    "sister_park_cluster_radius_miles": 85,
    "max_en_route_detour_minutes": 35,
    "default_pacing_style": "balanced",
    "party_transit_pace": "agile_adults",
    "max_combined_day_hours": 12.5,
    "brand_blacklist": ["Buc-ee's"],
    "default_stay_until_close": true,
    "include_water_parks": false,
    "include_roadside_oddities": false,
    "avoid_tolls": true,
    "min_weeks_between_trips": 2,
    "max_vacation_days_per_month": 3
  },
  "credits": {
    "usr_01hk000001": {
      "cst_01hk010001": {
        "never_again": false,
        "notes": "Night ride in row 17. Aggressive laterals in the double helix.",
        "rides": [
          { "date": "2025-06-15", "time_of_day": "night" }
        ]
      }
    },
    "usr_01hk000002": {
      "cst_01hk010001": {
        "never_again": false,
        "notes": "",
        "rides": [
          { "date": "2025-06-15", "time_of_day": "night" }
        ]
      }
    }
  }
}
```

### 14.3 `trips` Collection (Hybrid Discrete Metrics + TripTik Strip Markdown)
```json
{
  "id": "trp_01jm8v9z00001",
  "household_id": "hsh_01hk000001",
  "title": "Pennsylvania Coaster Classic",
  "status": "planning", // "planning" | "active" | "completed"
  "start_date": "2026-06-10",
  "end_date": "2026-06-14",
  "party_composition": {
    "adults": 2,
    "children": 1,
    "min_child_height_inches": 44,
    "rider_swap_enabled": true
  },
  "pace_settings": {
    "touring_style": "balanced",
    "party_pace": "agile_adults",
    "fastpass_strategy": "standby"
  },
  "packing_checklist": [
    { "item": "Zipper cargo shorts (loose article compliance)", "checked": true },
    { "item": "Portable USB-C power bank", "checked": false }
  ],
  "days": [
    {
      "day_number": 1,
      "date": "2026-06-10",
      "drive_legs": [
        {
          "from_name": "Mason, OH",
          "from_coords": { "latitude": 39.3601, "longitude": -84.3099 },
          "to_name": "Kennywood",
          "to_coords": { "latitude": 40.3869, "longitude": -79.8619 },
          "duration_hours": 4.1,
          "distance_miles": 288,
          "road_strip_markdown": "**Pitstops**: Clean restrooms & MTO food at **Sheetz (I-70 Exit 115)**.\n**Route Advisory**: Non-toll I-70 East corridor selected per household preferences."
        }
      ],
      "parks": [
        {
          "park_id": "prk_01hk000018",
          "calculated_duration_hours": 7.5,
          "calendar_source": "official", // "official" | "extrapolated"
          "target_coaster_ids": ["cst_01hk030001", "cst_01hk030002"],
          "park_strip_markdown": "### Order of Attack\n1. **Rope Drop (First 45m)**: *Steel Curtain* (high mechanical volatility) & *Exterminator* (low-capacity indoor spinning mouse).\n2. **Midday Classics & Flats**: *Jack Rabbit*, *Racer*, *Thunderbolt*, plus historic *Kangaroo* & *Noah's Ark*.\n3. **Must-Eat Lunch**: Loaded cheddar & bacon fries at **The Potato Patch**.\n4. **Night Ride Finale**: Reserve final 45 mins for **Phantom's Revenge** plunging into the pitch-black ravine."
        }
      ],
      "evening_strip_markdown": "### Lodging & Evening\n- **Hotel**: Hampton Inn Pittsburgh/West Mifflin (10 mins from gate).\n- **Post-Park Bite**: Primanti Bros (coleslaw & fries sandwich) if exiting before 9 PM.\n- **Tomorrow Rope Drop**: Depart hotel at 8:15 AM for Waldameer."
    }
  ]
}
```

---

## 15. AI Agent Integration & 3-Tool Pipeline (BYOK)

The Gemini client connects via API Key stored in `households/{household_id}` (and mirrored to `localStorage`). Rather than forcing the LLM to make round-trip tool calls for deterministic math, all 46 parks' pre-computed durations ($T_{\text{baseline}}$), drive hours from home base, sister park clusters, pass coverages, and `{ unriddenTotal, unriddenAnchors, unriddenHeadliners }` counts are injected directly into the system prompt (~6 KB of compact context). Gemini exposes **only 3 structured tools**:

1. **`searchWeb(query)`**:
   Executes an isolated grounded sub-call with `{ tools: [{ googleSearch: {} }] }` to fetch live RCDB/park facts, operating calendars, and source URLs without colliding with function-calling schemas.
2. **`saveTrip(tripDoc)`**:
   Creates or updates one or more draft trip documents (single road trips or multi-trip seasonal campaigns) in Firestore. Automatically runs the deterministic JS **Constraint Auditor** (evaluating driving ceilings, double-header transit limits, and cross-track corridor detour math) on `tripDoc.days` before saving and returns any audit flags to the chat.
3. **`proposeCatalogOrCreditPatch(patch)`**:
   Stages restricted catalog edits (new coasters, spec/status updates, `intelligence_markdown` enrichments) or bulk historical credit backfills into `uiSlice.pendingApprovals` for one-tap user confirmation (**[Approve Patch]**).


