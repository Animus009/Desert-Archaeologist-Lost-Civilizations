import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Landmark,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
  Store,
  X,
} from 'lucide-react';
import { LIVING_TRAILS, sampleTrail } from '../shared/desertLivingWorld';
import { ANCIENT_MONUMENTS, CIVILIZATION_PALETTES } from '../shared/monuments';
import { MOUNTAIN_VALLEY_LOCATIONS, TRIBAL_SETTLEMENTS } from '../shared/mountainsAndValleys';
import { SHOP_BUILDINGS } from '../shared/treasureLoot';
import type { CustomMarker, PlayerBase, StormBreakerEventState } from '../shared/types';
import {
  OASIS_POOL_CENTER,
  REGIONS,
  SETTLEMENTS,
  WORLD_POIS,
  WORLD_SIZE,
  WORLD_STATS,
} from '../shared/worldData';
import { renderContinentAtlasBase } from './atlasTerrainRenderer';

interface WorldMapModalProps {
  playerX: number;
  playerZ: number;
  playerYaw?: number;
  discoveredRegions: string[];
  discoveredLandmarks?: string[];
  bases: PlayerBase[];
  markers: CustomMarker[];
  stormEvent: StormBreakerEventState;
  onAddMarker: (x: number, z: number, label: string, kind: CustomMarker['kind']) => void;
  onRemoveMarker: (id: string) => void;
  onClose: () => void;
}

/** Build SVG polyline string along real Catmull-Rom living desert trail */
function buildTrailPath(
  trailIdx: number,
  toMapX: (wx: number) => number,
  toMapY: (wz: number) => number,
): string {
  const trail = LIVING_TRAILS[trailIdx];
  const pts: string[] = [];
  const samples = 24;
  for (let i = 0; i <= samples; i++) {
    const p = sampleTrail(trail, i / samples);
    pts.push(`${toMapX(p.x).toFixed(1)},${toMapY(p.z).toFixed(1)}`);
  }
  return pts.join(' ');
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  playerX,
  playerZ,
  playerYaw = 0,
  discoveredRegions,
  discoveredLandmarks = [],
  bases,
  markers,
  stormEvent,
  onAddMarker,
  onRemoveMarker,
  onClose,
}) => {
  const [showCities, setShowCities] = useState(true);
  const [showMonuments, setShowMonuments] = useState(true);
  const [showShops, setShowShops] = useState(true);
  const [showPois, setShowPois] = useState(true);
  const [showBases, setShowBases] = useState(true);
  const [pinLabel, setPinLabel] = useState('Waypoint');
  const [query, setQuery] = useState('');
  const [zoom, setZoom] = useState(1); // 1 = full continent, up to 28 = close oasis view
  const [center, setCenter] = useState<{ x: number; z: number }>({ x: 0, z: 0 });
  const [dragging, setDragging] = useState<{ sx: number; sy: number; cx: number; cz: number } | null>(null);
  const [selectedInfo, setSelectedInfo] = useState<{ name: string; sub: string; x: number; z: number } | null>(null);

  const mapSize = 560;
  const viewSpan = WORLD_SIZE / zoom;
  const toMapX = (wx: number) => ((wx - center.x) / viewSpan + 0.5) * mapSize;
  const toMapY = (wz: number) => ((wz - center.z) / viewSpan + 0.5) * mapSize;
  const fromMapX = (px: number) => center.x + (px / mapSize - 0.5) * viewSpan;
  const fromMapZ = (py: number) => center.z + (py / mapSize - 0.5) * viewSpan;

  // Cached shaded-relief topographic terrain canvas generated strictly from real world height & biome data
  const atlasBase = useMemo(
    () => renderContinentAtlasBase(discoveredRegions, 768),
    [discoveredRegions],
  );

  // Full world image bounds mapped smoothly into current pan/zoom SVG viewport
  const imgLeft = toMapX(-WORLD_SIZE * 0.5);
  const imgTop = toMapY(-WORLD_SIZE * 0.5);
  const imgSpan = zoom * mapSize;

  // 3-tier Zoom LOD
  const showMediumDetails = zoom >= 2.6;
  const showDetailNames = zoom >= 3.2;
  const showCloseDetails = zoom >= 9.0;

  // Dynamic cartographic scale bar calculation
  const scaleInfo = useMemo(() => {
    const metersPerPx = viewSpan / mapSize;
    const candidates = [50, 100, 250, 500, 1000, 2000, 5000, 10000, 20000];
    let bestM = 1000;
    for (const c of candidates) {
      const px = c / metersPerPx;
      if (px >= 42 && px <= 118) {
        bestM = c;
        break;
      }
    }
    return {
      px: bestM / metersPerPx,
      label: bestM >= 1000 ? `${bestM / 1000} km` : `${bestM} m`,
    };
  }, [viewSpan]);

  // Coordinate grid intervals adapted to zoom level
  const gridTicks = useMemo(() => {
    const stepM = zoom < 2 ? 16000 : zoom < 6 ? 8000 : zoom < 14 ? 2000 : 500;
    const xs: number[] = [];
    const zs: number[] = [];
    const minX = center.x - viewSpan * 0.55;
    const maxX = center.x + viewSpan * 0.55;
    const minZ = center.z - viewSpan * 0.55;
    const maxZ = center.z + viewSpan * 0.55;
    const startX = Math.floor(minX / stepM) * stepM;
    const startZ = Math.floor(minZ / stepM) * stepM;
    for (let x = startX; x <= maxX; x += stepM) xs.push(x);
    for (let z = startZ; z <= maxZ; z += stepM) zs.push(z);
    return { xs, zs };
  }, [center.x, center.z, viewSpan, zoom]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: Array<{ id: string; name: string; kind: string; x: number; z: number; sub: string }> = [
      ...SHOP_BUILDINGS.map((s) => ({ id: s.id, name: s.name, kind: 'Shop', x: s.x, z: s.z, sub: `Great Oasis · ${s.keeperName}` })),
      ...ANCIENT_MONUMENTS.map((m) => ({ id: m.id, name: m.name, kind: 'Monument', x: m.x, z: m.z, sub: `${CIVILIZATION_PALETTES[m.civilization].name} · ${m.interiorLabel}` })),
      ...REGIONS.map((r) => ({ id: r.id, name: r.name, kind: 'Region', x: r.centerX, z: r.centerZ, sub: `${r.areaKm2} km² · Danger ${r.dangerLevel}` })),
      ...SETTLEMENTS.slice(0, 24).map((s) => ({ id: s.id, name: s.name, kind: 'Town', x: s.x, z: s.z, sub: s.kind.replace('_', ' ') })),
    ];
    if (!q) return list.slice(0, 32);
    return list.filter((item) => item.name.toLowerCase().includes(q) || item.kind.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q)).slice(0, 36);
  }, [query]);

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    setZoom((z0) => Math.max(1, Math.min(28, z0 * (e.deltaY > 0 ? 0.8 : 1.25))));
  };

  const handlePointerDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button === 0) {
      setDragging({ sx: e.clientX, sy: e.clientY, cx: center.x, cz: center.z });
    }
  };

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!dragging) return;
    const dx = ((e.clientX - dragging.sx) / mapSize) * viewSpan;
    const dz = ((e.clientY - dragging.sy) / mapSize) * viewSpan;
    setCenter({ x: dragging.cx - dx, z: dragging.cz - dz });
  };

  const handlePointerUp = (e: React.MouseEvent<SVGSVGElement>) => {
    if (dragging && Math.hypot(e.clientX - dragging.sx, e.clientY - dragging.sy) < 5) {
      const rect = e.currentTarget.getBoundingClientRect();
      const rx = ((e.clientX - rect.left) / rect.width) * mapSize;
      const ry = ((e.clientY - rect.top) / rect.height) * mapSize;
      const wx = Math.round(fromMapX(rx));
      const wz = Math.round(fromMapZ(ry));
      onAddMarker(wx, wz, pinLabel.trim() || 'Waypoint', 'pin');
      setSelectedInfo({ name: pinLabel.trim() || 'Waypoint', sub: `${wx}, ${wz}`, x: wx, z: wz });
    }
    setDragging(null);
  };

  const focusLocation = (x: number, z: number, name: string, sub: string, targetZoom = 12) => {
    setCenter({ x, z });
    setZoom(Math.max(zoom, targetZoom));
    setSelectedInfo({ name, sub, x, z });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-6xl rounded-xl border border-[#d8a64f]/55 bg-[#16110d] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#d8a64f]/20 bg-[#1b140d] shrink-0">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold tracking-wide text-[#f5ecd9]">
              Continent Atlas — {ANCIENT_MONUMENTS.length} Ancient Monuments · 64 km × 64 km
            </h2>
            <p className="text-[11px] text-[#c7b28f]">
              {WORLD_STATS.regions} regions · {WORLD_STATS.cities} cities · {SHOP_BUILDINGS.length} Oasis shops · Shaded-Relief Survey · Drag to pan · Scroll to zoom · Click to place waypoint
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setZoom((z) => Math.max(1, z * 0.72))} className="p-1.5 rounded bg-white/10 text-[#f5ecd9] hover:bg-white/20 cursor-pointer" title="Zoom out"><Minus className="w-4 h-4" /></button>
            <span className="text-[11px] font-mono-tabular text-[#e6c37a] px-1.5">{zoom.toFixed(1)}×</span>
            <button onClick={() => setZoom((z) => Math.min(28, z * 1.4))} className="p-1.5 rounded bg-white/10 text-[#f5ecd9] hover:bg-white/20 cursor-pointer" title="Zoom in"><Plus className="w-4 h-4" /></button>
            <button onClick={() => { setCenter({ x: playerX, z: playerZ }); setZoom(16); }} className="px-2.5 py-1.5 rounded bg-[#2ea89c]/25 border border-[#2ea89c]/65 text-[#7be3ff] text-xs flex items-center gap-1 hover:bg-[#2ea89c]/35 cursor-pointer" title="Center on player">
              <Crosshair className="w-3.5 h-3.5" /> Me
            </button>
            <button onClick={() => { setCenter({ x: 0, z: 0 }); setZoom(1); }} className="px-2.5 py-1.5 rounded bg-white/10 text-[#f5ecd9] text-xs hover:bg-white/20 cursor-pointer">Reset</button>
            <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-[#b8a382] hover:text-white cursor-pointer" title="Close Map"><X className="w-5 h-5" /></button>
          </div>
        </div>

        {/* Body Grid */}
        <div className="flex-1 min-h-0 overflow-hidden grid grid-cols-1 lg:grid-cols-[1fr_296px]">
          <div className="relative bg-[#1d160f] flex items-center justify-center overflow-hidden p-2">
            <svg
              viewBox={`0 0 ${mapSize} ${mapSize}`}
              className="w-full h-full max-h-[76vh] max-w-[76vh] cursor-grab active:cursor-grabbing block rounded-lg border border-[#d8a64f]/55 bg-[#c9ad7f] shadow-inner"
              onWheel={handleWheel}
              onMouseDown={handlePointerDown}
              onMouseMove={handlePointerMove}
              onMouseUp={handlePointerUp}
              onMouseLeave={() => setDragging(null)}
            >
              <defs>
                <filter id="atlasLabelShadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0.8" stdDeviation="1.3" floodColor="#1c120a" floodOpacity="0.92" />
                </filter>
                <filter id="atlasRegionHalo" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="1.6" floodColor="#f7ebd2" floodOpacity="0.92" />
                </filter>
              </defs>

              {/* REAL SHADED-RELIEF GEOGRAPHICAL TERRAIN BASE */}
              <image
                href={atlasBase.dataUrl}
                x={imgLeft}
                y={imgTop}
                width={imgSpan}
                height={imgSpan}
                preserveAspectRatio="none"
              />

              {/* Subtle Cartographic Coordinate Grid */}
              <g opacity="0.22" pointerEvents="none">
                {gridTicks.xs.map((gx) => {
                  const px = toMapX(gx);
                  if (px < 0 || px > mapSize) return null;
                  return (
                    <g key={`gx_${gx}`}>
                      <line x1={px} y1={0} x2={px} y2={mapSize} stroke="#f5ecd9" strokeWidth="0.6" strokeDasharray="3 5" />
                      {px > 18 && px < mapSize - 26 && (
                        <text x={px + 3} y={11} fill="#f5ecd9" fontSize="7" className="font-mono-tabular">
                          {gx === 0 ? '0' : `${(gx / 1000).toFixed(zoom < 6 ? 0 : 1)}k`}
                        </text>
                      )}
                    </g>
                  );
                })}
                {gridTicks.zs.map((gz) => {
                  const py = toMapY(gz);
                  if (py < 0 || py > mapSize) return null;
                  return (
                    <g key={`gz_${gz}`}>
                      <line x1={0} y1={py} x2={mapSize} y2={py} stroke="#f5ecd9" strokeWidth="0.6" strokeDasharray="3 5" />
                      {py > 18 && py < mapSize - 14 && (
                        <text x={4} y={py - 3} fill="#f5ecd9" fontSize="7" className="font-mono-tabular">
                          {gz === 0 ? '0' : `${(gz / 1000).toFixed(zoom < 6 ? 0 : 1)}k`}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>

              {/* REAL Navigable Desert Trails & Caravan Roads (LIVING_TRAILS) */}
              <g pointerEvents="none" opacity={zoom >= 2 ? 0.9 : 0.55}>
                {LIVING_TRAILS.map((trail, idx) => (
                  <polyline
                    key={trail.id}
                    points={buildTrailPath(idx, toMapX, toMapY)}
                    fill="none"
                    stroke={trail.kind === 'main_road' ? '#6e4726' : '#855a34'}
                    strokeWidth={trail.kind === 'main_road' ? Math.max(1.25, (trail.width / viewSpan) * mapSize) : Math.max(0.85, (trail.width * 0.72 / viewSpan) * mapSize)}
                    strokeDasharray={trail.kind === 'main_road' ? '4 2.2' : '2.2 2.4'}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </g>

              {/* REAL Great Oasis Water Pool & Mountain Lakes */}
              <g pointerEvents="none">
                <circle
                  cx={toMapX(OASIS_POOL_CENTER.x)}
                  cy={toMapY(OASIS_POOL_CENTER.z)}
                  r={Math.max(2.6, (OASIS_POOL_CENTER.radius / viewSpan) * mapSize)}
                  fill="#2393a8"
                  stroke="#99f6e4"
                  strokeWidth="0.9"
                />
                {MOUNTAIN_VALLEY_LOCATIONS.filter((l) => l.hasWater && l.waterRadius > 0).map((loc) => (
                  <g key={`lake_${loc.id}`}>
                    <circle
                      cx={toMapX(loc.x)}
                      cy={toMapY(loc.z)}
                      r={Math.max(1.8, (loc.waterRadius / viewSpan) * mapSize)}
                      fill="#1e879c"
                      stroke="#7dd3fc"
                      strokeWidth="0.65"
                      opacity={zoom >= 2.2 ? 0.95 : 0.65}
                    />
                    {showDetailNames && (
                      <text
                        x={toMapX(loc.x)}
                        y={toMapY(loc.z) + Math.max(6, (loc.waterRadius / viewSpan) * mapSize + 7)}
                        textAnchor="middle"
                        fill="#bae6fd"
                        fontSize="7.5"
                        fontStyle="italic"
                        filter="url(#atlasLabelShadow)"
                      >
                        {loc.name}
                      </text>
                    )}
                  </g>
                ))}
              </g>

              {/* Danger Zone POIs (subtle red indicators when enabled) */}
              {showPois && WORLD_POIS.filter((p) => !p.hidden && p.dangerLevel >= 2).slice(0, 120).map((p) => {
                const px = toMapX(p.x);
                const py = toMapY(p.z);
                if (px < -10 || px > mapSize + 10 || py < -10 || py > mapSize + 10) return null;
                return (
                  <circle key={p.id} cx={px} cy={py} r={zoom >= 4 ? 2.4 : 1.7} fill="#dc4a38" stroke="#240b08" strokeWidth="0.4" opacity={0.78} />
                );
              })}

              {/* Cities & Trading Towns (distinct citadel & market square emblems) */}
              {showCities && SETTLEMENTS.filter((s) => s.kind === 'imperial_city' || s.kind === 'trading_town').map((s) => {
                const sx = toMapX(s.x);
                const sy = toMapY(s.z);
                if (sx < -20 || sx > mapSize + 20 || sy < -20 || sy > mapSize + 20) return null;
                const isCity = s.kind === 'imperial_city';
                return (
                  <g
                    key={s.id}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedInfo({ name: s.name, sub: `${isCity ? 'Imperial City' : 'Trading Town'} · Specialty: ${s.specialty}`, x: s.x, z: s.z });
                    }}
                  >
                    {isCity ? (
                      <>
                        <circle cx={sx} cy={sy} r={5.6} fill="#1f6f78" stroke="#f5ecd9" strokeWidth="1.2" />
                        <circle cx={sx} cy={sy} r={2.3} fill="#f5ecd9" />
                      </>
                    ) : (
                      <rect
                        x={sx - 2.6}
                        y={sy - 2.6}
                        width={5.2}
                        height={5.2}
                        transform={`rotate(45 ${sx} ${sy})`}
                        fill="#f5ecd9"
                        stroke="#2d1d10"
                        strokeWidth="1"
                      />
                    )}
                    {(isCity && zoom >= 1.5) || (showDetailNames && zoom >= 4.2) ? (
                      <text
                        x={sx}
                        y={sy - (isCity ? 8.2 : 6.2)}
                        textAnchor="middle"
                        fill={isCity ? '#f7fffd' : '#f8f0dc'}
                        fontSize={isCity ? '8' : '6.8'}
                        fontWeight={isCity ? '700' : '600'}
                        filter="url(#atlasLabelShadow)"
                      >
                        {s.name}
                      </text>
                    ) : null}
                  </g>
                );
              })}

              {/* Tribal Camps (revealed at medium & close zoom at real world positions) */}
              {showCities && showMediumDetails && TRIBAL_SETTLEMENTS.map((tc) => {
                const cx = toMapX(tc.x);
                const cy = toMapY(tc.z);
                if (cx < -12 || cx > mapSize + 12 || cy < -12 || cy > mapSize + 12) return null;
                return (
                  <g
                    key={tc.id}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedInfo({ name: tc.name, sub: `Tribal Camp · ${tc.tradeFocus}`, x: tc.x, z: tc.z });
                    }}
                  >
                    <polygon
                      points={`${cx},${cy - 3.6} ${cx + 3.4},${cy + 2.4} ${cx - 3.4},${cy + 2.4}`}
                      fill="#c98856"
                      stroke="#2b190d"
                      strokeWidth="0.7"
                    />
                    {showCloseDetails && (
                      <text x={cx} y={cy + 9.5} textAnchor="middle" fill="#fde68a" fontSize="6" filter="url(#atlasLabelShadow)">
                        {tc.name}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* 6 Physical Mud-Brick Shops inside Great Oasis (awning stall emblem) */}
              {showShops && SHOP_BUILDINGS.map((sh) => {
                const sx = toMapX(sh.x);
                const sy = toMapY(sh.z);
                if (sx < -12 || sx > mapSize + 12 || sy < -12 || sy > mapSize + 12) return null;
                return (
                  <g
                    key={sh.id}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedInfo({ name: sh.name, sub: `Shopkeeper: ${sh.keeperName}`, x: sh.x, z: sh.z });
                    }}
                  >
                    <rect
                      x={sx - 3.8}
                      y={sy - 2.6}
                      width={7.6}
                      height={5.8}
                      rx="0.8"
                      fill="#f5ecd9"
                      stroke="#1b120a"
                      strokeWidth="0.9"
                    />
                    <rect
                      x={sx - 4.4}
                      y={sy - 4.4}
                      width={8.8}
                      height={2.6}
                      rx="0.5"
                      fill={sh.accentHex}
                      stroke="#1b120a"
                      strokeWidth="0.7"
                    />
                    {showCloseDetails && (
                      <text x={sx} y={sy + 11.5} textAnchor="middle" fill="#fde68a" fontSize="6.5" fontWeight="600" filter="url(#atlasLabelShadow)">
                        {sh.name}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* All 32 Colossal Ancient Monuments (stepped pyramid emblem) */}
              {showMonuments && ANCIENT_MONUMENTS.map((m) => {
                const mx = toMapX(m.x);
                const my = toMapY(m.z);
                if (mx < -16 || mx > mapSize + 16 || my < -16 || my > mapSize + 16) return null;
                const known = discoveredLandmarks.includes(m.id);
                return (
                  <g
                    key={m.id}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedInfo({ name: m.name, sub: `${CIVILIZATION_PALETTES[m.civilization].name} · ${m.interiorLabel}`, x: m.x, z: m.z });
                    }}
                  >
                    <polygon
                      points={`${mx},${my - 5.6} ${mx + 5.2},${my + 3.8} ${mx - 5.2},${my + 3.8}`}
                      fill={known ? '#facc15' : '#b45309'}
                      stroke="#1c1208"
                      strokeWidth="1.05"
                    />
                    <line x1={mx - 3.2} y1={my + 1.0} x2={mx + 3.2} y2={my + 1.0} stroke="#1c1208" strokeWidth="0.7" />
                    <line x1={mx - 1.6} y1={my - 1.8} x2={mx + 1.6} y2={my - 1.8} stroke="#1c1208" strokeWidth="0.7" />
                    {showDetailNames && (
                      <text x={mx} y={my - 7.8} textAnchor="middle" fill="#fef08a" fontSize="7" fontWeight="700" filter="url(#atlasLabelShadow)">
                        {m.name}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Player Bases */}
              {showBases && bases.map((b) => (
                <g key={b.id}>
                  <rect x={toMapX(b.x) - 4.2} y={toMapY(b.z) - 4.2} width={8.4} height={8.4} rx="1.2" fill="#0ea5e9" stroke="#f8fafc" strokeWidth="1.1" />
                  <circle cx={toMapX(b.x)} cy={toMapY(b.z)} r={1.6} fill="#ffffff" />
                </g>
              ))}

              {/* Custom Waypoint Pins */}
              {markers.map((m) => (
                <g key={m.id}>
                  <circle cx={toMapX(m.x)} cy={toMapY(m.z)} r={4.6} fill={m.color || '#fbbf24'} stroke="#ffffff" strokeWidth="1.3" />
                  {zoom >= 2 && (
                    <text x={toMapX(m.x)} y={toMapY(m.z) - 7} textAnchor="middle" fill="#ffffff" fontSize="7" fontWeight="600" filter="url(#atlasLabelShadow)">
                      {m.label}
                    </text>
                  )}
                </g>
              ))}

              {/* Region Names (engraved vintage atlas dark-ink typography on bright terrain) */}
              {zoom < 10 && (
                <g pointerEvents="none">
                  {REGIONS.map((reg) => {
                    const rx = toMapX(reg.centerX);
                    const ry = toMapY(reg.centerZ);
                    if (rx < -40 || rx > mapSize + 40 || ry < -20 || ry > mapSize + 20) return null;
                    const found = discoveredRegions.includes(reg.id);
                    const isDarkBg = reg.id === 'obsidian_mountains';
                    return (
                      <text
                        key={`lbl_${reg.id}`}
                        x={rx}
                        y={ry + 3}
                        textAnchor="middle"
                        fill={isDarkBg ? '#f5ebd6' : found ? '#23160a' : '#3a291a'}
                        opacity={found ? 0.94 : 0.72}
                        fontSize={zoom < 2.2 ? '8.4' : '11.2'}
                        fontWeight="700"
                        letterSpacing="0.85"
                        className="font-display"
                        filter={isDarkBg ? 'url(#atlasLabelShadow)' : 'url(#atlasRegionHalo)'}
                      >
                        {reg.name.toUpperCase()}
                      </text>
                    );
                  })}
                </g>
              )}

              {/* Storm Breaker Event Marker */}
              {stormEvent.active && !stormEvent.soldOut && (
                <circle cx={toMapX(stormEvent.merchantX)} cy={toMapY(stormEvent.merchantZ)} r={6.5} fill="#38bdf8" stroke="#ffffff" strokeWidth="1.8" />
              )}

              {/* Player Position & Heading Arrow */}
              <g transform={`translate(${toMapX(playerX)} ${toMapY(playerZ)}) rotate(${(-playerYaw * 180) / Math.PI})`}>
                <polygon points="0,-8 5.8,5.8 0,2.5 -5.8,5.8" fill="#ffffff" stroke="#14100c" strokeWidth="1.4" />
              </g>

              {/* North Compass Rose (top-right inside atlas) */}
              <g transform={`translate(${mapSize - 34}, 36)`} pointerEvents="none">
                <circle cx="0" cy="0" r="21" fill="rgba(20,15,10,0.72)" stroke="rgba(216,166,79,0.65)" strokeWidth="1" />
                <polygon points="0,-16 4,0 0,-3 -4,0" fill="#e6b44c" />
                <polygon points="0,16 3.5,0 0,3 -3.5,0" fill="#9c896d" />
                <text x="0" y="-17.5" textAnchor="middle" fill="#fde68a" fontSize="6.5" fontWeight="700">N</text>
              </g>

              {/* Dynamic Scale Bar (bottom-right inside atlas) */}
              <g transform={`translate(${mapSize - scaleInfo.px - 18}, ${mapSize - 24})`} pointerEvents="none">
                <rect x="-6" y="-12" width={scaleInfo.px + 12} height="22" rx="3" fill="rgba(20,15,10,0.76)" stroke="rgba(216,166,79,0.4)" strokeWidth="0.7" />
                <line x1="0" y1="3" x2={scaleInfo.px} y2="3" stroke="#f5ecd9" strokeWidth="2" />
                <line x1="0" y1="-1" x2="0" y2="5" stroke="#f5ecd9" strokeWidth="1.4" />
                <line x1={scaleInfo.px} y1="-1" x2={scaleInfo.px} y2="5" stroke="#f5ecd9" strokeWidth="1.4" />
                <text x={scaleInfo.px * 0.5} y="-2.5" textAnchor="middle" fill="#f5ecd9" fontSize="7.5" className="font-mono-tabular">
                  {scaleInfo.label}
                </text>
              </g>
            </svg>

            {/* Compact Terrain Legend Overlay */}
            <div className="hidden sm:flex items-center gap-3 absolute top-4 left-4 rounded-md border border-[#d8a64f]/45 bg-[#1b140d]/88 backdrop-blur-sm px-2.5 py-1.5 text-[10px] text-[#f0e3c8] pointer-events-none">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#dcb878] inline-block" /> Desert</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#8a5d42] inline-block" /> Mountains</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#5f8d4e] inline-block" /> Oasis</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#268898] inline-block" /> Water</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-[2px] bg-[#6e4726] inline-block" /> Trails</span>
            </div>

            {selectedInfo && (
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto max-w-xs rounded-lg border border-[#d8a64f]/65 bg-[#14100c]/95 px-3.5 py-2.5 text-xs shadow-xl">
                <p className="font-semibold text-[#f5ecd9]">{selectedInfo.name}</p>
                <p className="text-[11px] text-[#b8a382]">{selectedInfo.sub}</p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[10px] text-[#d8a64f]">
                    {(() => {
                      const d = Math.hypot(selectedInfo.x - playerX, selectedInfo.z - playerZ);
                      return d >= 1000 ? `${(d / 1000).toFixed(1)} km away` : `${Math.round(d)}m away`;
                    })()}
                  </span>
                  <button
                    onClick={() => onAddMarker(selectedInfo.x, selectedInfo.z, selectedInfo.name, 'pin')}
                    className="px-2.5 py-1 rounded bg-[#d8a64f] text-[#14100c] font-semibold text-[11px] flex items-center gap-1 cursor-pointer hover:bg-[#e5b864]"
                  >
                    <Navigation className="w-3 h-3" /> Set Waypoint
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar: Search, Filters, Pins & Directory (100% preserved) */}
          <div className="overflow-y-auto desert-scroll p-3.5 space-y-3.5 text-xs border-t lg:border-t-0 lg:border-l border-white/10 bg-[#140f0b]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#b8a382] absolute left-2.5 top-2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search monuments, shops, regions..."
                className="w-full rounded bg-[#231b12] border border-[#d8a64f]/30 pl-8 pr-2.5 py-1.5 text-xs text-[#f5ecd9]"
              />
            </div>

            <div className="space-y-1 border-b border-white/10 pb-2.5">
              <p className="font-semibold text-[#f5ecd9] mb-1">Filters &amp; Legend</p>
              <label className="flex items-center gap-2 text-[#e6d8c0] cursor-pointer"><input type="checkbox" checked={showMonuments} onChange={(e) => setShowMonuments(e.target.checked)} /><Landmark className="w-3 h-3 text-[#fbbf24]" /> Ancient Monuments ({ANCIENT_MONUMENTS.length})</label>
              <label className="flex items-center gap-2 text-[#e6d8c0] cursor-pointer"><input type="checkbox" checked={showShops} onChange={(e) => setShowShops(e.target.checked)} /><Store className="w-3 h-3 text-[#2ea89c]" /> Town Shops ({SHOP_BUILDINGS.length})</label>
              <label className="flex items-center gap-2 text-[#e6d8c0] cursor-pointer"><input type="checkbox" checked={showCities} onChange={(e) => setShowCities(e.target.checked)} /> Cities &amp; Towns</label>
              <label className="flex items-center gap-2 text-[#e6d8c0] cursor-pointer"><input type="checkbox" checked={showPois} onChange={(e) => setShowPois(e.target.checked)} /> Danger Zones</label>
              <label className="flex items-center gap-2 text-[#e6d8c0] cursor-pointer"><input type="checkbox" checked={showBases} onChange={(e) => setShowBases(e.target.checked)} /> Player Bases</label>
            </div>

            <div className="space-y-1.5 border-b border-white/10 pb-2.5">
              <p className="font-semibold text-[#f5ecd9]">Waypoints &amp; Pins</p>
              <input value={pinLabel} onChange={(e) => setPinLabel(e.target.value)} placeholder="Pin label" className="w-full rounded bg-[#231b12] border border-[#d8a64f]/30 px-2.5 py-1 text-xs text-[#f5ecd9]" />
              <div className="space-y-1 max-h-28 overflow-y-auto desert-scroll">
                {markers.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-0.5 gap-2">
                    <button onClick={() => focusLocation(m.x, m.z, m.label, `${m.x}, ${m.z}`, 14)} className="flex items-center gap-1 text-[#f5ecd9] hover:text-[#d8a64f] truncate cursor-pointer">
                      <MapPin className="w-3 h-3 text-[#2ea89c] shrink-0" /> {m.label}
                    </button>
                    <button onClick={() => onRemoveMarker(m.id)} className="text-[#d94a38] hover:underline text-[10px] shrink-0 cursor-pointer">Remove</button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-[#f5ecd9]">Directory ({searchResults.length})</p>
              <div className="space-y-1 max-h-48 overflow-y-auto desert-scroll">
                {searchResults.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => focusLocation(item.x, item.z, item.name, item.sub, item.kind === 'Region' ? 2.5 : item.kind === 'Shop' ? 22 : 12)}
                    className="w-full text-left px-2 py-1 rounded hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#f5ecd9] font-medium truncate">{item.name}</span>
                      <span className="text-[10px] text-[#d8a64f] shrink-0">{item.kind}</span>
                    </div>
                    <p className="text-[10px] text-[#b8a382] truncate">{item.sub}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
