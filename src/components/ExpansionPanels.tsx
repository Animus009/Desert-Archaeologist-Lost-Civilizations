import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  CloudRain,
  Compass,
  Landmark,
  ShieldCheck,
  Skull,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  DISCOVERABLE_NPCS,
  getRankTitle,
  GUARDIAN_BOSSES,
  MISSIONS,
  OUTFIT_PRESETS,
  SETTLEMENT_POPULATION_TARGETS,
  TREASURE_MAPS,
  UNDERGROUND_CIVILIZATIONS,
  WEATHER_MODES,
  WORKER_ROLES,
  type WeatherMode,
} from '../shared/expansionData';
import type { ArtifactItem, ExpansionSnapshot, PlayerProfile } from '../shared/types';
import { MASTER_TAB_DEFS, MasterHubTabs, type MasterTabId } from './MasterHubTabs';

type TabId =
  | 'npcs'
  | MasterTabId
  | 'missions'
  | 'world'
  | 'towns'
  | 'auction'
  | 'museum'
  | 'weather'
  | 'character'
  | 'qa';

interface ExpansionPanelsProps {
  open: boolean;
  profile: PlayerProfile;
  expansion: ExpansionSnapshot;
  playerPos: { x: number; z: number };
  onClose: () => void;
  onSend: (type: string, payload?: Record<string, unknown>) => void;
  onInspect: (artifact: ArtifactItem) => void;
  onTakePhoto: () => void;
}

export const ExpansionPanels: React.FC<ExpansionPanelsProps> = ({
  open,
  profile,
  expansion,
  playerPos,
  onClose,
  onSend,
  onInspect,
  onTakePhoto,
}) => {
  const [tab, setTab] = useState<TabId>('npcs');
  const [townName, setTownName] = useState(`${profile.name}'s Haven`);
  const [auctionPrice, setAuctionPrice] = useState(250);
  const [qaResult, setQaResult] = useState<{
    passed: boolean;
    totalChecks: number;
    passedChecks: number;
    buildingTypesTested: number;
    propsTested: number;
    doorPassabilityOk: boolean;
    overlapRejectedOk: boolean;
    terrainContinuityOk: boolean;
    antiStuckOk: boolean;
    issues: string[];
  } | null>(null);
  const [qaLoading, setQaLoading] = useState(false);

  if (!open) return null;

  const metIds = profile.metNpcIds ?? [];
  const rareMet = metIds.filter((id) => id.startsWith('rare_')).length;
  const achIds = profile.achievements ?? [];
  const workers = profile.ownedWorkers ?? [];
  const myTown = expansion.towns.find((t) => t.ownerId === profile.id);
  const museumItems = profile.museumItems ?? [];
  const missionProg = profile.missionProgress ?? {};
  const claimedIds = profile.claimedMissionIds ?? [];
  const foundMaps = profile.foundTreasureMaps ?? [];
  const visitedUg = profile.visitedUndergroundIds ?? [];

  const runQa = async () => {
    setQaLoading(true);
    try {
      const res = await fetch('/api/qa/collision');
      const data = await res.json();
      setQaResult(data);
    } catch {
      setQaResult(null);
    } finally {
      setQaLoading(false);
    }
  };

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'npcs', label: 'NPCs & Legends', icon: <Users className="w-3.5 h-3.5" /> },
    ...MASTER_TAB_DEFS,
    { id: 'missions', label: 'Missions', icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'world', label: 'Underground & Bosses', icon: <Skull className="w-3.5 h-3.5" /> },
    { id: 'towns', label: 'Workers & Towns', icon: <Landmark className="w-3.5 h-3.5" /> },
    { id: 'auction', label: 'Auction', icon: <Store className="w-3.5 h-3.5" /> },
    { id: 'museum', label: 'Museum', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'weather', label: 'Maps & Weather', icon: <CloudRain className="w-3.5 h-3.5" /> },
    { id: 'character', label: 'Style & Ranks', icon: <Award className="w-3.5 h-3.5" /> },
    { id: 'qa', label: 'Collision QA', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl bg-[#18120d] border border-[#d8a64f]/45 shadow-2xl overflow-hidden text-[#f5ecd9]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d8a64f]/25 bg-[#120d09]">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-[#f5ecd9]">
              Civilization Expansion Hub
            </h2>
            <p className="text-[11px] text-[#b8a382]">
              {getRankTitle(profile.level)} · Level {profile.level} · {metIds.length}/{DISCOVERABLE_NPCS.length} NPCs · {rareMet}/6 Rare Legends
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onSend('player:unstuck')}
              className="px-3 py-1.5 rounded-md bg-[#2ea89c]/20 border border-[#2ea89c]/55 text-[#7be3ff] text-xs font-medium hover:bg-[#2ea89c]/30 cursor-pointer"
            >
              Unstuck (U)
            </button>
            <button onClick={onClose} className="p-1.5 rounded-md text-[#b8a382] hover:text-[#f5ecd9] hover:bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-[#d8a64f]/20 bg-[#140f0b] overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === t.id ? 'bg-[#d8a64f] text-[#14100c] font-semibold' : 'text-[#d9c8aa] hover:bg-white/10'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {(tab === 'professions' || tab === 'businesses' || tab === 'arch_lab' || tab === 'landmarks' || tab === 'kingdom' || tab === 'transport') && (
            <MasterHubTabs
              tab={tab}
              profile={profile}
              expansion={expansion}
              playerPos={playerPos}
              onSend={onSend}
              onTakePhoto={onTakePhoto}
            />
          )}
          {tab === 'npcs' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#221a13] border border-[#d8a64f]/25 px-4 py-2.5">
                <span className="text-[#e6c37a] font-semibold">Living World Population</span>
                <span className="text-[#b8a382]">
                  Villages {SETTLEMENT_POPULATION_TARGETS.village.min}–{SETTLEMENT_POPULATION_TARGETS.village.max} · Towns {SETTLEMENT_POPULATION_TARGETS.town.min}–{SETTLEMENT_POPULATION_TARGETS.town.max} · Cities {SETTLEMENT_POPULATION_TARGETS.city.min}–{SETTLEMENT_POPULATION_TARGETS.city.max} · Capitals {SETTLEMENT_POPULATION_TARGETS.capital.min}–{SETTLEMENT_POPULATION_TARGETS.capital.max}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {DISCOVERABLE_NPCS.map((n) => {
                  const met = metIds.includes(n.id);
                  const dist = Math.round(Math.hypot(n.x - playerPos.x, n.z - playerPos.z));
                  return (
                    <div
                      key={n.id}
                      className={`rounded-lg p-3.5 border ${n.rare ? 'bg-[#1c1a26] border-[#7be3ff]/45' : 'bg-[#211912] border-[#d8a64f]/20'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-sm" style={{ color: n.rare ? '#7be3ff' : '#f5ecd9' }}>
                              {n.name}
                            </span>
                            {n.rare && <span className="px-1.5 py-0.5 rounded bg-[#7be3ff]/20 text-[#7be3ff] text-[10px] font-semibold">RARE LEGEND</span>}
                          </div>
                          <p className="text-[#b8a382]">{n.profession} · {n.regionName} · {dist}m away</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${met ? 'bg-[#2ea89c]/25 text-[#7be3ff]' : 'bg-white/10 text-[#b8a382]'}`}>
                          {met ? 'Met' : 'Undiscovered'}
                        </span>
                      </div>
                      <p className="mt-2 text-[#d9c8aa]">{n.backstory}</p>
                      <p className="mt-1 text-[11px] text-[#9e8a6c]">Schedule: {n.schedule} · Coords ({n.x}, {n.z})</p>
                      {n.clue && <p className="mt-1 text-[11px] text-[#e6c37a]">Clue: {n.clue}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'missions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MISSIONS.map((m) => {
                const prog = Math.min(m.target, missionProg[m.id] ?? 0);
                const claimed = claimedIds.includes(m.id);
                const ready = prog >= m.target && !claimed;
                return (
                  <div key={m.id} className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-sm text-[#f5ecd9]">{m.title}</span>
                      <span className="uppercase text-[10px] text-[#e6c37a]">{m.kind}</span>
                    </div>
                    <p className="text-[#d9c8aa]">{m.description}</p>
                    <div className="flex items-center justify-between text-[11px] text-[#b8a382]">
                      <span>Progress: {prog}/{m.target}</span>
                      <span>Reward: {m.rewardGold}g · +{m.rewardXp} XP{m.rewardIngots ? ` · ${m.rewardIngots} Ingot` : ''}</span>
                    </div>
                    <div className="h-1.5 bg-black/40 rounded overflow-hidden">
                      <div className="h-full bg-[#d8a64f]" style={{ width: `${(prog / m.target) * 100}%` }} />
                    </div>
                    {claimed ? (
                      <span className="inline-flex items-center gap-1 text-[#6dbf73]"><CheckCircle2 className="w-3.5 h-3.5" /> Claimed</span>
                    ) : ready ? (
                      <button
                        onClick={() => onSend('mission:claim', { missionId: m.id })}
                        className="px-3 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer"
                      >
                        Claim Reward
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'world' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-sm font-bold text-[#7be3ff] mb-2">Secret Underground Civilizations</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {UNDERGROUND_CIVILIZATIONS.map((u) => {
                    const visited = visitedUg.includes(u.id);
                    const dist = Math.round(Math.hypot(u.entranceX - playerPos.x, u.entranceZ - playerPos.z));
                    return (
                      <div key={u.id} className="rounded-lg bg-[#1a1826] border border-[#818cf8]/35 p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-[#e0e7ff]">{u.name}</span>
                          <span className="text-[11px] text-[#a5b4fc]">{dist}m · ({u.entranceX}, {u.entranceZ})</span>
                        </div>
                        <p className="text-[#c7d2fe]/85">{u.description}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-[#b8a382]">Relic Tier: {u.rewardRarity.toUpperCase()}</span>
                          <span className={`text-[11px] font-semibold ${visited ? 'text-[#6dbf73]' : 'text-[#818cf8]'}`}>
                            {visited ? 'Explored' : 'Walk to portal & press E'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-bold text-[#ef6b6b] mb-2">Ancient Guardian Bosses</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {GUARDIAN_BOSSES.map((b) => {
                    const live = expansion.bosses.find((lb) => lb.id === b.id);
                    const dist = Math.round(Math.hypot(b.x - playerPos.x, b.z - playerPos.z));
                    const hp = live?.hp ?? b.maxHp;
                    const alive = live ? live.alive : true;
                    return (
                      <div key={b.id} className="rounded-lg bg-[#241614] border border-[#d94a38]/40 p-3.5 space-y-2">
                        <div>
                          <p className="font-bold text-sm text-[#ffd4cc]">{b.name}</p>
                          <p className="text-[11px] text-[#b8a382]">{b.title} · {dist}m ({b.x}, {b.z})</p>
                        </div>
                        <div className="h-2 bg-black/50 rounded overflow-hidden">
                          <div className="h-full bg-[#ef4444]" style={{ width: `${(hp / b.maxHp) * 100}%` }} />
                        </div>
                        <p className="text-[11px] text-[#d9c8aa]">
                          {alive ? `HP ${hp}/${b.maxHp} · Phase ${live?.phase ?? 1}/${b.phases}` : 'Respawning soon...'}
                        </p>
                        <p className="text-[11px] text-[#e6c37a]">Loot: {b.rewardGold}g + {b.rewardIngots} Ingots</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'towns' && (
            <div className="space-y-5">
              <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/30 p-4 space-y-3">
                <h3 className="font-display text-sm font-bold text-[#e6c37a]">Player-Owned Town Charter</h3>
                {myTown ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-base text-[#f5ecd9]">{myTown.name}</p>
                      <p className="text-[#b8a382]">Tier {myTown.tier} · Population {myTown.population} · Coords ({myTown.x}, {myTown.z})</p>
                    </div>
                    {myTown.tier < 4 && (
                      <button
                        onClick={() => onSend('town:upgrade')}
                        className="px-4 py-2 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer"
                      >
                        Expand Town (Tier {myTown.tier + 1})
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={townName}
                      onChange={(e) => setTownName(e.target.value)}
                      className="flex-1 min-w-[180px] rounded bg-[#140f0b] border border-[#d8a64f]/35 px-3 py-1.5 text-xs text-[#f5ecd9]"
                    />
                    <button
                      onClick={() => onSend('town:create', { name: townName })}
                      className="px-4 py-1.5 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer"
                    >
                      Found Town (500g)
                    </button>
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-display text-sm font-bold text-[#f5ecd9] mb-2">Hire NPC Workers ({workers.length} Employed)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {WORKER_ROLES.map((w) => {
                    const count = workers.filter((ow) => ow.role === w.role).length;
                    return (
                      <div key={w.role} className="rounded-lg bg-[#211912] border border-[#d8a64f]/20 p-3 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#f5ecd9]">{w.name}</span>
                            <span className="text-[#2ea89c]">×{count}</span>
                          </div>
                          <p className="text-[11px] text-[#b8a382] mt-1">{w.benefit}</p>
                        </div>
                        <button
                          onClick={() => onSend('worker:hire', { role: w.role })}
                          className="w-full py-1.5 rounded bg-[#d8a64f]/20 border border-[#d8a64f]/50 text-[#f5ecd9] hover:bg-[#d8a64f] hover:text-[#14100c] font-semibold cursor-pointer"
                        >
                          Hire ({w.hireCost}g · +{w.goldPerMin}g/m)
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'auction' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2.5">
                <h3 className="font-display font-bold text-sm">List Item from Backpack</h3>
                <div className="flex items-center gap-2">
                  <span className="text-[#b8a382]">Price (g):</span>
                  <input
                    type="number"
                    min={10}
                    value={auctionPrice}
                    onChange={(e) => setAuctionPrice(Math.max(10, Number(e.target.value)))}
                    className="w-28 rounded bg-[#140f0b] border border-[#d8a64f]/35 px-2 py-1 text-[#f5ecd9]"
                  />
                </div>
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {profile.inventory.map((it) => (
                    <div key={it.uid} className="flex items-center justify-between rounded bg-[#16100b] px-2.5 py-1.5">
                      <span className="truncate">{it.name}</span>
                      <button
                        onClick={() => onSend('auction:list', { itemUid: it.uid, priceGold: auctionPrice })}
                        className="px-2.5 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer"
                      >
                        List
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2.5">
                <h3 className="font-display font-bold text-sm">Global Auction Listings ({expansion.auctionListings.length})</h3>
                <div className="space-y-1.5 max-h-72 overflow-y-auto">
                  {expansion.auctionListings.length === 0 && (
                    <p className="text-[#b8a382]">No active listings yet. List an artifact to trade worldwide!</p>
                  )}
                  {expansion.auctionListings.map((l) => (
                    <div key={l.id} className="flex items-center justify-between rounded bg-[#16100b] px-2.5 py-2">
                      <div>
                        <p className="font-semibold text-[#f5ecd9]">{l.item.name}</p>
                        <p className="text-[11px] text-[#b8a382]">Seller: {l.sellerName} · {l.priceGold}g</p>
                      </div>
                      {l.sellerId === profile.id ? (
                        <button onClick={() => onSend('auction:cancel', { listingId: l.id })} className="px-2.5 py-1 rounded bg-white/10 text-[#f5ecd9] cursor-pointer">
                          Cancel
                        </button>
                      ) : (
                        <button onClick={() => onSend('auction:buy', { listingId: l.id })} className="px-2.5 py-1 rounded bg-[#2ea89c] text-[#14100c] font-semibold cursor-pointer">
                          Buy {l.priceGold}g
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'museum' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2.5">
                <h3 className="font-display font-bold text-sm">Exhibit Artifact from Pack</h3>
                {profile.inventory.filter((i) => i.kind === 'artifact').length === 0 && (
                  <p className="text-[#b8a382]">Excavate an artifact first to showcase it in your gallery.</p>
                )}
                {profile.inventory.filter((i) => i.kind === 'artifact').map((it) => (
                  <div key={it.uid} className="flex items-center justify-between rounded bg-[#16100b] px-2.5 py-2">
                    <span className="truncate">{it.name}</span>
                    <div className="flex items-center gap-1.5">
                      {it.artifact && (
                        <button onClick={() => onInspect(it.artifact!)} className="px-2 py-1 rounded bg-white/10 cursor-pointer">3D</button>
                      )}
                      <button onClick={() => onSend('museum:add', { itemUid: it.uid })} className="px-2.5 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer">
                        Exhibit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2.5">
                <h3 className="font-display font-bold text-sm">Your Personal Museum ({museumItems.length})</h3>
                {museumItems.map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded bg-[#16100b] px-2.5 py-2">
                    <div>
                      <p className="font-semibold text-[#e6c37a]">{m.artifact.name}</p>
                      <p className="text-[11px] text-[#b8a382]">{m.plaque}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => onInspect(m.artifact)} className="px-2 py-1 rounded bg-white/10 cursor-pointer">Inspect</button>
                      <button onClick={() => onSend('museum:remove', { museumId: m.id })} className="px-2 py-1 rounded bg-white/10 cursor-pointer">Take</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'weather' && (
            <div className="space-y-4">
              <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-4 space-y-3">
                <h3 className="font-display font-bold text-sm">Dynamic Desert Weather ({expansion.weather.toUpperCase()})</h3>
                <div className="flex flex-wrap gap-2">
                  {WEATHER_MODES.map((w: WeatherMode) => (
                    <button
                      key={w}
                      onClick={() => onSend('weather:set', { weather: w })}
                      className={`px-3.5 py-1.5 rounded-md capitalize font-semibold cursor-pointer ${
                        expansion.weather === w ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-white/10 text-[#f5ecd9] hover:bg-white/20'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {TREASURE_MAPS.map((tm) => {
                  const found = foundMaps.includes(tm.id);
                  const dist = Math.round(Math.hypot(tm.x - playerPos.x, tm.z - playerPos.z));
                  return (
                    <div key={tm.id} className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2">
                      <p className="font-bold text-sm text-[#e6c37a]">{tm.name}</p>
                      <p className="text-[#d9c8aa]">{tm.hint}</p>
                      <p className="text-[11px] text-[#b8a382]">Coords ({tm.x}, {tm.z}) · {dist}m away · {tm.rewardGold}g</p>
                      {found ? (
                        <span className="text-[#6dbf73] font-semibold">Claimed</span>
                      ) : (
                        <button
                          onClick={() => onSend('treasure:claim', { mapId: tm.id })}
                          className="w-full py-1.5 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer"
                        >
                          Dig Cache (within 18m)
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'character' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-4 space-y-3">
                <h3 className="font-display font-bold text-sm">Mount Riding & Outfit Presets</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => onSend('mount:toggle', { species: 'camel' })}
                    className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${profile.mountedSpecies === 'camel' ? 'bg-[#2ea89c] text-[#14100c]' : 'bg-white/10'}`}
                  >
                    {profile.mountedSpecies === 'camel' ? 'Dismount Camel' : 'Ride Camel'}
                  </button>
                  <button
                    onClick={() => onSend('mount:toggle', { species: 'horse' })}
                    className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${profile.mountedSpecies === 'horse' ? 'bg-[#2ea89c] text-[#14100c]' : 'bg-white/10'}`}
                  >
                    {profile.mountedSpecies === 'horse' ? 'Dismount Horse' : 'Ride Horse'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  {OUTFIT_PRESETS.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => onSend('player:customize', { presetId: o.id, robe: o.robe, cloak: o.cloak, hat: o.hat, hair: o.hair, skin: o.skin })}
                      className="flex items-center gap-2 rounded border border-[#d8a64f]/30 bg-[#16100b] p-2 hover:border-[#d8a64f] cursor-pointer"
                    >
                      <span className="w-5 h-5 rounded-full shrink-0" style={{ background: o.robe, border: `2px solid ${o.cloak}` }} />
                      <span className="text-left text-[11px] font-medium">{o.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-4 space-y-2.5">
                <h3 className="font-display font-bold text-sm">Achievements ({achIds.length}/{ACHIEVEMENTS.length}) & Leaderboard</h3>
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {ACHIEVEMENTS.map((a) => (
                    <div key={a.id} className="flex items-center justify-between text-[11px] bg-[#16100b] px-2 py-1 rounded">
                      <span className={achIds.includes(a.id) ? 'text-[#e6c37a] font-semibold' : 'text-[#8b7a62]'}>{a.name}</span>
                      <span>{achIds.includes(a.id) ? 'Unlocked' : 'Locked'}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-white/10 space-y-1">
                  {expansion.leaderboards.slice(0, 5).map((lb, idx) => (
                    <div key={lb.id} className="flex items-center justify-between text-[11px]">
                      <span>{idx + 1}. {lb.name} (Lv {lb.level})</span>
                      <span className="font-mono-tabular text-[#e6c37a]">{lb.xp} XP · {lb.gold.toLocaleString()}g</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'qa' && (
            <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-sm text-[#f5ecd9]">Automated Physics & Collision QA Suite</h3>
                  <p className="text-[11px] text-[#b8a382]">Tests all 70 building types, 200 props, doors (open vs closed), overlap rejection, terrain continuity & anti-stuck recovery.</p>
                </div>
                <button
                  onClick={runQa}
                  disabled={qaLoading}
                  className="px-4 py-2 rounded bg-[#2ea89c] text-[#14100c] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {qaLoading ? 'Running...' : 'Run Collision QA'}
                </button>
              </div>
              {qaResult && (
                <div className="space-y-2 pt-2">
                  <p className={`font-bold text-sm ${qaResult.passed ? 'text-[#6dbf73]' : 'text-[#ef6b6b]'}`}>
                    {qaResult.passed ? 'ALL CHECKS PASSED' : 'ISSUES FOUND'} — {qaResult.passedChecks}/{qaResult.totalChecks}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                    <div className="flex items-center justify-between rounded bg-[#16100b] px-3 py-2">
                      <span className="font-semibold text-[#f5ecd9]">Building Colliders</span>
                      <span className="text-[#6dbf73]">{qaResult.buildingTypesTested}/70 Valid</span>
                    </div>
                    <div className="flex items-center justify-between rounded bg-[#16100b] px-3 py-2">
                      <span className="font-semibold text-[#f5ecd9]">Prop Colliders</span>
                      <span className="text-[#6dbf73]">{qaResult.propsTested}/200 Valid</span>
                    </div>
                    <div className="flex items-center justify-between rounded bg-[#16100b] px-3 py-2">
                      <span className="font-semibold text-[#f5ecd9]">Door Passability (Open vs Closed)</span>
                      <span className={qaResult.doorPassabilityOk ? 'text-[#6dbf73]' : 'text-[#ef6b6b]'}>{qaResult.doorPassabilityOk ? 'PASS' : 'FAIL'}</span>
                    </div>
                    <div className="flex items-center justify-between rounded bg-[#16100b] px-3 py-2">
                      <span className="font-semibold text-[#f5ecd9]">Overlap Rejection</span>
                      <span className={qaResult.overlapRejectedOk ? 'text-[#6dbf73]' : 'text-[#ef6b6b]'}>{qaResult.overlapRejectedOk ? 'PASS' : 'FAIL'}</span>
                    </div>
                    <div className="flex items-center justify-between rounded bg-[#16100b] px-3 py-2">
                      <span className="font-semibold text-[#f5ecd9]">Terrain Continuity</span>
                      <span className={qaResult.terrainContinuityOk ? 'text-[#6dbf73]' : 'text-[#ef6b6b]'}>{qaResult.terrainContinuityOk ? 'PASS' : 'FAIL'}</span>
                    </div>
                    <div className="flex items-center justify-between rounded bg-[#16100b] px-3 py-2">
                      <span className="font-semibold text-[#f5ecd9]">Anti-Stuck Safe Recovery</span>
                      <span className={qaResult.antiStuckOk ? 'text-[#6dbf73]' : 'text-[#ef6b6b]'}>{qaResult.antiStuckOk ? 'PASS' : 'FAIL'}</span>
                    </div>
                  </div>
                  {qaResult.issues.length > 0 && (
                    <div className="rounded bg-[#2a1412] border border-[#ef4444]/45 p-2.5 text-[11px] text-[#fca5a5] space-y-1">
                      {qaResult.issues.map((iss, idx) => <p key={idx}>• {iss}</p>)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
