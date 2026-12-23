export type CivilizationStyle =
  | 'golden_empire'
  | 'crimson_kingdom'
  | 'emerald_civilization'
  | 'sun_kingdom'
  | 'forgotten_dynasty';

export type MonumentArchetype =
  | 'great_pyramid'
  | 'step_pyramid'
  | 'colossal_obelisk'
  | 'colossal_statue'
  | 'royal_monument'
  | 'stone_gateway'
  | 'temple_complex'
  | 'royal_tomb'
  | 'sandstone_arch'
  | 'amphitheatre'
  | 'lost_palace'
  | 'circular_observatory'
  | 'astronomical_tower'
  | 'stone_bridge'
  | 'underground_temple'
  | 'water_aqueduct'
  | 'mountain_monument'
  | 'ceremonial_staircase'
  | 'sphinx_sculpture'
  | 'royal_courtyard'
  | 'ancient_library'
  | 'calendar_monument'
  | 'guardian_statue'
  | 'ruined_city_gate'
  | 'hidden_underground_complex'
  | 'sun_citadel'
  | 'sunken_basilica'
  | 'memorial_plaza'
  | 'fortress_bastion'
  | 'monumental_fountain'
  | 'ceremonial_pool'
  | 'royal_palace';

export type MonumentCondition =
  | 'preserved'
  | 'partially_damaged'
  | 'weathered'
  | 'sand_covered'
  | 'abandoned'
  | 'partially_buried'
  | 'collapsed'
  | 'overgrown'
  | 'ruins';

export interface CivilizationPalette {
  id: CivilizationStyle;
  name: string;
  primaryStone: string;
  secondaryStone: string;
  trimHex: string;
  accentHex: string;
  roughness: number;
  metalness: number;
  loreSummary: string;
}

export const CIVILIZATION_PALETTES: Record<CivilizationStyle, CivilizationPalette> = {
  golden_empire: {
    id: 'golden_empire',
    name: 'Golden Empire',
    primaryStone: '#c8a468',
    secondaryStone: '#a8844c',
    trimHex: '#d8a64f',
    accentHex: '#f5d27a',
    roughness: 0.84,
    metalness: 0.08,
    loreSummary: 'Builders of vast golden sandstone monuments and soaring royal courts.',
  },
  crimson_kingdom: {
    id: 'crimson_kingdom',
    name: 'Crimson Kingdom',
    primaryStone: '#9e5340',
    secondaryStone: '#783c2f',
    trimHex: '#c8734f',
    accentHex: '#e09a6c',
    roughness: 0.88,
    metalness: 0.04,
    loreSummary: 'Masters of iron-rich red sandstone temples carved into canyon rock.',
  },
  emerald_civilization: {
    id: 'emerald_civilization',
    name: 'Emerald Civilization',
    primaryStone: '#b7b29d',
    secondaryStone: '#7c826e',
    trimHex: '#2ea89c',
    accentHex: '#5eead4',
    roughness: 0.78,
    metalness: 0.05,
    loreSummary: 'Hydraulic engineers behind ancient aqueducts, gardens, and marble basins.',
  },
  sun_kingdom: {
    id: 'sun_kingdom',
    name: 'Sun Kingdom',
    primaryStone: '#d9be82',
    secondaryStone: '#a98c53',
    trimHex: '#f5b841',
    accentHex: '#ffe082',
    roughness: 0.82,
    metalness: 0.1,
    loreSummary: 'Astronomer-kings who aligned giant pyramids and obelisks with the solstice.',
  },
  forgotten_dynasty: {
    id: 'forgotten_dynasty',
    name: 'Forgotten Dynasty',
    primaryStone: '#5a5753',
    secondaryStone: '#3c3a37',
    trimHex: '#94a3b8',
    accentHex: '#7dd3fc',
    roughness: 0.86,
    metalness: 0.12,
    loreSummary: 'An enigmatic subterranean lineage that carved volcanic granite giants.',
  },
};

export interface MonumentDef {
  id: string;
  name: string;
  archetype: MonumentArchetype;
  civilization: CivilizationStyle;
  condition: MonumentCondition;
  x: number;
  z: number;
  rotY: number;
  /** Footprint half-width/depth used for terrain clearance & map rendering */
  radius: number;
  height: number;
  hasInterior: boolean;
  interiorLabel: string;
  lore: string;
  rewardGold: number;
  rewardXp: number;
  relicTitle: string;
}

/**
 * 27 Colossal Ancient Monuments widely scattered across the entire 64 km × 64 km continent:
 * - 4 reachable near-desert cardinal landmarks spaced 250–400 m apart outside Great Oasis.
 * - 23 distant monumental wonders spread across ALL 16 named regions (2–25 km out),
 *   so every region feels distinct and no two monuments crowd the same horizon.
 */
export const ANCIENT_MONUMENTS: MonumentDef[] = [
  {
    id: 'mon_great_pyramid_helios',
    name: 'Great Pyramid of Helios',
    archetype: 'great_pyramid',
    civilization: 'sun_kingdom',
    condition: 'weathered',
    x: 6200,
    z: -3400,
    rotY: 0,
    radius: 26,
    height: 36,
    hasInterior: true,
    interiorLabel: 'Solar Burial Sanctum',
    lore: 'Rising above the northern dunes, its golden capstone once focused dawn light into a vaulted inner chamber.',
    rewardGold: 220,
    rewardXp: 160,
    relicTitle: 'Helios Solstice Seal',
  },
  {
    id: 'mon_step_pyramid_saqqara',
    name: 'Tiered Step Pyramid of Ashur',
    archetype: 'step_pyramid',
    civilization: 'golden_empire',
    condition: 'partially_damaged',
    x: -5800,
    z: -4900,
    rotY: 0.2,
    radius: 22,
    height: 28,
    hasInterior: true,
    interiorLabel: 'Descending Stepped Gallery',
    lore: 'Seven weathered limestone terraces climb skyward with a collapsed western stair leading beneath the plinth.',
    rewardGold: 185,
    rewardXp: 140,
    relicTitle: 'Gilded Step Tablet',
  },
  {
    id: 'mon_colossal_obelisk_dawn',
    name: 'Obelisk of the First Dawn',
    archetype: 'colossal_obelisk',
    civilization: 'sun_kingdom',
    condition: 'preserved',
    x: 245,
    z: -108,
    rotY: 0.15,
    radius: 8,
    height: 34,
    hasInterior: true,
    interiorLabel: 'Subterranean Plinth Vault',
    lore: 'A monolithic sandstone needle etched with solar calendars and inlaid with tarnished electrum.',
    rewardGold: 140,
    rewardXp: 110,
    relicTitle: 'Dawn Chronometer Shard',
  },
  {
    id: 'mon_colossal_statue_monarch',
    name: 'Colossus of the Sand Monarch',
    archetype: 'colossal_statue',
    civilization: 'golden_empire',
    condition: 'partially_buried',
    x: -12400,
    z: 3200,
    rotY: 0.9,
    radius: 14,
    height: 28,
    hasInterior: true,
    interiorLabel: 'Hollow Throne Reliquary',
    lore: 'Seated beside an ancient caravan route, half its pedestal lies buried beneath drifting dunes.',
    rewardGold: 165,
    rewardXp: 130,
    relicTitle: 'Sovereign Signet Ring',
  },
  {
    id: 'mon_royal_monument_crown',
    name: 'Monument of the Twin Crowns',
    archetype: 'royal_monument',
    civilization: 'golden_empire',
    condition: 'weathered',
    x: 9400,
    z: -1100,
    rotY: -0.4,
    radius: 14,
    height: 22,
    hasInterior: true,
    interiorLabel: 'Dynastic Honor Hall',
    lore: 'Raised to commemorate the union of desert river valleys under one Golden Dynasty.',
    rewardGold: 150,
    rewardXp: 120,
    relicTitle: 'Twin Crown Medallion',
  },
  {
    id: 'mon_stone_gateway_horizon',
    name: 'Gate of the Endless Horizon',
    archetype: 'stone_gateway',
    civilization: 'crimson_kingdom',
    condition: 'weathered',
    x: -56,
    z: -175,
    rotY: 0,
    radius: 16,
    height: 22,
    hasInterior: true,
    interiorLabel: 'Gatekeeper Guard Chamber',
    lore: 'Twin red-sandstone pylons frame the historic northern caravan road into the High Dunes.',
    rewardGold: 145,
    rewardXp: 115,
    relicTitle: 'Caravan Toll Token',
  },
  {
    id: 'mon_temple_complex_crimson',
    name: 'Grand Temple of the Crimson Sun',
    archetype: 'temple_complex',
    civilization: 'crimson_kingdom',
    condition: 'partially_damaged',
    x: 20800,
    z: -2600,
    rotY: 0.65,
    radius: 22,
    height: 18,
    hasInterior: true,
    interiorLabel: 'Hypostyle Sanctum',
    lore: 'Rows of red sandstone columns shelter faded ochre murals and a sunken ceremonial altar.',
    rewardGold: 195,
    rewardXp: 150,
    relicTitle: 'Crimson Sun Censer',
  },
  {
    id: 'mon_royal_tomb_kings',
    name: 'Royal Tomb of the Seven Kings',
    archetype: 'royal_tomb',
    civilization: 'forgotten_dynasty',
    condition: 'abandoned',
    x: -22200,
    z: -2900,
    rotY: -1.1,
    radius: 15,
    height: 16,
    hasInterior: true,
    interiorLabel: 'Vaulted Sarcophagus Crypt',
    lore: 'Dark volcanic lintels guard an echoing corridor lined with seven stone biers.',
    rewardGold: 230,
    rewardXp: 180,
    relicTitle: 'Obsidian Funerary Mask',
  },
  {
    id: 'mon_sandstone_arch_winds',
    name: 'Arch of the Howling Winds',
    archetype: 'sandstone_arch',
    civilization: 'crimson_kingdom',
    condition: 'weathered',
    x: 18200,
    z: -5200,
    rotY: 0.35,
    radius: 18,
    height: 24,
    hasInterior: false,
    interiorLabel: 'Wind-Carved Pass',
    lore: 'A monumental carved sandstone span sculpted by millennia of desert storms.',
    rewardGold: 120,
    rewardXp: 95,
    relicTitle: 'Wind-Etched Keystones',
  },
  {
    id: 'mon_amphitheatre_echoes',
    name: 'Amphitheatre of Desert Echoes',
    archetype: 'amphitheatre',
    civilization: 'golden_empire',
    condition: 'ruins',
    x: 2200,
    z: 10200,
    rotY: 0.5,
    radius: 24,
    height: 14,
    hasInterior: true,
    interiorLabel: 'Performer Under-Stage Tunnel',
    lore: 'Even a whisper from the central stone dais resonates clearly across the cracked tiered seating.',
    rewardGold: 175,
    rewardXp: 140,
    relicTitle: 'Bronze Resonance Mask',
  },
  {
    id: 'mon_lost_palace_mirage',
    name: 'Lost Palace of the Mirage Queens',
    archetype: 'lost_palace',
    civilization: 'emerald_civilization',
    condition: 'overgrown',
    x: -7200,
    z: 17900,
    rotY: -0.35,
    radius: 24,
    height: 19,
    hasInterior: true,
    interiorLabel: 'Sunken Jade Audience Hall',
    lore: 'Marble arcades and dry emerald reflecting basins frame a once-glorious royal residence.',
    rewardGold: 215,
    rewardXp: 165,
    relicTitle: 'Mirage Queen Diadem',
  },
  {
    id: 'mon_circular_observatory_zenith',
    name: 'Circular Observatory of Zenith',
    archetype: 'circular_observatory',
    civilization: 'sun_kingdom',
    condition: 'preserved',
    x: -4600,
    z: -10800,
    rotY: 0,
    radius: 17,
    height: 20,
    hasInterior: true,
    interiorLabel: 'Star-Chart Rotunda',
    lore: 'A giant bronze armillary circle rises above a stone drum engraved with desert constellations.',
    rewardGold: 190,
    rewardXp: 150,
    relicTitle: 'Celestial Astrolabe',
  },
  {
    id: 'mon_astronomical_tower_stars',
    name: 'Spire Tower of the Starwatchers',
    archetype: 'astronomical_tower',
    civilization: 'forgotten_dynasty',
    condition: 'weathered',
    x: 22200,
    z: -19200,
    rotY: 0.8,
    radius: 10,
    height: 35,
    hasInterior: true,
    interiorLabel: 'Ascending Spiral Belfry',
    lore: 'Its granite balconies once carried crystal sighting tubes turned toward the night horizon.',
    rewardGold: 180,
    rewardXp: 145,
    relicTitle: 'Starwatcher Lens',
  },
  {
    id: 'mon_stone_bridge_kings',
    name: 'Monumental Bridge of the Dried River',
    archetype: 'stone_bridge',
    civilization: 'emerald_civilization',
    condition: 'partially_damaged',
    x: 11200,
    z: 20100,
    rotY: 0.72,
    radius: 18,
    height: 11,
    hasInterior: false,
    interiorLabel: 'Riverbank Arch Walk',
    lore: 'Five grand stone arches still span a pale canyon bed where an emerald river flowed ages ago.',
    rewardGold: 130,
    rewardXp: 100,
    relicTitle: 'River-Warden Seal',
  },
  {
    id: 'mon_underground_temple_abyss',
    name: 'Subterranean Temple of the Echoing Well',
    archetype: 'underground_temple',
    civilization: 'forgotten_dynasty',
    condition: 'partially_buried',
    x: -16800,
    z: -14200,
    rotY: -0.6,
    radius: 16,
    height: 14,
    hasInterior: true,
    interiorLabel: 'Torchlit Subterranean Vault',
    lore: 'Massive stepped walls descend into a cool shadowed sanctuary warmed by flickering braziers.',
    rewardGold: 225,
    rewardXp: 175,
    relicTitle: 'Abyssal Lantern Idol',
  },
  {
    id: 'mon_water_aqueduct_emerald',
    name: 'Great Aqueduct of the Emerald Basin',
    archetype: 'water_aqueduct',
    civilization: 'emerald_civilization',
    condition: 'ruins',
    x: -4200,
    z: 14800,
    rotY: 0.28,
    radius: 20,
    height: 13,
    hasInterior: false,
    interiorLabel: 'Conduit Walkway',
    lore: 'Double-tiered limestone arches carried sweet mountain spring water toward the central oasis.',
    rewardGold: 155,
    rewardXp: 120,
    relicTitle: 'Emerald Sluice Emblem',
  },
  {
    id: 'mon_mountain_monument_scar',
    name: 'Carved Cliff Monument of Kadesh',
    archetype: 'mountain_monument',
    civilization: 'crimson_kingdom',
    condition: 'weathered',
    x: 12900,
    z: -12400,
    rotY: 0.45,
    radius: 20,
    height: 30,
    hasInterior: true,
    interiorLabel: 'Rock-Cut Sanctuary',
    lore: 'Four monumental kings flank a recessed red-rock doorway carved straight into a desert mesa.',
    rewardGold: 240,
    rewardXp: 190,
    relicTitle: 'Cliff-King Scepter',
  },
  {
    id: 'mon_ceremonial_staircase_sky',
    name: 'Ceremonial Staircase of Ascension',
    archetype: 'ceremonial_staircase',
    civilization: 'sun_kingdom',
    condition: 'partially_damaged',
    x: -1200,
    z: -12800,
    rotY: 0.08,
    radius: 16,
    height: 18,
    hasInterior: true,
    interiorLabel: 'Upper Terrace Altar',
    lore: 'Broad sandstone steps bordered by solar balustrades climb to a weathered open-air altar.',
    rewardGold: 150,
    rewardXp: 118,
    relicTitle: 'Ascension Chalice',
  },
  {
    id: 'mon_sphinx_sculpture_warden',
    name: 'Great Sphinx of the Silent Dunes',
    archetype: 'sphinx_sculpture',
    civilization: 'golden_empire',
    condition: 'sand_covered',
    x: -236,
    z: 86,
    rotY: -0.25,
    radius: 16,
    height: 16,
    hasInterior: true,
    interiorLabel: 'Chamber Between the Paws',
    lore: 'Half-masked by golden sand drifts, the colossal lion-monarch keeps silent watch over the east.',
    rewardGold: 210,
    rewardXp: 165,
    relicTitle: 'Riddle-Keeper Scarab',
  },
  {
    id: 'mon_royal_courtyard_lotus',
    name: 'Forgotten Courtyard of the Golden Lotus',
    archetype: 'royal_courtyard',
    civilization: 'emerald_civilization',
    condition: 'overgrown',
    x: -2600,
    z: -1100,
    rotY: 0.52,
    radius: 18,
    height: 9,
    hasInterior: true,
    interiorLabel: 'Dry Fountain Cloister',
    lore: 'Colonaded walkways surround an ancient stone lotus fountain dusted with windblown sand.',
    rewardGold: 160,
    rewardXp: 128,
    relicTitle: 'Lotus Fountain Finial',
  },
  {
    id: 'mon_ancient_library_scrolls',
    name: 'Grand Library of Forgotten Scrolls',
    archetype: 'ancient_library',
    civilization: 'golden_empire',
    condition: 'partially_damaged',
    x: -8900,
    z: -2100,
    rotY: -0.48,
    radius: 17,
    height: 15,
    hasInterior: true,
    interiorLabel: 'Vaulted Manuscript Stacks',
    lore: 'Stone shelving alcoves inside still shelter carved clay cylinders and faded sky charts.',
    rewardGold: 200,
    rewardXp: 160,
    relicTitle: 'First Cartographer Scroll',
  },
  {
    id: 'mon_calendar_structure_solstice',
    name: 'Solar Calendar Ring of Meridian',
    archetype: 'calendar_monument',
    civilization: 'sun_kingdom',
    condition: 'weathered',
    x: 5600,
    z: 12900,
    rotY: 0,
    radius: 16,
    height: 12,
    hasInterior: true,
    interiorLabel: 'Shadow-Dial Center',
    lore: 'Twelve standing monoliths ring a carved sundial disc aligned to equinox mornings.',
    rewardGold: 145,
    rewardXp: 115,
    relicTitle: 'Equinox Meridian Disc',
  },
  {
    id: 'mon_guardian_statue_pair',
    name: 'Colossal Twin Guardians of the West',
    archetype: 'guardian_statue',
    civilization: 'forgotten_dynasty',
    condition: 'collapsed',
    x: -14800,
    z: 6200,
    rotY: Math.PI * 0.5,
    radius: 15,
    height: 25,
    hasInterior: false,
    interiorLabel: 'Guardian Watch Path',
    lore: 'One volcanic-stone sentinel still stands tall while its twin rests fractured in the sand.',
    rewardGold: 165,
    rewardXp: 132,
    relicTitle: 'Warden Pauldron Fragment',
  },
  {
    id: 'mon_ruined_city_gate_south',
    name: 'Ruined Gate of Old Caravan City',
    archetype: 'ruined_city_gate',
    civilization: 'crimson_kingdom',
    condition: 'ruins',
    x: 204,
    z: 225,
    rotY: 0,
    radius: 15,
    height: 18,
    hasInterior: true,
    interiorLabel: 'Collapsed Arch Vault',
    lore: 'Once the proud southern entry into the desert trade league, its jagged battlements still tower above the trail.',
    rewardGold: 135,
    rewardXp: 105,
    relicTitle: 'Merchant Guild Stamp',
  },
  {
    id: 'mon_hidden_underground_complex',
    name: 'Vault Complex of the Lost Dynasty',
    archetype: 'hidden_underground_complex',
    civilization: 'forgotten_dynasty',
    condition: 'partially_buried',
    x: 3800,
    z: -21200,
    rotY: -0.7,
    radius: 20,
    height: 14,
    hasInterior: true,
    interiorLabel: 'Sunken Pillars Labyrinth',
    lore: 'Barely rising above the sand sea, dark carved stairs drop into a sprawling subterranean complex.',
    rewardGold: 260,
    rewardXp: 210,
    relicTitle: 'Dynasty Crown Key',
  },
  {
    id: 'mon_sun_citadel_eastern',
    name: 'Eastern Sun Citadel',
    archetype: 'sun_citadel',
    civilization: 'sun_kingdom',
    condition: 'weathered',
    x: 17600,
    z: 8800,
    rotY: -0.3,
    radius: 22,
    height: 26,
    hasInterior: true,
    interiorLabel: 'Citadel War Room',
    lore: 'Fortified golden walls and solar beacons protected ancient astronomers surveying the eastern wastes.',
    rewardGold: 210,
    rewardXp: 170,
    relicTitle: 'Citadel Sun Standard',
  },
  {
    id: 'mon_sunken_basilica_emerald',
    name: 'Sunken Basilica of the Emerald Cistern',
    archetype: 'sunken_basilica',
    civilization: 'emerald_civilization',
    condition: 'sand_covered',
    x: -18800,
    z: 18400,
    rotY: 0.4,
    radius: 19,
    height: 14,
    hasInterior: true,
    interiorLabel: 'Cistern Pillar Nave',
    lore: 'Tall ribbed stone arches rise half-filled with drift sand around a quiet subterranean spring.',
    rewardGold: 220,
    rewardXp: 175,
    relicTitle: 'Cistern Emerald Goblet',
  },
  {
    id: 'mon_memorial_plaza_sands',
    name: 'Grand Memorial Plaza of the Fallen Banner',
    archetype: 'memorial_plaza',
    civilization: 'crimson_kingdom',
    condition: 'weathered',
    x: -206,
    z: -102,
    rotY: 0.78,
    radius: 17,
    height: 15,
    hasInterior: true,
    interiorLabel: 'Memory Stele Court',
    lore: 'Concentric red-sandstone plinths honor caravan wardens who crossed the southern storm frontier centuries ago.',
    rewardGold: 165,
    rewardXp: 130,
    relicTitle: 'Warden Memorial Plaque',
  },
  {
    id: 'mon_fortress_bastion_iron',
    name: 'Citadel Bastion of the Red Ridge',
    archetype: 'fortress_bastion',
    civilization: 'crimson_kingdom',
    condition: 'partially_damaged',
    x: 420,
    z: -320,
    rotY: -0.45,
    radius: 21,
    height: 21,
    hasInterior: true,
    interiorLabel: 'Fortress Garrison Hall',
    lore: 'Angular red sandstone towers and arrow-slit ramparts guarded the ancient copper caravan pass.',
    rewardGold: 235,
    rewardXp: 185,
    relicTitle: 'Iron Ridge Commander Seal',
  },
  {
    id: 'mon_monumental_fountain_jade',
    name: 'Ceremonial Fountain of the Jade Spring',
    archetype: 'monumental_fountain',
    civilization: 'emerald_civilization',
    condition: 'overgrown',
    x: -360,
    z: 240,
    rotY: 0.2,
    radius: 15,
    height: 12,
    hasInterior: false,
    interiorLabel: 'Dry Tiered Basin',
    lore: 'Carved stone lotus spouts once cascaded sweet spring water into concentric turquoise basins.',
    rewardGold: 155,
    rewardXp: 120,
    relicTitle: 'Jade Spout Medallion',
  },
  {
    id: 'mon_ceremonial_pool_solstice',
    name: 'Sacred Reflecting Pool of Dawn',
    archetype: 'ceremonial_pool',
    civilization: 'sun_kingdom',
    condition: 'weathered',
    x: 290,
    z: 310,
    rotY: -0.15,
    radius: 18,
    height: 10,
    hasInterior: false,
    interiorLabel: 'Solstice Mirror Basin',
    lore: 'Limestone colonnades frame a sunken basin engineered to reflect the solstice sun directly onto a gilded stele.',
    rewardGold: 170,
    rewardXp: 135,
    relicTitle: 'Solstice Mirror Disc',
  },
  {
    id: 'mon_royal_palace_aureus',
    name: 'Solar Royal Palace of Aureus',
    archetype: 'royal_palace',
    civilization: 'golden_empire',
    condition: 'partially_damaged',
    x: -440,
    z: -310,
    rotY: 0.12,
    radius: 24,
    height: 20,
    hasInterior: true,
    interiorLabel: 'Gilded Throne Hall',
    lore: 'Twin symmetrical wings, fluted golden columns, and carved royal reliefs once welcomed envoys from across the desert.',
    rewardGold: 265,
    rewardXp: 215,
    relicTitle: 'Crown of Aureus Fragment',
  },
];

export const MONUMENT_MAP: Record<string, MonumentDef> = Object.fromEntries(
  ANCIENT_MONUMENTS.map((m) => [m.id, m]),
);

// ── Puzzle, Inscription & Restoration Definitions for Every Major Monument ────

export type MonumentPuzzleKind =
  | 'rotating_symbols'
  | 'astronomical_alignment'
  | 'shadow_dial'
  | 'inscription_translation'
  | 'stone_sequence'
  | 'water_channel'
  | 'weight_balance'
  | 'timeline_order'
  | 'artifact_placement';

export interface MonumentPuzzleDef {
  kind: MonumentPuzzleKind;
  title: string;
  clue: string;
  hint: string;
  options: string[];
  correctIndex: number;
  rewardGold: number;
  rewardXp: number;
}

export interface MonumentRestorationStage {
  id: 'pillars' | 'frieze' | 'sanctum';
  label: string;
  description: string;
  costGold: number;
  rewardXp: number;
}

const PUZZLE_KINDS: MonumentPuzzleKind[] = [
  'rotating_symbols',
  'astronomical_alignment',
  'shadow_dial',
  'inscription_translation',
  'stone_sequence',
  'water_channel',
  'weight_balance',
  'timeline_order',
  'artifact_placement',
];

export function getMonumentInscription(m: MonumentDef): string {
  const pal = CIVILIZATION_PALETTES[m.civilization];
  return `"Carved by master masons of the ${pal.name}: When wind sweeps over the ${m.interiorLabel.toLowerCase()}, look toward the rising rim of the ${m.relicTitle}. He who restores the fallen stone remembers the covenant of the desert."`;
}

export function getMonumentPuzzle(m: MonumentDef): MonumentPuzzleDef {
  let hash = 0;
  for (let i = 0; i < m.id.length; i++) hash = (hash * 31 + m.id.charCodeAt(i)) >>> 0;
  const kind = PUZZLE_KINDS[hash % PUZZLE_KINDS.length];
  const pal = CIVILIZATION_PALETTES[m.civilization];
  const correctIndex = hash % 4;
  switch (kind) {
    case 'astronomical_alignment': {
      const opts = ['East Horizon at Dawn', 'Zenith at Noon', 'West Ridge at Dusk', 'Northern Star at Midnight'];
      return {
        kind,
        title: 'Solstice Alignment Dial',
        clue: `The ${pal.name} bronze ring bears four directional notches. The worn gold leaf gleams brightest along notch #${correctIndex + 1}.`,
        hint: 'Follow the brightest surviving gold notch on the armillary ring.',
        options: opts,
        correctIndex,
        rewardGold: 95,
        rewardXp: 80,
      };
    }
    case 'water_channel': {
      const opts = ['North Basin → Inner Sanctum', 'East Conduit → Courtyard', 'West Sluice → Terrace Pool', 'South Gate → Cistern Vault'];
      return {
        kind,
        title: 'Hydraulic Sluice Gate',
        clue: `Mineral tide stains trace ancient water flowing through channel #${correctIndex + 1} toward the ${m.interiorLabel}.`,
        hint: 'Match the green mineral stain line to its matching sluice route.',
        options: opts,
        correctIndex,
        rewardGold: 90,
        rewardXp: 75,
      };
    }
    case 'inscription_translation': {
      const opts = ['Dawn · Stone · Water · Crown', 'Fire · Wind · Ash · Seal', 'Star · Sand · Lion · Gate', 'Lotus · River · Moon · Torch'];
      return {
        kind,
        title: 'Cartouche Translation',
        clue: `Four weathered glyph cartouches line the lintel. The ${pal.name} royal oath always opens with Sequence #${correctIndex + 1}.`,
        hint: `Recall the emblem sequence carved above ${m.name}.`,
        options: opts,
        correctIndex,
        rewardGold: 110,
        rewardXp: 90,
      };
    }
    default: {
      const opts = [
        `Sun · ${pal.name.split(' ')[0]} · Pillar`,
        'Moon · Serpent · Vault',
        'Scarab · Dune · Torch',
        'Crown · Lotus · River',
      ];
      return {
        kind,
        title: 'Rotating Relic Mechanism',
        clue: `Stone tumblers beneath the ${m.interiorLabel} still turn freely. Align the carved relief ring to Emblem Set #${correctIndex + 1}.`,
        hint: 'Notice which ring bears fresh chisel marks from the master builders.',
        options: opts,
        correctIndex,
        rewardGold: 85,
        rewardXp: 70,
      };
    }
  }
}

export function getMonumentRestorationStages(m: MonumentDef): MonumentRestorationStage[] {
  const base = Math.round(m.rewardGold * 0.45);
  return [
    {
      id: 'pillars',
      label: 'Rebuild Broken Pillars',
      description: 'Hoist fallen fluted drums and reseat weathered column capitals.',
      costGold: Math.max(60, base),
      rewardXp: 75,
    },
    {
      id: 'frieze',
      label: 'Restore Carved Friezes',
      description: 'Clean windblown grit and inlay damaged royal relief panels.',
      costGold: Math.max(90, Math.round(base * 1.35)),
      rewardXp: 100,
    },
    {
      id: 'sanctum',
      label: 'Repair Roof & Gilded Sanctum',
      description: 'Cap exposed walls, relight oil braziers, and crown the monument.',
      costGold: Math.max(120, Math.round(base * 1.75)),
      rewardXp: 140,
    },
  ];
}

// ── 108 Smaller Scattered Ancient Structures (Shrines, Arches, Stelae, Watchtowers, Dry Basins) ──

export type SmallRuinKind =
  | 'mini_shrine'
  | 'fallen_column'
  | 'boundary_stele'
  | 'broken_arch'
  | 'dry_basin'
  | 'collapsed_watchtower'
  | 'obelisk_fragment'
  | 'stone_cairn';

export interface SmallAncientStructureDef {
  id: string;
  kind: SmallRuinKind;
  civilization: CivilizationStyle;
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

function generateSmallAncientStructures(): SmallAncientStructureDef[] {
  const out: SmallAncientStructureDef[] = [];
  const kinds: SmallRuinKind[] = [
    'mini_shrine',
    'fallen_column',
    'boundary_stele',
    'broken_arch',
    'dry_basin',
    'collapsed_watchtower',
    'obelisk_fragment',
    'stone_cairn',
  ];
  const civs: CivilizationStyle[] = [
    'golden_empire',
    'crimson_kingdom',
    'emerald_civilization',
    'sun_kingdom',
    'forgotten_dynasty',
  ];
  // Deterministic Mulberry32 generator so all clients & multiplayer share identical ruins
  let seed = 884217;
  const rng = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = 0; i < 350; i++) {
    const isNear = i < 56;
    const ang = rng() * Math.PI * 2;
    const dist = isNear ? 78 + rng() * 340 : 420 + rng() * 2200;
    let x = Math.cos(ang) * dist;
    let z = Math.sin(ang) * dist;
    // Keep main town road, camel stable (42, 2) and oasis center (0, -12) completely clear
    if (Math.hypot(x - 0, z - -12) < 62 || Math.hypot(x - 42, z - 2) < 28) {
      x += Math.cos(ang) * 75;
      z += Math.sin(ang) * 75;
    }
    const kind = kinds[i % kinds.length];
    const civ = civs[Math.floor((i + rng() * 2) % civs.length)];
    out.push({
      id: `small_ruin_${i}`,
      kind,
      civilization: civ,
      x: Math.round(x * 10) / 10,
      z: Math.round(z * 10) / 10,
      rotY: rng() * Math.PI * 2,
      scale: 0.78 + rng() * 0.56,
    });
  }
  return out;
}

export const SMALL_ANCIENT_STRUCTURES: SmallAncientStructureDef[] = generateSmallAncientStructures();

// ── Persistent Monument Progress (Discovery, Photos, Inscriptions, Puzzles, Restorations) ──

export interface MonumentProgressState {
  discoveredIds: string[];
  photographedIds: string[];
  readInscriptionIds: string[];
  solvedPuzzleIds: string[];
  restoredStages: Record<string, string[]>;
}

const MONUMENT_STORAGE_KEY = 'da_monument_progress_v1';

export function loadMonumentProgress(): MonumentProgressState {
  try {
    const raw = localStorage.getItem(MONUMENT_STORAGE_KEY);
    if (!raw) {
      return {
        discoveredIds: [],
        photographedIds: [],
        readInscriptionIds: [],
        solvedPuzzleIds: [],
        restoredStages: {},
      };
    }
    const p = JSON.parse(raw) as Partial<MonumentProgressState>;
    return {
      discoveredIds: Array.isArray(p.discoveredIds) ? p.discoveredIds : [],
      photographedIds: Array.isArray(p.photographedIds) ? p.photographedIds : [],
      readInscriptionIds: Array.isArray(p.readInscriptionIds) ? p.readInscriptionIds : [],
      solvedPuzzleIds: Array.isArray(p.solvedPuzzleIds) ? p.solvedPuzzleIds : [],
      restoredStages: p.restoredStages && typeof p.restoredStages === 'object' ? p.restoredStages : {},
    };
  } catch {
    return {
      discoveredIds: [],
      photographedIds: [],
      readInscriptionIds: [],
      solvedPuzzleIds: [],
      restoredStages: {},
    };
  }
}

export function saveMonumentProgress(state: MonumentProgressState): void {
  try {
    localStorage.setItem(MONUMENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
