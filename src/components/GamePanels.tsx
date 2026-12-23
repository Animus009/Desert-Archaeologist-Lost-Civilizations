import React, { useMemo, useState } from 'react';
import {
  Shield,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
  RotateCw,
  Home,
  ArrowLeft,
  Lock,
  Unlock,
  Eye,
} from 'lucide-react';
import {
  ANIMAL_MAP,
  ANIMALS,
  BACKPACK_TIERS,
  BUILDING_TYPES,
  CONDITION_MAP,
  CONSUMABLES,
  CROP_MAP,
  CROPS,
  PROP_TYPES,
  RARITY_MAP,
  TOOLS,
} from '../shared/catalog';
import {
  DEFAULT_KEY_BINDINGS,
  detectBindingConflicts,
  formatKeyCode,
  KEYBIND_DEFINITIONS,
  type ControlPreferences,
  type KeybindAction,
} from '../shared/keyBindings';
import {
  BUILD_MATERIALS,
  MODULAR_CATEGORIES,
  MODULAR_META_MAP,
  type BuildMaterialId,
} from '../shared/modularBuilding';
import type { CameraSettings, GraphicsQuality } from '../game/WorldEngine';
import {
  detectDeviceCapabilities,
  GRAPHICS_PRESET_DETAILS,
} from '../game/deviceDetection';
import type {
  ArtifactItem,
  FarmPlot,
  OwnedAnimal,
  PlayerBase,
  PlayerProfile,
  PropCategory,
  RaidRecord,
  RemotePlayerSnapshot,
  StormBreakerEventState,
  SundayRaidSchedule,
  TradeOffer,
} from '../shared/types';
import { BackpackSlotGrid } from './BackpackSlotGrid';
import { PreBuiltBasesPanel } from './PreBuiltBasesPanel';
import type { BaseMaterialStyleId, BaseUpgradeId, PlacedPreBuiltBase } from '../shared/baseBlueprints';
import { SETTLEMENTS } from '../shared/worldData';

export type ActiveModalType = null | 'inventory' | 'build' | 'farm' | 'base' | 'market' | 'storm' | 'settings';

interface GamePanelsProps {
  modal: ActiveModalType;
  profile: PlayerProfile;
  players: RemotePlayerSnapshot[];
  bases: PlayerBase[];
  farmPlots: FarmPlot[];
  animals: OwnedAnimal[];
  raidSchedule: SundayRaidSchedule;
  activeRaids: RaidRecord[];
  raidHistory: RaidRecord[];
  stormEvent: StormBreakerEventState;
  tradeOffers: TradeOffer[];
  playerPos: { x: number; z: number };
  onClose: () => void;
  onInspect: (artifact: ArtifactItem) => void;
  onSelectPlacement: (kind: 'building' | 'prop', typeId: string, materialVariant?: string) => void;
  onSend: (type: string, payload?: Record<string, unknown>) => void;
  graphicsQuality: GraphicsQuality;
  onQualityChange: (q: GraphicsQuality) => void;
  cameraSettings: CameraSettings;
  onCameraSettingsChange: (s: CameraSettings) => void;
  controlPrefs: ControlPreferences;
  onControlPrefsChange: (p: ControlPreferences) => void;
  muted: boolean;
  onToggleMute: () => void;
  mobileControls: { enabled: boolean; opacity: number; scale: number };
  onMobileControlsChange: (c: { enabled: boolean; opacity: number; scale: number }) => void;
  isFreeRoam?: boolean;
  placedPreBuiltBases?: PlacedPreBuiltBase[];
  onStartPlaceBlueprint?: (blueprintId: string, materialStyle: BaseMaterialStyleId) => void;
  onUpgradePreBuiltBase?: (baseId: string, upgradeId: BaseUpgradeId) => void;
  onRestylePreBuiltBase?: (baseId: string, materialStyle: BaseMaterialStyleId) => void;
  initialInvTab?: 'pack' | 'vault' | 'trade';
}

const PROP_CATEGORY_LABELS: Array<{ id: PropCategory; label: string }> = [
  { id: 'furniture', label: 'Furniture (20)' },
  { id: 'decorations', label: 'Decorations (20)' },
  { id: 'storage', label: 'Storage (20)' },
  { id: 'workshop', label: 'Workshop (20)' },
  { id: 'kitchen', label: 'Kitchen (20)' },
  { id: 'farming', label: 'Farming (20)' },
  { id: 'animal', label: 'Animal (20)' },
  { id: 'lighting', label: 'Lighting (20)' },
  { id: 'defence_utility', label: 'Defence & Utility (20)' },
  { id: 'outdoor', label: 'Outdoor (20)' },
];

export const GamePanels: React.FC<GamePanelsProps> = ({
  modal,
  profile,
  players,
  bases,
  farmPlots,
  animals,
  raidSchedule,
  activeRaids,
  raidHistory,
  stormEvent,
  tradeOffers,
  playerPos,
  onClose,
  onInspect,
  onSelectPlacement,
  onSend,
  graphicsQuality,
  onQualityChange,
  cameraSettings,
  onCameraSettingsChange,
  controlPrefs,
  onControlPrefsChange,
  muted,
  onToggleMute,
  mobileControls,
  onMobileControlsChange,
  isFreeRoam = false,
  placedPreBuiltBases = [],
  onStartPlaceBlueprint,
  onUpgradePreBuiltBase,
  onRestylePreBuiltBase,
  initialInvTab,
}) => {
  const [buildTab, setBuildTab] = useState<'prebuilt' | 'modular' | 'buildings' | 'props'>('prebuilt');
  const [modularCat, setModularCat] = useState<string>('floors');
  const [selectedMat, setSelectedMat] = useState<BuildMaterialId>('sandstone');
  const [buildFilter, setBuildFilter] = useState<string>('all');
  const [propCat, setPropCat] = useState<PropCategory>('furniture');
  const [settingsTab, setSettingsTab] = useState<'graphics' | 'camera' | 'controls'>('graphics');
  const [rebindingAction, setRebindingAction] = useState<KeybindAction | null>(null);
  const [search, setSearch] = useState('');
  const [baseTab, setBaseTab] = useState<'overview' | 'teleport' | 'defence' | 'raids' | 'access'>('overview');
  const [marketTab, setMarketTab] = useState<'sell' | 'tools' | 'supplies' | 'seeds' | 'animals' | 'bank'>('sell');
  const [invTab, setInvTab] = useState<'pack' | 'vault' | 'trade'>(initialInvTab ?? 'pack');
  const [farmTab, setFarmTab] = useState<'crops' | 'animals'>('crops');
  const [selectedCityId, setSelectedCityId] = useState('city_great_oasis');
  const [baseName, setBaseName] = useState(`${profile.name}'s Oasis Base`);
  const [friendName, setFriendName] = useState('');
  const [tradeTarget, setTradeTarget] = useState('');
  const [tradeGold, setTradeGold] = useState(50);

  React.useEffect(() => {
    if (modal === 'inventory' && initialInvTab) {
      setInvTab(initialInvTab);
    }
  }, [modal, initialInvTab]);

  const deviceInfo = useMemo(() => detectDeviceCapabilities(), []);
  const selectedMatDef = BUILD_MATERIALS.find((m) => m.id === selectedMat) ?? BUILD_MATERIALS[4];
  const conflicts = useMemo(() => detectBindingConflicts(controlPrefs.bindings), [controlPrefs.bindings]);

  const filteredModular = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BUILDING_TYPES.filter((b) => {
      const meta = MODULAR_META_MAP[b.id];
      if (!meta) return false;
      if (!q && meta.uiCategory !== modularCat) return false;
      if (q && !b.name.toLowerCase().includes(q) && !meta.uiCategory.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [modularCat, search]);

  const filteredBuildings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return BUILDING_TYPES.filter((b) => {
      if (buildFilter !== 'all' && b.category !== buildFilter) return false;
      if (q && !b.name.toLowerCase().includes(q) && !b.material.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [buildFilter, search]);

  const filteredProps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PROP_TYPES.filter((p) => {
      if (!q && p.category !== propCat) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [propCat, search]);

  if (!modal) return null;

  const myBase = bases.find((b) => b.id === profile.homeBaseId) ?? null;
  const bp = BACKPACK_TIERS[Math.max(0, profile.backpackTier - 1)];
  const currentWeight = Number(profile.inventory.reduce((a, b) => a + b.weightKg * b.quantity, 0).toFixed(2));
  const city = SETTLEMENTS.find((s) => s.id === selectedCityId) ?? SETTLEMENTS[0];
  const myPlots = farmPlots.filter((f) => f.ownerId === profile.id);
  const myAnimals = animals.filter((a) => a.ownerId === profile.id);
  const seedItems = profile.inventory.filter((i) => i.kind === 'seed');

  const panelHeader = (title: string, subtitle?: string) => (
    <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 shrink-0">
      <div>
        <h2 className="font-display text-lg font-bold text-[#f5ecd9]">{title}</h2>
        {subtitle && <p className="text-xs text-[#b8a382]">{subtitle}</p>}
      </div>
      <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-[#b8a382] hover:text-white">
        <X className="w-5 h-5" />
      </button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl border border-[#d8a64f]/45 bg-[#16110d] shadow-2xl overflow-hidden text-sm">
        {/* INVENTORY */}
        {modal === 'inventory' && (
          <>
            {panelHeader(
              'Expedition Backpack & Vault',
              `${bp.name} · ${currentWeight} / ${bp.maxWeightKg} kg · $${profile.gold.toLocaleString()} · ${profile.goldIngots} Gold Ingots`,
            )}
            <div className="flex items-center gap-1 px-5 pt-3 border-b border-white/10">
              {(['pack', 'vault', 'trade'] as const).map((t) => (
                <button key={t} onClick={() => setInvTab(t)} className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${invTab === t ? 'border-[#d8a64f] text-[#f5ecd9]' : 'border-transparent text-[#b8a382] hover:text-white'}`}>
                  {t === 'pack' ? `Backpack (${profile.inventory.length})` : t === 'vault' ? `Protected Vault (${profile.vault.length})` : `Player Trading (${tradeOffers.length})`}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto desert-scroll p-5">
              {invTab === 'pack' && (
                <BackpackSlotGrid
                  profile={profile}
                  currentWeight={currentWeight}
                  maxWeight={bp.maxWeightKg}
                  onInspect={onInspect}
                  onSend={onSend}
                  onSwitchTab={(t) => setInvTab(t)}
                />
              )}

              {invTab === 'vault' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {profile.vault.length === 0 ? (
                    <p className="text-[#b8a382] text-xs col-span-full">Your armored vault is empty. Store prized artifacts here for safe keeping during raids and pirate encounters.</p>
                  ) : profile.vault.map((it) => (
                    <div key={it.uid} className="rounded-lg border border-[#d8a64f]/30 bg-[#211a12] p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#f5ecd9] truncate">{it.name}</p>
                        <p className="text-[11px] text-[#b8a382]">{RARITY_MAP[it.rarity].name} · ×{it.quantity}</p>
                      </div>
                      <button onClick={() => onSend('vault:transfer', { direction: 'withdraw', itemUid: it.uid })} className="px-2.5 py-1 rounded bg-[#d8a64f] text-[#14100c] text-xs font-semibold shrink-0">
                        Take
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {invTab === 'trade' && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-white/10 bg-[#211a12] p-4 flex flex-wrap items-end gap-3">
                    <div className="flex-1 min-w-[150px]">
                      <label className="text-xs text-[#b8a382]">Online Explorer</label>
                      <select value={tradeTarget} onChange={(e) => setTradeTarget(e.target.value)} className="w-full mt-1 rounded bg-[#14100c] border border-white/15 px-2.5 py-1.5 text-xs text-[#f5ecd9]">
                        <option value="">Select player...</option>
                        {players.filter((pl) => pl.id !== profile.id).map((pl) => (
                          <option key={pl.id} value={pl.id}>{pl.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="w-28">
                      <label className="text-xs text-[#b8a382]">Offer Gold</label>
                      <input type="number" min={0} value={tradeGold} onChange={(e) => setTradeGold(Number(e.target.value))} className="w-full mt-1 rounded bg-[#14100c] border border-white/15 px-2.5 py-1.5 text-xs text-[#f5ecd9]" />
                    </div>
                    <button
                      disabled={!tradeTarget}
                      onClick={() => onSend('trade:create', { toId: tradeTarget, offerGold: tradeGold, requestGold: 0 })}
                      className="px-4 py-1.5 rounded bg-[#2ea89c] text-[#14100c] text-xs font-semibold disabled:opacity-40"
                    >
                      Send Offer
                    </button>
                  </div>
                  {tradeOffers.map((to) => (
                    <div key={to.id} className="rounded-lg border border-white/10 bg-[#211a12] p-3 flex items-center justify-between gap-2 text-xs">
                      <span>{to.fromName} → {to.toName}: Offering {to.offerGold}g {to.offerItemName ? `+ ${to.offerItemName}` : ''}</span>
                      {to.toId === profile.id && (
                        <div className="flex gap-1.5">
                          <button onClick={() => onSend('trade:accept', { tradeId: to.id })} className="px-2.5 py-1 rounded bg-[#6dbf73] text-[#14100c] font-semibold">Accept</button>
                          <button onClick={() => onSend('trade:decline', { tradeId: to.id })} className="px-2.5 py-1 rounded bg-[#d94a38] text-white">Decline</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* BUILD: Modular Triangular Construction + Classic Structures + 200 Unique Base Props */}
        {modal === 'build' && (
          <>
            {panelHeader('Base Architect', `${BUILDING_TYPES.length} modular pieces · 25 Pre-Built Bases · ${PROP_TYPES.length} props · ${isFreeRoam ? 'FREE ROAM ($0)' : `Balance: $${profile.gold.toLocaleString()}`}`)}
            <div className="px-5 pt-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button onClick={() => setBuildTab('prebuilt')} className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${buildTab === 'prebuilt' ? 'bg-[#d8a64f] text-[#14100c]' : 'bg-white/5 text-[#f5ecd9]'}`}>
                  Pre-Built Bases (25)
                </button>
                <button onClick={() => setBuildTab('modular')} className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${buildTab === 'modular' ? 'bg-[#d8a64f] text-[#14100c]' : 'bg-white/5 text-[#f5ecd9]'}`}>
                  Modular &amp; Triangles
                </button>
                <button onClick={() => setBuildTab('buildings')} className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${buildTab === 'buildings' ? 'bg-[#d8a64f] text-[#14100c]' : 'bg-white/5 text-[#f5ecd9]'}`}>
                  All Structures
                </button>
                <button onClick={() => setBuildTab('props')} className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${buildTab === 'props' ? 'bg-[#d8a64f] text-[#14100c]' : 'bg-white/5 text-[#f5ecd9]'}`}>
                  200 Unique Props
                </button>
              </div>
              {buildTab !== 'prebuilt' && (
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pieces or props..."
                  className="rounded bg-[#231b12] border border-[#d8a64f]/30 px-3 py-1.5 text-xs text-[#f5ecd9] w-52 max-w-full"
                />
              )}
            </div>

            {buildTab === 'prebuilt' && (
              <PreBuiltBasesPanel
                isFreeRoam={isFreeRoam}
                playerLevel={profile.level}
                playerGold={profile.gold}
                placedBases={placedPreBuiltBases}
                onStartPlaceBlueprint={(bpId, style) => {
                  onStartPlaceBlueprint?.(bpId, style);
                  onClose();
                }}
                onUpgradeBase={(baseId, upg) => onUpgradePreBuiltBase?.(baseId, upg)}
                onRestyleBase={(baseId, style) => onRestylePreBuiltBase?.(baseId, style)}
              />
            )}

            {buildTab === 'modular' && (
              <>
                <div className="px-5 pt-2 flex items-center gap-1.5 overflow-x-auto pb-1.5 shrink-0 border-b border-white/5">
                  <span className="text-[10px] text-[#b8a382] uppercase tracking-wider shrink-0 mr-1">Material:</span>
                  {BUILD_MATERIALS.map((mat) => (
                    <button
                      key={mat.id}
                      onClick={() => setSelectedMat(mat.id)}
                      className={`px-2 py-1 rounded text-[11px] flex items-center gap-1.5 whitespace-nowrap shrink-0 border ${selectedMat === mat.id ? 'border-[#d8a64f] bg-white/10 text-white font-semibold' : 'border-white/10 bg-[#1e1710] text-[#b8a382]'}`}
                    >
                      <span className="w-2.5 h-2.5 rounded-sm border border-black/40" style={{ backgroundColor: mat.colorHex }} />
                      {mat.name}
                    </button>
                  ))}
                </div>
                <div className="px-5 pt-2 flex items-center gap-1 overflow-x-auto pb-2 shrink-0">
                  {MODULAR_CATEGORIES.map((c) => (
                    <button key={c.id} onClick={() => { setModularCat(c.id); setSearch(''); }} className={`px-2.5 py-1 rounded text-[11px] whitespace-nowrap shrink-0 ${modularCat === c.id && !search ? 'bg-[#2ea89c] text-[#14100c] font-semibold' : 'bg-white/5 text-[#b8a382] hover:text-white'}`}>
                      {c.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {buildTab === 'buildings' && (
              <div className="px-5 pt-2.5 flex items-center gap-1 overflow-x-auto pb-2 shrink-0">
                {['all', 'foundation', 'wall', 'opening', 'roof', 'structure', 'room', 'farm', 'defence', 'utility'].map((cat) => (
                  <button key={cat} onClick={() => setBuildFilter(cat)} className={`px-2.5 py-1 rounded text-[11px] whitespace-nowrap shrink-0 ${buildFilter === cat ? 'bg-[#2ea89c] text-[#14100c] font-semibold' : 'bg-white/5 text-[#b8a382] hover:text-white'}`}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </button>
                ))}
              </div>
            )}

            {buildTab === 'props' && (
              <div className="px-5 pt-2.5 flex items-center gap-1 overflow-x-auto pb-2 shrink-0">
                {PROP_CATEGORY_LABELS.map((c) => (
                  <button key={c.id} onClick={() => { setPropCat(c.id); setSearch(''); }} className={`px-2.5 py-1 rounded text-[11px] whitespace-nowrap shrink-0 ${propCat === c.id && !search ? 'bg-[#2ea89c] text-[#14100c] font-semibold' : 'bg-white/5 text-[#b8a382] hover:text-white'}`}>
                    {c.label}
                  </button>
                ))}
              </div>
            )}

            {buildTab !== 'prebuilt' && (
              <>
                <div className="flex-1 overflow-y-auto desert-scroll p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {buildTab === 'modular'
                    ? filteredModular.map((b) => {
                      const meta = MODULAR_META_MAP[b.id];
                      const cost = isFreeRoam ? 0 : Math.round(b.costGold * selectedMatDef.costMult);
                      const hp = Math.round(b.durability * selectedMatDef.hpMult);
                      return (
                        <button
                          key={b.id}
                          onClick={() => { onSelectPlacement('building', b.id, selectedMat); onClose(); }}
                          className="text-left rounded-lg border border-white/10 hover:border-[#d8a64f] bg-[#211a12] p-3 transition-colors flex items-center gap-3"
                        >
                          <svg viewBox="0 0 60 60" className="w-11 h-11 shrink-0 rounded bg-[#14100c]/80 border border-white/10 p-1">
                            <path d={meta?.svgPath || 'M10 10 H50 V50 H10 Z'} fill={selectedMatDef.colorHex} fillOpacity="0.85" stroke="#f5ecd9" strokeWidth="1.8" />
                          </svg>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between text-[11px] text-[#b8a382]">
                              <span className="truncate">{selectedMatDef.name}</span>
                              <span className={`font-mono-tabular shrink-0 ${isFreeRoam ? 'text-[#66f0df]' : 'text-[#e6b44c]'}`}>{isFreeRoam ? 'FREE' : `$${cost}`}</span>
                            </div>
                            <p className="font-semibold text-[#f5ecd9] mt-0.5 truncate">{b.name}</p>
                            <p className="text-[11px] text-[#b8a382] mt-0.5">{b.width}×{b.depth}×{b.height}m · HP {hp}</p>
                          </div>
                        </button>
                      );
                    })
                    : buildTab === 'buildings'
                      ? filteredBuildings.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => { onSelectPlacement('building', b.id, selectedMat); onClose(); }}
                          className="text-left rounded-lg border border-white/10 hover:border-[#d8a64f] bg-[#211a12] p-3 transition-colors"
                        >
                          <div className="flex items-center justify-between text-[11px] text-[#b8a382]">
                            <span>Tier {b.tier} · {b.material}</span>
                            <span className={`font-mono-tabular ${isFreeRoam ? 'text-[#66f0df]' : 'text-[#e6b44c]'}`}>{isFreeRoam ? 'FREE' : `$${b.costGold}`}</span>
                          </div>
                          <p className="font-semibold text-[#f5ecd9] mt-0.5 truncate">{b.name}</p>
                          <p className="text-[11px] text-[#b8a382] mt-0.5">{b.width}×{b.depth}×{b.height}m · HP {b.durability}</p>
                        </button>
                      ))
                      : filteredProps.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => { onSelectPlacement('prop', p.id); onClose(); }}
                          className="text-left rounded-lg border border-white/10 hover:border-[#2ea89c] bg-[#211a12] p-3 transition-colors"
                        >
                          <div className="flex items-center justify-between text-[11px] text-[#b8a382]">
                            <span>{p.solid ? 'Solid' : 'Decor'}{p.interactive ? ` · ${p.interactive}` : ''}</span>
                            <span className={`font-mono-tabular ${isFreeRoam ? 'text-[#66f0df]' : 'text-[#e6b44c]'}`}>{isFreeRoam ? 'FREE' : `$${p.costGold}`}</span>
                          </div>
                          <p className="font-semibold text-[#f5ecd9] mt-0.5 truncate">{p.name}</p>
                          <p className="text-[11px] text-[#b8a382] mt-0.5">{p.width}×{p.depth}×{p.height}m</p>
                        </button>
                      ))}
                </div>
                <div className="px-5 py-2.5 border-t border-white/10 text-[11px] text-[#b8a382] flex flex-wrap items-center justify-between gap-2">
                  <span>Green = Valid · Red = Blocked · Strict Path Clearance enforced on trails &amp; roads</span>
                  <span className="flex items-center gap-1"><RotateCw className="w-3 h-3" /> Q/R Rotate · T Tilt · G Snap · PgUp/PgDn Height · Wheel Angle</span>
                </div>
              </>
            )}
          </>
        )}

        {/* FARMING & ANIMALS */}
        {modal === 'farm' && (
          <>
            {panelHeader('Homestead Farming & Livestock', `15 crops · 10 domestic species · Persistent server simulation`)}
            <div className="flex items-center gap-1 px-5 pt-3 border-b border-white/10">
              <button onClick={() => setFarmTab('crops')} className={`px-3 py-2 text-xs font-medium border-b-2 ${farmTab === 'crops' ? 'border-[#6dbf73] text-[#f5ecd9]' : 'border-transparent text-[#b8a382]'}`}>
                Farm Plots ({myPlots.length})
              </button>
              <button onClick={() => setFarmTab('animals')} className={`px-3 py-2 text-xs font-medium border-b-2 ${farmTab === 'animals' ? 'border-[#d8a64f] text-[#f5ecd9]' : 'border-transparent text-[#b8a382]'}`}>
                Livestock ({myAnimals.length})
              </button>
            </div>
            <div className="flex-1 overflow-y-auto desert-scroll p-5 space-y-4">
              {farmTab === 'crops' ? (
                <>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs text-[#b8a382]">Prepare soil at your current position ({Math.round(playerPos.x)}, {Math.round(playerPos.z)}). Greenhouses grant +40% growth speed.</p>
                    <button onClick={() => onSend('farm:create_plot', { x: playerPos.x, z: playerPos.z })} className="px-3.5 py-1.5 rounded bg-[#6dbf73] text-[#14100c] font-semibold text-xs">
                      Create Farm Plot Here
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {myPlots.length === 0 ? (
                      <p className="text-xs text-[#b8a382]">No farm plots yet. Move outside the city safe zone and click Create Farm Plot Here.</p>
                    ) : myPlots.map((plot) => {
                      const crop = plot.cropId ? CROP_MAP[plot.cropId] : null;
                      return (
                        <div key={plot.id} className="rounded-lg border border-white/10 bg-[#211a12] p-3.5 space-y-2.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#f5ecd9]">{crop ? crop.name : 'Empty Soil Plot'}{plot.inGreenhouse ? ' (Greenhouse)' : ''}</span>
                            <span className="font-mono-tabular text-[#b8a382]">Stage {plot.stage}/4 ({Math.round(plot.progress * 100)}%)</span>
                          </div>
                          <div className="flex gap-4 text-[11px] text-[#b8a382]">
                            <span>Moisture: <strong className="text-[#38bdf8]">{Math.round(plot.moisture)}%</strong></span>
                            <span>Fertility: <strong className="text-[#6dbf73]">{Math.round(plot.fertility)}%</strong></span>
                          </div>
                          {!plot.cropId ? (
                            <div className="flex flex-wrap gap-1.5">
                              {seedItems.length === 0 ? (
                                <span className="text-[#d94a38]">No seeds — visit City Market → Seeds</span>
                              ) : seedItems.map((sd) => (
                                <button key={sd.uid} onClick={() => onSend('farm:plant', { plotId: plot.id, cropId: sd.refId })} className="px-2 py-1 rounded bg-[#6dbf73]/20 border border-[#6dbf73]/50 text-[#f5ecd9] hover:bg-[#6dbf73]/40">
                                  Plant {sd.name.replace(' Seeds', '')} (×{sd.quantity})
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button onClick={() => onSend('farm:water', { plotId: plot.id })} className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#14100c] font-semibold">Water</button>
                              <button onClick={() => onSend('farm:fertilize', { plotId: plot.id })} className="px-2.5 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold">Fertilize</button>
                              {plot.stage >= 4 && (
                                <button onClick={() => onSend('farm:harvest', { plotId: plot.id })} className="px-2.5 py-1 rounded bg-[#6dbf73] text-[#14100c] font-semibold">Harvest</button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {myAnimals.length === 0 ? (
                      <p className="text-xs text-[#b8a382]">No livestock owned yet. Purchase camels, horses, cows, sheep, or poultry in the Market tab.</p>
                    ) : myAnimals.map((a) => {
                      const def = ANIMAL_MAP[a.speciesId];
                      return (
                        <div key={a.id} className="rounded-lg border border-white/10 bg-[#211a12] p-3.5 text-xs space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="font-semibold text-[#f5ecd9]">{a.name}</span>
                            <span className="font-mono-tabular text-[#6dbf73]">Product {Math.round(a.productReady * 100)}%</span>
                          </div>
                          <div className="flex gap-3 text-[11px] text-[#b8a382]">
                            <span>Hunger {Math.round(a.hunger)}%</span>
                            <span>Water {Math.round(a.water)}%</span>
                            <span>Health {Math.round(a.health)}%</span>
                          </div>
                          <div className="flex gap-1.5 flex-wrap">
                            <button onClick={() => onSend('animal:feed', { animalId: a.id })} className="px-2.5 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold">Feed</button>
                            <button onClick={() => onSend('animal:water', { animalId: a.id })} className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#14100c] font-semibold">Water</button>
                            <button onClick={() => onSend('animal:breed', { animalId: a.id })} className="px-2.5 py-1 rounded bg-white/10 text-[#f5ecd9]">Breed (60g)</button>
                            {a.productReady >= 1 && (
                              <button onClick={() => onSend('animal:collect', { animalId: a.id })} className="px-2.5 py-1 rounded bg-[#6dbf73] text-[#14100c] font-semibold">
                                Collect {def?.productName}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* BASE, TELEPORT, DEFENCE, SUNDAY RAIDS & STORM BREAKER */}
        {modal === 'base' && (
          <>
            {panelHeader('Base Command, Teleport & Sunday Raids', myBase ? `${myBase.name} · Tier ${myBase.tier} Estate` : 'Establish your permanent desert base')}
            <div className="flex items-center gap-1 px-5 pt-3 border-b border-white/10 overflow-x-auto">
              {(['overview', 'teleport', 'defence', 'raids', 'access'] as const).map((t) => (
                <button key={t} onClick={() => setBaseTab(t)} className={`px-3 py-2 text-xs font-medium border-b-2 whitespace-nowrap ${baseTab === t ? 'border-[#d8a64f] text-[#f5ecd9]' : 'border-transparent text-[#b8a382]'}`}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto desert-scroll p-5 space-y-4 text-xs">
              {baseTab === 'overview' && (
                myBase ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-lg bg-[#211a12] border border-white/10 p-3">
                        <span className="text-[#b8a382]">Tier</span>
                        <p className="text-lg font-bold text-[#d8a64f]">Tier {myBase.tier}</p>
                      </div>
                      <div className="rounded-lg bg-[#211a12] border border-white/10 p-3">
                        <span className="text-[#b8a382]">Build Radius</span>
                        <p className="text-lg font-bold text-[#f5ecd9]">{myBase.radius}m</p>
                      </div>
                      <div className="rounded-lg bg-[#211a12] border border-white/10 p-3">
                        <span className="text-[#b8a382]">Location</span>
                        <p className="text-sm font-mono-tabular text-[#f5ecd9]">{Math.round(myBase.x)}, {Math.round(myBase.z)}</p>
                      </div>
                      <div className="rounded-lg bg-[#211a12] border border-white/10 p-3">
                        <span className="text-[#b8a382]">Beginner Shield</span>
                        <p className="text-sm font-semibold text-[#6dbf73]">{Date.now() < myBase.protectedNewbieUntil ? 'Protected' : 'Eligible'}</p>
                      </div>
                    </div>
                    {myBase.tier < 4 && (
                      <button onClick={() => onSend('base:upgrade_tier')} className="px-4 py-2 rounded bg-[#d8a64f] text-[#14100c] font-semibold">
                        Upgrade to Tier {myBase.tier + 1} ({myBase.tier === 1 ? 'Stone Base · 500g' : myBase.tier === 2 ? 'Fortress · 1,500g' : 'Royal Estate · 3,800g'})
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 max-w-md">
                    <p className="text-[#b8a382]">Move outside the Great Oasis safe zone (55m+ from center), then register your permanent home base with a free starter Teleportation Platform.</p>
                    <input value={baseName} onChange={(e) => setBaseName(e.target.value)} className="w-full rounded bg-[#231b12] border border-[#d8a64f]/30 px-3 py-2 text-[#f5ecd9]" />
                    <button onClick={() => onSend('base:claim', { name: baseName, x: playerPos.x, z: playerPos.z })} className="px-4 py-2 rounded bg-[#2ea89c] text-[#14100c] font-semibold">
                      Claim Home Base Here
                    </button>
                  </div>
                )
              )}

              {baseTab === 'teleport' && (
                <div className="space-y-4">
                  <div className="rounded-lg bg-[#211a12] border border-[#38bdf8]/40 p-4 space-y-2">
                    <p className="font-semibold text-[#38bdf8] flex items-center gap-1.5"><Zap className="w-4 h-4" /> Two-Way Teleportation System</p>
                    <p className="text-[#b8a382]">Energy: <strong className="font-mono-tabular text-[#f5ecd9]">{Math.round(profile.teleportEnergy)}%</strong> (20% per jump). Blocked during active combat.</p>
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button onClick={() => onSend('teleport:home')} className="px-4 py-2 rounded bg-[#38bdf8] text-[#14100c] font-semibold flex items-center gap-1.5">
                        <Home className="w-4 h-4" /> Return to Base
                      </button>
                      <button onClick={() => onSend('teleport:return')} className="px-4 py-2 rounded bg-white/10 border border-white/20 text-[#f5ecd9] font-semibold flex items-center gap-1.5">
                        <ArrowLeft className="w-4 h-4" /> Return to Previous Location
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {baseTab === 'defence' && (
                <div className="space-y-3">
                  <p className="text-[#b8a382]">Manage base security alarms, surveillance cameras, and teleport platform access.</p>
                  {myBase && (
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-[#f5ecd9] cursor-pointer">
                        <input type="checkbox" checked={myBase.alarmEnabled} onChange={(e) => onSend('base:settings', { alarmEnabled: e.target.checked })} /> Security Alarm Siren Enabled
                      </label>
                      <label className="flex items-center gap-2 text-[#f5ecd9] cursor-pointer">
                        <input type="checkbox" checked={myBase.camerasEnabled} onChange={(e) => onSend('base:settings', { camerasEnabled: e.target.checked })} /> Surveillance Cameras Active
                      </label>
                      <label className="flex items-center gap-2 text-[#f5ecd9] cursor-pointer">
                        <input type="checkbox" checked={myBase.teleportEnabled} onChange={(e) => onSend('base:settings', { teleportEnabled: e.target.checked })} /> Teleportation Platform Active
                      </label>
                    </div>
                  )}
                </div>
              )}

              {baseTab === 'raids' && (
                <div className="space-y-4">
                  <div className="rounded-lg bg-[#211a12] border border-[#d94a38]/40 p-4 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <p className="font-semibold text-[#f5ecd9] flex items-center gap-1.5"><ShieldAlert className="w-4 h-4 text-[#d94a38]" /> Sunday Raid Event & Storm Breaker Control</p>
                      <span className={`font-semibold ${raidSchedule.forceActive ? 'text-[#d94a38]' : 'text-[#b8a382]'}`}>
                        {raidSchedule.forceActive ? 'WINDOW LIVE' : 'SCHEDULED (Sundays UTC)'}
                      </span>
                    </div>
                    <p className="text-[#b8a382]">Breach duration: {Math.round(raidSchedule.breachDurationSec / 60 * 10) / 10} min · Offline protection: {raidSchedule.offlineProtection ? 'ON' : 'OFF'}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button onClick={() => onSend('raid:schedule_update', { forceActive: !raidSchedule.forceActive })} className="px-3 py-1.5 rounded bg-[#d94a38] text-white font-semibold">
                        {raidSchedule.forceActive ? 'Close Raid Window' : 'Open Sunday Raid Window'}
                      </button>
                      <button onClick={() => onSend('storm:trigger_event')} className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#14100c] font-semibold">
                        Spawn Storm Breaker Merchant Event
                      </button>
                    </div>
                  </div>

                  {activeRaids.length > 0 && (
                    <div className="space-y-2">
                      <p className="font-semibold text-[#d94a38]">Active Breaches ({activeRaids.length})</p>
                      {activeRaids.map((r) => (
                        <div key={r.id} className="rounded-lg border border-[#d94a38]/50 bg-[#2a1816] p-3 space-y-2">
                          <div className="flex justify-between">
                            <strong>{r.baseName} — {r.attackerName} ({r.attackerTeam})</strong>
                            <span className="font-mono-tabular">{Math.round(r.breachProgress * 100)}%</span>
                          </div>
                          <div className="h-2 rounded bg-black/40 overflow-hidden">
                            <div className="h-full bg-[#38bdf8]" style={{ width: `${r.breachProgress * 100}%` }} />
                          </div>
                          <button onClick={() => onSend('raid:defend_cancel', { raidId: r.id })} className="px-2.5 py-1 rounded bg-[#6dbf73] text-[#14100c] font-semibold">
                            Repel & Defend Door
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <p className="font-semibold text-[#f5ecd9]">Raid History ({raidHistory.length})</p>
                    {raidHistory.length === 0 ? (
                      <p className="text-[#b8a382]">No completed raids recorded yet.</p>
                    ) : raidHistory.map((r) => (
                      <div key={r.id} className="flex justify-between border-b border-white/5 py-1.5 text-[#d9c8aa]">
                        <span>{r.baseName} vs {r.attackerName}</span>
                        <span>{r.status.toUpperCase()} · {r.lossesSummary}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {baseTab === 'access' && myBase && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input value={friendName} onChange={(e) => setFriendName(e.target.value)} placeholder="Explorer name" className="rounded bg-[#231b12] border border-white/15 px-3 py-1.5 text-[#f5ecd9]" />
                    <button onClick={() => { onSend('base:settings', { addFriendName: friendName }); setFriendName(''); }} className="px-3 py-1.5 rounded bg-[#2ea89c] text-[#14100c] font-semibold">
                      Grant Access
                    </button>
                  </div>
                  <p className="text-[#b8a382]">Permitted friends: {myBase.permittedIds.length}</p>
                </div>
              )}
            </div>
          </>
        )}

        {/* CITY MARKET & ECONOMY */}
        {modal === 'market' && (
          <>
            {panelHeader(`${city.name} Grand Market`, `Balance: $${profile.gold.toLocaleString()} · Bank: $${profile.bankGold.toLocaleString()} · Specialty: ${city.specialty.toUpperCase()} (×${city.priceMultipliers[city.specialty]})`)}
            <div className="px-5 pt-3 flex items-center justify-between flex-wrap gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(['sell', 'tools', 'supplies', 'seeds', 'animals', 'bank'] as const).map((t) => (
                  <button key={t} onClick={() => setMarketTab(t)} className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap ${marketTab === t ? 'bg-[#d8a64f] text-[#14100c]' : 'bg-white/5 text-[#b8a382]'}`}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>
              <select value={selectedCityId} onChange={(e) => setSelectedCityId(e.target.value)} className="rounded bg-[#231b12] border border-white/15 px-2.5 py-1 text-xs text-[#f5ecd9]">
                {SETTLEMENTS.filter((s) => s.kind === 'imperial_city').slice(0, 12).map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.specialty})</option>
                ))}
              </select>
            </div>
            <div className="flex-1 overflow-y-auto desert-scroll p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {marketTab === 'sell' && profile.inventory.map((it) => {
                const mult = it.artifact ? city.priceMultipliers[it.artifact.category] ?? 1 : 1;
                const unitPrice = Math.round(it.value * mult);
                return (
                  <div key={it.uid} className="rounded-lg border border-white/10 bg-[#211a12] p-3 flex flex-col justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#f5ecd9]">{it.name} ×{it.quantity}</p>
                      <p className="text-[11px]" style={{ color: RARITY_MAP[it.rarity].color }}>{RARITY_MAP[it.rarity].name}{it.artifact ? ` · ${CONDITION_MAP[it.artifact.condition].name}` : ''}</p>
                    </div>
                    <button onClick={() => onSend('market:sell', { itemUid: it.uid, settlementId: city.id })} className="py-1.5 rounded bg-[#d8a64f] text-[#14100c] font-semibold">
                      Sell for {(unitPrice * it.quantity).toLocaleString()}g
                    </button>
                  </div>
                );
              })}

              {marketTab === 'tools' && (
                <>
                  {(() => {
                    const nextBp = BACKPACK_TIERS.find((x) => x.tier === profile.backpackTier + 1);
                    if (!nextBp) return null;
                    return (
                      <div className="rounded-lg border border-[#2ea89c]/45 bg-[#1b2926] p-3 flex flex-col justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#f5ecd9]">{nextBp.name}</p>
                          <p className="text-[11px] text-[#b8a382]">Capacity: {nextBp.maxWeightKg} kg</p>
                        </div>
                        <button onClick={() => onSend('market:buy', { buyType: 'backpack' })} className="py-1.5 rounded bg-[#2ea89c] text-[#14100c] font-semibold">
                          Upgrade ({nextBp.price}g)
                        </button>
                      </div>
                    );
                  })()}
                  {TOOLS.filter((t) => t.price > 0 && t.id !== 'storm_breaker').map((t) => (
                    <div key={t.id} className="rounded-lg border border-white/10 bg-[#211a12] p-3 flex flex-col justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#f5ecd9]">{t.name}</p>
                        <p className="text-[11px] text-[#b8a382]">{t.description}</p>
                      </div>
                      <button onClick={() => onSend('market:buy', { buyType: 'tool', refId: t.id })} className="py-1.5 rounded bg-[#d8a64f] text-[#14100c] font-semibold">
                        Buy ({t.price}g)
                      </button>
                    </div>
                  ))}
                </>
              )}

              {marketTab === 'supplies' && CONSUMABLES.map((c) => (
                <div key={c.id} className="rounded-lg border border-white/10 bg-[#211a12] p-3 flex flex-col justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#f5ecd9]">{c.name}</p>
                    <p className="text-[11px] text-[#b8a382]">+{c.hunger} Hunger · +{c.thirst} Thirst · +{c.health} HP</p>
                  </div>
                  <button onClick={() => onSend('market:buy', { buyType: 'consumable', refId: c.id, qty: 1 })} className="py-1.5 rounded bg-[#d8a64f] text-[#14100c] font-semibold">
                    Buy ({c.price}g)
                  </button>
                </div>
              ))}

              {marketTab === 'seeds' && CROPS.map((cr) => (
                <div key={cr.id} className="rounded-lg border border-white/10 bg-[#211a12] p-3 flex flex-col justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#f5ecd9]">{cr.name} Seeds</p>
                    <p className="text-[11px] text-[#b8a382]">Sell value: {cr.sellPrice}g · {cr.growthSeconds}s grow</p>
                  </div>
                  <button onClick={() => onSend('market:buy', { buyType: 'seed', refId: cr.id, qty: 2 })} className="py-1.5 rounded bg-[#6dbf73] text-[#14100c] font-semibold">
                    Buy ×2 ({cr.seedCost * 2}g)
                  </button>
                </div>
              ))}

              {marketTab === 'animals' && ANIMALS.filter((a) => a.domestic).map((a) => (
                <div key={a.id} className="rounded-lg border border-white/10 bg-[#211a12] p-3 flex flex-col justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#f5ecd9]">{a.name}</p>
                    <p className="text-[11px] text-[#b8a382]">Produces {a.productName} ({a.productValue}g)</p>
                  </div>
                  <button onClick={() => onSend('animal:buy', { speciesId: a.id })} className="py-1.5 rounded bg-[#d8a64f] text-[#14100c] font-semibold">
                    Purchase ({a.costGold}g)
                  </button>
                </div>
              ))}

              {marketTab === 'bank' && (
                <div className="col-span-full max-w-md space-y-3">
                  <p className="text-[#f5ecd9]">Imperial Bank Vault Balance: <strong className="font-mono-tabular text-[#d8a64f]">{profile.bankGold.toLocaleString()} gold</strong></p>
                  <div className="flex gap-2">
                    <button onClick={() => onSend('bank:transfer', { direction: 'deposit', amount: 100 })} className="px-4 py-2 rounded bg-[#2ea89c] text-[#14100c] font-semibold">Deposit 100g</button>
                    <button onClick={() => onSend('bank:transfer', { direction: 'withdraw', amount: 100 })} className="px-4 py-2 rounded bg-[#d8a64f] text-[#14100c] font-semibold">Withdraw 100g</button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* EPIC STORM BREAKER MERCHANT */}
        {modal === 'storm' && (
          <>
            {panelHeader('Travelling Storm Breaker Merchant', 'Single-Stock Server Event · Never Duplicated')}
            <div className="p-6 space-y-4">
              <div className="rounded-xl border border-[#38bdf8]/60 bg-[#0f172a] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#38bdf8] flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> EPIC SIEGE TOOL</p>
                  <h3 className="font-display text-2xl font-bold text-white">Epic Storm Breaker</h3>
                  <p className="text-xs text-slate-300 max-w-md">
                    Dark forged metal with glowing blue energy core and crackling lightning arcs. Breaches reinforced base doors in 5–6 minutes during authorized Sunday Raid events.
                  </p>
                  <p className="text-xs text-[#38bdf8] font-mono-tabular">
                    Price: {stormEvent.priceGold.toLocaleString()} gold + {stormEvent.priceIngots} Gold Ingot · Region: {stormEvent.merchantRegion}
                  </p>
                </div>
                <div className="shrink-0 text-center">
                  {stormEvent.soldOut ? (
                    <div className="px-5 py-3 rounded-lg bg-[#d94a38]/25 border border-[#d94a38] text-[#ffb4a8] font-bold">
                      SOLD OUT<br />
                      <span className="text-[11px] font-normal">Claimed by {stormEvent.buyerName}</span>
                    </div>
                  ) : (
                    <button onClick={() => onSend('storm:purchase')} className="px-5 py-3 rounded-lg bg-[#38bdf8] text-[#0f172a] font-bold hover:bg-[#7dd3fc]">
                      Purchase Sole Unit
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* SETTINGS: Graphics (5 Presets), Camera & Custom Key Bindings */}
        {modal === 'settings' && (
          <>
            {panelHeader('Settings & Controls', 'Graphics Presets, Camera Look & Custom Key Bindings')}
            <div className="px-5 pt-3 flex items-center gap-1 border-b border-white/10 shrink-0">
              {([
                ['graphics', 'Graphics & Audio'],
                ['camera', 'Camera'],
                ['controls', 'Controls & Keys'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => { setSettingsTab(id); setRebindingAction(null); }}
                  className={`px-3.5 py-2 text-xs font-semibold border-b-2 ${settingsTab === id ? 'border-[#d8a64f] text-[#f5ecd9]' : 'border-transparent text-[#b8a382]'}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto desert-scroll p-6 space-y-5 text-xs">
              {settingsTab === 'graphics' && (
                <>
                  <div>
                    <p className="font-semibold text-[#f5ecd9] mb-2">Graphics Preset</p>
                    <div className="flex flex-wrap gap-2">
                      {(['low', 'medium', 'high', 'ultra', 'cinematic'] as const).map((q) => (
                        <button
                          key={q}
                          onClick={() => onQualityChange(q)}
                          className={`px-3.5 py-2 rounded font-semibold capitalize cursor-pointer transition-colors ${graphicsQuality === q ? 'bg-[#d8a64f] text-[#14100c]' : 'bg-white/10 text-[#f5ecd9] hover:bg-white/20'}`}
                        >
                          {GRAPHICS_PRESET_DETAILS[q].label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-[#c7b28f] mt-2">
                      {GRAPHICS_PRESET_DETAILS[graphicsQuality].summary}
                    </p>
                    <div className="mt-2.5 rounded-lg bg-black/35 border border-white/10 px-3 py-2 text-[10px] text-[#b8a382] space-y-0.5">
                      <p className="text-[#e6c37a] font-semibold">Detected Hardware</p>
                      <p>Recommended: <span className="capitalize text-[#f5ecd9]">{deviceInfo.recommendedQuality}</span> · {deviceInfo.cores} CPU threads{deviceInfo.memoryGb ? ` · ${deviceInfo.memoryGb} GB RAM` : ''}</p>
                      <p className="truncate">Renderer: {deviceInfo.gpuRenderer}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between max-w-sm border-t border-white/10 pt-3">
                    <span className="font-semibold text-[#f5ecd9]">Game Audio</span>
                    <button onClick={onToggleMute} className="px-4 py-1.5 rounded bg-white/10 text-[#f5ecd9] cursor-pointer hover:bg-white/20">{muted ? 'Muted' : 'Sound On'}</button>
                  </div>
                  <div className="space-y-2 max-w-sm border-t border-white/10 pt-4">
                    <label className="flex items-center gap-2 text-[#f5ecd9] cursor-pointer">
                      <input type="checkbox" checked={mobileControls.enabled} onChange={(e) => onMobileControlsChange({ ...mobileControls, enabled: e.target.checked })} />
                      Show Mobile Touch Joystick &amp; Buttons
                    </label>
                    <label className="block text-[#b8a382]">
                      Button Size ({Math.round(mobileControls.scale * 100)}%)
                      <input type="range" min={0.75} max={1.35} step={0.05} value={mobileControls.scale} onChange={(e) => onMobileControlsChange({ ...mobileControls, scale: Number(e.target.value) })} className="w-full" />
                    </label>
                    <label className="block text-[#b8a382]">
                      Button Opacity ({Math.round(mobileControls.opacity * 100)}%)
                      <input type="range" min={0.35} max={1} step={0.05} value={mobileControls.opacity} onChange={(e) => onMobileControlsChange({ ...mobileControls, opacity: Number(e.target.value) })} className="w-full" />
                    </label>
                  </div>
                </>
              )}

              {settingsTab === 'camera' && (
                <div className="space-y-4 max-w-md">
                  <div>
                    <p className="font-semibold text-[#f5ecd9] mb-2">View Perspective (Shortcut: V)</p>
                    <div className="flex gap-2">
                      {(['first', 'third'] as const).map((m) => (
                        <button key={m} onClick={() => onCameraSettingsChange({ ...cameraSettings, mode: m })} className={`px-4 py-2 rounded font-semibold ${cameraSettings.mode === m ? 'bg-[#d8a64f] text-[#14100c]' : 'bg-white/10 text-[#f5ecd9]'}`}>
                          {m === 'first' ? 'First Person' : 'Third Person'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block text-[#b8a382]">
                    Mouse Sensitivity ({cameraSettings.sensitivity.toFixed(2)}×)
                    <input type="range" min={0.3} max={2.5} step={0.05} value={cameraSettings.sensitivity} onChange={(e) => onCameraSettingsChange({ ...cameraSettings, sensitivity: Number(e.target.value) })} className="w-full" />
                  </label>
                  <label className="block text-[#b8a382]">
                    Horizontal Sensitivity ({cameraSettings.horizSensitivity.toFixed(2)}×)
                    <input type="range" min={0.3} max={2.0} step={0.05} value={cameraSettings.horizSensitivity} onChange={(e) => onCameraSettingsChange({ ...cameraSettings, horizSensitivity: Number(e.target.value) })} className="w-full" />
                  </label>
                  <label className="block text-[#b8a382]">
                    Vertical Sensitivity ({cameraSettings.vertSensitivity.toFixed(2)}×)
                    <input type="range" min={0.3} max={2.0} step={0.05} value={cameraSettings.vertSensitivity} onChange={(e) => onCameraSettingsChange({ ...cameraSettings, vertSensitivity: Number(e.target.value) })} className="w-full" />
                  </label>
                  <label className="block text-[#b8a382]">
                    Camera Smoothing ({Math.round(cameraSettings.smoothing * 100)}%)
                    <input type="range" min={0} max={0.85} step={0.05} value={cameraSettings.smoothing} onChange={(e) => onCameraSettingsChange({ ...cameraSettings, smoothing: Number(e.target.value) })} className="w-full" />
                  </label>
                  <label className="block text-[#b8a382]">
                    Third-Person Distance ({cameraSettings.distance.toFixed(1)}m)
                    <input type="range" min={2.4} max={8.5} step={0.2} value={cameraSettings.distance} onChange={(e) => onCameraSettingsChange({ ...cameraSettings, distance: Number(e.target.value) })} className="w-full" />
                  </label>
                  <label className="block text-[#b8a382]">
                    Field of View ({Math.round(cameraSettings.fov)}°)
                    <input type="range" min={55} max={100} step={1} value={cameraSettings.fov} onChange={(e) => onCameraSettingsChange({ ...cameraSettings, fov: Number(e.target.value) })} className="w-full" />
                  </label>
                  <label className="flex items-center gap-2 text-[#f5ecd9] cursor-pointer">
                    <input type="checkbox" checked={cameraSettings.invertY} onChange={(e) => onCameraSettingsChange({ ...cameraSettings, invertY: e.target.checked })} />
                    Invert Y-Axis
                  </label>
                </div>
              )}

              {settingsTab === 'controls' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-4">
                      <label className="flex items-center gap-2 text-[#f5ecd9] cursor-pointer">
                        <input type="checkbox" checked={controlPrefs.toggleSprint} onChange={(e) => onControlPrefsChange({ ...controlPrefs, toggleSprint: e.target.checked })} />
                        Toggle Sprint
                      </label>
                      <label className="flex items-center gap-2 text-[#f5ecd9] cursor-pointer">
                        <input type="checkbox" checked={controlPrefs.toggleCrouch} onChange={(e) => onControlPrefsChange({ ...controlPrefs, toggleCrouch: e.target.checked })} />
                        Toggle Crouch
                      </label>
                    </div>
                    <button
                      onClick={() => onControlPrefsChange({ ...controlPrefs, bindings: { ...DEFAULT_KEY_BINDINGS } })}
                      className="px-3 py-1 rounded bg-white/10 hover:bg-white/20 text-[#e6c37a]"
                    >
                      Reset All Defaults
                    </button>
                  </div>

                  {Object.keys(conflicts).length > 0 && (
                    <div className="rounded border border-[#ef4444]/60 bg-[#2a1412] px-3 py-2 text-[#fca5a5]">
                      Duplicate key warning detected in the same mode — consider rebinding highlighted actions.
                    </div>
                  )}

                  {(['Movement', 'Tools & Digging', 'Menus', 'Base Building', 'Utility & Social'] as const).map((group) => (
                    <div key={group} className="space-y-1.5">
                      <p className="font-semibold text-[#e6c37a] border-b border-white/10 pb-1">{group}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {KEYBIND_DEFINITIONS.filter((d) => d.group === group).map((def) => {
                          const code = controlPrefs.bindings[def.action];
                          const scope = group === 'Base Building' ? 'build' : 'play';
                          const hasConflict = Boolean(conflicts[`${scope}:${code}`]);
                          const listening = rebindingAction === def.action;
                          return (
                            <div key={def.action} className={`flex items-center justify-between gap-2 rounded px-2.5 py-1.5 border ${hasConflict ? 'border-[#ef4444]/70 bg-[#2a1412]' : 'border-white/10 bg-[#1e1710]'}`}>
                              <span className="text-[#f5ecd9] truncate">{def.label}</span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => setRebindingAction(listening ? null : def.action)}
                                  onKeyDown={(e) => {
                                    if (!listening) return;
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onControlPrefsChange({
                                      ...controlPrefs,
                                      bindings: { ...controlPrefs.bindings, [def.action]: e.code },
                                    });
                                    setRebindingAction(null);
                                  }}
                                  className={`px-2 py-0.5 rounded font-mono-tabular text-[11px] min-w-[68px] text-center ${listening ? 'bg-[#d8a64f] text-[#14100c] font-bold' : 'bg-white/10 text-[#f5ecd9] hover:bg-white/20'}`}
                                >
                                  {listening ? 'Press key...' : formatKeyCode(code)}
                                </button>
                                <button
                                  onClick={() => onControlPrefsChange({
                                    ...controlPrefs,
                                    bindings: { ...controlPrefs.bindings, [def.action]: def.defaultCode },
                                  })}
                                  className="text-[10px] text-[#b8a382] hover:text-white px-1"
                                  title="Reset binding"
                                >
                                  ↺
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-white/10 pt-4 text-[#b8a382] flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#2ea89c]" />
                <span>Authoritative server persistence active · Collision anti-clipping enforced for all characters &amp; monuments.</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
