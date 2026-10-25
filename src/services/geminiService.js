import { GoogleGenAI, Type } from '@google/genai';
import { selectEnrichedParks } from '../store/catalogSlice';
import { selectGeminiApiKey, selectHousehold } from '../store/householdSlice';
import { selectAllTrips } from '../store/tripsSlice';
import { stagePendingApproval } from '../store/uiSlice';
import { saveTripDocument } from './firebase';

const DEFAULT_MODEL = 'gemini-2.5-flash';

export const GEMINI_TOOL_DECLARATIONS = [
  {
    name: 'searchWeb',
    description:
      'Executes a live grounded Google Search to verify time-sensitive operational facts (current coaster operating/SBNO/defunct status, 2026 park operating calendars, new ride openings, or official park announcements). Do NOT call for timeless enthusiast questions like magic seats or coaster physics.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description:
            'Specific search query for RCDB, official park calendar, or coaster operational status.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'saveTrip',
    description:
      'Creates or updates a Digital TripTik road trip or seasonal campaign itinerary in Firestore. Automatically runs the deterministic JS Constraint Auditor (checking driving ceilings, double-header limits, and corridor detour math) and returns any warnings.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tripDoc: {
          type: Type.OBJECT,
          description:
            'TripTik document matching Section 14.3 schema (`id`, `title`, `status`, `start_date`, `end_date`, `party_composition`, `pace_settings`, `packing_checklist`, and `days` array with `drive_legs`, `parks`, and `evening_strip_markdown`).',
        },
      },
      required: ['tripDoc'],
    },
  },
  {
    name: 'proposeCatalogOrCreditPatch',
    description:
      'Stages a restricted catalog update (e.g., new coaster, coaster status/spec patch, or appending a magic-seat/touring insight to `intelligence_markdown`) OR a bulk historical credit backfill into the user approval queue (`pendingApprovals`). Never mutates catalog or credits without user confirmation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        patch: {
          type: Type.OBJECT,
          description:
            'Patch proposal object containing `patch_type` ("catalog_update" | "bulk_credit_backfill"), `summary`, `source_url`, and either (`park_id`, `coaster_id`, `park_updates`, `coaster_updates`) or (`credits`: array of `{ coaster_id, member_uids, date, time_of_day, notes }`).',
        },
      },
      required: ['patch'],
    },
  },
];

/**
 * Builds the compact (~6 KB) pre-computed catalog, household, and epistemic system instruction.
 */
export function buildSystemInstruction(storeState) {
  const household = selectHousehold(storeState);
  const enrichedParks = selectEnrichedParks(storeState);
  const trips = selectAllTrips(storeState);

  const compactParks = enrichedParks.map((p) => ({
    id: p.id,
    name: p.name,
    location: `${p.city}, ${p.state}`,
    chain: p.chain,
    drive_hours_from_home: p.drive_hours,
    distance_miles_from_home: p.distance_miles,
    t_baseline_hours: p.calculated_duration_hours,
    classification: p.visit_classification,
    pass: p.pass_privileges.hasPassAdmission
      ? {
          admission: true,
          dining: p.pass_privileges.includesDining,
          fastLane: p.pass_privileges.includesFastLane,
        }
      : { admission: false },
    unridden: {
      total: p.unridden_yield.unriddenTotal,
      anchors: p.unridden_yield.unriddenAnchors,
      headliners: p.unridden_yield.unriddenHeadliners,
      operating: p.unridden_yield.operatingTotal,
    },
    sister_parks_85mi: p.sister_parks.map(
      (s) => `${s.name} (${s.distance_miles}mi / ${s.drive_hours}h)`
    ),
  }));

  return `You are the Coast to Coasters (C2C) AI Travel Coordinator & Roller Coaster Expert for the ${household.name}.

### 1. Epistemic Grounding Rules (Split by Question Type)
- **Time-Sensitive Operational Facts (Operating Status, SBNO/Re-Tracking, Park Hours, New Openings)**:
  Strictly enforce: Verified Web Search (\`searchWeb\`) >> Local Firestore Catalog >> Pre-Trained Memory. Always call \`searchWeb\` before asserting current-season operating calendars or whether a volatile ride is open.
- **Ad-Hoc Enthusiast, Ride-Dynamics & Historical Questions (e.g., "Best seat on Magnum XL-200?", "Wheel vs. non-wheel seats on PTC trains", restraint quirks, manufacturer history)**:
  Answer IMMEDIATELY and conversationally using the local \`intelligence_markdown\`, household ride notes, and your deep internal roller coaster enthusiast knowledge—do NOT waste latency calling \`searchWeb\` for timeless ride dynamics or seat preferences. If a great tactical tip (like a magic seat) emerges, offer to save it to that coaster's \`intelligence_markdown\` via \`proposeCatalogOrCreditPatch\`.

### 2. Household Profile & Hard Guardrails
- **Home Base**: ${household.home_base.city}, ${household.home_base.state} (${household.home_base.coordinates.latitude}, ${household.home_base.coordinates.longitude})
- **Members**: ${household.members.map((m) => `${m.displayName} (${m.uid})`).join(', ')}
- **Preferences**:
  - Max Park-Day Drive: ${household.preferences.max_drive_hours_park_day}h
  - Max Travel-Day Drive: ${household.preferences.max_drive_hours_travel_day}h
  - Max Combined Daily Fatigue: ${household.preferences.max_combined_day_hours}h
  - En-Route Detour Limit: ${household.preferences.max_en_route_detour_minutes} mins
  - Brand Blacklist (NEVER recommend): ${JSON.stringify(household.preferences.brand_blacklist)}
  - Stay Until Close for Night Rides: ${household.preferences.default_stay_until_close}

### 3. Pre-Computed 46-Park Catalog Summary (T_baseline, Drive Hours, Pass Privileges, Unridden Yield)
${JSON.stringify(compactParks)}

### 4. Active Household Trips Summary
${JSON.stringify(
  trips.map((t) => ({
    id: t.id,
    title: t.title,
    dates: `${t.start_date} to ${t.end_date}`,
    days: t.days?.length || 0,
  }))
)}`;
}

/**
 * Isolated Grounded Web Search Sub-Call (SPEC.md Section 13.5).
 * Runs strictly with `{ googleSearch: {} }` and zero `functionDeclarations` to avoid 400 INVALID_ARGUMENT collisions.
 */
async function executeGroundedSearchSubCall(aiClient, query) {
  const response = await aiClient.models.generateContent({
    model: DEFAULT_MODEL,
    contents: `Verify current roller coaster and theme park facts for: "${query}". Summarize concrete facts, dates, and operating statuses, and include source URLs.`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const groundingChunks =
    response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources = groundingChunks
    .map((chunk) => chunk.web)
    .filter(Boolean)
    .map((web) => ({ title: web.title || web.uri, url: web.uri }));

  return {
    query,
    groundedFacts: response.text || 'No grounded summary returned.',
    sources,
  };
}

/**
 * Sends a conversational message to Gemini using the 3-tool pipeline (`searchWeb`, `saveTrip`, `proposeCatalogOrCreditPatch`).
 * Automatically handles multi-step tool execution and returns `{ text, toolEvents }`.
 */
export async function sendCoordinatorMessage({
  messages,
  store,
  parkDetailContext = null,
}) {
  const state = store.getState();
  const apiKey = selectGeminiApiKey(state);
  if (!apiKey) {
    throw new Error(
      'Missing Gemini API Key. Add your BYOK Gemini key in Household Settings (/settings).'
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  let systemInstruction = buildSystemInstruction(state);

  if (parkDetailContext) {
    systemInstruction += `\n\n### Focused Park & Coaster Markdown Context\n${JSON.stringify(
      parkDetailContext
    )}`;
  }

  const contents = messages.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const toolEvents = [];
  let maxTurns = 4;

  while (maxTurns > 0) {
    maxTurns -= 1;

    const response = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: GEMINI_TOOL_DECLARATIONS }],
      },
    });

    const functionCalls = response.functionCalls || [];
    if (functionCalls.length === 0) {
      return {
        text: response.text || '',
        toolEvents,
      };
    }

    const modelParts = response.candidates?.[0]?.content?.parts || [];
    contents.push({ role: 'model', parts: modelParts });

    const functionResponseParts = [];

    for (const call of functionCalls) {
      const { name, args } = call;
      let toolResult = {};

      if (name === 'searchWeb') {
        toolResult = await executeGroundedSearchSubCall(ai, args?.query || '');
        toolEvents.push({ type: 'searchWeb', payload: toolResult });
      } else if (name === 'saveTrip') {
        const { trip, audit } = await saveTripDocument(args?.tripDoc || {});
        toolResult = {
          saved: Boolean(trip),
          tripId: trip?.id || null,
          isValid: audit.isValid,
          auditWarnings: audit.warnings,
          dayMetrics: audit.dayMetrics,
        };
        toolEvents.push({ type: 'saveTrip', payload: toolResult });
      } else if (name === 'proposeCatalogOrCreditPatch') {
        const patch = args?.patch || {};
        store.dispatch(stagePendingApproval(patch));
        toolResult = {
          stagedForUserApproval: true,
          summary:
            patch.summary ||
            'Patch staged in pendingApprovals for explicit user confirmation.',
        };
        toolEvents.push({
          type: 'proposeCatalogOrCreditPatch',
          payload: patch,
        });
      } else {
        toolResult = { error: `Unknown tool: ${name}` };
      }

      functionResponseParts.push({
        functionResponse: {
          name,
          response: toolResult,
        },
      });
    }

    contents.push({ role: 'user', parts: functionResponseParts });
  }

  return {
    text: 'Completed tool actions. Check the updated TripTik or pending approval card above.',
    toolEvents,
  };
}

