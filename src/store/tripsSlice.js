import { createSelector, createSlice } from '@reduxjs/toolkit';

export const SAMPLE_TRIP = {
  id: 'trp_01jm8v9z00001',
  household_id: 'hsh_01hk000001',
  title: 'Pennsylvania Coaster Classic',
  status: 'planning',
  start_date: '2026-06-10',
  end_date: '2026-06-12',
  party_composition: {
    adults: 2,
    children: 0,
    min_child_height_inches: 48,
    rider_swap_enabled: false,
  },
  pace_settings: {
    touring_style: 'balanced',
    party_pace: 'agile_adults',
    fastpass_strategy: 'standby',
  },
  packing_checklist: [
    { item: 'Zipper cargo shorts (loose article compliance)', checked: true },
    { item: 'Portable USB-C power bank', checked: false },
    { item: 'Glasses athletic strap', checked: true },
  ],
  days: [
    {
      day_number: 1,
      date: '2026-06-10',
      drive_legs: [
        {
          from_name: 'Mason, OH',
          from_coords: { latitude: 39.3601, longitude: -84.3099 },
          to_name: 'Kennywood',
          to_coords: { latitude: 40.3869, longitude: -79.8619 },
          duration_hours: 4.1,
          distance_miles: 288,
          road_strip_markdown:
            '**Pitstops**: Clean restrooms & MTO food at **Sheetz (I-70 Exit 115)**.\n**Route Advisory**: Non-toll I-70 East corridor selected per household preferences.',
        },
      ],
      parks: [
        {
          park_id: 'prk_01hk000018',
          calculated_duration_hours: 7.5,
          calendar_source: 'official',
          target_coaster_ids: [
            'cst_01hk030001',
            'cst_01hk030002',
            'cst_01hk030003',
            'cst_01hk030004',
            'cst_01hk030005',
          ],
          park_strip_markdown:
            "### Order of Attack\n1. **Rope Drop (First 45m)**: *Steel Curtain* (high mechanical volatility) & *Exterminator* (low-capacity indoor spinning mouse).\n2. **Midday Classics & Flats**: *Jack Rabbit*, *Racer*, *Thunderbolt*, plus historic *Kangaroo* & *Noah's Ark*.\n3. **Must-Eat Lunch**: Loaded cheddar & bacon fries at **The Potato Patch**.\n4. **Night Ride Finale**: Reserve final 45 mins for **Phantom's Revenge** plunging into the pitch-black ravine.",
        },
      ],
      evening_strip_markdown:
        '### Lodging & Evening\n- **Hotel**: Hampton Inn Pittsburgh/West Mifflin (10 mins from gate).\n- **Post-Park Bite**: Primanti Bros (coleslaw & fries sandwich) if exiting before 9 PM.\n- **Tomorrow Rope Drop**: Depart hotel at 8:15 AM.',
    },
  ],
};

const initialState = {
  tripsById: {
    [SAMPLE_TRIP.id]: SAMPLE_TRIP,
  },
  draftTrip: null,
};

const tripsSlice = createSlice({
  name: 'trips',
  initialState,
  reducers: {
    setTrips(state, action) {
      const list = Array.isArray(action.payload) ? action.payload : [];
      const nextById = {};
      for (const trip of list) {
        if (!trip?.id) continue;
        nextById[trip.id] = trip;
      }
      state.tripsById =
        Object.keys(nextById).length > 0
          ? nextById
          : { [SAMPLE_TRIP.id]: SAMPLE_TRIP };
    },
    upsertTripLocal(state, action) {
      const trip = action.payload;
      if (!trip?.id) return;
      state.tripsById[trip.id] = trip;
    },
    setDraftTrip(state, action) {
      state.draftTrip = action.payload || null;
    },
  },
});

export const { setTrips, upsertTripLocal, setDraftTrip } = tripsSlice.actions;

export const selectTripsById = (state) => state.trips.tripsById;
export const selectDraftTrip = (state) => state.trips.draftTrip;

export const selectAllTrips = createSelector([selectTripsById], (tripsById) =>
  Object.values(tripsById).sort((a, b) =>
    (a.start_date || '').localeCompare(b.start_date || '')
  )
);

export default tripsSlice.reducer;

