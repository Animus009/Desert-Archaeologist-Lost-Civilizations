import { MOUNTAIN_VALLEY_LOCATIONS, isInMountainLake } from './mountainsAndValleys';
import { OASIS_POOL_CENTER, getTerrainHeight, mulberry32 } from './worldData';

// ── 1. Official Biome & Density Profile Definitions ───────────────────────────

export type DesertBiomeId =
  | 'golden_dunes'
  | 'sandy_plains'
  | 'rocky_desert'
  | 'dry_riverbed'
  | 'sandy_valley'
  | 'mountain_foothills'
  | 'rocky_plateau'
  | 'desert_cliffs'
  | 'canyon'
  | 'natural_depression'
  | 'dried_channel'
  | 'abandoned_landscape'
  | 'oasis_basin'
  | 'semi_arid_grassland'
  | 'desert_scrubland';

export interface BiomeDensityProfile {
  id: DesertBiomeId;
  name: string;
  groundHex: string;
  treeDensity: number;
  deadTreeDensity: number;
  bushDensity: number;
  grassDensity: number;
  rockDensity: number;
  wildlifeDensity: number;
  npcDensity: number;
}

export const DESERT_BIOME_PROFILES: Record<DesertBiomeId, BiomeDensityProfile> = {
  golden_dunes:        { id: 'golden_dunes',        name: 'Golden Sand Dunes',       groundHex: '#dbb26e', treeDensity: 0.02, deadTreeDensity: 0.05, bushDensity: 0.08, grassDensity: 0.06, rockDensity: 0.08, wildlifeDensity: 0.16, npcDensity: 0.04 },
  sandy_plains:        { id: 'sandy_plains',        name: 'Flat Sandy Plains',       groundHex: '#d4aa6a', treeDensity: 0.06, deadTreeDensity: 0.12, bushDensity: 0.22, grassDensity: 0.18, rockDensity: 0.18, wildlifeDensity: 0.28, npcDensity: 0.12 },
  rocky_desert:        { id: 'rocky_desert',        name: 'Rocky Desert Terrain',    groundHex: '#a98c6b', treeDensity: 0.05, deadTreeDensity: 0.18, bushDensity: 0.26, grassDensity: 0.12, rockDensity: 0.78, wildlifeDensity: 0.34, npcDensity: 0.08 },
  dry_riverbed:        { id: 'dry_riverbed',        name: 'Dry Riverbed (Wadi)',     groundHex: '#b99c74', treeDensity: 0.28, deadTreeDensity: 0.24, bushDensity: 0.56, grassDensity: 0.44, rockDensity: 0.62, wildlifeDensity: 0.48, npcDensity: 0.16 },
  sandy_valley:        { id: 'sandy_valley',        name: 'Sandy Valley',            groundHex: '#cca368', treeDensity: 0.14, deadTreeDensity: 0.16, bushDensity: 0.36, grassDensity: 0.28, rockDensity: 0.28, wildlifeDensity: 0.38, npcDensity: 0.22 },
  mountain_foothills:  { id: 'mountain_foothills',  name: 'Mountain Foothills',      groundHex: '#9b8368', treeDensity: 0.42, deadTreeDensity: 0.20, bushDensity: 0.64, grassDensity: 0.54, rockDensity: 0.85, wildlifeDensity: 0.62, npcDensity: 0.18 },
  rocky_plateau:       { id: 'rocky_plateau',       name: 'Rocky Plateau',           groundHex: '#9e846a', treeDensity: 0.06, deadTreeDensity: 0.14, bushDensity: 0.22, grassDensity: 0.16, rockDensity: 0.72, wildlifeDensity: 0.26, npcDensity: 0.06 },
  desert_cliffs:       { id: 'desert_cliffs',       name: 'Desert Cliffs',           groundHex: '#8d6c52', treeDensity: 0.04, deadTreeDensity: 0.10, bushDensity: 0.14, grassDensity: 0.08, rockDensity: 0.94, wildlifeDensity: 0.36, npcDensity: 0.04 },
  canyon:              { id: 'canyon',              name: 'Canyon Formation',        groundHex: '#a86548', treeDensity: 0.08, deadTreeDensity: 0.16, bushDensity: 0.24, grassDensity: 0.14, rockDensity: 0.88, wildlifeDensity: 0.40, npcDensity: 0.10 },
  natural_depression:  { id: 'natural_depression',  name: 'Natural Depression',      groundHex: '#b3996e', treeDensity: 0.18, deadTreeDensity: 0.14, bushDensity: 0.48, grassDensity: 0.46, rockDensity: 0.24, wildlifeDensity: 0.44, npcDensity: 0.08 },
  dried_channel:       { id: 'dried_channel',       name: 'Dried Water Channel',     groundHex: '#afa082', treeDensity: 0.16, deadTreeDensity: 0.26, bushDensity: 0.42, grassDensity: 0.34, rockDensity: 0.52, wildlifeDensity: 0.32, npcDensity: 0.12 },
  abandoned_landscape: { id: 'abandoned_landscape', name: 'Abandoned Landscape',     groundHex: '#b89668', treeDensity: 0.10, deadTreeDensity: 0.38, bushDensity: 0.34, grassDensity: 0.22, rockDensity: 0.46, wildlifeDensity: 0.36, npcDensity: 0.06 },
  oasis_basin:         { id: 'oasis_basin',         name: 'Oasis Basin',             groundHex: '#7d985a', treeDensity: 0.92, deadTreeDensity: 0.08, bushDensity: 0.88, grassDensity: 0.95, rockDensity: 0.22, wildlifeDensity: 0.95, npcDensity: 0.90 },
  semi_arid_grassland: { id: 'semi_arid_grassland', name: 'Semi-Arid Grassland',     groundHex: '#a5a264', treeDensity: 0.34, deadTreeDensity: 0.16, bushDensity: 0.72, grassDensity: 0.86, rockDensity: 0.26, wildlifeDensity: 0.68, npcDensity: 0.24 },
  desert_scrubland:    { id: 'desert_scrubland',    name: 'Desert Scrubland',        groundHex: '#ba9d6c', treeDensity: 0.14, deadTreeDensity: 0.22, bushDensity: 0.64, grassDensity: 0.42, rockDensity: 0.40, wildlifeDensity: 0.50, npcDensity: 0.20 },
};

// ── 2. 4,200 Vegetation Variations & 450 Rock Variations Catalogs ────────────

export const VEGETATION_CATALOG_COUNT = 4200;
export const ROCK_CATALOG_COUNT = 450;

const VEG_TREE_TYPES = [
  'Dead Acacia Tree', 'Living Acacia Tree', 'Date Palm', 'Wild Desert Tree',
  'Twisted Dry Tree', 'Ancient Giant Tree', 'Short Desert Tree', 'Multi-Trunk Tree',
  'Fallen Tree', 'Broken Tree', 'Partially Buried Tree',
] as const;

const VEG_BUSH_TYPES = [
  'Dead Thorn Bush', 'Dry Shrub', 'Round Desert Bush', 'Spiky Bush',
  'Low-Growing Bush', 'Dense Scrub', 'Flowering Desert Bush', 'Small Scattered Plant',
] as const;

const VEG_GROUND_TYPES = [
  'Dry Yellow Grass', 'Sparse Green Grass', 'Dense Grass Patch', 'Desert Flowers',
  'Reeds', 'Small Succulent', 'Desert Cactus', 'Dried Plant', 'Ground Cover',
] as const;

export interface VegetationVariantDef {
  id: string;
  category: 'tree' | 'bush' | 'ground';
  species: string;
  heightScale: number;
  widthScale: number;
  branchCount: number;
  dryness: number;
  hueShift: number;
}

export function getVegetationVariantDef(index: number): VegetationVariantDef {
  const safe = Math.abs(Math.floor(index)) % VEGETATION_CATALOG_COUNT;
  const rng = mulberry32(812000 + safe * 19);
  const category: VegetationVariantDef['category'] =
    safe < 1400 ? 'tree' : safe < 2800 ? 'bush' : 'ground';
  const species =
    category === 'tree'
      ? VEG_TREE_TYPES[safe % VEG_TREE_TYPES.length]
      : category === 'bush'
        ? VEG_BUSH_TYPES[safe % VEG_BUSH_TYPES.length]
        : VEG_GROUND_TYPES[safe % VEG_GROUND_TYPES.length];
  return {
    id: `veg_${safe}`,
    category,
    species,
    heightScale: 0.62 + rng() * 0.95,
    widthScale: 0.68 + rng() * 0.85,
    branchCount: 3 + Math.floor(rng() * 8),
    dryness: category === 'tree' && species.includes('Dead') ? 0.9 : rng(),
    hueShift: (rng() - 0.5) * 0.14,
  };
}

const ROCK_TYPES = [
  'Small Stone', 'Medium Boulder', 'Giant Boulder', 'Flat Rock', 'Rounded Rock',
  'Jagged Rock', 'Cracked Rock', 'Layered Sandstone', 'Dark Volcanic Stone',
  'Eroded Formation', 'Partially Buried Rock', 'Rock Cluster', 'Natural Arch Fragment',
  'Broken Cliff Fragment', 'Pebble Field',
] as const;

export interface RockVariantDef {
  id: string;
  type: string;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  burialDepth: number;
  jaggedness: number;
  tintHex: string;
}

const ROCK_TINTS = ['#a88b6a', '#8c7258', '#685e56', '#b89b72', '#7b5842', '#9b8b76', '#544e4a'];

export function getRockVariantDef(index: number): RockVariantDef {
  const safe = Math.abs(Math.floor(index)) % ROCK_CATALOG_COUNT;
  const rng = mulberry32(455000 + safe * 31);
  return {
    id: `rock_${safe}`,
    type: ROCK_TYPES[safe % ROCK_TYPES.length],
    scaleX: 0.55 + rng() * 1.9,
    scaleY: 0.4 + rng() * 1.6,
    scaleZ: 0.55 + rng() * 1.9,
    burialDepth: 0.08 + rng() * 0.42,
    jaggedness: 0.1 + rng() * 0.45,
    tintHex: ROCK_TINTS[safe % ROCK_TINTS.length],
  };
}

// ── 3. Interconnected Curved Trail & Road Network ────────────────────────────

export type TrailKind =
  | 'main_road'
  | 'caravan_route'
  | 'oasis_path'
  | 'mountain_trail'
  | 'canyon_trail'
  | 'stone_road'
  | 'village_trail'
  | 'abandoned_path';

export interface LivingTrailDef {
  id: string;
  name: string;
  kind: TrailKind;
  width: number;
  colorHex: string;
  /** Ordered control points forming natural curved desert routes */
  points: Array<[number, number]>;
}

/**
 * 10 interconnected curved trails linking Great Oasis, Camel Stable, nearby monuments,
 * tribal camps, freshwater lakes, mountain valleys, and wilderness routes.
 */
export const LIVING_TRAILS: LivingTrailDef[] = [
  {
    id: 'trail_main_north',
    name: 'Great Oasis – Three Waterfalls Road',
    kind: 'main_road',
    width: 4.4,
    colorHex: '#b9935e',
    points: [
      [0, -34], [-4, -62], [8, -96], [-6, -138], [10, -182], [-8, -228], [2, -268],
    ],
  },
  {
    id: 'trail_oasis_ring',
    name: 'Oasis Promenade Path',
    kind: 'oasis_path',
    width: 3.4,
    colorHex: '#b89462',
    points: [
      [-48, -12], [-44, -36], [-20, -48], [18, -48], [46, -34], [58, -14], [62, 10], [50, 34], [22, 48], [-18, 48], [-44, 34], [-48, 12], [-48, -12],
    ],
  },
  {
    id: 'trail_stable_east',
    name: 'Caravan Stable – Highland Temple Route',
    kind: 'caravan_route',
    width: 4.0,
    colorHex: '#ad8654',
    points: [
      [68, 2], [88, -8], [122, -24], [164, -18], [218, -32], [276, -22], [332, -36],
    ],
  },
  {
    id: 'trail_emerald_nw',
    name: 'Emerald Valley Trail',
    kind: 'mountain_trail',
    width: 3.4,
    colorHex: '#a58962',
    points: [
      [-42, -34], [-72, -56], [-108, -78], [-146, -118], [-184, -158], [-216, -188],
    ],
  },
  {
    id: 'trail_stone_crown_ne',
    name: 'Stone Crown Caravan Road',
    kind: 'caravan_route',
    width: 3.8,
    colorHex: '#a88356',
    points: [
      [42, -34], [78, -56], [116, -78], [168, -104], [218, -142], [254, -190],
    ],
  },
  {
    id: 'trail_blue_lake_sw',
    name: 'Blue Mirror Lake Path',
    kind: 'village_trail',
    width: 3.2,
    colorHex: '#aa8b5e',
    points: [
      [-38, 36], [-68, 54], [-110, 72], [-156, 108], [-198, 134], [-234, 152],
    ],
  },
  {
    id: 'trail_whispering_se',
    name: 'Whispering River Trade Track',
    kind: 'caravan_route',
    width: 3.8,
    colorHex: '#b28c59',
    points: [
      [40, 34], [72, 52], [104, 78], [142, 102], [174, 132], [192, 148],
    ],
  },
  {
    id: 'trail_wildflower_s',
    name: 'Wildflower Basin Trail',
    kind: 'oasis_path',
    width: 3.0,
    colorHex: '#a88e5e',
    points: [
      [2, 34], [-18, 72], [-44, 118], [-76, 168], [-104, 216], [-122, 248],
    ],
  },
  {
    id: 'trail_caravan_rest_s',
    name: 'South Caravan Rest Road',
    kind: 'stone_road',
    width: 4.0,
    colorHex: '#b59260',
    points: [
      [18, 32], [44, 76], [76, 128], [106, 182], [134, 232], [154, 266],
    ],
  },
  {
    id: 'trail_ancient_mtn_w',
    name: 'Ancient Mountain Settlement Road',
    kind: 'abandoned_path',
    width: 3.2,
    colorHex: '#9f825b',
    points: [
      [-34, 4], [-78, -6], [-134, -22], [-196, -12], [-258, -32], [-322, -32],
    ],
  },
];

/** Catmull-Rom interpolation across a trail polyline for smooth organic curves */
export function sampleTrail(
  trail: LivingTrailDef,
  t: number,
): { x: number; z: number; yaw: number } {
  const pts = trail.points;
  const n = pts.length - 1;
  if (n <= 0) return { x: pts[0][0], z: pts[0][1], yaw: 0 };
  const clamped = Math.max(0, Math.min(0.9999, t));
  const f = clamped * n;
  const i = Math.floor(f);
  const u = f - i;

  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[Math.min(n, i + 1)];
  const p3 = pts[Math.min(n, i + 2)];

  const u2 = u * u;
  const u3 = u2 * u;

  const interp = (a: number, b: number, c: number, d: number) =>
    0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);

  const x = interp(p0[0], p1[0], p2[0], p3[0]);
  const z = interp(p0[1], p1[1], p2[1], p3[1]);

  const dx = 0.5 * ((-p0[0] + p2[0]) + 2 * (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * u + 3 * (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * u2);
  const dz = 0.5 * ((-p0[1] + p2[1]) + 2 * (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u + 3 * (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u2);
  const yaw = Math.atan2(dx, dz);
  return { x, z, yaw };
}

/** Precomputed dense Catmull-Rom segments matching Global Path Clearance strictly */
let _cachedDenseTrails: Array<{ halfW: number; ax: number; az: number; bx: number; bz: number }> | null = null;
function getDenseTrailSegs() {
  if (_cachedDenseTrails) return _cachedDenseTrails;
  const out: Array<{ halfW: number; ax: number; az: number; bx: number; bz: number }> = [];
  for (const trail of LIVING_TRAILS) {
    const hw = trail.width * 0.5;
    let prev = sampleTrail(trail, 0);
    for (let i = 1; i <= 48; i++) {
      const curr = sampleTrail(trail, i / 48);
      out.push({ halfW: hw, ax: prev.x, az: prev.z, bx: curr.x, bz: curr.z });
      prev = curr;
    }
  }
  out.push(
    { halfW: 3.0, ax: 0, az: -23, bx: 0, bz: 42 },
    { halfW: 2.2, ax: 24, az: 2, bx: 32, bz: 2 },
    { halfW: 2.0, ax: -26, az: 4, bx: 24, bz: 4 },
  );
  _cachedDenseTrails = out;
  return out;
}

/** Check distance to nearest point on ANY curved living trail or oasis main road */
export function isOnLivingTrail(x: number, z: number, extraMargin = 3.2): boolean {
  const segs = getDenseTrailSegs();
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const req = s.halfW + extraMargin;
    const vx = s.bx - s.ax;
    const vz = s.bz - s.az;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 1e-4) continue;
    const proj = Math.max(0, Math.min(1, ((x - s.ax) * vx + (z - s.az) * vz) / lenSq));
    const cx = s.ax + vx * proj;
    const cz = s.az + vz * proj;
    if (Math.hypot(x - cx, z - cz) < req) return true;
  }
  return false;
}

/** Classify local desert biome & density factor naturally from world geography */
export function getBiomeProfileAt(x: number, z: number): BiomeDensityProfile {
  const distOasis = Math.hypot(x - OASIS_POOL_CENTER.x, z - OASIS_POOL_CENTER.z);
  if (distOasis < 36) return DESERT_BIOME_PROFILES.oasis_basin;

  for (const loc of MOUNTAIN_VALLEY_LOCATIONS) {
    const d = Math.hypot(x - loc.x, z - loc.z);
    if (d < loc.radius + 12) {
      if (loc.lushness === 'very_lush') return DESERT_BIOME_PROFILES.semi_arid_grassland;
      if (loc.lushness === 'rocky') return DESERT_BIOME_PROFILES.mountain_foothills;
      return DESERT_BIOME_PROFILES.sandy_valley;
    }
    if (d < loc.radius + 48) return DESERT_BIOME_PROFILES.mountain_foothills;
  }

  // Natural curving dry riverbed (wadi) bands
  const wadiDist = Math.abs(Math.sin(x * 0.011 + Math.cos(z * 0.008) * 1.4));
  if (wadiDist < 0.075) return DESERT_BIOME_PROFILES.dry_riverbed;

  const h = getTerrainHeight(x, z);
  if (h > 4.2) return DESERT_BIOME_PROFILES.rocky_plateau;
  if (h > 2.4) return DESERT_BIOME_PROFILES.rocky_desert;

  const patch = Math.sin(x * 0.017) * Math.cos(z * 0.014);
  if (patch > 0.35) return DESERT_BIOME_PROFILES.desert_scrubland;
  if (patch < -0.35) return DESERT_BIOME_PROFILES.golden_dunes;
  return DESERT_BIOME_PROFILES.sandy_plains;
}

/** True when (x,z) is safe for natural wild flora/rock placement */
export function isSafeNaturalScatterSpot(x: number, z: number, minPad = 0.8): boolean {
  // Keep central oasis pool, town plaza, shops, and Camel Stable clear
  if (Math.hypot(x - OASIS_POOL_CENTER.x, z - OASIS_POOL_CENTER.z) < OASIS_POOL_CENTER.radius + 4.5) return false;
  if (Math.hypot(x, z) < 34) return false;
  if (x > 29 && x < 55 && z > -14 && z < 18) return false;
  if (isInMountainLake(x, z, 3.2 + minPad)) return false;
  if (isOnLivingTrail(x, z, 3.0 + minPad)) return false;
  return true;
}

// ── 4. Living Trail Travellers, Camel Caravans, Merchants & Patrols ─────────

export type TravellerRole =
  | 'walking_traveller'
  | 'camel_caravan'
  | 'merchant'
  | 'researcher'
  | 'guard_patrol';

export interface TravellerDef {
  id: string;
  name: string;
  role: TravellerRole;
  trailId: string;
  startT: number;
  speed: number;
  direction: 1 | -1;
  robeHex: string;
  accentHex: string;
  camelCount: number;
}

export const TRAVELLER_DEFS: TravellerDef[] = [
  { id: 'trv_caravan_east', name: 'Saffron Spice Caravan', role: 'camel_caravan', trailId: 'trail_stable_east', startT: 0.14, speed: 0.018, direction: 1, robeHex: '#8a4a2a', accentHex: '#eab308', camelCount: 2 },
  { id: 'trv_caravan_north', name: 'North Waterfall Caravan', role: 'camel_caravan', trailId: 'trail_main_north', startT: 0.36, speed: 0.016, direction: 1, robeHex: '#3f5f68', accentHex: '#e2bc71', camelCount: 2 },
  { id: 'trv_caravan_south', name: 'River Rest Supply Train', role: 'camel_caravan', trailId: 'trail_caravan_rest_s', startT: 0.25, speed: 0.017, direction: 1, robeHex: '#6c493b', accentHex: '#d9a468', camelCount: 2 },
  { id: 'trv_caravan_se', name: 'Whispering River Merchants', role: 'camel_caravan', trailId: 'trail_whispering_se', startT: 0.62, speed: 0.015, direction: -1, robeHex: '#7d3b32', accentHex: '#f5d08a', camelCount: 2 },
  { id: 'trv_merch_ring', name: 'Oasis Silk Merchant', role: 'merchant', trailId: 'trail_oasis_ring', startT: 0.08, speed: 0.022, direction: 1, robeHex: '#9e3e2f', accentHex: '#f4d37f', camelCount: 0 },
  { id: 'trv_guard_ring', name: 'Oasis Patrol Guard', role: 'guard_patrol', trailId: 'trail_oasis_ring', startT: 0.56, speed: 0.020, direction: -1, robeHex: '#364552', accentHex: '#e0b354', camelCount: 0 },
  { id: 'trv_arch_emerald', name: 'Expedition Surveyor', role: 'researcher', trailId: 'trail_emerald_nw', startT: 0.22, speed: 0.019, direction: 1, robeHex: '#6b6144', accentHex: '#5eead4', camelCount: 0 },
  { id: 'trv_arch_west', name: 'Highland Ruin Scholar', role: 'researcher', trailId: 'trail_ancient_mtn_w', startT: 0.38, speed: 0.016, direction: 1, robeHex: '#5e563f', accentHex: '#fbbf24', camelCount: 0 },
  { id: 'trv_walk_lake', name: 'Lake Water Traveller', role: 'walking_traveller', trailId: 'trail_blue_lake_sw', startT: 0.45, speed: 0.021, direction: 1, robeHex: '#4f6d52', accentHex: '#d8cfa6', camelCount: 0 },
  { id: 'trv_walk_flower', name: 'Wildflower Herbalist', role: 'walking_traveller', trailId: 'trail_wildflower_s', startT: 0.18, speed: 0.020, direction: 1, robeHex: '#70584a', accentHex: '#fb7185', camelCount: 0 },
  { id: 'trv_walk_crown', name: 'Stone-Crown Courier', role: 'walking_traveller', trailId: 'trail_stone_crown_ne', startT: 0.30, speed: 0.023, direction: 1, robeHex: '#5c4b3f', accentHex: '#f59e0b', camelCount: 0 },
  { id: 'trv_guard_north', name: 'Main Road Watchman', role: 'guard_patrol', trailId: 'trail_main_north', startT: 0.08, speed: 0.019, direction: 1, robeHex: '#2f3e4b', accentHex: '#d4a64c', camelCount: 0 },
];
