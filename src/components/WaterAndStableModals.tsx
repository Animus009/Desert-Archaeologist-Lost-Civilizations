import { useState } from 'react';
import {
  Droplets,
  Heart,
  Package,
  ShoppingBag,
  Sprout,
  X,
} from 'lucide-react';
import {
  getCamelMaxCapacityKg,
  getCamelUsedWeightKg,
  STABLE_CAMEL_DEFS,
  WATER_CONTAINER_MAP,
  WATER_CONTAINERS,
  type CamelRuntimeState,
  type OasisStableSaveData,
  type WaterCollectionPointDef,
  type WaterContainerTypeId,
} from '../shared/oasisAndStable';
import type { FarmPlot, InventoryItem, PlayerProfile } from '../shared/types';

// ── WATER COLLECTION MODAL ────────────────────────────────────────────────────

interface WaterCollectionModalProps {
  station: WaterCollectionPointDef;
  profile: PlayerProfile;
  oasisState: OasisStableSaveData;
  nearbyPlot: FarmPlot | null;
  onFillContainer: (containerId: string) => void;
  onFillAll: () => void;
  onDrinkFromContainer: (containerId: string) => void;
  onWaterFarmFromContainer: (containerId: string, plotId: string) => void;
  onBuyContainer: (typeId: WaterContainerTypeId) => void;
  onClose: () => void;
}

export function WaterCollectionModal({
  station,
  profile,
  oasisState,
  nearbyPlot,
  onFillContainer,
  onFillAll,
  onDrinkFromContainer,
  onWaterFarmFromContainer,
  onBuyContainer,
  onClose,
}: WaterCollectionModalProps) {
  const [selectedId, setSelectedId] = useState<string>(oasisState.containers[0]?.id ?? '');
  const selected = oasisState.containers.find((c) => c.id === selectedId) ?? oasisState.containers[0] ?? null;
  const totalLiters = oasisState.containers.reduce((s, c) => s + c.fillLiters, 0);
  const totalCap = oasisState.containers.reduce((s, c) => s + WATER_CONTAINER_MAP[c.typeId].capacityLiters, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-[#d6b37a]/40 bg-[#14100c]/95 text-[#f4ead5] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d6b37a]/25 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-400/40 bg-sky-500/15 text-sky-300">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-wide text-[#f6e8c8]">{station.name}</h2>
              <p className="text-xs text-[#cbb894]">
                {station.description} · Quality: <span className="capitalize text-sky-300">{station.waterQuality}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#d6b37a]/25 p-1.5 text-[#cbb894] hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2 border-b border-[#d6b37a]/15 bg-black/25 px-5 py-2.5 text-xs">
          <div>
            <span className="text-[#9e8e70]">Thirst</span>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-sky-400" style={{ width: `${Math.round(profile.thirst)}%` }} />
              </div>
              <span className="font-semibold text-sky-200">{Math.round(profile.thirst)}%</span>
            </div>
          </div>
          <div>
            <span className="text-[#9e8e70]">Water Carried</span>
            <div className="mt-1 font-semibold text-[#f3e3c2]">
              {totalLiters.toFixed(1)} / {totalCap.toFixed(1)} L
            </div>
          </div>
          <div className="text-right">
            <span className="text-[#9e8e70]">Collected Total</span>
            <div className="mt-1 font-semibold text-amber-300">{oasisState.totalWaterCollected.toFixed(1)} L</div>
          </div>
        </div>

        <div className="grid max-h-[65vh] grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
          {/* Your Containers */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d6b37a]">Your Water Containers</h3>
              <button
                type="button"
                onClick={onFillAll}
                className="rounded border border-sky-400/40 bg-sky-500/20 px-2.5 py-1 text-[11px] font-medium text-sky-100 hover:bg-sky-500/30"
              >
                Fill All
              </button>
            </div>
            <div className="space-y-2">
              {oasisState.containers.map((c) => {
                const def = WATER_CONTAINER_MAP[c.typeId];
                const pct = Math.min(100, Math.round((c.fillLiters / def.capacityLiters) * 100));
                const isSel = selected?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left transition ${
                      isSel
                        ? 'border-sky-400/60 bg-sky-500/12'
                        : 'border-[#d6b37a]/20 bg-white/[0.03] hover:border-[#d6b37a]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#f4ead5]">{def.name}</span>
                      <span className="font-mono text-sky-200">
                        {c.fillLiters.toFixed(1)} / {def.capacityLiters.toFixed(1)} L ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/45">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {selected && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onFillContainer(selected.id)}
                  className="flex-1 rounded-lg border border-sky-400/50 bg-sky-600/35 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500/45"
                >
                  Fill {WATER_CONTAINER_MAP[selected.typeId].name}
                </button>
                <button
                  type="button"
                  disabled={selected.fillLiters < 0.25}
                  onClick={() => onDrinkFromContainer(selected.id)}
                  className="rounded-lg border border-emerald-400/40 bg-emerald-600/25 px-3 py-2 text-xs font-medium text-emerald-100 hover:bg-emerald-500/35 disabled:opacity-40"
                >
                  Drink
                </button>
                {nearbyPlot && (
                  <button
                    type="button"
                    disabled={selected.fillLiters < 0.5}
                    onClick={() => onWaterFarmFromContainer(selected.id, nearbyPlot.id)}
                    className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-600/25 px-3 py-2 text-xs font-medium text-amber-100 hover:bg-amber-500/35 disabled:opacity-40"
                  >
                    <Sprout className="h-3.5 w-3.5" />
                    Water Plot
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Buy Additional Containers */}
          <div>
            <h3 className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#d6b37a]">
              <span>Acquire Vessels</span>
              <span className="font-mono text-amber-300">${profile.gold}</span>
            </h3>
            <div className="space-y-2">
              {WATER_CONTAINERS.map((wc) => {
                const canAfford = profile.gold >= wc.price;
                return (
                  <div
                    key={wc.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#d6b37a]/20 bg-white/[0.03] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#f4ead5]">
                        <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: wc.colorHex }} />
                        {wc.name}
                      </div>
                      <p className="truncate text-[11px] text-[#9e8e70]">
                        {wc.capacityLiters} L · {wc.emptyWeightKg} kg
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyContainer(wc.id)}
                      className="shrink-0 rounded border border-amber-400/40 bg-amber-600/25 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/35 disabled:opacity-35"
                    >
                      ${wc.price}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── CAMEL STABLE & PACK INVENTORY MODAL ───────────────────────────────────────

interface CamelStableModalProps {
  profile: PlayerProfile;
  oasisState: OasisStableSaveData;
  initialCamelId?: string | null;
  onRentCamel: (camelId: string) => void;
  onBuyCamel: (camelId: string) => void;
  onFeedCamel: (camelId: string) => void;
  onWaterCamel: (camelId: string) => void;
  onToggleSaddle: (camelId: string) => void;
  onToggleBags: (camelId: string) => void;
  onMountCamel: (camelId: string) => void;
  onDismount: () => void;
  onStoreItem: (camelId: string, itemUid: string) => void;
  onRetrieveItem: (camelId: string, itemUid: string) => void;
  onClose: () => void;
}

export function CamelStableModal({
  profile,
  oasisState,
  initialCamelId,
  onRentCamel,
  onBuyCamel,
  onFeedCamel,
  onWaterCamel,
  onToggleSaddle,
  onToggleBags,
  onMountCamel,
  onDismount,
  onStoreItem,
  onRetrieveItem,
  onClose,
}: CamelStableModalProps) {
  const [tab, setTab] = useState<'available' | 'my_camels' | 'cargo'>(initialCamelId ? 'my_camels' : 'available');
  const [selectedId, setSelectedId] = useState<string>(initialCamelId ?? STABLE_CAMEL_DEFS[0].id);

  const now = Date.now();
  const isAvailableToPlayer = (st: CamelRuntimeState) => st.owned || st.rentedUntil > now;
  const myCamels = STABLE_CAMEL_DEFS.filter((d) => isAvailableToPlayer(oasisState.camels[d.id]));
  const selectedDef = STABLE_CAMEL_DEFS.find((d) => d.id === selectedId) ?? STABLE_CAMEL_DEFS[0];
  const selectedState = oasisState.camels[selectedDef.id];
  const isMountedThis = profile.mountedSpecies === `camel:${selectedDef.id}` || (profile.mountedSpecies === 'camel' && oasisState.activeCamelId === selectedDef.id);
  const usedKg = getCamelUsedWeightKg(selectedState);
  const maxKg = getCamelMaxCapacityKg(selectedDef, selectedState);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-[#d6b37a]/40 bg-[#14100c]/95 text-[#f4ead5] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d6b37a]/25 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold tracking-wide text-[#f6e8c8]">Great Oasis Royal Camel Stable</h2>
            <p className="text-xs text-[#cbb894]">
              Master Farid & Herders · Balance: <span className="font-mono font-semibold text-amber-300">${profile.gold}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#d6b37a]/25 p-1.5 text-[#cbb894] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-[#d6b37a]/20 bg-black/25 px-5 pt-2">
          {([
            ['available', 'Stable Herd', ShoppingBag],
            ['my_camels', `My Camels (${myCamels.length})`, Heart],
            ['cargo', 'Pack Cargo', Package],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 rounded-t-lg border-x border-t px-3.5 py-2 text-xs font-medium transition ${
                tab === key
                  ? 'border-[#d6b37a]/40 bg-[#1f1811] text-[#f6e8c8]'
                  : 'border-transparent text-[#9e8e70] hover:text-[#f4ead5]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="max-h-[66vh] overflow-y-auto p-5">
          {tab === 'available' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {STABLE_CAMEL_DEFS.map((def) => {
                const st = oasisState.camels[def.id];
                const rented = st.rentedUntil > now;
                const cap = getCamelMaxCapacityKg(def, st);
                return (
                  <div
                    key={def.id}
                    className="rounded-lg border border-[#d6b37a]/25 bg-white/[0.03] p-3.5"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="inline-block h-3 w-3 rounded-full border border-white/30" style={{ backgroundColor: def.coatHex }} />
                          <h3 className="text-sm font-semibold text-[#f6e8c8]">{def.name}</h3>
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-[#d6b37a]">
                            {def.type}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#b4a182]">{def.description}</p>
                      </div>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-[11px] text-[#cbb894]">
                      <div>Speed <span className="font-mono text-[#f4ead5]">{def.speedMult.toFixed(2)}×</span></div>
                      <div>Carry <span className="font-mono text-[#f4ead5]">{cap} kg</span></div>
                      <div>Zone <span className="capitalize text-[#f4ead5]">{def.homeZone}</span></div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {st.owned ? (
                        <button
                          type="button"
                          onClick={() => { setSelectedId(def.id); setTab('my_camels'); }}
                          className="flex-1 rounded border border-emerald-400/40 bg-emerald-600/25 px-2.5 py-1.5 text-xs font-semibold text-emerald-100"
                        >
                          Owned · Care & Ride
                        </button>
                      ) : rented ? (
                        <button
                          type="button"
                          onClick={() => { setSelectedId(def.id); setTab('my_camels'); }}
                          className="flex-1 rounded border border-sky-400/40 bg-sky-600/25 px-2.5 py-1.5 text-xs font-semibold text-sky-100"
                        >
                          Rented · Manage
                        </button>
                      ) : (
                        <>
                          {def.rentPrice > 0 && (
                            <button
                              type="button"
                              disabled={profile.gold < def.rentPrice}
                              onClick={() => onRentCamel(def.id)}
                              className="flex-1 rounded border border-sky-400/40 bg-sky-600/25 px-2.5 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-500/35 disabled:opacity-35"
                            >
                              Rent ${def.rentPrice}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={profile.gold < def.buyPrice}
                            onClick={() => onBuyCamel(def.id)}
                            className="flex-1 rounded border border-amber-400/40 bg-amber-600/30 px-2.5 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/40 disabled:opacity-35"
                          >
                            Buy ${def.buyPrice}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'my_camels' && (
            <div className="space-y-4">
              {myCamels.length === 0 ? (
                <p className="rounded-lg border border-[#d6b37a]/20 bg-white/[0.02] p-6 text-center text-xs text-[#b4a182]">
                  You do not own or rent a camel yet. Visit the Stable Herd tab to rent or purchase your desert companion!
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {myCamels.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSelectedId(d.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          selectedDef.id === d.id
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                            : 'border-[#d6b37a]/20 bg-white/[0.03] text-[#cbb894]'
                        }`}
                      >
                        {d.name} ({d.type})
                      </button>
                    ))}
                  </div>

                  <div className="rounded-lg border border-[#d6b37a]/25 bg-black/30 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-[#f6e8c8]">{selectedDef.name}</h3>
                        <p className="text-xs text-[#b4a182]">{selectedDef.description}</p>
                      </div>
                      {selectedDef.type !== 'young' && (
                        isMountedThis ? (
                          <button
                            type="button"
                            onClick={onDismount}
                            className="rounded-lg border border-rose-400/50 bg-rose-600/30 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500/40"
                          >
                            Dismount
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onMountCamel(selectedDef.id)}
                            className="rounded-lg border border-emerald-400/50 bg-emerald-600/30 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500/40"
                          >
                            Mount & Ride
                          </button>
                        )
                      )}
                    </div>

                    {/* Vitals */}
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <div className="flex justify-between text-[11px] text-[#cbb894]">
                          <span>Feed / Hay</span>
                          <span>{Math.round(selectedState.hunger)}%</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full bg-amber-400" style={{ width: `${selectedState.hunger}%` }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] text-[#cbb894]">
                          <span>Hydration</span>
                          <span>{Math.round(selectedState.thirst)}%</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full bg-sky-400" style={{ width: `${selectedState.thirst}%` }} />
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onFeedCamel(selectedDef.id)}
                        className="rounded-lg border border-amber-400/40 bg-amber-600/20 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-500/30"
                      >
                        Feed Hay ($8)
                      </button>
                      <button
                        type="button"
                        onClick={() => onWaterCamel(selectedDef.id)}
                        className="rounded-lg border border-sky-400/40 bg-sky-600/20 px-3 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-500/30"
                      >
                        Refill Water (from container / trough)
                      </button>
                      {selectedDef.type !== 'young' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onToggleSaddle(selectedDef.id)}
                            className="rounded-lg border border-[#d6b37a]/40 bg-white/10 px-3 py-1.5 text-xs font-medium text-[#f4ead5] hover:bg-white/15"
                          >
                            {selectedState.saddleEquipped ? 'Remove Saddle' : 'Equip Saddle'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleBags(selectedDef.id)}
                            className="rounded-lg border border-[#d6b37a]/40 bg-white/10 px-3 py-1.5 text-xs font-medium text-[#f4ead5] hover:bg-white/15"
                          >
                            {selectedState.bagsEquipped ? 'Detach Storage Bags' : 'Attach Storage Bags (+35 kg)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setTab('cargo')}
                            className="rounded-lg border border-emerald-400/35 bg-emerald-600/15 px-3 py-1.5 text-xs font-medium text-emerald-100 hover:bg-emerald-500/25"
                          >
                            Open Pack Cargo ({usedKg}/{maxKg} kg)
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'cargo' && (
            <div className="space-y-3">
              {myCamels.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#b4a182]">Acquire a riding or pack camel to store expedition cargo.</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d6b37a]/25 bg-black/30 px-3.5 py-2 text-xs">
                    <span className="font-semibold text-[#f6e8c8]">
                      {selectedDef.name} Cargo Hold
                    </span>
                    <span className="font-mono text-amber-300">
                      {usedKg.toFixed(1)} / {maxKg.toFixed(1)} kg used ({Math.max(0, maxKg - usedKg).toFixed(1)} kg free)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#d6b37a]">Backpack Items</h4>
                      <div className="max-h-56 space-y-1.5 overflow-y-auto">
                        {profile.inventory.length === 0 ? (
                          <p className="text-xs text-[#8f7f63]">Backpack is empty.</p>
                        ) : profile.inventory.map((it: InventoryItem) => (
                          <div key={it.uid} className="flex items-center justify-between gap-2 rounded border border-[#d6b37a]/15 bg-white/[0.03] px-2.5 py-1.5 text-xs">
                            <div className="min-w-0 truncate">
                              <span className="text-[#f4ead5]">{it.name}</span>{' '}
                              <span className="text-[#9e8e70]">×{it.quantity} ({((it.weightKg || 0.25) * it.quantity).toFixed(1)} kg)</span>
                            </div>
                            <button
                              type="button"
                              disabled={maxKg <= 0 || usedKg + (it.weightKg || 0.25) * it.quantity > maxKg}
                              onClick={() => onStoreItem(selectedDef.id, it.uid)}
                              className="shrink-0 rounded border border-amber-400/40 bg-amber-600/20 px-2 py-0.5 text-[10px] font-medium text-amber-100 disabled:opacity-35"
                            >
                              Load
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#d6b37a]">Stored on Camel</h4>
                      <div className="max-h-56 space-y-1.5 overflow-y-auto">
                        {selectedState.storedItems.length === 0 ? (
                          <p className="text-xs text-[#8f7f63]">No cargo loaded yet.</p>
                        ) : selectedState.storedItems.map((it: InventoryItem) => (
                          <div key={it.uid} className="flex items-center justify-between gap-2 rounded border border-emerald-400/20 bg-emerald-500/5 px-2.5 py-1.5 text-xs">
                            <div className="min-w-0 truncate">
                              <span className="text-[#f4ead5]">{it.name}</span>{' '}
                              <span className="text-[#9e8e70]">×{it.quantity}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRetrieveItem(selectedDef.id, it.uid)}
                              className="shrink-0 rounded border border-emerald-400/40 bg-emerald-600/20 px-2 py-0.5 text-[10px] font-medium text-emerald-100"
                            >
                              Take
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
