import {
  ARTIFACT_TEMPLATES,
  CONDITION_MAP,
  CONDITIONS,
  RARITIES,
  RARITY_MAP,
} from './catalog';
import type {
  ArtifactCategory,
  ArtifactItem,
  ConditionId,
  PoiDef,
  RarityId,
  RegionDef,
  SettlementDef,
} from './types';

export const WORLD_SIZE = 64000; // 64 km x 64 km
export const WORLD_HALF = WORLD_SIZE / 2; // 32,000 m
export const CHUNK_SIZE = 500; // 500 m x 500 m
export const CHUNK_GRID = 128; // 128 x 128 = 16,384 chunks
export const TOTAL_CHUNKS = CHUNK_GRID * CHUNK_GRID;

export function hash2D(x: number, y: number, seed = 1337): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, z: number, seed = 42): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = fade(xf);
  const v = fade(zf);
  const n00 = hash2D(xi, zi, seed);
  const n10 = hash2D(xi + 1, zi, seed);
  const n01 = hash2D(xi, zi + 1, seed);
  const n11 = hash2D(xi + 1, zi + 1, seed);
  const x1 = n00 + (n10 - n00) * u;
  const x2 = n01 + (n11 - n01) * u;
  return x1 + (x2 - x1) * v;
}

export function fbm2D(x: number, z: number, octaves = 3, seed = 42): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, z * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

/** 16 Major Named World Regions across the 64x64 km continent */
export const REGIONS: RegionDef[] = [
  { id: 'great_oasis', name: 'Great Oasis', areaKm2: 200, centerX: 0, centerZ: 0, radius: 5200, groundColor: '#d2ae74', accentColor: '#3f7d4c', fogColor: '#e6c99b', skyTint: '#79b2db', elevationScale: 4.5, roughness: 0.88, rockDensity: 0.25, palmDensity: 0.9, bushDensity: 0.7, ruinDensity: 0.45, dangerLevel: 0, lootBonus: 1.0, description: 'Lush palm basins, central oasis market city, and safe beginner build flats.' },
  { id: 'golden_sands', name: 'Golden Sands', areaKm2: 400, centerX: 6500, centerZ: -2500, radius: 7500, groundColor: '#dcb36e', accentColor: '#c48f45', fogColor: '#ebd09a', skyTint: '#7db4dc', elevationScale: 10.0, roughness: 0.92, rockDensity: 0.18, palmDensity: 0.08, bushDensity: 0.15, ruinDensity: 0.35, dangerLevel: 0, lootBonus: 1.15, description: 'Rolling golden dunes concealing half-buried amphorae and caravan roads.' },
  { id: 'ancient_kingdom', name: 'Ancient Kingdom', areaKm2: 300, centerX: -6200, centerZ: -3800, radius: 6600, groundColor: '#cba068', accentColor: '#a67b4b', fogColor: '#dfbe90', skyTint: '#84b0d1', elevationScale: 8.5, roughness: 0.86, rockDensity: 0.4, palmDensity: 0.14, bushDensity: 0.2, ruinDensity: 0.95, dangerLevel: 1, lootBonus: 1.35, description: 'Broken colonnades, sunken obelisks, and royal tombs of the First Dynasty.' },
  { id: 'rocky_highlands', name: 'Rocky Highlands', areaKm2: 300, centerX: 12500, centerZ: -12000, radius: 7200, groundColor: '#a68b6d', accentColor: '#756452', fogColor: '#cfb99c', skyTint: '#7ea5c7', elevationScale: 24.0, roughness: 0.95, rockDensity: 0.92, palmDensity: 0.05, bushDensity: 0.3, ruinDensity: 0.35, dangerLevel: 1, lootBonus: 1.25, description: 'Wind-carved plateaus packed with mineral veins, caves, and mountain shrines.' },
  { id: 'forgotten_valley', name: 'Forgotten Valley', areaKm2: 250, centerX: -12000, centerZ: 4000, radius: 6500, groundColor: '#bfa175', accentColor: '#8c7250', fogColor: '#d9c3a0', skyTint: '#8ab1cf', elevationScale: 13.0, roughness: 0.9, rockDensity: 0.55, palmDensity: 0.18, bushDensity: 0.35, ruinDensity: 0.72, dangerLevel: 1, lootBonus: 1.4, description: 'Deep shaded gorges concealing forgotten settlements and sealed relics.' },
  { id: 'forbidden_desert', name: 'Forbidden Desert', areaKm2: 400, centerX: 17000, centerZ: 9500, radius: 8000, groundColor: '#c98e5b', accentColor: '#8f5234', fogColor: '#deb28a', skyTint: '#b89476', elevationScale: 15.0, roughness: 0.94, rockDensity: 0.38, palmDensity: 0.02, bushDensity: 0.08, ruinDensity: 0.5, dangerLevel: 3, lootBonus: 2.1, description: 'Scorching pirate territory rife with night raiders and high-tier buried relics.' },
  { id: 'dune_expanse', name: 'Dune Expanse', areaKm2: 350, centerX: 2500, centerZ: 11000, radius: 7200, groundColor: '#e3be7d', accentColor: '#c99b53', fogColor: '#edd7ac', skyTint: '#82b9e0', elevationScale: 14.0, roughness: 0.91, rockDensity: 0.12, palmDensity: 0.04, bushDensity: 0.1, ruinDensity: 0.25, dangerLevel: 1, lootBonus: 1.25, description: 'Endless wind-swept ridges dotted with ancient wells and nomad trails.' },
  { id: 'lost_kingdom', name: 'Lost Kingdom', areaKm2: 200, centerX: -16500, centerZ: -14500, radius: 6200, groundColor: '#b59469', accentColor: '#d4b468', fogColor: '#d1ba97', skyTint: '#8d9cb8', elevationScale: 11.5, roughness: 0.85, rockDensity: 0.45, palmDensity: 0.06, bushDensity: 0.15, ruinDensity: 1.0, dangerLevel: 2, lootBonus: 1.85, description: 'Ruined citadel spires and underground royal libraries beneath the sand.' },
  { id: 'crimson_canyon', name: 'Crimson Canyon', areaKm2: 250, centerX: 20500, centerZ: -2000, radius: 6600, groundColor: '#b06448', accentColor: '#7a3c2a', fogColor: '#d69c84', skyTint: '#b38d7d', elevationScale: 26.0, roughness: 0.95, rockDensity: 0.85, palmDensity: 0.03, bushDensity: 0.18, ruinDensity: 0.4, dangerLevel: 2, lootBonus: 1.65, description: 'Iron-red mesas carved by ancient floods with hidden treasure chambers.' },
  { id: 'emerald_oasis', name: 'Emerald Oasis', areaKm2: 150, centerX: -4800, centerZ: 15500, radius: 5200, groundColor: '#8aa36c', accentColor: '#2ea89c', fogColor: '#c2d4ba', skyTint: '#6cb3d9', elevationScale: 5.0, roughness: 0.82, rockDensity: 0.22, palmDensity: 0.95, bushDensity: 0.85, ruinDensity: 0.3, dangerLevel: 0, lootBonus: 1.15, description: 'Verdant springs ideal for farming estates, orchards, and livestock trade.' },
  { id: 'sunken_desert', name: 'Sunken Desert', areaKm2: 250, centerX: -19000, centerZ: 18500, radius: 6600, groundColor: '#b3a384', accentColor: '#6d7873', fogColor: '#cfc5b0', skyTint: '#8da7bd', elevationScale: 16.0, roughness: 0.92, rockDensity: 0.5, palmDensity: 0.06, bushDensity: 0.16, ruinDensity: 0.65, dangerLevel: 2, lootBonus: 1.75, description: 'Low-lying salt basins where entire temples collapsed beneath ancient waters.' },
  { id: 'obsidian_mountains', name: 'Obsidian Mountains', areaKm2: 250, centerX: 4000, centerZ: -21500, radius: 7000, groundColor: '#5c5559', accentColor: '#363036', fogColor: '#918b91', skyTint: '#6f7e99', elevationScale: 34.0, roughness: 0.78, rockDensity: 0.98, palmDensity: 0.0, bushDensity: 0.08, ruinDensity: 0.3, dangerLevel: 3, lootBonus: 2.0, description: 'Volcanic black basalt peaks guarding forged metal shrines and rare relics.' },
  { id: 'ancient_riverlands', name: 'Ancient Riverlands', areaKm2: 200, centerX: 11500, centerZ: 20500, radius: 6200, groundColor: '#b8a074', accentColor: '#4c8778', fogColor: '#d4c8ab', skyTint: '#7ab3d6', elevationScale: 6.5, roughness: 0.84, rockDensity: 0.28, palmDensity: 0.62, bushDensity: 0.55, ruinDensity: 0.55, dangerLevel: 0, lootBonus: 1.3, description: 'Silted riverbeds with bridges, fertile banks, and Bronze Age pottery.' },
  { id: 'bone_wastes', name: 'Bone Wastes', areaKm2: 250, centerX: -22500, centerZ: -2500, radius: 6800, groundColor: '#c9c0ad', accentColor: '#8c8372', fogColor: '#ded8ca', skyTint: '#9ea8b0', elevationScale: 10.5, roughness: 0.94, rockDensity: 0.48, palmDensity: 0.01, bushDensity: 0.06, ruinDensity: 0.42, dangerLevel: 3, lootBonus: 1.9, description: 'Bleached fossil beds where desert leviathan bones protrude through pale dust.' },
  { id: 'crystal_valley', name: 'Crystal Valley', areaKm2: 200, centerX: 22500, centerZ: -19500, radius: 6200, groundColor: '#9fb0b8', accentColor: '#56c2d6', fogColor: '#c9dce3', skyTint: '#78b8e0', elevationScale: 19.0, roughness: 0.68, rockDensity: 0.7, palmDensity: 0.04, bushDensity: 0.14, ruinDensity: 0.48, dangerLevel: 2, lootBonus: 2.2, description: 'Glittering mineral ravines holding Divine prisms and Aether conduits.' },
  { id: 'imperial_frontier', name: 'Imperial Frontier', areaKm2: 200, centerX: -2000, centerZ: -12500, radius: 6000, groundColor: '#c7a473', accentColor: '#9c7849', fogColor: '#dec69f', skyTint: '#7fb0d4', elevationScale: 9.0, roughness: 0.87, rockDensity: 0.35, palmDensity: 0.22, bushDensity: 0.32, ruinDensity: 0.62, dangerLevel: 1, lootBonus: 1.35, description: 'Fortified border roads, caravan posts, and imperial trading cities.' },
];

export const REGION_MAP: Record<string, RegionDef> = Object.fromEntries(REGIONS.map((r) => [r.id, r]));

export function getRegionAt(x: number, z: number): RegionDef {
  let best = REGIONS[0];
  let bestScore = Infinity;
  for (let i = 0; i < REGIONS.length; i++) {
    const r = REGIONS[i];
    const dx = x - r.centerX;
    const dz = z - r.centerZ;
    const dist = Math.hypot(dx, dz) / r.radius;
    if (dist < bestScore) {
      bestScore = dist;
      best = r;
    }
  }
  return best;
}

/** Deterministic world height shared identically between client mesh, physics, and server validation! */
export const OASIS_POOL_CENTER = { x: 0, z: -12, radius: 13.5 };
export const SAFE_SPAWN_RADIUS = 56;
export const WATER_LEVEL = -0.35;

export function getTerrainHeight(x: number, z: number): number {
  const distOrigin = Math.hypot(x, z);

  // Near origin: flat Great Oasis basin with gentle depressed pool
  const distPool = Math.hypot(x - OASIS_POOL_CENTER.x, z - OASIS_POOL_CENTER.z);
  const basinFlatten = Math.min(1, Math.max(0, (distOrigin - 52) / 90));

  // Large-scale regional undulations
  const nLow = fbm2D(x * 0.00055, z * 0.00055, 3, 101);
  const nMed = fbm2D(x * 0.0042, z * 0.0042, 3, 211);
  const duneWave = Math.sin(x * 0.014 + z * 0.007 + nMed * 3.8) * 0.5 + 0.5;
  const ridge = Math.pow(duneWave, 1.4);

  const region = getRegionAt(x, z);
  let h = (nLow - 0.35) * region.elevationScale + ridge * (region.elevationScale * 0.38) + (nMed - 0.5) * 2.2;

  // Apply gentle flattening inside Great Oasis town & starter homestead belt
  h = h * basinFlatten;

  // Carve the central shimmering oasis pool with a gentle walkable sandy slope for wading
  if (distPool < OASIS_POOL_CENTER.radius + 5.5) {
    const t = Math.max(0, 1 - distPool / (OASIS_POOL_CENTER.radius + 4.5));
    const smooth = t * t * (3 - 2 * t);
    h = h * (1 - smooth) + (WATER_LEVEL - 0.88) * smooth;
  }

  return Math.max(-3.0, Math.min(60.0, h));
}

export function isPointInWater(x: number, z: number): boolean {
  const d = Math.hypot(x - OASIS_POOL_CENTER.x, z - OASIS_POOL_CENTER.z);
  return d < OASIS_POOL_CENTER.radius - 0.6;
}

const ALL_CATEGORIES: ArtifactCategory[] = [
  'pottery', 'coin', 'statue', 'amulet', 'fossil', 'weapon', 'jewellery', 'relic',
];

function makePriceMultipliers(specialty: ArtifactCategory, rng: () => number): Record<ArtifactCategory, number> {
  const out = {} as Record<ArtifactCategory, number>;
  for (const cat of ALL_CATEGORIES) {
    out[cat] = cat === specialty ? Number((1.28 + rng() * 0.25).toFixed(2)) : Number((0.88 + rng() * 0.24).toFixed(2));
  }
  return out;
}

const CITY_PREFIXES = ['Al-Qasr', 'Solara', 'Kemet', 'Zahara', 'Miraj', 'Nefret', 'Qadis', 'Saffir', 'Amun', 'Vaelor', 'Dar-es', 'Tarak', 'Ophir', 'Bahr', 'Hesper', 'Khor', 'Rimal', 'Zafir', 'Lapis', 'Thera'];
const CITY_SUFFIXES = ['Citadel', 'Haven', 'Crown', 'Oasis', 'Spire', 'Market', 'Crossing', 'Basin', 'Gate', 'Terrace'];

function generateSettlements(): SettlementDef[] {
  const list: SettlementDef[] = [];
  const rng = mulberry32(88421);

  // Guaranteed Hero Starting City: Great Oasis City at origin (0, 0)
  list.push({
    id: 'city_great_oasis',
    name: 'Great Oasis City',
    kind: 'imperial_city',
    regionId: 'great_oasis',
    x: 0,
    z: 0,
    radius: 52,
    buildingCount: 48,
    safeZone: true,
    specialty: 'pottery',
    priceMultipliers: {
      pottery: 1.32, coin: 1.05, statue: 1.12, amulet: 1.08,
      fossil: 0.96, weapon: 1.02, jewellery: 1.18, relic: 1.25,
    },
  });

  // 19 more Major Imperial Cities (total 20)
  for (let i = 1; i < 20; i++) {
    const r = REGIONS[i % REGIONS.length];
    const angle = rng() * Math.PI * 2;
    const dist = 600 + rng() * (r.radius * 0.65);
    const x = Math.round(r.centerX + Math.cos(angle) * dist);
    const z = Math.round(r.centerZ + Math.sin(angle) * dist);
    const spec = ALL_CATEGORIES[i % ALL_CATEGORIES.length];
    list.push({
      id: `city_${i}`,
      name: `${CITY_PREFIXES[i]} ${CITY_SUFFIXES[i % CITY_SUFFIXES.length]}`,
      kind: 'imperial_city',
      regionId: r.id,
      x, z,
      radius: 110,
      buildingCount: 40 + Math.floor(rng() * 40),
      safeZone: true,
      specialty: spec,
      priceMultipliers: makePriceMultipliers(spec, rng),
    });
  }

  // 35 Medium Trading Towns
  for (let i = 0; i < 35; i++) {
    const r = REGIONS[i % REGIONS.length];
    const angle = rng() * Math.PI * 2;
    const dist = 1200 + rng() * (r.radius * 0.8);
    const x = Math.round(Math.max(-29000, Math.min(29000, r.centerX + Math.cos(angle) * dist)));
    const z = Math.round(Math.max(-29000, Math.min(29000, r.centerZ + Math.sin(angle) * dist)));
    const spec = ALL_CATEGORIES[(i + 2) % ALL_CATEGORIES.length];
    list.push({
      id: `town_${i}`,
      name: `${CITY_PREFIXES[(i + 5) % CITY_PREFIXES.length]} Trade Post`,
      kind: 'trading_town',
      regionId: r.id,
      x, z,
      radius: 70,
      buildingCount: 18 + Math.floor(rng() * 18),
      safeZone: true,
      specialty: spec,
      priceMultipliers: makePriceMultipliers(spec, rng),
    });
  }

  // 60 Small Oasis Villages
  for (let i = 0; i < 60; i++) {
    const x = Math.round((rng() - 0.5) * 58000);
    const z = Math.round((rng() - 0.5) * 58000);
    const r = getRegionAt(x, z);
    const spec = ALL_CATEGORIES[(i + 4) % ALL_CATEGORIES.length];
    list.push({
      id: `village_${i}`,
      name: `Oasis Village ${i + 1}`,
      kind: 'oasis_village',
      regionId: r.id,
      x, z,
      radius: 46,
      buildingCount: 8 + Math.floor(rng() * 8),
      safeZone: true,
      specialty: spec,
      priceMultipliers: makePriceMultipliers(spec, rng),
    });
  }

  // 100 Abandoned Settlements, 150 Arch Camps, 200 Caravan Camps
  const extras: Array<{ kind: SettlementDef['kind']; count: number; prefix: string }> = [
    { kind: 'abandoned', count: 100, prefix: 'Ruined Hamlet' },
    { kind: 'arch_camp', count: 150, prefix: 'Dig Camp' },
    { kind: 'caravan_camp', count: 200, prefix: 'Caravan Camp' },
  ];
  for (const ex of extras) {
    for (let i = 0; i < ex.count; i++) {
      const x = Math.round((rng() - 0.5) * 60000);
      const z = Math.round((rng() - 0.5) * 60000);
      const r = getRegionAt(x, z);
      list.push({
        id: `${ex.kind}_${i}`,
        name: `${ex.prefix} ${i + 1}`,
        kind: ex.kind,
        regionId: r.id,
        x, z,
        radius: 28,
        buildingCount: 4 + Math.floor(rng() * 6),
        safeZone: ex.kind === 'caravan_camp',
        specialty: ALL_CATEGORIES[i % ALL_CATEGORIES.length],
        priceMultipliers: makePriceMultipliers('pottery', rng),
      });
    }
  }
  return list;
}

function generatePois(): PoiDef[] {
  const list: PoiDef[] = [];
  const rng = mulberry32(42109);

  // Guaranteed nearby starter POIs visible right from Great Oasis City!
  const starterPois: PoiDef[] = [
    { id: 'site_starter_1', name: 'East Dune Pottery Pit', kind: 'excavation_site', regionId: 'great_oasis', x: 64, z: -28, depthM: 1.2, dangerLevel: 0 },
    { id: 'site_starter_2', name: 'Sunken Arch Trench', kind: 'excavation_site', regionId: 'great_oasis', x: -72, z: -36, depthM: 1.5, dangerLevel: 0 },
    { id: 'site_starter_3', name: 'Old Well Reliquary', kind: 'well', regionId: 'great_oasis', x: 38, z: 68, depthM: 2.0, dangerLevel: 0 },
    { id: 'site_starter_4', name: 'Palm Ridge Mound', kind: 'excavation_site', regionId: 'great_oasis', x: -46, z: 76, depthM: 1.4, dangerLevel: 0 },
    { id: 'site_starter_5', name: 'Caravan Burial Site', kind: 'excavation_site', regionId: 'great_oasis', x: 96, z: 42, depthM: 1.8, dangerLevel: 0 },
    { id: 'site_starter_6', name: 'Sun Temple Excavation', kind: 'temple', regionId: 'great_oasis', x: -115, z: -98, depthM: 2.8, dangerLevel: 1 },
    { id: 'site_starter_7', name: 'Hidden Oasis Tomb', kind: 'tomb', regionId: 'great_oasis', x: 142, z: -112, depthM: 4.5, dangerLevel: 1, underground: true, hidden: true },
    { id: 'site_starter_8', name: 'Dune Raiders Outpost', kind: 'pirate_camp', regionId: 'golden_sands', x: 185, z: 120, depthM: 1.0, dangerLevel: 2 },
    { id: 'site_starter_9', name: 'Obelisk Plaza Dig', kind: 'monument', regionId: 'great_oasis', x: 14, z: -138, depthM: 2.1, dangerLevel: 0 },
    { id: 'site_starter_10', name: 'Whispering Cave Vault', kind: 'cave', regionId: 'great_oasis', x: -158, z: 95, depthM: 3.6, dangerLevel: 1, underground: true, hidden: true },
  ];
  list.push(...starterPois);

  const spec: Array<{ kind: PoiDef['kind']; count: number; label: string; underground?: boolean; hidden?: boolean }> = [
    { kind: 'temple', count: 150, label: 'Ancient Temple' },
    { kind: 'fort', count: 100, label: 'Abandoned Fort' },
    { kind: 'tomb', count: 200, label: 'Underground Tomb', underground: true, hidden: true },
    { kind: 'cave', count: 300, label: 'Hidden Cave', underground: true, hidden: true },
    { kind: 'ruined_village', count: 100, label: 'Ruined Village' },
    { kind: 'bridge', count: 80, label: 'Ancient Bridge' },
    { kind: 'well', count: 200, label: 'Forgotten Well' },
    { kind: 'excavation_site', count: 150, label: 'Major Excavation Site' },
    { kind: 'treasure_chamber', count: 100, label: 'Treasure Chamber', underground: true, hidden: true },
    { kind: 'monument', count: 200, label: 'Desert Monument' },
    { kind: 'shrine', count: 80, label: 'Mountain Shrine' },
    { kind: 'pirate_camp', count: 90, label: 'Pirate Territory' },
  ];

  for (const s of spec) {
    for (let i = 0; i < s.count; i++) {
      const x = Math.round((rng() - 0.5) * 60000);
      const z = Math.round((rng() - 0.5) * 60000);
      const r = getRegionAt(x, z);
      list.push({
        id: `${s.kind}_${i}`,
        name: `${s.label} ${i + 1}`,
        kind: s.kind,
        regionId: r.id,
        x, z,
        depthM: Number((1.2 + rng() * 6.5).toFixed(1)),
        dangerLevel: s.kind === 'pirate_camp' ? (Math.min(3, r.dangerLevel + 1) as 0 | 1 | 2 | 3) : r.dangerLevel,
        underground: s.underground,
        hidden: s.hidden,
      });
    }
  }
  return list;
}

export const SETTLEMENTS: SettlementDef[] = generateSettlements();
export const WORLD_POIS: PoiDef[] = generatePois();

export const WORLD_STATS = {
  worldWidthM: WORLD_SIZE,
  worldAreaKm2: 4096,
  chunkSizeM: CHUNK_SIZE,
  chunkGrid: CHUNK_GRID,
  totalChunks: TOTAL_CHUNKS,
  regions: REGIONS.length,
  cities: SETTLEMENTS.filter((s) => s.kind === 'imperial_city').length,
  towns: SETTLEMENTS.filter((s) => s.kind === 'trading_town').length,
  villages: SETTLEMENTS.filter((s) => s.kind === 'oasis_village').length,
  pois: WORLD_POIS.length,
};

/** Generate deterministic procedural dig mounds inside a 500x500m chunk */
export interface ProceduralDigSpot {
  id: string;
  x: number;
  z: number;
  y: number;
  depthM: number;
  regionId: string;
}

export function getChunkDigSpots(cx: number, cz: number): ProceduralDigSpot[] {
  const seed = hash2D(cx + 500, cz + 500, 99123);
  const rng = mulberry32(Math.floor(seed * 1e9));
  const spots: ProceduralDigSpot[] = [];

  // Starter sites right inside Great Oasis Courtyard AND immediately outside the gates for instant visibility!
  if (cx === 0 && cz === 0) {
    const ringSpots: Array<[string, number, number]> = [
      ['dig_courtyard_e', 8.5, -1],
      ['dig_courtyard_w', -8.5, -1],
      ['dig_gate_e', 7.5, -24],
      ['dig_gate_w', -7.5, -24],
      ['dig_north_1', 0, -44],
      ['dig_north_2', 14, -48],
      ['dig_north_3', -14, -48],
      ['dig_oasis_n1', 18, -56],
      ['dig_oasis_e1', 58, -14],
      ['dig_oasis_e2', 74, 18],
      ['dig_oasis_w1', -58, 12],
      ['dig_oasis_w2', -84, -22],
      ['dig_oasis_s1', 28, 62],
      ['dig_oasis_s2', -28, 66],
      ['dig_oasis_ne', 88, -68],
      ['dig_oasis_nw', -92, -64],
      ['dig_oasis_se', 110, 74],
      ['dig_oasis_sw', -108, 72],
    ];
    for (const [id, x, z] of ringSpots) {
      spots.push({
        id,
        x,
        z,
        y: getTerrainHeight(x, z),
        depthM: Number((0.6 + rng() * 1.8).toFixed(1)),
        regionId: 'great_oasis',
      });
    }
  }

  const count = 4 + Math.floor(rng() * 5);
  for (let i = 0; i < count; i++) {
    const x = cx * CHUNK_SIZE + (rng() - 0.5) * (CHUNK_SIZE - 24);
    const z = cz * CHUNK_SIZE + (rng() - 0.5) * (CHUNK_SIZE - 24);
    if (Math.hypot(x, z) < 50) continue; // keep town plaza clear
    const region = getRegionAt(x, z);
    spots.push({
      id: `dig_${cx}_${cz}_${i}`,
      x,
      z,
      y: getTerrainHeight(x, z),
      depthM: Number((0.7 + rng() * 3.8).toFixed(1)),
      regionId: region.id,
    });
  }
  return spots;
}

export function isRestrictedBuildZone(x: number, z: number): { restricted: boolean; reason?: string } {
  for (const s of SETTLEMENTS) {
    if (s.kind === 'imperial_city' || s.kind === 'trading_town' || s.kind === 'oasis_village') {
      const dist = Math.hypot(x - s.x, z - s.z);
      if (dist < s.radius) {
        return { restricted: true, reason: `Protected area: ${s.name}` };
      }
    }
  }
  if (isPointInWater(x, z)) {
    return { restricted: true, reason: 'Cannot build inside oasis water' };
  }
  return { restricted: false };
}

/** Server-authoritative rarity roll across all 10 rarity tiers */
export function rollRarity(luckBonus = 1.0, toolBonus = 1.0, rng: () => number = Math.random): RarityId {
  const weights = RARITIES.map((r) => {
    const tierBoost = r.tier >= 4 ? luckBonus * toolBonus : 1;
    return r.dropWeight * tierBoost;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let pick = rng() * total;
  for (let i = 0; i < RARITIES.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return RARITIES[i].id;
  }
  return 'common';
}

export function rollCondition(usingBrush: boolean, rng: () => number = Math.random): ConditionId {
  const r = rng() + (usingBrush ? 0.16 : 0);
  if (r < 0.14) return 'damaged';
  if (r < 0.36) return 'worn';
  if (r < 0.68) return 'preserved';
  if (r < 0.90) return 'excellent';
  return 'pristine';
}

export function generateArtifact(
  siteId: string,
  regionId: string,
  usingBrush: boolean,
  scannerBonus: boolean,
  discoveredBy: string,
  rng: () => number = Math.random,
): ArtifactItem {
  const region = REGION_MAP[regionId] ?? REGIONS[0];
  const category = ALL_CATEGORIES[Math.floor(rng() * ALL_CATEGORIES.length)];
  const tpl = ARTIFACT_TEMPLATES[category];
  const name = tpl.names[Math.floor(rng() * tpl.names.length)];
  const era = tpl.eras[Math.floor(rng() * tpl.eras.length)];
  const rarity = rollRarity(region.lootBonus, scannerBonus ? 1.55 : 1.0, rng);
  const condition = rollCondition(usingBrush, rng);
  const rarityDef = RARITY_MAP[rarity];
  const condDef = CONDITION_MAP[condition];

  const scaleRoll = 0.45 + rng() * 0.95;
  const maxCm = Math.max(tpl.minCm, Math.min(tpl.maxCm, tpl.minCm + (tpl.maxCm - tpl.minCm) * scaleRoll));
  const widthCm = Number((maxCm * (0.45 + rng() * 0.5)).toFixed(1));
  const heightCm = Number(maxCm.toFixed(1));
  const depthCm = Number((maxCm * (0.35 + rng() * 0.45)).toFixed(1));
  const sizeRatio = Math.max(0.25, maxCm / 75);
  const weightKg = Number(Math.max(0.08, tpl.baseKg * sizeRatio * (0.8 + rng() * 0.4)).toFixed(2));
  const gridW = maxCm > 110 ? 3 : maxCm > 45 ? 2 : 1;
  const gridH = maxCm > 130 ? 3 : maxCm > 55 ? 2 : 1;

  const baseValue = Math.round(tpl.baseVal * (0.85 + rng() * 0.4) * (0.85 + region.lootBonus * 0.15));
  const marketValue = Math.max(15, Math.round(baseValue * rarityDef.valueMult * condDef.valueMult));

  return {
    id: `art_${siteId}_${Date.now().toString(36)}_${Math.floor(rng() * 9999)}`,
    name,
    category,
    rarity,
    condition,
    era,
    regionId: region.id,
    widthCm,
    heightCm,
    depthCm,
    weightKg,
    gridW,
    gridH,
    baseValue,
    marketValue,
    shapeVariant: Math.floor(rng() * 4),
    materialSeed: Math.floor(rng() * 100000),
    discoveredBy,
    discoveredAt: Date.now(),
  };
}
