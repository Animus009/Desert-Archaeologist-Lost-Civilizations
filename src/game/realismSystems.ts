import * as THREE from 'three';
import { CAMEL_STABLE_POS } from '../shared/oasisAndStable';
import { OASIS_HOUSES, SHOP_BUILDINGS } from '../shared/treasureLoot';
import type { MovableFurnitureState } from '../shared/movableFurniture';
import type { WorldBoxCollider } from '../shared/types';
import { getTerrainHeight, mulberry32, OASIS_POOL_CENTER, WATER_LEVEL } from '../shared/worldData';
import type { PbrMaterialSet } from './textures';

export interface RealismSystemHandle {
  group: THREE.Group;
  extraColliders: WorldBoxCollider[];
  spawnTrack: (
    x: number,
    z: number,
    yaw: number,
    kind: 'boot' | 'sandal' | 'camel_adult' | 'camel_young' | 'tyre',
    intensity?: number,
  ) => void;
  spawnWaterRipple: (x: number, z: number) => void;
  update: (
    dt: number,
    timeSec: number,
    sunElev: number,
    isNight: boolean,
    stormIntensity: number,
    px: number,
    pz: number,
    playerSpeed: number,
    isVehicle: boolean,
    onStartleBirds?: () => void,
  ) => void;
  dispose: () => void;
}

// ── Procedural canvas textures for footprints & tread tracks ─────────────────
function makeTrackTexture(kind: 'boot' | 'camel' | 'tyre'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  if (kind === 'boot') {
    ctx.fillStyle = 'rgba(72,50,28,0.68)';
    ctx.beginPath();
    ctx.ellipse(64, 48, 22, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(64, 96, 17, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,28,14,0.45)';
    ctx.lineWidth = 3;
    for (let y = 26; y <= 70; y += 10) {
      ctx.beginPath();
      ctx.moveTo(46, y);
      ctx.lineTo(82, y);
      ctx.stroke();
    }
  } else if (kind === 'camel') {
    ctx.fillStyle = 'rgba(68,46,24,0.66)';
    // Twin cloven padded camel toe impression
    ctx.beginPath();
    ctx.ellipse(46, 62, 18, 32, -0.14, 0, Math.PI * 2);
    ctx.ellipse(82, 62, 18, 32, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(48,30,14,0.35)';
    ctx.beginPath();
    ctx.arc(64, 92, 12, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Detailed chevron tyre tread
    ctx.fillStyle = 'rgba(60,42,24,0.62)';
    for (let y = 8; y < 120; y += 18) {
      ctx.fillRect(18, y, 36, 9);
      ctx.fillRect(74, y + 6, 36, 9);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build detailed movable furniture mesh matching its catalog kind */
export function buildMovableFurnitureMesh(item: MovableFurnitureState, mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({
    color: item.colorHex,
    bumpMap: mats.wood.bumpMap,
    bumpScale: 0.05,
    roughness: 0.82,
  });
  const metal = new THREE.MeshStandardMaterial({ color: '#6b5c43', roughness: 0.42, metalness: 0.65 });

  switch (item.kind) {
    case 'chair': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.54), wood);
      seat.position.y = 0.46;
      seat.castShadow = true;
      g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.08), wood);
      back.position.set(0, 0.72, -0.23);
      back.castShadow = true;
      g.add(back);
      for (const [lx, lz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.46, 6), wood);
        leg.position.set(lx, 0.23, lz);
        g.add(leg);
      }
      break;
    }
    case 'table': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(item.width, 0.09, item.depth), wood);
      top.position.y = 0.62;
      top.castShadow = top.receiveShadow = true;
      g.add(top);
      for (const [lx, lz] of [[-0.48, -0.32], [0.48, -0.32], [-0.48, 0.32], [0.48, 0.32]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.08), wood);
        leg.position.set(lx, 0.31, lz);
        g.add(leg);
      }
      break;
    }
    case 'bench': {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(item.width, 0.1, item.depth), wood);
      plank.position.y = 0.46;
      plank.castShadow = plank.receiveShadow = true;
      g.add(plank);
      for (const sx of [-item.width * 0.38, item.width * 0.38]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.46, item.depth * 0.85), wood);
        leg.position.set(sx, 0.23, 0);
        g.add(leg);
      }
      break;
    }
    case 'stool': {
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.08, 10), wood);
      top.position.y = 0.44;
      top.castShadow = true;
      g.add(top);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.44, 6), wood);
        leg.position.set(Math.cos(a) * 0.15, 0.22, Math.sin(a) * 0.15);
        g.add(leg);
      }
      break;
    }
    case 'crate': {
      const box = new THREE.Mesh(new THREE.BoxGeometry(item.width, item.height, item.depth), wood);
      box.position.y = item.height * 0.5;
      box.castShadow = box.receiveShadow = true;
      g.add(box);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(item.width + 0.04, 0.07, item.depth + 0.04), metal);
      trim.position.y = item.height - 0.12;
      g.add(trim);
      break;
    }
    case 'barrel': {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, item.height, 12), wood);
      b.position.y = item.height * 0.5;
      b.castShadow = b.receiveShadow = true;
      g.add(b);
      for (const hy of [0.22, item.height - 0.22]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.024, 6, 14), metal);
        hoop.rotation.x = Math.PI * 0.5;
        hoop.position.y = hy;
        g.add(hoop);
      }
      break;
    }
    case 'pot': {
      const jar = new THREE.Mesh(
        new THREE.LatheGeometry([
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.18, 0.04),
          new THREE.Vector2(0.26, 0.32),
          new THREE.Vector2(0.14, 0.56),
          new THREE.Vector2(0.19, 0.68),
        ], 12),
        new THREE.MeshStandardMaterial({ color: item.colorHex, roughness: 0.72 }),
      );
      jar.castShadow = true;
      g.add(jar);
      break;
    }
    case 'basket': {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, item.height, 10), wood);
      b.position.y = item.height * 0.5;
      b.castShadow = true;
      g.add(b);
      break;
    }
    case 'storage_box': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(item.width, item.height * 0.75, item.depth), wood);
      body.position.y = item.height * 0.375;
      body.castShadow = body.receiveShadow = true;
      g.add(body);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(item.width + 0.02, item.height * 0.25, item.depth + 0.02), metal);
      lid.position.y = item.height * 0.85;
      g.add(lid);
      break;
    }
  }
  return g;
}

/** Build the 5 genuinely distinct Civilization Architectural Complexes around Great Oasis */
function buildCivilizationDistricts(mats: PbrMaterialSet): { group: THREE.Group; colliders: WorldBoxCollider[] } {
  const g = new THREE.Group();
  const cols: WorldBoxCollider[] = [];

  const addSolid = (id: string, x: number, y: number, z: number, w: number, h: number, d: number, label: string) => {
    cols.push({
      id,
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minY: y,
      maxY: y + h,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      kind: 'building',
      solid: true,
      label,
    });
  };

  // 1. GOLDEN EMPIRE (North-West — tall gilded sandstone ceremonial gate & twin columns)
  {
    const bx = -58, bz = -58, by = getTerrainHeight(bx, bz);
    const cg = new THREE.Group();
    cg.position.set(bx, by, bz);
    const mat = new THREE.MeshStandardMaterial({ color: '#d8ad56', bumpMap: mats.sandstone.bumpMap, bumpScale: 0.08, roughness: 0.76 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(11, 0.9, 8), mat);
    plinth.position.y = 0.45;
    plinth.receiveShadow = true;
    cg.add(plinth);
    for (const sx of [-3.6, 3.6]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 7.6, 8), mat);
      pylon.position.set(sx, 4.2, 0);
      pylon.castShadow = true;
      cg.add(pylon);
      addSolid(`civ_gold_p_${sx}`, bx + sx, by, bz, 2.2, 7.6, 2.2, 'Golden Empire Pylon');
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.3, 2.4), mats.gold);
    lintel.position.set(0, 8.2, 0);
    lintel.castShadow = true;
    cg.add(lintel);
    g.add(cg);
  }

  // 2. CRIMSON KINGDOM (East-North — massive angular red sandstone fortified watchtower & royal gate)
  {
    const bx = 66, bz = -52, by = getTerrainHeight(bx, bz);
    const cg = new THREE.Group();
    cg.position.set(bx, by, bz);
    const mat = new THREE.MeshStandardMaterial({ color: '#9c4333', bumpMap: mats.sandstone.bumpMap, bumpScale: 0.1, roughness: 0.86 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(8.8, 6.2, 8.8), mat);
    base.position.y = 3.1;
    base.castShadow = base.receiveShadow = true;
    cg.add(base);
    for (const [cx, cz] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) {
      const merlon = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.6, 4), mat);
      merlon.position.set(cx, 7.2, cz);
      merlon.rotation.y = Math.PI * 0.25;
      cg.add(merlon);
    }
    addSolid('civ_crimson_tower', bx, by, bz, 8.8, 7.0, 8.8, 'Crimson Kingdom Bastion');
    g.add(cg);
  }

  // 3. EMERALD CIVILIZATION (South-West — green carved stone pavilion with water channel courtyard)
  {
    const bx = -62, bz = 52, by = getTerrainHeight(bx, bz);
    const cg = new THREE.Group();
    cg.position.set(bx, by, bz);
    const mat = new THREE.MeshStandardMaterial({ color: '#3b7a62', roughness: 0.62, metalness: 0.12 });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.7, 8), mat);
    deck.position.y = 0.35;
    cg.add(deck);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.8, 8), mat);
      col.position.set(Math.cos(a) * 4.2, 2.8, Math.sin(a) * 4.2);
      col.castShadow = true;
      cg.add(col);
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat);
    dome.position.y = 5.1;
    dome.castShadow = true;
    cg.add(dome);
    const basin = new THREE.Mesh(new THREE.CircleGeometry(2.2, 16), mats.water);
    basin.rotation.x = -Math.PI * 0.5;
    basin.position.y = 0.72;
    cg.add(basin);
    addSolid('civ_emerald_basin', bx, by, bz, 1.5, 0.8, 1.5, 'Emerald Pavilion Altar');
    g.add(cg);
  }

  // 4. SUN KINGDOM (South-East — bright limestone solar observatory & gilded sun-disc obelisk)
  {
    const bx = 58, bz = 56, by = getTerrainHeight(bx, bz);
    const cg = new THREE.Group();
    cg.position.set(bx, by, bz);
    const mat = new THREE.MeshStandardMaterial({ color: '#ebe2cb', roughness: 0.74 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.55, 8, 24), mat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.65;
    cg.add(ring);
    const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, 9.5, 4), mat);
    ob.position.y = 4.75;
    ob.rotation.y = Math.PI * 0.25;
    ob.castShadow = true;
    cg.add(ob);
    const sunDisc = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.2, 8, 18), mats.gold);
    sunDisc.position.y = 10.6;
    cg.add(sunDisc);
    addSolid('civ_sun_obelisk', bx, by, bz, 2.3, 9.5, 2.3, 'Sun Kingdom Observatory');
    g.add(cg);
  }

  // 5. FORGOTTEN DYNASTY (Far North — weathered partially buried broken colonnade & ruined vault)
  {
    const bx = 0, bz = -72, by = getTerrainHeight(bx, bz);
    const cg = new THREE.Group();
    cg.position.set(bx, by, bz);
    const mat = new THREE.MeshStandardMaterial({ color: '#8f8474', bumpMap: mats.sandstone.bumpMap, bumpScale: 0.12, roughness: 0.94 });
    const heights = [4.6, 2.4, 5.8, 3.1, 1.9, 4.9];
    heights.forEach((h, i) => {
      const px = (i - 2.5) * 3.1;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, h, 8), mat);
      col.position.set(px, h * 0.5 - 0.35, Math.sin(i) * 1.1);
      col.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      col.castShadow = true;
      cg.add(col);
      addSolid(`civ_forgotten_c_${i}`, bx + px, by, bz + Math.sin(i) * 1.1, 1.1, h, 1.1, 'Forgotten Dynasty Ruin');
    });
    g.add(cg);
  }

  return { group: g, colliders: cols };
}

/** Master builder for ALL unified AAA environmental realism systems */
export function buildRealismSystems(mats: PbrMaterialSet, isLowQuality: boolean): RealismSystemHandle {
  const group = new THREE.Group();
  const rng = mulberry32(773311);

  // ── 1. Pooled Dynamic Footprints & Steered Vehicle Tyre Tracks ──────────────
  const maxTracks = isLowQuality ? 100 : 220;
  const bootTex = makeTrackTexture('boot');
  const camelTex = makeTrackTexture('camel');
  const tyreTex = makeTrackTexture('tyre');
  const trackGeo = new THREE.PlaneGeometry(0.42, 0.58);
  trackGeo.rotateX(-Math.PI * 0.5);

  const trackEntries: Array<{ mesh: THREE.Mesh; life: number; maxLife: number; baseOpacity: number }> = [];
  for (let i = 0; i < maxTracks; i++) {
    const m = new THREE.Mesh(
      trackGeo,
      new THREE.MeshBasicMaterial({ map: bootTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    m.visible = false;
    group.add(m);
    trackEntries.push({ mesh: m, life: 0, maxLife: 1, baseOpacity: 0 });
  }
  let trackCursor = 0;

  const spawnTrack = (
    x: number,
    z: number,
    yaw: number,
    kind: 'boot' | 'sandal' | 'camel_adult' | 'camel_young' | 'tyre',
    intensity = 1.0,
  ) => {
    const gy = getTerrainHeight(x, z);
    if (gy < WATER_LEVEL + 0.02) return;
    const entry = trackEntries[trackCursor];
    trackCursor = (trackCursor + 1) % maxTracks;
    const mat = entry.mesh.material as THREE.MeshBasicMaterial;
    mat.map = kind === 'tyre' ? tyreTex : kind.startsWith('camel') ? camelTex : bootTex;
    const baseOp = Math.min(0.65, (kind === 'tyre' ? 0.52 : kind === 'sandal' ? 0.34 : 0.46) * intensity);
    mat.opacity = baseOp;
    const s = kind === 'camel_adult' ? 1.15 : kind === 'camel_young' ? 0.72 : kind === 'tyre' ? 1.35 : 0.85;
    entry.mesh.scale.set(s, 1, kind === 'tyre' ? 1.85 : s);
    entry.mesh.position.set(x, gy + 0.025, z);
    entry.mesh.rotation.y = yaw;
    entry.mesh.visible = true;
    entry.maxLife = kind === 'tyre' ? 28 : 22;
    entry.life = entry.maxLife;
    entry.baseOpacity = baseOp;
  };

  // ── 2. Dynamic Sand Accumulation Drifts against Walls, Gates & Rocks ────────
  const driftMeshes: Array<{ mesh: THREE.Mesh; baseScaleY: number }> = [];
  const driftGeo = new THREE.SphereGeometry(1.0, 9, 6);
  const driftMat = new THREE.MeshStandardMaterial({
    color: '#e0be84',
    bumpMap: mats.sand.bumpMap,
    bumpScale: 0.06,
    roughness: 0.94,
  });
  const driftTargets: Array<{ x: number; z: number; sx: number; sy: number; sz: number }> = [];
  for (const s of SHOP_BUILDINGS) {
    driftTargets.push({ x: s.x + s.width * 0.45, z: s.z - s.depth * 0.35, sx: 2.2, sy: 0.42, sz: 1.5 });
    driftTargets.push({ x: s.x - s.width * 0.42, z: s.z + s.depth * 0.42, sx: 1.8, sy: 0.36, sz: 1.2 });
  }
  for (const h of OASIS_HOUSES) {
    driftTargets.push({ x: h.x + h.width * 0.44, z: h.z + h.depth * 0.3, sx: 2.4, sy: 0.46, sz: 1.4 });
  }
  driftTargets.push(
    { x: CAMEL_STABLE_POS.x - 4.4, z: -5.6, sx: 3.1, sy: 0.55, sz: 1.5 },
    { x: CAMEL_STABLE_POS.x + 4.4, z: 9.7, sx: 3.4, sy: 0.48, sz: 1.6 },
    { x: -5.8, z: -26.2, sx: 2.0, sy: 0.52, sz: 1.8 },
    { x: 5.8, z: -26.2, sx: 2.0, sy: 0.52, sz: 1.8 },
    { x: 0.8, z: -29.8, sx: 2.4, sy: 0.44, sz: 2.0 },
  );
  for (const dtg of driftTargets) {
    const dm = new THREE.Mesh(driftGeo, driftMat);
    const gy = getTerrainHeight(dtg.x, dtg.z);
    dm.position.set(dtg.x, gy - 0.12, dtg.z);
    dm.scale.set(dtg.sx, dtg.sy, dtg.sz);
    dm.rotation.y = rng() * Math.PI;
    dm.receiveShadow = true;
    group.add(dm);
    driftMeshes.push({ mesh: dm, baseScaleY: dtg.sy });
  }

  // ── 3. Cooking Areas, Clay Ovens, Campfires & Wind-Driven Smoke Plumes ──────
  const cookSpots: Array<[number, number]> = [
    [-22.5, -10.5], [22.2, -11.8], [-22.4, 4.5], [23.8, 12.2], [-18.5, 22.8], [34.5, 11.2],
  ];
  const smokePuffs: Array<{ mesh: THREE.Mesh; ox: number; oy: number; oz: number; age: number; life: number }> = [];
  const fireLights: THREE.PointLight[] = [];
  const smokeGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const smokeMat = new THREE.MeshBasicMaterial({ color: '#c9c2b8', transparent: true, opacity: 0.32, depthWrite: false });
  const potMat = new THREE.MeshStandardMaterial({ color: '#2b2420', roughness: 0.65, metalness: 0.45 });

  for (const [cx, cz] of cookSpots) {
    const cy = getTerrainHeight(cx, cz);
    const fireGrp = new THREE.Group();
    fireGrp.position.set(cx, cy, cz);
    // Stone ring & firewood
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), mats.sandstone);
      st.position.set(Math.cos(a) * 0.58, 0.1, Math.sin(a) * 0.58);
      fireGrp.add(st);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.62, 6),
      new THREE.MeshBasicMaterial({ color: '#ff8a24' }),
    );
    flame.position.y = 0.34;
    flame.name = 'cooking_flame';
    fireGrp.add(flame);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), potMat);
    pot.position.set(0.32, 0.24, 0.18);
    fireGrp.add(pot);
    group.add(fireGrp);

    if (!isLowQuality) {
      const fl = new THREE.PointLight('#ff9d42', 0.85, 16, 2);
      fl.position.set(cx, cy + 0.9, cz);
      group.add(fl);
      fireLights.push(fl);
    }

    const puffCount = isLowQuality ? 3 : 5;
    for (let p = 0; p < puffCount; p++) {
      const puff = new THREE.Mesh(smokeGeo, smokeMat);
      puff.position.set(cx, cy + 0.6, cz);
      group.add(puff);
      smokePuffs.push({ mesh: puff, ox: cx, oy: cy + 0.6, oz: cz, age: rng() * 4.5, life: 4.5 + rng() * 1.5 });
    }
  }

  // ── 4. Wind-Simulated Cloth Canopies, Banners & Flags ───────────────────────
  const clothTargets: Array<{ geo: THREE.PlaneGeometry; basePos: Float32Array; phase: number; x: number; z: number; strength: number }> = [];
  const clothColors = ['#9c3d32', '#1e6b6b', '#d99a32', '#6b3e2e', '#b5563b'];
  const flagLocations: Array<[number, number, number]> = [
    [-5.4, 5.4, -26], [5.4, 5.4, -26], [-5.4, 5.4, 32], [5.4, 5.4, 32], [37.0, 4.9, -0.5], [37.0, 4.9, 4.5],
  ];
  flagLocations.forEach(([fx, fy, fz], i) => {
    const geo = new THREE.PlaneGeometry(1.4, 2.2, 5, 7);
    const mat = new THREE.MeshStandardMaterial({ color: clothColors[i % clothColors.length], roughness: 0.88, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(fx, fy - 0.6, fz);
    mesh.castShadow = !isLowQuality;
    group.add(mesh);
    clothTargets.push({
      geo,
      basePos: new Float32Array((geo.attributes.position as THREE.BufferAttribute).array),
      phase: i * 1.3,
      x: fx,
      z: fz,
      strength: 0.14,
    });
  });

  // ── 5. Reactive Bird Flight & Flocking System ───────────────────────────────
  const birdCount = isLowQuality ? 10 : 18;
  const birds: Array<{
    mesh: THREE.Group;
    perchX: number;
    perchY: number;
    perchZ: number;
    x: number;
    y: number;
    z: number;
    state: 'perched' | 'flying' | 'returning';
    timer: number;
    orbitAng: number;
    phase: number;
    species: 'pigeon' | 'oasis_bird' | 'eagle' | 'vulture';
  }> = [];

  for (let i = 0; i < birdCount; i++) {
    const species = i < 2 ? 'eagle' : i < 4 ? 'vulture' : i % 2 === 0 ? 'oasis_bird' : 'pigeon';
    const bGrp = new THREE.Group();
    const bColor = species === 'eagle' ? '#4a3525' : species === 'vulture' ? '#2c2520' : species === 'oasis_bird' ? '#2f8f83' : '#9aa0a6';
    const bMat = new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.72 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 6), bMat);
    body.rotation.x = Math.PI * 0.5;
    bGrp.add(body);
    const wingGeo = new THREE.BoxGeometry(0.46, 0.03, 0.22);
    const lWing = new THREE.Mesh(wingGeo, bMat);
    lWing.position.set(-0.24, 0.02, 0);
    const rWing = new THREE.Mesh(wingGeo, bMat);
    rWing.position.set(0.24, 0.02, 0);
    bGrp.add(lWing, rWing);
    bGrp.userData = { lWing, rWing };
    const scale = species === 'eagle' ? 1.55 : species === 'vulture' ? 1.45 : 0.78;
    bGrp.scale.setScalar(scale);

    const ang = (i / birdCount) * Math.PI * 2;
    const rad = species === 'eagle' || species === 'vulture' ? 32 : OASIS_POOL_CENTER.radius + 4 + (i % 3) * 5;
    const px = OASIS_POOL_CENTER.x + Math.cos(ang) * rad;
    const pz = OASIS_POOL_CENTER.z + Math.sin(ang) * rad;
    const py = species === 'eagle' || species === 'vulture' ? 18 + (i % 3) * 4 : getTerrainHeight(px, pz) + 0.15;
    bGrp.position.set(px, py, pz);
    group.add(bGrp);
    birds.push({
      mesh: bGrp,
      perchX: px,
      perchY: py,
      perchZ: pz,
      x: px,
      y: py,
      z: pz,
      state: species === 'eagle' || species === 'vulture' ? 'flying' : 'perched',
      timer: 2 + rng() * 5,
      orbitAng: ang,
      phase: i * 0.9,
      species,
    });
  }

  // ── 6. Animated Marketplace Stalls (pottery, spices, rugs, water vessels) ───
  const stallDefs: Array<[number, number, number, string]> = [
    [-8.8, 10.6, 0.4, '#b84b39'],
    [8.8, 10.6, -0.4, '#237a72'],
    [-8.8, 19.2, 0.3, '#d49a3a'],
    [8.8, 19.2, -0.3, '#7d4a6e'],
  ];
  for (const [sx, sz, rotY, hex] of stallDefs) {
    const sy = getTerrainHeight(sx, sz);
    const stall = new THREE.Group();
    stall.position.set(sx, sy, sz);
    stall.rotation.y = rotY;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.88, 1.05), mats.wood);
    counter.position.y = 0.44;
    counter.castShadow = counter.receiveShadow = true;
    stall.add(counter);
    for (const [px, pz] of [[-1.3, -0.45], [1.3, -0.45], [-1.3, 0.45], [1.3, 0.45]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.45, 6), mats.wood);
      post.position.set(px, 1.22, pz);
      stall.add(post);
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.08, 1.5), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.88 }));
    awning.position.set(0, 2.42, 0.08);
    awning.rotation.x = 0.16;
    awning.castShadow = true;
    stall.add(awning);
    // Display pottery / spices / vessels on stall counter
    for (let gIdx = 0; gIdx < 4; gIdx++) {
      const good = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.15, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: gIdx % 2 === 0 ? '#c97b42' : '#d8b44c', roughness: 0.65 }),
      );
      good.position.set(-0.85 + gIdx * 0.56, 1.0, 0);
      stall.add(good);
    }
    group.add(stall);
  }

  // ── 7. Interior Warm Lighting Rig (adaptive day/night) ──────────────────────
  const interiorLights: THREE.PointLight[] = [];
  if (!isLowQuality) {
    for (const s of SHOP_BUILDINGS) {
      const l = new THREE.PointLight('#ffcf86', 0.9, 14, 2);
      l.position.set(s.x, getTerrainHeight(s.x, s.z) + 2.6, s.z);
      group.add(l);
      interiorLights.push(l);
    }
    const stableL = new THREE.PointLight('#ffcf86', 1.2, 20, 2);
    stableL.position.set(CAMEL_STABLE_POS.x, getTerrainHeight(CAMEL_STABLE_POS.x, CAMEL_STABLE_POS.z) + 3.1, CAMEL_STABLE_POS.z);
    group.add(stableL);
    interiorLights.push(stableL);
  }

  // ── 8. Wet Shoreline Darkening Ring & Water Ripple Pool ─────────────────────
  const wetBand = new THREE.Mesh(
    new THREE.RingGeometry(OASIS_POOL_CENTER.radius - 0.15, OASIS_POOL_CENTER.radius + 1.8, 42),
    new THREE.MeshStandardMaterial({ color: '#6b5333', roughness: 0.28, metalness: 0.08, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  wetBand.rotation.x = -Math.PI * 0.5;
  wetBand.position.set(OASIS_POOL_CENTER.x, WATER_LEVEL + 0.02, OASIS_POOL_CENTER.z);
  group.add(wetBand);

  const ripples: Array<{ mesh: THREE.Mesh; life: number }> = [];
  const ripGeo = new THREE.RingGeometry(0.18, 0.28, 16);
  ripGeo.rotateX(-Math.PI * 0.5);
  for (let i = 0; i < 10; i++) {
    const r = new THREE.Mesh(ripGeo, new THREE.MeshBasicMaterial({ color: '#e0f7ff', transparent: true, opacity: 0, depthWrite: false }));
    r.visible = false;
    group.add(r);
    ripples.push({ mesh: r, life: 0 });
  }
  let ripIdx = 0;
  const spawnWaterRipple = (x: number, z: number) => {
    const r = ripples[ripIdx];
    ripIdx = (ripIdx + 1) % ripples.length;
    r.mesh.position.set(x, WATER_LEVEL + 0.04, z);
    r.mesh.scale.setScalar(0.5);
    r.mesh.visible = true;
    r.life = 1.1;
  };

  // ── 9. Five Distinct Civilization Architectural Complexes ───────────────────
  const civs = buildCivilizationDistricts(mats);
  group.add(civs.group);

  // ── Master Per-Frame Realism Update ─────────────────────────────────────────
  const update = (
    dt: number,
    timeSec: number,
    _sunElev: number,
    isNight: boolean,
    stormIntensity: number,
    px: number,
    pz: number,
    playerSpeed: number,
    isVehicle: boolean,
    onStartleBirds?: () => void,
  ) => {
    const fadeSpeed = 1 + stormIntensity * 6.5;
    for (let i = 0; i < trackEntries.length; i++) {
      const tr = trackEntries[i];
      if (!tr.mesh.visible) continue;
      tr.life -= dt * fadeSpeed;
      if (tr.life <= 0) {
        tr.mesh.visible = false;
      } else {
        (tr.mesh.material as THREE.MeshBasicMaterial).opacity = tr.baseOpacity * (tr.life / tr.maxLife);
      }
    }

    // Dynamic sand accumulation swells subtly during sandstorms
    const driftBoost = 1 + stormIntensity * 0.42;
    for (let i = 0; i < driftMeshes.length; i++) {
      const d = driftMeshes[i];
      d.mesh.scale.y += (d.baseScaleY * driftBoost - d.mesh.scale.y) * Math.min(1, dt * 0.6);
    }

    // Wind-driven cooking smoke plumes & night firelight flicker
    const windX = 0.65 + stormIntensity * 2.8;
    const windZ = 0.25 + Math.sin(timeSec * 0.3) * 0.3;
    for (let i = 0; i < smokePuffs.length; i++) {
      const sp = smokePuffs[i];
      sp.age += dt;
      if (sp.age >= sp.life) sp.age = 0;
      const f = sp.age / sp.life;
      sp.mesh.position.set(
        sp.ox + windX * f * 2.6 + Math.sin(timeSec * 1.6 + i) * 0.25 * f,
        sp.oy + f * 4.4,
        sp.oz + windZ * f * 1.8,
      );
      sp.mesh.scale.setScalar(0.55 + f * 2.1);
      sp.mesh.visible = Math.hypot(sp.ox - px, sp.oz - pz) < 95;
    }
    for (let i = 0; i < fireLights.length; i++) {
      fireLights[i].intensity = (isNight ? 1.8 : 0.45) + Math.sin(timeSec * 11 + i) * 0.25;
    }
    for (let i = 0; i < interiorLights.length; i++) {
      interiorLights[i].intensity = isNight ? 1.65 : 0.52;
    }

    // Cloth simulation (banners/flags/canopies) reacting to wind & nearby player/vehicle gust
    const gustBase = 1 + stormIntensity * 2.4;
    for (let i = 0; i < clothTargets.length; i++) {
      const cl = clothTargets[i];
      if (Math.hypot(cl.x - px, cl.z - pz) > 78) continue;
      const pos = cl.geo.attributes.position as THREE.BufferAttribute;
      const nearBoost = Math.hypot(cl.x - px, cl.z - pz) < 7 ? 1 + playerSpeed * 0.1 : 1;
      for (let v = 0; v < pos.count; v++) {
        const bx = cl.basePos[v * 3];
        const by = cl.basePos[v * 3 + 1];
        const pinned = Math.max(0, (1.1 - by) / 2.2); // top edge pinned to beam
        const wave = Math.sin(timeSec * 3.8 * gustBase + by * 2.2 + bx * 1.6 + cl.phase) * cl.strength * pinned * gustBase * nearBoost;
        pos.setZ(v, wave);
      }
      pos.needsUpdate = true;
    }

    // Reactive Bird Flight & Startle System
    let startled = false;
    for (const b of birds) {
      const ud = b.mesh.userData;
      const distP = Math.hypot(b.x - px, b.z - pz);
      if (b.state === 'perched') {
        if (distP < (isVehicle ? 13 : 7.5)) {
          b.state = 'flying';
          b.timer = 5.5 + Math.random() * 4.5;
          startled = true;
        } else {
          // Gentle hopping/pecking idle
          b.mesh.position.set(b.x, b.y + Math.abs(Math.sin(timeSec * 3.2 + b.phase)) * 0.08, b.z);
          b.mesh.rotation.y = Math.sin(timeSec * 0.9 + b.phase) * 0.6;
          (ud.lWing as THREE.Object3D).rotation.z = 0;
          (ud.rWing as THREE.Object3D).rotation.z = 0;
          continue;
        }
      }
      if (b.state === 'flying') {
        b.orbitAng += dt * (b.species === 'eagle' || b.species === 'vulture' ? 0.38 : 0.72);
        const targetR = b.species === 'eagle' || b.species === 'vulture' ? 28 : 16 + Math.sin(b.phase) * 5;
        const targetY = b.species === 'eagle' || b.species === 'vulture' ? 19 + Math.sin(timeSec * 0.7 + b.phase) * 2.2 : 9.5 + Math.sin(timeSec * 1.4 + b.phase) * 1.8;
        const tx = OASIS_POOL_CENTER.x + Math.cos(b.orbitAng) * targetR;
        const tz = OASIS_POOL_CENTER.z + Math.sin(b.orbitAng) * targetR;
        b.x += (tx - b.x) * Math.min(1, dt * 1.8);
        b.z += (tz - b.z) * Math.min(1, dt * 1.8);
        b.y += (targetY - b.y) * Math.min(1, dt * 1.4);
        b.mesh.position.set(b.x, b.y, b.z);
        b.mesh.rotation.y = -b.orbitAng;
        const flap = Math.sin(timeSec * (b.species === 'eagle' ? 4.2 : 11.5) + b.phase) * 0.58;
        (ud.lWing as THREE.Object3D).rotation.z = flap;
        (ud.rWing as THREE.Object3D).rotation.z = -flap;
        if (b.species !== 'eagle' && b.species !== 'vulture') {
          b.timer -= dt;
          if (b.timer <= 0 && distP > 14) {
            b.state = 'returning';
          }
        }
      } else {
        b.x += (b.perchX - b.x) * Math.min(1, dt * 1.2);
        b.z += (b.perchZ - b.z) * Math.min(1, dt * 1.2);
        b.y += (b.perchY - b.y) * Math.min(1, dt * 1.2);
        b.mesh.position.set(b.x, b.y, b.z);
        const flap = Math.sin(timeSec * 9.0 + b.phase) * 0.45;
        (ud.lWing as THREE.Object3D).rotation.z = flap;
        (ud.rWing as THREE.Object3D).rotation.z = -flap;
        if (Math.hypot(b.x - b.perchX, b.z - b.perchZ) < 0.45) {
          b.state = 'perched';
        }
      }
    }
    if (startled && onStartleBirds) onStartleBirds();

    // Expanding shallow water ripples
    for (const r of ripples) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
      } else {
        const s = 0.6 + (1.1 - r.life) * 2.2;
        r.mesh.scale.setScalar(s);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.life * 0.5);
      }
    }
  };

  const dispose = () => {
    bootTex.dispose();
    camelTex.dispose();
    tyreTex.dispose();
    trackGeo.dispose();
    driftGeo.dispose();
    smokeGeo.dispose();
    ripGeo.dispose();
  };

  return {
    group,
    extraColliders: civs.colliders,
    spawnTrack,
    spawnWaterRipple,
    update,
    dispose,
  };
}
