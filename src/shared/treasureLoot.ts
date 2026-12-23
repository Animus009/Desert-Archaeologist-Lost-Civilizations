import type { ArtifactCategory, ArtifactItem, ConditionId, InventoryItem, RarityId } from './types';
import { getRegionAt, getTerrainHeight, hash2D, mulberry32, OASIS_POOL_CENTER, WATER_LEVEL } from './worldData';

export type ShopId =
  | 'treasure_buyer'
  | 'antique_shop'
  | 'general_store'
  | 'tool_shop'
  | 'backpack_shop'
  | 'vehicle_garage';

export type TreasureShape =
  | 'coin'
  | 'ring'
  | 'necklace'
  | 'gem'
  | 'pottery'
  | 'bowl'
  | 'vase'
  | 'tool'
  | 'fossil'
  | 'weapon'
  | 'chest'
  | 'statue'
  | 'relic';

export interface ShopBuildingDef {
  id: ShopId;
  name: string;
  shortTitle: string;
  keeperName: string;
  keeperRole: string;
  keeperGreeting: string;
  description: string;
  x: number;
  z: number;
  rotY: number; // local +Z faces toward the doorway / street
  width: number;
  depth: number;
  height: number;
  doorWidth: number;
  plasterHex: string;
  awningHex: string;
  trimHex: string;
  robeHex: string;
  accentHex: string;
}

export interface HouseBuildingDef {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
  height: number;
  doorWidth: number;
  plasterHex: string;
  awningHex: string;
  hasRoofLadder: boolean;
  hasSecondTier?: boolean;
}

export interface BuriedTreasureNode {
  id: string;
  x: number;
  y: number;
  z: number;
  depthRequired: number; // 1..3 shovel strikes to uncover
  shape: TreasureShape;
  category: ArtifactCategory;
  name: string;
  rarity: RarityId;
  conditionLabel: string;
  conditionId: ConditionId;
  estimatedValue: number;
  weightKg: number;
  era: string;
  regionId: string;
  regionName: string;
  artifact: ArtifactItem;
}

export interface DugHoleState {
  id: string;
  x: number;
  y: number;
  z: number;
  depth: number; // 0..3
  maxDepth: number;
  treasure?: BuriedTreasureNode;
  pickedUp: boolean;
  emptyChecked: boolean;
  createdAt?: number;
  lastDugAt?: number;
  resetAt?: number;
  refillDurationMs?: number;
  dugBy?: string;
}

export interface ShopCatalogItem {
  id: string;
  shopId: ShopId;
  name: string;
  description: string;
  price: number;
  kind: 'tool' | 'consumable' | 'backpack' | 'vehicle' | 'upgrade';
  refId: string;
  statLabel: string;
  tier?: 1 | 2 | 3 | 4;
}

export const BACKPACK_SLOT_LIMITS: Record<1 | 2 | 3 | 4, number> = {
  1: 20,
  2: 30,
  3: 45,
  4: 60,
};

export function getBackpackSlotLimit(tier: number): number {
  const clamped = Math.max(1, Math.min(4, Math.round(tier))) as 1 | 2 | 3 | 4;
  return BACKPACK_SLOT_LIMITS[clamped];
}

/**
 * Six physical, enterable mud-brick shop buildings inside Great Oasis.
 * Local +Z is the front wall containing the open doorway.
 * Positioned organically around the winding plaza (NOT a straight artificial grid).
 */
export const SHOP_BUILDINGS: ShopBuildingDef[] = [
  {
    id: 'treasure_buyer',
    name: "Hafiz's Treasure House",
    shortTitle: 'Treasure Buyer',
    keeperName: 'Hafiz Al-Mansur',
    keeperRole: 'Master Treasure Buyer',
    keeperGreeting: 'Bring me coins, relics, chests, or fossils from the dunes. Fair weight, instant gold.',
    description: 'Buys every treasure you dig up — coins, rings, gems, pottery, fossils, and relics.',
    x: -15.5,
    z: -4.5,
    rotY: 1.44, // faces east-southeast toward central bazaar lane
    width: 7.4,
    depth: 6.4,
    height: 3.7,
    doorWidth: 2.3,
    plasterHex: '#b88f64',
    awningHex: '#8d3b2b',
    trimHex: '#634329',
    robeHex: '#7c2d12',
    accentHex: '#d9a441',
  },
  {
    id: 'antique_shop',
    name: "Zara's Antique Gallery",
    shortTitle: 'Antique Shop',
    keeperName: 'Zara Haddad',
    keeperRole: 'Antiquities Curator',
    keeperGreeting: 'Common trinkets belong with Hafiz. Bring me Rare, Ancient, or Mythical pieces for top coin.',
    description: 'Pays generous collector premiums (+30–45%) for rare, epic, legendary, and mythical items.',
    x: -14.2,
    z: -16.8,
    rotY: 1.18,
    width: 7.0,
    depth: 5.8,
    height: 3.9,
    doorWidth: 2.2,
    plasterHex: '#c49d72',
    awningHex: '#1f6e68',
    trimHex: '#5a3d28',
    robeHex: '#1e4e4a',
    accentHex: '#e6be6c',
  },
  {
    id: 'general_store',
    name: 'Oasis Provisioner',
    shortTitle: 'General Store',
    keeperName: 'Tariq Saeed',
    keeperRole: 'Provisioner',
    keeperGreeting: 'Water, flatbread, dates, and desert balm. Don’t walk deep dunes dry.',
    description: 'Food, fresh water, herbal tea, and healing salves for long expeditions.',
    x: 15.8,
    z: -5.5,
    rotY: -1.48, // faces west-southwest toward plaza
    width: 7.2,
    depth: 6.0,
    height: 3.6,
    doorWidth: 2.3,
    plasterHex: '#ba9266',
    awningHex: '#b37a2b',
    trimHex: '#5f4127',
    robeHex: '#92400e',
    accentHex: '#e2c588',
  },
  {
    id: 'tool_shop',
    name: "Kareem's Tool & Metalwork",
    shortTitle: 'Tool Shop',
    keeperName: 'Kareem Nassar',
    keeperRole: 'Master Toolmaker',
    keeperGreeting: 'Steel spades dig faster and deeper. Detectors sing when bronze or gold hides beneath your boots.',
    description: 'Shovels, digging speed & depth upgrades, metal detectors, scanners, and flashlights.',
    x: 14.8,
    z: -17.6,
    rotY: -1.24,
    width: 7.0,
    depth: 5.8,
    height: 3.8,
    doorWidth: 2.2,
    plasterHex: '#a98158',
    awningHex: '#4f5d6b',
    trimHex: '#4e3522',
    robeHex: '#334155',
    accentHex: '#d99e3e',
  },
  {
    id: 'backpack_shop',
    name: "Nadia's Leather & Packs",
    shortTitle: 'Backpack Shop',
    keeperName: 'Nadia Farid',
    keeperRole: 'Saddler & Packmaker',
    keeperGreeting: 'Running out of slots mid-dig hurts. Stitch on a bigger frame pack and carry more home.',
    description: 'Upgrade your backpack from 20 slots up to 60 slots with much higher carry weight.',
    x: -16.8,
    z: 10.6,
    rotY: 1.92,
    width: 6.6,
    depth: 5.6,
    height: 3.5,
    doorWidth: 2.2,
    plasterHex: '#bf986d',
    awningHex: '#6c4230',
    trimHex: '#543924',
    robeHex: '#5c2d1f',
    accentHex: '#d4a65e',
  },
  {
    id: 'vehicle_garage',
    name: "Salim's Caravan & Garage",
    shortTitle: 'Vehicle Garage',
    keeperName: 'Salim Darwish',
    keeperRole: 'Caravan Outfitter',
    keeperGreeting: 'Feet are fine for the bazaar. For the outer canyons, take a camel, dune buggy, or expedition jeep.',
    description: 'Acquire mounts and desert vehicles for fast long-range treasure hunting.',
    x: 17.5,
    z: 11.4,
    rotY: -2.02,
    width: 8.2,
    depth: 6.4,
    height: 3.9,
    doorWidth: 3.0,
    plasterHex: '#a67f56',
    awningHex: '#3d5245',
    trimHex: '#4a3320',
    robeHex: '#2f4236',
    accentHex: '#c9a156',
  },
];

export const SHOP_MAP: Record<ShopId, ShopBuildingDef> = Object.fromEntries(
  SHOP_BUILDINGS.map((s) => [s.id, s]),
) as Record<ShopId, ShopBuildingDef>;

/** Organic scattered mud-brick homes framing the outer settlement */
export const OASIS_HOUSES: HouseBuildingDef[] = [
  { id: 'house_nw1', name: 'Adobe Courtyard House', x: -29.5, z: -13.5, rotY: 0.42, width: 6.4, depth: 5.4, height: 3.5, doorWidth: 1.7, plasterHex: '#b38b61', awningHex: '#7d5a3b', hasRoofLadder: true },
  { id: 'house_nw2', name: 'Sun-Baked Dwelling', x: -28.0, z: -26.5, rotY: 0.85, width: 5.8, depth: 5.0, height: 3.2, doorWidth: 1.6, plasterHex: '#c6a076', awningHex: '#8d6644', hasRoofLadder: false, hasSecondTier: true },
  { id: 'house_n1', name: 'Gatekeeper Hut', x: -9.5, z: -31.0, rotY: -0.22, width: 5.2, depth: 4.8, height: 3.1, doorWidth: 1.6, plasterHex: '#a9815a', awningHex: '#6f4e34', hasRoofLadder: true },
  { id: 'house_n2', name: 'Potter House', x: 9.8, z: -31.8, rotY: 0.18, width: 5.6, depth: 4.9, height: 3.3, doorWidth: 1.6, plasterHex: '#c0976b', awningHex: '#85583a', hasRoofLadder: true },
  { id: 'house_ne1', name: 'Baker Dwelling', x: 29.0, z: -14.0, rotY: -0.62, width: 6.2, depth: 5.2, height: 3.4, doorWidth: 1.7, plasterHex: '#b89066', awningHex: '#946b42', hasRoofLadder: false, hasSecondTier: true },
  { id: 'house_ne2', name: 'East Clay Home', x: 28.4, z: -26.2, rotY: -0.94, width: 5.4, depth: 4.8, height: 3.2, doorWidth: 1.6, plasterHex: '#ab835c', awningHex: '#6a4d34', hasRoofLadder: true },
  { id: 'house_sw1', name: 'Weaver House', x: -29.2, z: 16.5, rotY: 1.15, width: 6.0, depth: 5.2, height: 3.3, doorWidth: 1.7, plasterHex: '#bc956a', awningHex: '#7d4a36', hasRoofLadder: true },
  { id: 'house_se1', name: 'Herder Dwelling', x: 30.2, z: 17.8, rotY: -1.32, width: 6.2, depth: 5.4, height: 3.4, doorWidth: 1.7, plasterHex: '#b1885f', awningHex: '#5a6349', hasRoofLadder: true },
  { id: 'house_sw2', name: 'South Mud House', x: -21.5, z: 26.8, rotY: 2.38, width: 5.6, depth: 4.8, height: 3.2, doorWidth: 1.6, plasterHex: '#c49d74', awningHex: '#8a623c', hasRoofLadder: false },
  { id: 'house_se2', name: 'Palm Shade House', x: 21.8, z: 28.0, rotY: -2.52, width: 5.8, depth: 5.0, height: 3.3, doorWidth: 1.6, plasterHex: '#aa8258', awningHex: '#6d4e34', hasRoofLadder: true },
];

/** Convert local shop/house coordinates (lx, lz) into world coordinates (wx, wz) */
export function localToWorld(
  ox: number,
  oz: number,
  rotY: number,
  lx: number,
  lz: number,
): { x: number; z: number } {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return {
    x: ox + lx * c + lz * s,
    z: oz - lx * s + lz * c,
  };
}

/** Exact world position for a shopkeeper NPC standing right behind their shop counter */
export function getShopKeeperPosition(shop: ShopBuildingDef): { x: number; y: number; z: number; yaw: number } {
  const wp = localToWorld(shop.x, shop.z, shop.rotY, 0, -1.25);
  return {
    x: wp.x,
    y: getTerrainHeight(wp.x, wp.z),
    z: wp.z,
    yaw: shop.rotY,
  };
}

/** Exact world position right outside the open doorway for clear signage & interaction */
export function getShopDoorOutsidePosition(shop: ShopBuildingDef): { x: number; z: number } {
  return localToWorld(shop.x, shop.z, shop.rotY, 0, shop.depth * 0.5 + 1.8);
}

export const SHOP_CATALOG: ShopCatalogItem[] = [
  // General Store
  { id: 'buy_bread', shopId: 'general_store', name: 'Flatbread Ration', description: 'Restores +32 hunger and +8 health.', price: 22, kind: 'consumable', refId: 'bread', statLabel: '+32 Food' },
  { id: 'buy_dates', shopId: 'general_store', name: 'Oasis Dates', description: 'Sweet energy snack (+26 food, +10 water, +14 HP).', price: 30, kind: 'consumable', refId: 'dates_pack', statLabel: '+26 Food / +10 Water' },
  { id: 'buy_water', shopId: 'general_store', name: 'Fresh Waterskin', description: 'Cool oasis water (+45 thirst, +6 HP).', price: 18, kind: 'consumable', refId: 'waterskin', statLabel: '+45 Water' },
  { id: 'buy_tea', shopId: 'general_store', name: 'Spiced Mint Tea', description: 'Refreshes thirst and restores +20 health.', price: 38, kind: 'consumable', refId: 'herbal_tea', statLabel: '+35 Water / +20 HP' },
  { id: 'buy_balm', shopId: 'general_store', name: 'Desert Balm', description: 'Heals +55 health after rough encounters.', price: 75, kind: 'consumable', refId: 'med_salve', statLabel: '+55 Health' },

  // Tool Shop
  { id: 'upg_dig_speed_1', shopId: 'tool_shop', name: 'Forged Steel Spade', description: 'Stronger blade cuts digging time by 35%.', price: 180, kind: 'upgrade', refId: 'dig_speed_1', statLabel: 'Dig Speed Lv.2' },
  { id: 'upg_dig_speed_2', shopId: 'tool_shop', name: 'Tempered Expedition Shovel', description: 'Effortlessly slices hard-packed dunes (+70% speed).', price: 480, kind: 'upgrade', refId: 'dig_speed_2', statLabel: 'Dig Speed Lv.3' },
  { id: 'upg_dig_depth_1', shopId: 'tool_shop', name: 'Deep Trench Pickaxe', description: 'Reveals deeper burial layers & boosts Rare+ discovery rate.', price: 320, kind: 'upgrade', refId: 'dig_depth_1', statLabel: 'Deeper Relics' },
  { id: 'buy_detector', shopId: 'tool_shop', name: 'Tuned Metal Detector', description: 'Audio chirp intensifies as you walk over hidden metal treasure.', price: 220, kind: 'tool', refId: 'detector', statLabel: 'Hidden Treasure Radar' },
  { id: 'buy_scanner', shopId: 'tool_shop', name: 'Ground Pulse Scanner', description: 'Detects deeper relics, rarity hints, and non-metallic pottery.', price: 360, kind: 'tool', refId: 'scanner', statLabel: 'Deep Scan' },
  { id: 'buy_flashlight', shopId: 'tool_shop', name: 'Brass Expedition Lantern', description: 'Bright directional beam for night digs and tombs.', price: 140, kind: 'upgrade', refId: 'flashlight', statLabel: 'Night Lighting' },

  // Backpack Shop
  { id: 'bp_2', shopId: 'backpack_shop', name: 'Expedition Frame Pack', description: 'Expands capacity to 30 item slots and 60 kg carry limit.', price: 420, kind: 'backpack', refId: 'backpack_2', statLabel: '30 Slots · 60 kg', tier: 2 },
  { id: 'bp_3', shopId: 'backpack_shop', name: 'Caravan Cargo Pack', description: 'Expands capacity to 45 item slots and 110 kg carry limit.', price: 1280, kind: 'backpack', refId: 'backpack_3', statLabel: '45 Slots · 110 kg', tier: 3 },
  { id: 'bp_4', shopId: 'backpack_shop', name: 'Royal Relic Satchel', description: 'Expands capacity to 60 item slots and 190 kg carry limit.', price: 3200, kind: 'backpack', refId: 'backpack_4', statLabel: '60 Slots · 190 kg', tier: 4 },

  // Vehicle Garage
  { id: 'veh_camel', shopId: 'vehicle_garage', name: 'Dune Camel', description: 'Reliable desert mount (+55% travel speed, steady on dunes).', price: 320, kind: 'vehicle', refId: 'camel', statLabel: '+55% Speed' },
  { id: 'veh_horse', shopId: 'vehicle_garage', name: 'Arabian Horse', description: 'Fast open-desert steed (+85% travel speed).', price: 680, kind: 'vehicle', refId: 'arabian_horse', statLabel: '+85% Speed' },
  { id: 'veh_buggy', shopId: 'vehicle_garage', name: 'Sand Buggy', description: 'Light twin-axle dune vehicle (+125% speed, agile turns).', price: 1450, kind: 'vehicle', refId: 'dune_buggy', statLabel: '+125% Speed' },
  { id: 'veh_jeep', shopId: 'vehicle_garage', name: 'Expedition 4x4 Jeep', description: 'Heavy armored desert cruiser (+150% speed, long-range frame).', price: 2900, kind: 'vehicle', refId: 'expedition_jeep', statLabel: '+150% Speed' },
];

/** Conditions requested across treasures */
const CONDITION_POOL: Array<{ label: string; id: ConditionId; mult: number }> = [
  { label: 'Damaged', id: 'damaged', mult: 0.62 },
  { label: 'Dirty', id: 'damaged', mult: 0.72 },
  { label: 'Rusty', id: 'worn', mult: 0.78 },
  { label: 'Ancient', id: 'preserved', mult: 1.08 },
  { label: 'Well-preserved', id: 'excellent', mult: 1.25 },
  { label: 'Rare', id: 'excellent', mult: 1.38 },
  { label: 'Extremely rare', id: 'pristine', mult: 1.65 },
  { label: 'Legendary', id: 'pristine', mult: 2.0 },
];

const TREASURE_POOLS: Record<TreasureShape, { category: ArtifactCategory; names: string[]; baseVal: number; weight: number; eras: string[] }> = {
  coin: { category: 'coin', names: ['Tarnished Bronze Coin', 'Sun-King Dinar', 'Scarab Gold Drachma', 'Imperial Silver Obol', 'Twin-Oasis Aureus'], baseVal: 55, weight: 0.15, eras: ['Old Kingdom', 'Golden Trade Era', 'Lost Caliphate'] },
  ring: { category: 'jewellery', names: ['Copper Signet Ring', 'Turquoise Band Ring', 'Carved Carnelian Ring', 'Pharaoh Gold Ring', 'Starlight Seal Ring'], baseVal: 95, weight: 0.12, eras: ['Second Dynasty', 'Royal Reign', 'Bronze Age'] },
  necklace: { category: 'jewellery', names: ['Beaded Clay Necklace', 'Lapis Collar Necklace', 'Amber Pendant Chain', 'Sun-Disc Gold Necklace'], baseVal: 145, weight: 0.35, eras: ['Middle Kingdom', 'Caravan Era', 'Third Dynasty'] },
  gem: { category: 'jewellery', names: ['Raw Desert Quartz', 'Polished Carnelian', 'Blue Lapis Lazuli', 'Imperial Emerald', 'Blood-Sun Ruby', 'Celestial Opal'], baseVal: 130, weight: 0.25, eras: ['Geological Deposit', 'Royal Treasury', 'Ancient Mine'] },
  pottery: { category: 'pottery', names: ['Cracked Clay Shard', 'Painted Amphora', 'Sealed Storage Jar', 'Canopic Clay Vessel'], baseVal: 65, weight: 2.0, eras: ['First Dynasty', 'Early Oasis', 'Ptolemaic Era'] },
  bowl: { category: 'pottery', names: ['Weathered Clay Bowl', 'Glazed Offering Bowl', 'Bronze Ritual Bowl', 'Inscribed Silver Bowl'], baseVal: 72, weight: 1.4, eras: ['Nomad Era', 'Old Kingdom', 'Bronze Age'] },
  vase: { category: 'pottery', names: ['Tall Terracotta Vase', 'Gilded Lotus Vase', 'Blue Faience Vase', 'Royal Funeral Vase'], baseVal: 115, weight: 2.4, eras: ['Third Dynasty', 'Imperial Era', 'Golden Age'] },
  tool: { category: 'relic', names: ['Flint Scraper', 'Bronze Chisel', 'Surveyor Plumb Bob', 'Astronomer Astrolabe', 'Royal Mason Hammer'], baseVal: 80, weight: 1.5, eras: ['Neolithic Era', 'Builder Guild', 'Bronze Age'] },
  fossil: { category: 'fossil', names: ['Spiral Ammonite Fossil', 'Petrified Palm Leaf', 'Ancient Shark Tooth', 'Dune Raptor Claw', 'Amber Insect Fossil'], baseVal: 105, weight: 1.6, eras: ['Jurassic', 'Cretaceous', 'Miocene'] },
  weapon: { category: 'weapon', names: ['Rusted Spearhead', 'Bronze Khopesh Blade', 'Ivory-Hilt Dagger', 'Gilded Caravan Saber', 'Sun-Forged Halberd'], baseVal: 165, weight: 2.6, eras: ['Warrior Reign', 'Imperial Siege', 'Heroic Age'] },
  chest: { category: 'relic', names: ['Buried Cedar Box', 'Iron-Bound Lockbox', 'Brass Merchant Chest', 'Gilded Royal Coffer'], baseVal: 260, weight: 4.5, eras: ['Merchant Guild', 'Pirate Cache', 'Royal Vault'] },
  statue: { category: 'statue', names: ['Limestone Scarab Idol', 'Bronze Falcon Statue', 'Alabaster Anubis Bust', 'Golden Sphinx Figurine'], baseVal: 230, weight: 3.4, eras: ['Temple Era', 'First Dynasty', 'Sun Cult'] },
  relic: { category: 'relic', names: ['Inscribed Clay Tablet', 'Star-Chart Cylinder', 'Sunken Crown Fragment', 'Astral Sundial Core', 'Mythic Sun Tablet'], baseVal: 280, weight: 2.2, eras: ['Lost Civilization', 'Pre-Dynastic', 'Mythic Age'] },
};

const RARITY_ROLLS: Array<{ id: RarityId; weight: number; mult: number; minDepth: number }> = [
  { id: 'common', weight: 44, mult: 1.0, minDepth: 1 },
  { id: 'uncommon', weight: 27, mult: 1.45, minDepth: 1 },
  { id: 'rare', weight: 16, mult: 2.2, minDepth: 2 },
  { id: 'epic', weight: 8, mult: 3.4, minDepth: 2 },
  { id: 'legendary', weight: 3.8, mult: 5.5, minDepth: 3 },
  { id: 'mythical', weight: 1.2, mult: 9.0, minDepth: 3 },
];

export const TREASURE_CELL_SIZE = 14; // organic scattered natural distribution, zero visible markers

/**
 * Checks whether (x, z) is suitable natural desert/soil sand terrain for digging.
 * Blocks water pools, inside shop/house footprints, and steep cliffs.
 */
export function isSuitableDigSand(x: number, z: number): { ok: boolean; reason?: string } {
  const y = getTerrainHeight(x, z);
  if (y < WATER_LEVEL + 0.12) return { ok: false, reason: 'Cannot dig underwater.' };

  // Keep Oasis central pool & stone plaza roads clear
  const distPool = Math.hypot(x - OASIS_POOL_CENTER.x, z - OASIS_POOL_CENTER.z);
  if (distPool < OASIS_POOL_CENTER.radius + 1.2) return { ok: false, reason: 'Too close to oasis water.' };
  if (Math.abs(x) < 3.2 && z > -28 && z < 32) return { ok: false, reason: 'Hard stone plaza road — try the sand.' };

  // Reject inside any shop or house footprint
  for (const s of SHOP_BUILDINGS) {
    const dx = x - s.x;
    const dz = z - s.z;
    const maxR = Math.hypot(s.width * 0.5, s.depth * 0.5) + 0.4;
    if (Math.hypot(dx, dz) < maxR) return { ok: false, reason: `Cannot dig inside ${s.shortTitle}.` };
  }
  for (const h of OASIS_HOUSES) {
    if (Math.hypot(x - h.x, z - h.z) < Math.hypot(h.width * 0.5, h.depth * 0.5) + 0.3) {
      return { ok: false, reason: 'Cannot dig under a house.' };
    }
  }

  // Reject vertical cliffs
  const hx = getTerrainHeight(x + 1.0, z);
  const hz = getTerrainHeight(x, z + 1.0);
  if (Math.max(Math.abs(hx - y), Math.abs(hz - y)) > 1.35) {
    return { ok: false, reason: 'Solid cliff rock — look for softer sand.' };
  }

  return { ok: true };
}

const _cellTreasureCache = new Map<string, BuriedTreasureNode | null>();
const MAX_CELL_TREASURE_CACHE = 2048;

function cacheTreasureCell(key: string, value: BuriedTreasureNode | null): BuriedTreasureNode | null {
  if (_cellTreasureCache.size >= MAX_CELL_TREASURE_CACHE) {
    // Evict oldest ~25% entries in insertion order to keep memory bounded
    let drop = Math.floor(MAX_CELL_TREASURE_CACHE * 0.25);
    for (const k of _cellTreasureCache.keys()) {
      _cellTreasureCache.delete(k);
      if (--drop <= 0) break;
    }
  }
  _cellTreasureCache.set(key, value);
  return value;
}

/**
 * Deterministically generate hidden treasure nodes across the entire desert without
 * any markers, rings, grids, or floating icons. Region danger scales rarity!
 */
export function getHiddenTreasureForCell(cellX: number, cellZ: number): BuriedTreasureNode | null {
  const cacheKey = `${cellX},${cellZ}`;
  const cached = _cellTreasureCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const seed = hash2D(cellX * 37 + 191, cellZ * 53 + 709);
  const rng = mulberry32(Math.floor(seed * 1e9));

  // Roughly 72% of cells hold a hidden treasure somewhere inside them (scattered organically!)
  const chance = rng();
  if (chance > 0.72) return cacheTreasureCell(cacheKey, null);

  const wx = (cellX + 0.14 + rng() * 0.72) * TREASURE_CELL_SIZE;
  const wz = (cellZ + 0.14 + rng() * 0.72) * TREASURE_CELL_SIZE;

  // Keep right inside Great Oasis clear so treasure hunting begins right outside town walls & sandy fringes
  if (Math.hypot(wx, wz) < 26) return cacheTreasureCell(cacheKey, null);

  const suitable = isSuitableDigSand(wx, wz);
  if (!suitable.ok) return cacheTreasureCell(cacheKey, null);

  const wy = getTerrainHeight(wx, wz);
  const region = getRegionAt(wx, wz);
  const dangerBoost = Math.min(3, Math.max(0, region.dangerLevel - 1));

  // Pick rarity biased by region danger and distance from Great Oasis
  const distFromOasis = Math.hypot(wx, wz);
  const distBonus = Math.min(18, distFromOasis / 120);
  const rRoll = rng() * 100;
  let rarity: RarityId = 'common';
  let rarityMult = 1.0;
  let minDepth = 1;
  // Higher danger shifts distribution toward rare/epic/legendary/mythical
  const shifted = rRoll - dangerBoost * 7 - distBonus * 0.65;
  if (shifted < 1.6) { rarity = 'mythical'; rarityMult = 9.0; minDepth = 3; }
  else if (shifted < 6.2) { rarity = 'legendary'; rarityMult = 5.5; minDepth = 3; }
  else if (shifted < 16) { rarity = 'epic'; rarityMult = 3.4; minDepth = 2; }
  else if (shifted < 35) { rarity = 'rare'; rarityMult = 2.2; minDepth = 2; }
  else if (shifted < 64) { rarity = 'uncommon'; rarityMult = 1.45; minDepth = 1; }
  else { rarity = 'common'; rarityMult = 1.0; minDepth = 1; }

  // Choose region-themed shape
  const shapes: TreasureShape[] = region.id.includes('canyon') || region.id.includes('valley')
    ? ['fossil', 'coin', 'pottery', 'weapon', 'gem', 'tool', 'relic']
    : region.id.includes('pirate') || region.id.includes('ruin') || region.id.includes('temple')
      ? ['chest', 'coin', 'ring', 'necklace', 'statue', 'weapon', 'relic', 'vase']
      : ['coin', 'pottery', 'bowl', 'vase', 'ring', 'necklace', 'gem', 'fossil', 'tool', 'statue', 'chest', 'weapon', 'relic'];

  const shape = shapes[Math.floor(rng() * shapes.length)];
  const pool = TREASURE_POOLS[shape];
  const name = pool.names[Math.floor(rng() * pool.names.length)];
  const era = pool.eras[Math.floor(rng() * pool.eras.length)];

  // Condition correlates subtly with rarity
  const condIdx = Math.min(
    CONDITION_POOL.length - 1,
    Math.floor(rng() * (rarity === 'common' ? 4 : rarity === 'uncommon' ? 5 : CONDITION_POOL.length)),
  );
  const cond = CONDITION_POOL[condIdx];

  const estimatedValue = Math.max(
    18,
    Math.round(pool.baseVal * rarityMult * cond.mult * (0.9 + rng() * 0.25)),
  );
  const weightKg = Number((pool.weight * (0.85 + rng() * 0.45)).toFixed(2));
  const depthRequired = Math.max(minDepth, 1 + Math.floor(rng() * 3));
  const id = `buried_${cellX}_${cellZ}`;

  const artifact: ArtifactItem = {
    id,
    name,
    category: pool.category,
    rarity,
    condition: cond.id,
    era,
    regionId: region.id,
    widthCm: Math.round(6 + rng() * 36),
    heightCm: Math.round(4 + rng() * 34),
    depthCm: Math.round(4 + rng() * 28),
    weightKg,
    gridW: weightKg > 3 ? 2 : 1,
    gridH: weightKg > 3 ? 2 : 1,
    baseValue: estimatedValue,
    marketValue: estimatedValue,
    shapeVariant: Math.floor(rng() * 5),
    materialSeed: Math.floor(rng() * 10000),
    discoveredAt: Date.now(),
  };

  const result: BuriedTreasureNode = {
    id,
    x: wx,
    y: wy,
    z: wz,
    depthRequired,
    shape,
    category: pool.category,
    name,
    rarity,
    conditionLabel: cond.label,
    conditionId: cond.id,
    estimatedValue,
    weightKg,
    era,
    regionId: region.id,
    regionName: region.name,
    artifact,
  };
  return cacheTreasureCell(cacheKey, result);
}

/** Find the nearest buried treasure within `maxRadius` meters (excluding already collected IDs) */
export function findBuriedTreasureNear(
  x: number,
  z: number,
  maxRadius: number,
  collectedIds: Set<string>,
): BuriedTreasureNode | null {
  const minCx = Math.floor((x - maxRadius) / TREASURE_CELL_SIZE);
  const maxCx = Math.floor((x + maxRadius) / TREASURE_CELL_SIZE);
  const minCz = Math.floor((z - maxRadius) / TREASURE_CELL_SIZE);
  const maxCz = Math.floor((z + maxRadius) / TREASURE_CELL_SIZE);
  let best: BuriedTreasureNode | null = null;
  let bestDist = maxRadius;

  for (let cx = minCx; cx <= maxCx; cx++) {
    for (let cz = minCz; cz <= maxCz; cz++) {
      const node = getHiddenTreasureForCell(cx, cz);
      if (!node || collectedIds.has(node.id)) continue;
      const d = Math.hypot(node.x - x, node.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
  }
  return best;
}

/** Compute exact offered buyback price at a physical shop (server-authoritative) */
export function getShopOfferPrice(shopId: ShopId, item: InventoryItem): number {
  const base = Math.max(1, item.artifact?.marketValue ?? item.value);
  if (shopId === 'antique_shop') {
    if (item.rarity === 'mythical' || item.rarity === 'legendary') return Math.round(base * 1.45);
    if (item.rarity === 'epic' || item.rarity === 'rare') return Math.round(base * 1.28);
    if (item.rarity === 'uncommon') return Math.round(base * 1.05);
    return Math.round(base * 0.85);
  }
  // Treasure Buyer pays strong consistent price on every treasure!
  if (shopId === 'treasure_buyer') {
    return Math.round(base * (item.kind === 'artifact' ? 1.04 : 0.92));
  }
  return Math.round(base * 0.8);
}
