import React, { useEffect, useRef, useState } from 'react';
import { Compass, Maximize2, Minus, Navigation, Plus } from 'lucide-react';
import { ANCIENT_MONUMENTS } from '../shared/monuments';
import { OASIS_HOUSES, SHOP_BUILDINGS } from '../shared/treasureLoot';
import type { PlayerBase, RaidRecord, RemotePlayerSnapshot, StormBreakerEventState } from '../shared/types';
import { getTerrainHeight, OASIS_POOL_CENTER, SETTLEMENTS } from '../shared/worldData';

interface MinimapProps {
  x: number;
  z: number;
  yaw: number;
  regionName: string;
  players: RemotePlayerSnapshot[];
  myId: string;
  bases: PlayerBase[];
  nearbyDigSpots: Array<{ id: string; x: number; z: number }>;
  nearbyPirates: Array<{ x: number; z: number }>;
  nearbyNpcs?: Array<{ id: string; name: string; x: number; z: number; rare: boolean }>;
  nearbyPortals?: Array<{ id: string; name: string; x: number; z: number }>;
  nearbyBosses?: Array<{ id: string; name: string; x: number; z: number; alive: boolean }>;
  stormEvent: StormBreakerEventState;
  activeRaids: RaidRecord[];
  onOpenWorldMap: () => void;
  onSetWaypoint?: (x: number, z: number, label: string) => void;
  customSize?: number;
  questDest?: { x: number; z: number; label: string } | null;
  discoveredUndergroundIds?: string[];
  discoveredMonumentIds?: string[];
  opacity?: number;
}

/**
 * Detailed top-down terrain-shaded Minimap backed by real world coordinates:
 * sand dune elevation shading, roads, Great Oasis lagoon, physical shops & houses,
 * all 27 colossal ancient monuments, NPCs, teammates, waypoint line & distance.
 * Intentionally omits marked excavation sites so digging stays organic.
 */
export const Minimap: React.FC<MinimapProps> = ({
  x,
  z,
  yaw,
  regionName,
  players,
  myId,
  bases,
  nearbyPirates,
  nearbyNpcs = [],
  nearbyPortals = [],
  nearbyBosses = [],
  stormEvent,
  activeRaids,
  onOpenWorldMap,
  onSetWaypoint,
  customSize = 148,
  questDest = null,
  discoveredUndergroundIds = [],
  discoveredMonumentIds = [],
  opacity = 0.94,
}) => {
  const [zoom, setZoom] = useState(0.95); // pixels per meter
  const [northLocked, setNorthLocked] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastDrawRef = useRef(0);

  // Clamp strictly inside small mobile / laptop screens
  const size = Math.max(108, Math.min(200, customSize));
  const r = size / 2;

  useEffect(() => {
    const now = performance.now();
    if (now - lastDrawRef.current < 85) return;
    lastDrawRef.current = now;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.clip();

    // Base warm desert tone
    ctx.fillStyle = '#382a1a';
    ctx.fillRect(0, 0, size, size);

    // Apply player-up or north-up rotation around minimap center
    ctx.translate(r, r);
    if (!northLocked) ctx.rotate(yaw);

    // 1. Sample actual terrain elevation grid for dune shading & oasis vegetation
    const stepPx = 6;
    const half = r + 10;
    for (let py = -half; py < half; py += stepPx) {
      for (let px = -half; px < half; px += stepPx) {
        if (px * px + py * py > half * half) continue;
        const wx = x + px / zoom;
        const wz = z + py / zoom;
        const dPool = Math.hypot(wx - OASIS_POOL_CENTER.x, wz - OASIS_POOL_CENTER.z);
        if (dPool < OASIS_POOL_CENTER.radius + 0.6) {
          ctx.fillStyle = dPool < OASIS_POOL_CENTER.radius * 0.5 ? '#1b7c87' : '#2a9ca0';
        } else if (dPool < OASIS_POOL_CENTER.radius + 11) {
          ctx.fillStyle = '#486e40';
        } else {
          const h = getTerrainHeight(wx, wz);
          const shade = Math.max(-1, Math.min(1, h / 12));
          const rr = Math.round(166 + shade * 42);
          const gg = Math.round(132 + shade * 30);
          const bb = Math.round(84 + shade * 18);
          ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
        }
        ctx.fillRect(px, py, stepPx + 0.5, stepPx + 0.5);
      }
    }

    // 2. Main North-South caravan road through Great Oasis
    ctx.fillStyle = 'rgba(222, 198, 152, 0.72)';
    const roadW = Math.max(2, 4.4 * zoom);
    ctx.fillRect((-x) * zoom - roadW * 0.5, (-120 - z) * zoom, roadW, 240 * zoom);

    // 3. Real Oasis residential houses & 6 enterable shop footprints
    ctx.fillStyle = 'rgba(128, 92, 58, 0.9)';
    for (const h of OASIS_HOUSES) {
      const sx = (h.x - x) * zoom;
      const sz = (h.z - z) * zoom;
      if (Math.hypot(sx, sz) > half) continue;
      ctx.fillRect(sx - 2.5, sz - 2.5, 5, 5);
    }
    for (const sh of SHOP_BUILDINGS) {
      const sx = (sh.x - x) * zoom;
      const sz = (sh.z - z) * zoom;
      if (Math.hypot(sx, sz) > half) continue;
      ctx.fillStyle = sh.accentHex || '#d8a64f';
      ctx.strokeStyle = '#14100c';
      ctx.lineWidth = 0.8;
      ctx.fillRect(sx - 3.6, sz - 3.2, 7.2, 6.4);
      ctx.strokeRect(sx - 3.6, sz - 3.2, 7.2, 6.4);
    }

    // 4. Settlements
    ctx.fillStyle = '#e6d3ad';
    for (const s of SETTLEMENTS.slice(0, 40)) {
      const sx = (s.x - x) * zoom;
      const sz = (s.z - z) * zoom;
      if (Math.hypot(sx, sz) > half || (s.x === 0 && s.z === 0)) continue;
      ctx.fillRect(sx - 2.2, sz - 2.2, 4.4, 4.4);
    }

    // 5. All 27 Colossal Ancient Monuments (clamped nicely as amber glyphs inside range)
    for (const m of ANCIENT_MONUMENTS) {
      const dx = (m.x - x) * zoom;
      const dz = (m.z - z) * zoom;
      const d = Math.hypot(dx, dz);
      if (d > half * 1.45) continue;
      const known = discoveredMonumentIds.includes(m.id);
      const px = d <= r - 8 ? dx : (dx / d) * (r - 8);
      const pz = d <= r - 8 ? dz : (dz / d) * (r - 8);
      ctx.fillStyle = known ? '#fbbf24' : '#b45309';
      ctx.strokeStyle = '#14100c';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(px, pz - 4);
      ctx.lineTo(px + 3.6, pz + 3.2);
      ctx.lineTo(px - 3.6, pz + 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 6. Player Bases
    for (const b of bases) {
      const dx = (b.x - x) * zoom;
      const dz = (b.z - z) * zoom;
      const d = Math.hypot(dx, dz);
      const px = d <= r - 8 ? dx : (dx / d) * (r - 8);
      const pz = d <= r - 8 ? dz : (dz / d) * (r - 8);
      const raided = activeRaids.some((ar) => ar.baseId === b.id);
      ctx.fillStyle = raided ? '#ef4444' : b.ownerId === myId ? '#38bdf8' : '#d8a64f';
      ctx.strokeStyle = '#14100c';
      ctx.lineWidth = 1;
      ctx.fillRect(px - 3.2, pz - 3.2, 6.4, 6.4);
      ctx.strokeRect(px - 3.2, pz - 3.2, 6.4, 6.4);
    }

    // 7. Underground entrances
    for (const ug of nearbyPortals) {
      const dist = Math.hypot(ug.x - x, ug.z - z);
      if (!discoveredUndergroundIds.includes(ug.id) && dist > 38) continue;
      const sx = (ug.x - x) * zoom;
      const sz = (ug.z - z) * zoom;
      if (Math.hypot(sx, sz) > half) continue;
      ctx.fillStyle = '#818cf8';
      ctx.fillRect(sx - 3, sz - 3, 6, 6);
    }

    // 8. NPCs & Bosses & Pirates
    for (const n of nearbyNpcs) {
      const dist = Math.hypot(n.x - x, n.z - z);
      if (dist > (n.rare ? 160 : 85)) continue;
      const dx = (n.x - x) * zoom;
      const dz = (n.z - z) * zoom;
      const d = Math.hypot(dx, dz);
      const px = d <= r - 7 ? dx : (dx / d) * (r - 7);
      const pz = d <= r - 7 ? dz : (dz / d) * (r - 7);
      ctx.fillStyle = n.rare ? '#7be3ff' : '#2ea89c';
      ctx.beginPath();
      ctx.arc(px, pz, n.rare ? 3.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const bs of nearbyBosses) {
      if (!bs.alive || Math.hypot(bs.x - x, bs.z - z) > 180) continue;
      const dx = (bs.x - x) * zoom;
      const dz = (bs.z - z) * zoom;
      const d = Math.hypot(dx, dz);
      const px = d <= r - 7 ? dx : (dx / d) * (r - 7);
      const pz = d <= r - 7 ? dz : (dz / d) * (r - 7);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(px, pz, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#dc2626';
    for (const pr of nearbyPirates) {
      const sx = (pr.x - x) * zoom;
      const sz = (pr.z - z) * zoom;
      if (Math.hypot(sx, sz) > half) continue;
      ctx.beginPath();
      ctx.arc(sx, sz, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 9. Remote teammates
    for (const pl of players) {
      if (pl.id === myId) continue;
      const dx = (pl.x - x) * zoom;
      const dz = (pl.z - z) * zoom;
      const d = Math.hypot(dx, dz);
      const px = d <= r - 8 ? dx : (dx / d) * (r - 8);
      const pz = d <= r - 8 ? dz : (dz / d) * (r - 8);
      ctx.fillStyle = pl.color || '#4ade80';
      ctx.strokeStyle = '#14100c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, pz, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 10. Waypoint navigation line & marker
    if (questDest) {
      const dx = (questDest.x - x) * zoom;
      const dz = (questDest.z - z) * zoom;
      const d = Math.hypot(dx, dz);
      const px = d <= r - 8 ? dx : (dx / d) * (r - 8);
      const pz = d <= r - 8 ? dz : (dz / d) * (r - 8);
      ctx.strokeStyle = 'rgba(251,191,36,0.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(px, pz);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#14100c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, pz, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 11. Storm Breaker merchant marker
    if (stormEvent.active && !stormEvent.soldOut) {
      const dx = (stormEvent.merchantX - x) * zoom;
      const dz = (stormEvent.merchantZ - z) * zoom;
      const d = Math.hypot(dx, dz);
      const px = d <= r - 8 ? dx : (dx / d) * (r - 8);
      const pz = d <= r - 8 ? dz : (dz / d) * (r - 8);
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(px, pz, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // North letter
    ctx.fillStyle = '#f5ecd9';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -(r - 12));

    ctx.restore();

    // Subtle cartographic outer vignette & gold ring
    const grad = ctx.createRadialGradient(r, r, r * 0.68, r, r, r);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(14,11,8,0.62)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.fill();

    // Player heading arrow (always centered)
    ctx.save();
    ctx.translate(r, r);
    ctx.rotate(northLocked ? -yaw : 0);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#14100c';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [x, z, yaw, zoom, northLocked, size, r, players, myId, bases, nearbyPirates, nearbyNpcs, nearbyPortals, nearbyBosses, stormEvent, activeRaids, questDest, discoveredUndergroundIds, discoveredMonumentIds]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onSetWaypoint) return;
    const rect = e.currentTarget.getBoundingClientRect();
    let dx = e.clientX - rect.left - r;
    let dz = e.clientY - rect.top - r;
    if (!northLocked) {
      const c = Math.cos(-yaw);
      const s = Math.sin(-yaw);
      const rx = dx * c - dz * s;
      const rz = dx * s + dz * c;
      dx = rx;
      dz = rz;
    }
    const wx = Math.round(x + dx / zoom);
    const wz = Math.round(z + dz / zoom);
    onSetWaypoint(wx, wz, `Waypoint (${wx}, ${wz})`);
  };

  const wpDist = questDest ? Math.round(Math.hypot(questDest.x - x, questDest.z - z)) : null;

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1 max-w-full" style={{ opacity }}>
      <div className="relative rounded-full border-2 border-[#d8a64f]/75 bg-[#1a140e]/92 shadow-xl overflow-hidden shrink-0" style={{ width: size, height: size }}>
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block cursor-crosshair"
          style={{ width: size, height: size }}
          title="Click to place a navigation waypoint"
        />
      </div>

      {/* Coords + Waypoint Distance */}
      <div className="flex items-center gap-1.5 rounded-md bg-[#14100c]/92 border border-[#d8a64f]/35 px-2 py-0.5 text-[10px] max-w-[205px]">
        <span className="font-medium text-[#f5ecd9] truncate">{regionName}</span>
        <span className="text-[#b8a382] font-mono-tabular shrink-0">
          {Math.round(x)}, {Math.round(z)}
        </span>
      </div>
      {wpDist !== null && questDest && (
        <div className="flex items-center gap-1 rounded bg-[#231b12]/92 border border-[#fbbf24]/50 px-2 py-0.5 text-[10px] text-[#fde68a] max-w-[205px]">
          <Navigation className="w-2.5 h-2.5 shrink-0" />
          <span className="truncate">{questDest.label}</span>
          <span className="font-mono-tabular shrink-0">{wpDist}m</span>
        </div>
      )}

      <div className="flex items-center gap-1">
        <button onClick={() => setZoom((z0) => Math.max(0.32, z0 * 0.78))} className="p-1 rounded bg-[#14100c]/92 border border-[#d8a64f]/35 text-[#f5ecd9] hover:border-[#d8a64f]" title="Zoom out">
          <Minus className="w-3 h-3" />
        </button>
        <button onClick={() => setZoom((z0) => Math.min(2.8, z0 * 1.3))} className="p-1 rounded bg-[#14100c]/92 border border-[#d8a64f]/35 text-[#f5ecd9] hover:border-[#d8a64f]" title="Zoom in">
          <Plus className="w-3 h-3" />
        </button>
        <button onClick={() => setNorthLocked((v) => !v)} className={`p-1 rounded border text-xs ${northLocked ? 'bg-[#d8a64f] text-[#14100c] border-[#d8a64f]' : 'bg-[#14100c]/92 text-[#f5ecd9] border-[#d8a64f]/35'}`} title={northLocked ? 'North-Up Mode' : 'Rotate With Player'}>
          <Compass className="w-3 h-3" />
        </button>
        <button onClick={onOpenWorldMap} className="p-1 rounded bg-[#14100c]/92 border border-[#d8a64f]/35 text-[#f5ecd9] hover:border-[#d8a64f]" title="Open Full World Map (M)">
          <Maximize2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
