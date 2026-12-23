import { useState } from 'react';
import { BookOpen, Camera, CheckCircle2, Hammer, Puzzle, ScrollText, Sparkles, X } from 'lucide-react';
import {
  ANCIENT_MONUMENTS,
  CIVILIZATION_PALETTES,
  getMonumentInscription,
  getMonumentPuzzle,
  getMonumentRestorationStages,
  SMALL_ANCIENT_STRUCTURES,
  type MonumentDef,
  type MonumentProgressState,
} from '../shared/monuments';

interface MonumentModalProps {
  monument: MonumentDef;
  progress: MonumentProgressState;
  playerGold: number;
  onClose: () => void;
  onPhotograph: (monument: MonumentDef) => void;
  onReadInscription: (monument: MonumentDef) => void;
  onSolvePuzzle: (monument: MonumentDef, rewardGold: number, rewardXp: number) => void;
  onRestoreStage: (monument: MonumentDef, stageId: 'pillars' | 'frieze' | 'sanctum', costGold: number, rewardXp: number) => void;
}

export function MonumentModal({
  monument,
  progress,
  playerGold,
  onClose,
  onPhotograph,
  onReadInscription,
  onSolvePuzzle,
  onRestoreStage,
}: MonumentModalProps) {
  const [tab, setTab] = useState<'explore' | 'puzzle' | 'restore' | 'journal'>('explore');
  const [showHint, setShowHint] = useState(false);
  const [puzzleFeedback, setPuzzleFeedback] = useState<string | null>(null);

  const pal = CIVILIZATION_PALETTES[monument.civilization];
  const puzzle = getMonumentPuzzle(monument);
  const stages = getMonumentRestorationStages(monument);
  const inscription = getMonumentInscription(monument);
  const isDiscovered = progress.discoveredIds.includes(monument.id);
  const isPhotographed = progress.photographedIds.includes(monument.id);
  const isRead = progress.readInscriptionIds.includes(monument.id);
  const isSolved = progress.solvedPuzzleIds.includes(monument.id);
  const restoredForMon = progress.restoredStages[monument.id] || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-amber-500/40 bg-[#1a1410] text-amber-50 shadow-2xl">
        {/* Header */}
        <div
          className="flex items-start justify-between border-b border-amber-500/25 px-5 py-4"
          style={{ background: `linear-gradient(120deg, ${pal.secondaryStone}33, #1a1410)` }}
        >
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: pal.accentHex }}>
              {pal.name} · {monument.archetype.replace(/_/g, ' ')}
            </div>
            <h2 className="mt-0.5 text-xl font-bold text-amber-100">{monument.name}</h2>
            <p className="text-xs text-amber-200/70">
              Interior: {monument.interiorLabel} · Condition: {monument.condition.replace(/_/g, ' ')}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-amber-200/70 transition hover:bg-amber-500/15 hover:text-amber-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-amber-500/20 bg-black/25 px-3 pt-2 text-xs font-semibold">
          {[
            { id: 'explore', label: 'Explore', icon: Camera },
            { id: 'puzzle', label: 'Puzzle', icon: Puzzle },
            { id: 'restore', label: 'Restore', icon: Hammer },
            { id: 'journal', label: `Journal (${progress.discoveredIds.length}/${ANCIENT_MONUMENTS.length})`, icon: BookOpen },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`mr-1 flex items-center gap-1.5 rounded-t-lg border-b-2 px-3 py-2 transition ${
                  active
                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                    : 'border-transparent text-amber-200/60 hover:text-amber-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="max-h-[62vh] overflow-y-auto p-5 text-sm">
          {tab === 'explore' && (
            <div className="space-y-4">
              <p className="leading-relaxed text-amber-100/90">{monument.lore}</p>

              <div className="rounded-xl border border-amber-500/25 bg-black/30 p-3.5">
                <div className="mb-1 flex items-center justify-between text-xs font-semibold text-amber-300">
                  <span className="flex items-center gap-1.5">
                    <ScrollText className="h-4 w-4" /> Carved Stone Inscription
                  </span>
                  {isRead && <span className="text-emerald-300">Recorded</span>}
                </div>
                <p className="italic leading-relaxed text-amber-100/80">{inscription}</p>
                {!isRead && (
                  <button
                    onClick={() => onReadInscription(monument)}
                    className="mt-2.5 rounded-lg bg-amber-500/25 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/40"
                  >
                    Transcribe to Journal (+25 XP)
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onPhotograph(monument)}
                  disabled={isPhotographed}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                    isPhotographed
                      ? 'cursor-default border border-emerald-500/30 bg-emerald-500/15 text-emerald-200'
                      : 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                  }`}
                >
                  <Camera className="h-4 w-4" />
                  {isPhotographed ? 'Architecture Photographed' : `Photograph & Survey (+${isDiscovered ? 30 : monument.rewardGold}g)`}
                </button>
                <div className="text-xs text-amber-200/70">
                  Relic: <span className="font-semibold text-amber-300">{monument.relicTitle}</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'puzzle' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-amber-200">{puzzle.title}</h3>
                {isSolved && (
                  <span className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Solved
                  </span>
                )}
              </div>
              <p className="rounded-xl border border-amber-500/25 bg-black/30 p-3.5 text-xs leading-relaxed text-amber-100/85">
                {puzzle.clue}
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {puzzle.options.map((opt, idx) => (
                  <button
                    key={opt}
                    disabled={isSolved}
                    onClick={() => {
                      if (idx === puzzle.correctIndex) {
                        setPuzzleFeedback(`Mechanism unlocked! (+${puzzle.rewardGold}g, +${puzzle.rewardXp} XP)`);
                        onSolvePuzzle(monument, puzzle.rewardGold, puzzle.rewardXp);
                      } else {
                        setPuzzleFeedback('The carved stone tumbler grinds back. Check the clue or hint.');
                      }
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                      isSolved && idx === puzzle.correctIndex
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-amber-500/25 bg-amber-950/35 text-amber-100 hover:border-amber-400 hover:bg-amber-500/20'
                    }`}
                  >
                    {idx + 1}. {opt}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  onClick={() => setShowHint((v) => !v)}
                  className="text-amber-300 underline decoration-amber-500/50 underline-offset-4 hover:text-amber-200"
                >
                  {showHint ? 'Hide Hint' : 'Show Archaeologist Hint'}
                </button>
                {puzzleFeedback && <span className="font-semibold text-amber-200">{puzzleFeedback}</span>}
              </div>
              {showHint && (
                <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-2.5 text-xs text-amber-100/85">
                  Hint: {puzzle.hint}
                </div>
              )}
            </div>
          )}

          {tab === 'restore' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-amber-200/80">
                <span>Repaired sections appear visibly on the monument and sync in multiplayer.</span>
                <span className="font-bold text-amber-300">Gold: {playerGold}g</span>
              </div>
              {stages.map((st) => {
                const done = restoredForMon.includes(st.id);
                const canAfford = playerGold >= st.costGold;
                return (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-black/30 p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-bold text-amber-100">
                        <Sparkles className={`h-4 w-4 ${done ? 'text-emerald-400' : 'text-amber-400'}`} />
                        {st.label}
                      </div>
                      <p className="mt-0.5 text-xs text-amber-200/70">{st.description}</p>
                    </div>
                    <button
                      disabled={done || !canAfford}
                      onClick={() => onRestoreStage(monument, st.id, st.costGold, st.rewardXp)}
                      className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        done
                          ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                          : canAfford
                            ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                            : 'cursor-not-allowed border border-amber-500/20 bg-stone-800/60 text-stone-400'
                      }`}
                    >
                      {done ? 'Restored' : `Restore (${st.costGold}g)`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'journal' && (
            <div className="space-y-2.5">
              <div className="mb-2 flex flex-wrap gap-3 text-xs text-amber-200/80">
                <span>Major Monuments: <b>{ANCIENT_MONUMENTS.length}</b></span>
                <span>Small Ruins Across World: <b>{SMALL_ANCIENT_STRUCTURES.length}</b></span>
                <span>Photographed: <b>{progress.photographedIds.length}</b></span>
                <span>Puzzles Solved: <b>{progress.solvedPuzzleIds.length}</b></span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ANCIENT_MONUMENTS.map((m) => {
                  const found = progress.discoveredIds.includes(m.id);
                  const photo = progress.photographedIds.includes(m.id);
                  const rest = (progress.restoredStages[m.id] || []).length;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-lg border p-2.5 text-xs ${
                        found ? 'border-amber-400/40 bg-amber-500/10' : 'border-white/10 bg-black/25 opacity-80'
                      }`}
                    >
                      <div className="font-bold text-amber-100">{m.name}</div>
                      <div className="text-[11px] text-amber-200/65">
                        {CIVILIZATION_PALETTES[m.civilization].name} · {photo ? 'Photographed' : found ? 'Surveyed' : 'Unvisited'}
                        {rest > 0 ? ` · ${rest}/3 restored` : ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
