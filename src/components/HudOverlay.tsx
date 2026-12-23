import React, { useState } from 'react';
import {
  Activity,
  Backpack,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  Droplets,
  EyeOff,
  Hammer,
  Heart,
  Home,
  LifeBuoy,
  LogOut,
  Mail,
  Map as MapIcon,
  Moon,
  Package,
  Save,
  Settings,
  ShieldAlert,
  Sliders,
  Sparkles,
  Sprout,
  Store,
  Sun,
  Thermometer,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { TOOLS } from '../shared/catalog';
import { getBackpackSlotLimit } from '../shared/treasureLoot';
import { getRankTitle, MISSIONS } from '../shared/expansionData';
import type {
  ExpeditionRoomSnapshot,
  GameMode,
  HudConfig,
  NotificationHistoryEntry,
} from '../shared/hudAndSaveTypes';
import { MASTER_LANDMARKS } from '../shared/masterData';
import type {
  ExpansionSnapshot,
  PlayerBase,
  PlayerProfile,
  RaidRecord,
  RemotePlayerSnapshot,
  StormBreakerEventState,
} from '../shared/types';
import type { HudTelemetry } from '../game/WorldEngine';
import type { ActiveModalType } from './GamePanels';
import { Minimap } from './Minimap';

interface HudOverlayProps {
  profile: PlayerProfile;
  hud: HudTelemetry;
  config: HudConfig;
  mode: GameMode;
  isFreeRoam?: boolean;
  activeSlot: 1 | 2 | 3;
  players: RemotePlayerSnapshot[];
  bases: PlayerBase[];
  activeRaids: RaidRecord[];
  stormEvent: StormBreakerEventState;
  expansion: ExpansionSnapshot;
  activeTool: string;
  placingLabel: string | null;
  muted: boolean;
  notes: NotificationHistoryEntry[];
  history: NotificationHistoryEntry[];
  unreadCount: number;
  expeditionRoom: ExpeditionRoomSnapshot | null;
  lastSavedText: string;
  onSelectTool: (id: string) => void;
  onToggleMute: () => void;
  onOpenModal: (modal: ActiveModalType) => void;
  onOpenStorage?: () => void;
  onOpenExpansion: () => void;
  onOpenWorldMap: () => void;
  onOpenJournal: () => void;
  onOpenSaves: () => void;
  onOpenLobby: () => void;
  onOpenHudCustomize: () => void;
  onToggleCinematic: () => void;
  onMarkNotificationsRead: () => void;
  onUnstuck: () => void;
  onQuickSave: () => void;
  onBackToMenu?: () => void;
  onSetWaypoint?: (x: number, z: number, label: string) => void;
}

const COMPASS_LABELS: Array<{ deg: number; label: string }> = [
  { deg: 0, label: 'N' },
  { deg: 45, label: 'NE' },
  { deg: 90, label: 'E' },
  { deg: 135, label: 'SE' },
  { deg: 180, label: 'S' },
  { deg: 225, label: 'SW' },
  { deg: 270, label: 'W' },
  { deg: 315, label: 'NW' },
];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  profile,
  hud,
  config,
  mode,
  isFreeRoam = false,
  activeSlot,
  players,
  bases,
  activeRaids,
  stormEvent,
  expansion,
  activeTool,
  placingLabel,
  muted,
  notes,
  history,
  unreadCount,
  expeditionRoom,
  lastSavedText,
  onSelectTool,
  onToggleMute,
  onOpenModal,
  onOpenStorage,
  onOpenExpansion,
  onOpenWorldMap,
  onOpenJournal,
  onOpenSaves,
  onOpenLobby,
  onOpenHudCustomize,
  onToggleCinematic,
  onMarkNotificationsRead,
  onUnstuck,
  onQuickSave,
  onBackToMenu,
  onSetWaypoint,
}) => {
  const [questOpen, setQuestOpen] = useState(true);
  const [questIdx, setQuestIdx] = useState(0);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [statusHover, setStatusHover] = useState<string | null>(null);

  if (config.cinematicMode) {
    return (
      <button
        onClick={onToggleCinematic}
        className="fixed bottom-4 right-4 z-20 flex items-center gap-1.5 rounded-md bg-[#14100c]/75 border border-[#d8a64f]/40 px-3 py-1.5 text-xs text-[#f5ecd9] hover:bg-[#14100c]/95 cursor-pointer"
      >
        <EyeOff className="w-3.5 h-3.5" /> Exit Cinematic (F10)
      </button>
    );
  }

  const glassCls = config.accessibility.highContrast
    ? 'bg-[#0b0806]/95 border-[#d8a64f]/80 text-[#fffaf0] backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.65)]'
    : 'bg-[#120e0a]/82 border-[#d8a64f]/40 text-[#f5ecd9] backdrop-blur-md shadow-[0_6px_22px_rgba(0,0,0,0.5)]';

  const textSizeCls =
    config.accessibility.textSize === 'lg' ? 'text-sm' : config.accessibility.textSize === 'sm' ? 'text-[10px]' : 'text-xs';

  const headingDeg = (((-hud.yaw * 180) / Math.PI) % 360 + 360) % 360;
  const xpIntoLevel = profile.xp % 250;
  const xpPct = Math.min(100, (xpIntoLevel / 250) * 100);
  const totalRep = Object.values(profile.npcReputation ?? {}).reduce((a, b) => a + b, 0);

  // Active Quest selection
  const activeMissions = MISSIONS.filter((m) => !(profile.claimedMissionIds ?? []).includes(m.id));
  const currentQuest = activeMissions[questIdx % Math.max(1, activeMissions.length)] ?? MISSIONS[0];
  const questProg = Math.min(currentQuest.target, (profile.missionProgress ?? {})[currentQuest.id] ?? 0);

  // Quest destination (real coordinates based on goalType)
  const questDest = (() => {
    if (currentQuest.goalType === 'dig') {
      return { x: 64, z: -48, label: 'Golden Dunes' };
    }
    if (currentQuest.goalType === 'npc' && hud.nearbyNpcs[0]) {
      return { x: hud.nearbyNpcs[0].x, z: hud.nearbyNpcs[0].z, label: hud.nearbyNpcs[0].name };
    }
    if (currentQuest.goalType === 'boss' && hud.nearbyBosses[0]) {
      return { x: hud.nearbyBosses[0].x, z: hud.nearbyBosses[0].z, label: hud.nearbyBosses[0].name };
    }
    return { x: 0, z: 0, label: 'Great Oasis' };
  })();
  const questDist = Math.round(Math.hypot(questDest.x - hud.x, questDest.z - hud.z));

  const angleDiff = (targetDeg: number) => {
    let d = targetDeg - headingDeg;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return d;
  };
  const bearingTo = (wx: number, wz: number) => {
    const rad = Math.atan2(wx - hud.x, -(wz - hud.z));
    return ((rad * 180) / Math.PI + 360) % 360;
  };

  const compassMarkers: Array<{ id: string; label: string; color: string; deg: number }> = [
    { id: 'oasis', label: 'O', color: '#2ea89c', deg: bearingTo(0, 0) },
    { id: 'quest', label: '◆', color: '#fbbf24', deg: bearingTo(questDest.x, questDest.z) },
  ];
  if (stormEvent.active && !stormEvent.soldOut) {
    compassMarkers.push({ id: 'storm', label: '⚡', color: '#38bdf8', deg: bearingTo(stormEvent.merchantX, stormEvent.merchantZ) });
  }
  for (const lm of MASTER_LANDMARKS) {
    if ((profile.discoveredLandmarks ?? []).includes(lm.id)) {
      compassMarkers.push({ id: lm.id, label: '▲', color: lm.colorHex, deg: bearingTo(lm.x, lm.z) });
    }
  }

  const statusItems = [
    { key: 'health', label: 'Health', value: Math.round(profile.health), color: config.accessibility.colorblindMode ? '#60a5fa' : '#ef6b6b', symbol: '♥', icon: <Heart className="w-3.5 h-3.5" />, warn: profile.health < 35 },
    { key: 'stamina', label: 'Stamina', value: Math.round(profile.stamina), color: config.accessibility.colorblindMode ? '#facc15' : '#84cc16', symbol: '⚡', icon: <Activity className="w-3.5 h-3.5" />, warn: profile.stamina < 25 },
    { key: 'hunger', label: 'Hunger', value: Math.round(profile.hunger), color: '#e69d35', symbol: '●', icon: <Utensils className="w-3.5 h-3.5" />, warn: profile.hunger < 30 },
    { key: 'thirst', label: 'Thirst', value: Math.round(profile.thirst), color: '#38bdf8', symbol: '◆', icon: <Droplets className="w-3.5 h-3.5" />, warn: profile.thirst < 30 },
  ];

  const stormDist = stormEvent.active && !stormEvent.soldOut
    ? Math.round(Math.hypot(stormEvent.merchantX - hud.x, stormEvent.merchantZ - hud.z))
    : null;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 overflow-hidden flex flex-col justify-between ${textSizeCls}`}
      style={{
        opacity: config.opacity,
        paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.65rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.65rem, env(safe-area-inset-right))',
      }}
    >
      {/* ── TOP ROW ───────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-2 min-w-0 max-w-full">
        {/* TOP-LEFT: Compact Player Profile */}
        <div className="space-y-1.5 min-w-0 max-w-[min(230px,42vw)]">
          {config.sections.profile && (
            <button
              onClick={onOpenExpansion}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border px-2.5 py-2 shadow-lg cursor-pointer text-left ${glassCls}`}
              title="Open Profile & Civilization Hub (H)"
            >
              {/* Bespoke SVG Explorer Avatar */}
              <svg width="34" height="34" viewBox="0 0 40 40" className="shrink-0">
                <circle cx="20" cy="20" r="18" fill="#211810" stroke={profile.color || '#d8a64f'} strokeWidth="2" />
                <circle cx="20" cy="15" r="5.5" fill={profile.outfit?.skin || '#c4926a'} />
                <path d="M10 31 C11 23, 29 23, 30 31" fill={profile.outfit?.robe || '#d8a64f'} />
                <path d="M13 13 Q20 7 27 13" fill={profile.outfit?.hat || '#4f3b28'} />
              </svg>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-display font-bold truncate">{profile.name}</span>
                  <span className="font-mono-tabular text-[10px] text-[#e6c37a] shrink-0">Lv {profile.level}</span>
                </div>
                <p className="text-[10px] text-[#b8a382] truncate">
                  {getRankTitle(profile.level)} · {mode === 'free_roam' ? 'Free Roam' : 'Adventure'}
                </p>
                <div className="mt-1 h-1 rounded bg-black/50 overflow-hidden">
                  <div className="h-full bg-[#d8a64f]" style={{ width: `${xpPct}%` }} />
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[9px] text-[#9e8a6c]">
                  <span>Rep {totalRep}</span>
                  <span>Slot {activeSlot} · {lastSavedText}</span>
                </div>
              </div>
            </button>
          )}

          {/* LEFT-SIDE: Collapsible Quest Tracker */}
          {config.sections.questTracker && (
            <div className={`pointer-events-auto rounded-lg border shadow-md overflow-hidden ${glassCls}`}>
              <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/10">
                <button onClick={() => setQuestOpen((v) => !v)} className="flex items-center gap-1 font-semibold text-[#e6c37a] text-[11px] cursor-pointer">
                  {questOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  Active Quest
                </button>
                <button
                  onClick={() => setQuestIdx((i) => i + 1)}
                  className="text-[10px] text-[#b8a382] hover:text-[#f5ecd9] cursor-pointer"
                  title="Switch active quest"
                >
                  Next
                </button>
              </div>
              {questOpen && (
                <div className="px-2.5 py-2 space-y-1">
                  <p className="font-semibold text-[11px] text-[#f5ecd9]">{currentQuest.title}</p>
                  <p className="text-[10px] text-[#b8a382] leading-snug">{currentQuest.description}</p>
                  <div className="flex items-center justify-between text-[10px] font-mono-tabular">
                    <span className="text-[#e6c37a]">{questProg}/{currentQuest.target}</span>
                    <span className="text-[#2ea89c]">{questDest.label} · {questDist}m</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Dynamic alerts: Exact Backpack Slots, Weather/Sandstorm, Boss, Storm Event */}
          <div className={`rounded-md border border-[#d8a64f]/45 px-2.5 py-1 text-[11px] text-[#e6c37a] font-mono-tabular inline-block ${glassCls}`}>
            Pack: {profile.inventory.length}/{getBackpackSlotLimit(profile.backpackTier)} slots
          </div>

          {config.sections.modeHints && hud.weather !== 'clear' && (
            <div className={`rounded-md border border-[#38bdf8]/45 px-2.5 py-1 text-[11px] text-[#7dd3fc] flex items-center gap-1.5 ${glassCls}`}>
              <Wind className="w-3.5 h-3.5" />
              <span className="capitalize">{hud.weather}</span>
            </div>
          )}

          {hud.bossAlert && (
            <div className="rounded-md bg-[#2a1412]/94 border border-[#ef4444] px-2.5 py-1.5 text-[11px] text-[#fecaca] space-y-1">
              <div className="flex justify-between gap-2 font-semibold">
                <span>{hud.bossAlert.name} (P{hud.bossAlert.phase})</span>
                <span className="font-mono-tabular">{hud.bossAlert.hp}/{hud.bossAlert.maxHp}</span>
              </div>
              <div className="h-1.5 bg-black/50 rounded overflow-hidden">
                <div className="h-full bg-[#ef4444]" style={{ width: `${(hud.bossAlert.hp / hud.bossAlert.maxHp) * 100}%` }} />
              </div>
            </div>
          )}

          {stormEvent.active && !stormEvent.soldOut && (
            <button
              onClick={() => onOpenModal('storm')}
              className="pointer-events-auto w-full text-left rounded-md bg-[#0f172a]/92 border border-[#38bdf8]/70 px-2.5 py-1.5 text-[11px] text-[#7dd3fc] flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Storm Breaker · {stormDist}m</span>
            </button>
          )}

          {activeRaids.length > 0 && (
            <button
              onClick={() => onOpenModal('base')}
              className="pointer-events-auto w-full text-left rounded-md bg-[#2a1412]/94 border border-[#d94a38] px-2.5 py-1.5 text-[11px] text-[#ffb4a8] space-y-1 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 font-semibold"><ShieldAlert className="w-3.5 h-3.5" /> RAID: {activeRaids[0].baseName}</span>
                <span className="font-mono-tabular">{Math.round(activeRaids[0].breachProgress * 100)}%</span>
              </div>
              <div className="h-1.5 bg-black/40 rounded overflow-hidden">
                <div className="h-full bg-[#38bdf8]" style={{ width: `${activeRaids[0].breachProgress * 100}%` }} />
              </div>
            </button>
          )}
        </div>

        {/* TOP-CENTRE: Slim Horizontal AAA Compass Ribbon */}
        {config.sections.compass && (
          <div className={`hidden sm:flex flex-col items-center gap-0.5 rounded-lg border px-2 py-1 shadow-md ${glassCls}`}>
            <div className="relative w-72 h-5 overflow-hidden">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#d8a64f]/80" />
              {COMPASS_LABELS.map((c) => {
                const diff = angleDiff(c.deg);
                if (Math.abs(diff) > 85) return null;
                const leftPct = 50 + (diff / 90) * 50;
                return (
                  <span
                    key={c.label}
                    className={`absolute top-0.5 -translate-x-1/2 text-[10px] font-display font-bold ${c.label === 'N' ? 'text-[#e6b44c]' : 'text-[#d9c8aa]'}`}
                    style={{ left: `${leftPct}%` }}
                  >
                    {c.label}
                  </span>
                );
              })}
              {compassMarkers.map((m) => {
                const diff = angleDiff(m.deg);
                if (Math.abs(diff) > 85) return null;
                const leftPct = 50 + (diff / 90) * 50;
                return (
                  <span
                    key={m.id}
                    className="absolute bottom-0 -translate-x-1/2 text-[9px] font-bold"
                    style={{ left: `${leftPct}%`, color: m.color }}
                  >
                    {m.label}
                  </span>
                );
              })}
            </div>
            <div className="flex items-center gap-2 text-[10px] text-[#b8a382]">
              <Compass className="w-3 h-3 text-[#d8a64f]" />
              <span className="font-mono-tabular text-[#f5ecd9]">{Math.round(headingDeg)}°</span>
              <span>·</span>
              <span>{hud.regionName}</span>
              <span>·</span>
              {isFreeRoam ? (
                <span className="text-[#2ea89c]">Single Player · Free Roam</span>
              ) : (
                <>
                  <span className="text-[#2ea89c]">{players.length} Online</span>
                  {expeditionRoom && <span className="text-[#7be3ff]">· Room {expeditionRoom.code}</span>}
                </>
              )}
            </div>
          </div>
        )}

        {/* TOP-RIGHT: Currency, Notifications & Social Indicators */}
        {config.sections.currency && (
          <div className="pointer-events-auto relative flex flex-col items-end gap-1.5">
            <div className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 shadow-md ${glassCls}`}>
              <span className="font-mono-tabular font-semibold text-[#e6b44c]">${profile.gold.toLocaleString()}</span>
              <span className="text-white/20">|</span>
              <span className="font-mono-tabular text-[#7be3ff]">{profile.goldIngots} Ingot</span>
              <span className="text-white/20">|</span>
              {(() => {
                const dt01 = ((hud.dayTime01 ?? 0.35) % 1 + 1) % 1;
                const totalMins = Math.floor(dt01 * 1440);
                const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
                const mm = String(totalMins % 60).padStart(2, '0');
                const h = totalMins / 60;
                const phaseLabel =
                  h >= 4 && h < 5 ? 'Dawn'
                    : h >= 5 && h < 7 ? 'Sunrise'
                      : h >= 7 && h < 11 ? 'Morning'
                        : h >= 11 && h < 15 ? 'Midday'
                          : h >= 15 && h < 17 ? 'Afternoon'
                            : h >= 17 && h < 19 ? 'Sunset'
                              : h >= 19 && h < 22 ? 'Twilight'
                                : 'Night';
                const tempC = hud.temperatureC ?? 28;
                const tempCol = tempC >= 36 ? 'text-[#fb923c]' : tempC <= 12 ? 'text-[#7dd3fc]' : 'text-[#e6d6b8]';
                return (
                  <div className="hidden md:flex items-center gap-1.5 text-[10px] font-mono-tabular">
                    {hud.isNight ? <Moon className="w-3.5 h-3.5 text-[#9ab8e6]" /> : <Sun className="w-3.5 h-3.5 text-[#fbbf24]" />}
                    <span className="text-[#f5ecd9] font-semibold">{hh}:{mm}</span>
                    <span className="text-[#b8a382]">{phaseLabel}</span>
                    <span className="text-white/20">|</span>
                    <Thermometer className={`w-3 h-3 ${tempCol}`} />
                    <span className={tempCol}>{tempC}°C</span>
                    <span className="text-white/20">|</span>
                  </div>
                );
              })()}
              {!isFreeRoam && (
                <button onClick={onOpenLobby} className="relative p-1 rounded hover:bg-white/10 cursor-pointer" title="Multiplayer Expeditions">
                  <Users className="w-3.5 h-3.5 text-[#2ea89c]" />
                </button>
              )}
              <button
                onClick={() => {
                  setShowNotifDrawer((v) => !v);
                  onMarkNotificationsRead();
                }}
                className="relative p-1 rounded hover:bg-white/10 cursor-pointer"
                title="Notification History"
              >
                <Bell className="w-3.5 h-3.5 text-[#f5ecd9]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[13px] h-[13px] rounded-full bg-[#d8a64f] text-[#14100c] text-[8px] font-bold flex items-center justify-center px-0.5">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button onClick={onOpenExpansion} className="relative p-1 rounded hover:bg-white/10 cursor-pointer" title="Auction & Mail">
                <Mail className="w-3.5 h-3.5 text-[#d9c8aa]" />
              </button>
              <button onClick={onOpenHudCustomize} className="p-1 rounded hover:bg-white/10 cursor-pointer" title="HUD Customization">
                <Sliders className="w-3.5 h-3.5 text-[#e6c37a]" />
              </button>
              <button onClick={onToggleMute} className="p-1 rounded hover:bg-white/10 cursor-pointer" title="Toggle Audio">
                {muted ? <VolumeX className="w-3.5 h-3.5 text-[#b8a382]" /> : <Volume2 className="w-3.5 h-3.5 text-[#f5ecd9]" />}
              </button>
            </div>

            {/* Notification History Drawer */}
            {showNotifDrawer && (
              <div className={`w-72 max-h-64 overflow-y-auto rounded-lg border p-2.5 shadow-2xl space-y-1.5 ${glassCls}`}>
                <div className="flex items-center justify-between border-b border-white/10 pb-1">
                  <span className="font-semibold text-[11px] text-[#e6c37a]">Notification History</span>
                  <button onClick={() => setShowNotifDrawer(false)} className="text-[10px] text-[#b8a382] cursor-pointer">Close</button>
                </div>
                {history.length === 0 ? (
                  <p className="text-[10px] text-[#9e8a6c]">No notifications yet.</p>
                ) : (
                  history.map((n) => (
                    <div key={n.id} className="rounded bg-black/30 px-2 py-1.5 text-[10px]">
                      <p className="font-semibold" style={{ color: n.color ?? '#f5ecd9' }}>{n.title}</p>
                      <p className="text-[#d9c8aa]">{n.body}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── CENTRE: Crosshair, Dig Progress, Placement & Contextual Prompt ─── */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div className="w-1.5 h-1.5 rounded-full border border-[#f5ecd9]/75 bg-black/30" />
        {hud.digProgress > 0 && (
          <div className="mt-4 w-48 h-2 rounded bg-black/65 border border-[#d8a64f]/55 overflow-hidden">
            <div className="h-full bg-[#d8a64f]" style={{ width: `${hud.digProgress * 100}%` }} />
          </div>
        )}
        {placingLabel && (
          <div className={`mt-4 rounded-md px-3 py-1.5 text-xs font-semibold border ${hud.placementValid ? 'bg-[#142618]/92 border-[#22c55e] text-[#86efac]' : 'bg-[#2a1412]/92 border-[#ef4444] text-[#fca5a5]'}`}>
            {placingLabel} · {hud.placementReason} · {hud.placementValid ? 'LMB Place · Q/E Rotate · R Tilt · G Snap · Wheel Angle · RMB Cancel' : 'Blocked'}
          </div>
        )}
        {!placingLabel && hud.prompt && (
          <div className={`pointer-events-auto mt-5 rounded-lg border border-[#d8a64f]/55 px-4 py-2 text-center shadow-lg ${glassCls}`}>
            <button onClick={() => hud.prompt?.action()} className="font-semibold text-xs text-[#f5ecd9] hover:text-[#d8a64f] cursor-pointer">
              {hud.prompt.label}
            </button>
            {hud.prompt.sublabel && <p className="text-[10px] text-[#b8a382]">{hud.prompt.sublabel}</p>}
          </div>
        )}
        {hud.scannerText && activeTool === 'scanner' && (
          <p className="mt-2 text-xs text-[#38bdf8] bg-[#14100c]/88 px-2.5 py-1 rounded">{hud.scannerText}</p>
        )}
        {hud.pirateAlert && (
          <div className="mt-3 rounded bg-[#2a1412]/92 border border-[#d94a38] px-3 py-1 text-xs text-[#ffb4a8]">
            Pirate Raider ({Math.round(hud.pirateAlert.dist)}m) · HP {hud.pirateAlert.hp}/{hud.pirateAlert.maxHp}
          </div>
        )}
      </div>

      {/* ── RIGHT-SIDE TEMPORARY TOAST STACK ──────────────────────────────── */}
      {config.sections.notifications && notes.length > 0 && (
        <div className="fixed right-4 top-20 z-20 flex flex-col gap-1.5 max-w-[260px] pointer-events-none">
          {notes.map((n) => (
            <div
              key={n.id}
              className="rounded-lg bg-[#16110d]/95 border px-3 py-2 shadow-lg text-xs"
              style={{ borderColor: n.color ?? 'rgba(216,166,79,0.45)' }}
            >
              <p className="font-semibold" style={{ color: n.color ?? '#f5ecd9' }}>{n.title}</p>
              <p className="text-[#d9c8aa] text-[10px] mt-0.5">{n.body}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── BOTTOM ROW: Status Bars + 8-Slot Hotbar + Minimap ─────────────── */}
      <div className="flex flex-nowrap items-end justify-between gap-2 min-w-0 max-w-full">
        {/* BOTTOM-LEFT: Compact 4 Status Indicators */}
        {config.sections.statusBars ? (
          <div className={`pointer-events-auto shrink-0 rounded-lg border px-2 py-1.5 sm:px-2.5 sm:py-2 space-y-1.5 w-[132px] sm:w-[162px] ${glassCls}`}>
            {statusItems.map((s) => {
              const showNum = !config.hideNormalStatusText || s.warn || statusHover === s.key;
              return (
                <div
                  key={s.key}
                  onMouseEnter={() => setStatusHover(s.key)}
                  onMouseLeave={() => setStatusHover(null)}
                  onClick={() => setStatusHover(statusHover === s.key ? null : s.key)}
                  className="flex items-center gap-2 cursor-pointer"
                  title={`${s.label}: ${s.value}%`}
                >
                  <span style={{ color: s.color }} className="shrink-0 flex items-center gap-0.5">
                    {config.accessibility.colorblindMode && <span className="text-[9px] font-bold">{s.symbol}</span>}
                    {s.icon}
                  </span>
                  <div className="flex-1 h-1.5 rounded bg-black/55 overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${Math.max(0, Math.min(100, s.value))}%`,
                        backgroundColor: s.warn ? '#ef4444' : s.color,
                      }}
                    />
                  </div>
                  {showNum && <span className={`w-7 text-right font-mono-tabular text-[10px] ${s.warn ? 'text-[#fca5a5] font-bold' : 'text-[#d9c8aa]'}`}>{s.value}</span>}
                </div>
              );
            })}
            <div className="flex items-center justify-between text-[10px] text-[#2ea89c] pt-0.5 border-t border-white/10">
              <span className="flex items-center gap-1"><Zap className="w-3 h-3" /> TP {Math.round(profile.teleportEnergy)}%</span>
              {hud.mounted && <span className="text-[#e6c37a]">Mounted Gen {profile.mountGeneration ?? 1}</span>}
            </div>
          </div>
        ) : <div />}

        {/* BOTTOM-CENTRE: Redesigned AAA Expedition Equipment Hotbar & Navigation Bar */}
        {config.sections.hotbar && (() => {
          const renderToolSvg = (id: string, selected: boolean) => {
            const accent = selected ? '#f2c86b' : '#c7ab7c';
            switch (id) {
              case 'shovel':
                return (
                  <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none">
                    <path d="M18 4L22 8L19.5 10.5L15.5 6.5L18 4Z" stroke="#6f5339" strokeWidth="1.8" fill="#8b5f3c" />
                    <path d="M17.5 8.5L11 15" stroke="#a67346" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M12.5 14L14 15.5L10.5 21.5C9 23.5 5 22.5 6.5 19.5L12.5 14Z" fill="#9ea7b0" stroke="#535c66" strokeWidth="1.2" />
                    <path d="M7.8 21.2L9.6 19.6" stroke="#c49b5c" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                );
              case 'brush':
                return (
                  <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none">
                    <path d="M19.5 4.5C21 3 23.5 5.5 22 7L15 14L12.5 11.5L19.5 4.5Z" fill="#8f5d38" stroke="#4f321c" strokeWidth="1.1" />
                    <rect x="9.2" y="12.2" width="6.2" height="3.2" rx="0.6" transform="rotate(45 12.3 13.8)" fill="#bcc4cc" stroke="#525860" strokeWidth="1" />
                    <path d="M10.5 15L13 17.5L8 23.5L4.5 20L10.5 15Z" fill="#d9b677" stroke="#96743c" strokeWidth="1.1" />
                    <path d="M9.5 17.2L6.5 20.8M11 18.7L8 22.3" stroke="#96743c" strokeWidth="0.9" />
                  </svg>
                );
              case 'detector':
                return (
                  <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none">
                    <rect x="13" y="4.5" width="7" height="4.8" rx="1" fill="#182b27" stroke="#4fb3a4" strokeWidth="1.2" />
                    <path d="M14.5 6.9H18.5" stroke="#5eead4" strokeWidth="1.2" strokeLinecap="round" />
                    <path d="M16 9.5L10.5 19" stroke="#a6b0ba" strokeWidth="2.2" strokeLinecap="round" />
                    <ellipse cx="9.2" cy="21" rx="5.5" ry="2.6" fill="#2c2926" stroke={accent} strokeWidth="1.4" />
                    <ellipse cx="9.2" cy="21" rx="2.6" ry="1.1" fill="#14110e" />
                  </svg>
                );
              case 'scanner':
                return (
                  <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none">
                    <rect x="7" y="5" width="13" height="17" rx="2.2" fill="#1e2733" stroke="#5b6d80" strokeWidth="1.4" />
                    <rect x="9" y="7.5" width="9" height="7" rx="1" fill="#0b2033" stroke="#38bdf8" strokeWidth="1.1" />
                    <circle cx="13.5" cy="11" r="2.2" stroke="#38bdf8" strokeWidth="1" />
                    <circle cx="14.2" cy="10.2" r="0.9" fill="#f59e0b" />
                    <path d="M18.5 5.2L20.5 2.5" stroke="#9aa5b0" strokeWidth="1.6" strokeLinecap="round" />
                    <circle cx="10.5" cy="18" r="1" fill="#9aa5b0" />
                    <circle cx="13.5" cy="18" r="1" fill="#e6b44c" />
                    <circle cx="16.5" cy="18" r="1" fill="#34d399" />
                  </svg>
                );
              case 'hammer':
                return (
                  <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none">
                    <path d="M14 11V23.5" stroke="#8c5c36" strokeWidth="3.2" strokeLinecap="round" />
                    <rect x="7" y="5.5" width="14" height="6.2" rx="1.2" fill="#5b636b" stroke="#2c3138" strokeWidth="1.2" />
                    <rect x="12.2" y="10.5" width="3.6" height="2.4" fill="#c49642" />
                  </svg>
                );
              case 'watering_can':
                return (
                  <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none">
                    <rect x="10" y="12" width="10" height="10" rx="1.6" fill="#b86842" stroke="#6e351c" strokeWidth="1.2" />
                    <path d="M11 12C11 7.5 19 7.5 19 12" stroke="#c49642" strokeWidth="1.8" />
                    <path d="M10 17L4.5 12" stroke="#b86842" strokeWidth="2.4" strokeLinecap="round" />
                    <circle cx="4" cy="11.5" r="2" fill="#d8a64f" />
                  </svg>
                );
              case 'saber':
                return (
                  <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none">
                    <path d="M21.5 4.5C18.5 9.5 14.5 14 10 17.5L12 19.5C16.5 16 20 11 22.8 5.2L21.5 4.5Z" fill="#cfd6dd" stroke="#5c6670" strokeWidth="1.1" />
                    <path d="M8.5 16L13 20.5" stroke="#d8a64f" strokeWidth="2.2" strokeLinecap="round" />
                    <path d="M10 19L6 23" stroke="#6b4226" strokeWidth="2.8" strokeLinecap="round" />
                  </svg>
                );
              case 'storm_breaker':
              default:
                return (
                  <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none">
                    <path d="M14 12.5V24" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" />
                    <rect x="6" y="4.8" width="16" height="8.4" rx="1.6" fill="#2d3a4b" stroke="#38bdf8" strokeWidth="1.3" />
                    <polygon points="14,6.4 16.4,9 14,11.6 11.6,9" fill="#7be3ff" />
                  </svg>
                );
            }
          };

          const CATEGORY_LABELS: Record<string, string> = {
            shovel: 'Spade',
            brush: 'Brush',
            detector: 'Detector',
            scanner: 'Scanner',
            hammer: 'Mallet',
            watering_can: 'Can',
            saber: 'Saber',
            storm_breaker: 'Breaker',
          };

          const toolsList = TOOLS.slice(0, 8);
          const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              const next = toolsList[(idx + 1) % toolsList.length];
              onSelectTool(next.id);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              const prev = toolsList[(idx - 1 + toolsList.length) % toolsList.length];
              onSelectTool(prev.id);
            }
          };
          const navBtnCls =
            'group relative flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#d9c8aa] border border-transparent hover:border-[#d8a64f]/40 hover:bg-[#2a2015]/90 hover:text-[#fff6e3] active:scale-[0.96] transition-all duration-150 whitespace-nowrap cursor-pointer shrink-0';

          return (
            <div className="pointer-events-auto min-w-0 flex-1 max-w-[740px] mx-auto flex flex-col items-center gap-1 rounded-xl border border-[#d8a64f]/50 bg-[#120e09]/92 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.68)]">
              {/* Row 1: Realistic Expedition Equipment Slots */}
              <div
                role="tablist"
                aria-label="Equipment categories"
                className="flex items-center justify-center gap-1 overflow-x-auto desert-scroll max-w-full w-full pb-0.5"
              >
                {toolsList.map((t, idx) => {
                  const locked = t.id === 'storm_breaker' && !profile.hasStormBreaker;
                  const selected = activeTool === t.id;
                  const label = CATEGORY_LABELS[t.id] ?? t.name.split(' ')[0];
                  const upgLv = t.id === 'shovel' ? (profile.digSpeedLevel ?? 1) : 1;
                  const hasBattery = t.id === 'detector' || t.id === 'scanner';
                  const tip = `${t.name} [${idx + 1}] — ${t.description}${locked ? ' (Locked)' : ''}`;
                  return (
                    <button
                      key={t.id}
                      role="tab"
                      aria-selected={selected}
                      onClick={() => onSelectTool(t.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      title={tip}
                      className={`group relative h-[50px] sm:h-[56px] px-1.5 sm:px-2 min-w-[54px] sm:min-w-[66px] rounded-lg border flex flex-col items-center justify-center gap-0.5 shrink-0 cursor-pointer transition-all duration-150 active:scale-[0.96] ${
                        selected
                          ? 'bg-gradient-to-b from-[#4a351b]/95 to-[#241a0f]/95 border-[#f2c86b] text-[#fff6e3] shadow-[0_0_14px_rgba(216,166,79,0.34)] -translate-y-0.5'
                          : locked
                            ? 'bg-[#100c08]/75 border-white/10 text-[#6e6253] hover:border-white/25'
                            : 'bg-gradient-to-b from-[#211911]/90 to-[#140f0a]/92 border-[#d8a64f]/22 text-[#d9c8aa] hover:border-[#d8a64f]/60 hover:text-[#fff6e3]'
                      }`}
                    >
                      <span className="absolute top-1 left-1.5 text-[9px] font-mono-tabular leading-none text-[#b8a382] group-hover:text-[#f2c86b]">
                        {idx + 1}
                      </span>
                      {upgLv > 1 && (
                        <span className="absolute top-1 right-1 text-[8px] font-bold px-1 rounded bg-[#d8a64f]/25 text-[#f5be4f] leading-tight">
                          L{upgLv}
                        </span>
                      )}
                      {locked && (
                        <span className="absolute top-1 right-1 text-[8px] text-[#a37d5c] leading-none">
                          Lock
                        </span>
                      )}
                      <div className={locked ? 'opacity-45' : selected ? 'scale-105 transition-transform' : 'transition-transform group-hover:scale-105'}>
                        {renderToolSvg(t.id, selected)}
                      </div>
                      <span className="font-display text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase leading-none whitespace-nowrap">
                        {label}
                      </span>
                      {/* Subtle battery / durability bar */}
                      <div className="absolute bottom-1 left-2 right-2 h-[2.5px] rounded-full bg-black/60 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: locked ? '0%' : hasBattery ? '92%' : '100%',
                            backgroundColor: selected ? '#38e8d6' : hasBattery ? '#34d399' : '#c49642',
                            opacity: selected ? 1 : 0.65,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Divider */}
              <div className="w-full h-px bg-gradient-to-r from-transparent via-[#d8a64f]/30 to-transparent" />

              {/* Row 2: Balanced Bottom Navigation Bar with Clear Labels, Tooltips & Menu Return */}
              <div className="flex items-center gap-0.5 sm:gap-1 overflow-x-auto desert-scroll max-w-full px-0.5">
                <button onClick={() => onOpenModal('inventory')} className={navBtnCls} title="Inventory (I)">
                  <Backpack className="w-3.5 h-3.5 text-[#e6c37a]" />
                  <span>Inventory</span>
                </button>
                <button onClick={() => onOpenModal('build')} className={navBtnCls} title="Crafting & Build Menu (B)">
                  <Hammer className="w-3.5 h-3.5 text-[#e6c37a]" />
                  <span>Crafting</span>
                </button>
                <button onClick={() => onOpenModal('base')} className={navBtnCls} title="Home Base & Defences (G)">
                  <Home className="w-3.5 h-3.5 text-[#e6c37a]" />
                  <span>Home</span>
                </button>
                <button onClick={() => onOpenModal('farm')} className={navBtnCls} title="Farming & Livestock (F)">
                  <Sprout className="w-3.5 h-3.5 text-[#84cc16]" />
                  <span className="hidden md:inline">Farm</span>
                </button>
                <button onClick={() => onOpenModal('market')} className={navBtnCls} title="Trade Market (T)">
                  <Store className="w-3.5 h-3.5 text-[#e6b44c]" />
                  <span className="hidden md:inline">Market</span>
                </button>
                <button
                  onClick={onOpenExpansion}
                  className="flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold text-[#7be3ff] bg-[#1e5c56]/55 border border-[#36c9bc]/60 hover:bg-[#24736b]/70 hover:text-white active:scale-[0.96] transition-all duration-150 whitespace-nowrap cursor-pointer shrink-0"
                  title="Civilization Hub (H)"
                >
                  <span>Hub (H)</span>
                </button>
                <button onClick={onOpenJournal} className={navBtnCls} title="Field Journal & Book (J)">
                  <BookOpen className="w-3.5 h-3.5 text-[#e6c37a]" />
                  <span>Book</span>
                </button>
                <button
                  onClick={() => (onOpenStorage ? onOpenStorage() : onOpenModal('inventory'))}
                  className={navBtnCls}
                  title="Base Storage & Vault"
                >
                  <Package className="w-3.5 h-3.5 text-[#d8a64f]" />
                  <span>Storage</span>
                </button>
                <button onClick={onOpenSaves} className={navBtnCls} title="Manage Save Slots">
                  <Save className="w-3.5 h-3.5 text-[#6dbf73]" />
                  <span>Slots</span>
                </button>
                <button onClick={onOpenWorldMap} className={navBtnCls} title="Continent Atlas Map (M)">
                  <MapIcon className="w-3.5 h-3.5 text-[#7dd3fc]" />
                  <span>Map</span>
                </button>
                <button onClick={() => onOpenModal('settings')} className={navBtnCls} title="Game Settings (Esc)">
                  <Settings className="w-3.5 h-3.5 text-[#d9c8aa]" />
                  <span>Settings</span>
                </button>
                <button onClick={onQuickSave} className={navBtnCls} title="Quick Save Current Progress">
                  <Save className="w-3.5 h-3.5 text-[#6dbf73]" />
                </button>
                <button onClick={onUnstuck} className={navBtnCls} title="Unstuck Teleport (U)">
                  <LifeBuoy className="w-3.5 h-3.5 text-[#e6c37a]" />
                </button>
                {onBackToMenu && (
                  <button
                    onClick={onBackToMenu}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#fca5a5] bg-[#3b1c17]/70 border border-[#d94a38]/55 hover:bg-[#52241d]/90 hover:text-white active:scale-[0.96] transition-all duration-150 whitespace-nowrap cursor-pointer shrink-0 ml-0.5"
                    title="Save & Return to Main Menu"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Menu</span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* BOTTOM-RIGHT: Compact Circular Minimap */}
        {config.sections.minimap ? (
          <Minimap
            x={hud.x}
            z={hud.z}
            yaw={hud.yaw}
            regionName={hud.regionName}
            players={players}
            myId={profile.id}
            bases={bases}
            nearbyDigSpots={hud.nearbyDigSpots}
            nearbyPirates={hud.nearbyPirates}
            nearbyNpcs={hud.nearbyNpcs}
            nearbyPortals={hud.nearbyPortals}
            nearbyBosses={hud.nearbyBosses}
            stormEvent={stormEvent}
            activeRaids={activeRaids}
            onOpenWorldMap={onOpenWorldMap}
            onSetWaypoint={onSetWaypoint}
            customSize={Math.min(config.minimapSize, typeof window !== 'undefined' && window.innerWidth < 640 ? 116 : 168)}
            questDest={questDest}
            discoveredUndergroundIds={profile.visitedUndergroundIds ?? []}
            discoveredMonumentIds={profile.discoveredLandmarks ?? []}
            opacity={config.opacity}
          />
        ) : <div />}
      </div>
    </div>
  );
};
