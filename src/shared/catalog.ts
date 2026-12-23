import { MODULAR_BUILDING_TYPES } from './modularBuilding';
import type {
  AnimalDef,
  ArtifactCategory,
  BuildingCategory,
  BuildingTypeDef,
  ConditionDef,
  ConditionId,
  CropDef,
  PropCategory,
  PropTypeDef,
  RarityDef,
  RarityId,
} from './types';

/** Exactly 10 Item Rarity Tiers */
export const RARITIES: RarityDef[] = [
  { id: 'common', name: 'Common', tier: 1, color: '#c2b9a7', glow: '#9e9583', bgTint: 'rgba(194,185,167,0.14)', valueMult: 1.0, dropWeight: 420, metalness: 0.1, emissiveIntensity: 0 },
  { id: 'uncommon', name: 'Uncommon', tier: 2, color: '#6dbf73', glow: '#4f9f55', bgTint: 'rgba(109,191,115,0.16)', valueMult: 1.6, dropWeight: 260, metalness: 0.2, emissiveIntensity: 0.05 },
  { id: 'fine', name: 'Fine', tier: 3, color: '#4fa8b8', glow: '#358899', bgTint: 'rgba(79,168,184,0.16)', valueMult: 2.5, dropWeight: 145, metalness: 0.35, emissiveIntensity: 0.1 },
  { id: 'rare', name: 'Rare', tier: 4, color: '#4a8fe7', glow: '#2e72c9', bgTint: 'rgba(74,143,231,0.18)', valueMult: 4.0, dropWeight: 82, metalness: 0.48, emissiveIntensity: 0.18 },
  { id: 'superior', name: 'Superior', tier: 5, color: '#2ea89c', glow: '#1f8a80', bgTint: 'rgba(46,168,156,0.20)', valueMult: 6.2, dropWeight: 44, metalness: 0.6, emissiveIntensity: 0.24 },
  { id: 'epic', name: 'Epic', tier: 6, color: '#a864e8', glow: '#8438cf', bgTint: 'rgba(168,100,232,0.22)', valueMult: 10.0, dropWeight: 24, metalness: 0.72, emissiveIntensity: 0.36 },
  { id: 'legendary', name: 'Legendary', tier: 7, color: '#e69d35', glow: '#c87e16', bgTint: 'rgba(230,157,53,0.22)', valueMult: 18.0, dropWeight: 13, metalness: 0.85, emissiveIntensity: 0.48 },
  { id: 'mythical', name: 'Mythical', tier: 8, color: '#e05368', glow: '#c03048', bgTint: 'rgba(224,83,104,0.22)', valueMult: 32.0, dropWeight: 7, metalness: 0.9, emissiveIntensity: 0.6 },
  { id: 'ancient', name: 'Ancient', tier: 9, color: '#d8be6a', glow: '#bfa042', bgTint: 'rgba(216,190,106,0.24)', valueMult: 55.0, dropWeight: 3.6, metalness: 0.92, emissiveIntensity: 0.72 },
  { id: 'divine', name: 'Divine', tier: 10, color: '#7be3ff', glow: '#38bdf8', bgTint: 'rgba(123,227,255,0.24)', valueMult: 100.0, dropWeight: 1.4, metalness: 0.98, emissiveIntensity: 0.95 },
];

export const RARITY_MAP: Record<RarityId, RarityDef> = Object.fromEntries(
  RARITIES.map((r) => [r.id, r]),
) as Record<RarityId, RarityDef>;

export const CONDITIONS: ConditionDef[] = [
  { id: 'damaged', name: 'Damaged', valueMult: 0.55, wearRoughness: 0.92, color: '#c96f53' },
  { id: 'worn', name: 'Worn', valueMult: 0.8, wearRoughness: 0.76, color: '#c9a66b' },
  { id: 'preserved', name: 'Preserved', valueMult: 1.0, wearRoughness: 0.58, color: '#a8b89b' },
  { id: 'excellent', name: 'Excellent', valueMult: 1.32, wearRoughness: 0.36, color: '#58b4a4' },
  { id: 'pristine', name: 'Pristine', valueMult: 1.75, wearRoughness: 0.16, color: '#f0cf7b' },
];

export const CONDITION_MAP: Record<ConditionId, ConditionDef> = Object.fromEntries(
  CONDITIONS.map((c) => [c.id, c]),
) as Record<ConditionId, ConditionDef>;

export const BACKPACK_TIERS = [
  { tier: 1, name: 'Canvas Satchel', maxWeightKg: 30, gridCols: 6, gridRows: 4, price: 0 },
  { tier: 2, name: 'Expedition Pack', maxWeightKg: 60, gridCols: 8, gridRows: 5, price: 450 },
  { tier: 3, name: 'Caravan Frame Pack', maxWeightKg: 110, gridCols: 9, gridRows: 6, price: 1400 },
  { tier: 4, name: 'Royal Relic Chestpack', maxWeightKg: 190, gridCols: 10, gridRows: 7, price: 3600 },
] as const;

export const TOOLS = [
  { id: 'shovel', name: 'Archaeology Shovel', key: '1', price: 0, digPower: 1.0, description: 'Excavate sand mounds and burial pits.' },
  { id: 'brush', name: 'Fine Relic Brush', key: '2', price: 0, digPower: 0.7, description: 'Clean delicate artifacts for higher condition.' },
  { id: 'detector', name: 'Metal Detector', key: '3', price: 0, digPower: 0.0, description: 'Audio and pulse ping near buried relics.' },
  { id: 'scanner', name: 'Ground Scanner', key: '4', price: 320, digPower: 0.0, description: 'Reveals artifact depth, rarity hint, and hidden tombs.' },
  { id: 'hammer', name: 'Builder Mallet', key: '5', price: 0, digPower: 0.0, description: 'Place, rotate, and upgrade base structures and props.' },
  { id: 'watering_can', name: 'Copper Watering Can', key: '6', price: 90, digPower: 0.0, description: 'Irrigate farm plots and hydrate animal troughs.' },
  { id: 'saber', name: 'Desert Expedition Blade', key: '7', price: 240, digPower: 0.0, description: 'Self-defense weapon against nighttime pirates.' },
  { id: 'storm_breaker', name: 'Epic Storm Breaker', key: '8', price: 5000, digPower: 0.0, description: 'Legendary siege device. Breaches reinforced raid doors in 5-6 minutes.' },
] as const;

export const CONSUMABLES = [
  { id: 'bread', name: 'Flatbread Ration', price: 22, hunger: 32, thirst: 0, health: 8, weightKg: 0.3 },
  { id: 'dates_pack', name: 'Oasis Dates', price: 30, hunger: 26, thirst: 10, health: 14, weightKg: 0.25 },
  { id: 'waterskin', name: 'Fresh Waterskin', price: 18, hunger: 0, thirst: 45, health: 6, weightKg: 0.5 },
  { id: 'herbal_tea', name: 'Spiced Mint Tea', price: 38, hunger: 5, thirst: 35, health: 20, weightKg: 0.3 },
  { id: 'med_salve', name: 'Desert Balm', price: 75, hunger: 0, thirst: 0, health: 55, weightKg: 0.2 },
  { id: 'compost', name: 'Rich Oasis Compost', price: 28, hunger: 0, thirst: 0, health: 0, weightKg: 1.0 },
  { id: 'teleport_cell', name: 'Aether Energy Cell', price: 95, hunger: 0, thirst: 0, health: 0, weightKg: 0.4 },
  { id: 'animal_feed', name: 'Mixed Grain Feed', price: 24, hunger: 0, thirst: 0, health: 0, weightKg: 1.2 },
] as const;

export const ARTIFACT_TEMPLATES: Record<ArtifactCategory, { names: string[]; minCm: number; maxCm: number; baseKg: number; baseVal: number; eras: string[] }> = {
  pottery: {
    names: ['Painted Amphora', 'Terracotta Oil Lamp', 'Canopic Vessel', 'Lotus Goblet', 'Caravan Water Jar', 'Sealed Wine Krater'],
    minCm: 16, maxCm: 120, baseKg: 2.2, baseVal: 65,
    eras: ['First Dynasty', 'Bronze Age', 'Old Kingdom', 'Ptolemaic Era'],
  },
  coin: {
    names: ['Solar Drachma', 'Imperial Dinar', 'Scarab Denarius', 'Obsidian Obol', 'Twin-Sphinx Stater', 'Sun-King Aureus'],
    minCm: 2.5, maxCm: 9, baseKg: 0.12, baseVal: 85,
    eras: ['Imperial Reign', 'Golden Trade Era', 'Third Dynasty', 'Lost Caliphate'],
  },
  statue: {
    names: ['Jackal Guardian Bust', 'Sun Priestess Idol', 'Sandstone Falcon', 'Bronze Scarab Colossal', 'Scribe Figurine', 'Lioness Relief'],
    minCm: 24, maxCm: 185, baseKg: 7.5, baseVal: 180,
    eras: ['Middle Kingdom', 'Sunken Epoch', 'High Temple Era', 'Ancient Kingdom'],
  },
  amulet: {
    names: ['Eye of Horizons', 'Lapis Ankh Charm', 'Turquoise Falcon Seal', 'Moonstone Scarab', 'Amber Dune Talisman', 'Astral Key Pendant'],
    minCm: 4, maxCm: 16, baseKg: 0.18, baseVal: 130,
    eras: ['Mystic Dynasty', 'Obsidian Age', 'Star-Seer Era', 'Early Kingdom'],
  },
  fossil: {
    names: ['Dune Leviathan Tooth', 'Ambered Scarab', 'Ancient Palm Frond', 'Desert Wyrm Vertebra', 'Petrified Nautilus', 'Titan Claw Cast'],
    minCm: 12, maxCm: 160, baseKg: 4.8, baseVal: 115,
    eras: ['Permian Sea', 'Pre-Sand Epoch', 'Cretaceous Basin', 'Early Miocene'],
  },
  weapon: {
    names: ['Ceremonial Khopesh', 'Gilded Spearhead', 'Bronze Composite Bow', 'Pharaoh Dagger Hilt', 'Engraved Halberd Blade', 'Obsidian Ritual Axe'],
    minCm: 28, maxCm: 145, baseKg: 2.6, baseVal: 165,
    eras: ['Chariot Wars', 'Iron Frontier', 'Citadel Era', 'Red Canyon Siege'],
  },
  jewellery: {
    names: ['Royal Electrum Torque', 'Carnelian Signet Ring', 'Emerald Oasis Diadem', 'Gold Filigree Bracelet', 'Pearl Collar Necklace', 'Sapphire Earring Pair'],
    minCm: 3.5, maxCm: 34, baseKg: 0.25, baseVal: 210,
    eras: ['Royal Court', 'Saffron Dynasty', 'Queen Nefret Reign', 'Crown Era'],
  },
  relic: {
    names: ['Astral Compass Sphere', 'Encoded Star Tablet', 'Resonating Sun Prism', 'Cipher Obelisk Core', 'Aether Conduit Seal', 'Whispering Crown Fragment'],
    minCm: 15, maxCm: 110, baseKg: 3.9, baseVal: 280,
    eras: ['Before Memory', 'First Starfall', 'Lost Civilization', 'Origin Epoch'],
  },
};

/** Helper to construct compact, distinct building entries summing to EXACTLY 70 types */
function makeBuilding(
  id: string,
  name: string,
  category: BuildingCategory,
  tier: 1 | 2 | 3 | 4,
  w: number,
  h: number,
  d: number,
  costGold: number,
  durability: number,
  material: BuildingTypeDef['material'],
  extra: Partial<BuildingTypeDef> = {},
): BuildingTypeDef {
  return {
    id,
    name,
    category,
    tier,
    width: w,
    height: h,
    depth: d,
    costGold,
    durability,
    material,
    solid: true,
    description: `${name} (${w}x${d}x${h}m, ${material})`,
    ...extra,
  };
}

/** EXACTLY 70 Functional Building Types across Tiers 1-4 */
export const BUILDING_TYPES: BuildingTypeDef[] = [
  // Foundations (6)
  makeBuilding('fnd_wood', 'Timber Camp Foundation', 'foundation', 1, 4, 0.45, 4, 30, 150, 'wood', { isFloor: true, upgradeTo: 'fnd_mud' }),
  makeBuilding('fnd_mud', 'Mudbrick Foundation', 'foundation', 1, 4, 0.5, 4, 50, 260, 'mudbrick', { isFloor: true, upgradeTo: 'fnd_sand' }),
  makeBuilding('fnd_sand', 'Sandstone Foundation', 'foundation', 2, 4, 0.55, 4, 85, 480, 'sandstone', { isFloor: true, upgradeTo: 'fnd_reinf' }),
  makeBuilding('fnd_reinf', 'Reinforced Stone Foundation', 'foundation', 3, 4, 0.65, 4, 150, 900, 'reinforced', { isFloor: true, upgradeTo: 'fnd_marble' }),
  makeBuilding('fnd_marble', 'Royal Marble Foundation', 'foundation', 4, 4, 0.7, 4, 260, 1500, 'marble', { isFloor: true }),
  makeBuilding('fnd_hex', 'Courtyard Plaza Slab', 'foundation', 2, 6, 0.4, 6, 120, 420, 'sandstone', { isFloor: true }),

  // Floors (4)
  makeBuilding('flr_wood', 'Cedar Plank Floor', 'foundation', 1, 4, 0.25, 4, 22, 120, 'wood', { isFloor: true }),
  makeBuilding('flr_tile', 'Mosaic Tile Floor', 'foundation', 2, 4, 0.25, 4, 48, 280, 'sandstone', { isFloor: true }),
  makeBuilding('flr_reinf', 'Ironclad Vault Floor', 'foundation', 3, 4, 0.35, 4, 110, 820, 'reinforced', { isFloor: true }),
  makeBuilding('flr_marble', 'Gilded Royal Floor', 'foundation', 4, 4, 0.3, 4, 195, 1100, 'marble', { isFloor: true }),

  // Walls (8)
  makeBuilding('wl_wood', 'Timber Wall', 'wall', 1, 4, 3.2, 0.35, 24, 140, 'wood', { upgradeTo: 'wl_mud' }),
  makeBuilding('wl_mud', 'Adobe Mudbrick Wall', 'wall', 1, 4, 3.2, 0.45, 38, 250, 'mudbrick', { upgradeTo: 'wl_sand' }),
  makeBuilding('wl_sand', 'Carved Sandstone Wall', 'wall', 2, 4, 3.2, 0.5, 68, 520, 'sandstone', { upgradeTo: 'wl_reinf' }),
  makeBuilding('wl_reinf', 'Reinforced Citadel Wall', 'wall', 3, 4, 3.4, 0.65, 140, 1200, 'reinforced', { upgradeTo: 'wl_marble' }),
  makeBuilding('wl_marble', 'Imperial Marble Wall', 'wall', 4, 4, 3.6, 0.65, 240, 1800, 'marble'),
  makeBuilding('wl_low', 'Low Courtyard Wall', 'wall', 1, 4, 1.3, 0.4, 18, 180, 'sandstone'),
  makeBuilding('wl_glass', 'Glass Atrium Wall', 'wall', 3, 4, 3.2, 0.28, 95, 220, 'glass'),
  makeBuilding('wl_battlement', 'Crenellated Battlement', 'wall', 3, 4, 3.8, 0.6, 125, 950, 'reinforced'),

  // Openings: Doors, Gates, Windows (10)
  makeBuilding('dr_wood', 'Cedar Door', 'opening', 1, 1.6, 2.5, 0.28, 28, 160, 'wood', { isDoor: true, upgradeTo: 'dr_sand' }),
  makeBuilding('dr_sand', 'Banded Oak Door', 'opening', 2, 1.6, 2.5, 0.32, 62, 420, 'sandstone', { isDoor: true, upgradeTo: 'dr_reinf' }),
  makeBuilding('dr_reinf', 'Reinforced Raid Door', 'opening', 3, 1.8, 2.6, 0.45, 220, 2400, 'reinforced', { isDoor: true, upgradeTo: 'dr_vault' }),
  makeBuilding('dr_vault', 'Armored Vault Door', 'opening', 4, 2.0, 2.7, 0.55, 480, 4200, 'metal', { isDoor: true, isVault: true }),
  makeBuilding('gt_wood', 'Camp Palisade Gate', 'opening', 1, 3.6, 3.0, 0.4, 65, 280, 'wood', { isDoor: true }),
  makeBuilding('gt_fort', 'Fortress Iron Gate', 'opening', 3, 4.0, 3.6, 0.6, 310, 2800, 'reinforced', { isDoor: true }),
  makeBuilding('gt_royal', 'Royal Arch Gatehouse', 'opening', 4, 5.2, 4.6, 2.2, 640, 4000, 'marble', { isDoor: true }),
  makeBuilding('wn_arch', 'Arched Sandstone Window', 'opening', 2, 4, 3.2, 0.45, 58, 380, 'sandstone'),
  makeBuilding('wn_lattice', 'Mashrabiya Lattice Window', 'opening', 3, 4, 3.2, 0.45, 92, 460, 'wood'),
  makeBuilding('wn_glass', 'Stained Oasis Window', 'opening', 4, 4, 3.2, 0.45, 165, 520, 'glass'),

  // Roofs (5)
  makeBuilding('rf_thatch', 'Palm Thatch Roof', 'roof', 1, 4.2, 0.45, 4.2, 24, 110, 'wood', { isRoof: true }),
  makeBuilding('rf_flat', 'Flat Sandstone Roof', 'roof', 2, 4.2, 0.4, 4.2, 55, 360, 'sandstone', { isRoof: true }),
  makeBuilding('rf_dome', 'Oasis Dome Roof', 'roof', 3, 4.4, 2.1, 4.4, 145, 720, 'marble', { isRoof: true }),
  makeBuilding('rf_glass', 'Greenhouse Glass Roof', 'roof', 3, 4.2, 1.3, 4.2, 130, 260, 'glass', { isRoof: true, isGreenhouse: true }),
  makeBuilding('rf_reinf', 'Bastion Roof Slab', 'roof', 4, 4.2, 0.55, 4.2, 210, 1400, 'reinforced', { isRoof: true }),

  // Stairs, Ladders, Balconies, Bridges (6)
  makeBuilding('st_wood', 'Wooden Staircase', 'structure', 1, 2.2, 3.0, 4.0, 40, 180, 'wood', { isStairs: true }),
  makeBuilding('st_stone', 'Carved Stone Stairs', 'structure', 2, 2.4, 3.0, 4.0, 80, 520, 'sandstone', { isStairs: true }),
  makeBuilding('st_spiral', 'Royal Spiral Stair', 'structure', 4, 2.6, 3.4, 2.6, 210, 950, 'marble', { isStairs: true }),
  makeBuilding('ld_rope', 'Expedition Ladder', 'structure', 1, 0.9, 3.2, 0.25, 18, 120, 'wood', { isStairs: true }),
  makeBuilding('bl_sand', 'Sandstone Balcony', 'structure', 2, 4.0, 1.1, 1.8, 72, 340, 'sandstone', { isFloor: true }),
  makeBuilding('br_oasis', 'Desert Timber Bridge', 'structure', 2, 3.4, 0.55, 6.0, 95, 480, 'wood', { isFloor: true }),

  // Watchtowers, Houses, Villas, Mansions (8)
  makeBuilding('tw_watch', 'Timber Watchtower', 'defence', 2, 3.8, 7.2, 3.8, 220, 650, 'wood'),
  makeBuilding('tw_fort', 'Stone Bastion Tower', 'defence', 3, 4.2, 8.6, 4.2, 480, 1800, 'reinforced'),
  makeBuilding('tw_royal', 'Minaret Spire Tower', 'defence', 4, 4.4, 11.5, 4.4, 890, 2600, 'marble', { isLight: true }),
  makeBuilding('hs_starter', 'Starter Oasis Tent House', 'room', 1, 5.5, 3.6, 5.5, 160, 420, 'mudbrick'),
  makeBuilding('hs_stone', 'Sandstone Courtyard House', 'room', 2, 6.5, 4.2, 6.5, 340, 920, 'sandstone'),
  makeBuilding('hs_villa', 'Oasis Merchant Villa', 'room', 3, 8.0, 5.6, 7.5, 760, 1850, 'sandstone'),
  makeBuilding('hs_mansion', 'Royal Desert Mansion', 'room', 4, 10.0, 6.8, 9.0, 1650, 3200, 'marble'),
  makeBuilding('hs_gatehouse', 'Fortress Gatehouse', 'defence', 4, 7.5, 6.0, 4.5, 1120, 3600, 'reinforced', { isDoor: true }),

  // Specialized Rooms (10)
  makeBuilding('rm_underground', 'Underground Cellar', 'room', 2, 5.0, 3.2, 5.0, 260, 1100, 'sandstone'),
  makeBuilding('rm_secret', 'Secret Relic Chamber', 'room', 3, 4.6, 3.4, 4.6, 480, 1900, 'reinforced'),
  makeBuilding('rm_vault', 'Armored Treasury Vault', 'defence', 4, 4.8, 3.6, 4.8, 820, 4500, 'metal', { isVault: true }),
  makeBuilding('rm_warehouse', 'Cargo Warehouse', 'room', 2, 7.0, 4.4, 5.6, 310, 950, 'mudbrick'),
  makeBuilding('rm_workshop', 'Artisan Workshop', 'room', 2, 5.4, 3.8, 5.0, 290, 820, 'sandstone'),
  makeBuilding('rm_lab', 'Archaeology Laboratory', 'room', 3, 6.0, 4.0, 5.4, 540, 1200, 'marble'),
  makeBuilding('rm_kitchen', 'Spice & Hearth Kitchen', 'room', 2, 4.6, 3.4, 4.4, 210, 680, 'mudbrick'),
  makeBuilding('rm_bedroom', 'Explorer Quarters', 'room', 1, 4.4, 3.2, 4.4, 175, 520, 'wood'),
  makeBuilding('rm_bath', 'Oasis Bathhouse', 'room', 3, 4.8, 3.6, 4.8, 360, 900, 'marble'),
  makeBuilding('rm_museum', 'Artifact Trophy Museum', 'room', 4, 8.2, 5.2, 7.2, 1280, 2400, 'marble'),

  // Farming & Animal Structures (7)
  makeBuilding('fm_greenhouse', 'Botanical Greenhouse', 'farm', 3, 6.4, 4.2, 6.4, 420, 620, 'glass', { isGreenhouse: true }),
  makeBuilding('fm_farmhouse', 'Desert Farmhouse', 'farm', 2, 6.0, 4.4, 5.2, 320, 880, 'mudbrick'),
  makeBuilding('fm_barn', 'Harvest Barn', 'farm', 2, 7.2, 5.0, 6.0, 380, 980, 'wood'),
  makeBuilding('an_stable', 'Royal Horse Stable', 'farm', 3, 6.5, 4.0, 4.6, 360, 880, 'sandstone', { isShelter: true }),
  makeBuilding('an_camel', 'Camel Shade Shelter', 'farm', 2, 5.8, 3.6, 4.4, 230, 620, 'wood', { isShelter: true }),
  makeBuilding('an_coop', 'Poultry Chicken Coop', 'farm', 1, 3.2, 2.2, 2.6, 120, 260, 'wood', { isShelter: true }),
  makeBuilding('an_pen', 'Livestock Enclosure', 'farm', 1, 5.0, 1.5, 5.0, 95, 280, 'wood', { isShelter: true }),

  // Utilities & Teleport (6)
  makeBuilding('ut_watertower', 'Oasis Water Tower', 'utility', 3, 3.4, 6.6, 3.4, 340, 900, 'wood'),
  makeBuilding('ut_well', 'Deep Stone Well', 'utility', 1, 2.2, 2.4, 2.2, 110, 520, 'sandstone'),
  makeBuilding('ut_irrigation', 'Irrigation Pump Station', 'utility', 3, 3.2, 2.8, 3.2, 390, 740, 'metal'),
  makeBuilding('ut_windmill', 'Desert Windmill', 'utility', 2, 3.8, 8.2, 3.8, 320, 720, 'wood'),
  makeBuilding('ut_solar', 'Solar Aether Array', 'utility', 4, 4.2, 3.2, 3.4, 620, 840, 'metal'),
  makeBuilding('ut_teleport', 'Teleportation Platform', 'utility', 2, 3.6, 0.75, 3.6, 450, 1800, 'marble', { isFloor: true, isTeleport: true }),
  ...MODULAR_BUILDING_TYPES,
];

/** Helper to generate exactly 20 distinct props per category */
function buildCategoryProps(
  category: PropCategory,
  colorHex: string,
  accentHex: string,
  specs: Array<[string, number, number, number, number, boolean, PropTypeDef['interactive']?]>,
): PropTypeDef[] {
  return specs.map(([name, w, h, d, cost, solid, interactive], idx) => ({
    id: `prop_${category}_${String(idx + 1).padStart(2, '0')}`,
    name,
    category,
    width: w,
    height: h,
    depth: d,
    costGold: cost,
    solid,
    interactive,
    colorHex,
    accentHex,
    description: `${name} — ${category.replace('_', ' ')} asset`,
  }));
}

/** EXACTLY 200 UNIQUE BASE PROPS (10 categories × 20 each) */
export const PROP_TYPES: PropTypeDef[] = [
  // 1. Furniture (20)
  ...buildCategoryProps('furniture', '#7d5330', '#d8a64f', [
    ['Carved Cedar Bed', 1.5, 0.85, 2.1, 85, true, 'bed'],
    ['Royal Canopy Bed', 1.9, 2.3, 2.3, 210, true, 'bed'],
    ['Expedition Cot', 0.9, 0.55, 1.9, 38, true, 'bed'],
    ['Dining Table', 2.0, 0.8, 1.0, 75, true],
    ['Round Tea Table', 1.1, 0.65, 1.1, 52, true],
    ['Scribe Desk', 1.4, 0.82, 0.75, 68, true],
    ['Woven Lounge Sofa', 2.1, 0.88, 0.9, 95, true],
    ['Leather Armchair', 0.85, 0.92, 0.85, 48, true],
    ['Wooden Bench', 1.6, 0.48, 0.45, 32, true],
    ['Stool Chair', 0.45, 0.48, 0.45, 18, true],
    ['Tall Bookshelf', 1.3, 2.2, 0.45, 72, true],
    ['Map Drafting Table', 1.6, 0.92, 1.0, 110, true, 'workbench'],
    ['Gilded Mirror Stand', 0.7, 1.8, 0.4, 66, true],
    ['Wardrobe Cabinet', 1.2, 2.1, 0.6, 88, true, 'storage'],
    ['Side Nightstand', 0.5, 0.6, 0.45, 26, true],
    ['Low Floor Cushion Set', 1.6, 0.25, 1.2, 28, false],
    ['Brass Coat Rack', 0.5, 1.8, 0.5, 34, true],
    ['Display Pedestal', 0.65, 1.1, 0.65, 58, true, 'display'],
    ['Grand Banquet Table', 3.4, 0.82, 1.2, 165, true],
    ['Carved Throne Chair', 0.95, 1.55, 0.85, 240, true],
  ]),
  // 2. Decorations (20)
  ...buildCategoryProps('decorations', '#b8834b', '#2ea89c', [
    ['Persian Oasis Rug', 2.8, 0.04, 1.9, 46, false],
    ['Crimson Runner Carpet', 3.2, 0.04, 1.1, 38, false],
    ['Hanging Tapestry', 1.6, 2.1, 0.12, 54, false],
    ['Framed Oasis Painting', 1.2, 0.9, 0.08, 60, false],
    ['Glazed Ceramic Vase', 0.42, 0.85, 0.42, 34, true],
    ['Tall Amphora Pair', 0.65, 1.05, 0.4, 48, true],
    ['Marble Bust Statue', 0.55, 1.35, 0.55, 120, true],
    ['Golden Scarab Idol', 0.45, 0.7, 0.45, 145, true],
    ['Potted Date Fern', 0.55, 0.95, 0.55, 30, true],
    ['Hanging Brass Incense', 0.35, 0.6, 0.35, 42, false],
    ['Sandstone Sundial', 0.75, 1.05, 0.75, 65, true],
    ['Astral Brass Globe', 0.55, 0.95, 0.55, 88, true],
    ['Relic Trophy Case', 1.1, 1.85, 0.55, 130, true, 'display'],
    ['Ancient Wall Relief', 1.5, 1.1, 0.15, 76, false],
    ['Silk Canopy Drape', 2.6, 0.45, 2.6, 62, false],
    ['Woven Reed Basket', 0.48, 0.52, 0.48, 22, true],
    ['Calligraphy Scroll Rack', 0.7, 1.1, 0.35, 40, true],
    ['Crystal Prism Bowl', 0.45, 0.35, 0.45, 78, false],
    ['Bronze Falcon Figurine', 0.4, 0.62, 0.4, 92, true],
    ['Mosaic Wall Medallion', 1.3, 1.3, 0.12, 85, false],
  ]),
  // 3. Storage (20)
  ...buildCategoryProps('storage', '#694a2b', '#c49649', [
    ['Wooden Supply Chest', 1.0, 0.62, 0.6, 48, true, 'storage'],
    ['Iron-Bound Relic Chest', 1.1, 0.68, 0.65, 95, true, 'storage'],
    ['Armored Vault Locker', 1.1, 1.9, 0.7, 260, true, 'storage'],
    ['Sandstone Storage Crate', 0.85, 0.85, 0.85, 32, true, 'storage'],
    ['Stacked Cargo Crates', 1.2, 1.45, 0.9, 55, true, 'storage'],
    ['Sealed Clay Storage Jar', 0.55, 0.9, 0.55, 28, true, 'storage'],
    ['Oak Wine Barrel', 0.68, 0.98, 0.68, 36, true, 'storage'],
    ['Grain Storage Sack Pile', 1.1, 0.65, 0.8, 30, true, 'storage'],
    ['Artifact Archiving Shelf', 1.5, 2.0, 0.5, 110, true, 'storage'],
    ['Scroll Cylinder Cabinet', 0.95, 1.75, 0.45, 84, true, 'storage'],
    ['Tool Locker Cabinet', 1.0, 1.85, 0.5, 78, true, 'storage'],
    ['Cold Food Pantry Box', 1.1, 1.65, 0.65, 92, true, 'storage'],
    ['Gemstone Safe Box', 0.65, 0.55, 0.55, 190, true, 'storage'],
    ['Seed Sorting Rack', 1.3, 1.4, 0.45, 64, true, 'storage'],
    ['Double Warehouse Rack', 2.2, 2.2, 0.7, 130, true, 'storage'],
    ['Water Storage Cistern', 1.3, 1.35, 1.3, 115, true, 'water'],
    ['Expedition Footlocker', 0.95, 0.5, 0.52, 44, true, 'storage'],
    ['Bronze Coin Strongbox', 0.55, 0.42, 0.42, 140, true, 'storage'],
    ['Cloth Linen Hamper', 0.6, 0.72, 0.5, 26, true, 'storage'],
    ['Museum Crate Pallet', 1.6, 1.0, 1.2, 68, true, 'storage'],
  ]),
  // 4. Workshop Equipment (20)
  ...buildCategoryProps('workshop', '#4a4e54', '#d8a64f', [
    ['Master Workbench', 1.8, 0.95, 0.85, 110, true, 'workbench'],
    ['Stone Anvil Stand', 0.75, 0.88, 0.5, 95, true, 'workbench'],
    ['Desert Forge Furnace', 1.4, 1.75, 1.1, 180, true, 'workbench'],
    ['Pottery Wheel Bench', 1.0, 0.95, 0.85, 78, true, 'workbench'],
    ['Artifact Cleaning Table', 1.6, 0.92, 0.85, 125, true, 'workbench'],
    ['Microscope Lab Desk', 1.4, 1.15, 0.75, 210, true, 'workbench'],
    ['Grindstone Sharpening Wheel', 0.9, 1.05, 0.5, 65, true, 'workbench'],
    ['Wall Tool Pegboard', 1.6, 1.2, 0.14, 48, false],
    ['Metal Smelting Crucible', 0.95, 1.15, 0.95, 165, true, 'workbench'],
    ['Carpentry Sawhorse', 1.3, 0.82, 0.6, 40, true],
    ['Leather Tanning Rack', 1.4, 1.6, 0.45, 72, true],
    ['Goldsmith Jewel Bench', 1.25, 0.96, 0.7, 155, true, 'workbench'],
    ['Scanner Calibration Rig', 1.1, 1.55, 0.8, 240, true, 'workbench'],
    ['Heavy Blueprint Stand', 1.2, 1.45, 0.65, 82, true],
    ['Quenching Water Trough', 1.0, 0.72, 0.55, 42, true, 'water'],
    ['Bellows Air Pump', 0.8, 0.9, 0.6, 54, true],
    ['Stone Cutting Table', 1.7, 0.95, 1.0, 120, true, 'workbench'],
    ['Chemical Assay Rack', 1.0, 1.3, 0.45, 138, true, 'workbench'],
    ['Gearbox Repair Stand', 1.1, 1.15, 0.7, 145, true, 'workbench'],
    ['Weapon Maintenance Rack', 1.4, 1.5, 0.42, 74, true],
  ]),
  // 5. Kitchen Equipment (20)
  ...buildCategoryProps('kitchen', '#9c6244', '#c9a66b', [
    ['Clay Bread Oven', 1.3, 1.45, 1.1, 115, true, 'kitchen'],
    ['Iron Cooking Hearth', 1.4, 1.15, 0.9, 98, true, 'kitchen'],
    ['Stone Prep Counter', 1.8, 0.9, 0.75, 62, true, 'kitchen'],
    ['Copper Spice Rack', 1.1, 0.85, 0.3, 38, true],
    ['Hanging Brass Pots', 1.3, 0.65, 0.35, 44, false],
    ['Cold Stone Icebox', 0.95, 1.55, 0.75, 125, true, 'storage'],
    ['Tea Brewing Brazier', 0.65, 0.85, 0.65, 58, true, 'kitchen'],
    ['Wooden Butcher Block', 0.95, 0.88, 0.75, 50, true, 'kitchen'],
    ['Olive Oil Press', 1.0, 1.4, 0.9, 105, true, 'kitchen'],
    ['Grain Grinding Millstone', 1.0, 0.92, 1.0, 88, true, 'kitchen'],
    ['Dish Drying Shelf', 1.2, 1.65, 0.42, 52, true],
    ['Water Filter Urn', 0.55, 1.1, 0.55, 46, true, 'water'],
    ['Large Stew Cauldron', 0.85, 0.78, 0.85, 64, true, 'kitchen'],
    ['Herb Drying Bundle', 0.9, 0.65, 0.3, 24, false],
    ['Bread Basket Stand', 0.75, 0.82, 0.55, 32, true],
    ['Copper Kettle Table', 1.0, 0.82, 0.65, 48, true],
    ['Smokehouse Cabinet', 1.1, 1.85, 0.75, 130, true, 'kitchen'],
    ['Fruit Bowl Counter', 1.3, 0.9, 0.65, 56, true],
    ['Kitchen Sink Basin', 1.1, 0.92, 0.65, 78, true, 'water'],
    ['Dining Serving Cart', 1.0, 0.85, 0.55, 60, true],
  ]),
  // 6. Farming Equipment (20)
  ...buildCategoryProps('farming', '#5d7a3c', '#c9a66b', [
    ['Raised Soil Planter', 2.2, 0.42, 2.2, 42, false],
    ['Compost Bin', 1.1, 0.95, 1.1, 48, true, 'fertilizer'],
    ['Auto Sprinkler Tower', 0.55, 1.15, 0.55, 145, true, 'water'],
    ['Copper Water Pump', 0.75, 1.25, 0.65, 165, true, 'water'],
    ['Irrigation Pipe Segment', 2.6, 0.22, 0.22, 24, false],
    ['Seedling Nursery Rack', 1.5, 1.65, 0.55, 86, true],
    ['Rainwater Barrel', 0.72, 1.05, 0.72, 44, true, 'water'],
    ['Garden Tool Stand', 0.9, 1.45, 0.45, 36, true],
    ['Wheelbarrow Cart', 0.78, 0.68, 1.45, 52, true],
    ['Hay Bale Stack', 1.3, 0.85, 0.95, 28, true],
    ['Wooden Trellis Arch', 1.8, 2.35, 0.6, 60, false],
    ['Fertilizer Vat', 1.0, 1.15, 1.0, 74, true, 'fertilizer'],
    ['Scarecrow Post', 0.9, 1.95, 0.35, 30, true],
    ['Beehive Apiary Box', 0.75, 0.92, 0.75, 92, true],
    ['Harvest Crate Stack', 1.1, 0.95, 0.8, 38, true, 'storage'],
    ['Greenhouse Heater', 0.65, 1.1, 0.65, 120, true, 'light'],
    ['Date Sorting Table', 1.8, 0.88, 0.85, 68, true],
    ['Sun Shade Sail', 3.4, 2.6, 3.4, 90, false],
    ['Irrigation Valve Hub', 0.8, 0.95, 0.8, 110, true, 'water'],
    ['Silo Grain Hopper', 1.8, 2.8, 1.8, 210, true, 'storage'],
  ]),
  // 7. Animal Equipment (20)
  ...buildCategoryProps('animal', '#8f693e', '#5a8f64', [
    ['Wooden Feed Trough', 1.9, 0.58, 0.65, 42, true],
    ['Stone Water Trough', 1.8, 0.56, 0.65, 48, true, 'water'],
    ['Camel Hitching Post', 0.35, 1.25, 0.35, 28, true],
    ['Horse Saddle Rack', 0.9, 1.15, 0.55, 54, true],
    ['Straw Bedding Mat', 2.0, 0.14, 1.5, 22, false],
    ['Chicken Nesting Box', 1.2, 0.85, 0.55, 46, true],
    ['Automatic Feeder Tower', 0.85, 1.55, 0.85, 130, true],
    ['Grooming Brush Station', 0.75, 1.1, 0.45, 38, true],
    ['Milking Stool & Pail', 0.65, 0.55, 0.55, 32, true],
    ['Wool Shearing Table', 1.4, 0.85, 0.85, 76, true],
    ['Animal Medicine Chest', 0.7, 0.95, 0.4, 88, true, 'storage'],
    ['Salt Lick Pedestal', 0.5, 0.75, 0.5, 26, true],
    ['Caravan Harness Hook', 0.8, 1.35, 0.3, 30, true],
    ['Shade Canopy Frame', 3.2, 2.6, 2.4, 85, false],
    ['Egg Collection Crate', 0.65, 0.48, 0.5, 28, true, 'storage'],
    ['Duck Pond Basin', 2.2, 0.28, 1.8, 95, false, 'water'],
    ['Rabbit Hutch Box', 1.3, 1.05, 0.65, 62, true],
    ['Breeding Bell Arch', 1.8, 2.1, 0.4, 72, false],
    ['Hay Feeder Rack', 1.2, 1.25, 0.6, 48, true],
    ['Barn Lantern Post', 0.35, 2.2, 0.35, 40, true, 'light'],
  ]),
  // 8. Lighting (20)
  ...buildCategoryProps('lighting', '#c9933b', '#ffe082', [
    ['Brass Oil Lantern', 0.32, 0.48, 0.32, 24, false, 'light'],
    ['Standing Oasis Torch', 0.35, 2.0, 0.35, 32, true, 'light'],
    ['Iron Fire Brazier', 0.75, 1.05, 0.75, 58, true, 'light'],
    ['Wall Sconce Lamp', 0.28, 0.45, 0.28, 26, false, 'light'],
    ['Grand Palace Chandelier', 1.5, 1.2, 1.5, 185, false, 'light'],
    ['Sandstone Street Lamp', 0.45, 2.9, 0.45, 78, true, 'light'],
    ['Glass Prism Floor Lamp', 0.45, 1.65, 0.45, 68, true, 'light'],
    ['String Festival Lights', 3.2, 0.3, 0.2, 42, false, 'light'],
    ['Blue Aether Beacon', 0.55, 1.8, 0.55, 210, true, 'light'],
    ['Hanging Mosque Lantern', 0.42, 0.72, 0.42, 64, false, 'light'],
    ['Copper Candle Cluster', 0.45, 0.38, 0.45, 28, false, 'light'],
    ['Courtyard Fire Pit', 1.3, 0.55, 1.3, 84, true, 'light'],
    ['Solar Garden Bollar', 0.25, 0.85, 0.25, 54, true, 'light'],
    ['Minaret Floodlight', 0.6, 1.4, 0.6, 130, true, 'light'],
    ['Bedside Alabaster Lamp', 0.3, 0.46, 0.3, 36, false, 'light'],
    ['Gate Pillar Brazier', 0.65, 1.2, 0.65, 72, true, 'light'],
    ['Tri-Arm Candelabra', 0.55, 1.45, 0.55, 66, true, 'light'],
    ['Starry Paper Lantern', 0.45, 0.6, 0.45, 22, false, 'light'],
    ['Caravan Campfire Ring', 1.1, 0.38, 1.1, 35, false, 'light'],
    ['Museum Display Spotlight', 0.45, 1.75, 0.45, 92, true, 'light'],
  ]),
  // 9. Defence and Utility (20)
  ...buildCategoryProps('defence_utility', '#3c434d', '#38bdf8', [
    ['Security Alarm Siren', 0.45, 1.4, 0.45, 145, true, 'alarm'],
    ['Surveillance Camera Mast', 0.4, 2.8, 0.4, 175, true, 'camera'],
    ['Red Warning Light Pole', 0.38, 2.4, 0.38, 110, true, 'light'],
    ['Personal Teleport Pad', 1.8, 0.42, 1.8, 380, false, 'teleport'],
    ['Energy Capacitor Core', 0.9, 1.55, 0.9, 260, true, 'teleport'],
    ['Wooden Barricade', 2.4, 1.15, 0.55, 55, true],
    ['Iron Spike Barrier', 2.2, 1.2, 0.65, 95, true],
    ['Sandbag Bunker Wall', 2.4, 1.05, 0.8, 65, true],
    ['Sentry Guard Post', 1.6, 2.4, 1.6, 180, true],
    ['Signal Bell Tower', 0.9, 2.6, 0.9, 125, true, 'alarm'],
    ['Weather Barometer Post', 0.55, 1.8, 0.55, 88, true],
    ['Compass Pedestal', 0.65, 1.25, 0.65, 92, true],
    ['Armored Door Brace', 1.2, 1.1, 0.35, 140, true],
    ['Solar Battery Bank', 1.1, 1.25, 0.75, 220, true],
    ['Emergency Supply Box', 0.9, 0.7, 0.6, 115, true, 'storage'],
    ['Floodlight Sentry Mast', 0.55, 3.2, 0.55, 165, true, 'light'],
    ['Perimeter Motion Beacon', 0.35, 1.2, 0.35, 130, true, 'alarm'],
    ['Reinforced Steel Hatch', 1.6, 0.25, 1.6, 195, true],
    ['Radio Relay Antenna', 0.6, 3.6, 0.6, 240, true, 'camera'],
    ['Anti-Raid Shield Pylon', 0.8, 2.2, 0.8, 420, true, 'alarm'],
  ]),
  // 10. Outdoor Decorations (20)
  ...buildCategoryProps('outdoor', '#c7a46c', '#2ea89c', [
    ['Marble Oasis Fountain', 2.4, 1.7, 2.4, 210, true, 'water'],
    ['Date Palm Planter', 1.1, 3.4, 1.1, 88, true],
    ['Carved Obelisk Marker', 0.85, 3.2, 0.85, 140, true],
    ['Sandstone Garden Bench', 1.9, 0.55, 0.6, 48, true],
    ['Caravan Banner Flag', 0.45, 3.1, 0.45, 38, false],
    ['Stone Pathway Slab', 1.6, 0.08, 1.6, 18, false],
    ['Desert Cactus Planter', 0.65, 1.15, 0.65, 32, true],
    ['Wooden Market Awning', 3.0, 2.7, 2.0, 95, false],
    ['Courtyard Pergola', 3.4, 2.8, 3.4, 155, false],
    ['Painted Direction Sign', 0.85, 1.9, 0.25, 28, true],
    ['Stone Pillar Urn', 0.65, 1.4, 0.65, 62, true],
    ['Reflecting Water Basin', 2.6, 0.42, 1.6, 145, true, 'water'],
    ['Ruined Arch Ornament', 2.8, 3.2, 0.8, 130, true],
    ['Carved Lion Statue', 0.85, 1.25, 1.6, 185, true],
    ['Oasis Birdbath', 0.72, 1.05, 0.72, 46, true],
    ['Hanging Flower Basket', 0.45, 0.55, 0.45, 30, false],
    ['Expedition Map Board', 1.6, 1.85, 0.35, 72, true],
    ['Decorative Fence Rail', 2.8, 1.0, 0.22, 34, true],
    ['Sandstone Brazier Column', 0.68, 2.2, 0.68, 92, true, 'light'],
    ['Tiled Courtyard Table', 1.4, 0.82, 1.4, 78, true],
  ]),
];

export const BUILDING_MAP: Record<string, BuildingTypeDef> = Object.fromEntries(
  BUILDING_TYPES.map((b) => [b.id, b]),
);

export const PROP_MAP: Record<string, PropTypeDef> = Object.fromEntries(
  PROP_TYPES.map((p) => [p.id, p]),
);

/** Exactly 15 Farm Crops */
export const CROPS: CropDef[] = [
  { id: 'wheat', name: 'Wheat', seedCost: 12, sellPrice: 24, growthSeconds: 50, waterNeed: 25, yieldMin: 2, yieldMax: 4, colorHex: '#d4b04e', accentHex: '#9e7f2b', nutrition: 18, hydration: 0 },
  { id: 'corn', name: 'Corn', seedCost: 18, sellPrice: 36, growthSeconds: 65, waterNeed: 35, yieldMin: 2, yieldMax: 3, colorHex: '#e3c044', accentHex: '#5c8f3b', nutrition: 22, hydration: 5 },
  { id: 'tomato', name: 'Tomato', seedCost: 22, sellPrice: 44, growthSeconds: 60, waterNeed: 40, yieldMin: 3, yieldMax: 5, colorHex: '#d4483b', accentHex: '#4f7d38', nutrition: 14, hydration: 18 },
  { id: 'potato', name: 'Potato', seedCost: 16, sellPrice: 32, growthSeconds: 55, waterNeed: 28, yieldMin: 3, yieldMax: 5, colorHex: '#b38b5d', accentHex: '#638042', nutrition: 24, hydration: 0 },
  { id: 'carrot', name: 'Carrot', seedCost: 15, sellPrice: 30, growthSeconds: 48, waterNeed: 26, yieldMin: 3, yieldMax: 5, colorHex: '#de7e33', accentHex: '#4e8a3a', nutrition: 16, hydration: 8 },
  { id: 'watermelon', name: 'Watermelon', seedCost: 34, sellPrice: 78, growthSeconds: 95, waterNeed: 55, yieldMin: 1, yieldMax: 3, colorHex: '#3f7d42', accentHex: '#e05a5c', nutrition: 16, hydration: 34 },
  { id: 'pumpkin', name: 'Pumpkin', seedCost: 30, sellPrice: 70, growthSeconds: 90, waterNeed: 45, yieldMin: 1, yieldMax: 2, colorHex: '#d97828', accentHex: '#4e6b34', nutrition: 26, hydration: 8 },
  { id: 'cucumber', name: 'Cucumber', seedCost: 20, sellPrice: 40, growthSeconds: 55, waterNeed: 42, yieldMin: 2, yieldMax: 4, colorHex: '#538d4e', accentHex: '#9ac97b', nutrition: 10, hydration: 26 },
  { id: 'onion', name: 'Onion', seedCost: 14, sellPrice: 28, growthSeconds: 45, waterNeed: 25, yieldMin: 3, yieldMax: 4, colorHex: '#b87687', accentHex: '#5f8544', nutrition: 14, hydration: 6 },
  { id: 'rice', name: 'Oasis Rice', seedCost: 26, sellPrice: 54, growthSeconds: 78, waterNeed: 65, yieldMin: 3, yieldMax: 5, colorHex: '#c9c297', accentHex: '#6c9c4e', nutrition: 25, hydration: 4 },
  { id: 'cotton', name: 'Desert Cotton', seedCost: 28, sellPrice: 68, growthSeconds: 82, waterNeed: 40, yieldMin: 2, yieldMax: 4, colorHex: '#ebe7de', accentHex: '#647d47', nutrition: 0, hydration: 0 },
  { id: 'sunflower', name: 'Sunflower', seedCost: 24, sellPrice: 56, growthSeconds: 70, waterNeed: 32, yieldMin: 2, yieldMax: 4, colorHex: '#f0b835', accentHex: '#543a1f', nutrition: 12, hydration: 0 },
  { id: 'strawberry', name: 'Strawberry', seedCost: 32, sellPrice: 72, growthSeconds: 68, waterNeed: 48, yieldMin: 3, yieldMax: 5, colorHex: '#d63e52', accentHex: '#4f8540', nutrition: 12, hydration: 20 },
  { id: 'grape', name: 'Oasis Grape', seedCost: 38, sellPrice: 88, growthSeconds: 105, waterNeed: 42, yieldMin: 2, yieldMax: 4, colorHex: '#7e4a8f', accentHex: '#547d3d', nutrition: 14, hydration: 22 },
  { id: 'date_palm', name: 'Date Palm', seedCost: 65, sellPrice: 145, growthSeconds: 140, waterNeed: 30, yieldMin: 2, yieldMax: 4, colorHex: '#8a572d', accentHex: '#3f7841', isTree: true, nutrition: 28, hydration: 14 },
];

export const CROP_MAP: Record<string, CropDef> = Object.fromEntries(CROPS.map((c) => [c.id, c]));

/** 10 Domestic Animals + 5 Desert Wildlife */
export const ANIMALS: AnimalDef[] = [
  // Domestic (10)
  { id: 'camel', name: 'Dromedary Camel', domestic: true, costGold: 420, productName: 'Camel Milk', productValue: 48, productSeconds: 80, speed: 3.4, scale: 1.35, colorHex: '#c49b66', accentHex: '#7d5b34', diet: 'grain' },
  { id: 'horse', name: 'Arabian Horse', domestic: true, costGold: 520, productName: 'Horsehair Bundle', productValue: 55, productSeconds: 90, speed: 5.2, scale: 1.25, colorHex: '#7d4d30', accentHex: '#301d12', diet: 'grain' },
  { id: 'donkey', name: 'Oasis Donkey', domestic: true, costGold: 260, productName: 'Pack Saddle Load', productValue: 32, productSeconds: 75, speed: 2.8, scale: 0.95, colorHex: '#8c867c', accentHex: '#57524b', diet: 'grass' },
  { id: 'cow', name: 'Desert Cow', domestic: true, costGold: 380, productName: 'Fresh Milk', productValue: 44, productSeconds: 70, speed: 2.2, scale: 1.18, colorHex: '#a36b43', accentHex: '#e6ded3', diet: 'grass' },
  { id: 'goat', name: 'Mountain Goat', domestic: true, costGold: 180, productName: 'Goat Cheese', productValue: 30, productSeconds: 60, speed: 3.0, scale: 0.78, colorHex: '#d9d1c3', accentHex: '#6b5e4c', diet: 'grass' },
  { id: 'sheep', name: 'Oasis Sheep', domestic: true, costGold: 200, productName: 'Fine Wool', productValue: 34, productSeconds: 65, speed: 2.4, scale: 0.82, colorHex: '#e8e2d5', accentHex: '#4f463a', diet: 'grass' },
  { id: 'chicken', name: 'Farm Chicken', domestic: true, costGold: 75, productName: 'Fresh Egg', productValue: 16, productSeconds: 40, speed: 2.0, scale: 0.42, colorHex: '#d9b589', accentHex: '#c94132', diet: 'grain' },
  { id: 'duck', name: 'Oasis Duck', domestic: true, costGold: 90, productName: 'Duck Egg', productValue: 20, productSeconds: 46, speed: 2.1, scale: 0.44, colorHex: '#4d7c68', accentHex: '#d98f32', diet: 'produce' },
  { id: 'rabbit', name: 'Desert Rabbit', domestic: true, costGold: 85, productName: 'Soft Pelt', productValue: 22, productSeconds: 50, speed: 3.6, scale: 0.38, colorHex: '#cfc2b0', accentHex: '#e6a5a5', diet: 'produce' },
  { id: 'turkey', name: 'Bronze Turkey', domestic: true, costGold: 115, productName: 'Bronze Feather', productValue: 26, productSeconds: 54, speed: 2.3, scale: 0.56, colorHex: '#5e3d28', accentHex: '#c9483b', diet: 'grain' },
  // Wildlife (5)
  { id: 'fox', name: 'Fennec Fox', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 4.5, scale: 0.5, colorHex: '#d6a972', accentHex: '#ede1cb', diet: 'grain' },
  { id: 'gazelle', name: 'Sand Gazelle', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 5.5, scale: 0.9, colorHex: '#c79c6d', accentHex: '#3d3024', diet: 'grass' },
  { id: 'tortoise', name: 'Desert Tortoise', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 0.7, scale: 0.45, colorHex: '#7d6c4d', accentHex: '#4a3f2d', diet: 'grass' },
  { id: 'bird', name: 'Oasis Falcon', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 7.0, scale: 0.48, colorHex: '#634832', accentHex: '#e3c79b', diet: 'grain' },
  { id: 'scorpion', name: 'Dune Scorpion', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 1.8, scale: 0.35, colorHex: '#423121', accentHex: '#8a3d24', diet: 'grain' },
  { id: 'lizard', name: 'Desert Monitor Lizard', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 3.1, scale: 0.48, colorHex: '#9d8356', accentHex: '#59482e', diet: 'grain' },
  { id: 'gecko', name: 'Sand Gecko', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 2.6, scale: 0.28, colorHex: '#d4b47e', accentHex: '#a17a47', diet: 'grain' },
  { id: 'snake', name: 'Horned Desert Viper', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 2.2, scale: 0.55, colorHex: '#b89462', accentHex: '#6e5232', diet: 'grain' },
  { id: 'eagle', name: 'Golden Steppe Eagle', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 8.5, scale: 0.72, colorHex: '#4c3624', accentHex: '#c9a368', diet: 'grain' },
  { id: 'vulture', name: 'Desert Vulture', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 7.2, scale: 0.75, colorHex: '#2f2926', accentHex: '#9e7060', diet: 'grain' },
  { id: 'owl', name: 'Pharaoh Eagle-Owl', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 6.4, scale: 0.5, colorHex: '#a88961', accentHex: '#f0dfbe', diet: 'grain' },
  { id: 'hare', name: 'Desert Hare', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 5.2, scale: 0.4, colorHex: '#c6ad8b', accentHex: '#eee3d2', diet: 'grass' },
  { id: 'rodent', name: 'Kangaroo Jerboa', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 4.1, scale: 0.22, colorHex: '#c8a97e', accentHex: '#f0e2c8', diet: 'grain' },
  { id: 'beetle', name: 'Scarab Beetle', domestic: false, costGold: 0, productName: '', productValue: 0, productSeconds: 0, speed: 1.4, scale: 0.16, colorHex: '#1c3b3d', accentHex: '#3aa397', diet: 'grain' },
];

export const ANIMAL_MAP: Record<string, AnimalDef> = Object.fromEntries(ANIMALS.map((a) => [a.id, a]));
