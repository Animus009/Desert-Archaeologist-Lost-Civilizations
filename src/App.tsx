import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Play, Save, Settings, Users, Volume2, VolumeX } from 'lucide-react';
import { ArtifactInspector } from './components/ArtifactInspector';
import { ExpansionPanels } from './components/ExpansionPanels';
import { GamePanels, type ActiveModalType } from './components/GamePanels';
import { HudCustomizeModal } from './components/HudCustomizeModal';
import { HudOverlay } from './components/HudOverlay';
import {
  ArchaeologyJournalModal,
  MultiplayerLobbyModal,
  SaveManagerModal,
} from './components/MainMenuAndSaves';
import { MobileControls } from './components/MobileControls';
import { ShopModal } from './components/ShopModal';
import { CamelStableModal, WaterCollectionModal } from './components/WaterAndStableModals';
import { MonumentModal } from './components/MonumentModal';
import {
  loadMonumentProgress,
  saveMonumentProgress,
  type MonumentDef,
  type MonumentProgressState,
} from './shared/monuments';
import { WorldMapModal } from './components/WorldMapModal';
import {
  getCamelMaxCapacityKg,
  getCamelUsedWeightKg,
  loadOasisStableState,
  saveOasisStableState,
  STABLE_CAMEL_MAP,
  WATER_CONTAINER_MAP,
  type OasisStableSaveData,
  type WaterCollectionPointDef,
  type WaterContainerTypeId,
} from './shared/oasisAndStable';
import { desertAudio } from './game/audio';
import {
  getLatestSave,
  loadGameFromSlot,
  loadHudConfig,
  recordRecentPlayer,
  saveGameToSlot,
  saveHudConfig,
} from './game/saveManager';
import {
  DEFAULT_CAMERA_SETTINGS,
  WorldEngine,
  type CameraSettings,
  type GraphicsQuality,
  type HudTelemetry,
} from './game/WorldEngine';
import { detectDeviceCapabilities } from './game/deviceDetection';
import {
  loadControlPreferences,
  saveControlPreferences,
  type ControlPreferences,
} from './shared/keyBindings';
import { TOOLS } from './shared/catalog';
import {
  BASE_MATERIAL_MAP,
  BASE_UPGRADE_MAP,
  getBlueprintCost,
  getUpgradeCost,
  PREBUILT_BLUEPRINT_MAP,
  type BaseMaterialStyleId,
  type BaseUpgradeId,
  type PlacedPreBuiltBase,
} from './shared/baseBlueprints';
import type { DiscoverableNpcDef } from './shared/expansionData';
import type { BuriedTreasureNode, DugHoleState, ShopId } from './shared/treasureLoot';
import type {
  ExpeditionRoomSnapshot,
  GameMode,
  HudConfig,
  NotificationHistoryEntry,
  PublicExpeditionSummary,
} from './shared/hudAndSaveTypes';
import type {
  ArtifactItem,
  ExpansionSnapshot,
  FarmPlot,
  NotificationMsg,
  OwnedAnimal,
  PlacedBuilding,
  PlacedProp,
  PlayerBase,
  PlayerProfile,
  RaidRecord,
  RemotePlayerSnapshot,
  StormBreakerEventState,
  SundayRaidSchedule,
  TradeOffer,
  WorldSyncSnapshot,
} from './shared/types';

const DEFAULT_STORM: StormBreakerEventState = {
  active: false,
  eventId: '',
  merchantX: 0,
  merchantY: 0,
  merchantZ: 0,
  merchantRegion: '',
  priceGold: 2000,
  priceIngots: 1,
  soldOut: false,
  buyerName: null,
  startedAt: 0,
  endsAt: 0,
};

const DEFAULT_SCHEDULE: SundayRaidSchedule = {
  enabled: true,
  dayOfWeek: 0,
  startHourUtc: 14,
  endHourUtc: 22,
  forceActive: false,
  breachDurationSec: 330,
  offlineProtection: true,
};

function getPersistentPlayerId(): string {
  const key = 'da_player_id_v1';
  let id = localStorage.getItem(key);
  if (!id) {
    id = `exp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WorldEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [started, setStarted] = useState(false);
  const [showAdventureChoice, setShowAdventureChoice] = useState(false);
  const [invOpenTab, setInvOpenTab] = useState<'pack' | 'vault' | 'trade'>('pack');
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('da_player_name') || 'Explorer');
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => {
    try {
      const saved = localStorage.getItem('da_graphics_quality');
      if (saved === 'low' || saved === 'medium' || saved === 'high' || saved === 'ultra' || saved === 'cinematic') {
        return saved;
      }
    } catch {
      // Ignore storage error
    }
    return detectDeviceCapabilities().recommendedQuality;
  });
  const [cameraSettings, setCameraSettings] = useState<CameraSettings>(() => {
    try {
      const raw = localStorage.getItem('da_camera_v1');
      if (raw) {
        return { ...DEFAULT_CAMERA_SETTINGS, ...(JSON.parse(raw) as Partial<CameraSettings>) };
      }
    } catch {
      // Ignore corrupt camera preferences
    }
    return { ...DEFAULT_CAMERA_SETTINGS };
  });
  const [controlPrefs, setControlPrefs] = useState<ControlPreferences>(() => loadControlPreferences());
  const [muted, setMuted] = useState(false);
  const [mobileControls, setMobileControls] = useState(() => ({
    enabled: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    opacity: 0.85,
    scale: 1,
  }));

  // Authoritative world state
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [players, setPlayers] = useState<RemotePlayerSnapshot[]>([]);
  const [bases, setBases] = useState<PlayerBase[]>([]);
  const [buildings, setBuildings] = useState<PlacedBuilding[]>([]);
  const [propsList, setPropsList] = useState<PlacedProp[]>([]);
  const [farmPlots, setFarmPlots] = useState<FarmPlot[]>([]);
  const [animals, setAnimals] = useState<OwnedAnimal[]>([]);
  const [excavatedIds, setExcavatedIds] = useState<string[]>([]);
  const [raidSchedule, setRaidSchedule] = useState<SundayRaidSchedule>(DEFAULT_SCHEDULE);
  const [activeRaids, setActiveRaids] = useState<RaidRecord[]>([]);
  const [raidHistory, setRaidHistory] = useState<RaidRecord[]>([]);
  const [stormEvent, setStormEvent] = useState<StormBreakerEventState>(DEFAULT_STORM);
  const [tradeOffers, setTradeOffers] = useState<TradeOffer[]>([]);
  const [expansion, setExpansion] = useState<ExpansionSnapshot>({
    weather: 'clear',
    towns: [],
    auctionListings: [],
    bosses: [],
    activeWorldEvent: null,
    leaderboards: [],
    publicMuseums: [],
  });
  const [showExpansion, setShowExpansion] = useState(false);
  const [activeDialogue, setActiveDialogue] = useState<{
    npc: DiscoverableNpcDef;
    returning: boolean;
    interactions: number;
    reputation: number;
    weather: string;
  } | null>(null);
  const [connected, setConnected] = useState(false);

  // UI overlays
  const [modal, setModal] = useState<ActiveModalType>(null);
  const [showWorldMap, setShowWorldMap] = useState(false);
  const [inspectArtifact, setInspectArtifact] = useState<ArtifactItem | null>(null);
  const [activeShopId, setActiveShopId] = useState<ShopId | null>(null);
  const [activeWaterStation, setActiveWaterStation] = useState<WaterCollectionPointDef | null>(null);
  const [activeStableOpen, setActiveStableOpen] = useState(false);
  const [activeStableCamelId, setActiveStableCamelId] = useState<string | null>(null);
  const [oasisState, setOasisState] = useState<OasisStableSaveData>(() =>
    loadOasisStableState(getPersistentPlayerId(), 1),
  );
  const [activeMonument, setActiveMonument] = useState<MonumentDef | null>(null);
  const [monumentProgress, setMonumentProgress] = useState<MonumentProgressState>(() =>
    loadMonumentProgress(),
  );
  const [inspectedTreasure, setInspectedTreasure] = useState<BuriedTreasureNode | null>(null);
  const [activeTool, setActiveTool] = useState('shovel');
  const [placingLabel, setPlacingLabel] = useState<string | null>(null);
  const [notes, setNotes] = useState<NotificationHistoryEntry[]>([]);
  const [notifHistory, setNotifHistory] = useState<NotificationHistoryEntry[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Master HUD, Save Slots, Modes & Multiplayer Expedition Lobby state
  const [gameMode, setGameMode] = useState<GameMode>('adventure');
  const [isMultiplayerSession, setIsMultiplayerSession] = useState(false);
  const [placedPreBuiltBases, setPlacedPreBuiltBases] = useState<PlacedPreBuiltBase[]>(() => {
    try {
      const raw = localStorage.getItem('da_prebuilt_bases_v1_adv_sp');
      return raw ? (JSON.parse(raw) as PlacedPreBuiltBase[]) : [];
    } catch {
      return [];
    }
  });
  const [activeSlot, setActiveSlot] = useState<1 | 2 | 3>(1);
  const [hudConfig, setHudConfig] = useState<HudConfig>(() => loadHudConfig());
  const [showHudCustomize, setShowHudCustomize] = useState(false);
  const [showSaves, setShowSaves] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [showLobby, setShowLobby] = useState(false);
  const [expeditionRoom, setExpeditionRoom] = useState<ExpeditionRoomSnapshot | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicExpeditionSummary[]>([]);
  const [lastSavedText, setLastSavedText] = useState('Ready');
  const sessionStartRef = useRef<number>(Date.now());
  const gameModeRef = useRef<GameMode>('adventure');
  const isMpRef = useRef<boolean>(false);
  const profileRef = useRef<PlayerProfile | null>(null);
  const pushNoteRef = useRef<((note: NotificationMsg) => void) | null>(null);
  const lastWheelSwitchRef = useRef<number>(0);
  const [hud, setHud] = useState<HudTelemetry>({
    x: 0,
    y: 0,
    z: 8,
    yaw: 0,
    pitch: 0,
    regionName: 'Great Oasis',
    regionDanger: 0,
    speed: 0,
    isNight: false,
    sandstormIntensity: 0,
    weather: 'clear',
    mounted: false,
    crouching: false,
    nearestDigDist: null,
    digProgress: 0,
    scannerText: '',
    prompt: null,
    pointerLocked: false,
    placementValid: true,
    placementReason: '',
    pirateAlert: null,
    bossAlert: null,
    nearbyDigSpots: [],
    nearbyPirates: [],
    nearbyNpcs: [],
    nearbyPortals: [],
    nearbyBosses: [],
  });

  const pushNote = useCallback((note: NotificationMsg) => {
    const entry: NotificationHistoryEntry = { ...note, read: false };
    setNotifHistory((prev) => [entry, ...prev].slice(0, 40));
    setUnreadCount((c) => c + 1);
    if (hudConfig.notifyCategories[note.kind] === false) return;
    setNotes((prev) => [entry, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
    }, 5200);
  }, [hudConfig.notifyCategories]);

  useEffect(() => {
    saveHudConfig(hudConfig);
  }, [hudConfig]);

  useEffect(() => {
    gameModeRef.current = gameMode;
    isMpRef.current = isMultiplayerSession;
    profileRef.current = profile;
    pushNoteRef.current = pushNote;
  }, [gameMode, isMultiplayerSession, profile, pushNote]);

  const getPreBuiltStorageKey = (mode: GameMode, mp: boolean) =>
    `da_prebuilt_bases_v1_${mode === 'free_roam' ? 'free_roam' : mp ? 'adv_mp' : 'adv_sp'}`;

  useEffect(() => {
    if (isMultiplayerSession && gameMode === 'adventure') return;
    try {
      const raw = localStorage.getItem(getPreBuiltStorageKey(gameMode, isMultiplayerSession));
      setPlacedPreBuiltBases(raw ? (JSON.parse(raw) as PlacedPreBuiltBase[]) : []);
    } catch {
      setPlacedPreBuiltBases([]);
    }
  }, [gameMode, isMultiplayerSession]);

  useEffect(() => {
    if (isMultiplayerSession && gameMode === 'adventure') return;
    try {
      localStorage.setItem(
        getPreBuiltStorageKey(gameMode, isMultiplayerSession),
        JSON.stringify(placedPreBuiltBases),
      );
    } catch {
      // Ignore quota errors
    }
  }, [placedPreBuiltBases, gameMode, isMultiplayerSession]);

  const sendWs = useCallback((type: string, payload: Record<string, unknown> = {}) => {
    // Strictly block all multiplayer/social/online expedition traffic in Free Roam
    if (
      gameModeRef.current === 'free_roam' &&
      (type.startsWith('expedition:') ||
        type.startsWith('trade:') ||
        type.startsWith('raid:') ||
        type.startsWith('prebuilt:') ||
        type === 'player:move')
    ) {
      return;
    }
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, payload }));
    }
  }, []);

  // Initialize isolated 3D World Engine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new WorldEngine(mountRef.current, graphicsQuality, {
      onHudUpdate: (t) => setHud(t),
      onMoveSync: (x, y, z, yaw, pitch, heldTool) => sendWs('player:move', { x, y, z, yaw, pitch, heldTool }),
      onSurvivalSync: (health, hunger, thirst, stamina, inCombat) => sendWs('player:survival', { health, hunger, thirst, stamina, inCombat }),
      onDigGround: (x, z, usingBrush) => sendWs('treasure:dig', { x, z, usingBrush }),
      onPickupTreasure: (holeId) => sendWs('treasure:pickup', { holeId }),
      onInspectTreasure: (treasure) => {
        setInspectedTreasure(treasure);
        if (treasure) engine.exitPointerLock();
      },
      onOpenShop: (shopId) => {
        setActiveShopId(shopId);
        engine.exitPointerLock();
      },
      onToggleDoor: (buildingId) => sendWs('build:toggle_door', { buildingId }),
      onStartBreach: (buildingId) => sendWs('raid:start_breach', { buildingId }),
      onPlaceBuilding: (typeId, x, y, z, rotY, extra) =>
        sendWs('build:place', { typeId, x, y, z, rotY, ...(extra || {}) }),
      onPlaceProp: (typeId, x, y, z, rotY) => sendWs('prop:place', { typeId, x, y, z, rotY }),
      onPlaceBlueprint: (blueprintId, x, y, z, rotY, materialStyle) => {
        const bp = PREBUILT_BLUEPRINT_MAP[blueprintId];
        if (!bp) return;
        const isFreeRoam = gameModeRef.current === 'free_roam';
        const isMp = isMpRef.current && !isFreeRoam;
        if (isMp) {
          sendWs('prebuilt:place', { blueprintId, x, y, z, rotY, materialStyle, mode: 'adventure' });
          setPlacingLabel(null);
          return;
        }
        const cost = getBlueprintCost(bp, materialStyle, isFreeRoam);
        const curProfile = profileRef.current;
        if (!isFreeRoam) {
          if (!curProfile || curProfile.gold < cost) {
            pushNoteRef.current?.({
              id: `bp_err_${Date.now()}`,
              title: 'Insufficient Gold',
              body: `${bp.name} costs $${cost.toLocaleString()}.`,
              kind: 'warning',
              color: '#ef4444',
              timestamp: Date.now(),
            });
            return;
          }
          setProfile((prev) => (prev ? { ...prev, gold: prev.gold - cost, xp: prev.xp + 120 } : prev));
        }
        const placed: PlacedPreBuiltBase = {
          id: `pbb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          blueprintId: bp.id,
          ownerId: curProfile?.id || getPersistentPlayerId(),
          ownerName: curProfile?.name || 'Explorer',
          x,
          y,
          z,
          rotY,
          materialStyle,
          upgrades: [],
          placedAt: Date.now(),
          mode: isFreeRoam ? 'free_roam' : 'adventure_sp',
          costPaid: cost,
        };
        setPlacedPreBuiltBases((prev) => [...prev, placed]);
        setPlacingLabel(null);
        pushNoteRef.current?.({
          id: `bp_ok_${Date.now()}`,
          title: 'Base Constructed!',
          body: isFreeRoam
            ? `Built ${bp.name} (FREE in Free Roam).`
            : `Built ${bp.name} (-$${cost.toLocaleString()}, +120 XP).`,
          kind: 'discovery',
          color: '#d8a64f',
          timestamp: Date.now(),
        });
      },
      onInteractProp: (propId) => sendWs('prop:toggle', { propId }),
      onOpenPanel: (panel) => {
        setModal(panel);
        engine.exitPointerLock();
      },
      onFarmAction: (action, plotId) => sendWs(action === 'water' ? 'farm:water' : 'farm:harvest', { plotId }),
      onAnimalAction: (action, animalId) => sendWs(action === 'feed' ? 'animal:feed' : 'animal:collect', { animalId }),
      onPirateOutcome: (won) => sendWs('pirate:outcome', { won }),
      onTeleportPad: () => {
        setModal('base');
        engine.exitPointerLock();
      },
      onInteractNpc: (npcId) => {
        sendWs('npc:interact', { npcId });
        engine.exitPointerLock();
      },
      onEnterUnderground: (siteId) => sendWs('underground:enter', { siteId }),
      onAttackBoss: (bossId, damage) => sendWs('boss:attack', { bossId, damage }),
      onUnstuck: () => sendWs('player:unstuck'),
      onDiscoverLandmark: (landmarkId) => sendWs('landmark:discover', { landmarkId }),
      onTakePhoto: (subject, kind) => sendWs('photo:take', { subject, kind }),
      onPlacementCancel: () => setPlacingLabel(null),
      onOpenWaterStation: (station) => {
        setActiveWaterStation(station);
        engine.exitPointerLock();
      },
      onOpenCamelStable: (camelId) => {
        setActiveStableCamelId(camelId ?? null);
        setActiveStableOpen(true);
        engine.exitPointerLock();
      },
      onMoveFurniture: (item) => sendWs('furniture:move', item),
      onOpenMonument: (monument) => {
        setActiveMonument(monument);
        setMonumentProgress((prev) => {
          if (prev.discoveredIds.includes(monument.id)) return prev;
          const next = { ...prev, discoveredIds: [...prev.discoveredIds, monument.id] };
          saveMonumentProgress(next);
          return next;
        });
        sendWs('landmark:discover', { landmarkId: monument.id });
        engine.exitPointerLock();
      },
    });
    engineRef.current = engine;
    // Apply persisted monument restorations visibly on startup
    const savedMon = loadMonumentProgress();
    for (const [monId, stages] of Object.entries(savedMon.restoredStages)) {
      engine.setMonumentRestoredStages(monId, stages);
    }
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Persist and push quality changes to engine
  useEffect(() => {
    try {
      localStorage.setItem('da_graphics_quality', graphicsQuality);
    } catch {
      // Ignore storage quota errors
    }
    engineRef.current?.setQuality(graphicsQuality);
  }, [graphicsQuality]);

  // Persist and push camera settings to engine
  useEffect(() => {
    try {
      localStorage.setItem('da_camera_v1', JSON.stringify(cameraSettings));
    } catch {
      // Ignore storage quota errors
    }
    engineRef.current?.setCameraSettings(cameraSettings);
  }, [cameraSettings]);

  // Persist and push custom control preferences / key bindings to engine
  useEffect(() => {
    saveControlPreferences(controlPrefs);
    engineRef.current?.setControlPreferences(controlPrefs);
  }, [controlPrefs]);

  // Persist Oasis Water & Camel Stable state whenever it changes and sync live 3D camel gear
  useEffect(() => {
    saveOasisStableState(getPersistentPlayerId(), activeSlot, oasisState);
    engineRef.current?.syncCamelStates(oasisState.camels);
  }, [oasisState, activeSlot]);

  // Reload Oasis/Stable state when switching save slots
  useEffect(() => {
    setOasisState(loadOasisStableState(getPersistentPlayerId(), activeSlot));
  }, [activeSlot]);

  // Keep engine synced with modal pause state
  useEffect(() => {
    const anyModal = Boolean(
      modal || activeShopId || activeWaterStation || activeStableOpen || inspectedTreasure || showWorldMap || inspectArtifact || showExpansion || activeDialogue || showHudCustomize || showSaves || showJournal || showLobby,
    );
    engineRef.current?.setPlaying(started, anyModal);
  }, [started, modal, activeShopId, activeWaterStation, activeStableOpen, inspectedTreasure, showWorldMap, inspectArtifact, showExpansion, activeDialogue, showHudCustomize, showSaves, showJournal, showLobby]);

  // Automatic save every 60 seconds during active play
  const performSave = useCallback((slotOverride?: 1 | 2 | 3, quiet = false) => {
    if (!profile) return;
    const slot = slotOverride ?? activeSlot;
    const playSec = Math.round((Date.now() - sessionStartRef.current) / 1000);
    saveGameToSlot(gameMode, slot, profile, excavatedIds, hud.regionName, playSec, { graphicsQuality, muted });
    setLastSavedText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    if (!quiet) {
      pushNote({
        id: `sav_${Date.now()}`,
        title: `Saved (${gameMode === 'free_roam' ? 'Free Roam' : 'Adventure'} #${slot})`,
        body: 'Progress safely backed up with integrity checksum.',
        kind: 'info',
        color: '#6dbf73',
        timestamp: Date.now(),
      });
    }
  }, [profile, activeSlot, gameMode, excavatedIds, hud.regionName, graphicsQuality, muted, pushNote]);

  useEffect(() => {
    if (!started || !profile) return;
    const id = window.setInterval(() => performSave(undefined, true), 60000);
    return () => window.clearInterval(id);
  }, [started, profile, performSave]);

  // Push replicated state into engine
  useEffect(() => {
    engineRef.current?.syncWorldState({
      profile: profile ?? undefined,
      players: gameMode === 'free_roam' ? [] : players,
      bases,
      buildings,
      props: propsList,
      farmPlots,
      animals,
      excavatedIds,
      stormEvent,
      weather: expansion.weather,
      bosses: expansion.bosses,
    });
  }, [profile, players, bases, buildings, propsList, farmPlots, animals, excavatedIds, stormEvent, expansion.weather, expansion.bosses, gameMode]);

  // Keep engine Free Roam flag & Pre-Built Bases strictly synced (NO flight / NO noclip)
  useEffect(() => {
    engineRef.current?.setFreeRoam(gameMode === 'free_roam');
  }, [gameMode]);

  useEffect(() => {
    engineRef.current?.syncPreBuiltBases(placedPreBuiltBases);
  }, [placedPreBuiltBases]);

  // Real WebSocket multiplayer connection with auto-reconnect
  useEffect(() => {
    let closed = false;
    let reconnectTimer = 0;
    let reconnectAttempt = 0;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttempt = 0;
        setConnected(true);
        ws.send(
          JSON.stringify({
            type: 'player:join',
            payload: {
              playerId: getPersistentPlayerId(),
              name: localStorage.getItem('da_player_name') || 'Explorer',
            },
          }),
        );
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as { type: string; payload: any };
          switch (msg.type) {
            case 'world:init': {
              const s = msg.payload as WorldSyncSnapshot;
              setProfile(s.player);
              setPlayers(s.players);
              setBases(s.bases);
              setBuildings(s.buildings);
              setPropsList(s.props);
              setFarmPlots(s.farmPlots);
              setAnimals(s.animals);
              setExcavatedIds(s.excavatedSiteIds);
              setRaidSchedule(s.raidSchedule);
              setActiveRaids(s.activeRaids);
              setRaidHistory(s.raidHistory);
              setStormEvent(s.stormEvent);
              setTradeOffers(s.tradeOffers);
              if (s.expansion) setExpansion(s.expansion);
              engineRef.current?.syncWorldState({
                dayTime: s.dayTime,
                weather: s.expansion?.weather,
                bosses: s.expansion?.bosses,
              });
              if (s.dugHoles) {
                engineRef.current?.syncDugHoles(s.dugHoles as DugHoleState[], s.collectedTreasureIds);
              }
              break;
            }
            case 'world:tick':
              engineRef.current?.syncWorldState({ dayTime: msg.payload.dayTime, weather: msg.payload.weather });
              break;
            case 'expansion:update':
              setExpansion(msg.payload as ExpansionSnapshot);
              break;
            case 'npc:dialogue':
              setActiveDialogue(msg.payload);
              break;
            case 'player:update':
              setProfile(msg.payload as PlayerProfile);
              break;
            case 'player:correct':
              engineRef.current?.setPlayerPosition(msg.payload.x, msg.payload.y, msg.payload.z);
              break;
            case 'players:update':
              setPlayers(msg.payload as RemotePlayerSnapshot[]);
              break;
            case 'players:delta': {
              const d = msg.payload as Partial<RemotePlayerSnapshot> & { id: string; x: number; y: number; z: number; yaw: number; heldTool: string };
              setPlayers((prev) => {
                const idx = prev.findIndex((p) => p.id === d.id);
                if (idx === -1) {
                  return [...prev, {
                    id: d.id,
                    name: d.name ?? 'Explorer',
                    x: d.x,
                    y: d.y,
                    z: d.z,
                    yaw: d.yaw,
                    heldTool: d.heldTool,
                    color: d.color ?? '#d9a441',
                    teamName: d.teamName ?? 'Oasis Guild',
                    hasStormBreaker: Boolean(d.hasStormBreaker),
                  }];
                }
                const next = prev.slice();
                next[idx] = { ...prev[idx], ...d };
                return next;
              });
              break;
            }
            case 'bases:update':
              setBases(msg.payload as PlayerBase[]);
              break;
            case 'building:created':
              setBuildings((prev) => (prev.some((b) => b.id === msg.payload.id) ? prev : [...prev, msg.payload]));
              break;
            case 'building:updated':
              setBuildings((prev) => prev.map((b) => (b.id === msg.payload.id ? msg.payload : b)));
              break;
            case 'building:removed':
              setBuildings((prev) => prev.filter((b) => b.id !== msg.payload.id));
              break;
            case 'prop:created':
              setPropsList((prev) => (prev.some((p) => p.id === msg.payload.id) ? prev : [...prev, msg.payload]));
              break;
            case 'prop:updated':
              setPropsList((prev) => prev.map((p) => (p.id === msg.payload.id ? msg.payload : p)));
              break;
            case 'furniture:moved':
              engineRef.current?.applyRemoteFurnitureMove(
                String(msg.payload.id),
                Number(msg.payload.x),
                Number(msg.payload.y),
                Number(msg.payload.z),
                Number(msg.payload.rotY || 0),
              );
              break;
            case 'monument:restored': {
              const monId = String(msg.payload.monumentId || '');
              const stageId = String(msg.payload.stageId || '');
              if (monId && stageId) {
                setMonumentProgress((prev) => {
                  const cur = prev.restoredStages[monId] || [];
                  if (cur.includes(stageId)) return prev;
                  const nextStages = [...cur, stageId];
                  const next = { ...prev, restoredStages: { ...prev.restoredStages, [monId]: nextStages } };
                  saveMonumentProgress(next);
                  engineRef.current?.setMonumentRestoredStages(monId, nextStages);
                  return next;
                });
              }
              break;
            }
            case 'farm:updated': {
              const fp = msg.payload as FarmPlot;
              setFarmPlots((prev) => (prev.some((x) => x.id === fp.id) ? prev.map((x) => (x.id === fp.id ? fp : x)) : [...prev, fp]));
              break;
            }
            case 'animal:updated': {
              const an = msg.payload as OwnedAnimal;
              setAnimals((prev) => (prev.some((x) => x.id === an.id) ? prev.map((x) => (x.id === an.id ? an : x)) : [...prev, an]));
              break;
            }
            case 'world:dug_holes':
              engineRef.current?.syncDugHoles(
                (msg.payload.dugHoles ?? []) as DugHoleState[],
                msg.payload.collectedTreasureIds,
              );
              break;
            case 'world:hole_upsert':
              if (msg.payload.hole) {
                engineRef.current?.upsertDugHole(
                  msg.payload.hole as DugHoleState,
                  msg.payload.collectedTreasureId,
                );
              }
              break;
            case 'world:hole_remove':
              if (Array.isArray(msg.payload.holeIds)) {
                engineRef.current?.removeDugHoles(msg.payload.holeIds as string[]);
              }
              break;
            case 'world:site_excavated':
              setExcavatedIds((prev) => (prev.includes(msg.payload.siteId) ? prev : [...prev, msg.payload.siteId]));
              engineRef.current?.markSiteExcavated(msg.payload.siteId);
              break;
            case 'dig:reward': {
              const art = msg.payload.artifact as ArtifactItem;
              desertAudio.playDiscovery(art.rarity === 'divine' ? 10 : art.rarity === 'ancient' ? 9 : art.rarity === 'mythical' ? 8 : art.rarity === 'legendary' ? 7 : 4);
              setInspectArtifact(art);
              engineRef.current?.exitPointerLock();
              break;
            }
            case 'teleport:done':
              desertAudio.playTeleport();
              engineRef.current?.setPlayerPosition(msg.payload.x, msg.payload.y, msg.payload.z);
              break;
            case 'raid:schedule':
              setRaidSchedule(msg.payload as SundayRaidSchedule);
              break;
            case 'raid:update':
              setActiveRaids(msg.payload.activeRaids);
              setRaidHistory(msg.payload.raidHistory);
              break;
            case 'storm:update':
              setStormEvent(msg.payload as StormBreakerEventState);
              break;
            case 'trade:update':
              setTradeOffers(msg.payload as TradeOffer[]);
              break;
            case 'notify':
              pushNote(msg.payload as NotificationMsg);
              if (msg.payload.kind === 'economy') desertAudio.playCoin();
              break;
            case 'expedition:state': {
              const r = msg.payload as ExpeditionRoomSnapshot | null;
              setExpeditionRoom(r);
              if (r) {
                r.members.forEach((m) => {
                  if (m.playerId !== getPersistentPlayerId()) recordRecentPlayer(m.name);
                });
              }
              break;
            }
            case 'expedition:public_list':
              setPublicRooms(msg.payload as PublicExpeditionSummary[]);
              break;
            case 'expedition:started': {
              setGameMode('adventure');
              setIsMultiplayerSession(true);
              setShowLobby(false);
              setStarted(true);
              engineRef.current?.setFreeRoam(false);
              engineRef.current?.setPlaying(true, false);
              break;
            }
            case 'prebuilt:sync': {
              if (gameModeRef.current !== 'free_roam' && isMpRef.current && Array.isArray(msg.payload)) {
                setPlacedPreBuiltBases(msg.payload as PlacedPreBuiltBase[]);
              }
              break;
            }
            case 'prebuilt:placed': {
              if (gameModeRef.current !== 'free_roam' && isMpRef.current && msg.payload) {
                const placed = msg.payload as PlacedPreBuiltBase;
                setPlacedPreBuiltBases((prev) => (prev.some((b) => b.id === placed.id) ? prev : [...prev, placed]));
              }
              break;
            }
            case 'prebuilt:updated': {
              if (gameModeRef.current !== 'free_roam' && isMpRef.current && msg.payload) {
                const updated = msg.payload as PlacedPreBuiltBase;
                setPlacedPreBuiltBases((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
              }
              break;
            }
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!closed) {
          const delay = Math.min(30000, 2000 * Math.pow(2, reconnectAttempt));
          reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
          reconnectTimer = window.setTimeout(connect, delay);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [pushNote]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!started) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleEnterWorld();
        }
        return;
      }
      const b = controlPrefs.bindings;
      const isPlacing = Boolean(placingLabel);
      if (e.code === 'Escape') {
        if (activeDialogue) setActiveDialogue(null);
        else if (inspectedTreasure) setInspectedTreasure(null);
        else if (activeWaterStation) setActiveWaterStation(null);
        else if (activeStableOpen) setActiveStableOpen(false);
        else if (activeShopId) setActiveShopId(null);
        else if (inspectArtifact) setInspectArtifact(null);
        else if (showHudCustomize) setShowHudCustomize(false);
        else if (showSaves) setShowSaves(false);
        else if (showJournal) setShowJournal(false);
        else if (showLobby) setShowLobby(false);
        else if (showExpansion) setShowExpansion(false);
        else if (showWorldMap) setShowWorldMap(false);
        else if (isPlacing) {
          engineRef.current?.setPlacementMode(null);
          setPlacingLabel(null);
        } else if (modal) {
          setModal(null);
          engineRef.current?.requestPointerLock();
        } else {
          setModal('settings');
        }
      } else if (e.code === 'F10') {
        e.preventDefault();
        setHudConfig((c) => ({ ...c, cinematicMode: !c.cinematicMode }));
      } else if (e.code === b.backpack || e.code === 'Tab') {
        e.preventDefault();
        setModal((m) => (m === 'inventory' ? null : 'inventory'));
      } else if (e.code === 'KeyI') setModal((m) => (m === 'inventory' ? null : 'inventory'));
      else if (e.code === b.buildMenu) setModal((m) => (m === 'build' ? null : 'build'));
      else if (e.code === 'KeyF' && !isPlacing) setModal((m) => (m === 'farm' ? null : 'farm'));
      else if (e.code === 'KeyG' && !isPlacing) setModal((m) => (m === 'base' ? null : 'base'));
      else if (e.code === 'KeyT' && !isPlacing) setModal((m) => (m === 'market' ? null : 'market'));
      else if (e.code === 'KeyH' && !isPlacing) setShowExpansion((v) => !v);
      else if (e.code === b.journal && !isPlacing) setShowJournal((v) => !v);
      else if (e.code === b.worldMap && !isPlacing) setShowWorldMap((v) => !v);
      else if (!isPlacing) {
        if (e.code === b.tool1) selectTool(TOOLS[0].id);
        else if (e.code === b.tool2) selectTool(TOOLS[1].id);
        else if (e.code === b.tool3) selectTool(TOOLS[2].id);
        else if (e.code === b.tool4) selectTool(TOOLS[3].id);
        else if (e.code === b.tool5) selectTool(TOOLS[4].id);
        else if (e.code.startsWith('Digit')) {
          const idx = Number(e.code.replace('Digit', '')) - 1;
          const tool = TOOLS[idx];
          if (tool) selectTool(tool.id);
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (
        e.defaultPrevented ||
        !started ||
        placingLabel ||
        modal ||
        activeShopId ||
        activeWaterStation ||
        activeStableOpen ||
        inspectedTreasure ||
        activeDialogue ||
        activeMonument ||
        inspectArtifact ||
        showWorldMap ||
        showExpansion ||
        showHudCustomize ||
        showSaves ||
        showJournal ||
        showLobby
      ) {
        return;
      }
      if (Math.abs(e.deltaY) < 4) return;
      const now = performance.now();
      if (now - lastWheelSwitchRef.current < 45) {
        e.preventDefault();
        return;
      }
      const unlockedTools = TOOLS.filter(
        (t) => t.id !== 'storm_breaker' || Boolean(profile?.hasStormBreaker),
      );
      if (unlockedTools.length === 0) return;
      const curIdx = unlockedTools.findIndex((t) => t.id === activeTool);
      const step = e.deltaY > 0 ? 1 : -1;
      const nextIdx =
        curIdx === -1
          ? 0
          : (curIdx + step + unlockedTools.length) % unlockedTools.length;
      const tool = unlockedTools[nextIdx];
      if (tool && tool.id !== activeTool) {
        e.preventDefault();
        lastWheelSwitchRef.current = now;
        selectTool(tool.id);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
  }, [
    started,
    modal,
    activeShopId,
    activeWaterStation,
    activeStableOpen,
    inspectedTreasure,
    activeMonument,
    showWorldMap,
    inspectArtifact,
    placingLabel,
    showExpansion,
    activeDialogue,
    showHudCustomize,
    showSaves,
    showJournal,
    showLobby,
    activeTool,
    profile?.hasStormBreaker,
    controlPrefs,
  ]);

  const handleEnterWorld = (modeOverride?: GameMode, slotOverride?: 1 | 2 | 3, mpOverride?: boolean) => {
    const m = modeOverride ?? gameMode;
    const s = slotOverride ?? activeSlot;
    // Free Roam is strictly single-player only — force multiplayer off
    const mp = m === 'free_roam' ? false : Boolean(mpOverride);
    setGameMode(m);
    setIsMultiplayerSession(mp);
    setActiveSlot(s);
    if (m === 'free_roam') {
      setShowLobby(false);
      setExpeditionRoom(null);
    }
    desertAudio.unlock();
    desertAudio.setInMainMenu(false);
    localStorage.setItem('da_player_name', playerName.trim() || 'Explorer');
    // Ensure HUD always renders immediately even in offline Free Roam or before WS world:init arrives
    if (!profile) {
      const displayName = (playerName.trim() || 'Explorer').slice(0, 24);
      setProfile({
        id: getPersistentPlayerId(),
        name: displayName,
        color: '#d8a64f',
        x: 0,
        y: 0,
        z: 8,
        yaw: 0,
        pitch: 0,
        heldTool: activeTool,
        health: 100,
        hunger: 94,
        thirst: 92,
        stamina: 100,
        teleportEnergy: 100,
        gold: m === 'free_roam' ? 99999 : 250,
        goldIngots: m === 'free_roam' ? 50 : 1,
        backpackTier: 1,
        hasStormBreaker: false,
        stormBreakerEnergy: 100,
        xp: 0,
        level: 1,
        inCombat: false,
        lastSafePos: { x: 0, y: 0, z: 8 },
        homeBaseId: null,
        discoveredSites: ['city_great_oasis'],
        discoveredRegions: ['great_oasis'],
        inventory: [],
        vault: [],
        bankGold: m === 'free_roam' ? 99999 : 200,
        markers: [],
        friends: [],
        teamName: 'Oasis Guild',
      });
    }
    if (m !== 'free_roam') {
      sendWs('player:join', { playerId: getPersistentPlayerId(), name: playerName.trim() || 'Explorer' });
    }
    sessionStartRef.current = Date.now();
    setStarted(true);
    engineRef.current?.setFreeRoam(m === 'free_roam');
    engineRef.current?.setPlaying(true, false);
    engineRef.current?.requestPointerLock();
  };

  const handleUpgradePreBuiltBase = (baseId: string, upgradeId: BaseUpgradeId) => {
    const upg = BASE_UPGRADE_MAP[upgradeId];
    if (!upg) return;
    const isFreeRoam = gameMode === 'free_roam';
    if (!isFreeRoam && isMultiplayerSession) {
      sendWs('prebuilt:upgrade', { baseId, upgradeId });
      return;
    }
    const cost = getUpgradeCost(upgradeId, isFreeRoam);
    if (!isFreeRoam) {
      if (!profile || profile.gold < cost) {
        pushNote({ id: `upg_err_${Date.now()}`, title: 'Insufficient Gold', body: `${upg.name} costs $${cost.toLocaleString()}.`, kind: 'warning', color: '#ef4444', timestamp: Date.now() });
        return;
      }
      setProfile((prev) => (prev ? { ...prev, gold: prev.gold - cost, xp: prev.xp + 45 } : prev));
    }
    setPlacedPreBuiltBases((prev) =>
      prev.map((b) => (b.id === baseId && !b.upgrades.includes(upgradeId) ? { ...b, upgrades: [...b.upgrades, upgradeId] } : b)),
    );
    pushNote({
      id: `upg_ok_${Date.now()}`,
      title: 'Base Upgraded!',
      body: isFreeRoam ? `Added ${upg.name} (FREE in Free Roam).` : `Added ${upg.name} (-$${cost.toLocaleString()}).`,
      kind: 'discovery',
      color: '#2ea89c',
      timestamp: Date.now(),
    });
  };

  const handleRestylePreBuiltBase = (baseId: string, materialStyle: BaseMaterialStyleId) => {
    if (!BASE_MATERIAL_MAP[materialStyle]) return;
    if (gameMode !== 'free_roam' && isMultiplayerSession) {
      sendWs('prebuilt:restyle', { baseId, materialStyle });
      return;
    }
    setPlacedPreBuiltBases((prev) =>
      prev.map((b) => (b.id === baseId ? { ...b, materialStyle } : b)),
    );
    pushNote({
      id: `mat_ok_${Date.now()}`,
      title: 'Material Updated',
      body: `Restyled base to ${BASE_MATERIAL_MAP[materialStyle].name}.`,
      kind: 'info',
      color: '#e6c37a',
      timestamp: Date.now(),
    });
  };

  const handleContinueLatest = () => {
    const latest = getLatestSave(gameMode) ?? getLatestSave(gameMode === 'adventure' ? 'free_roam' : 'adventure');
    if (latest) {
      const { snapshot, recoveredFromBackup } = loadGameFromSlot(latest.mode, latest.slotIndex);
      if (snapshot) {
        setProfile(snapshot.player);
        setExcavatedIds(snapshot.excavatedSiteIds);
        if (recoveredFromBackup) {
          pushNote({ id: `bak_${Date.now()}`, title: 'Backup Restored', body: 'Recovered save from automatic backup.', kind: 'warning', timestamp: Date.now() });
        }
        handleEnterWorld(latest.mode, latest.slotIndex);
        return;
      }
    }
    handleEnterWorld(gameMode, 1);
  };

  const selectTool = (toolId: string) => {
    if (toolId === 'storm_breaker' && !profile?.hasStormBreaker) {
      pushNote({
        id: `sb_${Date.now()}`,
        title: 'Epic Storm Breaker Locked',
        body: 'Obtain the sole unit from the Travelling Storm Breaker Merchant Event.',
        kind: 'storm',
        timestamp: Date.now(),
      });
      return;
    }
    setActiveTool(toolId);
    engineRef.current?.setHeldTool(toolId);
  };

  const latestAdventureSave = getLatestSave('adventure');

  const handleBackToMenu = () => {
    if (profile) {
      performSave(activeSlot, true);
    }
    setModal(null);
    setShowWorldMap(false);
    setShowExpansion(false);
    setShowJournal(false);
    setShowSaves(false);
    setShowHudCustomize(false);
    setShowLobby(false);
    setShowAdventureChoice(false);
    setPlacingLabel(null);
    engineRef.current?.setPlacementMode(null);
    engineRef.current?.setPlaying(false, false);
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setStarted(false);
    desertAudio.setInMainMenu(true);
  };

  // Unlock mainMenuMusic on first user gesture while on the Main Menu; keep all other sounds blocked
  useEffect(() => {
    desertAudio.setInMainMenu(!started);
    if (started) return;
    const onFirstGesture = () => {
      desertAudio.unlock();
      desertAudio.setInMainMenu(true);
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, [started]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#14100c]">
      {/* Isolated WebGL Viewport Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* CLEAN CINEMATIC MAIN MENU */}
      {!started && (
        <div className="relative z-10 w-full h-full flex flex-col justify-between p-5 sm:p-10 bg-gradient-to-b from-black/48 via-black/14 to-black/78">
          <div className="flex items-center justify-end gap-3 text-[11px] text-[#e6d6b8]/85">
            {connected && <span className="font-mono-tabular">{players.length} Online</span>}
            <button
              onClick={() => {
                const next = !muted;
                setMuted(next);
                desertAudio.setMuted(next);
              }}
              aria-label={muted ? 'Turn sound on' : 'Mute sound'}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16110c]/75 hover:bg-[#2a2015]/90 border border-[#d8a64f]/40 text-[#f5ecd9] cursor-pointer transition-colors"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-[#c7b28f]" /> : <Volume2 className="w-3.5 h-3.5 text-[#e6c37a]" />}
              <span>{muted ? 'Sound Off' : 'Sound On'}</span>
            </button>
          </div>

          <div className="my-auto flex flex-col items-start gap-6 max-w-md w-full">
            {/* Game Logo & Title */}
            <div className="flex items-center gap-3.5 sm:gap-4">
              <svg width="58" height="58" viewBox="0 0 64 64" className="shrink-0 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
                <circle cx="32" cy="32" r="28" fill="rgba(20,16,12,0.88)" stroke="#d8a64f" strokeWidth="2.5" />
                <polygon points="32,8 39,27 56,32 39,37 32,56 25,37 8,32 25,27" fill="#d8a64f" />
                <circle cx="32" cy="32" r="7" fill="#2ea89c" stroke="#14100c" strokeWidth="2" />
              </svg>
              <div>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-wide text-[#f5ecd9] leading-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.8)]">
                  Desert Archaeologist
                </h1>
                <p className="font-display text-xs sm:text-base tracking-[0.26em] text-[#e6b85c] mt-1.5 uppercase drop-shadow">
                  Lost Civilizations
                </p>
              </div>
            </div>

            {/* Clean Vertical Menu Actions */}
            {!showAdventureChoice && (
              <nav aria-label="Main Menu" className="flex flex-col gap-2.5 w-full max-w-[300px]">
                <button
                  onClick={() => {
                    if (latestAdventureSave) {
                      setGameMode('adventure');
                      handleContinueLatest();
                    }
                  }}
                  disabled={!latestAdventureSave}
                  className={`w-full px-5 py-3 rounded-lg font-display font-bold text-sm tracking-[0.14em] uppercase flex items-center justify-between transition-all duration-150 border ${
                    latestAdventureSave
                      ? 'bg-gradient-to-r from-[#d8a64f] to-[#c48d36] hover:from-[#e8bc68] hover:to-[#d8a64f] border-[#f4d48c] text-[#14100c] shadow-[0_6px_22px_rgba(0,0,0,0.45)] active:scale-[0.98] cursor-pointer'
                      : 'bg-[#14100c]/55 border-white/10 text-[#8a7c66] cursor-not-allowed'
                  }`}
                >
                  <span>Continue</span>
                  <Play className="w-4 h-4" />
                </button>

                <button
                  onClick={() => setShowAdventureChoice(true)}
                  className="w-full px-5 py-2.5 rounded-lg bg-[#16110c]/85 hover:bg-[#2a2015]/95 border border-[#d8a64f]/55 hover:border-[#e6b85c] text-[#f5ecd9] font-display font-bold text-sm tracking-[0.14em] uppercase flex items-center justify-between backdrop-blur-md shadow-lg active:scale-[0.98] transition-all duration-150 cursor-pointer"
                >
                  <span>Adventure Mode</span>
                  <Users className="w-4 h-4 text-[#e6c37a]" />
                </button>

                <button
                  onClick={() => handleEnterWorld('free_roam', activeSlot, false)}
                  className="w-full px-5 py-2.5 rounded-lg bg-[#16110c]/85 hover:bg-[#19302e]/95 border border-[#2ea89c]/60 hover:border-[#5eead4] text-[#f5ecd9] font-display font-bold text-sm tracking-[0.14em] uppercase flex items-center justify-between backdrop-blur-md shadow-lg active:scale-[0.98] transition-all duration-150 cursor-pointer"
                >
                  <span>Free Roam</span>
                  <Compass className="w-4 h-4 text-[#5eead4]" />
                </button>

                <button
                  onClick={() => setShowSaves(true)}
                  className="w-full px-5 py-2.5 rounded-lg bg-[#16110c]/82 hover:bg-[#241b13]/92 border border-[#d8a64f]/32 hover:border-[#d8a64f]/70 text-[#e6d8c0] font-display font-semibold text-sm tracking-[0.14em] uppercase flex items-center justify-between backdrop-blur-md active:scale-[0.98] transition-all duration-150 cursor-pointer"
                >
                  <span>Load Game</span>
                  <Save className="w-4 h-4 text-[#d8a64f]" />
                </button>

                <button
                  onClick={() => {
                    if (profile) setModal('settings');
                    else setShowHudCustomize(true);
                  }}
                  className="w-full px-5 py-2.5 rounded-lg bg-[#16110c]/82 hover:bg-[#241b13]/92 border border-[#d8a64f]/32 hover:border-[#d8a64f]/70 text-[#e6d8c0] font-display font-semibold text-sm tracking-[0.14em] uppercase flex items-center justify-between backdrop-blur-md active:scale-[0.98] transition-all duration-150 cursor-pointer"
                >
                  <span>Settings</span>
                  <Settings className="w-4 h-4 text-[#c7ab7c]" />
                </button>
              </nav>
            )}

            {/* Adventure Mode Sub-Selection (Single-Player / Multiplayer) */}
            {showAdventureChoice && (
              <div className="w-full max-w-[320px] rounded-xl bg-[#16110c]/92 border border-[#d8a64f]/55 p-5 backdrop-blur-md shadow-2xl space-y-3">
                <h2 className="font-display font-bold text-base tracking-[0.14em] uppercase text-[#e6c37a]">
                  Adventure Mode
                </h2>
                <input
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Explorer name"
                  maxLength={24}
                  className="w-full rounded-lg bg-[#0f0b08]/90 border border-[#d8a64f]/40 px-3.5 py-2 text-xs text-[#f5ecd9] focus:outline-none focus:border-[#d8a64f]"
                />
                <button
                  onClick={() => {
                    setShowAdventureChoice(false);
                    handleEnterWorld('adventure', activeSlot, false);
                  }}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#d8a64f] hover:bg-[#e5b864] text-[#14100c] font-display font-bold text-xs tracking-[0.14em] uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" /> Single Player
                </button>
                <button
                  onClick={() => {
                    setShowAdventureChoice(false);
                    setGameMode('adventure');
                    setIsMultiplayerSession(true);
                    sendWs('player:join', { playerId: getPersistentPlayerId(), name: playerName.trim() || 'Explorer' });
                    sendWs('expedition:list_public');
                    setShowLobby(true);
                  }}
                  className="w-full px-4 py-2.5 rounded-lg bg-[#1d160f] hover:bg-[#2c2117] border border-[#d8a64f]/60 text-[#f5ecd9] font-display font-bold text-xs tracking-[0.14em] uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-[#e6c37a]" /> Multiplayer
                </button>
                <button
                  onClick={() => setShowAdventureChoice(false)}
                  className="w-full px-4 py-1.5 rounded-md text-xs text-[#c7b28f] hover:text-[#f5ecd9] cursor-pointer"
                >
                  Back
                </button>
              </div>
            )}
          </div>

          {/* Bottom-Centre Developer Credit */}
          <footer className="w-full flex items-center justify-center pt-3">
            <p className="font-display text-[11px] sm:text-xs tracking-[0.22em] text-[#e6c37a]/85 uppercase text-center drop-shadow">
              DEVELOPED BY ANIKET MUKHERJEE
            </p>
          </footer>
        </div>
      )}

      {/* AAA RESPONSIVE HUD */}
      {started && profile && (
        <HudOverlay
          profile={profile}
          hud={hud}
          config={hudConfig}
          mode={gameMode}
          isFreeRoam={gameMode === 'free_roam'}
          activeSlot={activeSlot}
          players={gameMode === 'free_roam' ? [] : players}
          bases={bases}
          activeRaids={gameMode === 'free_roam' ? [] : activeRaids}
          stormEvent={stormEvent}
          expansion={expansion}
          activeTool={activeTool}
          placingLabel={placingLabel}
          muted={muted}
          notes={notes}
          history={notifHistory}
          unreadCount={unreadCount}
          expeditionRoom={gameMode === 'free_roam' ? null : expeditionRoom}
          lastSavedText={lastSavedText}
          onSelectTool={selectTool}
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            desertAudio.setMuted(next);
          }}
          onOpenModal={(m) => {
            if (m === 'inventory') setInvOpenTab('pack');
            setModal(m);
          }}
          onOpenStorage={() => {
            setInvOpenTab('vault');
            setModal('inventory');
          }}
          onOpenExpansion={() => setShowExpansion(true)}
          onOpenWorldMap={() => setShowWorldMap(true)}
          onOpenJournal={() => setShowJournal(true)}
          onOpenSaves={() => setShowSaves(true)}
          onOpenLobby={() => {
            if (gameMode === 'free_roam') return;
            sendWs('expedition:list_public');
            setShowLobby(true);
          }}
          onOpenHudCustomize={() => setShowHudCustomize(true)}
          onToggleCinematic={() => setHudConfig((c) => ({ ...c, cinematicMode: !c.cinematicMode }))}
          onMarkNotificationsRead={() => setUnreadCount(0)}
          onUnstuck={() => sendWs('player:unstuck')}
          onQuickSave={() => performSave(activeSlot, false)}
          onBackToMenu={handleBackToMenu}
          onSetWaypoint={(x, z, label) => sendWs('marker:add', { x, z, label, kind: 'pin' })}
        />
      )}

      {/* Mobile Touch Controls */}
      {started && !modal && !showWorldMap && !inspectArtifact && (
        <MobileControls
          visible={mobileControls.enabled}
          scale={mobileControls.scale}
          opacity={mobileControls.opacity}
          onMove={(mx, my) => engineRef.current?.setMobileInput(mx, my)}
          onJump={() => engineRef.current?.triggerJump()}
          onAction={() => engineRef.current?.triggerPrimaryAction()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onLook={(dx, dy) => engineRef.current?.lookDelta(dx, dy)}
        />
      )}

      {/* Tabbed Modals */}
      {profile && (
        <GamePanels
          modal={modal}
          profile={profile}
          players={players}
          bases={bases}
          farmPlots={farmPlots}
          animals={animals}
          raidSchedule={raidSchedule}
          activeRaids={activeRaids}
          raidHistory={raidHistory}
          stormEvent={stormEvent}
          tradeOffers={tradeOffers}
          playerPos={{ x: hud.x, z: hud.z }}
          onClose={() => {
            setModal(null);
            if (started) engineRef.current?.requestPointerLock();
          }}
          onInspect={(art) => setInspectArtifact(art)}
          onSelectPlacement={(kind, typeId, materialVariant) => {
            engineRef.current?.setPlacementMode({ kind, typeId, rotY: 0, materialVariant });
            setPlacingLabel(kind === 'building' ? 'Placing Structure' : 'Placing Prop');
          }}
          isFreeRoam={gameMode === 'free_roam'}
          placedPreBuiltBases={placedPreBuiltBases}
          onStartPlaceBlueprint={(blueprintId, materialStyle) => {
            const bp = PREBUILT_BLUEPRINT_MAP[blueprintId];
            engineRef.current?.setPlacementMode({
              kind: 'blueprint',
              typeId: blueprintId,
              rotY: 0,
              materialVariant: materialStyle,
            });
            setPlacingLabel(bp ? `Placing Base: ${bp.name}` : 'Placing Pre-Built Base');
          }}
          onUpgradePreBuiltBase={handleUpgradePreBuiltBase}
          onRestylePreBuiltBase={handleRestylePreBuiltBase}
          onSend={sendWs}
          graphicsQuality={graphicsQuality}
          onQualityChange={setGraphicsQuality}
          cameraSettings={cameraSettings}
          onCameraSettingsChange={setCameraSettings}
          controlPrefs={controlPrefs}
          onControlPrefsChange={setControlPrefs}
          muted={muted}
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            desertAudio.setMuted(next);
          }}
          mobileControls={mobileControls}
          onMobileControlsChange={setMobileControls}
          initialInvTab={invOpenTab}
        />
      )}

      {/* Full-Screen World Atlas */}
      {showWorldMap && profile && (
        <WorldMapModal
          playerX={hud.x}
          playerZ={hud.z}
          playerYaw={hud.yaw}
          discoveredRegions={profile.discoveredRegions}
          discoveredLandmarks={profile.discoveredLandmarks ?? []}
          bases={bases}
          markers={profile.markers}
          stormEvent={stormEvent}
          onAddMarker={(x, z, label, kind) => sendWs('marker:add', { x, z, label, kind })}
          onRemoveMarker={(id) => sendWs('marker:remove', { id })}
          onClose={() => {
            setShowWorldMap(false);
            if (started) engineRef.current?.requestPointerLock();
          }}
        />
      )}

      {/* 3D Physical Size Artifact Inspector */}
      {inspectArtifact && (
        <ArtifactInspector artifact={inspectArtifact} onClose={() => setInspectArtifact(null)} />
      )}

      {/* Civilization Expansion Hub */}
      {profile && (
        <ExpansionPanels
          open={showExpansion}
          profile={profile}
          expansion={expansion}
          playerPos={{ x: hud.x, z: hud.z }}
          onClose={() => setShowExpansion(false)}
          onSend={sendWs}
          onTakePhoto={() => engineRef.current?.triggerPhoto()}
          onInspect={(art) => {
            setShowExpansion(false);
            setInspectArtifact(art);
          }}
        />
      )}

      {/* HUD Customization & Accessibility Modal */}
      <HudCustomizeModal
        open={showHudCustomize}
        config={hudConfig}
        onChange={setHudConfig}
        onClose={() => setShowHudCustomize(false)}
      />

      {/* 3-Slot Isolated Save Manager */}
      <SaveManagerModal
        open={showSaves}
        mode={gameMode}
        activeSlot={activeSlot}
        inGame={started}
        onModeChange={setGameMode}
        onSaveToSlot={(slot) => {
          setActiveSlot(slot);
          performSave(slot, false);
        }}
        onLoadSlot={(m, slot) => {
          const { snapshot } = loadGameFromSlot(m, slot);
          if (snapshot) {
            setProfile(snapshot.player);
            setExcavatedIds(snapshot.excavatedSiteIds);
            setShowSaves(false);
            handleEnterWorld(m, slot);
          }
        }}
        onNewGameInSlot={(m, slot) => {
          setShowSaves(false);
          handleEnterWorld(m, slot);
        }}
        onClose={() => setShowSaves(false)}
      />

      {/* Archaeology Field Journal */}
      <ArchaeologyJournalModal
        open={showJournal}
        profile={profile}
        onClose={() => setShowJournal(false)}
      />

      {/* Real Online Multiplayer Expedition Lobby (Adventure Mode Only — Never Shown in Free Roam) */}
      {gameMode !== 'free_roam' && (
        <MultiplayerLobbyModal
          open={showLobby}
          playerId={getPersistentPlayerId()}
          playerName={playerName.trim() || 'Explorer'}
          room={expeditionRoom}
          publicRooms={publicRooms}
          onSend={sendWs}
          onStartIntoGame={() => {
            setShowLobby(false);
            handleEnterWorld('adventure', activeSlot, true);
          }}
          onClose={() => setShowLobby(false)}
        />
      )}

      {/* Discoverable & Rare NPC Dialogue Encounter Card */}
      {activeDialogue && (
        <div className="fixed inset-x-0 bottom-24 z-30 flex justify-center px-4">
          <div className="w-full max-w-lg rounded-xl bg-[#18120d]/96 border border-[#d8a64f]/65 p-4 shadow-2xl text-[#f5ecd9] space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold text-base" style={{ color: activeDialogue.npc.rare ? '#7be3ff' : '#e6c37a' }}>
                    {activeDialogue.npc.name}
                  </span>
                  {activeDialogue.npc.rare && (
                    <span className="px-1.5 py-0.5 rounded bg-[#7be3ff]/20 text-[#7be3ff] text-[10px] font-semibold">RARE LEGEND</span>
                  )}
                </div>
                <p className="text-[11px] text-[#b8a382]">
                  {activeDialogue.npc.profession} · Reputation {activeDialogue.reputation} · Visits {activeDialogue.interactions}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                      window.speechSynthesis.cancel();
                      const line = activeDialogue.returning ? activeDialogue.npc.returnGreeting : activeDialogue.npc.greeting;
                      const utter = new SpeechSynthesisUtterance(line);
                      utter.rate = 0.96;
                      utter.pitch = activeDialogue.npc.rare ? 0.9 : 1.0;
                      window.speechSynthesis.speak(utter);
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-[#2ea89c]/25 border border-[#2ea89c]/50 text-[#7be3ff] text-xs hover:bg-[#2ea89c]/40 cursor-pointer"
                >
                  Speak
                </button>
                <button
                  onClick={() => {
                    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
                    setActiveDialogue(null);
                  }}
                  className="px-2.5 py-1 rounded bg-white/10 text-xs hover:bg-white/20 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
            <p className="text-sm text-[#f5ecd9] leading-relaxed">
              “{activeDialogue.returning ? activeDialogue.npc.returnGreeting : activeDialogue.npc.greeting}”
            </p>
            <p className="text-[11px] text-[#d9c8aa] italic">{activeDialogue.npc.weatherReaction}</p>
            {activeDialogue.npc.clue && (
              <p className="text-[11px] text-[#e6c37a] bg-black/30 rounded px-2.5 py-1.5">
                Clue: {activeDialogue.npc.clue}
              </p>
            )}
            <p className="text-[10px] text-[#9e8a6c]">{activeDialogue.npc.backstory} · Schedule: {activeDialogue.npc.schedule}</p>
          </div>
        </div>
      )}

      {/* Physical Mud-Brick Shop UI (opened ONLY by talking to a shopkeeper inside their shop!) */}
      {activeShopId && profile && (
        <ShopModal
          shopId={activeShopId}
          profile={profile}
          onClose={() => setActiveShopId(null)}
          onSellItem={(shopId, itemUid) => sendWs('shop:sell_item', { shopId, itemUid })}
          onSellAll={(shopId) => sendWs('shop:sell_all', { shopId })}
          onBuyItem={(catalogId) => sendWs('shop:buy_item', { catalogId })}
        />
      )}

      {/* Interactive Water Collection Station Modal */}
      {activeWaterStation && profile && (
        <WaterCollectionModal
          station={activeWaterStation}
          profile={profile}
          oasisState={oasisState}
          nearbyPlot={farmPlots.find((fp) => Math.hypot(fp.x - hud.x, fp.z - hud.z) < 28) ?? farmPlots[0] ?? null}
          onFillContainer={(containerId) => {
            setOasisState((prev) => {
              let gained = 0;
              const containers = prev.containers.map((c) => {
                if (c.id !== containerId) return c;
                const cap = WATER_CONTAINER_MAP[c.typeId].capacityLiters;
                gained = Math.max(0, cap - c.fillLiters);
                return { ...c, fillLiters: cap };
              });
              return { ...prev, containers, totalWaterCollected: prev.totalWaterCollected + gained };
            });
            desertAudio.playWaterCollect();
          }}
          onFillAll={() => {
            setOasisState((prev) => {
              let gained = 0;
              const containers = prev.containers.map((c) => {
                const cap = WATER_CONTAINER_MAP[c.typeId].capacityLiters;
                gained += Math.max(0, cap - c.fillLiters);
                return { ...c, fillLiters: cap };
              });
              return { ...prev, containers, totalWaterCollected: prev.totalWaterCollected + gained };
            });
            desertAudio.playWaterCollect();
          }}
          onDrinkFromContainer={(containerId) => {
            const target = oasisState.containers.find((c) => c.id === containerId);
            if (!target || target.fillLiters < 0.25) return;
            const def = WATER_CONTAINER_MAP[target.typeId];
            const used = Math.min(target.fillLiters, 1.0);
            setOasisState((prev) => ({
              ...prev,
              containers: prev.containers.map((c) => c.id === containerId ? { ...c, fillLiters: Math.max(0, c.fillLiters - used) } : c),
            }));
            setProfile((p) => {
              if (!p) return p;
              const next = { ...p, thirst: Math.min(100, p.thirst + used * def.thirstPerLiter) };
              engineRef.current?.syncWorldState({ profile: next });
              return next;
            });
            desertAudio.playWaterDrink();
          }}
          onWaterFarmFromContainer={(containerId, plotId) => {
            const target = oasisState.containers.find((c) => c.id === containerId);
            if (!target || target.fillLiters < 0.5) return;
            setOasisState((prev) => ({
              ...prev,
              containers: prev.containers.map((c) => c.id === containerId ? { ...c, fillLiters: Math.max(0, c.fillLiters - 0.5) } : c),
            }));
            sendWs('farm:water', { plotId });
            desertAudio.playWaterCollect();
          }}
          onBuyContainer={(typeId: WaterContainerTypeId) => {
            const def = WATER_CONTAINER_MAP[typeId];
            if (profile.gold < def.price) return;
            setProfile((p) => (p ? { ...p, gold: p.gold - def.price } : p));
            setOasisState((prev) => ({
              ...prev,
              containers: [
                ...prev.containers,
                { id: `cnt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, typeId, fillLiters: 0 },
              ],
            }));
            desertAudio.playCoin();
          }}
          onClose={() => setActiveWaterStation(null)}
        />
      )}

      {/* Great Oasis Royal Camel Stable & Pack Cargo Modal */}
      {activeStableOpen && profile && (
        <CamelStableModal
          profile={profile}
          oasisState={oasisState}
          initialCamelId={activeStableCamelId}
          onRentCamel={(camelId) => {
            const def = STABLE_CAMEL_MAP[camelId];
            if (!def || def.rentPrice <= 0 || profile.gold < def.rentPrice) return;
            setProfile((p) => (p ? { ...p, gold: p.gold - def.rentPrice } : p));
            setOasisState((prev) => ({
              ...prev,
              activeCamelId: camelId,
              camels: {
                ...prev.camels,
                [camelId]: { ...prev.camels[camelId], rentedUntil: Date.now() + 2 * 60 * 60 * 1000 },
              },
            }));
            desertAudio.playCamelCall();
          }}
          onBuyCamel={(camelId) => {
            const def = STABLE_CAMEL_MAP[camelId];
            if (!def || profile.gold < def.buyPrice) return;
            setProfile((p) => (p ? { ...p, gold: p.gold - def.buyPrice } : p));
            setOasisState((prev) => ({
              ...prev,
              activeCamelId: camelId,
              camels: {
                ...prev.camels,
                [camelId]: { ...prev.camels[camelId], owned: true },
              },
            }));
            desertAudio.playCoin();
            desertAudio.playCamelCall();
          }}
          onFeedCamel={(camelId) => {
            if (profile.gold < 8) return;
            setProfile((p) => (p ? { ...p, gold: p.gold - 8 } : p));
            setOasisState((prev) => ({
              ...prev,
              camels: {
                ...prev.camels,
                [camelId]: { ...prev.camels[camelId], hunger: Math.min(100, prev.camels[camelId].hunger + 35) },
              },
            }));
            desertAudio.playCamelCall();
          }}
          onWaterCamel={(camelId) => {
            setOasisState((prev) => {
              let usedIdx = prev.containers.findIndex((c) => c.fillLiters >= 0.5);
              const containers = prev.containers.map((c, idx) =>
                idx === usedIdx ? { ...c, fillLiters: Math.max(0, c.fillLiters - 0.5) } : c,
              );
              return {
                ...prev,
                containers,
                camels: {
                  ...prev.camels,
                  [camelId]: { ...prev.camels[camelId], thirst: Math.min(100, prev.camels[camelId].thirst + 40) },
                },
              };
            });
            desertAudio.playWaterDrink();
          }}
          onToggleSaddle={(camelId) => {
            setOasisState((prev) => ({
              ...prev,
              camels: {
                ...prev.camels,
                [camelId]: { ...prev.camels[camelId], saddleEquipped: !prev.camels[camelId].saddleEquipped },
              },
            }));
          }}
          onToggleBags={(camelId) => {
            setOasisState((prev) => ({
              ...prev,
              camels: {
                ...prev.camels,
                [camelId]: { ...prev.camels[camelId], bagsEquipped: !prev.camels[camelId].bagsEquipped },
              },
            }));
          }}
          onMountCamel={(camelId) => {
            setOasisState((prev) => ({ ...prev, activeCamelId: camelId }));
            setProfile((p) => {
              if (!p) return p;
              const next = { ...p, mountedSpecies: `camel:${camelId}` };
              engineRef.current?.syncWorldState({ profile: next });
              return next;
            });
            desertAudio.playCamelCall();
            setActiveStableOpen(false);
          }}
          onDismount={() => {
            setProfile((p) => {
              if (!p) return p;
              const next = { ...p, mountedSpecies: null };
              engineRef.current?.syncWorldState({ profile: next });
              return next;
            });
          }}
          onStoreItem={(camelId, itemUid) => {
            const def = STABLE_CAMEL_MAP[camelId];
            const item = profile.inventory.find((it) => it.uid === itemUid);
            if (!def || !item) return;
            const st = oasisState.camels[camelId];
            const addKg = (item.weightKg || 0.25) * item.quantity;
            if (getCamelUsedWeightKg(st) + addKg > getCamelMaxCapacityKg(def, st)) return;
            setProfile((p) => (p ? { ...p, inventory: p.inventory.filter((it) => it.uid !== itemUid) } : p));
            setOasisState((prev) => ({
              ...prev,
              camels: {
                ...prev.camels,
                [camelId]: { ...prev.camels[camelId], storedItems: [...prev.camels[camelId].storedItems, item] },
              },
            }));
          }}
          onRetrieveItem={(camelId, itemUid) => {
            const st = oasisState.camels[camelId];
            const item = st.storedItems.find((it) => it.uid === itemUid);
            if (!item) return;
            setOasisState((prev) => ({
              ...prev,
              camels: {
                ...prev.camels,
                [camelId]: { ...prev.camels[camelId], storedItems: prev.camels[camelId].storedItems.filter((it) => it.uid !== itemUid) },
              },
            }));
            setProfile((p) => (p ? { ...p, inventory: [...p.inventory, item] } : p));
          }}
          onClose={() => setActiveStableOpen(false)}
        />
      )}

      {activeMonument && profile && (
        <MonumentModal
          monument={activeMonument}
          progress={monumentProgress}
          playerGold={profile.gold}
          onClose={() => setActiveMonument(null)}
          onPhotograph={(mon) => {
            setMonumentProgress((prev) => {
              if (prev.photographedIds.includes(mon.id)) return prev;
              const next = { ...prev, photographedIds: [...prev.photographedIds, mon.id] };
              saveMonumentProgress(next);
              return next;
            });
            sendWs('photo:take', { subject: mon.name, kind: 'landmark' });
            desertAudio.playDiscovery(2);
          }}
          onReadInscription={(mon) => {
            setMonumentProgress((prev) => {
              if (prev.readInscriptionIds.includes(mon.id)) return prev;
              const next = { ...prev, readInscriptionIds: [...prev.readInscriptionIds, mon.id] };
              saveMonumentProgress(next);
              return next;
            });
            desertAudio.playDiscovery(3);
          }}
          onSolvePuzzle={(mon) => {
            setMonumentProgress((prev) => {
              if (prev.solvedPuzzleIds.includes(mon.id)) return prev;
              const next = { ...prev, solvedPuzzleIds: [...prev.solvedPuzzleIds, mon.id] };
              saveMonumentProgress(next);
              return next;
            });
            sendWs('monument:puzzle_solve', { monumentId: mon.id });
            desertAudio.playDiscovery(6);
          }}
          onRestoreStage={(mon, stageId, costGold) => {
            if (profile.gold < costGold) return;
            setMonumentProgress((prev) => {
              const cur = prev.restoredStages[mon.id] || [];
              if (cur.includes(stageId)) return prev;
              const nextStages = [...cur, stageId];
              const next = { ...prev, restoredStages: { ...prev.restoredStages, [mon.id]: nextStages } };
              saveMonumentProgress(next);
              engineRef.current?.setMonumentRestoredStages(mon.id, nextStages);
              return next;
            });
            sendWs('monument:restore', { monumentId: mon.id, stageId, costGold });
            desertAudio.playDiscovery(8);
          }}
        />
      )}

      {/* Right-Click Uncovered Buried Treasure Full 3D Inspection Studio */}
      {inspectedTreasure && (
        <ArtifactInspector
          artifact={inspectedTreasure.artifact}
          onClose={() => setInspectedTreasure(null)}
          hintText="Close this view and press E near the hole to collect it into your backpack."
        />
      )}
    </div>
  );
}
