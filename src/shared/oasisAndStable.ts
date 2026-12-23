import type { InventoryItem, WorldBoxCollider } from './types';
import { getTerrainHeight, OASIS_POOL_CENTER } from './worldData';
import { TOWN_SQUARE_WELL_POS } from './physicsSystem';

// ── 1. WATER COLLECTION SYSTEM ────────────────────────────────────────────────

export type WaterContainerTypeId =
  | 'waterskin'
  | 'clay_pot'
  | 'copper_bucket'
  | 'amphora_jar'
  | 'expedition_jug';

export interface WaterContainerDef {
  id: WaterContainerTypeId;
  name: string;
  capacityLiters: number;
  emptyWeightKg: number;
  price: number;
  thirstPerLiter: number;
  moisturePerLiter: number;
  colorHex: string;
  description: string;
}

export const WATER_CONTAINERS: WaterContainerDef[] = [
  {
    id: 'waterskin',
    name: 'Leather Waterskin',
    capacityLiters: 2.5,
    emptyWeightKg: 0.3,
    price: 18,
    thirstPerLiter: 16,
    moisturePerLiter: 14,
    colorHex: '#8a5a36',
    description: 'Light sewn goatskin flask worn at the hip for desert treks.',
  },
  {
    id: 'clay_pot',
    name: 'Terracotta Water Pot',
    capacityLiters: 6.0,
    emptyWeightKg: 1.2,
    price: 35,
    thirstPerLiter: 15,
    moisturePerLiter: 18,
    colorHex: '#b96942',
    description: 'Porous desert clay pot that keeps oasis water naturally cool.',
  },
  {
    id: 'copper_bucket',
    name: 'Riveted Copper Bucket',
    capacityLiters: 10.0,
    emptyWeightKg: 1.8,
    price: 58,
    thirstPerLiter: 14,
    moisturePerLiter: 20,
    colorHex: '#c47b47',
    description: 'Sturdy spouted bucket favoured by farmers and stable workers.',
  },
  {
    id: 'amphora_jar',
    name: 'Sealed Oasis Amphora',
    capacityLiters: 16.0,
    emptyWeightKg: 2.9,
    price: 92,
    thirstPerLiter: 16,
    moisturePerLiter: 22,
    colorHex: '#c8a172',
    description: 'Twin-handled storage vessel ideal for pack camels and base camps.',
  },
  {
    id: 'expedition_jug',
    name: 'Brass-Bound Expedition Jug',
    capacityLiters: 24.0,
    emptyWeightKg: 3.8,
    price: 145,
    thirstPerLiter: 18,
    moisturePerLiter: 24,
    colorHex: '#9d7d47',
    description: 'Reinforced caravan cask with evaporation-proof brass stopper.',
  },
];

export const WATER_CONTAINER_MAP: Record<WaterContainerTypeId, WaterContainerDef> = Object.fromEntries(
  WATER_CONTAINERS.map((c) => [c.id, c]),
) as Record<WaterContainerTypeId, WaterContainerDef>;

export interface WaterContainerState {
  id: string;
  typeId: WaterContainerTypeId;
  fillLiters: number;
}

export interface WaterCollectionPointDef {
  id: string;
  name: string;
  kind: 'well' | 'shore_station' | 'irrigation_basin' | 'stable_trough';
  x: number;
  z: number;
  interactRadius: number;
  waterQuality: 'spring' | 'pure' | 'filtered';
  description: string;
  /** Direction the NPC/player faces while scooping water */
  faceX: number;
  faceZ: number;
}

export const CAMEL_STABLE_POS = { x: 42.0, z: 2.0, rotY: -Math.PI * 0.5 };

export const WATER_COLLECTION_POINTS: WaterCollectionPointDef[] = [
  {
    id: 'wc_town_well',
    name: 'Town Square Stone Well',
    kind: 'well',
    x: TOWN_SQUARE_WELL_POS.x + 1.9,
    z: TOWN_SQUARE_WELL_POS.z,
    interactRadius: 3.2,
    waterQuality: 'pure',
    description: 'Deep hand-dug sandstone well feeding the western courtyard.',
    faceX: TOWN_SQUARE_WELL_POS.x,
    faceZ: TOWN_SQUARE_WELL_POS.z,
  },
  {
    id: 'wc_oasis_south',
    name: 'South Shoreline Dipping Steps',
    kind: 'shore_station',
    x: -4.2,
    z: OASIS_POOL_CENTER.z + OASIS_POOL_CENTER.radius + 1.95,
    interactRadius: 3.6,
    waterQuality: 'spring',
    description: 'Carved flat stones right beside the shallow crystal edge of the oasis.',
    faceX: OASIS_POOL_CENTER.x - 2.0,
    faceZ: OASIS_POOL_CENTER.z + 8.0,
  },
  {
    id: 'wc_oasis_west',
    name: 'West Spring Basin',
    kind: 'shore_station',
    x: OASIS_POOL_CENTER.x - OASIS_POOL_CENTER.radius - 1.9,
    z: OASIS_POOL_CENTER.z + 4.8,
    interactRadius: 3.5,
    waterQuality: 'spring',
    description: 'Shaded spring basin framed by mossy boulders and willow fronds.',
    faceX: OASIS_POOL_CENTER.x - 8.5,
    faceZ: OASIS_POOL_CENTER.z + 2.5,
  },
  {
    id: 'wc_oasis_east',
    name: 'East Reeds Watering Point',
    kind: 'shore_station',
    x: OASIS_POOL_CENTER.x + OASIS_POOL_CENTER.radius + 1.95,
    z: OASIS_POOL_CENTER.z + 4.4,
    interactRadius: 3.5,
    waterQuality: 'spring',
    description: 'Accessible flagstone landing beside the lush reed bank.',
    faceX: OASIS_POOL_CENTER.x + 8.8,
    faceZ: OASIS_POOL_CENTER.z + 2.2,
  },
  {
    id: 'wc_stable_cistern',
    name: 'Stable Cistern & Pump',
    kind: 'stable_trough',
    x: 40.4,
    z: 8.1,
    interactRadius: 3.2,
    waterQuality: 'filtered',
    description: 'Covered stone cistern that supplies the camel drinking troughs.',
    faceX: 40.4,
    faceZ: 6.5,
  },
];

// ── 2. CAMEL STABLE FACILITY ──────────────────────────────────────────────────

export interface StableWorkerDef {
  id: string;
  name: string;
  role: 'keeper' | 'feeder' | 'groom' | 'water_carrier';
  skinHex: string;
  robeHex: string;
  accentHex: string;
  headwear: 'turban' | 'hood' | 'scarf';
  homeX: number;
  homeZ: number;
  waypoints: Array<{ x: number; z: number; activity: 'office' | 'feed' | 'clean' | 'water' | 'check_camel' }>;
  greeting: string;
}

export const STABLE_WORKERS: StableWorkerDef[] = [
  {
    id: 'worker_farid',
    name: 'Master Farid',
    role: 'keeper',
    skinHex: '#ab7950',
    robeHex: '#5c4128',
    accentHex: '#d8a64c',
    headwear: 'turban',
    homeX: 39.8,
    homeZ: -3.2,
    waypoints: [
      { x: 39.8, z: -3.2, activity: 'office' },
      { x: 42.2, z: 0.6, activity: 'check_camel' },
      { x: 48.2, z: 2.0, activity: 'check_camel' },
      { x: 41.2, z: 5.5, activity: 'feed' },
    ],
    greeting: 'Welcome to the Great Oasis Royal Stables! Every camel here is healthy, rested, and trained for desert expeditions.',
  },
  {
    id: 'worker_layla',
    name: 'Layla Al-Harbi',
    role: 'feeder',
    skinHex: '#ba885e',
    robeHex: '#3f5b47',
    accentHex: '#e2bd70',
    headwear: 'scarf',
    homeX: 43.8,
    homeZ: 5.6,
    waypoints: [
      { x: 43.8, z: 5.6, activity: 'feed' },
      { x: 44.0, z: -1.8, activity: 'feed' },
      { x: 44.0, z: 2.0, activity: 'feed' },
      { x: 50.8, z: -1.2, activity: 'feed' },
    ],
    greeting: 'Fresh date-leaf hay keeps the herd strong on multi-day canyon crossings.',
  },
  {
    id: 'worker_yusuf',
    name: 'Yusuf Dar',
    role: 'groom',
    skinHex: '#9e6d47',
    robeHex: '#4f3b2e',
    accentHex: '#c98e46',
    headwear: 'turban',
    homeX: 49.5,
    homeZ: 4.5,
    waypoints: [
      { x: 49.5, z: 4.5, activity: 'clean' },
      { x: 52.0, z: 0.5, activity: 'check_camel' },
      { x: 44.2, z: 2.2, activity: 'clean' },
      { x: 48.4, z: -3.2, activity: 'clean' },
    ],
    greeting: 'Brushing the sand from their saddles prevents sores during long caravan rides.',
  },
  {
    id: 'worker_amin',
    name: 'Amin Nassar',
    role: 'water_carrier',
    skinHex: '#b48058',
    robeHex: '#2f4b5c',
    accentHex: '#d8b97e',
    headwear: 'hood',
    homeX: 40.4,
    homeZ: 7.4,
    waypoints: [
      { x: 40.4, z: 7.4, activity: 'water' },
      { x: 15.6, z: -7.5, activity: 'water' },
      { x: 40.4, z: 7.4, activity: 'water' },
      { x: 48.8, z: 6.2, activity: 'water' },
    ],
    greeting: 'I haul spring water from the oasis bank to keep every drinking trough brimming.',
  },
];

// ── 3. CAMEL DEFINITIONS & STATE ──────────────────────────────────────────────

export type CamelType = 'riding' | 'pack' | 'young';
export type CamelBehaviour = 'idle' | 'walk' | 'sit' | 'rise' | 'eat' | 'drink' | 'rest';

export interface StableCamelDef {
  id: string;
  name: string;
  type: CamelType;
  coatHex: string;
  coatDarkHex: string;
  saddleColorHex: string;
  scale: number;
  bodyStretch: number;
  speedMult: number;
  carryCapacityKg: number;
  rentPrice: number;
  buyPrice: number;
  twoHump?: boolean;
  defaultX: number;
  defaultZ: number;
  homeZone: 'stall' | 'paddock';
  description: string;
}

export const STABLE_CAMEL_DEFS: StableCamelDef[] = [
  {
    id: 'camel_sirocco',
    name: 'Sirocco',
    type: 'riding',
    coatHex: '#c89b63',
    coatDarkHex: '#8d6238',
    saddleColorHex: '#9e2a2b',
    scale: 1.04,
    bodyStretch: 1.05,
    speedMult: 1.72,
    carryCapacityKg: 35,
    rentPrice: 45,
    buyPrice: 420,
    defaultX: 43.8,
    defaultZ: -2.0,
    homeZone: 'stall',
    description: 'Swift golden riding dromedary trained for dune ridges and canyon runs.',
  },
  {
    id: 'camel_zafira',
    name: 'Zafira',
    type: 'riding',
    coatHex: '#e2cba5',
    coatDarkHex: '#a98c64',
    saddleColorHex: '#1d6f72',
    scale: 0.98,
    bodyStretch: 1.02,
    speedMult: 1.85,
    carryCapacityKg: 30,
    rentPrice: 55,
    buyPrice: 490,
    defaultX: 43.8,
    defaultZ: 1.8,
    homeZone: 'stall',
    description: 'Pale ivory racing camel admired for smooth turns and boundless stamina.',
  },
  {
    id: 'camel_baraka',
    name: 'Baraka',
    type: 'pack',
    coatHex: '#8f623d',
    coatDarkHex: '#5b3b23',
    saddleColorHex: '#6b4423',
    scale: 1.14,
    bodyStretch: 1.12,
    speedMult: 1.38,
    carryCapacityKg: 110,
    rentPrice: 60,
    buyPrice: 540,
    twoHump: true,
    defaultX: 43.8,
    defaultZ: 5.2,
    homeZone: 'stall',
    description: 'Heavy Bactrian-cross pack camel built to haul crates, amphorae, and treasures.',
  },
  {
    id: 'camel_mahar',
    name: 'Mahar',
    type: 'pack',
    coatHex: '#6f4e37',
    coatDarkHex: '#473021',
    saddleColorHex: '#b45309',
    scale: 1.18,
    bodyStretch: 1.15,
    speedMult: 1.34,
    carryCapacityKg: 140,
    rentPrice: 75,
    buyPrice: 680,
    twoHump: true,
    defaultX: 50.8,
    defaultZ: 4.2,
    homeZone: 'paddock',
    description: 'Deep chestnut caravan giant capable of carrying an entire expedition camp.',
  },
  {
    id: 'camel_dune',
    name: 'Dune Runner',
    type: 'riding',
    coatHex: '#b87d4b',
    coatDarkHex: '#7d502d',
    saddleColorHex: '#4c1d95',
    scale: 1.0,
    bodyStretch: 1.04,
    speedMult: 1.78,
    carryCapacityKg: 40,
    rentPrice: 50,
    buyPrice: 460,
    defaultX: 52.6,
    defaultZ: -1.8,
    homeZone: 'paddock',
    description: 'Sure-footed copper camel favoured by royal scouts and relic hunters.',
  },
  {
    id: 'camel_noura',
    name: 'Noura',
    type: 'young',
    coatHex: '#d8b482',
    coatDarkHex: '#9d794c',
    saddleColorHex: '#d97706',
    scale: 0.66,
    bodyStretch: 0.92,
    speedMult: 1.18,
    carryCapacityKg: 0,
    rentPrice: 0,
    buyPrice: 280,
    defaultX: 49.0,
    defaultZ: 0.8,
    homeZone: 'paddock',
    description: 'Playful young camel foal learning to trot beside the oasis herd.',
  },
  {
    id: 'camel_samir',
    name: 'Samir',
    type: 'young',
    coatHex: '#9c714d',
    coatDarkHex: '#6c4b31',
    saddleColorHex: '#047857',
    scale: 0.62,
    bodyStretch: 0.9,
    speedMult: 1.15,
    carryCapacityKg: 0,
    rentPrice: 0,
    buyPrice: 260,
    defaultX: 53.8,
    defaultZ: 2.2,
    homeZone: 'paddock',
    description: 'Curious dappled calf who eagerly greets visitors with hay.',
  },
  {
    id: 'camel_qamar',
    name: 'Qamar',
    type: 'pack',
    coatHex: '#b49a79',
    coatDarkHex: '#7d684f',
    saddleColorHex: '#7c2d12',
    scale: 1.1,
    bodyStretch: 1.09,
    speedMult: 1.44,
    carryCapacityKg: 95,
    rentPrice: 52,
    buyPrice: 500,
    defaultX: 49.8,
    defaultZ: -4.2,
    homeZone: 'paddock',
    description: 'Steady sandy-grey hauler prized for calm temperament around storms.',
  },
];

export const STABLE_CAMEL_MAP: Record<string, StableCamelDef> = Object.fromEntries(
  STABLE_CAMEL_DEFS.map((c) => [c.id, c]),
);

export interface CamelRuntimeState {
  id: string;
  owned: boolean;
  rentedUntil: number; // ms timestamp (0 if not rented)
  hunger: number; // 0..100
  thirst: number; // 0..100
  saddleEquipped: boolean;
  bagsEquipped: boolean;
  storedItems: InventoryItem[];
  x: number;
  z: number;
  yaw: number;
}

export interface OasisStableSaveData {
  containers: WaterContainerState[];
  camels: Record<string, CamelRuntimeState>;
  activeCamelId: string | null;
  totalWaterCollected: number;
}

export function createDefaultOasisStableSave(): OasisStableSaveData {
  const camels: Record<string, CamelRuntimeState> = {};
  for (const def of STABLE_CAMEL_DEFS) {
    camels[def.id] = {
      id: def.id,
      owned: false,
      rentedUntil: 0,
      hunger: 82,
      thirst: 78,
      saddleEquipped: def.type === 'riding',
      bagsEquipped: def.type === 'pack',
      storedItems: [],
      x: def.defaultX,
      z: def.defaultZ,
      yaw: def.homeZone === 'stall' ? -Math.PI * 0.5 : 0.4,
    };
  }
  return {
    containers: [
      { id: 'cnt_start_skin', typeId: 'waterskin', fillLiters: 2.0 },
      { id: 'cnt_start_pot', typeId: 'clay_pot', fillLiters: 1.5 },
    ],
    camels,
    activeCamelId: null,
    totalWaterCollected: 0,
  };
}

export function getCamelUsedWeightKg(c: CamelRuntimeState): number {
  return Number(
    c.storedItems.reduce((sum, it) => sum + (it.weightKg || 0.25) * (it.quantity || 1), 0).toFixed(2),
  );
}

export function getCamelMaxCapacityKg(def: StableCamelDef, c: CamelRuntimeState): number {
  if (def.type === 'young') return 0;
  return def.carryCapacityKg + (c.bagsEquipped ? 35 : 0);
}

function getStorageKey(playerId: string, slot: number): string {
  return `da_oasis_stable_v1_${playerId}_slot${slot}`;
}

export function loadOasisStableState(playerId: string, slot = 1): OasisStableSaveData {
  const fallback = createDefaultOasisStableSave();
  try {
    const raw = localStorage.getItem(getStorageKey(playerId, slot));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OasisStableSaveData>;
    const merged: OasisStableSaveData = {
      containers: Array.isArray(parsed.containers) && parsed.containers.length > 0 ? parsed.containers : fallback.containers,
      camels: { ...fallback.camels },
      activeCamelId: typeof parsed.activeCamelId === 'string' ? parsed.activeCamelId : null,
      totalWaterCollected: typeof parsed.totalWaterCollected === 'number' ? parsed.totalWaterCollected : 0,
    };
    if (parsed.camels) {
      for (const [id, st] of Object.entries(parsed.camels)) {
        if (merged.camels[id]) {
          merged.camels[id] = { ...merged.camels[id], ...st, storedItems: Array.isArray(st.storedItems) ? st.storedItems : [] };
        }
      }
    }
    return merged;
  } catch {
    return fallback;
  }
}

export function saveOasisStableState(playerId: string, slot: number, data: OasisStableSaveData): void {
  try {
    localStorage.setItem(getStorageKey(playerId, slot), JSON.stringify(data));
  } catch {
    // Ignore storage quota issues
  }
}

// ── 4. STABLE STATIC COLLIDERS (matching camelStable3d.ts EXACTLY) ───────────

function makeBoxCollider(
  id: string,
  x: number,
  minY: number,
  z: number,
  w: number,
  h: number,
  d: number,
  kind: WorldBoxCollider['kind'],
  label: string,
): WorldBoxCollider {
  return {
    id,
    minX: x - w * 0.5,
    maxX: x + w * 0.5,
    minY,
    maxY: minY + h,
    minZ: z - d * 0.5,
    maxZ: z + d * 0.5,
    kind,
    solid: true,
    label,
  };
}

export function getCamelStableColliders(): WorldBoxCollider[] {
  const cols: WorldBoxCollider[] = [];
  const gy = getTerrainHeight(CAMEL_STABLE_POS.x, CAMEL_STABLE_POS.z);
  const wx = CAMEL_STABLE_POS.x;

  // Main barn footprint: x in [37.5, 46.5] (depth 9m), z in [-5.5, 9.5] (width 15m)
  // Front (West wall x=37.5) has wide open arched entrance z in [-0.8, 4.8]
  cols.push(makeBoxCollider('stable_w_n', 37.5, gy, -3.15, 0.55, 4.2, 4.7, 'building', 'Camel Stable Wall'));
  cols.push(makeBoxCollider('stable_w_s', 37.5, gy, 7.15, 0.55, 4.2, 4.7, 'building', 'Camel Stable Wall'));

  // North wall (z = -5.5) & South wall (z = 9.5)
  cols.push(makeBoxCollider('stable_n', wx, gy, -5.5, 9.2, 4.2, 0.55, 'building', 'Camel Stable North Wall'));
  cols.push(makeBoxCollider('stable_s', wx, gy, 9.5, 9.2, 4.2, 0.55, 'building', 'Camel Stable South Wall'));

  // Back (East wall x = 46.5) with wide gate opening z in [0.0, 4.2] leading to outdoor paddock
  cols.push(makeBoxCollider('stable_e_n', 46.5, gy, -2.75, 0.55, 4.2, 5.5, 'building', 'Camel Stable Back Wall'));
  cols.push(makeBoxCollider('stable_e_s', 46.5, gy, 6.85, 0.55, 4.2, 5.3, 'building', 'Camel Stable Back Wall'));

  // Interior stall divider half-walls (east side inside barn)
  cols.push(makeBoxCollider('stable_stall_1', 44.3, gy, -0.3, 3.8, 1.35, 0.25, 'prop', 'Stall Partition'));
  cols.push(makeBoxCollider('stable_stall_2', 44.3, gy, 3.5, 3.8, 1.35, 0.25, 'prop', 'Stall Partition'));

  // Cistern & water trough south interior corner
  cols.push(makeBoxCollider('stable_cistern', 40.4, gy, 6.5, 2.2, 1.05, 1.4, 'prop', 'Stable Water Cistern'));

  // Outdoor paddock split-rail wooden fence: x in [46.5, 57.5], z in [-6.5, 10.5]
  cols.push(makeBoxCollider('paddock_n', 52.0, gy, -6.5, 11.2, 1.35, 0.3, 'prop', 'Paddock Fence'));
  cols.push(makeBoxCollider('paddock_s', 52.0, gy, 10.5, 11.2, 1.35, 0.3, 'prop', 'Paddock Fence'));
  cols.push(makeBoxCollider('paddock_e', 57.5, gy, 2.0, 0.3, 1.35, 17.2, 'prop', 'Paddock Fence'));

  // Keeper's office desk north-west corner
  cols.push(makeBoxCollider('stable_office_desk', 39.6, gy, -4.1, 2.0, 0.95, 0.95, 'prop', 'Stable Keeper Desk'));

  return cols;
}

/** Exact town greenery safe-placement guard (avoids roads, water, shops, houses, stable & water stations) */
export function isSafeForGreenery(
  x: number,
  z: number,
  clearance = 1.1,
  colliders: WorldBoxCollider[],
): boolean {
  // Never block Camel Stable interior or paddock
  if (x > 36.2 - clearance && x < 58.6 + clearance && z > -7.2 - clearance && z < 11.2 + clearance) {
    return false;
  }
  // Never block water collection station landing zones
  for (const wc of WATER_COLLECTION_POINTS) {
    if (Math.hypot(x - wc.x, z - wc.z) < 2.2 + clearance * 0.5) return false;
  }
  // Never overlap solid building/prop colliders
  for (const c of colliders) {
    if (!c.solid) continue;
    if (x > c.minX - clearance && x < c.maxX + clearance && z > c.minZ - clearance && z < c.maxZ + clearance) {
      return false;
    }
  }
  return true;
}
