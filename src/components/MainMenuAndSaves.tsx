import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Crown,
  Download,
  Globe,
  Play,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  UserX,
  Users,
  X,
} from 'lucide-react';
import {
  deleteSaveSlot,
  exportSaveJson,
  importSaveJson,
  listSaveSlots,
  loadRecentPlayers,
} from '../game/saveManager';
import { UNDERGROUND_CIVILIZATIONS } from '../shared/expansionData';
import type {
  ExpeditionRoomSnapshot,
  GameMode,
  PublicExpeditionSummary,
  SaveSlotSummary,
} from '../shared/hudAndSaveTypes';
import { MASTER_LANDMARKS } from '../shared/masterData';
import type { PlayerProfile } from '../shared/types';

// ── 3-Slot Isolated Save Manager Modal ─────────────────────────────────────
interface SaveManagerModalProps {
  open: boolean;
  mode: GameMode;
  activeSlot: 1 | 2 | 3;
  inGame: boolean;
  onModeChange: (m: GameMode) => void;
  onSaveToSlot: (slot: 1 | 2 | 3) => void;
  onLoadSlot: (mode: GameMode, slot: 1 | 2 | 3) => void;
  onNewGameInSlot: (mode: GameMode, slot: 1 | 2 | 3) => void;
  onClose: () => void;
}

export const SaveManagerModal: React.FC<SaveManagerModalProps> = ({
  open,
  mode,
  activeSlot,
  inGame,
  onModeChange,
  onSaveToSlot,
  onLoadSlot,
  onNewGameInSlot,
  onClose,
}) => {
  const [refreshTick, setRefreshTick] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  if (!open) return null;

  const slots: SaveSlotSummary[] = listSaveSlots(mode);
  void refreshTick;

  const handleExport = (slot: 1 | 2 | 3) => {
    const json = exportSaveJson(mode, slot);
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `desert-archaeologist-${mode}-slot${slot}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported backup for ${mode === 'free_roam' ? 'Free Roam' : 'Adventure'} Slot ${slot}.`);
  };

  const handleImport = (slot: 1 | 2 | 3, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importSaveJson(mode, slot, String(reader.result || ''));
      setStatusMsg(ok ? `Imported valid save into Slot ${slot}.` : 'Invalid or corrupted save file.');
      setRefreshTick((t) => t + 1);
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl rounded-xl bg-[#18120d] border border-[#d8a64f]/45 shadow-2xl overflow-hidden text-[#f5ecd9]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d8a64f]/25 bg-[#120d09]">
          <div>
            <h2 className="font-display text-lg font-bold">Expedition Save Slots</h2>
            <p className="text-[11px] text-[#b8a382]">3 independent slots per mode · Auto-saves every 60s · Backup & corruption protection</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-[#b8a382] hover:text-[#f5ecd9] cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => onModeChange('adventure')}
              className={`px-3.5 py-1.5 rounded-md font-semibold cursor-pointer ${mode === 'adventure' ? 'bg-[#d8a64f] text-[#14100c]' : 'bg-white/10 text-[#d9c8aa]'}`}
            >
              Adventure Mode Saves
            </button>
            <button
              onClick={() => onModeChange('free_roam')}
              className={`px-3.5 py-1.5 rounded-md font-semibold cursor-pointer ${mode === 'free_roam' ? 'bg-[#2ea89c] text-[#14100c]' : 'bg-white/10 text-[#d9c8aa]'}`}
            >
              Free Roam Saves
            </button>
          </div>

          {statusMsg && (
            <div className="rounded bg-[#221a13] border border-[#d8a64f]/35 px-3 py-2 text-[#e6c37a]">{statusMsg}</div>
          )}

          <div className="space-y-2.5">
            {slots.map((s) => (
              <div key={s.slotIndex} className={`rounded-lg p-3.5 border ${s.slotIndex === activeSlot && inGame ? 'bg-[#221a13] border-[#d8a64f]/65' : 'bg-[#211912] border-[#d8a64f]/20'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display font-bold text-sm text-[#f5ecd9]">
                      Slot {s.slotIndex} {s.empty ? '— Empty' : s.corrupted ? '— Corrupted (Backup unavailable)' : `— ${s.label}`}
                    </p>
                    {!s.empty && !s.corrupted && (
                      <p className="text-[11px] text-[#b8a382] mt-0.5">
                        Lv {s.level} · {s.gold?.toLocaleString()}g · {s.discoveries} discoveries · {s.regionName} · Saved {s.savedAt ? new Date(s.savedAt).toLocaleString() : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {inGame && (
                      <button
                        onClick={() => {
                          onSaveToSlot(s.slotIndex);
                          setStatusMsg(`Saved current expedition to Slot ${s.slotIndex}.`);
                          setRefreshTick((t) => t + 1);
                        }}
                        className="px-2.5 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Save className="w-3 h-3" /> Save
                      </button>
                    )}
                    {!s.empty && !s.corrupted && (
                      <>
                        <button
                          onClick={() => onLoadSlot(mode, s.slotIndex)}
                          className="px-2.5 py-1 rounded bg-[#2ea89c] text-[#14100c] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3" /> Load
                        </button>
                        <button onClick={() => handleExport(s.slotIndex)} className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer" title="Export Backup JSON">
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => onNewGameInSlot(mode, s.slotIndex)}
                      className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                    >
                      New Game
                    </button>
                    <label className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer" title="Import Backup JSON">
                      <Upload className="w-3.5 h-3.5" />
                      <input type="file" accept=".json" className="hidden" onChange={(e) => handleImport(s.slotIndex, e.target.files?.[0])} />
                    </label>
                    {!s.empty && (
                      <button
                        onClick={() => {
                          deleteSaveSlot(mode, s.slotIndex);
                          setStatusMsg(`Deleted Slot ${s.slotIndex}.`);
                          setRefreshTick((t) => t + 1);
                        }}
                        className="p-1.5 rounded bg-[#d94a38]/25 text-[#ffb4a8] hover:bg-[#d94a38]/40 cursor-pointer"
                        title="Delete Save"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Archaeology Journal Modal ──────────────────────────────────────────────
interface JournalModalProps {
  open: boolean;
  profile: PlayerProfile | null;
  onClose: () => void;
}

export const ArchaeologyJournalModal: React.FC<JournalModalProps> = ({ open, profile, onClose }) => {
  const [tab, setTab] = useState<'civilizations' | 'artifacts' | 'photos' | 'inscriptions' | 'landmarks'>('civilizations');
  if (!open) return null;

  const artifacts = (profile?.inventory ?? []).filter((i) => i.kind === 'artifact' && i.artifact);
  const museumArts = profile?.museumItems ?? [];
  const photos = profile?.photos ?? [];
  const visitedUg = profile?.visitedUndergroundIds ?? [];
  const discoveredLm = profile?.discoveredLandmarks ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl max-h-[84vh] flex flex-col rounded-xl bg-[#18120d] border border-[#d8a64f]/45 shadow-2xl overflow-hidden text-[#f5ecd9]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d8a64f]/25 bg-[#120d09]">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#d8a64f]" />
            <h2 className="font-display text-lg font-bold">Archaeology Field Journal</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-[#b8a382] cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex gap-1 px-4 py-2 border-b border-[#d8a64f]/20 bg-[#140f0b] overflow-x-auto text-xs">
          {([
            ['civilizations', 'Civilizations'],
            ['artifacts', 'Artifacts'],
            ['inscriptions', 'Inscriptions'],
            ['photos', 'Photographs'],
            ['landmarks', 'Landmarks'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded font-medium cursor-pointer whitespace-nowrap ${tab === id ? 'bg-[#d8a64f] text-[#14100c] font-semibold' : 'text-[#d9c8aa] hover:bg-white/10'}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-2.5">
          {tab === 'civilizations' && UNDERGROUND_CIVILIZATIONS.map((c) => {
            const found = visitedUg.includes(c.id);
            return (
              <div key={c.id} className="rounded-lg bg-[#211912] border border-[#d8a64f]/20 p-3">
                <div className="flex justify-between">
                  <span className="font-display font-bold text-sm text-[#e6c37a]">{found ? c.name : 'Uncharted Underground Civilization'}</span>
                  <span className={found ? 'text-[#6dbf73]' : 'text-[#9e8a6c]'}>{found ? 'Explored' : 'Undiscovered'}</span>
                </div>
                <p className="text-[#d9c8aa] mt-1">{found ? c.description : 'Explore portals outside Great Oasis to record this buried civilization.'}</p>
              </div>
            );
          })}

          {tab === 'artifacts' && (
            <>
              <p className="text-[#b8a382]">Cataloged in pack: {artifacts.length} · Displayed in museum: {museumArts.length}</p>
              {artifacts.length === 0 && museumArts.length === 0 && <p className="text-[#9e8a6c]">Excavate dig mounds to log artifacts into your journal.</p>}
              {artifacts.map((it) => (
                <div key={it.uid} className="rounded bg-[#211912] p-2.5 flex justify-between border border-white/10">
                  <span>{it.name} ({it.artifact?.era})</span>
                  <span className="text-[#e6c37a] uppercase">{it.rarity} · {it.artifact?.condition}</span>
                </div>
              ))}
              {museumArts.map((m) => (
                <div key={m.id} className="rounded bg-[#1a1824] p-2.5 flex justify-between border border-[#818cf8]/30">
                  <span>{m.artifact.name} — {m.plaque}</span>
                  <span className="text-[#a5b4fc]">Exhibited</span>
                </div>
              ))}
            </>
          )}

          {tab === 'inscriptions' && (
            <>
              {artifacts.filter((a) => a.artifact?.translated).length === 0 && (
                <p className="text-[#9e8a6c]">Translate excavated artifacts inside the Archaeology Lab (H → Arch Lab) to preserve deciphered inscriptions here.</p>
              )}
              {artifacts.filter((a) => a.artifact?.translated).map((a) => (
                <div key={a.uid} className="rounded bg-[#211912] p-3 border border-[#d8a64f]/25">
                  <p className="font-semibold text-[#e6c37a]">{a.name}</p>
                  <p className="text-[#d9c8aa] mt-0.5">Translated {a.artifact?.era} tablet confirming trade corridors beneath the Great Oasis.</p>
                </div>
              ))}
            </>
          )}

          {tab === 'photos' && (
            <>
              {photos.length === 0 && <p className="text-[#9e8a6c]">Press P during exploration to photograph wildlife, monuments, and NPCs.</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {photos.map((ph) => (
                  <div key={ph.id} className="rounded bg-[#211912] p-3 border border-[#38bdf8]/25">
                    <p className="font-semibold text-[#7dd3fc]">{ph.subject}</p>
                    <p className="text-[11px] text-[#b8a382]">{ph.location} · {new Date(ph.takenAt).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'landmarks' && MASTER_LANDMARKS.map((lm) => {
            const found = discoveredLm.includes(lm.id);
            return (
              <div key={lm.id} className="rounded bg-[#211912] p-3 border border-[#d8a64f]/20">
                <div className="flex justify-between">
                  <span className="font-semibold" style={{ color: found ? lm.colorHex : '#9e8a6c' }}>{found ? lm.name : 'Uncharted Landmark'}</span>
                  <span className={found ? 'text-[#6dbf73]' : 'text-[#9e8a6c]'}>{found ? 'Recorded' : lm.regionName}</span>
                </div>
                <p className="text-[#d9c8aa] mt-0.5">{found ? lm.secretRecord : lm.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ── Real Online Multiplayer Expedition Lobby & Browser ─────────────────────
interface MultiplayerLobbyProps {
  open: boolean;
  playerId: string;
  playerName: string;
  room: ExpeditionRoomSnapshot | null;
  publicRooms: PublicExpeditionSummary[];
  onSend: (type: string, payload?: Record<string, unknown>) => void;
  onStartIntoGame: (mode: GameMode) => void;
  onClose: () => void;
}

export const MultiplayerLobbyModal: React.FC<MultiplayerLobbyProps> = ({
  open,
  playerId,
  playerName,
  room,
  publicRooms,
  onSend,
  onStartIntoGame,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<'create' | 'join' | 'public' | 'recent'>('create');
  const [roomName, setRoomName] = useState(`${playerName}'s Expedition`);
  const [isPublic, setIsPublic] = useState(true);
  const [codeInput, setCodeInput] = useState('');
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const isHost = room ? room.hostId === playerId : false;
  const recentPlayers = loadRecentPlayers();

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-[#18120d] border border-[#2ea89c]/55 shadow-2xl overflow-hidden text-[#f5ecd9]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#2ea89c]/30 bg-[#120d09]">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#2ea89c]" />
            <div>
              <h2 className="font-display text-lg font-bold">Online Multiplayer Expeditions</h2>
              <p className="text-[11px] text-[#b8a382]">Up to 8 players · Real server-validated rooms · Host migration & reconnection</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-[#b8a382] cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-4">
          {room ? (
            // ACTIVE LOBBY ROOM
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#211912] border border-[#2ea89c]/45 p-4">
                <div>
                  <p className="font-display font-bold text-base text-[#7be3ff]">{room.name}</p>
                  <p className="text-[11px] text-[#b8a382]">
                    Mode: <span className="uppercase text-[#f5ecd9] font-semibold">{room.mode === 'free_roam' ? 'Free Roam' : 'Adventure'}</span> · {room.isPublic ? 'Public' : 'Private'} · {room.members.length}/{room.maxPlayers} Players
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-sm font-bold tracking-widest bg-[#120d09] border border-[#d8a64f]/50 px-3 py-1.5 rounded text-[#e6c37a]">
                    {room.code}
                  </span>
                  <button onClick={handleCopyCode} className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 flex items-center gap-1 cursor-pointer">
                    {copied ? <Check className="w-3.5 h-3.5 text-[#6dbf73]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#211912] border border-white/10 p-3 space-y-2">
                  <h3 className="font-display font-bold text-sm">Connected Explorers</h3>
                  {room.members.map((m) => (
                    <div key={m.playerId} className="flex items-center justify-between rounded bg-[#16100b] px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: m.color }} />
                        <span className="font-semibold">{m.name}</span>
                        <span className="text-[#b8a382]">Lv {m.level}</span>
                        {m.isHost && <Crown className="w-3.5 h-3.5 text-[#e6b44c]" />}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={m.online ? (m.ready ? 'text-[#6dbf73] font-semibold' : 'text-[#e6c37a]') : 'text-[#9e8a6c]'}>
                          {!m.online ? 'Offline' : m.ready ? 'Ready' : 'Waiting'}
                        </span>
                        {isHost && m.playerId !== playerId && (
                          <button
                            onClick={() => onSend('expedition:kick', { targetId: m.playerId })}
                            className="p-1 rounded bg-[#d94a38]/25 text-[#ffb4a8] hover:bg-[#d94a38]/40 cursor-pointer"
                            title="Kick Player"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg bg-[#211912] border border-white/10 p-3 flex flex-col gap-2">
                  <h3 className="font-display font-bold text-sm">Lobby Chat</h3>
                  <div className="flex-1 max-h-40 overflow-y-auto space-y-1 bg-[#120d09] rounded p-2">
                    {room.chat.map((c) => (
                      <p key={c.id}><span className="text-[#e6c37a] font-semibold">{c.senderName}:</span> {c.text}</p>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!chatText.trim()) return;
                      onSend('expedition:chat', { text: chatText });
                      setChatText('');
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Message expedition..."
                      className="flex-1 rounded bg-[#140f0b] border border-[#d8a64f]/30 px-2.5 py-1.5 text-[#f5ecd9]"
                    />
                    <button type="submit" className="px-3 py-1.5 rounded bg-[#2ea89c] text-[#14100c] font-semibold cursor-pointer">Send</button>
                  </form>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => onSend('expedition:ready')} className="px-3.5 py-2 rounded bg-white/10 hover:bg-white/20 font-semibold cursor-pointer">
                    Toggle Ready
                  </button>
                  {isHost && (
                    <button
                      onClick={() => onSend('expedition:toggle_public')}
                      className="px-3 py-2 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
                    >
                      {room.isPublic ? 'Make Private' : 'Make Public'}
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => onSend('expedition:leave')} className="px-3.5 py-2 rounded bg-[#d94a38]/25 text-[#ffb4a8] hover:bg-[#d94a38]/40 cursor-pointer">
                    Leave Lobby
                  </button>
                  {isHost ? (
                    <button
                      onClick={() => {
                        onSend('expedition:start');
                        onStartIntoGame(room.mode);
                      }}
                      className="px-5 py-2 rounded bg-[#d8a64f] text-[#14100c] font-display font-bold cursor-pointer"
                    >
                      Start Expedition
                    </button>
                  ) : room.status === 'active' ? (
                    <button onClick={() => onStartIntoGame(room.mode)} className="px-5 py-2 rounded bg-[#2ea89c] text-[#14100c] font-display font-bold cursor-pointer">
                      Join Active World
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            // ROOM BROWSER & CREATE
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {([
                  ['create', 'Create Expedition'],
                  ['join', 'Join With Code'],
                  ['public', `Public (${publicRooms.length})`],
                  ['recent', 'Friends & Recent'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => {
                      setSubTab(id);
                      if (id === 'public') onSend('expedition:list_public');
                    }}
                    className={`px-3.5 py-1.5 rounded font-semibold cursor-pointer ${subTab === id ? 'bg-[#2ea89c] text-[#14100c]' : 'bg-white/10 text-[#d9c8aa]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {subTab === 'create' && (
                <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                      <span className="text-[#b8a382]">Expedition Name</span>
                      <input value={roomName} onChange={(e) => setRoomName(e.target.value)} className="w-full rounded bg-[#140f0b] border border-[#d8a64f]/35 px-3 py-2 text-[#f5ecd9]" />
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-[#b8a382]">Game Mode</span>
                      <div className="w-full rounded bg-[#140f0b] border border-[#d8a64f]/35 px-3 py-2 text-[#e6c37a] font-semibold">
                        Adventure Mode Only (Co-op)
                      </div>
                    </label>
                  </div>
                  <p className="text-[11px] text-[#b8a382]">
                    Free Roam is strictly single-player only and cannot be hosted online.
                  </p>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
                    <span>List in Public Expeditions directory</span>
                  </label>
                  <button
                    onClick={() => onSend('expedition:create', { name: roomName, mode: 'adventure', isPublic })}
                    className="px-5 py-2 rounded bg-[#d8a64f] text-[#14100c] font-display font-bold cursor-pointer"
                  >
                    Create Adventure Room &amp; Invite Code
                  </button>
                </div>
              )}

              {subTab === 'join' && (
                <div className="rounded-lg bg-[#211912] border border-[#d8a64f]/25 p-4 space-y-3">
                  <p className="text-[#b8a382]">Enter an 8-character invitation code from your host. Validated & rate-limited by the server.</p>
                  <div className="flex gap-2">
                    <input
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase().slice(0, 8))}
                      placeholder="e.g. K7M9P2XQ"
                      className="flex-1 rounded bg-[#140f0b] border border-[#d8a64f]/45 px-3 py-2 font-mono-tabular tracking-widest text-sm text-[#f5ecd9]"
                    />
                    <button
                      onClick={() => onSend('expedition:join_code', { code: codeInput })}
                      className="px-5 py-2 rounded bg-[#2ea89c] text-[#14100c] font-display font-bold cursor-pointer"
                    >
                      Join Room
                    </button>
                  </div>
                </div>
              )}

              {subTab === 'public' && (
                <div className="space-y-2">
                  <div className="flex justify-end">
                    <button onClick={() => onSend('expedition:list_public')} className="px-3 py-1 rounded bg-white/10 flex items-center gap-1 cursor-pointer">
                      <RefreshCw className="w-3.5 h-3.5" /> Refresh
                    </button>
                  </div>
                  {publicRooms.length === 0 && (
                    <p className="text-[#b8a382] bg-[#211912] rounded p-4">No public expeditions are active yet. Create one to invite explorers!</p>
                  )}
                  {publicRooms.map((r) => (
                    <div key={r.code} className="rounded-lg bg-[#211912] border border-white/10 p-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#f5ecd9] flex items-center gap-1.5"><Globe className="w-3.5 h-3.5 text-[#2ea89c]" /> {r.name}</p>
                        <p className="text-[11px] text-[#b8a382]">Host: {r.hostName} · {r.mode === 'free_roam' ? 'Free Roam' : 'Adventure'} · {r.playerCount}/{r.maxPlayers} · {r.status}</p>
                      </div>
                      <button
                        onClick={() => onSend('expedition:join_code', { code: r.code })}
                        className="px-3.5 py-1.5 rounded bg-[#2ea89c] text-[#14100c] font-semibold cursor-pointer"
                      >
                        Join
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {subTab === 'recent' && (
                <div className="rounded-lg bg-[#211912] border border-white/10 p-4 space-y-2">
                  <h3 className="font-display font-bold text-sm">Friends & Recent Explorers</h3>
                  {recentPlayers.length === 0 ? (
                    <p className="text-[#b8a382]">Join or host an expedition to track explorers you have travelled with.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {recentPlayers.map((n) => (
                        <span key={n} className="px-2.5 py-1 rounded bg-[#16100b] border border-[#d8a64f]/25 text-[#f5ecd9]">{n}</span>
                      ))}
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
