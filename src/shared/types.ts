export type RarityId =
  | 'common'
  | 'uncommon'
  | 'fine'
  | 'rare'
  | 'superior'
  | 'epic'
  | 'legendary'
  | 'mythical'
  | 'ancient'
  | 'divine';

export type ConditionId = 'damaged' | 'worn' | 'preserved' | 'excellent' | 'pristine';

export type ArtifactCategory =
  | 'pottery'
  | 'coin'
  | 'statue'
  | 'amulet'
  | 'fossil'
  | 'weapon'
  | 'jewellery'
  | 'relic';

export type BuildingCategory =
  | 'foundation'
  | 'wall'
  | 'opening'
  | 'roof'
  | 'structure'
  | 'room'
  | 'farm'
  | 'utility'
  | 'defence';

export type PropCategory =
  | 'furniture'
  | 'decorations'
  | 'storage'
  | 'workshop'
  | 'kitchen'
  | 'farming'
  | 'animal'
  | 'lighting'
  | 'defence_utility'
  | 'outdoor';

export interface RarityDef {
  id: RarityId;
  name: string;
  tier: number;
  color: string;
  glow: string;
  bgTint: string;
  valueMult: number;
  dropWeight: number;
  metalness: number;
  emissiveIntensity: number;
}

export interface ConditionDef {
  id: ConditionId;
  name: string;
  valueMult: number;
  wearRoughness: number;
  color: string;
}

export interface BuildingTypeDef {
  id: string;
  name: string;
  category: BuildingCategory;
  tier: 1 | 2 | 3 | 4;
  width: number;
  height: number;
  depth: number;
  costGold: number;
  durability: number;
  material: 'wood' | 'mudbrick' | 'sandstone' | 'reinforced' | 'marble' | 'glass' | 'metal';
  isDoor?: boolean;
  isFloor?: boolean;
  isRoof?: boolean;
  isStairs?: boolean;
  isTeleport?: boolean;
  isVault?: boolean;
  isGreenhouse?: boolean;
  isShelter?: boolean;
  isTurret?: boolean;
  isLight?: boolean;
  solid: boolean;
  upgradeTo?: string;
  description: string;
}

export interface PropTypeDef {
  id: string;
  name: string;
  category: PropCategory;
  width: number;
  height: number;
  depth: number;
  costGold: number;
  solid: boolean;
  interactive?: 'storage' | 'bed' | 'workbench' | 'kitchen' | 'teleport' | 'water' | 'alarm' | 'camera' | 'light' | 'fertilizer' | 'display' | 'shop';
  colorHex: string;
  accentHex: string;
  description: string;
}

export interface CropDef {
  id: string;
  name: string;
  seedCost: number;
  sellPrice: number;
  growthSeconds: number;
  waterNeed: number;
  yieldMin: number;
  yieldMax: number;
  colorHex: string;
  accentHex: string;
  isTree?: boolean;
  nutrition: number;
  hydration: number;
}

export interface AnimalDef {
  id: string;
  name: string;
  domestic: boolean;
  costGold: number;
  productName: string;
  productValue: number;
  productSeconds: number;
  speed: number;
  scale: number;
  colorHex: string;
  accentHex: string;
  diet: 'grain' | 'produce' | 'grass';
}

export interface ArtifactItem {
  id: string;
  name: string;
  category: ArtifactCategory;
  rarity: RarityId;
  condition: ConditionId;
  era: string;
  regionId: string;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  weightKg: number;
  gridW: number;
  gridH: number;
  baseValue: number;
  marketValue: number;
  shapeVariant: number;
  materialSeed: number;
  protected?: boolean;
  discoveredBy?: string;
  discoveredAt?: number;
  authenticated?: boolean;
  translated?: boolean;
}

export type GenericItemKind = 'tool' | 'consumable' | 'material' | 'seed' | 'crop' | 'product' | 'ingot' | 'storm_breaker';

export interface InventoryItem {
  uid: string;
  kind: 'artifact' | GenericItemKind;
  refId: string;
  name: string;
  quantity: number;
  rarity: RarityId;
  weightKg: number;
  gridW: number;
  gridH: number;
  value: number;
  durability?: number;
  maxDurability?: number;
  energy?: number;
  protected?: boolean;
  artifact?: ArtifactItem;
}

export interface WorldBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  kind: 'building' | 'prop' | 'world' | 'door' | 'rock' | 'cliff' | 'water_edge';
  solid: boolean;
  isOpen?: boolean;
  ownerId?: string;
  label?: string;
}

export interface PlacedBuilding {
  id: string;
  typeId: string;
  ownerId: string;
  ownerName: string;
  baseId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  rotX?: number;
  rotZ?: number;
  materialVariant?: string;
  elevationOffset?: number;
  hp: number;
  maxHp: number;
  isOpen?: boolean;
  locked?: boolean;
  tier: number;
  materialLevel: number;
  createdAt: number;
  breachProgress?: number; // 0..1 when hit by Epic Storm Breaker
  breachAttackerId?: string;
  breachAttackerName?: string;
  breachStartedAt?: number;
}

export interface PlacedProp {
  id: string;
  typeId: string;
  ownerId: string;
  baseId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  isOn?: boolean;
  storedItems?: InventoryItem[];
  displayArtifact?: ArtifactItem;
  createdAt: number;
}

export interface FarmPlot {
  id: string;
  ownerId: string;
  baseId: string;
  x: number;
  y: number;
  z: number;
  cropId: string | null;
  stage: number; // 0 empty, 1 planted, 2 sprout, 3 growing, 4 mature
  progress: number; // 0..1
  moisture: number; // 0..100
  fertility: number; // 0..100
  fertilized: boolean;
  inGreenhouse: boolean;
  updatedAt: number;
}

export interface OwnedAnimal {
  id: string;
  speciesId: string;
  ownerId: string;
  baseId: string;
  name: string;
  x: number;
  y: number;
  z: number;
  hunger: number; // 0..100
  water: number; // 0..100
  health: number; // 0..100
  productReady: number; // 0..1
  age: number;
  shelterBonus: boolean;
  updatedAt: number;
}

export interface PlayerBase {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  x: number;
  y: number;
  z: number;
  radius: number;
  permittedIds: string[];
  protectedNewbieUntil: number;
  alarmEnabled: boolean;
  camerasEnabled: boolean;
  teleportEnabled: boolean;
  createdAt: number;
}

export interface RaidRecord {
  id: string;
  baseId: string;
  baseName: string;
  defenderName: string;
  attackerTeam: string;
  attackerName: string;
  status: 'active' | 'defended' | 'breached' | 'ended';
  doorStatus: 'secure' | 'breaching' | 'breached';
  startedAt: number;
  endsAt: number;
  breachDurationSec: number;
  breachProgress: number;
  lossesSummary: string;
}

export interface StormBreakerEventState {
  active: boolean;
  eventId: string;
  merchantX: number;
  merchantY: number;
  merchantZ: number;
  merchantRegion: string;
  priceGold: number;
  priceIngots: number;
  soldOut: boolean;
  buyerName: string | null;
  startedAt: number;
  endsAt: number;
}

export interface CustomMarker {
  id: string;
  x: number;
  z: number;
  label: string;
  color: string;
  kind: 'pin' | 'favorite' | 'treasure' | 'camp';
}

export interface OutfitConfig {
  presetId: string;
  robe: string;
  cloak: string;
  hat: string;
  hair: string;
  skin: string;
}

export interface WorkerRecord {
  id: string;
  role: 'builder' | 'farmer' | 'guard' | 'merchant' | 'miner' | 'transporter' | 'archaeologist';
  name: string;
  hiredAt: number;
  baseId: string;
}

export interface MuseumEntry {
  id: string;
  artifact: ArtifactItem;
  plaque: string;
  exhibitedAt: number;
}

export interface AuctionListing {
  id: string;
  sellerId: string;
  sellerName: string;
  item: InventoryItem;
  priceGold: number;
  createdAt: number;
}

export interface TownRecord {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  x: number;
  z: number;
  tier: 1 | 2 | 3 | 4;
  population: number;
  buildingsCount: number;
  createdAt: number;
  budget?: number;
  taxRate?: number;
  happiness?: number;
  services?: string[];
  votes?: Record<string, number>;
  mayorName?: string;
}

export interface ProfessionProgress {
  level: number;
  xp: number;
}

export interface BusinessRecord {
  id: string;
  kind: string;
  name: string;
  ownerId: string;
  ownerName: string;
  tier: number;
  staffCount: number;
  wagePerStaff: number;
  reputation: number;
  uncollectedGold: number;
  createdAt: number;
}

export interface GuildRecord {
  id: string;
  name: string;
  motto: string;
  leaderId: string;
  leaderName: string;
  memberIds: string[];
  treasuryGold: number;
  score: number;
  createdAt: number;
}

export interface PhotoRecord {
  id: string;
  subject: string;
  kind: 'wildlife' | 'landmark' | 'npc' | 'artifact';
  location: string;
  takenAt: number;
  rewardGold: number;
}

export interface RaceEntry {
  playerId: string;
  playerName: string;
  mount: string;
  timeSec: number;
  finishedAt: number;
}

export interface BossLiveState {
  id: string;
  name: string;
  title: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  phase: number;
  phases: number;
  alive: boolean;
  respawnAt: number;
}

export interface WorldEventState {
  id: string;
  title: string;
  description: string;
  kind: 'festival' | 'caravan' | 'relic_surge' | 'eclipse' | 'sandstorm_rush';
  active: boolean;
  endsAt: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  level: number;
  xp: number;
  gold: number;
  discoveries: number;
  rareNpcs: number;
  achievements: number;
}

export interface ExpansionSnapshot {
  weather: 'clear' | 'sandstorm' | 'rain' | 'thunderstorm' | 'fog';
  towns: TownRecord[];
  auctionListings: AuctionListing[];
  bosses: BossLiveState[];
  activeWorldEvent: WorldEventState | null;
  leaderboards: LeaderboardEntry[];
  publicMuseums: Array<{ ownerId: string; ownerName: string; items: MuseumEntry[] }>;
  marketTrends?: Record<string, number>;
  guilds?: GuildRecord[];
  raceBoard?: RaceEntry[];
  businessesCount?: number;
  publicBusinesses?: BusinessRecord[];
  simulatedPopulation?: number;
  activeCelebration?: { id: string; name: string; hostName: string; endsAt: number } | null;
}

export interface PlayerProfile {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  heldTool: string;
  health: number;
  hunger: number;
  thirst: number;
  stamina: number;
  teleportEnergy: number;
  gold: number;
  goldIngots: number;
  backpackTier: 1 | 2 | 3 | 4;
  hasStormBreaker: boolean;
  stormBreakerEnergy: number;
  xp: number;
  level: number;
  inCombat: boolean;
  lastSafePos: { x: number; y: number; z: number } | null;
  homeBaseId: string | null;
  discoveredSites: string[];
  discoveredRegions: string[];
  inventory: InventoryItem[];
  vault: InventoryItem[];
  bankGold: number;
  markers: CustomMarker[];
  friends: string[];
  teamName: string;
  // Expansion fields (safely defaulted on load)
  metNpcIds?: string[];
  npcInteractions?: Record<string, number>;
  npcReputation?: Record<string, number>;
  missionProgress?: Record<string, number>;
  claimedMissionIds?: string[];
  museumItems?: MuseumEntry[];
  achievements?: string[];
  ownedWorkers?: WorkerRecord[];
  foundTreasureMaps?: string[];
  visitedUndergroundIds?: string[];
  outfit?: OutfitConfig;
  mountedSpecies?: string | null;
  townId?: string | null;
  // Master specification fields
  professions?: Record<string, ProfessionProgress>;
  businesses?: BusinessRecord[];
  discoveredLandmarks?: string[];
  completedContracts?: string[];
  ownedTransports?: string[];
  mountColor?: string;
  mountGeneration?: number;
  guildId?: string | null;
  photos?: PhotoRecord[];
  activeRaceStartAt?: number | null;
  // Treasure hunting & physical shop progression fields
  digSpeedLevel?: number;
  digDepthLevel?: number;
  ownedUpgrades?: string[];
  totalTreasureEarned?: number;
  backpackSlots?: number;
}

export interface RemotePlayerSnapshot {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  heldTool: string;
  teamName: string;
  hasStormBreaker: boolean;
  outfit?: OutfitConfig;
  mountedSpecies?: string | null;
}

export interface TradeOffer {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  offerGold: number;
  offerItemUid: string | null;
  offerItemName: string | null;
  requestGold: number;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
}

export interface NotificationMsg {
  id: string;
  title: string;
  body: string;
  kind: 'info' | 'discovery' | 'warning' | 'raid' | 'storm' | 'economy';
  color?: string;
  timestamp: number;
}

export interface SundayRaidSchedule {
  enabled: boolean;
  dayOfWeek: number; // 0 = Sunday
  startHourUtc: number;
  endHourUtc: number;
  forceActive: boolean; // Admin override for live event window
  breachDurationSec: number; // 330s (~5.5 min)
  offlineProtection: boolean;
}

export interface WorldSyncSnapshot {
  player: PlayerProfile;
  players: RemotePlayerSnapshot[];
  bases: PlayerBase[];
  buildings: PlacedBuilding[];
  props: PlacedProp[];
  farmPlots: FarmPlot[];
  animals: OwnedAnimal[];
  excavatedSiteIds: string[];
  raidSchedule: SundayRaidSchedule;
  activeRaids: RaidRecord[];
  raidHistory: RaidRecord[];
  stormEvent: StormBreakerEventState;
  tradeOffers: TradeOffer[];
  serverTime: number;
  dayTime: number; // 0..1 cycle
  expansion?: ExpansionSnapshot;
  dugHoles?: Array<{
    id: string;
    x: number;
    y: number;
    z: number;
    depth: number;
    maxDepth: number;
    treasure?: unknown;
    pickedUp: boolean;
    emptyChecked: boolean;
  }>;
  collectedTreasureIds?: string[];
}

export interface RegionDef {
  id: string;
  name: string;
  areaKm2: number;
  centerX: number;
  centerZ: number;
  radius: number;
  groundColor: string;
  accentColor: string;
  fogColor: string;
  skyTint: string;
  elevationScale: number;
  roughness: number;
  rockDensity: number;
  palmDensity: number;
  bushDensity: number;
  ruinDensity: number;
  dangerLevel: 0 | 1 | 2 | 3;
  lootBonus: number;
  description: string;
}

export interface SettlementDef {
  id: string;
  name: string;
  kind: 'imperial_city' | 'trading_town' | 'oasis_village' | 'abandoned' | 'arch_camp' | 'caravan_camp';
  regionId: string;
  x: number;
  z: number;
  radius: number;
  buildingCount: number;
  safeZone: boolean;
  specialty: ArtifactCategory;
  priceMultipliers: Record<ArtifactCategory, number>;
}

export interface PoiDef {
  id: string;
  name: string;
  kind:
    | 'temple'
    | 'fort'
    | 'tomb'
    | 'cave'
    | 'ruined_village'
    | 'bridge'
    | 'well'
    | 'excavation_site'
    | 'treasure_chamber'
    | 'monument'
    | 'shrine'
    | 'pirate_camp';
  regionId: string;
  x: number;
  z: number;
  depthM: number;
  dangerLevel: 0 | 1 | 2 | 3;
  hidden?: boolean;
  underground?: boolean;
}
