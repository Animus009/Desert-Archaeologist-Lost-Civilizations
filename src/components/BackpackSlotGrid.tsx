import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Backpack,
  BookOpen,
  Boxes,
  Compass,
  Droplets,
  Eye,
  Gem,
  Hammer,
  Lock,
  Package,
  ScrollText,
  Search,
  Shield,
  Sparkles,
  Unlock,
  Utensils,
  Wrench,
} from 'lucide-react';
import { BACKPACK_TIERS, CONDITION_MAP, RARITY_MAP } from '../shared/catalog';
import { getBackpackSlotLimit } from '../shared/treasureLoot';
import type { ArtifactItem, InventoryItem, PlayerProfile } from '../shared/types';

type CompartmentId = 'all' | 'artifacts' | 'tools' | 'survival' | 'materials' | 'documents' | 'special';
type SortMode = 'rarity' | 'value' | 'weight' | 'qty' | 'name';

interface BackpackSlotGridProps {
  profile: PlayerProfile;
  currentWeight: number;
  maxWeight: number;
  onInspect: (artifact: ArtifactItem) => void;
  onSend: (type: string, payload?: Record<string, unknown>) => void;
  onSwitchTab: (tab: 'pack' | 'vault' | 'trade') => void;
}

const COMPARTMENTS: Array<{ id: CompartmentId; label: string; icon: React.ReactNode }> = [
  { id: 'all', label: 'All', icon: <Backpack className="w-4 h-4" /> },
  { id: 'artifacts', label: 'Artifacts', icon: <Gem className="w-4 h-4" /> },
  { id: 'tools', label: 'Tools', icon: <Wrench className="w-4 h-4" /> },
  { id: 'survival', label: 'Survival', icon: <Droplets className="w-4 h-4" /> },
  { id: 'materials', label: 'Materials', icon: <Boxes className="w-4 h-4" /> },
  { id: 'documents', label: 'Docs', icon: <ScrollText className="w-4 h-4" /> },
  { id: 'special', label: 'Special', icon: <Sparkles className="w-4 h-4" /> },
];

function classifyCompartment(item: InventoryItem): CompartmentId {
  if (item.kind === 'artifact') {
    const tier = RARITY_MAP[item.rarity]?.tier ?? 1;
    if (tier >= 6) return 'special';
    return 'artifacts';
  }
  if (item.kind === 'tool') return 'tools';
  if (item.kind === 'consumable' || item.kind === 'crop') return 'survival';
  if (item.kind === 'seed') return 'materials';
  if (item.kind === 'material') return 'materials';
  if (item.name.toLowerCase().includes('map') || item.name.toLowerCase().includes('scroll') || item.name.toLowerCase().includes('clue')) {
    return 'documents';
  }
  return 'special';
}

function getItemGlyph(item: InventoryItem): React.ReactNode {
  const n = item.name.toLowerCase();
  if (item.kind === 'artifact') {
    const cat = item.artifact?.category;
    if (cat === 'pottery') return <Package className="w-5 h-5" />;
    if (cat === 'coin' || cat === 'jewellery' || cat === 'amulet') return <Gem className="w-5 h-5" />;
    if (cat === 'weapon') return <Hammer className="w-5 h-5" />;
    if (cat === 'relic' || cat === 'statue') return <Sparkles className="w-5 h-5" />;
    return <Compass className="w-5 h-5" />;
  }
  if (item.kind === 'tool') return <Wrench className="w-5 h-5" />;
  if (n.includes('water') || n.includes('jug') || n.includes('flask')) return <Droplets className="w-5 h-5" />;
  if (item.kind === 'consumable' || item.kind === 'crop') return <Utensils className="w-5 h-5" />;
  if (n.includes('scroll') || n.includes('map')) return <BookOpen className="w-5 h-5" />;
  return <Boxes className="w-5 h-5" />;
}

/**
 * Condition / durability ratio (0..1) rendered as the thin top bar on every square slot
 * matching the user's reference screenshot.
 */
function getConditionBar(item: InventoryItem): { pct: number; color: string } {
  if (item.artifact) {
    const c = item.artifact.condition;
    if (c === 'pristine') return { pct: 100, color: '#4ade80' };
    if (c === 'excellent') return { pct: 86, color: '#84cc16' };
    if (c === 'preserved') return { pct: 68, color: '#facc15' };
    if (c === 'worn') return { pct: 45, color: '#f59e0b' };
    return { pct: 26, color: '#ef4444' };
  }
  return { pct: 100, color: '#d8a64f' };
}

function getTierRequiredForSlot(slotIndex: number): number {
  if (slotIndex < 20) return 1;
  if (slotIndex < 30) return 2;
  if (slotIndex < 45) return 3;
  return 4;
}

/**
 * Square-grid Expedition Backpack inspired directly by the user's reference screenshot:
 * - Tight square grid displaying icon, object name, top condition bar & bottom-right stack count
 * - Left & right vertical compartment/utility rail tabs with fill-level bars
 * - Locked future-tier squares that visibly OPEN UP as you upgrade your backpack tier!
 */
export const BackpackSlotGrid: React.FC<BackpackSlotGridProps> = ({
  profile,
  currentWeight,
  maxWeight,
  onInspect,
  onSend,
  onSwitchTab,
}) => {
  const [compartment, setCompartment] = useState<CompartmentId>('all');
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('rarity');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [hoveredItem, setHoveredItem] = useState<InventoryItem | null>(null);

  const unlockedSlots = getBackpackSlotLimit(profile.backpackTier);
  const totalGridDisplay = 60; // Always show full 60-slot matrix (10×6) so locked slots visibly open up per upgrade!
  const bpTierDef = BACKPACK_TIERS[Math.max(0, Math.min(BACKPACK_TIERS.length - 1, profile.backpackTier - 1))];
  const nextTierDef = BACKPACK_TIERS.find((t) => t.tier === profile.backpackTier + 1) ?? null;

  const compartmentCounts = useMemo(() => {
    const counts: Record<CompartmentId, number> = {
      all: profile.inventory.length,
      artifacts: 0,
      tools: 0,
      survival: 0,
      materials: 0,
      documents: 0,
      special: 0,
    };
    for (const it of profile.inventory) counts[classifyCompartment(it)] += 1;
    return counts;
  }, [profile.inventory]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = profile.inventory.filter((it) => {
      if (compartment !== 'all' && classifyCompartment(it) !== compartment) return false;
      if (q && !it.name.toLowerCase().includes(q) && !it.kind.toLowerCase().includes(q)) return false;
      return true;
    });
    list.sort((a, b) => {
      if (sortMode === 'rarity') return (RARITY_MAP[b.rarity]?.tier ?? 0) - (RARITY_MAP[a.rarity]?.tier ?? 0);
      if (sortMode === 'value') return (b.artifact?.marketValue ?? 0) - (a.artifact?.marketValue ?? 0);
      if (sortMode === 'weight') return b.weightKg * b.quantity - a.weightKg * a.quantity;
      if (sortMode === 'qty') return b.quantity - a.quantity;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [profile.inventory, compartment, search, sortMode]);

  const activeItem =
    profile.inventory.find((i) => i.uid === selectedUid) ??
    hoveredItem ??
    filteredItems[0] ??
    null;

  const cycleSort = () => {
    const order: SortMode[] = ['rarity', 'value', 'weight', 'qty', 'name'];
    setSortMode(order[(order.indexOf(sortMode) + 1) % order.length]);
  };

  return (
    <div className="space-y-3">
      {/* Top Capacity Strip + Search + Sort */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d8a64f]/30 bg-[#1e1710]/90 px-3 py-2">
        <div className="flex items-center gap-3 min-w-0">
          <div>
            <p className="text-xs font-display font-bold text-[#f5ecd9] flex items-center gap-1.5">
              <Backpack className="w-3.5 h-3.5 text-[#d8a64f]" />
              {bpTierDef.name}
              <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded bg-[#d8a64f]/20 text-[#e6c37a]">
                Tier {profile.backpackTier}/4
              </span>
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[10px] font-mono-tabular text-[#d9c8aa]">
                Slots {profile.inventory.length}/{unlockedSlots}
              </span>
              <span className="text-[10px] text-[#7c694e]">·</span>
              <span className={`text-[10px] font-mono-tabular ${currentWeight >= maxWeight ? 'text-[#f87171]' : 'text-[#d9c8aa]'}`}>
                {currentWeight}/{maxWeight} kg
              </span>
              <div className="w-24 h-1.5 rounded bg-black/55 overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${Math.min(100, (currentWeight / Math.max(1, maxWeight)) * 100)}%`,
                    backgroundColor: currentWeight >= maxWeight * 0.9 ? '#ef4444' : '#d8a64f',
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#9e8a6c] absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items..."
              className="w-36 sm:w-44 pl-7 pr-2 py-1 rounded bg-[#120d09] border border-[#d8a64f]/30 text-[11px] text-[#f5ecd9] placeholder:text-[#7a6850] focus:outline-none focus:border-[#d8a64f]"
            />
          </div>
          <button
            onClick={cycleSort}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#2a2016] border border-[#d8a64f]/35 text-[11px] text-[#e6c37a] hover:bg-[#382b1d] cursor-pointer capitalize"
            title="Cycle sort order"
          >
            <ArrowUpDown className="w-3 h-3" /> {sortMode}
          </button>
        </div>
      </div>

      {/* Main Reference-Style Frame: Left Compartment Rail | Tight Square Slot Matrix | Right Utility Rail */}
      <div className="flex gap-2 items-stretch">
        {/* LEFT VERTICAL RAIL: Compartments with thin fill indicator */}
        <div className="hidden sm:flex flex-col gap-1 shrink-0 w-12">
          {COMPARTMENTS.map((c) => {
            const count = compartmentCounts[c.id];
            const fillPct = Math.min(100, (count / Math.max(1, unlockedSlots)) * 100);
            const active = compartment === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setCompartment(c.id)}
                title={`${c.label} (${count})`}
                className={`relative h-11 rounded-md border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#d8a64f]/25 border-[#d8a64f] text-[#f5ecd9]'
                    : 'bg-[#1a140e]/90 border-[#d8a64f]/25 text-[#b8a382] hover:border-[#d8a64f]/60'
                }`}
              >
                <span className="absolute left-0 top-1 bottom-1 w-1 rounded-r bg-black/50 overflow-hidden flex flex-col justify-end">
                  <span
                    className="w-full"
                    style={{
                      height: `${count > 0 ? Math.max(18, fillPct) : 0}%`,
                      backgroundColor: active ? '#4ade80' : '#d8a64f',
                    }}
                  />
                </span>
                {c.icon}
                <span className="text-[8px] font-mono-tabular leading-none mt-0.5">{count}</span>
              </button>
            );
          })}
        </div>

        {/* CENTER: TIGHT SQUARE SLOT GRID (10 columns desktop, 5 columns mobile) */}
        <div className="flex-1 min-w-0 rounded-lg border-2 border-[#7c5d36] bg-[#1a140f]/95 p-2 shadow-inner">
          {/* Mobile Compartment Pills */}
          <div className="flex sm:hidden gap-1 overflow-x-auto pb-2 mb-1.5 border-b border-white/10">
            {COMPARTMENTS.map((c) => (
              <button
                key={c.id}
                onClick={() => setCompartment(c.id)}
                className={`px-2 py-1 rounded text-[10px] font-medium shrink-0 border ${
                  compartment === c.id
                    ? 'bg-[#d8a64f]/25 border-[#d8a64f] text-[#f5ecd9]'
                    : 'bg-black/30 border-white/10 text-[#b8a382]'
                }`}
              >
                {c.label} ({compartmentCounts[c.id]})
              </button>
            ))}
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-1">
            {Array.from({ length: totalGridDisplay }).map((_, idx) => {
              const isUnlocked = idx < unlockedSlots;
              const reqTier = getTierRequiredForSlot(idx);
              const item = isUnlocked ? filteredItems[idx] : undefined;

              if (!isUnlocked) {
                return (
                  <div
                    key={`lock_${idx}`}
                    title={`Unlocks at Backpack Tier ${reqTier}`}
                    className="aspect-square rounded border border-white/5 bg-[#0f0b08]/80 flex flex-col items-center justify-center text-[#5c4e3e] select-none"
                  >
                    <Lock className="w-3 h-3 opacity-60" />
                    <span className="text-[8px] font-mono-tabular mt-0.5 opacity-60">T{reqTier}</span>
                  </div>
                );
              }

              if (!item) {
                return (
                  <div
                    key={`empty_${idx}`}
                    className="aspect-square rounded border border-[#6e573b]/40 bg-[#261e17]/75 shadow-inner"
                  />
                );
              }

              const rar = RARITY_MAP[item.rarity];
              const bar = getConditionBar(item);
              const isSelected = activeItem?.uid === item.uid;
              return (
                <button
                  key={item.uid}
                  onClick={() => setSelectedUid(item.uid)}
                  onMouseEnter={() => setHoveredItem(item)}
                  onMouseLeave={() => setHoveredItem(null)}
                  title={`${item.name} (×${item.quantity})`}
                  className={`relative aspect-square rounded border flex flex-col items-center justify-center p-1 cursor-pointer transition-transform overflow-hidden ${
                    isSelected ? 'ring-2 ring-[#fbbf24] scale-[1.03] z-10' : 'hover:brightness-115'
                  }`}
                  style={{
                    borderColor: isSelected ? '#fbbf24' : `${rar.color}88`,
                    backgroundColor: rar.bgTint || '#2a2119',
                  }}
                >
                  {/* Top condition/durability micro-bar (exact reference cue!) */}
                  <div className="absolute top-0.5 left-1 right-1 h-1 rounded-full bg-black/70 overflow-hidden">
                    <div className="h-full" style={{ width: `${bar.pct}%`, backgroundColor: bar.color }} />
                  </div>

                  {/* Protected Lock indicator */}
                  {item.protected && (
                    <Shield className="w-2.5 h-2.5 text-[#4ade80] absolute top-1.5 right-0.5" />
                  )}

                  {/* Crisp Object Glyph */}
                  <span style={{ color: rar.color }} className="mt-0.5 drop-shadow">
                    {getItemGlyph(item)}
                  </span>

                  {/* Object Name directly inside the square */}
                  <span className="text-[7px] sm:text-[8px] font-medium text-[#f5ecd9] leading-tight text-center line-clamp-1 w-full px-0.5 mt-0.5">
                    {item.name.split(' ').slice(0, 2).join(' ')}
                  </span>

                  {/* Bottom-Right Stack Quantity Badge */}
                  <span className="absolute bottom-0.5 right-1 text-[9px] font-mono-tabular font-bold text-[#fffaf0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                    {item.quantity > 1 ? item.quantity : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT VERTICAL RAIL: Vault / Trade / Upgrade shortcuts */}
        <div className="hidden sm:flex flex-col gap-1 shrink-0 w-12">
          <button
            onClick={() => onSwitchTab('vault')}
            title="Protected Vault"
            className="h-12 rounded-md border border-[#d8a64f]/30 bg-[#1a140e]/90 text-[#d8a64f] hover:border-[#d8a64f] flex flex-col items-center justify-center cursor-pointer"
          >
            <Shield className="w-4 h-4" />
            <span className="text-[7px] mt-0.5">Vault</span>
          </button>
          <button
            onClick={() => onSwitchTab('trade')}
            title="Player Trading"
            className="h-12 rounded-md border border-[#d8a64f]/30 bg-[#1a140e]/90 text-[#2ea89c] hover:border-[#2ea89c] flex flex-col items-center justify-center cursor-pointer"
          >
            <Package className="w-4 h-4" />
            <span className="text-[7px] mt-0.5">Trade</span>
          </button>
          {nextTierDef && (
            <div
              title={`Visit Backpack Shop to unlock ${nextTierDef.name} (${getBackpackSlotLimit(nextTierDef.tier)} slots, ${nextTierDef.maxWeightKg} kg)`}
              className="mt-auto h-14 rounded-md border border-[#fbbf24]/45 bg-[#2a1f12] text-[#fbbf24] flex flex-col items-center justify-center px-1 text-center"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span className="text-[7px] leading-tight mt-0.5 font-mono-tabular">
                +{getBackpackSlotLimit(nextTierDef.tier) - unlockedSlots}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Selected / Hovered Item Detailed Inspector Bar */}
      <div className="rounded-lg border border-[#d8a64f]/35 bg-[#1b140e]/95 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {activeItem ? (
          <>
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-md border flex items-center justify-center shrink-0"
                style={{
                  borderColor: RARITY_MAP[activeItem.rarity].color,
                  backgroundColor: RARITY_MAP[activeItem.rarity].bgTint,
                  color: RARITY_MAP[activeItem.rarity].color,
                }}
              >
                {getItemGlyph(activeItem)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display font-bold text-sm text-[#f5ecd9] truncate">
                    {activeItem.name}
                  </span>
                  <span className="text-[10px] font-semibold" style={{ color: RARITY_MAP[activeItem.rarity].color }}>
                    T{RARITY_MAP[activeItem.rarity].tier} {RARITY_MAP[activeItem.rarity].name}
                  </span>
                </div>
                <p className="text-[11px] text-[#cbb695] font-mono-tabular">
                  Qty ×{activeItem.quantity} · {(activeItem.weightKg * activeItem.quantity).toFixed(2)} kg
                  {activeItem.artifact
                    ? ` · ${CONDITION_MAP[activeItem.artifact.condition].name} · ${activeItem.artifact.heightCm} cm · Est. ${activeItem.artifact.marketValue}g`
                    : ` · ${activeItem.kind}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {activeItem.artifact && (
                <button
                  onClick={() => onInspect(activeItem.artifact!)}
                  className="px-2.5 py-1.5 rounded bg-[#2d2318] border border-[#d8a64f]/40 text-[#f5ecd9] text-[11px] font-medium hover:bg-[#3d2f20] flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#d8a64f]" /> 3D Inspect
                </button>
              )}
              {(activeItem.kind === 'consumable' || activeItem.kind === 'crop') && (
                <button
                  onClick={() => onSend('inventory:use', { itemUid: activeItem.uid })}
                  className="px-2.5 py-1.5 rounded bg-[#2ea89c] text-[#11100c] font-semibold text-[11px] hover:brightness-110 cursor-pointer"
                >
                  Use
                </button>
              )}
              <button
                onClick={() => onSend('inventory:protect', { itemUid: activeItem.uid })}
                className="px-2.5 py-1.5 rounded bg-white/10 text-[#f5ecd9] text-[11px] flex items-center gap-1 hover:bg-white/15 cursor-pointer"
              >
                {activeItem.protected ? <Lock className="w-3 h-3 text-[#4ade80]" /> : <Unlock className="w-3 h-3" />}
                {activeItem.protected ? 'Protected' : 'Protect'}
              </button>
              <button
                onClick={() => onSend('vault:transfer', { direction: 'deposit', itemUid: activeItem.uid })}
                className="px-2.5 py-1.5 rounded bg-[#d8a64f]/20 border border-[#d8a64f]/45 text-[#e6c37a] text-[11px] hover:bg-[#d8a64f]/30 cursor-pointer"
              >
                Move to Vault
              </button>
            </div>
          </>
        ) : (
          <p className="text-xs text-[#9e8a6c]">
            Select any square slot to inspect its details, condition, weight, and actions. Upgrade your pack in town to unlock the shaded T2–T4 squares.
          </p>
        )}
      </div>
    </div>
  );
};
