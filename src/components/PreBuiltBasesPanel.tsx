import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Check, Hammer, Layers, Lock, RotateCw, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import {
  BASE_MATERIAL_STYLES,
  BASE_UPGRADES,
  getBlueprintCost,
  getUpgradeCost,
  PREBUILT_BASE_BLUEPRINTS,
  PREBUILT_BLUEPRINT_MAP,
  type BaseBlueprintDef,
  type BaseMaterialStyleId,
  type BaseSizeCategory,
  type BaseUpgradeId,
  type PlacedPreBuiltBase,
} from '../shared/baseBlueprints';
import { buildPreBuiltBaseMesh } from '../game/baseBlueprint3d';

interface PreBuiltBasesPanelProps {
  isFreeRoam: boolean;
  playerLevel: number;
  playerGold: number;
  placedBases: PlacedPreBuiltBase[];
  onStartPlaceBlueprint: (blueprintId: string, materialStyle: BaseMaterialStyleId) => void;
  onUpgradeBase: (baseId: string, upgradeId: BaseUpgradeId) => void;
  onRestyleBase: (baseId: string, materialStyle: BaseMaterialStyleId) => void;
}

/** Interactive 3D Rotating Preview Canvas for the selected Pre-Built Base Blueprint */
const BlueprintPreview3D: React.FC<{
  blueprint: BaseBlueprintDef;
  materialStyle: BaseMaterialStyleId;
  upgrades: BaseUpgradeId[];
}> = ({ blueprint, materialStyle, upgrades }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const yawRef = useRef(0.65);
  const zoomRef = useRef(1.0);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const [glUnavailable, setGlUnavailable] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const width = el.clientWidth || 320;
    const height = el.clientHeight || 200;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1a140f');

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 180);
    const hemi = new THREE.HemisphereLight('#fff4dc', '#5b4029', 1.15);
    const sun = new THREE.DirectionalLight('#ffdfb0', 1.65);
    sun.position.set(22, 34, 24);
    scene.add(hemi, sun);

    // Subtle desert plinth disc beneath preview model
    const baseRadius = Math.max(blueprint.width, blueprint.depth) * 0.78;
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(baseRadius, baseRadius + 0.6, 0.35, 32),
      new THREE.MeshStandardMaterial({ color: '#c49d68', roughness: 0.94 }),
    );
    pad.position.y = -0.36;
    scene.add(pad);

    const model = buildPreBuiltBaseMesh(blueprint, { materialStyle, upgrades });
    scene.add(model);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      while (el.firstChild) el.removeChild(el.firstChild);
      el.appendChild(renderer.domElement);
      setGlUnavailable(false);
    } catch {
      setGlUnavailable(true);
      return;
    }

    let raf = 0;
    const radiusBase = Math.max(blueprint.width, blueprint.depth) * 1.48 + 4;
    const animate = () => {
      if (!draggingRef.current) yawRef.current += 0.0045;
      const dist = radiusBase * zoomRef.current;
      const camY = dist * 0.54 + blueprint.floors * 1.4;
      camera.position.set(Math.sin(yawRef.current) * dist, camY, Math.cos(yawRef.current) * dist);
      camera.lookAt(0, blueprint.wallHeight * blueprint.floors * 0.38, 0);
      renderer?.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    const onResize = () => {
      if (!el || !renderer) return;
      const w = el.clientWidth || 320;
      const h = el.clientHeight || 200;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const m of mats) m.dispose();
      });
      if (renderer?.domElement.parentElement === el) {
        el.removeChild(renderer.domElement);
      }
      renderer?.dispose();
    };
  }, [blueprint, materialStyle, upgrades]);

  return (
    <div className="relative rounded-lg overflow-hidden border border-[#d8a64f]/35 bg-[#1a140f]">
      <div
        ref={containerRef}
        className="w-full h-[196px] cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => { draggingRef.current = true; lastXRef.current = e.clientX; }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          yawRef.current -= (e.clientX - lastXRef.current) * 0.012;
          lastXRef.current = e.clientX;
        }}
        onPointerUp={() => { draggingRef.current = false; }}
        onPointerLeave={() => { draggingRef.current = false; }}
        onWheel={(e) => {
          e.stopPropagation();
          zoomRef.current = Math.max(0.55, Math.min(1.65, zoomRef.current + (e.deltaY > 0 ? 0.1 : -0.1)));
        }}
      />
      {glUnavailable && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1a140f] text-xs text-[#b8a382]">
          3D Preview Unavailable
        </div>
      )}
      <div className="absolute bottom-2 right-2 flex items-center gap-1">
        <button
          onClick={() => { zoomRef.current = Math.max(0.55, zoomRef.current - 0.16); }}
          className="p-1.5 rounded bg-[#14100c]/85 border border-white/15 text-[#f5ecd9] hover:border-[#d8a64f]"
          title="Zoom In"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => { zoomRef.current = Math.min(1.65, zoomRef.current + 0.16); }}
          className="p-1.5 rounded bg-[#14100c]/85 border border-white/15 text-[#f5ecd9] hover:border-[#d8a64f]"
          title="Zoom Out"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => { yawRef.current += 0.65; }}
          className="p-1.5 rounded bg-[#14100c]/85 border border-white/15 text-[#f5ecd9] hover:border-[#d8a64f]"
          title="Rotate"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#14100c]/80 border border-[#d8a64f]/40 text-[10px] text-[#e6c37a]">
        Drag to Rotate · Scroll to Zoom
      </div>
    </div>
  );
};

export const PreBuiltBasesPanel: React.FC<PreBuiltBasesPanelProps> = ({
  isFreeRoam,
  playerLevel,
  playerGold,
  placedBases,
  onStartPlaceBlueprint,
  onUpgradeBase,
  onRestyleBase,
}) => {
  const [subTab, setSubTab] = useState<'catalog' | 'my_bases'>('catalog');
  const [sizeFilter, setSizeFilter] = useState<'all' | BaseSizeCategory>('all');
  const [sortBy, setSortBy] = useState<'cost' | 'size' | 'level'>('cost');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(PREBUILT_BASE_BLUEPRINTS[0].id);
  const [selectedStyle, setSelectedStyle] = useState<BaseMaterialStyleId>(PREBUILT_BASE_BLUEPRINTS[0].defaultMaterial);
  const [selectedPlacedId, setSelectedPlacedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PREBUILT_BASE_BLUEPRINTS
      .filter((b) => (sizeFilter === 'all' || b.category === sizeFilter))
      .filter((b) => !q || b.name.toLowerCase().includes(q) || b.styleTag.toLowerCase().includes(q) || b.rooms.some((r) => r.toLowerCase().includes(q)))
      .sort((a, b) => {
        if (sortBy === 'size') return b.width * b.depth - a.width * a.depth;
        if (sortBy === 'level') return a.unlockLevel - b.unlockLevel;
        return a.adventureCost - b.adventureCost;
      });
  }, [sizeFilter, sortBy, search]);

  const selected = PREBUILT_BLUEPRINT_MAP[selectedId] ?? PREBUILT_BASE_BLUEPRINTS[0];
  const price = getBlueprintCost(selected, selectedStyle, isFreeRoam);
  const locked = !isFreeRoam && playerLevel < selected.unlockLevel;
  const cantAfford = !isFreeRoam && playerGold < price;

  const activePlaced = placedBases.find((b) => b.id === selectedPlacedId) ?? placedBases[0] ?? null;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Sub-navigation bar */}
      <div className="px-5 pt-2.5 pb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSubTab('catalog')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer ${subTab === 'catalog' ? 'bg-[#d8a64f] text-[#14100c] font-semibold' : 'bg-white/5 text-[#b8a382] hover:text-white'}`}
          >
            Blueprints Catalog (25)
          </button>
          <button
            onClick={() => setSubTab('my_bases')}
            className={`px-3 py-1 rounded text-xs font-medium cursor-pointer ${subTab === 'my_bases' ? 'bg-[#2ea89c] text-[#14100c] font-semibold' : 'bg-white/5 text-[#b8a382] hover:text-white'}`}
          >
            My Placed Bases ({placedBases.length})
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          {isFreeRoam ? (
            <span className="px-2.5 py-0.5 rounded bg-[#2ea89c]/20 border border-[#2ea89c]/50 text-[#66f0df] font-semibold">
              FREE ROAM · ALL 25 UNLOCKED · $0
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded bg-[#d8a64f]/15 border border-[#d8a64f]/40 text-[#f5d27a] font-mono-tabular">
              Funds: ${playerGold} · Lv.{playerLevel}
            </span>
          )}
        </div>
      </div>

      {subTab === 'catalog' ? (
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* Left: Filter + Scrollable Blueprint List */}
          <div className="lg:w-[54%] flex flex-col overflow-hidden border-r border-white/10">
            <div className="px-4 py-2 flex flex-wrap items-center gap-1.5 border-b border-white/5 shrink-0">
              {([
                ['all', 'All (25)'],
                ['small', 'Small (6)'],
                ['medium', 'Medium (8)'],
                ['large', 'Large (6)'],
                ['premium', 'Premium (5)'],
              ] as const).map(([cat, label]) => (
                <button
                  key={cat}
                  onClick={() => setSizeFilter(cat)}
                  className={`px-2 py-1 rounded text-[11px] whitespace-nowrap cursor-pointer ${sizeFilter === cat ? 'bg-[#2ea89c] text-[#14100c] font-semibold' : 'bg-white/5 text-[#b8a382] hover:text-white'}`}
                >
                  {label}
                </button>
              ))}
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search blueprints..."
                className="ml-auto bg-[#14100c] border border-white/15 rounded px-2 py-1 text-[11px] text-[#f5ecd9] w-36 focus:outline-none focus:border-[#d8a64f]"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'cost' | 'size' | 'level')}
                className="bg-[#14100c] border border-white/15 rounded px-1.5 py-1 text-[11px] text-[#f5ecd9]"
              >
                <option value="cost">Sort: Cost</option>
                <option value="size">Sort: Footprint</option>
                <option value="level">Sort: Level</option>
              </select>
            </div>

            <div className="flex-1 overflow-y-auto desert-scroll p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filtered.map((bp) => {
                const isSel = bp.id === selected.id;
                const bpCost = getBlueprintCost(bp, isSel ? selectedStyle : bp.defaultMaterial, isFreeRoam);
                const bpLocked = !isFreeRoam && playerLevel < bp.unlockLevel;
                return (
                  <button
                    key={bp.id}
                    onClick={() => { setSelectedId(bp.id); setSelectedStyle(bp.defaultMaterial); }}
                    className={`text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                      isSel
                        ? 'border-[#d8a64f] bg-[#2a2016]'
                        : 'border-white/10 bg-[#1e1710] hover:border-[#d8a64f]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#b8a382]">
                      <span>{bp.category} · {bp.floors}F</span>
                      {bpLocked ? (
                        <span className="text-amber-400 flex items-center gap-0.5"><Lock className="w-2.5 h-2.5" /> Lv.{bp.unlockLevel}</span>
                      ) : isFreeRoam ? (
                        <span className="text-[#66f0df] font-semibold">FREE</span>
                      ) : (
                        <span className="font-mono-tabular text-[#e6b44c]">${bpCost}</span>
                      )}
                    </div>
                    <p className="font-semibold text-xs text-[#f5ecd9] mt-0.5 truncate">{bp.name}</p>
                    <div className="flex items-center justify-between text-[10px] text-[#b8a382] mt-1">
                      <span>{bp.width}m × {bp.depth}m</span>
                      <span className="truncate max-w-[110px]">{bp.styleTag}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Live 3D Rotating Preview + Specs + Construct Action */}
          <div className="lg:w-[46%] overflow-y-auto desert-scroll p-4 space-y-3">
            <BlueprintPreview3D blueprint={selected} materialStyle={selectedStyle} upgrades={[]} />

            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-sm text-[#f5ecd9]">{selected.name}</h3>
                  <p className="text-[11px] text-[#b8a382] mt-0.5">{selected.description}</p>
                </div>
                <span className="shrink-0 font-mono-tabular font-bold text-sm text-[#e6b44c]">
                  {isFreeRoam ? 'FREE' : `$${price}`}
                </span>
              </div>
            </div>

            {/* Material Style Customization */}
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#b8a382] mb-1.5">Exterior Material Style</p>
              <div className="grid grid-cols-3 gap-1.5">
                {BASE_MATERIAL_STYLES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSelectedStyle(m.id)}
                    className={`px-2 py-1 rounded border text-[10px] flex items-center gap-1.5 cursor-pointer ${
                      selectedStyle === m.id
                        ? 'border-[#d8a64f] bg-white/10 text-white font-semibold'
                        : 'border-white/10 bg-[#18120d] text-[#b8a382]'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/40" style={{ backgroundColor: m.wallHex }} />
                    <span className="truncate">{m.name.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Specs Grid */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded bg-[#18120d] border border-white/10 p-2">
                <span className="text-[10px] text-[#b8a382] block">Footprint &amp; Floors</span>
                <span className="text-[#f5ecd9] font-semibold">{selected.width}×{selected.depth}m · {selected.floors} Storey</span>
              </div>
              <div className="rounded bg-[#18120d] border border-white/10 p-2">
                <span className="text-[10px] text-[#b8a382] block">Terrain Suitability</span>
                <span className="text-[#f5ecd9] font-semibold">{selected.terrainRule}</span>
              </div>
            </div>

            {/* Rooms & Facilities */}
            <div className="text-[11px] space-y-1.5">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#b8a382] flex items-center gap-1"><Layers className="w-3 h-3" /> Rooms &amp; Zones</span>
                <p className="text-[#f5ecd9] mt-0.5">{selected.rooms.join(' · ')}</p>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#b8a382]">Included Facilities</span>
                <p className="text-[#e6d6bc] mt-0.5">{selected.facilities.join(' · ')}</p>
              </div>
              {!isFreeRoam && (
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-[#b8a382]">Material Requirements</span>
                  <p className="text-[#d8a64f] mt-0.5">{selected.materials.map((m) => `${m.amount}× ${m.label}`).join(' · ')}</p>
                </div>
              )}
            </div>

            <button
              disabled={locked || cantAfford}
              onClick={() => onStartPlaceBlueprint(selected.id, selectedStyle)}
              className={`w-full py-2.5 rounded-lg font-display font-bold text-xs tracking-wider flex items-center justify-center gap-2 transition-colors ${
                locked || cantAfford
                  ? 'bg-white/10 text-[#b8a382] cursor-not-allowed'
                  : 'bg-[#d8a64f] hover:bg-[#e7b963] text-[#14100c] cursor-pointer shadow-lg'
              }`}
            >
              <Hammer className="w-4 h-4" />
              {locked
                ? `Unlocks at Level ${selected.unlockLevel}`
                : cantAfford
                  ? `Need $${price} (You have $${playerGold})`
                  : isFreeRoam
                    ? 'Place Complete Base (Free)'
                    : `Place Complete Base ($${price})`}
            </button>
          </div>
        </div>
      ) : (
        /* My Placed Bases — Customize & 12 Base Upgrades */
        <div className="flex-1 overflow-y-auto desert-scroll p-4">
          {placedBases.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-[#b8a382] py-12">
              <Sparkles className="w-8 h-8 text-[#d8a64f] mb-2 opacity-70" />
              <p className="text-sm font-semibold text-[#f5ecd9]">No pre-built bases constructed yet</p>
              <p className="text-xs mt-1 max-w-sm">Choose any of the 25 blueprints from the catalog to preview it in 3D and place it in the desert in one step.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {placedBases.map((pb) => {
                  const bp = PREBUILT_BLUEPRINT_MAP[pb.blueprintId];
                  return (
                    <button
                      key={pb.id}
                      onClick={() => setSelectedPlacedId(pb.id)}
                      className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                        activePlaced?.id === pb.id
                          ? 'border-[#d8a64f] bg-[#2a2016] text-[#f5ecd9] font-semibold'
                          : 'border-white/10 bg-[#1e1710] text-[#b8a382]'
                      }`}
                    >
                      {bp?.name ?? pb.blueprintId} ({pb.upgrades.length}/12 Upgrades)
                    </button>
                  );
                })}
              </div>

              {activePlaced && PREBUILT_BLUEPRINT_MAP[activePlaced.blueprintId] && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="space-y-2.5">
                    <BlueprintPreview3D
                      blueprint={PREBUILT_BLUEPRINT_MAP[activePlaced.blueprintId]}
                      materialStyle={activePlaced.materialStyle}
                      upgrades={activePlaced.upgrades}
                    />
                    <p className="text-[10px] uppercase tracking-wider text-[#b8a382]">Restyle Exterior Material</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {BASE_MATERIAL_STYLES.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => onRestyleBase(activePlaced.id, m.id)}
                          className={`px-2 py-1 rounded border text-[10px] flex items-center gap-1.5 cursor-pointer ${
                            activePlaced.materialStyle === m.id
                              ? 'border-[#d8a64f] bg-white/10 text-white font-semibold'
                              : 'border-white/10 bg-[#18120d] text-[#b8a382]'
                          }`}
                        >
                          <span className="w-2.5 h-2.5 rounded-sm border border-black/40" style={{ backgroundColor: m.wallHex }} />
                          <span className="truncate">{m.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-2">
                    <p className="text-xs font-display font-bold text-[#f5ecd9] mb-2">12 Modular Base Upgrades</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {BASE_UPGRADES.map((u) => {
                        const installed = activePlaced.upgrades.includes(u.id);
                        const uCost = getUpgradeCost(u.id, isFreeRoam);
                        const disabled = installed || (!isFreeRoam && playerGold < uCost);
                        return (
                          <button
                            key={u.id}
                            disabled={disabled}
                            onClick={() => onUpgradeBase(activePlaced.id, u.id)}
                            className={`text-left rounded-lg border p-2.5 transition-colors ${
                              installed
                                ? 'border-[#2ea89c]/50 bg-[#2ea89c]/10 cursor-default'
                                : disabled
                                  ? 'border-white/10 bg-[#18120d] opacity-60 cursor-not-allowed'
                                  : 'border-white/10 bg-[#211a12] hover:border-[#d8a64f] cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[#f5ecd9]">{u.name}</span>
                              {installed ? (
                                <span className="text-[#66f0df] flex items-center gap-0.5 text-[10px]"><Check className="w-3 h-3" /> Installed</span>
                              ) : isFreeRoam ? (
                                <span className="text-[#66f0df] text-[10px] font-semibold">FREE</span>
                              ) : (
                                <span className="font-mono-tabular text-[#e6b44c] text-[10px]">${uCost}</span>
                              )}
                            </div>
                            <p className="text-[10px] text-[#b8a382] mt-0.5">{u.description}</p>
                            <p className="text-[10px] font-semibold mt-1" style={{ color: u.accentHex }}>{u.statBonus}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
