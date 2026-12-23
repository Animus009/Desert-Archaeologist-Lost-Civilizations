import React from 'react';
import { Backpack, Coins, Gem, Shield, ShoppingBag, Sparkles, Truck, Wrench, X } from 'lucide-react';
import { RARITY_MAP } from '../shared/catalog';
import {
  getBackpackSlotLimit,
  getShopOfferPrice,
  SHOP_CATALOG,
  SHOP_MAP,
  type ShopId,
} from '../shared/treasureLoot';
import type { PlayerProfile } from '../shared/types';

interface ShopModalProps {
  shopId: ShopId;
  profile: PlayerProfile;
  onClose: () => void;
  onSellItem: (shopId: ShopId, itemUid: string) => void;
  onSellAll: (shopId: ShopId) => void;
  onBuyItem: (catalogId: string) => void;
}

const SHOP_ICON: Record<ShopId, React.ReactNode> = {
  treasure_buyer: <Coins className="w-5 h-5 text-[#f5be4f]" />,
  antique_shop: <Gem className="w-5 h-5 text-[#2ea89c]" />,
  general_store: <ShoppingBag className="w-5 h-5 text-[#e6c37a]" />,
  tool_shop: <Wrench className="w-5 h-5 text-[#93c5fd]" />,
  backpack_shop: <Backpack className="w-5 h-5 text-[#d4a65e]" />,
  vehicle_garage: <Truck className="w-5 h-5 text-[#38bdf8]" />,
};

export const ShopModal: React.FC<ShopModalProps> = ({
  shopId,
  profile,
  onClose,
  onSellItem,
  onSellAll,
  onBuyItem,
}) => {
  const shop = SHOP_MAP[shopId];
  const isBuyer = shopId === 'treasure_buyer' || shopId === 'antique_shop';
  const slotLimit = getBackpackSlotLimit(profile.backpackTier);
  const sellableItems = profile.inventory.filter((i) => i.kind === 'artifact');
  const totalUnprotectedValue = sellableItems
    .filter((i) => !i.protected)
    .reduce((sum, i) => sum + getShopOfferPrice(shopId, i) * i.quantity, 0);
  const catalogItems = SHOP_CATALOG.filter((c) => c.shopId === shopId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4 pointer-events-auto">
      <div className="w-full max-w-2xl max-h-[84vh] flex flex-col rounded-xl border border-[#d8a64f]/55 bg-[#1b140e]/96 text-[#f5ecd9] shadow-2xl overflow-hidden">
        {/* Header with Shopkeeper Identity */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/10 bg-[#261c13]/90">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg border border-white/15 bg-black/30 flex items-center justify-center shrink-0">
              {SHOP_ICON[shopId]}
            </div>
            <div>
              <h2 className="text-base font-bold text-[#f5ecd9] leading-tight">{shop.name}</h2>
              <p className="text-[11px] text-[#e6c37a] mt-0.5">
                {shop.keeperName} · {shop.keeperRole}
              </p>
              <p className="text-[11px] text-[#c2ad8d] italic mt-1 leading-snug">
                &ldquo;{shop.keeperGreeting}&rdquo;
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg border border-white/15 hover:bg-white/10 text-[#c2ad8d] hover:text-white cursor-pointer"
            title="Close shop"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Player Quick Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-black/25 border-b border-white/10 text-[11px]">
          <div className="flex items-center gap-4">
            <span className="font-mono-tabular text-[#f5be4f] font-semibold">
              Balance: ${profile.gold.toLocaleString()}
            </span>
            <span className="font-mono-tabular text-[#c8b391]">
              Pack Slots: {profile.inventory.length}/{slotLimit}
            </span>
            <span className="font-mono-tabular text-[#2ea89c]">
              Total Earned: ${(profile.totalTreasureEarned ?? 0).toLocaleString()}
            </span>
          </div>
          {shopId === 'antique_shop' && (
            <span className="inline-flex items-center gap-1 text-[#2ea89c] font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> +28–45% Rare Bonus
            </span>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {isBuyer ? (
            <>
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-[#d8a64f] uppercase tracking-wider">
                  Your Treasures ({sellableItems.length})
                </p>
                {totalUnprotectedValue > 0 && (
                  <button
                    onClick={() => onSellAll(shopId)}
                    className="px-3 py-1.5 rounded-lg bg-[#d8a64f] hover:bg-[#e7b963] text-[#1a130c] font-bold text-xs cursor-pointer transition"
                  >
                    Sell All Treasures (${totalUnprotectedValue.toLocaleString()})
                  </button>
                )}
              </div>

              {sellableItems.length === 0 ? (
                <div className="rounded-lg border border-white/10 bg-black/25 p-8 text-center">
                  <p className="text-sm text-[#e6d6b8] font-medium">No treasures in your backpack</p>
                  <p className="text-xs text-[#a59173] mt-1">
                    Walk outside Great Oasis into the sand dunes, equip your shovel, and Left-Click to dig!
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {sellableItems.map((item) => {
                    const rDef = RARITY_MAP[item.rarity] ?? RARITY_MAP.common;
                    const est = item.artifact?.marketValue ?? item.value;
                    const offer = getShopOfferPrice(shopId, item) * item.quantity;
                    const bonusPct = Math.round(((offer / Math.max(1, est)) - 1) * 100);
                    return (
                      <div
                        key={item.uid}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/12 bg-black/28 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: rDef.color }}
                            />
                            <p className="text-xs font-semibold text-[#f5ecd9] truncate">{item.name}</p>
                            {item.protected && (
                              <span title="Protected" className="text-[#38bdf8]">
                                <Shield className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-[#b4a081] mt-0.5">
                            <span style={{ color: rDef.color }} className="font-semibold uppercase">{rDef.name}</span>
                            {' · '}
                            {item.artifact?.condition ?? 'preserved'}
                            {' · '}
                            {item.weightKg} kg
                            {' · Est. '}
                            <span className="font-mono-tabular">${est.toLocaleString()}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="text-right">
                            <p className="text-xs font-bold font-mono-tabular text-[#f5be4f]">
                              ${offer.toLocaleString()}
                            </p>
                            {bonusPct !== 0 && (
                              <p className={`text-[9px] font-mono-tabular ${bonusPct > 0 ? 'text-[#4ade80]' : 'text-[#fca5a5]'}`}>
                                {bonusPct > 0 ? `+${bonusPct}%` : `${bonusPct}%`}
                              </p>
                            )}
                          </div>
                          <button
                            disabled={Boolean(item.protected)}
                            onClick={() => onSellItem(shopId, item.uid)}
                            className="px-3 py-1.5 rounded-md border border-[#d8a64f]/60 bg-[#d8a64f]/20 hover:bg-[#d8a64f] hover:text-[#1a130c] disabled:opacity-40 text-[11px] font-semibold cursor-pointer transition"
                          >
                            Sell
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#d8a64f] uppercase tracking-wider mb-1">
                Available Goods & Upgrades
              </p>
              {catalogItems.map((c) => {
                const ownedUpgrade = c.kind === 'upgrade' && Boolean(profile.ownedUpgrades?.includes(c.refId));
                const ownedTool = c.kind === 'tool' && profile.inventory.some((i) => i.refId === c.refId);
                const ownedPack = c.kind === 'backpack' && Boolean(c.tier && profile.backpackTier >= c.tier);
                const ownedVehicle = c.kind === 'vehicle' && Boolean(profile.ownedTransports?.includes(c.refId));
                const isEquippedVehicle = ownedVehicle && profile.mountedSpecies === c.refId;
                const disabled = ownedUpgrade || ownedTool || ownedPack || isEquippedVehicle || (!ownedVehicle && profile.gold < c.price);

                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/12 bg-black/28 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-[#f5ecd9]">{c.name}</p>
                        <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded bg-white/10 text-[#e6c37a]">
                          {c.statLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#b4a081] mt-0.5 leading-snug">{c.description}</p>
                    </div>
                    <button
                      disabled={disabled}
                      onClick={() => onBuyItem(c.id)}
                      className="shrink-0 px-3.5 py-1.5 rounded-lg bg-[#2ea89c] hover:bg-[#38c0b3] disabled:bg-white/10 disabled:text-[#8f7d62] text-[#0c1a18] font-bold text-xs cursor-pointer transition font-mono-tabular"
                    >
                      {ownedUpgrade || ownedTool || ownedPack
                        ? 'Owned'
                        : isEquippedVehicle
                          ? 'Equipped'
                          : ownedVehicle
                            ? 'Equip'
                            : `$${c.price.toLocaleString()}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
