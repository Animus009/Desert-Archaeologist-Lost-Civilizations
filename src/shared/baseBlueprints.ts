/**
 * PRE-BUILT BASE BLUEPRINTS CATALOG (25 Unique Designs + 12 Base Upgrades)
 * Pure shared data & helpers (zero Three.js imports) used by client UI,
 * procedural 3D builder, collision validator, save system, and server.
 */

export type BaseSizeCategory = 'small' | 'medium' | 'large' | 'premium';

export type BaseMaterialStyleId = 'sandstone' | 'mud_brick' | 'timber_cedar' | 'limestone' | 'royal_marble' | 'obsidian_stone';

export interface BaseMaterialStyle {
  id: BaseMaterialStyleId;
  name: string;
  wallHex: string;
  trimHex: string;
  roofHex: string;
  floorHex: string;
  accentHex: string;
  costDeltaMult: number;
}

export const BASE_MATERIAL_STYLES: BaseMaterialStyle[] = [
  { id: 'sandstone', name: 'Desert Sandstone', wallHex: '#c8a16b', trimHex: '#9e7644', roofHex: '#b38953', floorHex: '#d9bc8e', accentHex: '#d8a64f', costDeltaMult: 1.0 },
  { id: 'mud_brick', name: 'Sun-Baked Mud Brick', wallHex: '#a87d52', trimHex: '#7d5a38', roofHex: '#8d6641', floorHex: '#b99368', accentHex: '#c9934c', costDeltaMult: 0.9 },
  { id: 'timber_cedar', name: 'Explorer Cedar Timber', wallHex: '#8b5e3c', trimHex: '#5c3b24', roofHex: '#6c462b', floorHex: '#a5754e', accentHex: '#e0b354', costDeltaMult: 1.05 },
  { id: 'limestone', name: 'Pale Limestone', wallHex: '#d5cbb5', trimHex: '#a89d86', roofHex: '#c2b69c', floorHex: '#e2dac8', accentHex: '#2ea89c', costDeltaMult: 1.15 },
  { id: 'royal_marble', name: 'Gilded Royal Marble', wallHex: '#e5dfd1', trimHex: '#c79c43', roofHex: '#d8cfb9', floorHex: '#ece7db', accentHex: '#f5c542', costDeltaMult: 1.4 },
  { id: 'obsidian_stone', name: 'Basalt & Brass Fortress', wallHex: '#4f4c49', trimHex: '#b99142', roofHex: '#3b3836', floorHex: '#6a6560', accentHex: '#e5b864', costDeltaMult: 1.3 },
];

export const BASE_MATERIAL_MAP: Record<BaseMaterialStyleId, BaseMaterialStyle> = Object.fromEntries(
  BASE_MATERIAL_STYLES.map((m) => [m.id, m]),
) as Record<BaseMaterialStyleId, BaseMaterialStyle>;

export type BaseUpgradeId =
  | 'bigger_storage'
  | 'additional_bedroom'
  | 'research_lab'
  | 'artifact_museum'
  | 'workshop'
  | 'vehicle_garage'
  | 'camel_stable'
  | 'water_storage'
  | 'observation_tower'
  | 'defensive_perimeter'
  | 'additional_courtyard'
  | 'garden_area';

export interface BaseUpgradeDef {
  id: BaseUpgradeId;
  name: string;
  costGold: number;
  description: string;
  statBonus: string;
  accentHex: string;
}

export const BASE_UPGRADES: BaseUpgradeDef[] = [
  { id: 'bigger_storage', name: 'Bigger Storage Vault', costGold: 220, description: 'Adds reinforced sandstone storage chests and cargo shelving.', statBonus: '+40 Storage Slots', accentHex: '#d8a64f' },
  { id: 'additional_bedroom', name: 'Additional Bedroom Wing', costGold: 260, description: 'Extends a shaded sleeping quarter with linen beds and lantern.', statBonus: '+100% Rest Recovery', accentHex: '#e2b878' },
  { id: 'research_lab', name: 'Archaeology Research Lab', costGold: 420, description: 'Installs cataloging benches, magnifying stands, and relic racks.', statBonus: '+20% Relic XP', accentHex: '#38bdf8' },
  { id: 'artifact_museum', name: 'Artifact Museum Hall', costGold: 540, description: 'Displays recovered relics on illuminated marble pedestals.', statBonus: '+15% Passive Income', accentHex: '#f5c542' },
  { id: 'workshop', name: 'Crafting & Repair Workshop', costGold: 320, description: 'Adds anvil, tool bench, and repair station for field gear.', statBonus: '-25% Repair Cost', accentHex: '#fb923c' },
  { id: 'vehicle_garage', name: 'Covered Vehicle Bay', costGold: 480, description: 'Constructs a shaded timber-roof garage bay beside the base.', statBonus: 'Vehicle Parking & Shield', accentHex: '#94a3b8' },
  { id: 'camel_stable', name: 'Camel & Mount Stable', costGold: 360, description: 'Fenced watering pen with hay troughs for camels and horses.', statBonus: '+2 Mount Slots', accentHex: '#c8a260' },
  { id: 'water_storage', name: 'Cistern & Water Tower', costGold: 280, description: 'Elevated terracotta cistern storing cool spring water reserves.', statBonus: '+100% Water Reserve', accentHex: '#0ea5e9' },
  { id: 'observation_tower', name: 'Watch & Observation Tower', costGold: 440, description: 'Tall rooftop lookout tower with panoramic desert visibility.', statBonus: '+45% Scout Radius', accentHex: '#a3b8cc' },
  { id: 'defensive_perimeter', name: 'Fortified Perimeter Wall', costGold: 520, description: 'Crenelated outer sandstone wall & corner braziers.', statBonus: '+350 Base Defense', accentHex: '#c8734f' },
  { id: 'additional_courtyard', name: 'Shaded Inner Courtyard', costGold: 310, description: 'Columned stone terrace with woven awning and seating cushions.', statBonus: '+Heat Shade Bonus', accentHex: '#2ea89c' },
  { id: 'garden_area', name: 'Oasis Garden Terrace', costGold: 290, description: 'Irrigated planter beds with palms, shrubs, and flowering herbs.', statBonus: '+Food & Morale', accentHex: '#4ade80' },
];

export const BASE_UPGRADE_MAP: Record<BaseUpgradeId, BaseUpgradeDef> = Object.fromEntries(
  BASE_UPGRADES.map((u) => [u.id, u]),
) as Record<BaseUpgradeId, BaseUpgradeDef>;

export interface BaseBlueprintDef {
  id: string;
  name: string;
  category: BaseSizeCategory;
  width: number;
  depth: number;
  wallHeight: number;
  floors: 1 | 2 | 3;
  adventureCost: number;
  unlockLevel: number;
  defaultMaterial: BaseMaterialStyleId;
  styleTag: string;
  terrainRule: string;
  maxSlope: number;
  materials: Array<{ label: string; amount: number }>;
  rooms: string[];
  facilities: string[];
  hasCourtyard: boolean;
  hasTower: boolean;
  hasVehicleBay: boolean;
  hasCamelPen: boolean;
  hasGarden: boolean;
  hasTentCanopy: boolean;
  hasDome: boolean;
  hasPerimeterWall: boolean;
  doorWidth: number;
  description: string;
}

/** EXACTLY 25 Unique Pre-Built Base Blueprints: 6 Small · 8 Medium · 6 Large · 5 Premium */
export const PREBUILT_BASE_BLUEPRINTS: BaseBlueprintDef[] = [
  // ── SMALL BASES (6) ──
  {
    id: 'bp_survival_shelter', name: 'Small Desert Survival Shelter', category: 'small',
    width: 6, depth: 5, wallHeight: 2.9, floors: 1, adventureCost: 180, unlockLevel: 1,
    defaultMaterial: 'mud_brick', styleTag: 'Shelter', terrainRule: 'Flat or gently sloped sand', maxSlope: 1.6,
    materials: [{ label: 'Mud Brick', amount: 24 }, { label: 'Timber', amount: 8 }],
    rooms: ['Sleeping Alcove', 'Supply Corner'],
    facilities: ['Bedroll', 'Storage Crate', 'Water Jar', 'Lantern'],
    hasCourtyard: false, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: false, hasTentCanopy: true, hasDome: false, hasPerimeterWall: false,
    doorWidth: 1.8, description: 'Compact sun-baked survival hut with shaded awning and starter chest.',
  },
  {
    id: 'bp_wooden_cabin', name: 'Wooden Explorer Cabin', category: 'small',
    width: 7, depth: 6, wallHeight: 3.1, floors: 1, adventureCost: 260, unlockLevel: 1,
    defaultMaterial: 'timber_cedar', styleTag: 'Timber Cabin', terrainRule: 'Dry ground or foothills', maxSlope: 1.7,
    materials: [{ label: 'Cedar Timber', amount: 36 }, { label: 'Sandstone', amount: 12 }],
    rooms: ['Main Cabin Room', 'Front Porch'],
    facilities: ['Explorer Bed', 'Map Desk', 'Storage Chest', 'Wall Torch'],
    hasCourtyard: false, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: false, hasTentCanopy: false, hasDome: false, hasPerimeterWall: false,
    doorWidth: 1.9, description: 'Warm cedar cabin featuring a timber porch and desk for field charts.',
  },
  {
    id: 'bp_small_sandstone_house', name: 'Small Sandstone House', category: 'small',
    width: 7, depth: 7, wallHeight: 3.2, floors: 1, adventureCost: 310, unlockLevel: 1,
    defaultMaterial: 'sandstone', styleTag: 'Sandstone Home', terrainRule: 'Flat desert plains', maxSlope: 1.5,
    materials: [{ label: 'Sandstone', amount: 40 }, { label: 'Plaster', amount: 14 }],
    rooms: ['Living Quarters', 'Pantry'],
    facilities: ['Bed', 'Cooking Hearth', 'Shelves', 'Water Amphora'],
    hasCourtyard: false, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: false, hasTentCanopy: false, hasDome: false, hasPerimeterWall: false,
    doorWidth: 2.0, description: 'Classic single-storey desert home built to stay cool at midday.',
  },
  {
    id: 'bp_nomad_tent_camp', name: 'Desert Nomad Tent Camp', category: 'small',
    width: 9, depth: 8, wallHeight: 2.8, floors: 1, adventureCost: 220, unlockLevel: 1,
    defaultMaterial: 'mud_brick', styleTag: 'Nomad Camp', terrainRule: 'Open sand dunes or plains', maxSlope: 1.8,
    materials: [{ label: 'Woven Canvas', amount: 28 }, { label: 'Poles', amount: 12 }],
    rooms: ['Main Canopy', 'Sleeping Tent'],
    facilities: ['Campfire Pit', 'Woven Rugs', 'Supply Chest', 'Water Skins'],
    hasCourtyard: true, hasTower: false, hasVehicleBay: false, hasCamelPen: true, hasGarden: false, hasTentCanopy: true, hasDome: false, hasPerimeterWall: false,
    doorWidth: 2.6, description: 'Airy nomad encampment with woven roof, campfire circle, and small camel tether.',
  },
  {
    id: 'bp_basic_arch_hut', name: 'Basic Archaeologist Hut', category: 'small',
    width: 7, depth: 6, wallHeight: 3.0, floors: 1, adventureCost: 290, unlockLevel: 2,
    defaultMaterial: 'sandstone', styleTag: 'Field Outpost', terrainRule: 'Flat sand near ruins', maxSlope: 1.5,
    materials: [{ label: 'Sandstone', amount: 30 }, { label: 'Canvas', amount: 10 }, { label: 'Timber', amount: 12 }],
    rooms: ['Field Desk', 'Bunk Corner'],
    facilities: ['Artifact Bench', 'Relic Shelves', 'Cot', 'Oil Lamp'],
    hasCourtyard: false, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: false, hasTentCanopy: true, hasDome: false, hasPerimeterWall: false,
    doorWidth: 1.9, description: 'Purpose-built excavation shelter with dedicated brush & relic catalog desk.',
  },
  {
    id: 'bp_small_mud_shelter', name: 'Small Mud-Brick Shelter', category: 'small',
    width: 6, depth: 6, wallHeight: 2.8, floors: 1, adventureCost: 160, unlockLevel: 1,
    defaultMaterial: 'mud_brick', styleTag: 'Mud Brick', terrainRule: 'Flat plains', maxSlope: 1.6,
    materials: [{ label: 'Mud Brick', amount: 22 }, { label: 'Reeds', amount: 10 }],
    rooms: ['Single Vaulted Room'],
    facilities: ['Sleeping Mat', 'Clay Water Storage', 'Crate'],
    hasCourtyard: false, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: false, hasTentCanopy: false, hasDome: true, hasPerimeterWall: false,
    doorWidth: 1.8, description: 'Minimalist domed mud-brick dome offering reliable storm protection.',
  },

  // ── MEDIUM BASES (8) ──
  {
    id: 'bp_desert_explorer_house', name: 'Desert Explorer House', category: 'medium',
    width: 11, depth: 9, wallHeight: 3.5, floors: 1, adventureCost: 620, unlockLevel: 2,
    defaultMaterial: 'sandstone', styleTag: 'Residence', terrainRule: 'Flat desert terrain', maxSlope: 1.5,
    materials: [{ label: 'Sandstone', amount: 75 }, { label: 'Timber', amount: 24 }],
    rooms: ['Main Hall', 'Bedroom', 'Storage Room', 'Shaded Veranda'],
    facilities: ['Double Bed', 'Crafting Desk', 'Storage Chests', 'Cooking Stove', 'Lanterns'],
    hasCourtyard: true, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: false, hasTentCanopy: true, hasDome: false, hasPerimeterWall: false,
    doorWidth: 2.2, description: 'Spacious single-floor desert residence with shaded colonnade veranda.',
  },
  {
    id: 'bp_sandstone_exp_base', name: 'Sandstone Expedition Base', category: 'medium',
    width: 13, depth: 11, wallHeight: 3.6, floors: 1, adventureCost: 840, unlockLevel: 3,
    defaultMaterial: 'sandstone', styleTag: 'Expedition', terrainRule: 'Flat sand or gravel plain', maxSlope: 1.5,
    materials: [{ label: 'Sandstone', amount: 105 }, { label: 'Iron Fittings', amount: 18 }],
    rooms: ['Command Room', 'Bunkroom', 'Storage Depot', 'Supply Yard'],
    facilities: ['Research Table', 'Multiple Chests', 'Water Cistern', 'Camel Pen', 'Braziers'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: false, hasCamelPen: true, hasGarden: false, hasTentCanopy: false, hasDome: false, hasPerimeterWall: true,
    doorWidth: 2.4, description: 'Fortified expedition hub featuring watch corner, camel tether, and walled yard.',
  },
  {
    id: 'bp_two_storey_house', name: 'Two-Storey Desert House', category: 'medium',
    width: 10, depth: 9, wallHeight: 3.4, floors: 2, adventureCost: 920, unlockLevel: 3,
    defaultMaterial: 'limestone', styleTag: 'Townhouse', terrainRule: 'Flat or gentle terrain', maxSlope: 1.4,
    materials: [{ label: 'Limestone', amount: 96 }, { label: 'Cedar Timber', amount: 34 }],
    rooms: ['Ground Hall', 'Kitchen', 'Upper Bedroom', 'Rooftop Terrace'],
    facilities: ['Bed', 'Interior Stairs', 'Bookcase', 'Dining Table', 'Balcony Lanterns'],
    hasCourtyard: false, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: false, hasTentCanopy: true, hasDome: false, hasPerimeterWall: false,
    doorWidth: 2.2, description: 'Elegant two-storey townhouse with exterior stair landing and breezy terrace.',
  },
  {
    id: 'bp_mountain_cabin', name: 'Mountain Explorer Cabin', category: 'medium',
    width: 11, depth: 8, wallHeight: 3.3, floors: 1, adventureCost: 680, unlockLevel: 2,
    defaultMaterial: 'timber_cedar', styleTag: 'Alpine Timber', terrainRule: 'Foothills & valley floors', maxSlope: 1.9,
    materials: [{ label: 'Cedar Timber', amount: 82 }, { label: 'Basalt Stone', amount: 30 }],
    rooms: ['Timber Lodge', 'Gear Rack', 'Lookout Deck'],
    facilities: ['Warm Hearth', 'Bed', 'Repair Bench', 'Storage Lockers'],
    hasCourtyard: true, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: false, hasTentCanopy: false, hasDome: false, hasPerimeterWall: false,
    doorWidth: 2.1, description: 'Sturdy timber-and-stone mountain lodge designed for cool high-altitude nights.',
  },
  {
    id: 'bp_oasis_research_camp', name: 'Oasis Research Camp', category: 'medium',
    width: 13, depth: 10, wallHeight: 3.2, floors: 1, adventureCost: 780, unlockLevel: 3,
    defaultMaterial: 'limestone', styleTag: 'Research Camp', terrainRule: 'Flat oasis or meadow ground', maxSlope: 1.5,
    materials: [{ label: 'Limestone', amount: 64 }, { label: 'Canvas', amount: 28 }, { label: 'Timber', amount: 26 }],
    rooms: ['Lab Pavilion', 'Specimen Store', 'Sleeping Tent'],
    facilities: ['Research Desk', 'Water Cistern', 'Garden Planters', 'Lantern String'],
    hasCourtyard: true, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: true, hasTentCanopy: true, hasDome: false, hasPerimeterWall: false,
    doorWidth: 2.4, description: 'Sunlit field research station pairing limestone labs with shaded botanical beds.',
  },
  {
    id: 'bp_courtyard_house', name: 'Desert Courtyard House', category: 'medium',
    width: 14, depth: 12, wallHeight: 3.4, floors: 1, adventureCost: 980, unlockLevel: 4,
    defaultMaterial: 'sandstone', styleTag: 'Courtyard Villa', terrainRule: 'Wide flat desert floor', maxSlope: 1.4,
    materials: [{ label: 'Sandstone', amount: 118 }, { label: 'Tile', amount: 32 }],
    rooms: ['Central Courtyard', 'Living Wing', 'Bedroom Wing', 'Storehouse'],
    facilities: ['Fountain Basin', 'Garden Palms', 'Double Bed', 'Dining Set', 'Chests'],
    hasCourtyard: true, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: true, hasTentCanopy: false, hasDome: false, hasPerimeterWall: true,
    doorWidth: 2.5, description: 'Traditional inward-facing desert home wrapped around a cool shaded garden court.',
  },
  {
    id: 'bp_arch_workshop_base', name: 'Archaeology Workshop Base', category: 'medium',
    width: 12, depth: 10, wallHeight: 3.5, floors: 1, adventureCost: 890, unlockLevel: 3,
    defaultMaterial: 'sandstone', styleTag: 'Workshop', terrainRule: 'Flat desert terrain', maxSlope: 1.5,
    materials: [{ label: 'Sandstone', amount: 88 }, { label: 'Timber', amount: 34 }, { label: 'Iron', amount: 20 }],
    rooms: ['Restoration Hall', 'Artifact Vault', 'Covered Forge'],
    facilities: ['Workbench', 'Relic Display Rack', 'Repair Anvil', 'Vehicle Bay'],
    hasCourtyard: false, hasTower: false, hasVehicleBay: true, hasCamelPen: false, hasGarden: false, hasTentCanopy: false, hasDome: false, hasPerimeterWall: false,
    doorWidth: 2.4, description: 'Functional excavation workshop with tool restoration bench and covered cart bay.',
  },
  {
    id: 'bp_caravan_rest_house', name: 'Caravan Rest House', category: 'medium',
    width: 14, depth: 11, wallHeight: 3.4, floors: 1, adventureCost: 960, unlockLevel: 4,
    defaultMaterial: 'mud_brick', styleTag: 'Caravanserai', terrainRule: 'Flat roadside plain', maxSlope: 1.5,
    materials: [{ label: 'Mud Brick', amount: 110 }, { label: 'Timber', amount: 30 }],
    rooms: ['Traveller Hall', 'Merchant Store', 'Camel Yard'],
    facilities: ['Cooking Hearth', 'Water Trough', 'Camel Pen', 'Cargo Crates', 'Lanterns'],
    hasCourtyard: true, hasTower: false, hasVehicleBay: false, hasCamelPen: true, hasGarden: false, hasTentCanopy: true, hasDome: false, hasPerimeterWall: true,
    doorWidth: 2.6, description: 'Welcoming wayside inn built for long desert journeys and camel caravans.',
  },

  // ── LARGE BASES (6) ──
  {
    id: 'bp_large_sandstone_mansion', name: 'Large Sandstone Mansion', category: 'large',
    width: 18, depth: 15, wallHeight: 3.8, floors: 2, adventureCost: 1950, unlockLevel: 6,
    defaultMaterial: 'sandstone', styleTag: 'Mansion', terrainRule: 'Large flat desert plot', maxSlope: 1.3,
    materials: [{ label: 'Sandstone', amount: 240 }, { label: 'Limestone', amount: 80 }, { label: 'Timber', amount: 52 }],
    rooms: ['Grand Foyer', 'Dining Hall', 'Library', 'Master Suite', 'Courtyard'],
    facilities: ['Multiple Beds', 'Display Cases', 'Kitchen', 'Garden Terrace', 'Balcony'],
    hasCourtyard: true, hasTower: false, hasVehicleBay: true, hasCamelPen: false, hasGarden: true, hasTentCanopy: false, hasDome: true, hasPerimeterWall: true,
    doorWidth: 2.8, description: 'Two-storey sandstone estate featuring domed foyer, colonnade garden, and vehicle bay.',
  },
  {
    id: 'bp_research_hq', name: 'Desert Research Headquarters', category: 'large',
    width: 20, depth: 16, wallHeight: 3.8, floors: 2, adventureCost: 2350, unlockLevel: 7,
    defaultMaterial: 'limestone', styleTag: 'Headquarters', terrainRule: 'Large clear desert plain', maxSlope: 1.3,
    materials: [{ label: 'Limestone', amount: 260 }, { label: 'Iron', amount: 55 }, { label: 'Glass', amount: 42 }],
    rooms: ['Analysis Lab', 'Archive Library', 'Map Room', 'Crew Dorm', 'Roof Dome'],
    facilities: ['Research Benches', 'Vault Chests', 'Observation Dome', 'Water Tower'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: true, hasCamelPen: false, hasGarden: false, hasTentCanopy: false, hasDome: true, hasPerimeterWall: true,
    doorWidth: 2.8, description: 'Multi-wing scientific headquarters equipped with archive stacks and rooftop dome.',
  },
  {
    id: 'bp_expedition_compound', name: 'Large Expedition Compound', category: 'large',
    width: 22, depth: 18, wallHeight: 3.7, floors: 2, adventureCost: 2600, unlockLevel: 8,
    defaultMaterial: 'sandstone', styleTag: 'Compound', terrainRule: 'Wide flat expanse', maxSlope: 1.3,
    materials: [{ label: 'Sandstone', amount: 290 }, { label: 'Timber', amount: 75 }, { label: 'Iron', amount: 48 }],
    rooms: ['Operations Hub', 'Barracks', 'Armory', 'Workshop', 'Caravan Yard'],
    facilities: ['Vehicle Garage', 'Camel Stable', 'Watchtower', 'Cistern', 'Braziers'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: true, hasCamelPen: true, hasGarden: false, hasTentCanopy: true, hasDome: false, hasPerimeterWall: true,
    doorWidth: 3.0, description: 'Full-scale fortified desert base built to support extended multiplayer expeditions.',
  },
  {
    id: 'bp_mountain_valley_base', name: 'Mountain Valley Base', category: 'large',
    width: 19, depth: 15, wallHeight: 3.6, floors: 2, adventureCost: 2150, unlockLevel: 7,
    defaultMaterial: 'timber_cedar', styleTag: 'Highland Base', terrainRule: 'Mountain valley or wide plateau', maxSlope: 1.6,
    materials: [{ label: 'Cedar Timber', amount: 180 }, { label: 'Basalt', amount: 110 }],
    rooms: ['Stone Keep', 'Timber Hall', 'Lookout Deck', 'Supply Vault'],
    facilities: ['Warm Hearths', 'Watchtower', 'Garden', 'Repair Bench', 'Chests'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: false, hasCamelPen: true, hasGarden: true, hasTentCanopy: false, hasDome: false, hasPerimeterWall: true,
    doorWidth: 2.6, description: 'Terraced stone-and-cedar stronghold inspired by ancient highland citadels.',
  },
  {
    id: 'bp_oasis_mansion', name: 'Oasis Mansion', category: 'large',
    width: 20, depth: 17, wallHeight: 3.9, floors: 2, adventureCost: 2480, unlockLevel: 8,
    defaultMaterial: 'limestone', styleTag: 'Oasis Estate', terrainRule: 'Flat oasis or meadow ground', maxSlope: 1.3,
    materials: [{ label: 'Limestone', amount: 250 }, { label: 'Marble Trim', amount: 60 }, { label: 'Timber', amount: 44 }],
    rooms: ['Pool Court', 'Sun Lounge', 'Upper Suites', 'Tea Pavilion'],
    facilities: ['Reflecting Basin', 'Lush Gardens', 'Artifact Cases', 'Shaded Arcade'],
    hasCourtyard: true, hasTower: false, hasVehicleBay: false, hasCamelPen: false, hasGarden: true, hasTentCanopy: true, hasDome: true, hasPerimeterWall: true,
    doorWidth: 2.8, description: 'Tranquil oasis estate wrapping private gardens and shaded stone arcades.',
  },
  {
    id: 'bp_fortified_settlement', name: 'Fortified Desert Settlement', category: 'large',
    width: 24, depth: 20, wallHeight: 4.0, floors: 2, adventureCost: 2950, unlockLevel: 9,
    defaultMaterial: 'mud_brick', styleTag: 'Walled Town', terrainRule: 'Broad flat plain', maxSlope: 1.2,
    materials: [{ label: 'Mud Brick', amount: 310 }, { label: 'Sandstone', amount: 120 }, { label: 'Timber', amount: 68 }],
    rooms: ['Town Gatehouse', 'Keep', 'Market Row', 'Storage Depot', 'Bunkhouse'],
    facilities: ['Perimeter Walls', 'Watchtower', 'Camel Stable', 'Cistern', 'Braziers'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: true, hasCamelPen: true, hasGarden: true, hasTentCanopy: true, hasDome: false, hasPerimeterWall: true,
    doorWidth: 3.2, description: 'Self-contained walled settlement with inner market lane, keep, and watchtower.',
  },

  // ── PREMIUM BASES (5) ──
  {
    id: 'bp_royal_desert_palace', name: 'Royal Desert Palace', category: 'premium',
    width: 26, depth: 22, wallHeight: 4.4, floors: 3, adventureCost: 4800, unlockLevel: 12,
    defaultMaterial: 'royal_marble', styleTag: 'Royal Palace', terrainRule: 'Grand flat plateau', maxSlope: 1.2,
    materials: [{ label: 'Royal Marble', amount: 380 }, { label: 'Gold Trim', amount: 95 }, { label: 'Cedar', amount: 80 }],
    rooms: ['Throne Hall', 'Grand Atrium', 'Royal Suites', 'Treasure Vault', 'Roof Domes'],
    facilities: ['Reflecting Courtyard', 'Gold Lanterns', 'Museum Gallery', 'Garden Wing', 'Dual Towers'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: false, hasCamelPen: true, hasGarden: true, hasTentCanopy: false, hasDome: true, hasPerimeterWall: true,
    doorWidth: 3.4, description: 'Monumental gilded palace inspired by ancient sovereign courts of the golden sands.',
  },
  {
    id: 'bp_giant_arch_hq', name: 'Giant Archaeology Headquarters', category: 'premium',
    width: 28, depth: 22, wallHeight: 4.2, floors: 3, adventureCost: 5200, unlockLevel: 13,
    defaultMaterial: 'limestone', styleTag: 'Grand Institute', terrainRule: 'Grand flat desert plot', maxSlope: 1.2,
    materials: [{ label: 'Limestone', amount: 420 }, { label: 'Iron', amount: 110 }, { label: 'Glass', amount: 90 }],
    rooms: ['Central Museum', 'Restoration Labs', 'Archive Stacks', 'Observatory Dome', 'Vehicle Hangar'],
    facilities: ['Full Research Suite', 'Display Plinths', 'Dual Vehicle Bays', 'Cistern', 'Tower'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: true, hasCamelPen: true, hasGarden: true, hasTentCanopy: false, hasDome: true, hasPerimeterWall: true,
    doorWidth: 3.4, description: 'Flagship multi-wing institute housing labs, archives, museum hall, and observatory.',
  },
  {
    id: 'bp_modern_fortress', name: 'Ancient-Inspired Modern Fortress', category: 'premium',
    width: 26, depth: 24, wallHeight: 4.3, floors: 3, adventureCost: 5600, unlockLevel: 14,
    defaultMaterial: 'obsidian_stone', styleTag: 'Citadel Fortress', terrainRule: 'Flat rock or desert plain', maxSlope: 1.3,
    materials: [{ label: 'Basalt Stone', amount: 410 }, { label: 'Brass', amount: 88 }, { label: 'Iron', amount: 100 }],
    rooms: ['Citadel Core', 'Command Bridge', 'Secure Vault', 'Garrison Wing', 'Gate Bastion'],
    facilities: ['Fortified Ramparts', 'Corner Watchtowers', 'Vehicle Garage', 'Signal Braziers'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: true, hasCamelPen: false, hasGarden: false, hasTentCanopy: false, hasDome: false, hasPerimeterWall: true,
    doorWidth: 3.2, description: 'Formidable dark-basalt stronghold trimmed in antique brass with high defensive ramparts.',
  },
  {
    id: 'bp_mountain_research_estate', name: 'Large Mountain Research Estate', category: 'premium',
    width: 27, depth: 21, wallHeight: 4.0, floors: 2, adventureCost: 4950, unlockLevel: 12,
    defaultMaterial: 'timber_cedar', styleTag: 'Mountain Estate', terrainRule: 'Wide plateau or open plain', maxSlope: 1.5,
    materials: [{ label: 'Cedar Timber', amount: 260 }, { label: 'Limestone', amount: 210 }, { label: 'Brass', amount: 64 }],
    rooms: ['Sky Observatory', 'Alpine Study', 'Botanical Wing', 'Guest Quarters', 'Terrace'],
    facilities: ['Garden Terraces', 'Camel Stable', 'Research Lab', 'Lookout Tower', 'Water Cistern'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: true, hasCamelPen: true, hasGarden: true, hasTentCanopy: true, hasDome: true, hasPerimeterWall: true,
    doorWidth: 3.2, description: 'Sweeping highland estate blending timber decks, domed observatory, and irrigated gardens.',
  },
  {
    id: 'bp_grand_expedition_complex', name: 'Grand Desert Expedition Complex', category: 'premium',
    width: 30, depth: 24, wallHeight: 4.2, floors: 3, adventureCost: 6400, unlockLevel: 15,
    defaultMaterial: 'sandstone', styleTag: 'Grand Complex', terrainRule: 'Expansive flat desert basin', maxSlope: 1.2,
    materials: [{ label: 'Sandstone', amount: 520 }, { label: 'Royal Marble', amount: 120 }, { label: 'Iron', amount: 95 }],
    rooms: ['Central Command', 'Museum Wing', 'Research Labs', 'Barracks', 'Caravan Plaza', 'Tower'],
    facilities: ['Vehicle Garage', 'Camel Stable', 'Oasis Garden', 'Cistern', 'Fortified Perimeter'],
    hasCourtyard: true, hasTower: true, hasVehicleBay: true, hasCamelPen: true, hasGarden: true, hasTentCanopy: true, hasDome: true, hasPerimeterWall: true,
    doorWidth: 3.6, description: 'The ultimate desert headquarters uniting palace grandeur, labs, stables, and defenses.',
  },
];

export const PREBUILT_BLUEPRINT_MAP: Record<string, BaseBlueprintDef> = Object.fromEntries(
  PREBUILT_BASE_BLUEPRINTS.map((b) => [b.id, b]),
);

export interface PlacedPreBuiltBase {
  id: string;
  blueprintId: string;
  ownerId: string;
  ownerName: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  materialStyle: BaseMaterialStyleId;
  upgrades: BaseUpgradeId[];
  placedAt: number;
  costPaid: number;
  mode: 'adventure_sp' | 'adventure_mp' | 'free_roam';
}

/** Calculate authoritative cost: strictly $0 in Free Roam, scaled by material style in Adventure */
export function getBlueprintCost(
  blueprint: BaseBlueprintDef,
  materialStyle: BaseMaterialStyleId,
  isFreeRoam: boolean,
): number {
  if (isFreeRoam) return 0;
  const mat = BASE_MATERIAL_MAP[materialStyle] || BASE_MATERIAL_STYLES[0];
  return Math.round(blueprint.adventureCost * mat.costDeltaMult);
}

/** Calculate authoritative upgrade cost: strictly $0 in Free Roam */
export function getUpgradeCost(upgradeId: BaseUpgradeId, isFreeRoam: boolean): number {
  if (isFreeRoam) return 0;
  return BASE_UPGRADE_MAP[upgradeId]?.costGold ?? 0;
}
