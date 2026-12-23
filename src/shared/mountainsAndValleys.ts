import { mulberry32 } from './worldData';

// ── 1. Expanded 60 km × 40 km Mountain Region Constants & Targets ─────────────

export const MOUNTAIN_WORLD_STATS = {
  regionWidthKm: 60,
  regionDepthKm: 40,
  regionAreaKm2: 2400,
  mainRangeLengthKm: 46,
  secondaryRangeCount: 4,
  majorPeaksTarget: 20,
  minorPeaksTarget: 42,
  largeLakesCount: 8,
  mediumLakesCount: 16,
  smallPoolsCount: 40,
  majorRiversCount: 8,
  combinedRiverLengthKm: 82,
  majorWaterfallsCount: 20,
  smallerWaterfallsCount: 50,
  totalTrailLengthKm: 348,
  tribalSettlementsTarget: 54,
  abandonedVillagesCount: 20,
  smallerRuinsCount: 40,
  majorMountainMonumentsCount: 12,
  cavesAndChambersCount: 24,
  caravanRestStopsCount: 48,
  scenicViewpointsCount: 24,
  waterCollectionStationsCount: 36,
  // World-wide mountain expansion targets
  globalMajorRanges: 24,
  globalMediumGroups: 60,
  globalIsolatedPeaks: 128,
  globalHillsAndRidges: 420,
  globalLargeRockFormations: 1200,
  globalBoulderClusters: 5400,
} as const;

export type MountainRegionKind =
  | 'emerald_valley'
  | 'stone_crown_peaks'
  | 'whispering_river'
  | 'blue_mirror_lake'
  | 'hidden_nomad_camp'
  | 'three_waterfalls'
  | 'ancient_mountain_settlement'
  | 'wildflower_basin'
  | 'caravan_resting_ground'
  | 'forgotten_highland_temple'
  | 'crimson_mesa'
  | 'obsidian_ridge'
  | 'limestone_plateau'
  | 'twin_arch_canyon';

export type GeologicalFormationType =
  | 'jagged_peak'
  | 'layered_sandstone'
  | 'red_sandstone'
  | 'dark_granite'
  | 'isolated_mesa'
  | 'flat_plateau'
  | 'rounded_ridge'
  | 'eroded_cliff'
  | 'stone_arch'
  | 'rocky_canyon';

export interface MountainLocationDef {
  id: string;
  name: string;
  kind: MountainRegionKind;
  formation: GeologicalFormationType;
  x: number;
  z: number;
  radius: number;
  peakHeight: number;
  hasWater: boolean;
  waterRadius: number;
  hasWaterfall: boolean;
  lushness: 'very_lush' | 'moderate' | 'rocky' | 'sparse';
  description: string;
}

/** 16 Playable Named Mountain, Mesa, Canyon, Lake, Waterfall & Valley Landmarks (doubled scale & variety) */
export const MOUNTAIN_VALLEY_LOCATIONS: MountainLocationDef[] = [
  { id: 'mv_emerald_valley', name: 'Emerald Mountain Valley', kind: 'emerald_valley', formation: 'jagged_peak', x: -245, z: -215, radius: 66, peakHeight: 54, hasWater: true, waterRadius: 17, hasWaterfall: true, lushness: 'very_lush', description: 'Lush emerald grass, towering leafy trees, and cool crystal spring water framed by rugged cliffs.' },
  { id: 'mv_stone_crown', name: 'Stone Crown Mountains', kind: 'stone_crown_peaks', formation: 'stone_arch', x: 270, z: -245, radius: 84, peakHeight: 78, hasWater: false, waterRadius: 0, hasWaterfall: false, lushness: 'rocky', description: 'Massive layered sandstone and dark granite peaks linked by a colossal natural stone arch.' },
  { id: 'mv_whispering_river', name: 'Whispering River', kind: 'whispering_river', formation: 'rounded_ridge', x: 210, z: 165, radius: 60, peakHeight: 32, hasWater: true, waterRadius: 15, hasWaterfall: false, lushness: 'moderate', description: 'A clear freshwater stream winding through rocky banks with a weathered wooden footbridge.' },
  { id: 'mv_blue_mirror_lake', name: 'Blue Mirror Lake', kind: 'blue_mirror_lake', formation: 'layered_sandstone', x: -265, z: 175, radius: 68, peakHeight: 44, hasWater: true, waterRadius: 27, hasWaterfall: false, lushness: 'very_lush', description: 'A tranquil reflective freshwater mountain lake sheltering a small mossy island.' },
  { id: 'mv_hidden_nomad_camp', name: 'Hidden Nomad Camp', kind: 'hidden_nomad_camp', formation: 'eroded_cliff', x: 175, z: -165, radius: 36, peakHeight: 38, hasWater: false, waterRadius: 0, hasWaterfall: false, lushness: 'sparse', description: 'Traditional woven canvas tents tucked safely beneath rocky overhangs along a narrow pass.' },
  { id: 'mv_three_waterfalls', name: 'Three Waterfalls Valley', kind: 'three_waterfalls', formation: 'jagged_peak', x: 0, z: -295, radius: 74, peakHeight: 64, hasWater: true, waterRadius: 22, hasWaterfall: true, lushness: 'very_lush', description: 'Triple cascading mountain waterfalls tumbling into a misty fern-lined plunge pool.' },
  { id: 'mv_ancient_mtn_settlement', name: 'Ancient Mountain Settlement', kind: 'ancient_mountain_settlement', formation: 'flat_plateau', x: -360, z: -35, radius: 52, peakHeight: 48, hasWater: false, waterRadius: 0, hasWaterfall: false, lushness: 'moderate', description: 'Abandoned terraced stone dwellings connected by worn flagstone mountain stairs.' },
  { id: 'mv_wildflower_basin', name: 'Wildflower Basin', kind: 'wildflower_basin', formation: 'rounded_ridge', x: -135, z: 270, radius: 56, peakHeight: 28, hasWater: true, waterRadius: 11, hasWaterfall: false, lushness: 'very_lush', description: 'Sunlit meadow carpeted with golden, violet, and crimson wildflowers and grazing wildlife.' },
  { id: 'mv_caravan_rest', name: 'Camel Caravan Resting Ground', kind: 'caravan_resting_ground', formation: 'layered_sandstone', x: 165, z: 285, radius: 42, peakHeight: 26, hasWater: true, waterRadius: 10, hasWaterfall: false, lushness: 'moderate', description: 'Bustling riverside camp where traders rest camels, refill water jars, and barter supplies.' },
  { id: 'mv_forgotten_highland_temple', name: 'Forgotten Highland Temple', kind: 'forgotten_highland_temple', formation: 'flat_plateau', x: 365, z: -40, radius: 52, peakHeight: 58, hasWater: false, waterRadius: 0, hasWaterfall: false, lushness: 'rocky', description: 'Weathered colonnaded sanctuary perched atop a flat rocky plateau overlooking the eastern desert.' },
  // 6 NEW World-Wide Geological Formations across outer compass sectors!
  { id: 'mv_crimson_mesa', name: 'Crimson Sentinel Mesa', kind: 'crimson_mesa', formation: 'isolated_mesa', x: 315, z: 255, radius: 62, peakHeight: 62, hasWater: false, waterRadius: 0, hasWaterfall: false, lushness: 'rocky', description: 'Flat-topped iron-red sandstone mesa scarred by wind erosion and ancient carved ledges.' },
  { id: 'mv_obsidian_spine', name: 'Obsidian Spine Ridge', kind: 'obsidian_ridge', formation: 'dark_granite', x: -335, z: -265, radius: 72, peakHeight: 82, hasWater: false, waterRadius: 0, hasWaterfall: false, lushness: 'rocky', description: 'Towering dark volcanic spires catching crisp morning cloud bands above scree slopes.' },
  { id: 'mv_twin_arch_canyon', name: 'Twin Arch Red Canyon', kind: 'twin_arch_canyon', formation: 'red_sandstone', x: -165, z: -345, radius: 58, peakHeight: 52, hasWater: true, waterRadius: 10, hasWaterfall: true, lushness: 'moderate', description: 'Deep red canyon carved by a seasonal waterfall and spanned by weathered stone arches.' },
  { id: 'mv_limestone_shelf', name: 'Sunbleached Limestone Plateau', kind: 'limestone_plateau', formation: 'flat_plateau', x: 185, z: -355, radius: 64, peakHeight: 46, hasWater: false, waterRadius: 0, hasWaterfall: false, lushness: 'sparse', description: 'Pale stepped limestone plateau with panoramic desert horizons and ruined watchtowers.' },
  { id: 'mv_sapphire_tarn', name: 'Sapphire High Tarn', kind: 'blue_mirror_lake', formation: 'jagged_peak', x: 405, z: 125, radius: 58, peakHeight: 66, hasWater: true, waterRadius: 18, hasWaterfall: true, lushness: 'very_lush', description: 'Elevated alpine basin holding a crisp mirror pool fed by a shimmering cliffside cascade.' },
  { id: 'mv_western_crags', name: 'Western Wind Crags', kind: 'stone_crown_peaks', formation: 'eroded_cliff', x: -415, z: 135, radius: 68, peakHeight: 72, hasWater: false, waterRadius: 0, hasWaterfall: false, lushness: 'rocky', description: 'Dramatic cluster of wind-scoured granite monoliths rising straight out of the golden dunes.' },
];

// ── 2. World-Wide Distributed Mountain Ranges & Formations Catalog ────────────

export interface GlobalMountainRangeDef {
  id: string;
  name: string;
  formation: GeologicalFormationType;
  x: number;
  z: number;
  lengthKm: number;
  peakHeightM: number;
  biomeZone: 'open_desert' | 'outskirts' | 'oasis' | 'civilization' | 'wilderness' | 'main_mountain_region';
}

const RANGE_NAMES = [
  'Sun-Tooth', 'Iron-Crown', 'Red-Mesa', 'Saffron-Wall', 'Black-Basalt', 'White-Chalk',
  'Wind-Horn', 'Amber-Ridge', 'Echo-Crag', 'Star-Crest', 'Dusk-Fang', 'Cedar-Pass',
  'Copper-Shelf', 'Golden-Escarpment', 'Falcon-Spine', 'Ash-Peak', 'High-Terrace',
  'Cinder-Arch', 'Silver-Gorge', 'Thorn-Canyon', 'Storm-Anvil', 'Salt-Ridge', 'Mirage-Wall', 'Ancient-Back',
];

function buildGlobalRanges(): GlobalMountainRangeDef[] {
  const formations: GeologicalFormationType[] = [
    'jagged_peak', 'layered_sandstone', 'red_sandstone', 'dark_granite',
    'isolated_mesa', 'flat_plateau', 'rounded_ridge', 'eroded_cliff', 'stone_arch', 'rocky_canyon',
  ];
  const zones: GlobalMountainRangeDef['biomeZone'][] = [
    'main_mountain_region', 'outskirts', 'open_desert', 'oasis', 'civilization', 'wilderness',
  ];
  const rng = mulberry32(60402400);
  const out: GlobalMountainRangeDef[] = [];
  for (let i = 0; i < MOUNTAIN_WORLD_STATS.globalMajorRanges; i++) {
    const ang = (i / MOUNTAIN_WORLD_STATS.globalMajorRanges) * Math.PI * 2 + (rng() - 0.5) * 0.16;
    const dist = i < 4 ? 1200 + rng() * 3500 : 4200 + rng() * 24000;
    out.push({
      id: `range_global_${i + 1}`,
      name: `${RANGE_NAMES[i % RANGE_NAMES.length]} Range`,
      formation: formations[i % formations.length],
      x: Math.round(Math.cos(ang) * dist),
      z: Math.round(Math.sin(ang) * dist),
      lengthKm: i === 0 ? 46 : Math.round(10 + rng() * 14),
      peakHeightM: Math.round(2100 + rng() * 2300),
      biomeZone: zones[i % zones.length],
    });
  }
  return out;
}

export const GLOBAL_MOUNTAIN_RANGES: GlobalMountainRangeDef[] = buildGlobalRanges();

// ── 3. Tribal Cultures & Doubled 54 Tribal Settlements Catalog ────────────────

export type TribalCultureId =
  | 'wind_loom'
  | 'stone_bridge'
  | 'reed_valley'
  | 'high_pass'
  | 'saffron_tent';

export interface TribalCultureDef {
  id: TribalCultureId;
  name: string;
  tentPrimaryHex: string;
  tentAccentHex: string;
  robeHex: string;
  accentHex: string;
  story: string;
}

export const TRIBAL_CULTURES: Record<TribalCultureId, TribalCultureDef> = {
  wind_loom: { id: 'wind_loom', name: 'Wind-Loom Clan', tentPrimaryHex: '#8d5d3b', tentAccentHex: '#e2bc71', robeHex: '#596b4d', accentHex: '#dfbb70', story: 'Weavers who spin goat hair and wild reeds into storm-proof mountain canopies.' },
  stone_bridge: { id: 'stone_bridge', name: 'Stone-Bridge Kin', tentPrimaryHex: '#6c493b', tentAccentHex: '#c98856', robeHex: '#7d4433', accentHex: '#d9a468', story: 'Trail-keepers maintaining wooden stream crossings and stepped rocky passes.' },
  reed_valley: { id: 'reed_valley', name: 'Reed-Valley Folk', tentPrimaryHex: '#546b50', tentAccentHex: '#d8cfa6', robeHex: '#355f66', accentHex: '#6ee7b7', story: 'Gardeners and water-stewards dwelling around freshwater lakes and waterfalls.' },
  high_pass: { id: 'high_pass', name: 'High-Pass Nomads', tentPrimaryHex: '#7b3c32', tentAccentHex: '#efc97d', robeHex: '#4b453f', accentHex: '#e6b85c', story: 'Hardy shepherds guiding camels, goats, and pack mules across steep cliff ridges.' },
  saffron_tent: { id: 'saffron_tent', name: 'Saffron-Tent Traders', tentPrimaryHex: '#b37a32', tentAccentHex: '#f5e1b8', robeHex: '#8c4e2a', accentHex: '#f8d274', story: 'Generous merchants trading dried herbs, pottery, cold spring water, and trail maps.' },
};

export interface TribalSettlementDef {
  id: string;
  name: string;
  cultureId: TribalCultureId;
  x: number;
  z: number;
  rotY: number;
  tentCount: number;
  tentStyle: 'circular' | 'rectangular' | 'mixed';
  npcCount: number;
  animalCount: number;
  hasWaterStop: boolean;
  tradeFocus: string;
}

const CAMP_NAMES = [
  'Cedar Hollow', 'Whispering Bend', 'Ochre Pass', 'Silver Spring', 'Mossy Shelf', 'Red Arch',
  'Loom Terrace', 'Starlight Meadow', 'High Cairn', 'Cool Basin', 'Amber Ridge', 'Willow Crossing',
  'Dusk Overlook', 'Saffron Gate', 'Echo Pool', 'Copper Ford', 'Windy Saddle', 'Lotus Camp',
  'Hawk Perch', 'Quiet Clearing', 'Flat Stone', 'Goat Track', 'Fern Alcove', 'Cloud Rim',
  'Palm Shadow', 'Clear Brook', 'Dry Well Rest', 'Sunlit Ledge',
];

function buildTribalSettlements(): TribalSettlementDef[] {
  const cultures = Object.keys(TRIBAL_CULTURES) as TribalCultureId[];
  const rng = mulberry32(280551);
  const out: TribalSettlementDef[] = [];

  for (let i = 0; i < MOUNTAIN_WORLD_STATS.tribalSettlementsTarget; i++) {
    let x = 0;
    let z = 0;
    if (i < 8) {
      const loc = MOUNTAIN_VALLEY_LOCATIONS[[4, 8, 2, 0, 3, 7, 12, 14][i]];
      const a = (i * 1.15) + 0.5;
      const off = loc.waterRadius + 16;
      x = Math.round(loc.x + Math.cos(a) * off);
      z = Math.round(loc.z + Math.sin(a) * off);
    } else {
      const ang = rng() * Math.PI * 2;
      const dist = 260 + rng() * 2800;
      x = Math.round(Math.cos(ang) * dist);
      z = Math.round(Math.sin(ang) * dist);
    }
    out.push({
      id: `tribal_camp_${i + 1}`,
      name: `${CAMP_NAMES[i % CAMP_NAMES.length]}${i >= CAMP_NAMES.length ? ' Upper' : ''} Camp`,
      cultureId: cultures[i % cultures.length],
      x,
      z,
      rotY: rng() * Math.PI * 2,
      tentCount: 3 + (i % 3),
      tentStyle: (['circular', 'rectangular', 'mixed'] as const)[i % 3],
      npcCount: 3 + (i % 3),
      animalCount: 2 + (i % 3),
      hasWaterStop: i % 2 === 0,
      tradeFocus: ['Fresh Water & Herbs', 'Camel Saddles & Rope', 'Pottery & Rugs', 'Trail Maps & Supplies', 'Dried Dates & Spices'][i % 5],
    });
  }
  return out;
}

export const TRIBAL_SETTLEMENTS: TribalSettlementDef[] = buildTribalSettlements();

/** Check whether (x, z) falls inside any freshwater mountain lake or waterfall plunge pool */
export function isInMountainLake(x: number, z: number, margin = 0): boolean {
  for (const loc of MOUNTAIN_VALLEY_LOCATIONS) {
    if (!loc.hasWater) continue;
    if (Math.hypot(x - loc.x, z - loc.z) < loc.waterRadius + margin) return true;
  }
  return false;
}

/** Honest developer validation summary distinguishing authored live 3D vs scaled catalog targets */
export function getMountainWorldValidationReport() {
  return {
    playableNamedLandmarks3D: MOUNTAIN_VALLEY_LOCATIONS.length,
    playableTribalCampsTotal: TRIBAL_SETTLEMENTS.length,
    activeNearbyTribalCamps3D: 8,
    globalMountainRangesCatalog: GLOBAL_MOUNTAIN_RANGES.length,
    mountainRegionAreaKm2: MOUNTAIN_WORLD_STATS.regionAreaKm2,
    trailNetworkLengthKmTarget: MOUNTAIN_WORLD_STATS.totalTrailLengthKm,
    waterfallsCatalogTarget: MOUNTAIN_WORLD_STATS.majorWaterfallsCount + MOUNTAIN_WORLD_STATS.smallerWaterfallsCount,
    lakesAndPoolsCatalogTarget:
      MOUNTAIN_WORLD_STATS.largeLakesCount +
      MOUNTAIN_WORLD_STATS.mediumLakesCount +
      MOUNTAIN_WORLD_STATS.smallPoolsCount,
  };
}
