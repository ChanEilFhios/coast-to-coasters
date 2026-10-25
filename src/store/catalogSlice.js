import { createSelector, createSlice } from '@reduxjs/toolkit';
import initialCatalog from '../data/initialCatalog.json';
import {
  calculateParkBaselineHours,
  calculateUnriddenYield,
  estimateRoadDrive,
  evaluatePassPrivilegesForPark,
  findSisterParksWithinRadius,
} from '../utils/planningMath';
import { selectHousehold } from './householdSlice';

function buildInitialCatalogState(parksArray) {
  const parksById = {};
  const parkIds = [];

  for (const park of parksArray) {
    const id = park.id || park.park_id;
    parksById[id] = { ...park, id };
    parkIds.push(id);
  }

  return {
    parksById,
    parkIds,
    status: 'ready',
  };
}

const initialState = buildInitialCatalogState(initialCatalog);

const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    setParks(state, action) {
      const parks = Array.isArray(action.payload) ? action.payload : [];
      const nextById = {};
      const nextIds = [];

      for (const park of parks) {
        const id = park.id || park.park_id;
        if (!id) continue;
        nextById[id] = { ...park, id };
        nextIds.push(id);
      }

      state.parksById = nextById;
      state.parkIds = nextIds;
      state.status = 'synced';
    },
    applyParkDiffs(state, action) {
      const changes = Array.isArray(action.payload) ? action.payload : [];
      for (const change of changes) {
        const docData = change.doc;
        const id = docData?.id || docData?.park_id;
        if (!id) continue;

        if (change.type === 'removed') {
          delete state.parksById[id];
          state.parkIds = state.parkIds.filter((existingId) => existingId !== id);
        } else {
          if (!state.parksById[id]) {
            state.parkIds.push(id);
          }
          state.parksById[id] = { ...docData, id };
        }
      }
      state.status = 'synced';
    },
  },
});

export const { setParks, applyParkDiffs } = catalogSlice.actions;

export const selectParksById = (state) => state.catalog.parksById;
export const selectParkIds = (state) => state.catalog.parkIds;

export const selectAllParks = createSelector(
  [selectParksById, selectParkIds],
  (parksById, parkIds) => parkIds.map((id) => parksById[id]).filter(Boolean)
);

/**
 * Dynamically enriches all 46 parks with:
 * - drive_hours, distance_miles, formattedDriveTime from household.home_base.coordinates
 * - sister_parks within household.preferences.sister_park_cluster_radius_miles
 * - T_baseline durationHours & visitClassification
 * - passPrivileges from household.active_season_passes
 * - unridden credit-yield counts ({ operatingTotal, unriddenTotal, unriddenAnchors, unriddenHeadliners })
 */
export const selectEnrichedParks = createSelector(
  [selectAllParks, selectHousehold],
  (allParks, household) => {
    const homeCoords = household?.home_base?.coordinates || {
      latitude: 39.3601,
      longitude: -84.3099,
    };
    const prefs = household?.preferences || {};
    const clusterRadiusMiles = prefs.sister_park_cluster_radius_miles ?? 85;
    const activePasses = household?.active_season_passes || [];
    const credits = household?.credits || {};
    const memberUids = (household?.members || []).map((m) => m.uid);

    // Collect coasters marked "never_again" by all household members
    const neverAgainIds = new Set();
    if (memberUids.length > 0) {
      for (const park of allParks) {
        for (const coaster of park.coasters || []) {
          const allNeverAgain = memberUids.every(
            (uid) => credits?.[uid]?.[coaster.id]?.never_again === true
          );
          if (allNeverAgain) {
            neverAgainIds.add(coaster.id);
          }
        }
      }
    }

    return allParks.map((park) => {
      const driveFromHome = estimateRoadDrive(homeCoords, park.coordinates);
      const passPrivileges = evaluatePassPrivilegesForPark(park, activePasses);
      const effectiveFastpass = passPrivileges.includesFastLane
        ? 'express'
        : 'standby';

      const pacing = calculateParkBaselineHours(park, {
        touringStyle: prefs.default_pacing_style || 'balanced',
        partyPace: prefs.party_transit_pace || 'agile_adults',
        fastpassStrategy: effectiveFastpass,
        neverAgainCoasterIds: neverAgainIds,
      });

      const unriddenYield = calculateUnriddenYield(park, credits, memberUids);
      const sisterParks = findSisterParksWithinRadius(
        park,
        allParks,
        clusterRadiusMiles
      );

      return {
        ...park,
        distance_miles: driveFromHome.roadMiles,
        drive_hours: driveFromHome.driveHours,
        drive_time_text: driveFromHome.formattedDriveTime,
        operating_coaster_count: unriddenYield.operatingTotal,
        calculated_duration_hours: pacing.durationHours,
        visit_classification: pacing.visitClassification,
        pass_privileges: passPrivileges,
        unridden_yield: unriddenYield,
        sister_parks: sisterParks,
      };
    });
  }
);

/**
 * Flattens all embedded coasters across all 46 parks for the `/coasters` and `/credits` views.
 */
export const selectAllCoastersFlattened = createSelector(
  [selectEnrichedParks],
  (enrichedParks) => {
    const list = [];
    for (const park of enrichedParks) {
      for (const coaster of park.coasters || []) {
        list.push({
          ...coaster,
          park_id: park.id,
          park_name: park.name,
          park_city: park.city,
          park_state: park.state,
          park_chain: park.chain,
          park_distance_miles: park.distance_miles,
        });
      }
    }
    return list;
  }
);

export default catalogSlice.reducer;

