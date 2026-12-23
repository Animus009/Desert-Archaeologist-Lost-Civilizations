import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ANIMAL_MAP,
  BACKPACK_TIERS,
  BUILDING_MAP,
  CONSUMABLES,
  CROP_MAP,
  PROP_MAP,
  RARITY_MAP,
  TOOLS,
} from './src/shared/catalog';
import {
  buildOrientedAABB,
  buildingToCollider,
  propToCollider,
  recoverSafePosition,
  resolvePlayerMovement,
  runCollisionQA,
  separateFromPeople,
  STATIC_WORLD_COLLIDERS,
  validatePlacement,
} from './src/shared/collision';
import { BUILD_MATERIAL_MAP } from './src/shared/modularBuilding';
import {
  BASE_MATERIAL_MAP,
  BASE_UPGRADE_MAP,
  getBlueprintCost,
  getUpgradeCost,
  PREBUILT_BLUEPRINT_MAP,
  type BaseMaterialStyleId,
  type BaseUpgradeId,
  type PlacedPreBuiltBase,
} from './src/shared/baseBlueprints';
import { isInsidePathClearance } from './src/shared/pathClearance';
import { getMonumentRestorationStages, MONUMENT_MAP } from './src/shared/monuments';
import {
  ACHIEVEMENTS,
  DISCOVERABLE_NPCS,
  GUARDIAN_BOSSES,
  MISSIONS,
  OUTFIT_PRESETS,
  SETTLEMENT_POPULATION_TARGETS,
  TREASURE_MAPS,
  UNDERGROUND_CIVILIZATIONS,
  WEATHER_MODES,
  WORKER_ROLES,
  type WeatherMode,
} from './src/shared/expansionData';
import {
  ARCHAEOLOGY_CONTRACTS,
  BUSINESS_MAP,
  CONDITION_ORDER,
  MASTER_LANDMARKS,
  MOUNT_COAT_COLORS,
  PROFESSION_MAP,
  PROFESSIONS,
  PUBLIC_SERVICES,
  SOCIAL_CELEBRATIONS,
  TRANSPORT_MODES,
  WORLD_EVENT_POOL,
} from './src/shared/masterData';
import {
  findBuriedTreasureNear,
  getBackpackSlotLimit,
  getShopOfferPrice,
  isSuitableDigSand,
  SHOP_CATALOG,
  SHOP_MAP,
  type DugHoleState,
  type ShopId,
} from './src/shared/treasureLoot';
import type {
  AuctionListing,
  BossLiveState,
  BusinessRecord,
  ExpansionSnapshot,
  FarmPlot,
  GuildRecord,
  InventoryItem,
  LeaderboardEntry,
  NotificationMsg,
  OwnedAnimal,
  PhotoRecord,
  PlacedBuilding,
  PlacedProp,
  PlayerBase,
  PlayerProfile,
  RaceEntry,
  RaidRecord,
  RemotePlayerSnapshot,
  StormBreakerEventState,
  SundayRaidSchedule,
  TownRecord,
  TradeOffer,
  WorldBoxCollider,
  WorldEventState,
  WorldSyncSnapshot,
} from './src/shared/types';
import {
  generateArtifact,
  getRegionAt,
  getTerrainHeight,
  isRestrictedBuildZone,
  REGIONS,
  SETTLEMENTS,
  WORLD_STATS,
} from './src/shared/worldData';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const SAVE_PATH = path.join(DATA_DIR, 'world_state.json');

import type {
  ExpeditionRoomSnapshot,
  GameMode,
  PublicExpeditionSummary,
} from './src/shared/hudAndSaveTypes';

const EXPEDITION_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const EXPEDITION_MAX_PLAYERS = 20;
const digCooldownByPlayer = new Map<string, number>();
let cachedColliders: WorldBoxCollider[] | null = null;
let cachedCollidersAt = 0;
const expeditionRooms = new Map<string, ExpeditionRoomSnapshot>();
const joinAttempts = new Map<string, number[]>();

function generateInviteCode(): string {
  let code = '';
  do {
    const bytes = crypto.randomBytes(8);
    code = '';
    for (let i = 0; i < 8; i++) {
      code += EXPEDITION_ALPHABET[bytes[i] % EXPEDITION_ALPHABET.length];
    }
  } while (expeditionRooms.has(code));
  return code;
}

function getPublicExpeditions(): PublicExpeditionSummary[] {
  const out: PublicExpeditionSummary[] = [];
  for (const room of expeditionRooms.values()) {
    if (!room.isPublic) continue;
    const host = room.members.find((m) => m.playerId === room.hostId);
    out.push({
      code: room.code,
      name: room.name,
      mode: room.mode,
      hostName: host?.name ?? 'Host',
      playerCount: room.members.filter((m) => m.online).length,
      maxPlayers: room.maxPlayers,
      status: room.status,
    });
  }
  return out;
}

function broadcastRoom(room: ExpeditionRoomSnapshot, type: string, payload: unknown): void {
  const ids = new Set(room.members.map((m) => m.playerId));
  const msg = JSON.stringify({ type, payload });
  for (const c of clients) {
    if (c.playerId && ids.has(c.playerId) && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(msg);
    }
  }
}

function findPlayerRoom(playerId: string): ExpeditionRoomSnapshot | undefined {
  for (const r of expeditionRooms.values()) {
    if (r.members.some((m) => m.playerId === playerId)) return r;
  }
  return undefined;
}

function migrateHostIfNeeded(room: ExpeditionRoomSnapshot): void {
  const curHost = room.members.find((m) => m.playerId === room.hostId);
  if (curHost && curHost.online) return;
  const next = room.members.find((m) => m.online);
  if (next) {
    room.members.forEach((m) => { m.isHost = m.playerId === next.playerId; });
    room.hostId = next.playerId;
    broadcastRoom(room, 'notify', makeNote('Host Migrated', `${next.name} is now the expedition host.`, 'info', '#d8a64f'));
  }
}

function checkJoinRateLimit(playerId: string): boolean {
  const now = Date.now();
  const recent = (joinAttempts.get(playerId) ?? []).filter((t) => now - t < 30000);
  if (recent.length >= 8) {
    joinAttempts.set(playerId, recent);
    return false;
  }
  recent.push(now);
  joinAttempts.set(playerId, recent);
  return true;
}

interface PersistedWorld {
  players: Record<string, PlayerProfile>;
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
  dayTime: number;
  // Expansion state
  weather?: WeatherMode;
  towns?: TownRecord[];
  auctionListings?: AuctionListing[];
  bosses?: BossLiveState[];
  activeWorldEvent?: WorldEventState | null;
  // Master specification state
  marketTrends?: Record<string, number>;
  guilds?: GuildRecord[];
  preBuiltBases?: PlacedPreBuiltBase[];
  raceBoard?: RaceEntry[];
  activeCelebration?: { id: string; name: string; hostName: string; endsAt: number } | null;
  // Free-form desert treasure hunting persistence
  dugHoles?: DugHoleState[];
  collectedTreasureIds?: string[];
}

const DEFAULT_STORM_EVENT: StormBreakerEventState = {
  active: false,
  eventId: 'storm_evt_initial',
  merchantX: 118,
  merchantY: getTerrainHeight(118, -64),
  merchantZ: -64,
  merchantRegion: 'Golden Sands',
  priceGold: 2200,
  priceIngots: 1,
  soldOut: false,
  buyerName: null,
  startedAt: 0,
  endsAt: 0,
};

function createInitialBosses(): BossLiveState[] {
  return GUARDIAN_BOSSES.map((b) => ({
    id: b.id,
    name: b.name,
    title: b.title,
    x: b.x,
    z: b.z,
    hp: b.maxHp,
    maxHp: b.maxHp,
    phase: 1,
    phases: b.phases,
    alive: true,
    respawnAt: 0,
  }));
}

function createEmptyWorld(): PersistedWorld {
  return {
    players: {},
    bases: [],
    buildings: [],
    props: [],
    farmPlots: [],
    animals: [],
    excavatedSiteIds: [],
    raidSchedule: {
      enabled: true,
      dayOfWeek: 0, // Sunday
      startHourUtc: 14,
      endHourUtc: 22,
      forceActive: false,
      breachDurationSec: 330, // 5.5 minutes
      offlineProtection: true,
    },
    activeRaids: [],
    raidHistory: [],
    stormEvent: { ...DEFAULT_STORM_EVENT },
    tradeOffers: [],
    dayTime: 0.32, // warm sunlit morning
    weather: 'clear',
    towns: [],
    auctionListings: [],
    bosses: createInitialBosses(),
    activeWorldEvent: {
      id: 'evt_oasis_festival',
      title: 'Great Oasis Lantern Festival',
      description: 'Caravans gather across the capital—rare artifacts and wandering merchants roam the sands.',
      kind: 'festival',
      active: true,
      endsAt: Date.now() + 2 * 60 * 60 * 1000,
    },
    marketTrends: {
      pottery: 1.05,
      coin: 1.12,
      statue: 0.96,
      amulet: 1.15,
      fossil: 0.98,
      weapon: 1.04,
      jewellery: 1.18,
      relic: 1.22,
    },
    guilds: [],
    raceBoard: [],
    activeCelebration: null,
  };
}

let world: PersistedWorld = createEmptyWorld();

function loadWorld(): void {
  try {
    if (fs.existsSync(SAVE_PATH)) {
      const raw = fs.readFileSync(SAVE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedWorld>;
      world = {
        ...createEmptyWorld(),
        ...parsed,
        raidSchedule: { ...createEmptyWorld().raidSchedule, ...(parsed.raidSchedule ?? {}) },
        stormEvent: { ...DEFAULT_STORM_EVENT, ...(parsed.stormEvent ?? {}) },
        weather: parsed.weather ?? 'clear',
        towns: parsed.towns ?? [],
        auctionListings: parsed.auctionListings ?? [],
        bosses: parsed.bosses && parsed.bosses.length > 0 ? parsed.bosses : createInitialBosses(),
        activeWorldEvent: parsed.activeWorldEvent ?? createEmptyWorld().activeWorldEvent,
      };
      console.log(`[World] Loaded persistent state: ${Object.keys(world.players).length} players, ${world.bases.length} bases, ${world.buildings.length} buildings, ${world.props.length} props`);
    }
  } catch (err) {
    console.error('[World] Failed to load save, initializing clean state:', err);
    world = createEmptyWorld();
  }
}

let saveDirty = false;
function markDirty(): void {
  saveDirty = true;
}

function flushWorldSave(): void {
  if (!saveDirty) return;
  saveDirty = false;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${SAVE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(world));
    fs.renameSync(tmp, SAVE_PATH);
  } catch (err) {
    console.error('[World] Save failed:', err);
  }
}

loadWorld();

const PLAYER_COLORS = ['#d8a64f', '#2ea89c', '#e07a5f', '#60a5fa', '#a78bfa', '#84cc16', '#f472b6'];

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function ensureProfileDefaults(p: PlayerProfile): PlayerProfile {
  p.metNpcIds ??= [];
  p.npcInteractions ??= {};
  p.npcReputation ??= {};
  p.missionProgress ??= {};
  p.claimedMissionIds ??= [];
  p.museumItems ??= [];
  p.achievements ??= [];
  p.ownedWorkers ??= [];
  p.foundTreasureMaps ??= [];
  p.visitedUndergroundIds ??= [];
  p.outfit ??= {
    presetId: OUTFIT_PRESETS[0].id,
    robe: OUTFIT_PRESETS[0].robe,
    cloak: OUTFIT_PRESETS[0].cloak,
    hat: OUTFIT_PRESETS[0].hat,
    hair: OUTFIT_PRESETS[0].hair,
    skin: OUTFIT_PRESETS[0].skin,
  };
  p.mountedSpecies ??= null;
  p.townId ??= null;
  p.professions ??= {};
  for (const prof of PROFESSIONS) {
    p.professions[prof.id] ??= { level: 1, xp: 0 };
  }
  p.businesses ??= [];
  p.discoveredLandmarks ??= [];
  p.completedContracts ??= [];
  p.ownedTransports ??= ['camel'];
  p.mountColor ??= MOUNT_COAT_COLORS[0].hex;
  p.mountGeneration ??= 1;
  p.guildId ??= null;
  p.photos ??= [];
  p.activeRaceStartAt ??= null;
  return p;
}

function gainProfessionXp(p: PlayerProfile, profId: string, amount: number): boolean {
  ensureProfileDefaults(p);
  const slot = p.professions![profId];
  if (!slot) return false;
  slot.xp += Math.round(amount);
  const need = slot.level * 120;
  let leveled = false;
  if (slot.xp >= need) {
    slot.xp -= need;
    slot.level += 1;
    leveled = true;
  }
  return leveled;
}

function advanceMission(p: PlayerProfile, goalType: 'dig' | 'build' | 'farm' | 'boss' | 'npc' | 'trade', amount = 1): void {
  ensureProfileDefaults(p);
  for (const m of MISSIONS) {
    if (m.goalType === goalType) {
      p.missionProgress![m.id] = (p.missionProgress![m.id] ?? 0) + amount;
    }
  }
}

function unlockAchievement(ws: WebSocket | null, p: PlayerProfile, achId: string): void {
  ensureProfileDefaults(p);
  if (p.achievements!.includes(achId)) return;
  const def = ACHIEVEMENTS.find((a) => a.id === achId);
  if (!def) return;
  p.achievements!.push(achId);
  p.xp += 60;
  p.level = 1 + Math.floor(p.xp / 250);
  if (ws) sendNotify(ws, `Achievement Unlocked: ${def.name}`, def.description, 'discovery', '#e6b44c');
}

function buildExpansionSnapshot(): ExpansionSnapshot {
  const leaderboards: LeaderboardEntry[] = Object.values(world.players)
    .map((pl) => {
      ensureProfileDefaults(pl);
      return {
        id: pl.id,
        name: pl.name,
        level: pl.level,
        xp: pl.xp,
        gold: pl.gold + pl.bankGold,
        discoveries: pl.discoveredSites.length,
        rareNpcs: (pl.metNpcIds ?? []).filter((id) => id.startsWith('rare_')).length,
        achievements: (pl.achievements ?? []).length,
      };
    })
    .sort((a, b) => b.xp - a.xp || b.gold - a.gold)
    .slice(0, 20);

  const publicMuseums = Object.values(world.players)
    .filter((pl) => (pl.museumItems?.length ?? 0) > 0)
    .map((pl) => ({ ownerId: pl.id, ownerName: pl.name, items: pl.museumItems ?? [] }));

  const allBusinesses: BusinessRecord[] = [];
  for (const pl of Object.values(world.players)) {
    for (const biz of pl.businesses ?? []) allBusinesses.push(biz);
  }
  const basePop = 340 + (world.towns ?? []).reduce((acc, t) => acc + t.population, 0);
  const eventPopBonus = world.activeWorldEvent?.kind === 'festival' || world.activeCelebration ? 220 : 0;

  return {
    weather: world.weather ?? 'clear',
    towns: world.towns ?? [],
    auctionListings: world.auctionListings ?? [],
    bosses: world.bosses ?? createInitialBosses(),
    activeWorldEvent: world.activeWorldEvent ?? null,
    leaderboards,
    publicMuseums,
    marketTrends: world.marketTrends ?? {},
    guilds: world.guilds ?? [],
    raceBoard: (world.raceBoard ?? []).slice().sort((a, b) => a.timeSec - b.timeSec).slice(0, 10),
    businessesCount: allBusinesses.length,
    publicBusinesses: allBusinesses.slice(0, 24),
    simulatedPopulation: Math.min(700, basePop + eventPopBonus),
    activeCelebration: world.activeCelebration ?? null,
  };
}

function broadcastExpansion(): void {
  broadcast('expansion:update', buildExpansionSnapshot());
}

function getOrCreatePlayer(playerId: string, name: string): PlayerProfile {
  if (world.players[playerId]) {
    const p = ensureProfileDefaults(world.players[playerId]);
    if (name && name.trim().length > 0) p.name = name.trim().slice(0, 24);
    // Validate spawn isn't clipped inside any solid object
    const cols = getAllColliders();
    const safe = resolvePlayerMovement(p.x, p.y, p.z, p.x, p.y, p.z, cols);
    p.x = safe.x;
    p.y = safe.y;
    p.z = safe.z;
    return p;
  }

  const playerIndex = Object.keys(world.players).length;
  const ringAngle = (playerIndex * 2.39996) % (Math.PI * 2); // golden-angle spread so 15+ players never overlap!
  const ringRadius = playerIndex === 0 ? 0 : Math.min(5.2, 2.0 + Math.floor(playerIndex / 4) * 1.1);
  const startX = Number((Math.cos(ringAngle) * ringRadius).toFixed(2));
  const startZ = Number((8 + Math.sin(ringAngle) * ringRadius).toFixed(2));
  const startY = getTerrainHeight(startX, startZ);
  const color = PLAYER_COLORS[playerIndex % PLAYER_COLORS.length];

  const profile: PlayerProfile = {
    id: playerId,
    name: (name || 'Explorer').trim().slice(0, 24),
    color,
    x: startX,
    y: startY,
    z: startZ,
    yaw: 0, // strictly upright facing North toward oasis pool, courtyard dig sites & North Gate
    pitch: 0,
    heldTool: 'shovel',
    health: 100,
    hunger: 94,
    thirst: 92,
    stamina: 100,
    teleportEnergy: 100,
    gold: 250,
    goldIngots: 1,
    backpackTier: 1,
    hasStormBreaker: false,
    stormBreakerEnergy: 100,
    xp: 0,
    level: 1,
    inCombat: false,
    lastSafePos: { x: startX, y: startY, z: startZ },
    homeBaseId: null,
    discoveredSites: ['city_great_oasis'],
    discoveredRegions: ['great_oasis'],
    inventory: [
      { uid: uid('itm'), kind: 'consumable', refId: 'bread', name: 'Flatbread Ration', quantity: 3, rarity: 'common', weightKg: 0.3, gridW: 1, gridH: 1, value: 22 },
      { uid: uid('itm'), kind: 'consumable', refId: 'waterskin', name: 'Fresh Waterskin', quantity: 3, rarity: 'common', weightKg: 0.5, gridW: 1, gridH: 1, value: 18 },
      { uid: uid('itm'), kind: 'consumable', refId: 'animal_feed', name: 'Mixed Grain Feed', quantity: 2, rarity: 'common', weightKg: 1.2, gridW: 1, gridH: 1, value: 24 },
      { uid: uid('itm'), kind: 'seed', refId: 'wheat', name: 'Wheat Seeds', quantity: 4, rarity: 'common', weightKg: 0.1, gridW: 1, gridH: 1, value: 12 },
      { uid: uid('itm'), kind: 'seed', refId: 'tomato', name: 'Tomato Seeds', quantity: 2, rarity: 'uncommon', weightKg: 0.1, gridW: 1, gridH: 1, value: 22 },
      { uid: uid('itm'), kind: 'consumable', refId: 'teleport_cell', name: 'Aether Energy Cell', quantity: 2, rarity: 'fine', weightKg: 0.4, gridW: 1, gridH: 1, value: 95 },
    ],
    vault: [],
    bankGold: 200,
    markers: [],
    friends: [],
    teamName: 'Oasis Guild',
  };
  world.players[playerId] = profile;
  markDirty();
  return profile;
}

function getAllColliders(): WorldBoxCollider[] {
  const now = Date.now();
  if (cachedColliders && now - cachedCollidersAt < 650) {
    return cachedColliders;
  }
  const list: WorldBoxCollider[] = [...STATIC_WORLD_COLLIDERS];
  for (const b of world.buildings) {
    list.push(buildingToCollider(b));
  }
  for (const p of world.props) {
    list.push(propToCollider(p));
  }
  cachedColliders = list;
  cachedCollidersAt = now;
  return list;
}

function getInventoryWeight(p: PlayerProfile): number {
  return Number(p.inventory.reduce((acc, it) => acc + it.weightKg * it.quantity, 0).toFixed(2));
}

function getMaxWeight(p: PlayerProfile): number {
  return BACKPACK_TIERS[Math.max(0, p.backpackTier - 1)]?.maxWeightKg ?? 30;
}

function addOrStackItem(p: PlayerProfile, item: InventoryItem): void {
  if (item.kind !== 'artifact' && item.kind !== 'storm_breaker' && item.kind !== 'tool') {
    const existing = p.inventory.find((i) => i.kind === item.kind && i.refId === item.refId);
    if (existing) {
      existing.quantity += item.quantity;
      return;
    }
  }
  p.inventory.push(item);
}

function isSundayRaidWindowOpen(): boolean {
  if (!world.raidSchedule.enabled) return false;
  if (world.raidSchedule.forceActive) return true;
  const now = new Date();
  return (
    now.getUTCDay() === world.raidSchedule.dayOfWeek &&
    now.getUTCHours() >= world.raidSchedule.startHourUtc &&
    now.getUTCHours() < world.raidSchedule.endHourUtc
  );
}

function canEditBase(playerId: string, base: PlayerBase | undefined): boolean {
  if (!base) return true;
  if (base.ownerId === playerId) return true;
  return base.permittedIds.includes(playerId);
}

function makeNote(
  title: string,
  body: string,
  kind: NotificationMsg['kind'],
  color?: string,
): NotificationMsg {
  return { id: uid('note'), title, body, kind, color, timestamp: Date.now() };
}

interface ClientConn {
  ws: WebSocket;
  playerId: string | null;
}

const clients = new Set<ClientConn>();

function sendTo(ws: WebSocket, type: string, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  }
}

function broadcast(type: string, payload: unknown, excludeId?: string): void {
  const msg = JSON.stringify({ type, payload });
  for (const c of clients) {
    if (excludeId && c.playerId === excludeId) continue;
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(msg);
    }
  }
}

function sendNotify(ws: WebSocket, title: string, body: string, kind: NotificationMsg['kind'], color?: string): void {
  sendTo(ws, 'notify', makeNote(title, body, kind, color));
}

function broadcastNotify(title: string, body: string, kind: NotificationMsg['kind'], color?: string): void {
  broadcast('notify', makeNote(title, body, kind, color));
}

function getOnlineSnapshots(): RemotePlayerSnapshot[] {
  const out: RemotePlayerSnapshot[] = [];
  const seen = new Set<string>();
  for (const c of clients) {
    if (!c.playerId || seen.has(c.playerId)) continue;
    const p = world.players[c.playerId];
    if (!p) continue;
    seen.add(c.playerId);
    out.push({
      id: p.id,
      name: p.name,
      color: p.color,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      heldTool: p.heldTool,
      teamName: p.teamName,
      hasStormBreaker: p.hasStormBreaker,
      outfit: p.outfit,
      mountedSpecies: p.mountedSpecies,
    });
  }
  return out;
}

function isPlayerOnline(playerId: string): boolean {
  for (const c of clients) {
    if (c.playerId === playerId && c.ws.readyState === WebSocket.OPEN) return true;
  }
  return false;
}

function buildSnapshot(player: PlayerProfile): WorldSyncSnapshot {
  return {
    player,
    players: getOnlineSnapshots(),
    bases: world.bases,
    buildings: world.buildings,
    props: world.props,
    farmPlots: world.farmPlots,
    animals: world.animals,
    excavatedSiteIds: world.excavatedSiteIds,
    raidSchedule: world.raidSchedule,
    activeRaids: world.activeRaids,
    raidHistory: world.raidHistory.slice(-40),
    stormEvent: world.stormEvent,
    tradeOffers: world.tradeOffers.filter((t) => t.status === 'pending'),
    serverTime: Date.now(),
    dayTime: world.dayTime,
    expansion: buildExpansionSnapshot(),
    dugHoles: (world.dugHoles ?? []).slice(-180),
    collectedTreasureIds: world.collectedTreasureIds ?? [],
  };
}

function pushPlayerSync(ws: WebSocket, p: PlayerProfile): void {
  sendTo(ws, 'player:update', p);
}

function spawnStormBreakerEvent(customX?: number, customZ?: number): void {
  const spots: Array<[number, number, string]> = [
    [98, -72, 'Great Oasis'],
    [-124, 58, 'Great Oasis'],
    [164, -22, 'Golden Sands'],
    [-92, -126, 'Ancient Kingdom'],
    [122, 108, 'Dune Expanse'],
  ];
  const pick = spots[Math.floor(Math.random() * spots.length)];
  const mx = typeof customX === 'number' ? customX : pick[0];
  const mz = typeof customZ === 'number' ? customZ : pick[1];
  const region = getRegionAt(mx, mz);
  const now = Date.now();
  world.stormEvent = {
    active: true,
    eventId: uid('storm_evt'),
    merchantX: mx,
    merchantY: getTerrainHeight(mx, mz),
    merchantZ: mz,
    merchantRegion: region.name,
    priceGold: 2000,
    priceIngots: 1,
    soldOut: false,
    buyerName: null,
    startedAt: now,
    endsAt: now + 30 * 60 * 1000,
  };
  markDirty();
  broadcast('storm:update', world.stormEvent);
  broadcastNotify(
    'EPIC STORM BREAKER EVENT',
    `A travelling merchant has arrived in ${region.name} (${Math.round(mx)}, ${Math.round(mz)}) with exactly 1 Epic Storm Breaker! Check your minimap and compass.`,
    'storm',
    '#38bdf8',
  );
}

function handleAction(conn: ClientConn, msg: { type: string; payload?: Record<string, unknown> }): void {
  const { type, payload = {} } = msg;

  if (type === 'player:join') {
    const requestedId = String(payload.playerId || uid('plr')).slice(0, 64);
    const requestedName = String(payload.name || 'Explorer').slice(0, 24);
    conn.playerId = requestedId;
    const p = getOrCreatePlayer(requestedId, requestedName);
    sendTo(conn.ws, 'world:init', buildSnapshot(p));
    sendTo(conn.ws, 'prebuilt:sync', world.preBuiltBases ?? []);
    broadcast('players:update', getOnlineSnapshots(), p.id);
    return;
  }

  if (!conn.playerId) return;
  const p = world.players[conn.playerId];
  if (!p) return;

  switch (type) {
    case 'player:move': {
      const tx = Number(payload.x);
      const ty = Number(payload.y);
      const tz = Number(payload.z);
      const yaw = Number(payload.yaw);
      const pitch = Number(payload.pitch);
      const heldTool = String(payload.heldTool || p.heldTool);
      if (!Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz)) return;

      // Reject impossible speed / teleport exploits (max ~22m per update window)
      const jumpDist = Math.hypot(tx - p.x, tz - p.z);
      if (jumpDist > 26) {
        sendTo(conn.ws, 'player:correct', { x: p.x, y: p.y, z: p.z, reason: 'Invalid movement speed rejected by server' });
        return;
      }

      const cols = getAllColliders();
      const res = resolvePlayerMovement(p.x, p.y, p.z, tx, ty, tz, cols);
      const otherPlayers: Array<{ x: number; z: number; radius: number; y: number }> = [];
      for (const c of clients) {
        if (!c.playerId || c.playerId === p.id) continue;
        const op = world.players[c.playerId];
        if (op) otherPlayers.push({ x: op.x, z: op.z, radius: 0.44, y: op.y });
      }
      const sep = separateFromPeople(res.x, res.z, 0.44, otherPlayers, res.y);
      p.x = sep.x;
      p.y = res.y;
      p.z = sep.z;
      p.yaw = Number.isFinite(yaw) ? yaw : p.yaw;
      p.pitch = Number.isFinite(pitch) ? pitch : p.pitch;
      p.heldTool = heldTool;

      // Track discovered regions
      const region = getRegionAt(p.x, p.z);
      if (!p.discoveredRegions.includes(region.id)) {
        p.discoveredRegions.push(region.id);
        p.xp += 45;
        sendNotify(conn.ws, 'New Region Discovered', `${region.name} — ${region.description}`, 'discovery', '#d8a64f');
        pushPlayerSync(conn.ws, p);
      }

      if (Math.hypot(tx - res.x, tz - res.z) > 1.8) {
        sendTo(conn.ws, 'player:correct', { x: res.x, y: res.y, z: res.z, reason: 'Collision corrected' });
      }
      broadcast('players:delta', {
        id: p.id,
        x: Math.round(p.x * 100) / 100,
        y: Math.round(p.y * 100) / 100,
        z: Math.round(p.z * 100) / 100,
        yaw: Math.round(p.yaw * 1000) / 1000,
        heldTool: p.heldTool,
      }, p.id);
      return;
    }

    case 'player:survival': {
      const clampStat = (val: unknown, fallback: number) => {
        const n = Number(val ?? fallback);
        return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : fallback;
      };
      p.hunger = clampStat(payload.hunger, p.hunger);
      p.thirst = clampStat(payload.thirst, p.thirst);
      p.stamina = clampStat(payload.stamina, p.stamina);
      p.health = clampStat(payload.health, p.health);
      p.inCombat = Boolean(payload.inCombat);
      return;
    }

    case 'dig:excavate': {
      const siteId = String(payload.siteId || '');
      const x = Number(payload.x ?? p.x);
      const z = Number(payload.z ?? p.z);
      const usingBrush = Boolean(payload.usingBrush);
      const scannerBonus = Boolean(payload.scannerBonus);

      if (!siteId || !Number.isFinite(x) || !Number.isFinite(z)) return;
      if (world.excavatedSiteIds.includes(siteId)) {
        sendNotify(conn.ws, 'Already Excavated', 'This site has already been cleared of relics.', 'warning');
        return;
      }
      if (Math.hypot(p.x - x, p.z - z) > 14) {
        sendNotify(conn.ws, 'Too Far', 'Move closer to the excavation mound.', 'warning');
        return;
      }

      const region = getRegionAt(x, z);
      const artifact = generateArtifact(siteId, region.id, usingBrush, scannerBonus, p.name);
      const currentW = getInventoryWeight(p);
      if (currentW + artifact.weightKg > getMaxWeight(p)) {
        sendNotify(
          conn.ws,
          'Backpack Overweight',
          `Cannot carry ${artifact.name} (${artifact.weightKg} kg). Sell items or upgrade your backpack.`,
          'warning',
          '#d94a38',
        );
        return;
      }

      world.excavatedSiteIds.push(siteId);
      if (!p.discoveredSites.includes(siteId)) p.discoveredSites.push(siteId);
      const rarityDef = RARITY_MAP[artifact.rarity];
      p.xp += 25 + rarityDef.tier * 22;
      p.level = 1 + Math.floor(p.xp / 250);

      const invItem: InventoryItem = {
        uid: uid('art'),
        kind: 'artifact',
        refId: artifact.id,
        name: artifact.name,
        quantity: 1,
        rarity: artifact.rarity,
        weightKg: artifact.weightKg,
        gridW: artifact.gridW,
        gridH: artifact.gridH,
        value: artifact.marketValue,
        artifact,
      };
      p.inventory.push(invItem);
      advanceMission(p, 'dig', 1);
      gainProfessionXp(p, 'archaeologist', 32);
      unlockAchievement(conn.ws, p, 'ach_first_dig');
      if (p.discoveredSites.length >= 5) unlockAchievement(conn.ws, p, 'ach_collector_5');
      markDirty();

      broadcast('world:site_excavated', { siteId });
      sendTo(conn.ws, 'dig:reward', { artifact, item: invItem });
      pushPlayerSync(conn.ws, p);
      if (rarityDef.tier >= 6) {
        broadcastNotify(
          `${rarityDef.name} Discovery!`,
          `${p.name} unearthed a ${rarityDef.name} ${artifact.name} (${artifact.heightCm} cm) in ${region.name}!`,
          'discovery',
          rarityDef.color,
        );
      } else {
        sendNotify(
          conn.ws,
          `${rarityDef.name} Artifact Found`,
          `${artifact.name} · ${artifact.condition.toUpperCase()} · ${artifact.heightCm} cm · ${artifact.weightKg} kg`,
          'discovery',
          rarityDef.color,
        );
      }
      return;
    }

    case 'treasure:dig': {
      const tx = Number(payload.x ?? p.x);
      const tz = Number(payload.z ?? p.z);
      const usingBrush = Boolean(payload.usingBrush);
      const now = Date.now();
      if (!Number.isFinite(tx) || !Number.isFinite(tz)) return;
      // Per-player dig rate limit so spam clicking doesn't flood 15-player rooms
      const lastDig = digCooldownByPlayer.get(p.id) ?? 0;
      if (now - lastDig < 200) return;
      digCooldownByPlayer.set(p.id, now);

      if (Math.hypot(p.x - tx, p.z - tz) > 7.5) {
        sendNotify(conn.ws, 'Too Far', 'Move closer to the spot you want to dig.', 'warning');
        return;
      }
      const suit = isSuitableDigSand(tx, tz);
      if (!suit.ok) {
        sendNotify(conn.ws, 'Cannot Dig Here', suit.reason ?? 'Look for open desert sand.', 'warning');
        return;
      }

      if (!world.dugHoles) world.dugHoles = [];
      if (!world.collectedTreasureIds) world.collectedTreasureIds = [];
      const collectedSet = new Set(world.collectedTreasureIds);

      // Reuse nearby active hole within 1.55m so repeated strikes deepen the SAME crater!
      let hole = world.dugHoles.find((h) => !h.pickedUp && Math.hypot(h.x - tx, h.z - tz) < 1.55);
      const speedBonus = (p.digSpeedLevel ?? 1) >= 3 ? 2 : 1;
      const stormMult = world.weather === 'sandstorm' ? 0.5 : 1.0; // wind refills holes 2x faster during sandstorms!
      const nearbyHidden = findBuriedTreasureNear(tx, tz, 6.2, collectedSet);

      if (!hole) {
        const maxDepth = nearbyHidden ? nearbyHidden.depthRequired : 2;
        hole = {
          id: uid('hole'),
          x: tx,
          y: getTerrainHeight(tx, tz),
          z: tz,
          depth: Math.min(maxDepth, 1),
          maxDepth,
          pickedUp: false,
          emptyChecked: false,
          createdAt: now,
          lastDugAt: now,
          resetAt: now + Math.round(45000 * stormMult), // partial abandoned holes refill after 45s
          refillDurationMs: Math.round(14000 * stormMult),
          dugBy: p.id,
        };
        world.dugHoles.push(hole);
        // Protect uncollected treasure holes from eviction under 15-player load!
        if (world.dugHoles.length > 420) {
          const evictIdx = world.dugHoles.findIndex((h) => h.emptyChecked || h.pickedUp);
          if (evictIdx >= 0) world.dugHoles.splice(evictIdx, 1);
        }
      } else {
        if (hole.treasure && !hole.pickedUp) {
          sendNotify(conn.ws, 'Treasure Exposed!', `Press [E] to collect ${hole.treasure.name} or Right-Click to inspect.`, 'info', '#f5be4f');
          return;
        }
        if (hole.emptyChecked) {
          sendNotify(conn.ws, 'Empty Sand', 'Wind is refilling this hole — try a fresh spot nearby.', 'info');
          return;
        }
        hole.depth = Math.min(hole.maxDepth, hole.depth + speedBonus);
        hole.lastDugAt = now;
        hole.resetAt = now + Math.round(45000 * stormMult);
      }

      // Check if digging reached the burial depth of a real hidden treasure!
      if (hole.depth >= hole.maxDepth && !hole.treasure && !hole.emptyChecked) {
        if (nearbyHidden && !collectedSet.has(nearbyHidden.id)) {
          // Reveal actual 3D treasure inside the carved pit (uncollected until player presses E)
          hole.treasure = nearbyHidden;
          hole.resetAt = now + Math.round(120000 * stormMult); // give player 2 min to inspect/collect before wind re-buries it
          hole.refillDurationMs = Math.round(18000 * stormMult);
          p.xp += 12;
          advanceMission(p, 'dig', 1);
          gainProfessionXp(p, 'archaeologist', 20);
          unlockAchievement(conn.ws, p, 'ach_first_dig');
          const rDef = RARITY_MAP[nearbyHidden.rarity];
          sendNotify(
            conn.ws,
            `${rDef.name} Item Uncovered!`,
            `${nearbyHidden.name} (${nearbyHidden.conditionLabel}) — Right-Click to inspect or [E] to collect!`,
            'discovery',
            rDef.color,
          );
        } else {
          hole.emptyChecked = true;
          hole.resetAt = now + Math.round(20000 * stormMult); // empty hole resets smoothly in 20s!
          hole.refillDurationMs = Math.round(12000 * stormMult);
          const hint = findBuriedTreasureNear(tx, tz, 14, collectedSet);
          if (hint) {
            const dx = hint.x - tx;
            const dz = hint.z - tz;
            const dir = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'east' : 'west') : (dz > 0 ? 'south' : 'north');
            sendNotify(conn.ws, 'Loose Soil — Close!', `Nothing right here, but disturbed sand leads ${Math.round(Math.hypot(dx, dz))}m ${dir}.`, 'info');
          } else {
            sendNotify(conn.ws, 'Only Sand & Pebbles', 'Hole will refill automatically. Try another dune or bring a Metal Detector.', 'info');
          }
        }
      }

      markDirty();
      // Delta broadcast (single hole) instead of blasting all 180 holes -> 98% less bandwidth for 15 players!
      broadcast('world:hole_upsert', { hole });
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'treasure:pickup': {
      const holeId = String(payload.holeId || '');
      const now = Date.now();
      if (!world.dugHoles) world.dugHoles = [];
      if (!world.collectedTreasureIds) world.collectedTreasureIds = [];
      const hole = world.dugHoles.find((h) => h.id === holeId);
      if (!hole || !hole.treasure || hole.pickedUp) {
        sendNotify(conn.ws, 'Already Collected', 'Someone already picked up this treasure.', 'warning');
        return;
      }
      if (Math.hypot(p.x - hole.x, p.z - hole.z) > 6.5) {
        sendNotify(conn.ws, 'Too Far', 'Step closer to the dug hole to pick up the item.', 'warning');
        return;
      }
      if (world.collectedTreasureIds.includes(hole.treasure.id)) {
        hole.pickedUp = true;
        hole.resetAt = now + 15000;
        hole.refillDurationMs = 11000;
        sendNotify(conn.ws, 'Already Collected', 'This unique treasure has already been claimed.', 'warning');
        broadcast('world:hole_upsert', { hole });
        return;
      }

      const t = hole.treasure;
      const slotLimit = getBackpackSlotLimit(p.backpackTier);
      if (p.inventory.length >= slotLimit) {
        sendNotify(
          conn.ws,
          'Backpack Full!',
          `Your pack holds ${p.inventory.length}/${slotLimit} slots. Sell items at the Treasure Buyer or upgrade at the Backpack Shop.`,
          'warning',
          '#d94a38',
        );
        return;
      }
      const curW = getInventoryWeight(p);
      if (curW + t.weightKg > getMaxWeight(p)) {
        sendNotify(
          conn.ws,
          'Backpack Too Heavy',
          `Cannot carry ${t.name} (${t.weightKg} kg). Sell items or buy a stronger pack.`,
          'warning',
          '#d94a38',
        );
        return;
      }

      // Atomic claim preventing double pickup across all 15+ players!
      const stormMult = world.weather === 'sandstorm' ? 0.5 : 1.0;
      hole.pickedUp = true;
      hole.resetAt = now + Math.round(16000 * stormMult); // soil automatically fills back flat in ~16s!
      hole.refillDurationMs = Math.round(12000 * stormMult);
      world.collectedTreasureIds.push(t.id);
      if (!p.discoveredSites.includes(t.id)) p.discoveredSites.push(t.id);

      const rDef = RARITY_MAP[t.rarity];
      p.xp += 28 + rDef.tier * 24;
      p.level = 1 + Math.floor(p.xp / 250);
      const invItem: InventoryItem = {
        uid: uid('tr'),
        kind: 'artifact',
        refId: t.id,
        name: t.name,
        quantity: 1,
        rarity: t.rarity,
        weightKg: t.weightKg,
        gridW: t.artifact.gridW,
        gridH: t.artifact.gridH,
        value: t.estimatedValue,
        artifact: { ...t.artifact, discoveredBy: p.name },
      };
      p.inventory.push(invItem);
      gainProfessionXp(p, 'archaeologist', 28);
      if (p.discoveredSites.length >= 5) unlockAchievement(conn.ws, p, 'ach_collector_5');
      markDirty();

      broadcast('world:hole_upsert', { hole, collectedTreasureId: t.id });
      sendTo(conn.ws, 'dig:reward', { artifact: invItem.artifact, item: invItem });
      pushPlayerSync(conn.ws, p);
      if (rDef.tier >= 5) {
        broadcastNotify(`${rDef.name} Treasure Found!`, `${p.name} collected a ${t.conditionLabel} ${t.name}!`, 'discovery', rDef.color);
      } else {
        sendNotify(conn.ws, 'Added to Backpack', `${t.name} (${p.inventory.length}/${slotLimit} slots) · Soil refilling...`, 'discovery', rDef.color);
      }
      return;
    }

    case 'shop:sell_item': {
      const shopId = String(payload.shopId || '') as ShopId;
      const itemUid = String(payload.itemUid || '');
      const shop = SHOP_MAP[shopId];
      if (!shop || (shopId !== 'treasure_buyer' && shopId !== 'antique_shop')) {
        sendNotify(conn.ws, 'Wrong Shop', 'Visit the Treasure Buyer or Antique Shop to sell finds.', 'warning');
        return;
      }
      if (Math.hypot(p.x - shop.x, p.z - shop.z) > 10.5) {
        sendNotify(conn.ws, 'Too Far', `Walk inside ${shop.name} and speak with ${shop.keeperName}.`, 'warning');
        return;
      }
      const idx = p.inventory.findIndex((i) => i.uid === itemUid);
      if (idx === -1) return;
      const item = p.inventory[idx];
      if (item.kind === 'tool' || item.kind === 'storm_breaker' || item.protected) {
        sendNotify(conn.ws, 'Protected Item', 'This item cannot be sold right now.', 'warning');
        return;
      }
      const offer = getShopOfferPrice(shopId, item) * item.quantity;
      p.inventory.splice(idx, 1);
      p.gold += offer;
      p.totalTreasureEarned = (p.totalTreasureEarned ?? 0) + offer;
      p.xp += 12;
      p.level = 1 + Math.floor(p.xp / 250);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Treasure Sold!', `${shop.keeperName} paid ${offer}g for ${item.name}.`, 'economy', '#e6b44c');
      return;
    }

    case 'shop:sell_all': {
      const shopId = String(payload.shopId || '') as ShopId;
      const shop = SHOP_MAP[shopId];
      if (!shop || (shopId !== 'treasure_buyer' && shopId !== 'antique_shop')) return;
      if (Math.hypot(p.x - shop.x, p.z - shop.z) > 10.5) {
        sendNotify(conn.ws, 'Too Far', `Walk inside ${shop.name} to sell your treasures.`, 'warning');
        return;
      }
      let earned = 0;
      let soldCount = 0;
      p.inventory = p.inventory.filter((item) => {
        if (item.kind === 'artifact' && !item.protected) {
          earned += getShopOfferPrice(shopId, item) * item.quantity;
          soldCount += 1;
          return false;
        }
        return true;
      });
      if (soldCount === 0) {
        sendNotify(conn.ws, 'Nothing to Sell', 'You have no unprotected treasures in your backpack.', 'info');
        return;
      }
      p.gold += earned;
      p.totalTreasureEarned = (p.totalTreasureEarned ?? 0) + earned;
      p.xp += soldCount * 10;
      p.level = 1 + Math.floor(p.xp / 250);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, `Sold ${soldCount} Treasures`, `${shop.keeperName} paid ${earned.toLocaleString()}g total!`, 'economy', '#e6b44c');
      return;
    }

    case 'shop:buy_item': {
      const catalogId = String(payload.catalogId || '');
      const entry = SHOP_CATALOG.find((c) => c.id === catalogId);
      if (!entry) return;
      const shop = SHOP_MAP[entry.shopId];
      if (!shop || Math.hypot(p.x - shop.x, p.z - shop.z) > 10.5) {
        sendNotify(conn.ws, 'Visit the Shop', `Walk inside ${shop?.name ?? 'the shop'} to purchase this.`, 'warning');
        return;
      }
      if (p.gold < entry.price) {
        sendNotify(conn.ws, 'Not Enough Gold', `Need ${entry.price}g (you have ${p.gold}g).`, 'warning');
        return;
      }

      if (entry.kind === 'backpack' && entry.tier) {
        if (p.backpackTier >= entry.tier) {
          sendNotify(conn.ws, 'Already Owned', 'You already carry this backpack tier or higher.', 'info');
          return;
        }
        p.gold -= entry.price;
        p.backpackTier = entry.tier;
        p.backpackSlots = getBackpackSlotLimit(entry.tier);
        markDirty();
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'Backpack Upgraded!', `Now carrying ${entry.name} (${p.backpackSlots} slots).`, 'economy', '#2ea89c');
        return;
      }

      if (entry.kind === 'vehicle') {
        if (!p.ownedTransports) p.ownedTransports = ['foot'];
        if (p.ownedTransports.includes(entry.refId)) {
          p.mountedSpecies = entry.refId;
          pushPlayerSync(conn.ws, p);
          sendNotify(conn.ws, 'Ready to Ride', `Equipped ${entry.name}.`, 'info');
          return;
        }
        p.gold -= entry.price;
        p.ownedTransports.push(entry.refId);
        p.mountedSpecies = entry.refId;
        markDirty();
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'Vehicle Acquired!', `${entry.name} added and equipped!`, 'economy', '#38bdf8');
        return;
      }

      if (entry.kind === 'upgrade') {
        if (!p.ownedUpgrades) p.ownedUpgrades = [];
        if (p.ownedUpgrades.includes(entry.refId)) {
          sendNotify(conn.ws, 'Already Owned', 'You already own this upgrade.', 'info');
          return;
        }
        p.gold -= entry.price;
        p.ownedUpgrades.push(entry.refId);
        if (entry.refId === 'dig_speed_1') p.digSpeedLevel = Math.max(p.digSpeedLevel ?? 1, 2);
        if (entry.refId === 'dig_speed_2') p.digSpeedLevel = Math.max(p.digSpeedLevel ?? 1, 3);
        if (entry.refId === 'dig_depth_1') p.digDepthLevel = Math.max(p.digDepthLevel ?? 1, 2);
        markDirty();
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'Upgrade Purchased!', `${entry.name} is now active.`, 'economy', '#f5be4f');
        return;
      }

      const slotLimit = getBackpackSlotLimit(p.backpackTier);
      const canStack = entry.kind === 'consumable' && p.inventory.some((i) => i.kind === 'consumable' && i.refId === entry.refId);
      if (!canStack && p.inventory.length >= slotLimit) {
        sendNotify(conn.ws, 'Backpack Full', `Free a slot (${p.inventory.length}/${slotLimit}) first.`, 'warning');
        return;
      }

      if (entry.kind === 'tool') {
        if (p.inventory.some((i) => i.refId === entry.refId)) {
          sendNotify(conn.ws, 'Already Owned', `You already carry ${entry.name}.`, 'info');
          return;
        }
        p.gold -= entry.price;
        p.inventory.push({
          uid: uid('tool'),
          kind: 'tool',
          refId: entry.refId,
          name: entry.name,
          quantity: 1,
          rarity: 'uncommon',
          weightKg: 1.1,
          gridW: 1,
          gridH: 1,
          value: entry.price,
          durability: 100,
          maxDurability: 100,
        });
      } else {
        const cDef = CONSUMABLES.find((c) => c.id === entry.refId);
        p.gold -= entry.price;
        addOrStackItem(p, {
          uid: uid('con'),
          kind: 'consumable',
          refId: entry.refId,
          name: cDef?.name ?? entry.name,
          quantity: 1,
          rarity: 'common',
          weightKg: cDef?.weightKg ?? 0.4,
          gridW: 1,
          gridH: 1,
          value: entry.price,
        });
      }
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Purchased!', `${entry.name} added to your pack.`, 'economy', '#2ea89c');
      return;
    }

    case 'market:sell': {
      const itemUid = String(payload.itemUid || '');
      const settlementId = String(payload.settlementId || 'city_great_oasis');
      const idx = p.inventory.findIndex((i) => i.uid === itemUid);
      if (idx === -1) return;
      const item = p.inventory[idx];
      const settlement = SETTLEMENTS.find((s) => s.id === settlementId) ?? SETTLEMENTS[0];
      let unitPrice = item.value;
      if (item.kind === 'artifact' && item.artifact) {
        const trendMult = world.marketTrends?.[item.artifact.category] ?? 1;
        const merchantLv = p.professions?.merchant?.level ?? 1;
        const merchantMult = 1 + (merchantLv - 1) * 0.06;
        const authBonus = item.artifact.authenticated ? 1.25 : 1;
        const transBonus = item.artifact.translated ? 1.2 : 1;
        const mult = (settlement.priceMultipliers[item.artifact.category] ?? 1) * trendMult * merchantMult * authBonus * transBonus;
        unitPrice = Math.round(item.artifact.marketValue * mult);
      }
      const total = unitPrice * item.quantity;
      p.gold += total;
      p.inventory.splice(idx, 1);
      advanceMission(p, 'trade', 1);
      gainProfessionXp(p, 'merchant', 20);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Sold at Market', `Sold ${item.name} ×${item.quantity} for ${total} gold at ${settlement.name}.`, 'economy', '#d8a64f');
      return;
    }

    case 'market:buy': {
      const buyType = String(payload.buyType || '');
      const refId = String(payload.refId || '');
      const rawQty = Number(payload.qty ?? 1);
      const qty = Number.isFinite(rawQty) ? Math.max(1, Math.min(20, Math.floor(rawQty))) : 1;

      if (buyType === 'consumable') {
        const c = CONSUMABLES.find((x) => x.id === refId);
        if (!c) return;
        const cost = c.price * qty;
        if (p.gold < cost) {
          sendNotify(conn.ws, 'Insufficient Gold', `Need ${cost} gold for ${c.name}.`, 'warning');
          return;
        }
        p.gold -= cost;
        addOrStackItem(p, {
          uid: uid('con'), kind: 'consumable', refId: c.id, name: c.name, quantity: qty,
          rarity: 'common', weightKg: c.weightKg, gridW: 1, gridH: 1, value: c.price,
        });
        markDirty();
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'Purchased', `Bought ${c.name} ×${qty}.`, 'economy');
        return;
      }

      if (buyType === 'seed') {
        const crop = CROP_MAP[refId];
        if (!crop) return;
        const cost = crop.seedCost * qty;
        if (p.gold < cost) {
          sendNotify(conn.ws, 'Insufficient Gold', `Need ${cost} gold for ${crop.name} seeds.`, 'warning');
          return;
        }
        p.gold -= cost;
        addOrStackItem(p, {
          uid: uid('seed'), kind: 'seed', refId: crop.id, name: `${crop.name} Seeds`, quantity: qty,
          rarity: 'common', weightKg: 0.1, gridW: 1, gridH: 1, value: crop.seedCost,
        });
        markDirty();
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'Seeds Purchased', `Bought ${crop.name} Seeds ×${qty}.`, 'economy');
        return;
      }

      if (buyType === 'backpack') {
        const nextTier = Math.min(4, p.backpackTier + 1) as 1 | 2 | 3 | 4;
        const bp = BACKPACK_TIERS[nextTier - 1];
        if (nextTier === p.backpackTier) return;
        if (p.gold < bp.price) {
          sendNotify(conn.ws, 'Insufficient Gold', `Need ${bp.price} gold for ${bp.name}.`, 'warning');
          return;
        }
        p.gold -= bp.price;
        p.backpackTier = nextTier;
        p.backpackSlots = getBackpackSlotLimit(nextTier);
        markDirty();
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'Backpack Upgraded', `Equipped ${bp.name} (${bp.maxWeightKg} kg capacity).`, 'economy', '#2ea89c');
        return;
      }

      if (buyType === 'tool') {
        const t = TOOLS.find((x) => x.id === refId);
        if (!t || t.id === 'storm_breaker') return;
        if (p.gold < t.price) {
          sendNotify(conn.ws, 'Insufficient Gold', `Need ${t.price} gold for ${t.name}.`, 'warning');
          return;
        }
        p.gold -= t.price;
        addOrStackItem(p, {
          uid: uid('tool'), kind: 'tool', refId: t.id, name: t.name, quantity: 1,
          rarity: t.id === 'scanner' ? 'rare' : 'fine', weightKg: 1.5, gridW: 1, gridH: 1, value: t.price,
        });
        markDirty();
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'Tool Acquired', `Purchased ${t.name}.`, 'economy', '#4a8fe7');
        return;
      }
      return;
    }

    case 'inventory:use': {
      const itemUid = String(payload.itemUid || '');
      const idx = p.inventory.findIndex((i) => i.uid === itemUid);
      if (idx === -1) return;
      const item = p.inventory[idx];
      const con = CONSUMABLES.find((x) => x.id === item.refId);
      const crop = CROP_MAP[item.refId];
      if (con) {
        p.hunger = Math.min(100, p.hunger + con.hunger);
        p.thirst = Math.min(100, p.thirst + con.thirst);
        p.health = Math.min(100, p.health + con.health);
        if (con.id === 'teleport_cell') {
          p.teleportEnergy = Math.min(100, p.teleportEnergy + 45);
          p.stormBreakerEnergy = Math.min(100, p.stormBreakerEnergy + 35);
        }
      } else if (crop && item.kind === 'crop') {
        p.hunger = Math.min(100, p.hunger + crop.nutrition);
        p.thirst = Math.min(100, p.thirst + crop.hydration);
      } else {
        return;
      }
      item.quantity -= 1;
      if (item.quantity <= 0) p.inventory.splice(idx, 1);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Item Used', `Used ${item.name}.`, 'info');
      return;
    }

    case 'inventory:protect': {
      const itemUid = String(payload.itemUid || '');
      const item = p.inventory.find((i) => i.uid === itemUid);
      if (!item) return;
      item.protected = !item.protected;
      markDirty();
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'bank:transfer': {
      const dir = String(payload.direction || 'deposit');
      const rawAmt = Number(payload.amount ?? 0);
      if (!Number.isFinite(rawAmt)) return;
      const amount = Math.max(0, Math.min(100_000_000, Math.floor(rawAmt)));
      if (amount === 0) return;
      if (dir === 'deposit' && p.gold >= amount) {
        p.gold -= amount;
        p.bankGold += amount;
      } else if (dir === 'withdraw' && p.bankGold >= amount) {
        p.bankGold -= amount;
        p.gold += amount;
      }
      markDirty();
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'vault:transfer': {
      const dir = String(payload.direction || 'deposit');
      const itemUid = String(payload.itemUid || '');
      if (dir === 'deposit') {
        const idx = p.inventory.findIndex((i) => i.uid === itemUid);
        if (idx === -1) return;
        const [item] = p.inventory.splice(idx, 1);
        p.vault.push(item);
      } else {
        const idx = p.vault.findIndex((i) => i.uid === itemUid);
        if (idx === -1) return;
        const [item] = p.vault.splice(idx, 1);
        p.inventory.push(item);
      }
      markDirty();
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'base:claim': {
      const name = String(payload.name || `${p.name}'s Oasis Camp`).slice(0, 32);
      const bx = Number(payload.x ?? p.x);
      const bz = Number(payload.z ?? p.z);
      if (!Number.isFinite(bx) || !Number.isFinite(bz)) return;
      const restrict = isRestrictedBuildZone(bx, bz);
      if (restrict.restricted) {
        sendNotify(conn.ws, 'Restricted Area', restrict.reason || 'Move outside the city safe zone to claim your base.', 'warning');
        return;
      }
      const existing = world.bases.find((b) => b.ownerId === p.id);
      if (existing) {
        sendNotify(conn.ws, 'Base Already Claimed', `Your home base "${existing.name}" is already registered.`, 'info');
        return;
      }
      const base: PlayerBase = {
        id: uid('base'),
        ownerId: p.id,
        ownerName: p.name,
        name,
        tier: 1,
        x: bx,
        y: getTerrainHeight(bx, bz),
        z: bz,
        radius: 26,
        permittedIds: [],
        protectedNewbieUntil: Date.now() + 24 * 60 * 60 * 1000,
        alarmEnabled: true,
        camerasEnabled: false,
        teleportEnabled: true,
        createdAt: Date.now(),
      };
      world.bases.push(base);
      p.homeBaseId = base.id;
      // Place a starter teleportation platform right at the base center!
      const pad: PlacedBuilding = {
        id: uid('bld'),
        typeId: 'ut_teleport',
        ownerId: p.id,
        ownerName: p.name,
        baseId: base.id,
        x: bx,
        y: getTerrainHeight(bx, bz),
        z: bz,
        rotY: 0,
        hp: 1800,
        maxHp: 1800,
        tier: 2,
        materialLevel: 1,
        createdAt: Date.now(),
      };
      world.buildings.push(pad);
      unlockAchievement(conn.ws, p, 'ach_base_owner');
      markDirty();
      broadcast('bases:update', world.bases);
      broadcast('building:created', pad);
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Base Established', `${base.name} claimed with a starter Teleportation Platform!`, 'discovery', '#2ea89c');
      return;
    }

    case 'base:upgrade_tier': {
      const base = world.bases.find((b) => b.id === p.homeBaseId);
      if (!base || base.ownerId !== p.id) return;
      const tierCosts: Record<number, number> = { 2: 500, 3: 1500, 4: 3800 };
      const next = (base.tier + 1) as 1 | 2 | 3 | 4;
      if (next > 4) return;
      const cost = tierCosts[next];
      if (p.gold < cost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${cost} gold to upgrade to Tier ${next}.`, 'warning');
        return;
      }
      p.gold -= cost;
      base.tier = next;
      base.radius += 6;
      if (next >= 3) base.camerasEnabled = true;
      markDirty();
      broadcast('bases:update', world.bases);
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Base Upgraded', `${base.name} is now Tier ${next}!`, 'discovery', '#d8a64f');
      return;
    }

    case 'base:settings': {
      const base = world.bases.find((b) => b.id === p.homeBaseId);
      if (!base || base.ownerId !== p.id) return;
      if (typeof payload.alarmEnabled === 'boolean') base.alarmEnabled = payload.alarmEnabled;
      if (typeof payload.camerasEnabled === 'boolean') base.camerasEnabled = payload.camerasEnabled;
      if (typeof payload.teleportEnabled === 'boolean') base.teleportEnabled = payload.teleportEnabled;
      if (typeof payload.addFriendName === 'string') {
        const friend = Object.values(world.players).find((pl) => pl.name.toLowerCase() === String(payload.addFriendName).trim().toLowerCase());
        if (friend && !base.permittedIds.includes(friend.id)) {
          base.permittedIds.push(friend.id);
          if (!p.friends.includes(friend.id)) p.friends.push(friend.id);
        }
      }
      if (typeof payload.removeFriendId === 'string') {
        base.permittedIds = base.permittedIds.filter((id) => id !== payload.removeFriendId);
      }
      markDirty();
      broadcast('bases:update', world.bases);
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'build:place': {
      const typeId = String(payload.typeId || '');
      const def = BUILDING_MAP[typeId];
      if (!def) return;
      const x = Number(payload.x);
      const y = Number(payload.y);
      const z = Number(payload.z);
      const rotY = Number(payload.rotY || 0);
      const rotX = Number.isFinite(Number(payload.rotX)) ? Number(payload.rotX) : 0;
      const rotZ = Number.isFinite(Number(payload.rotZ)) ? Number(payload.rotZ) : 0;
      const elevationOffset = Number.isFinite(Number(payload.elevationOffset)) ? Math.max(-2, Math.min(12, Number(payload.elevationOffset))) : 0;
      const matKey = typeof payload.materialVariant === 'string' && BUILD_MATERIAL_MAP[payload.materialVariant] ? payload.materialVariant : undefined;
      const matDef = matKey ? BUILD_MATERIAL_MAP[matKey] : undefined;
      const costGold = Math.round(def.costGold * (matDef?.costMult ?? 1));
      const maxHp = Math.round(def.durability * (matDef?.hpMult ?? 1));
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;

      if (p.gold < costGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${costGold} gold to build ${def.name}.`, 'warning');
        return;
      }

      // Check ownership of nearby base
      const nearBase = world.bases.find((b) => Math.hypot(x - b.x, z - b.z) <= b.radius);
      if (nearBase && !canEditBase(p.id, nearBase)) {
        sendNotify(conn.ws, 'No Permission', `You cannot build inside ${nearBase.name}.`, 'warning');
        return;
      }

      const candidateBox = buildOrientedAABB('cand', x, y, z, def.width, def.height, def.depth, rotY, def.isDoor ? 'door' : 'building', def.solid, false, p.id, def.name);
      const check = validatePlacement(candidateBox, x, z, getAllColliders(), getOnlineSnapshots(), world.animals, Boolean(!def.isFloor));
      if (!check.valid) {
        sendNotify(conn.ws, 'Invalid Placement', check.reason || 'Placement blocked.', 'warning', '#d94a38');
        return;
      }

      // Auto-register a home base if player builds outside any base and has none
      let baseId = nearBase?.id ?? p.homeBaseId;
      if (!baseId) {
        const autoBase: PlayerBase = {
          id: uid('base'),
          ownerId: p.id,
          ownerName: p.name,
          name: `${p.name}'s Camp`,
          tier: 1,
          x, y: getTerrainHeight(x, z), z,
          radius: 26,
          permittedIds: [],
          protectedNewbieUntil: Date.now() + 24 * 60 * 60 * 1000,
          alarmEnabled: true,
          camerasEnabled: false,
          teleportEnabled: true,
          createdAt: Date.now(),
        };
        world.bases.push(autoBase);
        p.homeBaseId = autoBase.id;
        baseId = autoBase.id;
        broadcast('bases:update', world.bases);
      }

      p.gold -= costGold;
      const bld: PlacedBuilding = {
        id: uid('bld'),
        typeId,
        ownerId: p.id,
        ownerName: p.name,
        baseId,
        x, y, z, rotY,
        rotX: rotX || undefined,
        rotZ: rotZ || undefined,
        materialVariant: matKey,
        elevationOffset: elevationOffset || undefined,
        hp: maxHp,
        maxHp,
        isOpen: def.isDoor ? false : undefined,
        locked: def.isDoor ? true : undefined,
        tier: def.tier,
        materialLevel: 1,
        createdAt: Date.now(),
      };
      world.buildings.push(bld);
      advanceMission(p, 'build', 1);
      markDirty();
      broadcast('building:created', bld);
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'build:toggle_door': {
      const buildingId = String(payload.buildingId || '');
      const b = world.buildings.find((x) => x.id === buildingId);
      if (!b) return;
      const def = BUILDING_MAP[b.typeId];
      if (!def?.isDoor) return;
      const base = world.bases.find((x) => x.id === b.baseId);
      if (b.locked && !canEditBase(p.id, base)) {
        sendNotify(conn.ws, 'Door Locked', 'This door is locked by the base owner.', 'warning');
        return;
      }
      b.isOpen = !b.isOpen;
      markDirty();
      broadcast('building:updated', b);
      return;
    }

    case 'build:upgrade': {
      const buildingId = String(payload.buildingId || '');
      const b = world.buildings.find((x) => x.id === buildingId);
      if (!b || b.ownerId !== p.id) return;
      const def = BUILDING_MAP[b.typeId];
      if (!def?.upgradeTo) return;
      const nextDef = BUILDING_MAP[def.upgradeTo];
      if (!nextDef) return;
      if (p.gold < nextDef.costGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${nextDef.costGold} gold to upgrade.`, 'warning');
        return;
      }
      p.gold -= nextDef.costGold;
      b.typeId = nextDef.id;
      b.maxHp = nextDef.durability;
      b.hp = nextDef.durability;
      b.tier = nextDef.tier;
      b.materialLevel += 1;
      markDirty();
      broadcast('building:updated', b);
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Structure Upgraded', `Upgraded to ${nextDef.name}.`, 'discovery', '#d8a64f');
      return;
    }

    case 'build:remove': {
      const buildingId = String(payload.buildingId || '');
      const idx = world.buildings.findIndex((x) => x.id === buildingId);
      if (idx === -1) return;
      const b = world.buildings[idx];
      if (b.ownerId !== p.id) return;
      const def = BUILDING_MAP[b.typeId];
      world.buildings.splice(idx, 1);
      if (def) p.gold += Math.round(def.costGold * 0.5);
      markDirty();
      broadcast('building:removed', { id: buildingId });
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'prop:place': {
      const typeId = String(payload.typeId || '');
      const def = PROP_MAP[typeId];
      if (!def) return;
      const x = Number(payload.x);
      const y = Number(payload.y);
      const z = Number(payload.z);
      const rotY = Number(payload.rotY || 0);
      if (p.gold < def.costGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${def.costGold} gold for ${def.name}.`, 'warning');
        return;
      }
      const nearBase = world.bases.find((b) => Math.hypot(x - b.x, z - b.z) <= b.radius);
      if (nearBase && !canEditBase(p.id, nearBase)) {
        sendNotify(conn.ws, 'No Permission', 'Cannot place props in another player\'s base.', 'warning');
        return;
      }
      const candidateBox = buildOrientedAABB('cand_prop', x, y, z, def.width, def.height, def.depth, rotY, 'prop', def.solid, undefined, p.id, def.name);
      const check = validatePlacement(candidateBox, x, z, getAllColliders(), getOnlineSnapshots(), world.animals, true);
      if (!check.valid) {
        sendNotify(conn.ws, 'Placement Blocked', check.reason || 'Cannot place prop here.', 'warning', '#d94a38');
        return;
      }
      p.gold -= def.costGold;
      const placed: PlacedProp = {
        id: uid('prp'),
        typeId,
        ownerId: p.id,
        baseId: nearBase?.id ?? p.homeBaseId ?? '',
        x, y, z, rotY,
        isOn: def.interactive === 'light',
        storedItems: def.interactive === 'storage' ? [] : undefined,
        createdAt: Date.now(),
      };
      world.props.push(placed);
      markDirty();
      broadcast('prop:created', placed);
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'prop:toggle': {
      const propId = String(payload.propId || '');
      const prop = world.props.find((x) => x.id === propId);
      if (!prop) return;
      prop.isOn = !prop.isOn;
      const def = PROP_MAP[prop.typeId];
      if (def?.interactive === 'bed') {
        p.health = Math.min(100, p.health + 45);
        p.stamina = 100;
        sendNotify(conn.ws, 'Rested', 'Health and stamina restored.', 'info', '#2ea89c');
        pushPlayerSync(conn.ws, p);
      } else if (def?.interactive === 'water') {
        p.thirst = 100;
        sendNotify(conn.ws, 'Refreshed', 'Thirst restored and watering can refilled.', 'info', '#38bdf8');
        pushPlayerSync(conn.ws, p);
      }
      markDirty();
      broadcast('prop:updated', prop);
      return;
    }

    case 'furniture:move': {
      const fid = String(payload.id || '');
      const x = Number(payload.x);
      const y = Number(payload.y);
      const z = Number(payload.z);
      const rotY = Number(payload.rotY || 0);
      if (!fid || !Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x - p.x, z - p.z) > 12) return;
      broadcast('furniture:moved', { id: fid, x, y: Number.isFinite(y) ? y : 0, z, rotY });
      return;
    }

    case 'monument:restore': {
      const monumentId = String(payload.monumentId || '');
      const stageId = String(payload.stageId || '');
      const mon = MONUMENT_MAP[monumentId];
      if (!mon || !['pillars', 'frieze', 'sanctum'].includes(stageId)) return;
      const stage = getMonumentRestorationStages(mon).find((s) => s.id === stageId);
      if (!stage) return;
      if (Math.hypot(p.x - mon.x, p.z - mon.z) > mon.radius + 20) return;
      if (p.gold < stage.costGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${stage.costGold}g to restore ${stageId}.`, 'warning');
        return;
      }
      p.gold -= stage.costGold;
      p.xp += stage.rewardXp;
      p.level = 1 + Math.floor(p.xp / 250);
      gainProfessionXp(p, 'archaeologist', 50);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcast('monument:restored', { monumentId, stageId, playerName: p.name });
      broadcastNotify('MONUMENT RESTORED', `${p.name} restored the ${stageId} of ${mon.name}!`, 'discovery', '#d8a64f');
      return;
    }

    case 'monument:puzzle_solve': {
      const monumentId = String(payload.monumentId || '');
      const mon = MONUMENT_MAP[monumentId];
      if (!mon || Math.hypot(p.x - mon.x, p.z - mon.z) > mon.radius + 20) return;
      p.gold += 90;
      p.xp += 80;
      p.level = 1 + Math.floor(p.xp / 250);
      gainProfessionXp(p, 'archaeologist', 45);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Puzzle Solved!', `${mon.name} mechanism unlocked (+90g, +80 XP).`, 'discovery', '#5eead4');
      return;
    }

    case 'farm:create_plot': {
      const x = Number(payload.x ?? p.x);
      const z = Number(payload.z ?? p.z);
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      const restrict = isRestrictedBuildZone(x, z);
      if (restrict.restricted) {
        sendNotify(conn.ws, 'Cannot Farm Here', restrict.reason || 'Move outside safe zone.', 'warning');
        return;
      }
      const overlap = world.farmPlots.find((fp) => Math.hypot(fp.x - x, fp.z - z) < 2.2);
      if (overlap) {
        sendNotify(conn.ws, 'Plot Exists', 'There is already a farm plot here.', 'warning');
        return;
      }
      const inGreenhouse = world.buildings.some((b) => {
        const d = BUILDING_MAP[b.typeId];
        return d?.isGreenhouse && Math.hypot(b.x - x, b.z - z) < 4.5;
      });
      const plot: FarmPlot = {
        id: uid('plt'),
        ownerId: p.id,
        baseId: p.homeBaseId ?? '',
        x,
        y: getTerrainHeight(x, z),
        z,
        cropId: null,
        stage: 0,
        progress: 0,
        moisture: 60,
        fertility: 75,
        fertilized: false,
        inGreenhouse,
        updatedAt: Date.now(),
      };
      world.farmPlots.push(plot);
      markDirty();
      broadcast('farm:updated', plot);
      sendNotify(conn.ws, 'Soil Prepared', inGreenhouse ? 'Greenhouse farm plot ready (+40% growth).' : 'Farm plot ready for planting.', 'info', '#6dbf73');
      return;
    }

    case 'farm:plant': {
      const plot = world.farmPlots.find((x) => x.id === payload.plotId);
      const cropId = String(payload.cropId || '');
      if (!plot || plot.cropId) return;
      const fBase = world.bases.find((b) => b.id === plot.baseId);
      if (plot.ownerId && plot.ownerId !== p.id && !canEditBase(p.id, fBase)) {
        sendNotify(conn.ws, 'Not Your Plot', 'Only the plot owner or base members can plant here.', 'warning');
        return;
      }
      const seedIdx = p.inventory.findIndex((i) => i.kind === 'seed' && i.refId === cropId);
      if (seedIdx === -1) {
        sendNotify(conn.ws, 'No Seeds', 'Buy seeds from the city Seed Merchant first.', 'warning');
        return;
      }
      p.inventory[seedIdx].quantity -= 1;
      if (p.inventory[seedIdx].quantity <= 0) p.inventory.splice(seedIdx, 1);
      plot.cropId = cropId;
      plot.stage = 1;
      plot.progress = 0;
      plot.updatedAt = Date.now();
      markDirty();
      broadcast('farm:updated', plot);
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'farm:water': {
      const plot = world.farmPlots.find((x) => x.id === payload.plotId);
      if (!plot) return;
      const fBase = world.bases.find((b) => b.id === plot.baseId);
      if (plot.ownerId && plot.ownerId !== p.id && !canEditBase(p.id, fBase)) return;
      plot.moisture = 100;
      plot.updatedAt = Date.now();
      advanceMission(p, 'farm', 1);
      markDirty();
      broadcast('farm:updated', plot);
      sendNotify(conn.ws, 'Watered', 'Soil moisture restored to 100%.', 'info', '#38bdf8');
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'farm:fertilize': {
      const plot = world.farmPlots.find((x) => x.id === payload.plotId);
      if (!plot) return;
      const fBase = world.bases.find((b) => b.id === plot.baseId);
      if (plot.ownerId && plot.ownerId !== p.id && !canEditBase(p.id, fBase)) return;
      const idx = p.inventory.findIndex((i) => i.refId === 'compost');
      if (idx !== -1) {
        p.inventory[idx].quantity -= 1;
        if (p.inventory[idx].quantity <= 0) p.inventory.splice(idx, 1);
        pushPlayerSync(conn.ws, p);
      } else if (p.gold >= 20) {
        p.gold -= 20;
        pushPlayerSync(conn.ws, p);
      } else {
        sendNotify(conn.ws, 'Need Compost', 'Buy Rich Oasis Compost or bring 20 gold.', 'warning');
        return;
      }
      plot.fertilized = true;
      plot.fertility = 100;
      markDirty();
      broadcast('farm:updated', plot);
      return;
    }

    case 'farm:harvest': {
      const plot = world.farmPlots.find((x) => x.id === payload.plotId);
      if (!plot || !plot.cropId || plot.stage < 4) return;
      const fBase = world.bases.find((b) => b.id === plot.baseId);
      if (plot.ownerId && plot.ownerId !== p.id && !canEditBase(p.id, fBase)) {
        sendNotify(conn.ws, 'Not Your Plot', 'Only the plot owner or base members can harvest here.', 'warning');
        return;
      }
      const crop = CROP_MAP[plot.cropId];
      if (!crop) return;
      const qty = crop.yieldMin + Math.floor(Math.random() * (crop.yieldMax - crop.yieldMin + 1)) + (plot.fertilized ? 1 : 0);
      addOrStackItem(p, {
        uid: uid('crp'), kind: 'crop', refId: crop.id, name: crop.name, quantity: qty,
        rarity: plot.inGreenhouse ? 'fine' : 'common', weightKg: 0.35, gridW: 1, gridH: 1, value: crop.sellPrice,
      });
      plot.cropId = null;
      plot.stage = 0;
      plot.progress = 0;
      plot.fertilized = false;
      plot.fertility = Math.max(30, plot.fertility - 18);
      p.xp += 18;
      advanceMission(p, 'farm', 1);
      markDirty();
      broadcast('farm:updated', plot);
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Crop Harvested', `Harvested ${crop.name} ×${qty}!`, 'discovery', '#6dbf73');
      return;
    }

    case 'animal:buy': {
      const speciesId = String(payload.speciesId || '');
      const def = ANIMAL_MAP[speciesId];
      if (!def || !def.domestic) return;
      if (p.gold < def.costGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${def.costGold} gold for a ${def.name}.`, 'warning');
        return;
      }
      const homeBase = world.bases.find((b) => b.id === p.homeBaseId);
      const ax = homeBase ? homeBase.x + (Math.random() - 0.5) * 10 : p.x + 3;
      const az = homeBase ? homeBase.z + (Math.random() - 0.5) * 10 : p.z + 3;
      const shelterBonus = world.buildings.some((b) => BUILDING_MAP[b.typeId]?.isShelter && Math.hypot(b.x - ax, b.z - az) < 12);
      p.gold -= def.costGold;
      const animal: OwnedAnimal = {
        id: uid('anm'),
        speciesId,
        ownerId: p.id,
        baseId: homeBase?.id ?? '',
        name: `${def.name}`,
        x: ax,
        y: getTerrainHeight(ax, az),
        z: az,
        hunger: 90,
        water: 90,
        health: 100,
        productReady: 0.35,
        age: 1,
        shelterBonus,
        updatedAt: Date.now(),
      };
      world.animals.push(animal);
      markDirty();
      broadcast('animal:updated', animal);
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Animal Acquired', `${def.name} arrived at your homestead!`, 'discovery', '#d8a64f');
      return;
    }

    case 'animal:feed':
    case 'animal:water':
    case 'animal:collect':
    case 'animal:breed': {
      const a = world.animals.find((x) => x.id === payload.animalId);
      if (!a || a.ownerId !== p.id) return;
      const def = ANIMAL_MAP[a.speciesId];
      if (!def) return;
      if (type === 'animal:feed') {
        const fIdx = p.inventory.findIndex((i) => i.refId === 'animal_feed' || i.kind === 'crop');
        if (fIdx !== -1) {
          p.inventory[fIdx].quantity -= 1;
          if (p.inventory[fIdx].quantity <= 0) p.inventory.splice(fIdx, 1);
          pushPlayerSync(conn.ws, p);
        } else if (p.gold >= 15) {
          p.gold -= 15;
          pushPlayerSync(conn.ws, p);
        }
        a.hunger = 100;
        a.health = Math.min(100, a.health + 15);
      } else if (type === 'animal:water') {
        a.water = 100;
        a.health = Math.min(100, a.health + 10);
      } else if (type === 'animal:collect') {
        if (a.productReady < 1) return;
        a.productReady = 0;
        addOrStackItem(p, {
          uid: uid('prd'), kind: 'product', refId: `${a.speciesId}_prod`, name: def.productName, quantity: 1,
          rarity: 'uncommon', weightKg: 0.4, gridW: 1, gridH: 1, value: def.productValue,
        });
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'Product Collected', `Collected ${def.productName}!`, 'economy', '#d8a64f');
      } else if (type === 'animal:breed') {
        const mate = world.animals.find((m) => m.id !== a.id && m.ownerId === p.id && m.speciesId === a.speciesId);
        if (!mate || p.gold < 60) {
          sendNotify(conn.ws, 'Cannot Breed', 'Need two animals of the same species and 60 gold.', 'warning');
          return;
        }
        p.gold -= 60;
        const baby: OwnedAnimal = {
          id: uid('anm'), speciesId: a.speciesId, ownerId: p.id, baseId: a.baseId,
          name: `Young ${def.name}`, x: a.x + 1.5, y: getTerrainHeight(a.x + 1.5, a.z), z: a.z,
          hunger: 85, water: 85, health: 100, productReady: 0, age: 0, shelterBonus: a.shelterBonus, updatedAt: Date.now(),
        };
        world.animals.push(baby);
        broadcast('animal:updated', baby);
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'New Offspring!', `A ${baby.name} was born at your farm.`, 'discovery', '#6dbf73');
      }
      markDirty();
      broadcast('animal:updated', a);
      return;
    }

    case 'teleport:home': {
      const base = world.bases.find((b) => b.id === p.homeBaseId);
      if (!base) {
        sendNotify(conn.ws, 'No Home Base', 'Claim a personal base outside the oasis city first.', 'warning');
        return;
      }
      if (p.inCombat) {
        sendNotify(conn.ws, 'Teleport Blocked', 'Cannot teleport while in combat or pirate encounter.', 'warning', '#d94a38');
        return;
      }
      if (p.teleportEnergy < 20) {
        sendNotify(conn.ws, 'Low Teleport Energy', 'Need 20 Teleport Energy (use an Aether Energy Cell or wait).', 'warning');
        return;
      }
      p.lastSafePos = { x: p.x, y: p.y, z: p.z };
      p.teleportEnergy -= 20;
      const safe = resolvePlayerMovement(base.x, base.y + 0.8, base.z, base.x, base.y + 0.8, base.z, getAllColliders());
      p.x = safe.x;
      p.y = safe.y;
      p.z = safe.z;
      markDirty();
      sendTo(conn.ws, 'teleport:done', { x: p.x, y: p.y, z: p.z, direction: 'home' });
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Returned to Base', `Teleported to ${base.name}. Previous location saved.`, 'discovery', '#38bdf8');
      return;
    }

    case 'teleport:return': {
      if (!p.lastSafePos) {
        sendNotify(conn.ws, 'No Saved Location', 'Use Return to Base first to save your departure spot.', 'warning');
        return;
      }
      if (p.inCombat) {
        sendNotify(conn.ws, 'Teleport Blocked', 'Cannot teleport during combat.', 'warning', '#d94a38');
        return;
      }
      if (p.teleportEnergy < 20) {
        sendNotify(conn.ws, 'Low Teleport Energy', 'Need 20 Teleport Energy.', 'warning');
        return;
      }
      const dest = p.lastSafePos;
      p.teleportEnergy -= 20;
      const safe = resolvePlayerMovement(dest.x, dest.y + 0.4, dest.z, dest.x, dest.y + 0.4, dest.z, getAllColliders());
      p.x = safe.x;
      p.y = safe.y;
      p.z = safe.z;
      markDirty();
      sendTo(conn.ws, 'teleport:done', { x: p.x, y: p.y, z: p.z, direction: 'return' });
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Returned to Expedition', 'Teleported back to your saved departure location.', 'discovery', '#38bdf8');
      return;
    }

    case 'storm:trigger_event': {
      spawnStormBreakerEvent();
      return;
    }

    case 'storm:purchase': {
      if (!world.stormEvent.active) {
        sendNotify(conn.ws, 'Event Inactive', 'No travelling Storm Breaker merchant is currently active.', 'warning');
        return;
      }
      if (world.stormEvent.soldOut) {
        sendNotify(conn.ws, 'SOLD OUT', `Already claimed by ${world.stormEvent.buyerName ?? 'another explorer'}.`, 'warning', '#d94a38');
        return;
      }
      if (Math.hypot(p.x - world.stormEvent.merchantX, p.z - world.stormEvent.merchantZ) > 25) {
        sendNotify(conn.ws, 'Too Far', 'Travel to the merchant location marked on your minimap.', 'warning');
        return;
      }
      if (p.gold < world.stormEvent.priceGold || p.goldIngots < world.stormEvent.priceIngots) {
        sendNotify(
          conn.ws,
          'Insufficient Funds',
          `Requires ${world.stormEvent.priceGold} gold and ${world.stormEvent.priceIngots} Gold Ingot.`,
          'warning',
        );
        return;
      }

      // Atomic server-side single-stock purchase — impossible to duplicate
      p.gold -= world.stormEvent.priceGold;
      p.goldIngots -= world.stormEvent.priceIngots;
      p.hasStormBreaker = true;
      p.stormBreakerEnergy = 100;
      p.inventory.push({
        uid: uid('sb'),
        kind: 'storm_breaker',
        refId: 'storm_breaker',
        name: 'Epic Storm Breaker',
        quantity: 1,
        rarity: 'epic',
        weightKg: 8.4,
        gridW: 2,
        gridH: 2,
        value: 5000,
        durability: 100,
        maxDurability: 100,
        energy: 100,
        protected: true,
      });

      world.stormEvent.soldOut = true;
      world.stormEvent.buyerName = p.name;
      world.stormEvent.active = false;
      unlockAchievement(conn.ws, p, 'ach_storm_owner');
      markDirty();

      pushPlayerSync(conn.ws, p);
      broadcast('storm:update', world.stormEvent);
      broadcastNotify(
        'EPIC STORM BREAKER — SOLD OUT',
        `${p.name} purchased the sole Epic Storm Breaker of this server event! The travelling merchant has departed.`,
        'storm',
        '#38bdf8',
      );
      return;
    }

    case 'raid:schedule_update': {
      const room = findPlayerRoom(p.id);
      if (room && room.hostId !== p.id) {
        sendNotify(conn.ws, 'Host Only', 'Only the expedition host can adjust the raid window.', 'warning');
        return;
      }
      if (typeof payload.forceActive === 'boolean') world.raidSchedule.forceActive = payload.forceActive;
      if (typeof payload.enabled === 'boolean') world.raidSchedule.enabled = payload.enabled;
      if (typeof payload.offlineProtection === 'boolean') world.raidSchedule.offlineProtection = payload.offlineProtection;
      if (typeof payload.breachDurationSec === 'number' && Number.isFinite(payload.breachDurationSec)) {
        world.raidSchedule.breachDurationSec = Math.max(300, Math.min(360, Math.floor(payload.breachDurationSec)));
      }
      markDirty();
      broadcast('raid:schedule', world.raidSchedule);
      broadcastNotify(
        'Sunday Raid Window Updated',
        world.raidSchedule.forceActive ? 'Sunday Raid Event is now LIVE!' : 'Raid window returned to scheduled UTC hours.',
        'raid',
        '#d94a38',
      );
      return;
    }

    case 'raid:start_breach': {
      if (!isSundayRaidWindowOpen()) {
        sendNotify(conn.ws, 'Raid Window Closed', 'Raids are only allowed during the Sunday Raid Event window.', 'warning', '#d94a38');
        return;
      }
      if (!p.hasStormBreaker || p.stormBreakerEnergy < 15) {
        sendNotify(conn.ws, 'Storm Breaker Required', 'Equip an energized Epic Storm Breaker to breach reinforced doors.', 'warning', '#38bdf8');
        return;
      }
      const doorId = String(payload.buildingId || '');
      const door = world.buildings.find((b) => b.id === doorId);
      if (!door || !BUILDING_MAP[door.typeId]?.isDoor) {
        sendNotify(conn.ws, 'Invalid Target', 'Aim at an enemy reinforced door.', 'warning');
        return;
      }
      if (Math.hypot(p.x - door.x, p.z - door.z) > 18) {
        sendNotify(conn.ws, 'Too Far', 'Move closer to the door to begin breaching.', 'warning');
        return;
      }
      const base = world.bases.find((b) => b.id === door.baseId);
      if (!base) return;
      if (base.ownerId === p.id) {
        sendNotify(conn.ws, 'Own Base', 'You cannot raid your own base.', 'warning');
        return;
      }
      if (Date.now() < base.protectedNewbieUntil) {
        sendNotify(conn.ws, 'Beginner Protected', 'This base is under beginner protection.', 'warning');
        return;
      }
      if (world.raidSchedule.offlineProtection && !isPlayerOnline(base.ownerId)) {
        sendNotify(conn.ws, 'Offline Protection', 'Target owner is offline and protected by server policy.', 'warning');
        return;
      }
      const already = world.activeRaids.find((r) => r.baseId === base.id && r.status === 'active');
      if (already) return;

      p.stormBreakerEnergy -= 15;
      const now = Date.now();
      const dur = world.raidSchedule.breachDurationSec;
      const raid: RaidRecord = {
        id: uid('raid'),
        baseId: base.id,
        baseName: base.name,
        defenderName: base.ownerName,
        attackerTeam: p.teamName,
        attackerName: p.name,
        status: 'active',
        doorStatus: 'breaching',
        startedAt: now,
        endsAt: now + dur * 1000,
        breachDurationSec: dur,
        breachProgress: 0,
        lossesSummary: 'In progress',
      };
      door.breachProgress = 0;
      door.breachAttackerId = p.id;
      door.breachAttackerName = p.name;
      door.breachStartedAt = now;
      world.activeRaids.push(raid);
      markDirty();

      pushPlayerSync(conn.ws, p);
      broadcast('raid:update', { activeRaids: world.activeRaids, raidHistory: world.raidHistory.slice(-40) });
      broadcast('building:updated', door);
      broadcastNotify(
        'BASE RAID ALARM!',
        `${p.name} (${p.teamName}) is breaching ${base.name} with an Epic Storm Breaker! (${Math.round(dur / 60 * 10) / 10} min remaining)`,
        'raid',
        '#d94a38',
      );
      return;
    }

    case 'raid:defend_cancel': {
      const raidId = String(payload.raidId || '');
      const idx = world.activeRaids.findIndex((r) => r.id === raidId);
      if (idx === -1) return;
      const raid = world.activeRaids[idx];
      const base = world.bases.find((b) => b.id === raid.baseId);
      if (base && !canEditBase(p.id, base)) {
        sendNotify(conn.ws, 'Not Authorized', 'Only the base owner or defenders can repel this breach.', 'warning');
        return;
      }
      raid.status = 'defended';
      raid.doorStatus = 'secure';
      raid.lossesSummary = 'Breach repelled by defender';
      world.activeRaids.splice(idx, 1);
      world.raidHistory.push(raid);
      for (const b of world.buildings) {
        if (b.baseId === raid.baseId && b.breachStartedAt) {
          b.breachProgress = 0;
          b.breachStartedAt = undefined;
          broadcast('building:updated', b);
        }
      }
      markDirty();
      broadcast('raid:update', { activeRaids: world.activeRaids, raidHistory: world.raidHistory.slice(-40) });
      broadcastNotify('Raid Defended!', `${raid.baseName} repelled the breach attempt.`, 'raid', '#6dbf73');
      return;
    }

    case 'pirate:outcome': {
      const won = Boolean(payload.won);
      p.inCombat = false;
      if (won) {
        p.goldIngots += 1;
        p.xp += 120;
        p.level = 1 + Math.floor(p.xp / 250);
        markDirty();
        pushPlayerSync(conn.ws, p);
        sendNotify(conn.ws, 'Pirate Defeated!', 'Rewarded 1 Gold Ingot and +120 XP.', 'discovery', '#e69d35');
      } else {
        const dropCount = Math.min(3, Math.max(2, Math.floor(Math.random() * 2) + 2));
        const dropped: string[] = [];
        for (let i = 0; i < dropCount; i++) {
          const candidates = p.inventory.filter((it) => !it.protected && it.kind !== 'storm_breaker' && it.kind !== 'tool');
          if (candidates.length === 0) break;
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          const idx = p.inventory.indexOf(pick);
          if (idx !== -1) {
            dropped.push(pick.name);
            p.inventory.splice(idx, 1);
          }
        }
        p.health = 65;
        p.x = 0;
        p.z = 8;
        p.y = getTerrainHeight(0, 8);
        markDirty();
        sendTo(conn.ws, 'teleport:done', { x: p.x, y: p.y, z: p.z, direction: 'respawn' });
        pushPlayerSync(conn.ws, p);
        sendNotify(
          conn.ws,
          'Defeated by Pirates',
          dropped.length > 0 ? `Lost: ${dropped.join(', ')}. Respawned at Great Oasis City.` : 'Respawned safely at Great Oasis City.',
          'warning',
          '#d94a38',
        );
      }
      return;
    }

    case 'marker:add': {
      const label = String(payload.label || 'Custom Pin').slice(0, 28);
      const x = Number(payload.x ?? p.x);
      const z = Number(payload.z ?? p.z);
      const kind = (['pin', 'favorite', 'treasure', 'camp'].includes(String(payload.kind)) ? payload.kind : 'pin') as 'pin' | 'favorite' | 'treasure' | 'camp';
      p.markers.push({ id: uid('mrk'), x, z, label, color: kind === 'treasure' ? '#e69d35' : '#2ea89c', kind });
      markDirty();
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'marker:remove': {
      const id = String(payload.id || '');
      p.markers = p.markers.filter((m) => m.id !== id);
      markDirty();
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'trade:create': {
      const toId = String(payload.toId || '');
      const target = world.players[toId];
      if (!target) return;
      const rawOfferGold = Number(payload.offerGold ?? 0);
      const rawReqGold = Number(payload.requestGold ?? 0);
      if (!Number.isFinite(rawOfferGold) || !Number.isFinite(rawReqGold)) return;
      const offerGold = Math.max(0, Math.min(10_000_000, Math.floor(rawOfferGold)));
      const requestGold = Math.max(0, Math.min(10_000_000, Math.floor(rawReqGold)));
      const offerItemUid = payload.offerItemUid ? String(payload.offerItemUid) : null;
      const item = offerItemUid ? p.inventory.find((i) => i.uid === offerItemUid) : null;
      if (offerItemUid && (!item || item.kind === 'tool' || item.kind === 'storm_breaker' || item.protected)) {
        sendNotify(conn.ws, 'Invalid Item', 'That item cannot be traded.', 'warning');
        return;
      }
      const offer: TradeOffer = {
        id: uid('trd'),
        fromId: p.id, fromName: p.name,
        toId: target.id, toName: target.name,
        offerGold,
        offerItemUid,
        offerItemName: item ? item.name : null,
        requestGold,
        status: 'pending',
        createdAt: Date.now(),
      };
      world.tradeOffers.push(offer);
      markDirty();
      broadcast('trade:update', world.tradeOffers.filter((t) => t.status === 'pending'));
      sendNotify(conn.ws, 'Trade Sent', `Sent trade offer to ${target.name}.`, 'economy');
      return;
    }

    case 'trade:accept': {
      const offer = world.tradeOffers.find((t) => t.id === payload.tradeId && t.status === 'pending');
      if (!offer || offer.toId !== p.id) return;
      const from = world.players[offer.fromId];
      if (!from || from.gold < offer.offerGold || p.gold < offer.requestGold) {
        sendNotify(conn.ws, 'Trade Failed', 'One party lacks required gold.', 'warning');
        return;
      }
      let itemIdx = -1;
      if (offer.offerItemUid) {
        itemIdx = from.inventory.findIndex((i) => i.uid === offer.offerItemUid);
        if (itemIdx === -1) {
          offer.status = 'declined';
          markDirty();
          broadcast('trade:update', world.tradeOffers.filter((t) => t.status === 'pending'));
          sendNotify(conn.ws, 'Trade Cancelled', 'Offered item is no longer available.', 'warning');
          return;
        }
        const offered = from.inventory[itemIdx];
        if (offered.kind === 'tool' || offered.kind === 'storm_breaker' || offered.protected) {
          offer.status = 'declined';
          markDirty();
          broadcast('trade:update', world.tradeOffers.filter((t) => t.status === 'pending'));
          sendNotify(conn.ws, 'Trade Cancelled', 'Offered item is protected.', 'warning');
          return;
        }
      }
      from.gold -= offer.offerGold;
      p.gold += offer.offerGold;
      p.gold -= offer.requestGold;
      from.gold += offer.requestGold;
      if (itemIdx !== -1) {
        const [it] = from.inventory.splice(itemIdx, 1);
        p.inventory.push(it);
      }
      offer.status = 'accepted';
      markDirty();
      broadcast('trade:update', world.tradeOffers.filter((t) => t.status === 'pending'));
      pushPlayerSync(conn.ws, p);
      for (const c of clients) {
        if (c.playerId === from.id) pushPlayerSync(c.ws, from);
      }
      broadcastNotify('Trade Completed', `${from.name} and ${p.name} completed a trade.`, 'economy', '#2ea89c');
      return;
    }

    case 'trade:decline': {
      const offer = world.tradeOffers.find((t) => t.id === payload.tradeId && t.status === 'pending');
      if (!offer || (offer.toId !== p.id && offer.fromId !== p.id)) return;
      offer.status = 'declined';
      markDirty();
      broadcast('trade:update', world.tradeOffers.filter((t) => t.status === 'pending'));
      return;
    }

    // ---- Expansion 15–23 Server-Authoritative Actions ----
    case 'player:unstuck': {
      const safe = recoverSafePosition(p.x, p.z, getAllColliders());
      p.x = safe.x;
      p.y = safe.y;
      p.z = safe.z;
      markDirty();
      sendTo(conn.ws, 'teleport:done', { x: p.x, y: p.y, z: p.z, direction: 'unstuck' });
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Recovered Safely', 'Moved to the nearest clear ground with your inventory intact.', 'info', '#2ea89c');
      return;
    }

    case 'npc:interact': {
      const npcId = String(payload.npcId || '');
      const npc = DISCOVERABLE_NPCS.find((n) => n.id === npcId);
      if (!npc) return;
      ensureProfileDefaults(p);
      const firstMeet = !p.metNpcIds!.includes(npc.id);
      p.npcInteractions![npc.id] = (p.npcInteractions![npc.id] ?? 0) + 1;
      p.npcReputation![npc.id] = (p.npcReputation![npc.id] ?? 0) + (firstMeet ? 20 : 5);
      if (firstMeet) {
        p.metNpcIds!.push(npc.id);
        p.gold += npc.rewardGold;
        p.xp += npc.rewardXp;
        p.level = 1 + Math.floor(p.xp / 250);
        advanceMission(p, 'npc', 1);
        if (p.metNpcIds!.length >= 3) unlockAchievement(conn.ws, p, 'ach_npc_friend');
        if (npc.rare) {
          unlockAchievement(conn.ws, p, 'ach_rare_npc');
          broadcastNotify('RARE NPC DISCOVERED!', `${p.name} encountered ${npc.name} (${npc.profession})!`, 'discovery', npc.accentHex);
        } else {
          sendNotify(conn.ws, `Met ${npc.name}`, `+${npc.rewardGold}g · +${npc.rewardXp} XP`, 'discovery', npc.accentHex);
        }
      }
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendTo(conn.ws, 'npc:dialogue', {
        npc,
        returning: !firstMeet,
        interactions: p.npcInteractions![npc.id],
        reputation: p.npcReputation![npc.id],
        weather: world.weather ?? 'clear',
      });
      return;
    }

    case 'boss:attack': {
      const bossId = String(payload.bossId || '');
      const rawDmg = Number(payload.damage ?? 55);
      const dmg = Number.isFinite(rawDmg) ? Math.max(10, Math.min(180, rawDmg)) : 55;
      world.bosses ??= createInitialBosses();
      const live = world.bosses.find((b) => b.id === bossId);
      const def = GUARDIAN_BOSSES.find((b) => b.id === bossId);
      if (!live || !def || !live.alive) return;
      live.hp = Math.max(0, live.hp - dmg);
      const ratio = live.hp / live.maxHp;
      live.phase = Math.min(def.phases, Math.max(1, Math.ceil((1 - ratio) * def.phases + 0.01)));
      if (live.hp <= 0) {
        live.alive = false;
        live.respawnAt = Date.now() + 90 * 1000;
        p.gold += def.rewardGold;
        p.goldIngots += def.rewardIngots;
        p.xp += 350;
        p.level = 1 + Math.floor(p.xp / 250);
        advanceMission(p, 'boss', 1);
        unlockAchievement(conn.ws, p, 'ach_boss_slayer');
        const relic = generateArtifact(uid('boss_relic'), 'ancient_kingdom', true, true, p.name);
        p.inventory.push({
          uid: uid('art'), kind: 'artifact', refId: relic.id, name: relic.name,
          quantity: 1, rarity: relic.rarity, weightKg: relic.weightKg, gridW: relic.gridW, gridH: relic.gridH,
          value: relic.marketValue, artifact: relic,
        });
        broadcastNotify('ANCIENT GUARDIAN DEFEATED!', `${p.name} felled ${def.name} and earned ${def.rewardGold}g + ${def.rewardIngots} Gold Ingots!`, 'discovery', '#e6b44c');
        pushPlayerSync(conn.ws, p);
      }
      markDirty();
      broadcastExpansion();
      return;
    }

    case 'underground:enter': {
      const siteId = String(payload.siteId || '');
      const site = UNDERGROUND_CIVILIZATIONS.find((u) => u.id === siteId);
      if (!site) return;
      ensureProfileDefaults(p);
      const first = !p.visitedUndergroundIds!.includes(site.id);
      if (first) {
        p.visitedUndergroundIds!.push(site.id);
        p.xp += 160;
        p.gold += 260;
        p.level = 1 + Math.floor(p.xp / 250);
        const relic = generateArtifact(site.id, 'ancient_kingdom', true, true, p.name);
        p.inventory.push({
          uid: uid('ug_art'), kind: 'artifact', refId: relic.id, name: relic.name,
          quantity: 1, rarity: relic.rarity, weightKg: relic.weightKg, gridW: relic.gridW, gridH: relic.gridH,
          value: relic.marketValue, artifact: relic,
        });
        sendNotify(conn.ws, `Explored ${site.name}`, `Discovered subterranean relic: ${relic.name} (+260g, +160 XP)!`, 'discovery', '#38bdf8');
      } else {
        sendNotify(conn.ws, site.name, site.description, 'info', '#38bdf8');
      }
      markDirty();
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'worker:hire': {
      const role = String(payload.role || '');
      const def = WORKER_ROLES.find((w) => w.role === role);
      if (!def) return;
      ensureProfileDefaults(p);
      if (p.gold < def.hireCost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${def.hireCost} gold to hire ${def.name}.`, 'warning');
        return;
      }
      p.gold -= def.hireCost;
      p.ownedWorkers!.push({
        id: uid('wrk'), role: def.role, name: def.name, hiredAt: Date.now(), baseId: p.homeBaseId ?? '',
      });
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Worker Hired', `${def.name} now serves your expedition (+${def.goldPerMin}g/min).`, 'economy', '#6dbf73');
      return;
    }

    case 'town:create': {
      const name = String(payload.name || `${p.name}'s Oasis Town`).slice(0, 32);
      world.towns ??= [];
      if (world.towns.some((t) => t.ownerId === p.id)) {
        sendNotify(conn.ws, 'Town Exists', 'You already govern a player-owned town.', 'info');
        return;
      }
      const townCost = 500;
      if (p.gold < townCost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${townCost} gold to charter a town.`, 'warning');
        return;
      }
      p.gold -= townCost;
      const town: TownRecord = {
        id: uid('twn'),
        name,
        ownerId: p.id,
        ownerName: p.name,
        x: Math.round(p.x),
        z: Math.round(p.z),
        tier: 1,
        population: SETTLEMENT_POPULATION_TARGETS.village.min,
        buildingsCount: world.buildings.filter((b) => b.ownerId === p.id).length,
        createdAt: Date.now(),
      };
      world.towns.push(town);
      p.townId = town.id;
      unlockAchievement(conn.ws, p, 'ach_town_mayor');
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      broadcastNotify('NEW TOWN CHARTERED', `${p.name} founded ${town.name}!`, 'discovery', '#d8a64f');
      return;
    }

    case 'town:upgrade': {
      world.towns ??= [];
      const town = world.towns.find((t) => t.ownerId === p.id);
      if (!town || town.tier >= 4) return;
      const costs: Record<number, number> = { 2: 900, 3: 1800, 4: 3200 };
      const next = (town.tier + 1) as 1 | 2 | 3 | 4;
      const cost = costs[next];
      if (p.gold < cost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${cost} gold to expand to Tier ${next}.`, 'warning');
        return;
      }
      p.gold -= cost;
      town.tier = next;
      town.population = next === 2
        ? SETTLEMENT_POPULATION_TARGETS.town.min + 12
        : next === 3
          ? SETTLEMENT_POPULATION_TARGETS.city.min + 25
          : SETTLEMENT_POPULATION_TARGETS.capital.min + 40;
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendNotify(conn.ws, 'Town Expanded', `${town.name} is now Tier ${next} (Pop. ${town.population}).`, 'discovery', '#d8a64f');
      return;
    }

    case 'mission:claim': {
      const missionId = String(payload.missionId || '');
      const m = MISSIONS.find((x) => x.id === missionId);
      if (!m) return;
      ensureProfileDefaults(p);
      if (p.claimedMissionIds!.includes(m.id)) return;
      const prog = p.missionProgress![m.id] ?? 0;
      if (prog < m.target) {
        sendNotify(conn.ws, 'Mission Incomplete', `Progress ${prog}/${m.target}.`, 'warning');
        return;
      }
      p.claimedMissionIds!.push(m.id);
      p.gold += m.rewardGold;
      p.xp += m.rewardXp;
      if (m.rewardIngots) p.goldIngots += m.rewardIngots;
      p.level = 1 + Math.floor(p.xp / 250);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, `Mission Complete: ${m.title}`, `Claimed ${m.rewardGold}g and +${m.rewardXp} XP!`, 'discovery', '#6dbf73');
      return;
    }

    case 'auction:list': {
      const itemUid = String(payload.itemUid || '');
      const rawPrice = Number(payload.priceGold ?? 100);
      if (!Number.isFinite(rawPrice)) return;
      const priceGold = Math.max(10, Math.min(10_000_000, Math.floor(rawPrice)));
      const idx = p.inventory.findIndex((i) => i.uid === itemUid);
      if (idx === -1) return;
      const candidate = p.inventory[idx];
      if (candidate.kind === 'tool' || candidate.kind === 'storm_breaker' || candidate.protected) {
        sendNotify(conn.ws, 'Protected Item', 'This item cannot be listed on the Auction House.', 'warning');
        return;
      }
      const [item] = p.inventory.splice(idx, 1);
      world.auctionListings ??= [];
      world.auctionListings.push({
        id: uid('auc'),
        sellerId: p.id,
        sellerName: p.name,
        item,
        priceGold,
        createdAt: Date.now(),
      });
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendNotify(conn.ws, 'Listed on Auction House', `${item.name} listed for ${priceGold}g.`, 'economy', '#d8a64f');
      return;
    }

    case 'auction:buy': {
      const listingId = String(payload.listingId || '');
      world.auctionListings ??= [];
      const idx = world.auctionListings.findIndex((l) => l.id === listingId);
      if (idx === -1) return;
      const listing = world.auctionListings[idx];
      if (listing.sellerId === p.id) return;
      if (p.gold < listing.priceGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${listing.priceGold}g to buy ${listing.item.name}.`, 'warning');
        return;
      }
      p.gold -= listing.priceGold;
      p.inventory.push(listing.item);
      const seller = world.players[listing.sellerId];
      if (seller) {
        seller.gold += listing.priceGold;
        for (const c of clients) if (c.playerId === seller.id) pushPlayerSync(c.ws, seller);
      }
      world.auctionListings.splice(idx, 1);
      advanceMission(p, 'trade', 1);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendNotify(conn.ws, 'Auction Won', `Purchased ${listing.item.name} for ${listing.priceGold}g!`, 'economy', '#2ea89c');
      return;
    }

    case 'auction:cancel': {
      const listingId = String(payload.listingId || '');
      world.auctionListings ??= [];
      const idx = world.auctionListings.findIndex((l) => l.id === listingId && l.sellerId === p.id);
      if (idx === -1) return;
      const [listing] = world.auctionListings.splice(idx, 1);
      p.inventory.push(listing.item);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      return;
    }

    case 'museum:add': {
      const itemUid = String(payload.itemUid || '');
      const idx = p.inventory.findIndex((i) => i.uid === itemUid && i.kind === 'artifact' && i.artifact);
      if (idx === -1) return;
      ensureProfileDefaults(p);
      const [it] = p.inventory.splice(idx, 1);
      p.museumItems!.push({
        id: uid('mus'),
        artifact: it.artifact!,
        plaque: String(payload.plaque || `Unearthed by ${p.name}`).slice(0, 64),
        exhibitedAt: Date.now(),
      });
      unlockAchievement(conn.ws, p, 'ach_curator');
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendNotify(conn.ws, 'Displayed in Museum', `${it.name} added to your personal gallery!`, 'discovery', '#d8a64f');
      return;
    }

    case 'museum:remove': {
      const musId = String(payload.museumId || '');
      ensureProfileDefaults(p);
      const idx = p.museumItems!.findIndex((m) => m.id === musId);
      if (idx === -1) return;
      const [entry] = p.museumItems!.splice(idx, 1);
      p.inventory.push({
        uid: uid('art'), kind: 'artifact', refId: entry.artifact.id, name: entry.artifact.name,
        quantity: 1, rarity: entry.artifact.rarity, weightKg: entry.artifact.weightKg,
        gridW: entry.artifact.gridW, gridH: entry.artifact.gridH, value: entry.artifact.marketValue, artifact: entry.artifact,
      });
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      return;
    }

    case 'treasure:claim': {
      const mapId = String(payload.mapId || '');
      const mapDef = TREASURE_MAPS.find((t) => t.id === mapId);
      if (!mapDef) return;
      ensureProfileDefaults(p);
      if (p.foundTreasureMaps!.includes(mapDef.id)) {
        sendNotify(conn.ws, 'Already Claimed', 'This treasure cache has already been excavated.', 'info');
        return;
      }
      if (Math.hypot(p.x - mapDef.x, p.z - mapDef.z) > 18) {
        sendNotify(conn.ws, 'Too Far', `Follow the clue to (${mapDef.x}, ${mapDef.z}).`, 'warning');
        return;
      }
      p.foundTreasureMaps!.push(mapDef.id);
      p.gold += mapDef.rewardGold;
      p.xp += 140;
      const relic = generateArtifact(mapDef.id, 'forgotten_valley', true, true, p.name);
      p.inventory.push({
        uid: uid('t_art'), kind: 'artifact', refId: relic.id, name: relic.name,
        quantity: 1, rarity: relic.rarity, weightKg: relic.weightKg, gridW: relic.gridW, gridH: relic.gridH,
        value: relic.marketValue, artifact: relic,
      });
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'TREASURE CACHE FOUND!', `Claimed ${mapDef.rewardGold}g and ${relic.name}!`, 'discovery', '#e6b44c');
      return;
    }

    case 'mount:toggle': {
      const species = String(payload.species || 'camel');
      ensureProfileDefaults(p);
      if (p.mountedSpecies) {
        p.mountedSpecies = null;
        sendNotify(conn.ws, 'Dismounted', 'Returned to foot travel.', 'info');
      } else {
        const owns = world.animals.some((a) => a.ownerId === p.id && a.speciesId === species);
        if (!owns && p.gold < 250) {
          sendNotify(conn.ws, 'Mount Required', `Buy a ${species} in the Market or bring 250g to rent one.`, 'warning');
          return;
        }
        p.mountedSpecies = species;
        sendNotify(conn.ws, `Mounted ${species === 'horse' ? 'Horse' : 'Camel'}`, 'Faster desert travel enabled!', 'info', '#2ea89c');
      }
      markDirty();
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'player:customize': {
      ensureProfileDefaults(p);
      p.outfit = {
        presetId: String(payload.presetId || p.outfit!.presetId),
        robe: String(payload.robe || p.outfit!.robe),
        cloak: String(payload.cloak || p.outfit!.cloak),
        hat: String(payload.hat || p.outfit!.hat),
        hair: String(payload.hair || p.outfit!.hair),
        skin: String(payload.skin || p.outfit!.skin),
      };
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcast('players:update', getOnlineSnapshots());
      sendNotify(conn.ws, 'Appearance Saved', 'Your explorer outfit updated for multiplayer.', 'info', '#d8a64f');
      return;
    }

    case 'weather:set': {
      const mode = String(payload.weather || 'clear') as WeatherMode;
      if (!WEATHER_MODES.includes(mode)) return;
      world.weather = mode;
      markDirty();
      broadcastExpansion();
      broadcastNotify('Weather Shift', `Desert skies shifted to ${mode.toUpperCase()}.`, 'info', '#38bdf8');
      return;
    }

    // ---- Master Specification Authoritative Systems ----
    case 'profession:train': {
      const profId = String(payload.profId || '');
      const def = PROFESSION_MAP[profId];
      if (!def) return;
      ensureProfileDefaults(p);
      if (p.gold < def.actionCostGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${def.actionCostGold}g for ${def.actionLabel}.`, 'warning');
        return;
      }
      p.gold -= def.actionCostGold;
      const leveled = gainProfessionXp(p, def.id, def.xpGain);
      p.xp += 18;
      p.level = 1 + Math.floor(p.xp / 250);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(
        conn.ws,
        leveled ? `${def.name} Level Up!` : `${def.name} Trained`,
        leveled ? `Reached Level ${p.professions![def.id].level}! ${def.perk}` : `+${def.xpGain} profession XP from ${def.actionLabel}.`,
        leveled ? 'discovery' : 'info',
        def.accentHex,
      );
      return;
    }

    case 'business:create': {
      const kind = String(payload.kind || '');
      const def = BUSINESS_MAP[kind];
      if (!def) return;
      ensureProfileDefaults(p);
      if (p.gold < def.costGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${def.costGold}g to open ${def.name}.`, 'warning');
        return;
      }
      const customName = String(payload.name || `${p.name}'s ${def.name}`).slice(0, 36);
      p.gold -= def.costGold;
      const biz: BusinessRecord = {
        id: uid('biz'),
        kind: def.kind,
        name: customName,
        ownerId: p.id,
        ownerName: p.name,
        tier: 1,
        staffCount: 1,
        wagePerStaff: def.wagePerStaff,
        reputation: 50,
        uncollectedGold: 0,
        createdAt: Date.now(),
      };
      p.businesses!.push(biz);
      gainProfessionXp(p, kind === 'museum' ? 'museum_curator' : kind === 'botanical_garden' ? 'botanist' : 'restaurateur', 40);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      broadcastNotify('New Business Opened!', `${p.name} established ${biz.name}.`, 'economy', '#e6b44c');
      return;
    }

    case 'business:hire': {
      const bizId = String(payload.bizId || '');
      ensureProfileDefaults(p);
      const biz = p.businesses!.find((b) => b.id === bizId);
      if (!biz) return;
      const hireCost = 140;
      if (p.gold < hireCost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${hireCost}g to hire staff.`, 'warning');
        return;
      }
      p.gold -= hireCost;
      biz.staffCount += 1;
      biz.reputation = Math.min(100, biz.reputation + 5);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendNotify(conn.ws, 'Staff Hired', `${biz.name} now employs ${biz.staffCount} staff.`, 'economy', '#6dbf73');
      return;
    }

    case 'business:upgrade': {
      const bizId = String(payload.bizId || '');
      ensureProfileDefaults(p);
      const biz = p.businesses!.find((b) => b.id === bizId);
      if (!biz || biz.tier >= 5) return;
      const cost = 260 * biz.tier;
      if (p.gold < cost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${cost}g to expand ${biz.name}.`, 'warning');
        return;
      }
      p.gold -= cost;
      biz.tier += 1;
      biz.reputation = Math.min(100, biz.reputation + 10);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendNotify(conn.ws, 'Business Expanded', `${biz.name} upgraded to Tier ${biz.tier}!`, 'discovery', '#e6b44c');
      return;
    }

    case 'business:collect': {
      const bizId = String(payload.bizId || '');
      ensureProfileDefaults(p);
      const biz = p.businesses!.find((b) => b.id === bizId);
      if (!biz || biz.uncollectedGold <= 0) return;
      const amt = Math.round(biz.uncollectedGold);
      biz.uncollectedGold = 0;
      p.gold += amt;
      gainProfessionXp(p, 'merchant', 15);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Profits Collected', `Collected ${amt}g revenue from ${biz.name}!`, 'economy', '#d8a64f');
      return;
    }

    case 'artifact:restore': {
      const itemUid = String(payload.itemUid || '');
      const item = p.inventory.find((i) => i.uid === itemUid && i.kind === 'artifact' && i.artifact);
      if (!item || !item.artifact) return;
      const idx = CONDITION_ORDER.indexOf(item.artifact.condition);
      if (idx === -1 || idx >= CONDITION_ORDER.length - 1) {
        sendNotify(conn.ws, 'Already Pristine', `${item.name} is already in Pristine condition.`, 'info');
        return;
      }
      const cost = 110 + idx * 70;
      if (p.gold < cost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${cost}g to restore ${item.name}.`, 'warning');
        return;
      }
      p.gold -= cost;
      const nextCond = CONDITION_ORDER[idx + 1];
      item.artifact.condition = nextCond;
      const histMult = 1 + ((p.professions?.historian?.level ?? 1) - 1) * 0.08;
      item.artifact.marketValue = Math.round(item.artifact.marketValue * 1.28 * histMult);
      item.value = item.artifact.marketValue;
      gainProfessionXp(p, 'historian', 36);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Artifact Restored!', `${item.name} restored to ${nextCond.toUpperCase()} (Value: ${item.value}g).`, 'discovery', '#c084fc');
      return;
    }

    case 'artifact:authenticate': {
      const itemUid = String(payload.itemUid || '');
      const item = p.inventory.find((i) => i.uid === itemUid && i.kind === 'artifact' && i.artifact);
      if (!item || !item.artifact || item.artifact.authenticated) return;
      const cost = 85;
      if (p.gold < cost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${cost}g for university authentication.`, 'warning');
        return;
      }
      p.gold -= cost;
      item.artifact.authenticated = true;
      item.artifact.marketValue = Math.round(item.artifact.marketValue * 1.22);
      item.value = item.artifact.marketValue;
      gainProfessionXp(p, 'museum_curator', 28);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Authenticated!', `${item.name} certified authentic (+22% market value).`, 'discovery', '#2dd4bf');
      return;
    }

    case 'artifact:translate': {
      const itemUid = String(payload.itemUid || '');
      const item = p.inventory.find((i) => i.uid === itemUid && i.kind === 'artifact' && i.artifact);
      if (!item || !item.artifact || item.artifact.translated) return;
      const cost = 95;
      if (p.gold < cost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${cost}g for ancient script translation.`, 'warning');
        return;
      }
      p.gold -= cost;
      item.artifact.translated = true;
      item.artifact.marketValue = Math.round(item.artifact.marketValue * 1.2);
      item.value = item.artifact.marketValue;
      p.xp += 65;
      p.level = 1 + Math.floor(p.xp / 250);
      gainProfessionXp(p, 'historian', 42);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Script Deciphered!', `Translated ancient markings on ${item.name} (+65 XP).`, 'discovery', '#e6b44c');
      return;
    }

    case 'contract:complete': {
      const contractId = String(payload.contractId || '');
      const ctr = ARCHAEOLOGY_CONTRACTS.find((c) => c.id === contractId);
      if (!ctr) return;
      ensureProfileDefaults(p);
      if (p.completedContracts!.includes(ctr.id)) {
        sendNotify(conn.ws, 'Already Completed', 'This archaeology contract is already filed.', 'info');
        return;
      }
      const matchIdx = p.inventory.findIndex((i) => i.kind === 'artifact' && i.artifact && i.artifact.category === ctr.category);
      if (matchIdx === -1) {
        sendNotify(conn.ws, 'Artifact Needed', `Bring any ${ctr.category} artifact in your backpack to fulfill this contract.`, 'warning');
        return;
      }
      p.inventory.splice(matchIdx, 1);
      p.completedContracts!.push(ctr.id);
      p.gold += ctr.rewardGold;
      p.xp += ctr.rewardXp;
      p.level = 1 + Math.floor(p.xp / 250);
      gainProfessionXp(p, 'archaeologist', 55);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Contract Fulfilled!', `${ctr.title}: +${ctr.rewardGold}g and +${ctr.rewardXp} XP!`, 'discovery', '#6dbf73');
      return;
    }

    case 'landmark:discover': {
      const landmarkId = String(payload.landmarkId || '');
      const lm = MASTER_LANDMARKS.find((l) => l.id === landmarkId);
      const mon = !lm ? MONUMENT_MAP[landmarkId] : undefined;
      if (!lm && !mon) return;
      ensureProfileDefaults(p);
      if (mon) {
        if (Math.hypot(p.x - mon.x, p.z - mon.z) > mon.radius + 16) {
          sendNotify(conn.ws, 'Too Far', `Approach ${mon.name} to survey it.`, 'warning');
          return;
        }
        if (!p.discoveredLandmarks!.includes(mon.id)) {
          p.discoveredLandmarks!.push(mon.id);
          p.gold += mon.rewardGold;
          p.xp += mon.rewardXp;
          p.level = 1 + Math.floor(p.xp / 250);
          gainProfessionXp(p, 'explorer', 50);
          gainProfessionXp(p, 'archaeologist', 45);
          markDirty();
          pushPlayerSync(conn.ws, p);
          broadcastNotify('MONUMENT DISCOVERED', `${p.name} surveyed ${mon.name} (+$${mon.rewardGold})!`, 'discovery', '#d8a64f');
        } else {
          sendNotify(conn.ws, mon.name, `${mon.interiorLabel} — ${mon.lore}`, 'info', '#d8a64f');
        }
        return;
      }
      if (Math.hypot(p.x - lm!.x, p.z - lm!.z) > 22) {
        sendNotify(conn.ws, 'Too Far', `Travel within 22m of ${lm!.name} (${lm!.x}, ${lm!.z}) to record it.`, 'warning');
        return;
      }
      if (!p.discoveredLandmarks!.includes(lm!.id)) {
        p.discoveredLandmarks!.push(lm!.id);
        p.gold += lm!.rewardGold;
        p.xp += lm!.rewardXp;
        p.level = 1 + Math.floor(p.xp / 250);
        gainProfessionXp(p, 'explorer', 45);
        gainProfessionXp(p, 'cartographer', 40);
        markDirty();
        pushPlayerSync(conn.ws, p);
        broadcastNotify('LANDMARK RECORDED', `${p.name} surveyed ${lm!.name} (${lm!.regionName})!`, 'discovery', lm!.colorHex);
      } else {
        sendNotify(conn.ws, lm!.name, lm!.secretRecord, 'info', lm!.colorHex);
      }
      return;
    }

    case 'kingdom:invest_service': {
      const serviceId = String(payload.serviceId || '');
      const svc = PUBLIC_SERVICES.find((s) => s.id === serviceId);
      if (!svc) return;
      world.towns ??= [];
      const town = world.towns.find((t) => t.ownerId === p.id);
      if (!town) {
        sendNotify(conn.ws, 'No Town', 'Found a player-owned town first in Workers & Towns.', 'warning');
        return;
      }
      town.services ??= [];
      if (town.services.includes(svc.id)) return;
      if (p.gold < svc.costGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${svc.costGold}g to build ${svc.name}.`, 'warning');
        return;
      }
      p.gold -= svc.costGold;
      town.services.push(svc.id);
      town.population += svc.popBonus;
      town.happiness = Math.min(100, (town.happiness ?? 70) + svc.happinessBonus);
      gainProfessionXp(p, 'architect', 45);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendNotify(conn.ws, 'Public Service Built', `${svc.name} opened in ${town.name} (+${svc.popBonus} citizens)!`, 'discovery', '#6dbf73');
      return;
    }

    case 'kingdom:set_tax': {
      world.towns ??= [];
      const town = world.towns.find((t) => t.ownerId === p.id);
      if (!town) return;
      const rawRate = Number(payload.taxRate ?? 8);
      if (!Number.isFinite(rawRate)) return;
      const rate = Math.max(0, Math.min(25, Math.round(rawRate)));
      town.taxRate = rate;
      town.happiness = Math.max(30, Math.min(100, 92 - rate * 2 + (town.services?.length ?? 0) * 6));
      markDirty();
      broadcastExpansion();
      sendNotify(conn.ws, 'Tax Rate Updated', `${town.name} tax rate set to ${rate}%.`, 'economy');
      return;
    }

    case 'kingdom:vote': {
      const townId = String(payload.townId || '');
      const candidate = String(payload.candidate || p.name).slice(0, 24);
      world.towns ??= [];
      const town = world.towns.find((t) => t.id === townId);
      if (!town) return;
      town.votes ??= {};
      town.votes[candidate] = (town.votes[candidate] ?? 0) + 1;
      const top = Object.entries(town.votes).sort((a, b) => b[1] - a[1])[0];
      if (top) town.mayorName = top[0];
      markDirty();
      broadcastExpansion();
      sendNotify(conn.ws, 'Election Vote Cast', `Voted for ${candidate} in ${town.name}.`, 'info', '#d8a64f');
      return;
    }

    case 'guild:create': {
      const name = String(payload.name || '').trim().slice(0, 28);
      const motto = String(payload.motto || 'Seekers of Lost Civilizations').trim().slice(0, 60);
      if (!name) return;
      ensureProfileDefaults(p);
      world.guilds ??= [];
      if (p.guildId) {
        sendNotify(conn.ws, 'Already in Guild', 'Leave your current guild before founding a new one.', 'warning');
        return;
      }
      if (p.gold < 300) {
        sendNotify(conn.ws, 'Insufficient Gold', 'Need 300g to register a player guild.', 'warning');
        return;
      }
      p.gold -= 300;
      const guild: GuildRecord = {
        id: uid('gld'),
        name,
        motto,
        leaderId: p.id,
        leaderName: p.name,
        memberIds: [p.id],
        treasuryGold: 0,
        score: p.xp,
        createdAt: Date.now(),
      };
      world.guilds.push(guild);
      p.guildId = guild.id;
      p.teamName = guild.name;
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      broadcastNotify('NEW GUILD FORMED', `${p.name} founded the ${guild.name} guild!`, 'discovery', '#d8a64f');
      return;
    }

    case 'guild:join': {
      const guildId = String(payload.guildId || '');
      world.guilds ??= [];
      const g = world.guilds.find((x) => x.id === guildId);
      if (!g) return;
      ensureProfileDefaults(p);
      if (!g.memberIds.includes(p.id)) g.memberIds.push(p.id);
      p.guildId = g.id;
      p.teamName = g.name;
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendNotify(conn.ws, 'Joined Guild', `Welcome to ${g.name}!`, 'info', '#2ea89c');
      return;
    }

    case 'guild:leave': {
      ensureProfileDefaults(p);
      if (!p.guildId) return;
      const g = (world.guilds ?? []).find((x) => x.id === p.guildId);
      if (g) g.memberIds = g.memberIds.filter((id) => id !== p.id);
      p.guildId = null;
      p.teamName = 'Oasis Guild';
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      return;
    }

    case 'guild:donate': {
      const rawAmt = Number(payload.amount ?? 50);
      if (!Number.isFinite(rawAmt)) return;
      const amount = Math.max(10, Math.min(10_000_000, Math.floor(rawAmt)));
      ensureProfileDefaults(p);
      const g = (world.guilds ?? []).find((x) => x.id === p.guildId);
      if (!g || p.gold < amount) return;
      p.gold -= amount;
      g.treasuryGold += amount;
      g.score += Math.round(amount * 0.5);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      sendNotify(conn.ws, 'Guild Donation', `Donated ${amount}g to ${g.name} treasury.`, 'economy', '#d8a64f');
      return;
    }

    case 'celebration:host': {
      const celId = String(payload.celebrationId || '');
      const cel = SOCIAL_CELEBRATIONS.find((c) => c.id === celId);
      if (!cel) return;
      if (p.gold < cel.costGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${cel.costGold}g to host ${cel.name}.`, 'warning');
        return;
      }
      p.gold -= cel.costGold;
      p.xp += cel.bonusXp;
      p.level = 1 + Math.floor(p.xp / 250);
      world.activeCelebration = {
        id: cel.id,
        name: cel.name,
        hostName: p.name,
        endsAt: Date.now() + 10 * 60 * 1000,
      };
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      broadcastNotify(cel.name.toUpperCase(), `${p.name} is hosting: ${cel.desc}`, 'discovery', '#f472b6');
      return;
    }

    case 'event:rotate': {
      const pool = WORLD_EVENT_POOL;
      const curIdx = pool.findIndex((e) => e.id === world.activeWorldEvent?.id);
      const next = pool[(curIdx + 1) % pool.length];
      world.activeWorldEvent = {
        id: next.id,
        title: next.title,
        description: next.description,
        kind: next.kind,
        active: true,
        endsAt: Date.now() + 45 * 60 * 1000,
      };
      markDirty();
      broadcastExpansion();
      broadcastNotify(`WORLD EVENT: ${next.title}`, next.description, 'discovery', '#e6b44c');
      return;
    }

    case 'transport:buy': {
      const modeId = String(payload.modeId || '');
      const def = TRANSPORT_MODES.find((t) => t.id === modeId);
      if (!def) return;
      ensureProfileDefaults(p);
      if (p.ownedTransports!.includes(def.id)) {
        sendNotify(conn.ws, 'Already Owned', `You already own ${def.name}.`, 'info');
        return;
      }
      if (p.gold < def.costGold) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${def.costGold}g for ${def.name}.`, 'warning');
        return;
      }
      p.gold -= def.costGold;
      p.ownedTransports!.push(def.id);
      gainProfessionXp(p, 'animal_keeper', 25);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Transport Acquired', `${def.name} added to your stable!`, 'discovery', '#2ea89c');
      return;
    }

    case 'transport:ride': {
      const modeId = String(payload.modeId || '');
      ensureProfileDefaults(p);
      if (p.mountedSpecies === modeId || modeId === 'none') {
        p.mountedSpecies = null;
        sendNotify(conn.ws, 'Dismounted', 'Returned to foot exploration.', 'info');
      } else {
        if (!p.ownedTransports!.includes(modeId)) {
          sendNotify(conn.ws, 'Locked Transport', 'Acquire this mount or pass in Transport & Stables first.', 'warning');
          return;
        }
        p.mountedSpecies = modeId;
        const def = TRANSPORT_MODES.find((t) => t.id === modeId);
        sendNotify(conn.ws, `Travelling: ${def?.name ?? modeId}`, `Speed ×${def?.speedMult ?? 1.5} active!`, 'info', '#2ea89c');
      }
      markDirty();
      pushPlayerSync(conn.ws, p);
      return;
    }

    case 'transport:customize': {
      ensureProfileDefaults(p);
      const color = String(payload.color || MOUNT_COAT_COLORS[0].hex);
      p.mountColor = color;
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Mount Customized', 'Updated saddle and coat appearance.', 'info');
      return;
    }

    case 'transport:breed': {
      ensureProfileDefaults(p);
      const cost = 280;
      if (p.gold < cost) {
        sendNotify(conn.ws, 'Insufficient Gold', `Need ${cost}g for mount breeding.`, 'warning');
        return;
      }
      p.gold -= cost;
      p.mountGeneration = (p.mountGeneration ?? 1) + 1;
      gainProfessionXp(p, 'animal_keeper', 50);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Generation Upgraded!', `Bred Generation ${p.mountGeneration} desert mount with improved endurance!`, 'discovery', '#fb923c');
      return;
    }

    case 'race:start': {
      ensureProfileDefaults(p);
      p.activeRaceStartAt = Date.now();
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Desert Race Started!', 'Ride north past the North Gate Arch and return to finish your lap!', 'discovery', '#38bdf8');
      return;
    }

    case 'race:finish': {
      ensureProfileDefaults(p);
      if (!p.activeRaceStartAt) return;
      const elapsed = Math.max(4, Number(((Date.now() - p.activeRaceStartAt) / 1000).toFixed(2)));
      p.activeRaceStartAt = null;
      world.raceBoard ??= [];
      world.raceBoard.push({
        playerId: p.id,
        playerName: p.name,
        mount: p.mountedSpecies ?? 'foot',
        timeSec: elapsed,
        finishedAt: Date.now(),
      });
      const prize = elapsed < 18 ? 220 : 120;
      p.gold += prize;
      p.xp += 55;
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcastExpansion();
      broadcastNotify('RACE FINISHED!', `${p.name} finished the Oasis Sprint in ${elapsed}s (+${prize}g)!`, 'discovery', '#38bdf8');
      return;
    }

    case 'photo:take': {
      ensureProfileDefaults(p);
      const subject = String(payload.subject || 'Desert Horizon').slice(0, 40);
      const kind = (['wildlife', 'landmark', 'npc', 'artifact'].includes(String(payload.kind)) ? payload.kind : 'wildlife') as PhotoRecord['kind'];
      const region = getRegionAt(p.x, p.z);
      const bonus = world.activeWorldEvent?.id === 'evt_migration' && kind === 'wildlife' ? 2 : 1;
      const rewardGold = (kind === 'wildlife' ? 45 : kind === 'landmark' ? 55 : 40) * bonus;
      p.photos!.unshift({
        id: uid('pho'),
        subject,
        kind,
        location: region.name,
        takenAt: Date.now(),
        rewardGold,
      });
      p.photos = p.photos!.slice(0, 24);
      p.gold += rewardGold;
      p.xp += 28;
      gainProfessionXp(p, 'explorer', 18);
      markDirty();
      pushPlayerSync(conn.ws, p);
      sendNotify(conn.ws, 'Photo Captured!', `Photographed ${subject} in ${region.name} (+${rewardGold}g, +28 XP).`, 'discovery', '#38bdf8');
      return;
    }

    // ---- Online Multiplayer Expedition Rooms (up to 8 players) ----
    case 'expedition:list_public': {
      sendTo(conn.ws, 'expedition:public_list', getPublicExpeditions());
      return;
    }

    case 'expedition:create': {
      if (payload.mode === 'free_roam') {
        sendNotify(
          conn.ws,
          'Multiplayer Unavailable',
          'Free Roam is strictly single-player only. Create an Adventure Mode room instead.',
          'warning',
          '#ef4444',
        );
        return;
      }
      const prev = findPlayerRoom(p.id);
      if (prev) {
        prev.members = prev.members.filter((m) => m.playerId !== p.id);
        migrateHostIfNeeded(prev);
        broadcastRoom(prev, 'expedition:state', prev);
      }
      const code = generateInviteCode();
      const mode: GameMode = 'adventure';
      const isPublic = payload.isPublic !== false;
      const roomName = String(payload.name || `${p.name}'s Expedition`).trim().slice(0, 36);
      const room: ExpeditionRoomSnapshot = {
        code,
        name: roomName,
        mode,
        isPublic,
        status: 'lobby',
        hostId: p.id,
        maxPlayers: EXPEDITION_MAX_PLAYERS,
        members: [{
          playerId: p.id,
          name: p.name,
          level: p.level,
          color: p.color,
          isHost: true,
          ready: true,
          online: true,
          joinedAt: Date.now(),
        }],
        sharedExcavatedIds: [...world.excavatedSiteIds],
        sharedLandmarks: [...(p.discoveredLandmarks ?? [])],
        chat: [{ id: uid('cht'), senderName: 'Expedition', text: `Created room ${code} (Adventure).`, timestamp: Date.now() }],
        createdAt: Date.now(),
      };
      expeditionRooms.set(code, room);
      sendTo(conn.ws, 'expedition:state', room);
      broadcast('expedition:public_list', getPublicExpeditions());
      sendNotify(conn.ws, 'Expedition Created', `Share invite code ${code} with up to 7 friends.`, 'discovery', '#2ea89c');
      return;
    }

    case 'expedition:join_code': {
      if (!checkJoinRateLimit(p.id)) {
        sendNotify(conn.ws, 'Rate Limited', 'Too many join attempts. Please wait a few seconds.', 'warning', '#ef4444');
        return;
      }
      const code = String(payload.code || '').trim().toUpperCase().slice(0, 8);
      const room = expeditionRooms.get(code);
      if (!room) {
        sendNotify(conn.ws, 'Invalid Code', `No active expedition found for code "${code}".`, 'warning', '#ef4444');
        return;
      }
      const existing = room.members.find((m) => m.playerId === p.id);
      if (existing) {
        existing.online = true;
        existing.name = p.name;
        existing.level = p.level;
        broadcastRoom(room, 'expedition:state', room);
        sendNotify(conn.ws, 'Reconnected', `Rejoined ${room.name} (${room.code}).`, 'info', '#2ea89c');
        return;
      }
      if (room.members.length >= room.maxPlayers) {
        sendNotify(conn.ws, 'Room Full', `${room.name} is already at capacity (${room.maxPlayers}/${room.maxPlayers}).`, 'warning', '#ef4444');
        return;
      }
      const prev = findPlayerRoom(p.id);
      if (prev && prev.code !== room.code) {
        prev.members = prev.members.filter((m) => m.playerId !== p.id);
        migrateHostIfNeeded(prev);
        broadcastRoom(prev, 'expedition:state', prev);
      }
      room.members.push({
        playerId: p.id,
        name: p.name,
        level: p.level,
        color: p.color,
        isHost: false,
        ready: false,
        online: true,
        joinedAt: Date.now(),
      });
      room.chat.push({ id: uid('cht'), senderName: 'Expedition', text: `${p.name} joined the expedition.`, timestamp: Date.now() });
      room.chat = room.chat.slice(-40);
      broadcastRoom(room, 'expedition:state', room);
      broadcast('expedition:public_list', getPublicExpeditions());
      sendNotify(conn.ws, 'Joined Expedition', `Connected to ${room.name} (${room.code}).`, 'discovery', '#2ea89c');
      return;
    }

    case 'expedition:ready': {
      const room = findPlayerRoom(p.id);
      if (!room) return;
      const member = room.members.find((m) => m.playerId === p.id);
      if (!member) return;
      member.ready = !member.ready;
      broadcastRoom(room, 'expedition:state', room);
      return;
    }

    case 'expedition:change_mode': {
      const room = findPlayerRoom(p.id);
      if (!room || room.hostId !== p.id) return;
      if (payload.mode === 'free_roam') {
        sendNotify(
          conn.ws,
          'Adventure Mode Only',
          'Multiplayer expeditions only support Adventure Mode. Free Roam is strictly single-player.',
          'warning',
          '#ef4444',
        );
        return;
      }
      room.mode = 'adventure';
      broadcastRoom(room, 'expedition:state', room);
      broadcast('expedition:public_list', getPublicExpeditions());
      return;
    }

    case 'expedition:toggle_public': {
      const room = findPlayerRoom(p.id);
      if (!room || room.hostId !== p.id) return;
      room.isPublic = !room.isPublic;
      broadcastRoom(room, 'expedition:state', room);
      broadcast('expedition:public_list', getPublicExpeditions());
      return;
    }

    case 'expedition:kick': {
      const room = findPlayerRoom(p.id);
      if (!room || room.hostId !== p.id) return;
      const targetId = String(payload.targetId || '');
      if (!targetId || targetId === p.id) return;
      const target = room.members.find((m) => m.playerId === targetId);
      if (!target) return;
      room.members = room.members.filter((m) => m.playerId !== targetId);
      for (const c of clients) {
        if (c.playerId === targetId) {
          sendTo(c.ws, 'expedition:state', null);
          sendNotify(c.ws, 'Removed from Expedition', `The host removed you from ${room.name}.`, 'warning');
        }
      }
      broadcastRoom(room, 'expedition:state', room);
      broadcast('expedition:public_list', getPublicExpeditions());
      return;
    }

    case 'expedition:start': {
      const room = findPlayerRoom(p.id);
      if (!room || room.hostId !== p.id) return;
      room.status = 'active';
      broadcastRoom(room, 'expedition:state', room);
      broadcastRoom(room, 'expedition:started', { code: room.code, mode: room.mode });
      broadcast('expedition:public_list', getPublicExpeditions());
      return;
    }

    case 'expedition:leave': {
      const room = findPlayerRoom(p.id);
      if (!room) {
        sendTo(conn.ws, 'expedition:state', null);
        return;
      }
      room.members = room.members.filter((m) => m.playerId !== p.id);
      sendTo(conn.ws, 'expedition:state', null);
      if (room.members.length === 0) {
        expeditionRooms.delete(room.code);
      } else {
        migrateHostIfNeeded(room);
        room.chat.push({ id: uid('cht'), senderName: 'Expedition', text: `${p.name} left the expedition.`, timestamp: Date.now() });
        broadcastRoom(room, 'expedition:state', room);
      }
      broadcast('expedition:public_list', getPublicExpeditions());
      return;
    }

    case 'expedition:chat': {
      const room = findPlayerRoom(p.id);
      if (!room) return;
      const text = String(payload.text || '').trim().slice(0, 140);
      if (!text) return;
      room.chat.push({ id: uid('cht'), senderName: p.name, text, timestamp: Date.now() });
      room.chat = room.chat.slice(-40);
      broadcastRoom(room, 'expedition:state', room);
      return;
    }

    // ---- Server-Validated Pre-Built Bases (Adventure Multiplayer Only) ----
    case 'prebuilt:place': {
      if (payload.mode === 'free_roam') {
        sendNotify(conn.ws, 'Single-Player Only', 'Free Roam bases are handled locally and cannot sync online.', 'warning', '#ef4444');
        return;
      }
      const blueprintId = String(payload.blueprintId || '');
      const bp = PREBUILT_BLUEPRINT_MAP[blueprintId];
      if (!bp) {
        sendNotify(conn.ws, 'Invalid Blueprint', 'Requested pre-built base blueprint does not exist.', 'warning', '#ef4444');
        return;
      }
      const rawStyle = String(payload.materialStyle || bp.defaultMaterial) as BaseMaterialStyleId;
      const materialStyle: BaseMaterialStyleId = BASE_MATERIAL_MAP[rawStyle] ? rawStyle : bp.defaultMaterial;
      const x = Number(payload.x);
      const y = Number(payload.y);
      const z = Number(payload.z);
      const rotY = Number(payload.rotY || 0);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
      const footprintRadius = Math.hypot(bp.width, bp.depth) * 0.5;
      if (isInsidePathClearance(x, z, footprintRadius, 2.2)) {
        sendNotify(conn.ws, 'Path Obstructed', 'Cannot construct a base on or near a trail or main road.', 'warning', '#ef4444');
        return;
      }
      const cost = getBlueprintCost(bp, materialStyle, false);
      if (p.gold < cost) {
        sendNotify(conn.ws, 'Insufficient Gold', `${bp.name} costs $${cost.toLocaleString()}.`, 'warning', '#ef4444');
        return;
      }
      p.gold -= cost;
      p.xp += 120;
      const placed: PlacedPreBuiltBase = {
        id: uid('pbb'),
        blueprintId: bp.id,
        ownerId: p.id,
        ownerName: p.name,
        x,
        y,
        z,
        rotY,
        materialStyle,
        upgrades: [],
        placedAt: Date.now(),
        mode: 'adventure_mp',
        costPaid: cost,
      };
      if (!world.preBuiltBases) world.preBuiltBases = [];
      world.preBuiltBases.push(placed);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcast('prebuilt:placed', placed);
      sendNotify(conn.ws, 'Base Constructed!', `Built ${bp.name} (-$${cost.toLocaleString()}, +120 XP).`, 'discovery', '#d8a64f');
      return;
    }

    case 'prebuilt:upgrade': {
      const baseId = String(payload.baseId || '');
      const upgradeId = String(payload.upgradeId || '') as BaseUpgradeId;
      const base = (world.preBuiltBases ?? []).find((b) => b.id === baseId);
      if (!base) return;
      if (base.ownerId !== p.id) {
        sendNotify(conn.ws, 'Not Owner', 'Only the owner can upgrade this base.', 'warning', '#ef4444');
        return;
      }
      const upg = BASE_UPGRADE_MAP[upgradeId];
      if (!upg || base.upgrades.includes(upgradeId)) return;
      const cost = getUpgradeCost(upgradeId, false);
      if (p.gold < cost) {
        sendNotify(conn.ws, 'Insufficient Gold', `${upg.name} costs $${cost.toLocaleString()}.`, 'warning', '#ef4444');
        return;
      }
      p.gold -= cost;
      p.xp += 45;
      base.upgrades.push(upgradeId);
      markDirty();
      pushPlayerSync(conn.ws, p);
      broadcast('prebuilt:updated', base);
      sendNotify(conn.ws, 'Base Upgraded!', `Added ${upg.name} (-$${cost.toLocaleString()}).`, 'discovery', '#2ea89c');
      return;
    }

    case 'prebuilt:restyle': {
      const baseId = String(payload.baseId || '');
      const rawStyle = String(payload.materialStyle || '') as BaseMaterialStyleId;
      const base = (world.preBuiltBases ?? []).find((b) => b.id === baseId);
      if (!base || !BASE_MATERIAL_MAP[rawStyle]) return;
      if (base.ownerId !== p.id) {
        sendNotify(conn.ws, 'Not Owner', 'Only the owner can restyle this base.', 'warning', '#ef4444');
        return;
      }
      base.materialStyle = rawStyle;
      markDirty();
      broadcast('prebuilt:updated', base);
      sendNotify(conn.ws, 'Material Updated', `Restyled base to ${BASE_MATERIAL_MAP[rawStyle].name}.`, 'info', '#e6c37a');
      return;
    }
  }
}

/** Server simulation tick: day/night cycle, crop growth, animal care, teleport energy recharge, raid breaches, Storm Breaker expiry */
const TICK_MS = 1000;
setInterval(() => {
  const now = Date.now();
  // Full 24h cycle takes ~18 real minutes
  world.dayTime = (world.dayTime + 1 / 1080) % 1;

  // Recharge teleport energy slowly for online players
  for (const c of clients) {
    if (!c.playerId) continue;
    const p = world.players[c.playerId];
    if (p && p.teleportEnergy < 100) {
      p.teleportEnergy = Math.min(100, p.teleportEnergy + 0.6);
    }
  }

  // Advance farm crops
  let farmChanged = false;
  for (const plot of world.farmPlots) {
    if (!plot.cropId || plot.stage >= 4) continue;
    const crop = CROP_MAP[plot.cropId];
    if (!crop) continue;
    // Check nearby auto-sprinkler prop
    const hasSprinkler = world.props.some((pr) => {
      const pd = PROP_MAP[pr.typeId];
      return (pd?.id === 'prop_farming_03' || pd?.id === 'prop_farming_04') && Math.hypot(pr.x - plot.x, pr.z - plot.z) < 8;
    });
    if (hasSprinkler) plot.moisture = Math.min(100, plot.moisture + 6);
    else plot.moisture = Math.max(0, plot.moisture - 0.55);

    const moistureFactor = plot.moisture > crop.waterNeed * 0.5 ? 1.0 : 0.25;
    const fertilityFactor = 0.7 + (plot.fertility / 100) * 0.6 + (plot.fertilized ? 0.35 : 0);
    const ghFactor = plot.inGreenhouse ? 1.4 : 1.0;
    plot.progress = Math.min(1, plot.progress + (1 / crop.growthSeconds) * moistureFactor * fertilityFactor * ghFactor);
    const nextStage = plot.progress >= 1 ? 4 : plot.progress >= 0.66 ? 3 : plot.progress >= 0.33 ? 2 : 1;
    if (nextStage !== plot.stage) {
      plot.stage = nextStage;
      farmChanged = true;
      broadcast('farm:updated', plot);
    }
  }

  // Advance animals
  for (const a of world.animals) {
    const def = ANIMAL_MAP[a.speciesId];
    if (!def) continue;
    a.hunger = Math.max(0, a.hunger - 0.14);
    a.water = Math.max(0, a.water - 0.18);
    if (a.hunger > 20 && a.water > 20) {
      const bonus = a.shelterBonus ? 1.25 : 1.0;
      a.productReady = Math.min(1, a.productReady + (1 / def.productSeconds) * bonus);
    } else {
      a.health = Math.max(25, a.health - 0.2);
    }
  }

  // Advance active Storm Breaker breaches (5-6 min synchronized server state)
  if (world.activeRaids.length > 0) {
    const finished: number[] = [];
    for (let i = 0; i < world.activeRaids.length; i++) {
      const r = world.activeRaids[i];
      const elapsed = (now - r.startedAt) / 1000;
      r.breachProgress = Math.min(1, elapsed / r.breachDurationSec);
      const door = world.buildings.find((b) => b.baseId === r.baseId && b.breachStartedAt);
      if (door) door.breachProgress = r.breachProgress;

      if (r.breachProgress >= 1) {
        r.status = 'breached';
        r.doorStatus = 'breached';
        r.lossesSummary = 'Reinforced door breached!';
        if (door) {
          door.isOpen = true;
          door.locked = false;
          broadcast('building:updated', door);
        }
        finished.push(i);
        world.raidHistory.push(r);
        broadcastNotify('DOOR BREACHED!', `${r.attackerName} breached ${r.baseName}!`, 'raid', '#d94a38');
      }
    }
    for (let k = finished.length - 1; k >= 0; k--) {
      world.activeRaids.splice(finished[k], 1);
    }
    broadcast('raid:update', { activeRaids: world.activeRaids, raidHistory: world.raidHistory.slice(-40) });
    markDirty();
  }

  // Check Storm Breaker event expiry
  if (world.stormEvent.active && now >= world.stormEvent.endsAt) {
    world.stormEvent.active = false;
    broadcast('storm:update', world.stormEvent);
    broadcastNotify('Storm Breaker Event Ended', 'The travelling merchant has departed into the dunes.', 'storm', '#94a3b8');
    markDirty();
  }

  // Check boss respawns
  if (world.bosses) {
    let bossChanged = false;
    for (const b of world.bosses) {
      if (!b.alive && now >= b.respawnAt) {
        b.alive = true;
        b.hp = b.maxHp;
        b.phase = 1;
        bossChanged = true;
        broadcastNotify('GUARDIAN AWAKENED', `${b.name} has returned to ${b.title}!`, 'warning', '#d94a38');
      }
    }
    if (bossChanged) broadcastExpansion();
  }

  // Passive NPC worker economy, player businesses & dynamic market supply/demand tick (every 15s)
  if (Math.floor(now / 1000) % 15 === 0) {
    // Shift supply & demand market multipliers gently
    world.marketTrends ??= {};
    const cats = ['pottery', 'coin', 'statue', 'amulet', 'fossil', 'weapon', 'jewellery', 'relic'];
    for (const c of cats) {
      const cur = world.marketTrends[c] ?? 1;
      const delta = (Math.random() - 0.48) * 0.08;
      world.marketTrends[c] = Number(Math.max(0.75, Math.min(1.55, cur + delta)).toFixed(2));
    }

    const festivalMult = world.activeWorldEvent?.kind === 'festival' || world.activeCelebration ? 1.35 : 1.0;

    for (const p of Object.values(world.players)) {
      let earned = 0;
      if (p.ownedWorkers && p.ownedWorkers.length > 0) {
        for (const w of p.ownedWorkers) {
          const def = WORKER_ROLES.find((r) => r.role === w.role);
          if (def) earned += Math.round(def.goldPerMin * 0.25);
          if (w.role === 'farmer') {
            for (const plot of world.farmPlots) {
              if (plot.ownerId === p.id) plot.moisture = Math.min(100, plot.moisture + 18);
            }
          }
        }
      }
      if (p.businesses && p.businesses.length > 0) {
        for (const biz of p.businesses) {
          const bdef = BUSINESS_MAP[biz.kind];
          if (!bdef) continue;
          const museumBonus = biz.kind === 'museum' ? (p.museumItems?.length ?? 0) * 14 : 0;
          const gross = (bdef.baseIncomePerMin * (0.7 + biz.tier * 0.35) + biz.staffCount * 10 + museumBonus) * festivalMult;
          const net = Math.max(4, Math.round((gross - biz.staffCount * biz.wagePerStaff) * 0.25));
          biz.uncollectedGold = Math.min(25000, biz.uncollectedGold + net);
        }
      }
      if (earned > 0) {
        p.gold += earned;
      }
      if (earned > 0 || (p.businesses && p.businesses.length > 0)) {
        for (const c of clients) if (c.playerId === p.id) pushPlayerSync(c.ws, p);
      }
    }

    // Expire celebration if over
    if (world.activeCelebration && now >= world.activeCelebration.endsAt) {
      world.activeCelebration = null;
      broadcastExpansion();
    }
  }

  // Automatic soil refill/reset for dug holes (wind blows sand back in!)
  if (world.dugHoles && world.dugHoles.length > 0) {
    const expiredIds: string[] = [];
    for (let i = world.dugHoles.length - 1; i >= 0; i--) {
      const h = world.dugHoles[i];
      if (h.resetAt && now >= h.resetAt) {
        expiredIds.push(h.id);
        world.dugHoles.splice(i, 1);
      }
    }
    if (expiredIds.length > 0) {
      broadcast('world:hole_remove', { holeIds: expiredIds });
      markDirty();
    }
  }

  // Lightweight time sync broadcast
  broadcast('world:tick', { dayTime: world.dayTime, serverTime: now, weather: world.weather ?? 'clear' });
  if (farmChanged) markDirty();
}, TICK_MS);

// Periodic world persistence
setInterval(flushWorldSave, 6000);

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // Health & world stats API
  app.get('/api/world/stats', (_req, res) => {
    res.json({
      ...WORLD_STATS,
      onlinePlayers: getOnlineSnapshots().length,
      bases: world.bases.length,
      buildings: world.buildings.length,
      props: world.props.length,
      regions: REGIONS.map((r) => ({ id: r.id, name: r.name, areaKm2: r.areaKm2 })),
      stormEventActive: world.stormEvent.active,
      raidWindowOpen: isSundayRaidWindowOpen(),
      weather: world.weather ?? 'clear',
    });
  });

  // Automated Collision QA Endpoint (tests all 70 buildings, 200 props, doors, overlap, terrain & anti-stuck)
  app.get('/api/qa/collision', (_req, res) => {
    res.json(runCollisionQA());
  });

  // Active Public Multiplayer Expeditions API
  app.get('/api/expeditions', (_req, res) => {
    res.json(getPublicExpeditions());
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 256 * 1024 });

  wss.on('connection', (ws) => {
    const conn: ClientConn = { ws, playerId: null };
    clients.add(conn);

    ws.on('message', (data) => {
      try {
        const parsed = JSON.parse(String(data));
        handleAction(conn, parsed);
      } catch (err) {
        console.error('[WS] Message parse error:', err);
      }
    });

    ws.on('close', () => {
      if (conn.playerId) {
        const room = findPlayerRoom(conn.playerId);
        if (room) {
          const m = room.members.find((x) => x.playerId === conn.playerId);
          if (m) m.online = false;
          migrateHostIfNeeded(room);
          broadcastRoom(room, 'expedition:state', room);
          if (room.members.every((x) => !x.online)) {
            setTimeout(() => {
              const cur = expeditionRooms.get(room.code);
              if (cur && cur.members.every((x) => !x.online)) {
                expeditionRooms.delete(room.code);
                broadcast('expedition:public_list', getPublicExpeditions());
              }
            }, 5 * 60 * 1000);
          }
        }
      }
      clients.delete(conn);
      broadcast('players:update', getOnlineSnapshots());
    });
  });

  const publicAudioDir = path.resolve(process.cwd(), 'public', 'audio');
  const distDir = path.resolve(process.cwd(), 'dist');
  const distAudioDir = path.join(distDir, 'audio');
  const audioDir = fs.existsSync(distAudioDir) ? distAudioDir : publicAudioDir;
  if (fs.existsSync(audioDir)) {
    app.use('/audio', express.static(audioDir, { maxAge: '7d', immutable: false }));
  }
  const hasDistBuild = fs.existsSync(path.join(distDir, 'index.html'));
  const forceDev = process.env.VITE_FORCE_DEV === '1';
  if (hasDistBuild && !forceDev) {
    app.use('/assets', express.static(path.join(distDir, 'assets'), { maxAge: '1d', immutable: true }));
    app.use(express.static(distDir, { maxAge: '5m' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Desert Archaeologist] Server running on http://localhost:${PORT}`);
  });
}

startServer();
