import React, { useState } from 'react';
import { Camera, Crown, FlaskConical, Globe, Store, Trophy, Users } from 'lucide-react';
import {
  ANCIENT_DNA_NOTES,
  ARCHAEOLOGY_CONTRACTS,
  BUSINESS_TYPES,
  CONDITION_ORDER,
  MASTER_LANDMARKS,
  MOUNT_COAT_COLORS,
  PROFESSIONS,
  PUBLIC_SERVICES,
  SOCIAL_CELEBRATIONS,
  TRANSPORT_MODES,
} from '../shared/masterData';
import type { ExpansionSnapshot, PlayerProfile } from '../shared/types';

export type MasterTabId =
  | 'professions'
  | 'businesses'
  | 'arch_lab'
  | 'landmarks'
  | 'kingdom'
  | 'transport';

interface MasterHubTabsProps {
  tab: MasterTabId;
  profile: PlayerProfile;
  expansion: ExpansionSnapshot;
  playerPos: { x: number; z: number };
  onSend: (type: string, payload?: Record<string, unknown>) => void;
  onTakePhoto: () => void;
}

export const MASTER_TAB_DEFS: Array<{ id: MasterTabId; label: string; icon: React.ReactNode }> = [
  { id: 'professions', label: '12 Professions', icon: <Trophy className="w-3.5 h-3.5" /> },
  { id: 'businesses', label: 'Businesses & Economy', icon: <Store className="w-3.5 h-3.5" /> },
  { id: 'arch_lab', label: 'Arch Lab', icon: <FlaskConical className="w-3.5 h-3.5" /> },
  { id: 'landmarks', label: 'Landmarks & Events', icon: <Globe className="w-3.5 h-3.5" /> },
  { id: 'kingdom', label: 'Kingdom & Guilds', icon: <Crown className="w-3.5 h-3.5" /> },
  { id: 'transport', label: 'Transport & Photos', icon: <Camera className="w-3.5 h-3.5" /> },
];

export const MasterHubTabs: React.FC<MasterHubTabsProps> = ({
  tab,
  profile,
  expansion,
  playerPos,
  onSend,
  onTakePhoto,
}) => {
  const [bizKind, setBizKind] = useState(BUSINESS_TYPES[0].kind);
  const [bizName, setBizName] = useState('');
  const [guildName, setGuildName] = useState('');
  const [guildMotto, setGuildMotto] = useState('Keepers of the Golden Sands');
  const [voteCandidate, setVoteCandidate] = useState(profile.name);

  if (tab === 'professions') {
    const profs = profile.professions ?? {};
    return (
      <div className="space-y-3">
        <div className="rounded-lg bg-[#221a13] border border-[#d8a64f]/25 px-4 py-2.5 flex flex-wrap justify-between gap-2">
          <span className="font-semibold text-[#e6c37a]">12 Playable Professions — Multi-Class Mastery</span>
          <span className="text-[#b8a382]">Train or perform world actions to level every profession.</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {PROFESSIONS.map((p) => {
            const prog = profs[p.id] ?? { level: 1, xp: 0 };
            const need = prog.level * 120;
            return (
              <div key={p.id} className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm" style={{ color: p.accentHex }}>{p.name}</span>
                    <span className="font-mono-tabular text-[11px] text-[#f5ecd9]">Lv {prog.level}</span>
                  </div>
                  <p className="text-[11px] text-[#d9c8aa] mt-1">{p.perk}</p>
                  <div className="mt-2 h-1.5 bg-black/50 rounded overflow-hidden">
                    <div className="h-full" style={{ width: `${Math.min(100, (prog.xp / need) * 100)}%`, backgroundColor: p.accentHex }} />
                  </div>
                  <p className="text-[10px] text-[#9e8a6c] mt-0.5 font-mono-tabular">{prog.xp}/{need} XP</p>
                </div>
                <button
                  onClick={() => onSend('profession:train', { profId: p.id })}
                  className="w-full py-1.5 rounded bg-white/10 hover:bg-[#d8a64f] hover:text-[#14100c] font-semibold cursor-pointer transition-colors"
                >
                  {p.actionLabel} ({p.actionCostGold}g)
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (tab === 'businesses') {
    const trends = expansion.marketTrends ?? {};
    const myBiz = profile.businesses ?? [];
    return (
      <div className="space-y-4">
        <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm text-[#e6c37a]">Live Dynamic Supply & Demand Market</h3>
            <span className="text-[11px] text-[#b8a382]">Simulated Citizens: {expansion.simulatedPopulation ?? 340}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Object.entries(trends).map(([cat, mult]) => (
              <div key={cat} className="rounded bg-[#16100b] px-2.5 py-1.5 flex items-center justify-between">
                <span className="capitalize text-[#d9c8aa]">{cat}</span>
                <span className={`font-mono-tabular font-semibold ${mult >= 1.1 ? 'text-[#6dbf73]' : mult <= 0.92 ? 'text-[#ef6b6b]' : 'text-[#e6c37a]'}`}>
                  {Math.round(mult * 100)}%
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/30 p-3.5 space-y-2.5">
          <h3 className="font-display font-bold text-sm">Establish New Business</h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bizKind}
              onChange={(e) => setBizKind(e.target.value as typeof bizKind)}
              className="rounded bg-[#140f0b] border border-[#d8a64f]/35 px-2.5 py-1.5 text-[#f5ecd9]"
            >
              {BUSINESS_TYPES.map((b) => (
                <option key={b.kind} value={b.kind}>{b.name} ({b.costGold}g · +{b.baseIncomePerMin}g/m)</option>
              ))}
            </select>
            <input
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder="Custom business name..."
              className="flex-1 min-w-[160px] rounded bg-[#140f0b] border border-[#d8a64f]/35 px-2.5 py-1.5 text-[#f5ecd9]"
            />
            <button
              onClick={() => {
                onSend('business:create', { kind: bizKind, name: bizName.trim() || undefined });
                setBizName('');
              }}
              className="px-4 py-1.5 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer"
            >
              Open Business
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {myBiz.length === 0 && <p className="text-[#b8a382]">You do not own any businesses yet. Open a café, hotel, museum, or caravan line above!</p>}
          {myBiz.map((b) => (
            <div key={b.id} className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-display font-bold text-sm text-[#f5ecd9]">{b.name}</p>
                  <p className="text-[11px] text-[#b8a382]">Tier {b.tier} · Staff {b.staffCount} · Rep {b.reputation}/100</p>
                </div>
                <span className="font-mono-tabular text-[#6dbf73] font-semibold">+{Math.round(b.uncollectedGold)}g</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => onSend('business:collect', { bizId: b.id })}
                  className="px-2.5 py-1 rounded bg-[#6dbf73] text-[#14100c] font-semibold cursor-pointer"
                >
                  Collect
                </button>
                <button
                  onClick={() => onSend('business:hire', { bizId: b.id })}
                  className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  Hire Staff (140g)
                </button>
                {b.tier < 5 && (
                  <button
                    onClick={() => onSend('business:upgrade', { bizId: b.id })}
                    className="px-2.5 py-1 rounded bg-[#d8a64f]/25 border border-[#d8a64f]/50 cursor-pointer"
                  >
                    Expand ({260 * b.tier}g)
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'arch_lab') {
    const artifacts = profile.inventory.filter((i) => i.kind === 'artifact' && i.artifact);
    const doneContracts = profile.completedContracts ?? [];
    return (
      <div className="space-y-4">
        <div className="rounded-lg bg-[#211912] border border-[#c084fc]/35 p-3.5 space-y-2.5">
          <h3 className="font-display font-bold text-sm text-[#d8b4fe]">Restoration, Authentication & Translation Lab</h3>
          {artifacts.length === 0 && (
            <p className="text-[#b8a382]">Excavate an artifact at any golden-beam dig mound to restore, authenticate, or translate it.</p>
          )}
          <div className="space-y-2">
            {artifacts.map((it) => {
              const art = it.artifact!;
              const cIdx = CONDITION_ORDER.indexOf(art.condition);
              return (
                <div key={it.uid} className="rounded bg-[#16100b] p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#f5ecd9]">{art.name} <span className="text-[#b8a382] text-[11px]">({art.condition.toUpperCase()} · {it.value}g)</span></p>
                    <p className="text-[10px] text-[#9e8a6c]">
                      {art.authenticated ? 'Authenticated · ' : ''}{art.translated ? 'Translated' : 'Untranslated Script'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {cIdx < CONDITION_ORDER.length - 1 && (
                      <button onClick={() => onSend('artifact:restore', { itemUid: it.uid })} className="px-2.5 py-1 rounded bg-[#c084fc] text-[#14100c] font-semibold cursor-pointer">
                        Restore ({110 + cIdx * 70}g)
                      </button>
                    )}
                    {!art.authenticated && (
                      <button onClick={() => onSend('artifact:authenticate', { itemUid: it.uid })} className="px-2.5 py-1 rounded bg-[#2dd4bf] text-[#14100c] font-semibold cursor-pointer">
                        Authenticate (85g)
                      </button>
                    )}
                    {!art.translated && (
                      <button onClick={() => onSend('artifact:translate', { itemUid: it.uid })} className="px-2.5 py-1 rounded bg-[#e6b44c] text-[#14100c] font-semibold cursor-pointer">
                        Translate (95g)
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2">
            <h3 className="font-display font-bold text-sm text-[#e6c37a]">Archaeology Contracts</h3>
            {ARCHAEOLOGY_CONTRACTS.map((c) => {
              const done = doneContracts.includes(c.id);
              return (
                <div key={c.id} className="rounded bg-[#16100b] p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#f5ecd9]">{c.title}</p>
                    <p className="text-[11px] text-[#b8a382]">{c.description} ({c.rewardGold}g · +{c.rewardXp} XP)</p>
                  </div>
                  {done ? (
                    <span className="text-[#6dbf73] font-semibold text-[11px]">Filed</span>
                  ) : (
                    <button onClick={() => onSend('contract:complete', { contractId: c.id })} className="px-2.5 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer shrink-0">
                      Deliver
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-lg bg-[#1a1824] border border-[#818cf8]/35 p-3.5 space-y-2">
            <h3 className="font-display font-bold text-sm text-[#c7d2fe]">Ancient DNA & Historical Archive</h3>
            {ANCIENT_DNA_NOTES.map((note, idx) => (
              <p key={idx} className="text-[11px] text-[#e0e7ff]/85 bg-black/30 rounded px-2.5 py-1.5">{note}</p>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (tab === 'landmarks') {
    const found = profile.discoveredLandmarks ?? [];
    const ev = expansion.activeWorldEvent;
    return (
      <div className="space-y-4">
        <div className="rounded-lg bg-[#221a13] border border-[#e6b44c]/45 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display font-bold text-sm text-[#e6b44c]">{ev?.title ?? 'Calm Desert Skies'}</p>
            <p className="text-[11px] text-[#d9c8aa]">{ev?.description ?? 'Explore freely across 16 regions.'}</p>
          </div>
          <button
            onClick={() => onSend('event:rotate')}
            className="px-3 py-1.5 rounded bg-[#e6b44c] text-[#14100c] font-semibold cursor-pointer"
          >
            Cycle World Event
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {MASTER_LANDMARKS.map((lm) => {
            const dist = Math.round(Math.hypot(lm.x - playerPos.x, lm.z - playerPos.z));
            const known = found.includes(lm.id);
            return (
              <div key={lm.id} className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display font-bold text-sm" style={{ color: lm.colorHex }}>{lm.name}</p>
                    <p className="text-[11px] text-[#b8a382]">{lm.regionName} · {dist}m ({lm.x}, {lm.z})</p>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${known ? 'bg-[#6dbf73]/20 text-[#6dbf73]' : 'bg-white/10 text-[#b8a382]'}`}>
                    {known ? 'Recorded' : 'Uncharted'}
                  </span>
                </div>
                <p className="text-[#d9c8aa]">{lm.description}</p>
                {known ? (
                  <p className="text-[11px] text-[#e6c37a]">Record: {lm.secretRecord}</p>
                ) : (
                  <button
                    onClick={() => onSend('landmark:discover', { landmarkId: lm.id })}
                    className="px-3 py-1 rounded bg-white/10 hover:bg-[#d8a64f] hover:text-[#14100c] font-semibold cursor-pointer"
                  >
                    Survey Landmark (within 22m)
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (tab === 'kingdom') {
    const myTown = expansion.towns.find((t) => t.ownerId === profile.id);
    const guilds = expansion.guilds ?? [];
    const myGuild = guilds.find((g) => g.id === profile.guildId);
    return (
      <div className="space-y-4">
        <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/30 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm text-[#e6c37a]">Kingdom Governance & Elections</h3>
            {myTown && (
              <span className="text-[11px] text-[#d9c8aa]">
                {myTown.name} · Pop {myTown.population} · Happiness {myTown.happiness ?? 75}% · Mayor: {myTown.mayorName ?? myTown.ownerName}
              </span>
            )}
          </div>
          {!myTown ? (
            <p className="text-[#b8a382]">Found a town inside the Workers & Towns tab to unlock public services, taxes, and elections.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[#b8a382]">Tax Rate ({myTown.taxRate ?? 8}%):</span>
                {[0, 5, 8, 12, 18].map((rate) => (
                  <button key={rate} onClick={() => onSend('kingdom:set_tax', { taxRate: rate })} className="px-2.5 py-1 rounded bg-white/10 hover:bg-[#d8a64f] hover:text-[#14100c] cursor-pointer">
                    {rate}%
                  </button>
                ))}
                <input
                  value={voteCandidate}
                  onChange={(e) => setVoteCandidate(e.target.value)}
                  placeholder="Candidate"
                  className="rounded bg-[#140f0b] border border-[#d8a64f]/35 px-2 py-1 text-[#f5ecd9] w-32"
                />
                <button onClick={() => onSend('kingdom:vote', { townId: myTown.id, candidate: voteCandidate })} className="px-3 py-1 rounded bg-[#2ea89c] text-[#14100c] font-semibold cursor-pointer">
                  Vote Mayor
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {PUBLIC_SERVICES.map((svc) => {
                  const built = (myTown.services ?? []).includes(svc.id);
                  return (
                    <button
                      key={svc.id}
                      disabled={built}
                      onClick={() => onSend('kingdom:invest_service', { serviceId: svc.id })}
                      className={`text-left rounded p-2.5 border ${built ? 'bg-[#1a261c] border-[#6dbf73]/40 text-[#86efac]' : 'bg-[#16100b] border-[#d8a64f]/25 hover:border-[#d8a64f] cursor-pointer'}`}
                    >
                      <p className="font-semibold">{svc.name}</p>
                      <p className="text-[10px] text-[#b8a382]">{built ? 'Constructed' : `${svc.costGold}g · +${svc.popBonus} Pop · +${svc.happinessBonus}% Joy`}</p>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2.5">
            <h3 className="font-display font-bold text-sm flex items-center gap-1.5"><Users className="w-4 h-4 text-[#2ea89c]" /> Player Guilds</h3>
            {myGuild ? (
              <div className="rounded bg-[#16100b] p-3 space-y-2">
                <p className="font-bold text-sm text-[#7be3ff]">{myGuild.name}</p>
                <p className="text-[11px] text-[#b8a382]">{myGuild.motto} · Members {myGuild.memberIds.length} · Treasury {myGuild.treasuryGold}g</p>
                <div className="flex gap-2">
                  <button onClick={() => onSend('guild:donate', { amount: 50 })} className="px-3 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer">Donate 50g</button>
                  <button onClick={() => onSend('guild:leave')} className="px-3 py-1 rounded bg-white/10 cursor-pointer">Leave</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <input value={guildName} onChange={(e) => setGuildName(e.target.value)} placeholder="Guild name" className="flex-1 min-w-[120px] rounded bg-[#140f0b] border border-[#d8a64f]/35 px-2.5 py-1.5 text-[#f5ecd9]" />
                <input value={guildMotto} onChange={(e) => setGuildMotto(e.target.value)} placeholder="Motto" className="flex-1 min-w-[120px] rounded bg-[#140f0b] border border-[#d8a64f]/35 px-2.5 py-1.5 text-[#f5ecd9]" />
                <button onClick={() => onSend('guild:create', { name: guildName, motto: guildMotto })} className="px-3 py-1.5 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer">
                  Found (300g)
                </button>
              </div>
            )}
            <div className="space-y-1">
              {guilds.map((g) => (
                <div key={g.id} className="flex items-center justify-between bg-[#16100b] rounded px-2.5 py-1.5">
                  <span>{g.name} ({g.memberIds.length}) · Score {g.score}</span>
                  {!myGuild && <button onClick={() => onSend('guild:join', { guildId: g.id })} className="px-2 py-0.5 rounded bg-[#2ea89c] text-[#14100c] font-semibold cursor-pointer">Join</button>}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-[#211912] border border-[#f472b6]/35 p-3.5 space-y-2">
            <h3 className="font-display font-bold text-sm text-[#f9a8d4]">Community Celebrations & Festivals</h3>
            {expansion.activeCelebration && (
              <p className="text-[11px] bg-[#2a1724] text-[#fbcfe8] rounded px-2.5 py-1.5">
                Live Now: {expansion.activeCelebration.name} hosted by {expansion.activeCelebration.hostName}!
              </p>
            )}
            {SOCIAL_CELEBRATIONS.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 bg-[#16100b] rounded p-2">
                <div>
                  <p className="font-semibold text-[#f5ecd9]">{c.name}</p>
                  <p className="text-[10px] text-[#b8a382]">{c.desc}</p>
                </div>
                <button onClick={() => onSend('celebration:host', { celebrationId: c.id })} className="px-2.5 py-1 rounded bg-[#f472b6] text-[#14100c] font-semibold cursor-pointer shrink-0">
                  Host ({c.costGold}g)
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Transport, Racing & Wildlife Photography tab
  const ownedTransports = profile.ownedTransports ?? ['camel'];
  const photos = profile.photos ?? [];
  const raceBoard = expansion.raceBoard ?? [];
  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/30 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-sm text-[#7be3ff]">Transport Network & Stables (Gen {profile.mountGeneration ?? 1})</h3>
          <button onClick={() => onSend('transport:breed')} className="px-3 py-1 rounded bg-[#fb923c] text-[#14100c] font-semibold cursor-pointer">
            Breed Faster Mount (280g)
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {TRANSPORT_MODES.map((t) => {
            const owned = ownedTransports.includes(t.id);
            const riding = profile.mountedSpecies === t.id;
            return (
              <div key={t.id} className="rounded bg-[#16100b] border border-white/10 p-2.5 space-y-1.5">
                <p className="font-semibold text-[#f5ecd9]">{t.name} <span className="text-[#2ea89c]">×{t.speedMult}</span></p>
                <p className="text-[10px] text-[#b8a382]">{t.description}</p>
                {owned ? (
                  <button
                    onClick={() => onSend('transport:ride', { modeId: riding ? 'none' : t.id })}
                    className={`w-full py-1 rounded font-semibold cursor-pointer ${riding ? 'bg-[#2ea89c] text-[#14100c]' : 'bg-white/10'}`}
                  >
                    {riding ? 'Active — Dismount' : 'Mount / Board'}
                  </button>
                ) : (
                  <button
                    onClick={() => onSend('transport:buy', { modeId: t.id })}
                    className="w-full py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer"
                  >
                    Acquire ({t.costGold}g)
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[#b8a382]">Coat / Saddle:</span>
          {MOUNT_COAT_COLORS.map((c) => (
            <button
              key={c.id}
              onClick={() => onSend('transport:customize', { color: c.hex })}
              className="w-6 h-6 rounded-full border-2 cursor-pointer"
              style={{ backgroundColor: c.hex, borderColor: profile.mountColor === c.hex ? '#f5ecd9' : 'transparent' }}
              title={c.name}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-lg bg-[#211912] border border-[#38bdf8]/35 p-3.5 space-y-2.5">
          <h3 className="font-display font-bold text-sm text-[#7dd3fc]">Oasis Camel & Horse Racing</h3>
          <div className="flex gap-2">
            {!profile.activeRaceStartAt ? (
              <button onClick={() => onSend('race:start')} className="px-4 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold cursor-pointer">
                Start Timed Sprint
              </button>
            ) : (
              <button onClick={() => onSend('race:finish')} className="px-4 py-1.5 rounded bg-[#6dbf73] text-[#0f172a] font-semibold cursor-pointer">
                Finish Lap & Record Time
              </button>
            )}
          </div>
          <div className="space-y-1">
            {raceBoard.length === 0 && <p className="text-[#b8a382]">No race records yet—start a sprint!</p>}
            {raceBoard.map((r, i) => (
              <div key={i} className="flex justify-between bg-[#16100b] rounded px-2.5 py-1 text-[11px]">
                <span>{i + 1}. {r.playerName} ({r.mount})</span>
                <span className="font-mono-tabular text-[#7dd3fc]">{r.timeSec}s</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm">Wildlife & Archaeological Photos ({photos.length})</h3>
            <button onClick={onTakePhoto} className="px-3 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer">
              Snap Photo (P)
            </button>
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {photos.length === 0 && <p className="text-[#b8a382]">Press P in-world near wildlife, NPCs, or monuments to capture photos for gold & XP.</p>}
            {photos.map((ph) => (
              <div key={ph.id} className="flex justify-between bg-[#16100b] rounded px-2.5 py-1 text-[11px]">
                <span>{ph.subject} ({ph.location})</span>
                <span className="font-mono-tabular text-[#e6c37a]">+{ph.rewardGold}g</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
