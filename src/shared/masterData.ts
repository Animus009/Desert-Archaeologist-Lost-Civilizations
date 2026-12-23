import type { ArtifactCategory, ConditionId, RarityId } from './types';

// ── 12 Playable Professions ────────────────────────────────────────────────
export type ProfessionId =
  | 'archaeologist'
  | 'merchant'
  | 'farmer'
  | 'architect'
  | 'historian'
  | 'animal_keeper'
  | 'explorer'
  | 'blacksmith'
  | 'botanist'
  | 'cartographer'
  | 'restaurateur'
  | 'museum_curator';

export interface ProfessionDef {
  id: ProfessionId;
  name: string;
  perk: string;
  actionLabel: string;
  actionCostGold: number;
  xpGain: number;
  accentHex: string;
}

export const PROFESSIONS: ProfessionDef[] = [
  { id: 'archaeologist', name: 'Archaeologist', perk: '+12% excavation XP & relic rarity per level', actionLabel: 'Field Survey', actionCostGold: 35, xpGain: 45, accentHex: '#d8a64f' },
  { id: 'merchant', name: 'Merchant', perk: '+6% city market & trade sale price per level', actionLabel: 'Trade Study', actionCostGold: 40, xpGain: 45, accentHex: '#e6b44c' },
  { id: 'farmer', name: 'Farmer', perk: '+10% crop growth & harvest bonus per level', actionLabel: 'Soil Lesson', actionCostGold: 30, xpGain: 45, accentHex: '#6dbf73' },
  { id: 'architect', name: 'Architect', perk: '+8% structure durability & town tier bonus', actionLabel: 'Draft Blueprints', actionCostGold: 45, xpGain: 45, accentHex: '#a3b8cc' },
  { id: 'historian', name: 'Historian', perk: '+10% restoration & translation reward', actionLabel: 'Archive Study', actionCostGold: 35, xpGain: 45, accentHex: '#c084fc' },
  { id: 'animal_keeper', name: 'Animal Keeper', perk: '+12% livestock yield & mount speed', actionLabel: 'Train Herd', actionCostGold: 35, xpGain: 45, accentHex: '#fb923c' },
  { id: 'explorer', name: 'Explorer', perk: '+8% stamina efficiency & landmark XP', actionLabel: 'Scout Ridge', actionCostGold: 30, xpGain: 45, accentHex: '#38bdf8' },
  { id: 'blacksmith', name: 'Blacksmith', perk: 'Forges stronger tools & Storm Breaker energy', actionLabel: 'Forge Drill', actionCostGold: 55, xpGain: 50, accentHex: '#f87171' },
  { id: 'botanist', name: 'Botanist', perk: '+12% greenhouse & botanical garden income', actionLabel: 'Press Flora', actionCostGold: 35, xpGain: 45, accentHex: '#4ade80' },
  { id: 'cartographer', name: 'Cartographer', perk: 'Reveals hidden landmarks & boosts map gold', actionLabel: 'Ink Chart', actionCostGold: 35, xpGain: 45, accentHex: '#2dd4bf' },
  { id: 'restaurateur', name: 'Restaurateur', perk: '+10% café, hotel & restaurant revenue', actionLabel: 'Spice Craft', actionCostGold: 40, xpGain: 45, accentHex: '#fbbf24' },
  { id: 'museum_curator', name: 'Museum Curator', perk: '+15% museum tourism & prestige points', actionLabel: 'Curate Hall', actionCostGold: 45, xpGain: 45, accentHex: '#f472b6' },
];

export const PROFESSION_MAP: Record<string, ProfessionDef> = Object.fromEntries(
  PROFESSIONS.map((p) => [p.id, p]),
);

// ── 12 Player Business Types ───────────────────────────────────────────────
export type BusinessKind =
  | 'hotel'
  | 'restaurant'
  | 'cafe'
  | 'museum'
  | 'trading_shop'
  | 'clothing_shop'
  | 'tailoring'
  | 'transport_co'
  | 'caravan_biz'
  | 'artisan_workshop'
  | 'botanical_garden'
  | 'tourism_agency';

export interface BusinessDef {
  kind: BusinessKind;
  name: string;
  costGold: number;
  baseIncomePerMin: number;
  wagePerStaff: number;
  description: string;
}

export const BUSINESS_TYPES: BusinessDef[] = [
  { kind: 'hotel', name: 'Oasis Grand Hotel', costGold: 600, baseIncomePerMin: 55, wagePerStaff: 8, description: 'Lodging for caravan travellers and desert tourists.' },
  { kind: 'restaurant', name: 'Saffron Feast Hall', costGold: 480, baseIncomePerMin: 46, wagePerStaff: 7, description: 'Serves regional harvests and spiced oasis cuisine.' },
  { kind: 'cafe', name: 'Starlight Tea Café', costGold: 260, baseIncomePerMin: 28, wagePerStaff: 4, description: 'Cozy bazaar stop for date coffee, mint tea and stories.' },
  { kind: 'museum', name: 'Relic Gallery & Museum', costGold: 700, baseIncomePerMin: 60, wagePerStaff: 9, description: 'Charges admission scaled by your exhibited artifacts.' },
  { kind: 'trading_shop', name: 'Merchant Emporium', costGold: 420, baseIncomePerMin: 40, wagePerStaff: 6, description: 'Automated stall profiting from dynamic supply & demand.' },
  { kind: 'clothing_shop', name: 'Silk & Robe Boutique', costGold: 360, baseIncomePerMin: 34, wagePerStaff: 5, description: 'Outfits citizens with climate-ready desert garments.' },
  { kind: 'tailoring', name: 'Royal Tailoring Studio', costGold: 390, baseIncomePerMin: 36, wagePerStaff: 6, description: 'Crafts custom embroidered cloaks and expedition gear.' },
  { kind: 'transport_co', name: 'Dune Transit Company', costGold: 520, baseIncomePerMin: 48, wagePerStaff: 7, description: 'Runs camel shuttles and ancient railway passes.' },
  { kind: 'caravan_biz', name: 'Golden Caravan Line', costGold: 650, baseIncomePerMin: 58, wagePerStaff: 9, description: 'Dispatches long-range trade wagons between cities.' },
  { kind: 'artisan_workshop', name: 'Sandstone Artisan Guild', costGold: 440, baseIncomePerMin: 42, wagePerStaff: 6, description: 'Produces carved lamps, pottery replicas and tools.' },
  { kind: 'botanical_garden', name: 'Hidden Botanical Garden', costGold: 540, baseIncomePerMin: 50, wagePerStaff: 7, description: 'Cultivates rare desert flora and glowing oasis plants.' },
  { kind: 'tourism_agency', name: 'Lost Wonders Tours', costGold: 490, baseIncomePerMin: 45, wagePerStaff: 6, description: 'Guides visitors to landmarks you have discovered.' },
];

export const BUSINESS_MAP: Record<string, BusinessDef> = Object.fromEntries(
  BUSINESS_TYPES.map((b) => [b.kind, b]),
);

// ── Exploration Landmarks (Hidden Biomes, Railways, Shipwrecks, Archives) ─
export interface MasterLandmarkDef {
  id: string;
  name: string;
  kind:
    | 'buried_city'
    | 'hidden_jungle'
    | 'mountain_kingdom'
    | 'hidden_island'
    | 'shipwreck'
    | 'railway'
    | 'underground_river'
    | 'castle'
    | 'secret_village'
    | 'living_cave'
    | 'botanical_garden'
    | 'observatory'
    | 'library'
    | 'royal_tomb'
    | 'water_network';
  x: number;
  z: number;
  regionName: string;
  colorHex: string;
  rewardGold: number;
  rewardXp: number;
  description: string;
  secretRecord: string;
}

export const MASTER_LANDMARKS: MasterLandmarkDef[] = [
  { id: 'lm_observatory', name: 'Astral Observatory of Sol', kind: 'observatory', x: 58, z: -56, regionName: 'Great Oasis', colorHex: '#38bdf8', rewardGold: 180, rewardXp: 90, description: 'Brass armillary sphere dome built to chart ancient eclipses.', secretRecord: 'Star alignment cipher reveals the solstice eclipse schedule.' },
  { id: 'lm_botanical', name: 'Sunken Botanical Garden', kind: 'botanical_garden', x: -64, z: 18, regionName: 'Great Oasis', colorHex: '#4ade80', rewardGold: 160, rewardXp: 85, description: 'Lush terraced sanctuary fed by hidden aqueducts and ferns.', secretRecord: 'Preserves 42 extinct desert medicinal flora specimens.' },
  { id: 'lm_railway', name: 'Old Sandstone Railway Arch', kind: 'railway', x: 26, z: -72, regionName: 'North Gate Trail', colorHex: '#e6b44c', rewardGold: 240, rewardXp: 110, description: 'Ancient bronze rail tracks descending beneath the dunes.', secretRecord: 'Connected 3 buried royal cities during the Iron Oasis Age.' },
  { id: 'lm_castle', name: 'Abandoned Sunward Castle', kind: 'castle', x: -62, z: -40, regionName: 'Ancient Kingdom', colorHex: '#d97757', rewardGold: 320, rewardXp: 135, description: 'Fortified limestone keep overlooking the western ridge.', secretRecord: 'Last stronghold of the Sunward Knights before the sand shift.' },
  { id: 'lm_shipwreck', name: 'Desert-Locked Shipwreck', kind: 'shipwreck', x: 76, z: 16, regionName: 'Eastern Dunes', colorHex: '#b48a5a', rewardGold: 310, rewardXp: 130, description: 'Massive cedar hull half-buried where an ancient sea once stood.', secretRecord: 'Cargo manifest lists lapis crowns bound for the Lost King.' },
  { id: 'lm_hidden_jungle', name: 'Emerald Canyon Jungle', kind: 'hidden_jungle', x: -84, z: 32, regionName: 'Forgotten Valley', colorHex: '#22c55e', rewardGold: 340, rewardXp: 145, description: 'Micro-climate ravine thick with palms, vines and rare birds.', secretRecord: 'Geothermal springs sustain tropical species beneath high cliffs.' },
  { id: 'lm_mountain_kingdom', name: 'Highcrest Mountain Kingdom', kind: 'mountain_kingdom', x: 146, z: -60, regionName: 'Northern Peaks', colorHex: '#94a3b8', rewardGold: 420, rewardXp: 170, description: 'Terraced cliff citadel carved directly into granite walls.', secretRecord: 'Engineered wind-towers that cooled royal halls year-round.' },
  { id: 'lm_hidden_island', name: 'Mirage Salt Island', kind: 'hidden_island', x: -120, z: -76, regionName: 'Sunken Sea', colorHex: '#2dd4bf', rewardGold: 390, rewardXp: 160, description: 'Isolated turquoise lagoon island ringed by shimmering salt flats.', secretRecord: 'Navigators guided fleets here using brass sun-stones.' },
  { id: 'lm_living_cave', name: 'Bioluminescent Living Cave', kind: 'living_cave', x: -50, z: 54, regionName: 'First River Rim', colorHex: '#818cf8', rewardGold: 290, rewardXp: 125, description: 'Caverns carpeted with glowing moss, crystals and blind fish.', secretRecord: 'Subterranean spores emit warm teal light at nightfall.' },
  { id: 'lm_royal_tomb', name: 'Vaulted Royal Tomb of Khet', kind: 'royal_tomb', x: 96, z: -48, regionName: 'Golden Sands', colorHex: '#f59e0b', rewardGold: 450, rewardXp: 185, description: 'Sealed necropolis adorned with gilded reliefs and oil lamps.', secretRecord: 'Royal lineage tablet confirms three forgotten dynasties.' },
  { id: 'lm_secret_village', name: 'Whispering Palms Village', kind: 'secret_village', x: 58, z: 66, regionName: 'Dune Expanse', colorHex: '#fbbf24', rewardGold: 300, rewardXp: 130, description: 'Hidden community living between towering red canyon walls.', secretRecord: 'Traditions preserve oral histories of the Great Flooding.' },
  { id: 'lm_water_network', name: 'Ancient Water Network Cistern', kind: 'water_network', x: -12, z: -56, regionName: 'Great Oasis North', colorHex: '#0ea5e9', rewardGold: 230, rewardXp: 105, description: 'Network of carved qanat tunnels feeding every oasis pool.', secretRecord: 'Gravity-fed channels carry mountain meltwater 60 km underground.' },
];

// ── Transport Modes & Mount Customization ──────────────────────────────────
export interface TransportDef {
  id: string;
  name: string;
  speedMult: number;
  costGold: number;
  eyeOffset: number;
  description: string;
}

export const TRANSPORT_MODES: TransportDef[] = [
  { id: 'camel', name: 'Desert Camel', speedMult: 1.55, costGold: 250, eyeOffset: 0.9, description: 'Endurance desert mount built for deep sand dunes.' },
  { id: 'horse', name: 'Arabian Horse', speedMult: 1.85, costGold: 380, eyeOffset: 0.85, description: 'Swift stallion ideal for races and courier runs.' },
  { id: 'donkey', name: 'Pack Donkey', speedMult: 1.32, costGold: 160, eyeOffset: 0.55, description: 'Sturdy carrier favored by prospectors and farmers.' },
  { id: 'caravan', name: 'Spice Caravan Wagon', speedMult: 1.48, costGold: 620, eyeOffset: 1.0, description: 'Spacious wagon supporting profitable trade routes.' },
  { id: 'ship', name: 'Oasis Reed Skiff', speedMult: 1.72, costGold: 500, eyeOffset: 0.6, description: 'Light vessel gliding over lagoons and underground rivers.' },
  { id: 'railway_pass', name: 'Ancient Railway Pass', speedMult: 2.15, costGold: 850, eyeOffset: 0.75, description: 'High-speed bronze rail transit between discovered stations.' },
];

export const MOUNT_COAT_COLORS = [
  { id: 'chestnut', name: 'Chestnut', hex: '#7a4a2a' },
  { id: 'sand_gold', name: 'Golden Sand', hex: '#c8a260' },
  { id: 'obsidian', name: 'Midnight', hex: '#26282e' },
  { id: 'ivory', name: 'Royal Ivory', hex: '#e8dec8' },
  { id: 'crimson', name: 'Crimson Saddle', hex: '#8f2d28' },
] as const;

// ── Dynamic World Events ───────────────────────────────────────────────────
export const WORLD_EVENT_POOL: Array<{
  id: string;
  title: string;
  description: string;
  kind: 'festival' | 'caravan' | 'relic_surge' | 'eclipse' | 'sandstorm_rush';
  marketBonus: number;
}> = [
  { id: 'evt_oasis_festival', title: 'Great Oasis Lantern Festival', description: 'Citizens gather in the capital; business & tourism income boosted +35%!', kind: 'festival', marketBonus: 1.25 },
  { id: 'evt_golden_dune', title: 'Golden Dune Surge', description: 'Shifting sands expose glittering strata; artifact values rise +30%!', kind: 'relic_surge', marketBonus: 1.3 },
  { id: 'evt_lost_caravan', title: 'Lost Royal Caravan', description: 'Merchant guilds pay premium prices for spices, crops and relics.', kind: 'caravan', marketBonus: 1.28 },
  { id: 'evt_ancient_eclipse', title: 'Ancient Solar Eclipse', description: 'The sky dims into amber twilight; rare NPCs and astronomers gather.', kind: 'eclipse', marketBonus: 1.35 },
  { id: 'evt_migration', title: 'Great Desert Migration', description: 'Herds of oryx and gazelles sweep across the valley; photo prizes doubled!', kind: 'sandstorm_rush', marketBonus: 1.2 },
];

// ── Condition Upgrade Order for Restoration Studio ─────────────────────────
export const CONDITION_ORDER: ConditionId[] = ['damaged', 'worn', 'preserved', 'excellent', 'pristine'];

export const ARCHAEOLOGY_CONTRACTS: Array<{
  id: string;
  title: string;
  category: ArtifactCategory;
  minRarity: RarityId;
  rewardGold: number;
  rewardXp: number;
  description: string;
}> = [
  { id: 'ctr_pottery', title: 'Royal Kiln Recovery', category: 'pottery', minRarity: 'common', rewardGold: 260, rewardXp: 90, description: 'Deliver or catalog a pottery vessel for the Oasis University.' },
  { id: 'ctr_coins', title: 'First Dynasty Mint', category: 'coin', minRarity: 'uncommon', rewardGold: 340, rewardXp: 115, description: 'Submit an ancient coin to refine historical trade records.' },
  { id: 'ctr_relic', title: 'Astral Tablet Survey', category: 'relic', minRarity: 'rare', rewardGold: 520, rewardXp: 165, description: 'Authenticate a rare relic for the Forgotten Archive.' },
  { id: 'ctr_jewellery', title: 'Sovereign Crown Pieces', category: 'jewellery', minRarity: 'epic', rewardGold: 820, rewardXp: 240, description: 'Recover royal jewellery linked to the Lost King.' },
];

// ── Public Services for Kingdom Governance ─────────────────────────────────
export const PUBLIC_SERVICES = [
  { id: 'market', name: 'Grand Bazaar', costGold: 350, popBonus: 45, happinessBonus: 8 },
  { id: 'roads', name: 'Paved Stone Roads', costGold: 280, popBonus: 30, happinessBonus: 7 },
  { id: 'gardens', name: 'Royal Botanical Gardens', costGold: 420, popBonus: 50, happinessBonus: 12 },
  { id: 'university', name: 'Research University', costGold: 650, popBonus: 65, happinessBonus: 14 },
  { id: 'hotel_district', name: 'Entertainment District', costGold: 560, popBonus: 80, happinessBonus: 15 },
  { id: 'monument', name: 'Golden Sun Monument', costGold: 750, popBonus: 90, happinessBonus: 18 },
] as const;

export const SOCIAL_CELEBRATIONS = [
  { id: 'cel_wedding', name: 'Royal Oasis Wedding', costGold: 240, bonusXp: 90, desc: 'Host a lantern-lit celebration across Great Oasis!' },
  { id: 'cel_exhibition', name: 'Grand Museum Exhibition', costGold: 200, bonusXp: 85, desc: 'Invite players and citizens to view rare collections.' },
  { id: 'cel_building_comp', name: 'Builders Guild Showcase', costGold: 180, bonusXp: 80, desc: 'Spotlight the finest player bases and towns.' },
  { id: 'cel_race_fest', name: 'Camel & Horse Racing Festival', costGold: 220, bonusXp: 100, desc: 'Launch a timed desert racing festival with gold prizes.' },
] as const;

export const ANCIENT_DNA_NOTES = [
  'Sample #01 — Oasis Cedar Seed (c. 3200 BCE): Drought-resistant genetics thriving in saline basins.',
  'Sample #02 — Golden Oryx Horn Trace: Confirms ancient migration routes linked Forgotten Valley to the sea.',
  'Sample #03 — Kemet Papyrus Starch: Reveals barley-date fermentation used during lantern festivals.',
  'Sample #04 — Bioluminescent Cave Spore: Non-hazardous mineral-feeding flora glowing teal in darkness.',
] as const;
