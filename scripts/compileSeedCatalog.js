import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const STATE_TIMEZONES = {
  OH: 'America/New_York',
  KY: 'America/New_York',
  IN: 'America/Indiana/Indianapolis',
  PA: 'America/New_York',
  MI: 'America/Detroit',
  IL: 'America/Chicago',
  WI: 'America/Chicago',
  MO: 'America/Chicago',
  IA: 'America/Chicago',
  MN: 'America/Chicago',
  TN: 'America/New_York',
  NC: 'America/New_York',
  SC: 'America/New_York',
  VA: 'America/New_York',
  WV: 'America/New_York',
  MD: 'America/New_York',
  NJ: 'America/New_York',
  NY: 'America/New_York',
  CT: 'America/New_York',
  MA: 'America/New_York',
  NH: 'America/New_York',
  GA: 'America/New_York',
  FL: 'America/New_York',
  TX: 'America/Chicago',
  CA: 'America/Los_Angeles',
  ON: 'America/Toronto',
};

const COASTER_FORMER_NAMES = {
  'Top Thrill 2': ['Top Thrill Dragster (2003-2021)'],
  Rougarou: ['Mantis (1996-2014)'],
  'Thunder Striker': ['Intimidator (2010-2023)'],
  Pantherian: ['Project 305 (2024)', 'Intimidator 305 (2010-2023)'],
  'Flight of Fear': ['Outer Limits: Flight of Fear (1996-2000)'],
  Invertigo: ['Face/Off (1999-2007)'],
  'The Bat': ['Top Gun (1993-2007)', 'Flight Deck (2008-2013)'],
  'Backlot Stunt Coaster': ['Italian Job: Stunt Track (2005-2007)'],
  'Queen City Stunt Coaster': ['Backlot Stunt Coaster (2008-2024)', 'Italian Job: Stunt Track (2005-2007)'],
  "Snoopy's Soap Box Racers": [],
  Dominator: ['Batman: Knight Flight (Geauga Lake, 2000-2007)'],
  Firebird: ['Iron Wolf (Six Flags Great America, 1990-2011)', 'Apocalypse (2012-2018)'],
  Medusa: ['Bizarro (2009-2021)'],
  'Superman: The Ride': ['Bizarro (2009-2015)', 'Superman: Ride of Steel (2000-2008)'],
  Goliath: ['Deja Vu (Six Flags Magic Mountain, 2001-2011)'],
  ThunderHawk: ['Serial Thriller (Geauga Lake, 1998-2007)'],
  'Steel Vengeance': ['Mean Streak (1991-2016)'],
  'Twisted Timbers': ['Hurler (1994-2015)'],
  'Storm Chaser': ['Twisted Twins (1998-2007)'],
  "Wildcat's Revenge": ['Wildcat (1996-2022)'],
  'Iron Gwazi': ['Gwazi (1999-2015)'],
  'Wicked Cyclone': ['Cyclone (1983-2014)'],
  'Twisted Colossus': ['Colossus (1978-2014)'],
  Joker: ['Roar (1999-2015)'],
};

function normalizePrestigeTier(rawTier) {
  const tier = (rawTier || 'supporting').toLowerCase();
  if (tier === 'anchor') return 'anchor';
  if (tier === 'headliner') return 'headliner';
  if (tier === 'kiddie') return 'kiddie';
  return 'supporting';
}

function buildParkMarkdown(rawPark, enrichment) {
  const cache = rawPark.intelligence_cache || {};
  const lines = [
    '### Overview & Vibe',
    rawPark.notes || `${rawPark.name} in ${rawPark.city}, ${rawPark.state}.`,
  ];

  if (enrichment.rope_drop_strategy) {
    lines.push('', '### Rope-Drop & Touring Strategy', enrichment.rope_drop_strategy);
  }

  lines.push(
    '',
    '### Shade, Topography & Heat Strategy',
    `- **Shade Rating**: ${cache.shade_rating || enrichment.shade_rating || 'Moderate'}`,
    `- **Topography**: ${enrichment.topography || 'Rolling Hills'}`,
    `- **Visit Classification**: ${cache.visit_classification || 'Solid Single Day'}`,
    '',
    '### Curated Dining & Local Gems',
    `- **Signature Must-Eat**: ${cache.signature_must_eat || 'Local park specialties & regional favorites'}`
  );

  if (enrichment.lodging_and_area) {
    lines.push('', '### Lodging & Nearby Area', enrichment.lodging_and_area);
  }

  return lines.join('\n');
}

function buildCoasterMarkdown(rawCoaster) {
  const bullets = [];
  if (rawCoaster.records && rawCoaster.records !== 'None') {
    bullets.push(`- **Records & Pedigree**: ${rawCoaster.records}`);
  }
  if (rawCoaster.notable) {
    bullets.push(`- **Notable Elements & Ride Profile**: ${rawCoaster.notable}`);
  }
  if (rawCoaster.reliability_tier) {
    bullets.push(
      `- **Operations & Reliability**: ${rawCoaster.reliability_tier} reliability; ${rawCoaster.capacity_tier || 'Medium'} queue capacity.`
    );
  }
  if (rawCoaster.defunct_year) {
    bullets.push(`- **Historical Status**: Closed in ${rawCoaster.defunct_year}.`);
  }
  return bullets.join('\n');
}

function compileCatalog() {
  const masterParksPath = path.join(rootDir, 'seed_data', 'parse_master_catalog.json');
  const parkEnrichmentPath = path.join(rootDir, 'seed_data', 'park_enrichment.json');
  const coasterEnrichmentPath = path.join(rootDir, 'seed_data', 'coaster_enrichment.json');

  const rawParks = JSON.parse(fs.readFileSync(masterParksPath, 'utf8'));
  const parkEnrichments = JSON.parse(fs.readFileSync(parkEnrichmentPath, 'utf8'));
  const coasterEnrichments = JSON.parse(fs.readFileSync(coasterEnrichmentPath, 'utf8'));

  const slugByParkId = new Map(rawParks.map((rawPark) => [rawPark.park_id, rawPark.slug]));

  const rawCoasters = [];
  for (let i = 1; i <= 6; i += 1) {
    const regionPath = path.join(rootDir, 'seed_data', `region_${i}_rides.json`);
    const regionRides = JSON.parse(fs.readFileSync(regionPath, 'utf8'));
    rawCoasters.push(...regionRides);
  }

  const coastersByParkId = new Map();
  for (const rawCoaster of rawCoasters) {
    const parkId = rawCoaster.park_id;
    const parkSlug = slugByParkId.get(parkId) || '';
    const extra = coasterEnrichments[`${parkSlug}::${rawCoaster.name}`] || {};
    if (!coastersByParkId.has(parkId)) {
      coastersByParkId.set(parkId, []);
    }

    const coasterDoc = {
      id: rawCoaster.coaster_id,
      name: rawCoaster.name,
      former_names: COASTER_FORMER_NAMES[rawCoaster.name] || [],
      coordinates: rawCoaster.coordinates || null,
      status: rawCoaster.status || 'operating',
      type: rawCoaster.type || 'Steel Coaster',
      prestige_tier: normalizePrestigeTier(rawCoaster.prestige_tier),
      capacity_tier: rawCoaster.capacity_tier || 'Medium',
      min_height_inches: rawCoaster.min_height_inches ?? 48,
      height_ft: rawCoaster.height_ft ?? 0,
      drop_ft: rawCoaster.drop_ft ?? 0,
      speed_mph: rawCoaster.speed_mph ?? 0,
      length_ft: rawCoaster.length_ft ?? 0,
      consensus_rating: rawCoaster.consensus_rating ?? 4.0,
      thrill_intensity: rawCoaster.thrill_intensity ?? 3,
      ...(extra.manufacturer ? { manufacturer: extra.manufacturer } : {}),
      ...(extra.opened_year ? { opened_year: extra.opened_year } : {}),
      ...(rawCoaster.defunct_year ? { closed_year: Number(rawCoaster.defunct_year) } : {}),
      is_indoor: Boolean(extra.is_indoor),
      ...(extra.restraint_type ? { restraint_type: extra.restraint_type } : {}),
      night_ride_tier: extra.night_ride_tier || 'standard',
      intelligence_markdown: buildCoasterMarkdown(rawCoaster),
    };
    coastersByParkId.get(parkId).push(coasterDoc);
  }

  const compiledParks = rawParks.map((rawPark) => {
    const id = rawPark.park_id;
    const slug = rawPark.slug;
    const extra = parkEnrichments[slug] || {};
    const timezone = extra.timezone || STATE_TIMEZONES[rawPark.state] || 'America/New_York';
    const coasters = coastersByParkId.get(id) || [];

    return {
      id,
      slug,
      name: extra.name || rawPark.name,
      former_names: extra.former_names || [],
      city: rawPark.city,
      state: rawPark.state,
      country: rawPark.country || 'USA',
      timezone,
      coordinates: rawPark.coordinates,
      chain: extra.chain || rawPark.chain || 'Independent',
      has_water_park: extra.has_water_park ?? true,
      website_url: extra.website_url || '',
      operating_season: extra.operating_season || '',
      seasonal_events: extra.seasonal_events || [],
      skip_the_line_name: extra.skip_the_line_name || 'None',
      loose_article_policy: extra.loose_article_policy || 'mixed',
      loose_article_note: extra.loose_article_note || '',
      parking_note: extra.parking_note || '',
      shade_rating: extra.shade_rating || 'Moderate',
      topography: extra.topography || 'Rolling Hills',
      freshness: {
        last_verified_at: '2026-12-20',
        verification_source: extra.website_url || 'https://rcdb.com/',
        status_notes: 'Enriched 2026 master seed catalog (slug-keyed overrides)',
      },
      intelligence_markdown: buildParkMarkdown(rawPark, extra),
      coasters,
    };
  });

  const outDir = path.join(rootDir, 'src', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'initialCatalog.json');
  fs.writeFileSync(outPath, `${JSON.stringify(compiledParks, null, 2)}\n`, 'utf8');

  const totalCoasters = compiledParks.reduce((sum, p) => sum + p.coasters.length, 0);
  const indoorCount = compiledParks.reduce(
    (sum, p) => sum + p.coasters.filter((c) => c.is_indoor).length,
    0
  );
  const legendaryCount = compiledParks.reduce(
    (sum, p) => sum + p.coasters.filter((c) => c.night_ride_tier === 'legendary').length,
    0
  );
  const chainCounts = {};
  for (const p of compiledParks) {
    chainCounts[p.chain] = (chainCounts[p.chain] || 0) + 1;
  }
  console.log(
    `Compiled ${compiledParks.length} parks, ${totalCoasters} coasters (${indoorCount} indoor, ${legendaryCount} legendary night rides)`
  );
  console.log('Chains:', chainCounts);
}

compileCatalog();
