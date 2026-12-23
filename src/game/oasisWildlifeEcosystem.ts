import * as THREE from 'three';
import { getTerrainHeight, mulberry32, OASIS_POOL_CENTER, WATER_LEVEL } from '../shared/worldData';

export interface OasisEcosystemHandle {
  group: THREE.Group;
  fishCount: number;
  frogCount: number;
  butterflyCount: number;
  dragonflyCount: number;
  update: (
    dt: number,
    timeSec: number,
    px: number,
    pz: number,
    stormIntensity: number,
    onFrog?: () => void,
    onInsect?: () => void,
  ) => void;
}

/** Build the living oasis micro-ecosystem: schooling fish, shoreline frogs, flower butterflies & water-skimming dragonflies */
export function buildOasisWildlifeEcosystem(isLowQuality: boolean): OasisEcosystemHandle {
  const group = new THREE.Group();
  const rng = mulberry32(990441);

  // ── 1. Schooling Oasis Fish swimming beneath the crystal water surface ──────
  const fishCount = isLowQuality ? 7 : 14;
  const fishList: Array<{
    mesh: THREE.Group;
    tail: THREE.Mesh;
    ang: number;
    rad: number;
    speed: number;
    depth: number;
    phase: number;
  }> = [];
  const fishColors = ['#f97316', '#facc15', '#fb923c', '#e2e8f0', '#38bdf8'];

  for (let i = 0; i < fishCount; i++) {
    const fGrp = new THREE.Group();
    const fMat = new THREE.MeshStandardMaterial({
      color: fishColors[i % fishColors.length],
      roughness: 0.25,
      metalness: 0.15,
    });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 4, 8), fMat);
    body.rotation.x = Math.PI * 0.5;
    body.scale.set(0.55, 1.0, 1.0);
    fGrp.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 4), fMat);
    tail.rotation.x = -Math.PI * 0.5;
    tail.scale.set(0.28, 1.0, 1.0);
    tail.position.z = -0.22;
    fGrp.add(tail);
    const rad = 2.6 + (i % 4) * 1.9 + rng() * 0.9;
    const ang = (i / fishCount) * Math.PI * 2;
    const depth = 0.26 + (i % 3) * 0.12;
    fGrp.scale.setScalar(0.82 + rng() * 0.45);
    group.add(fGrp);
    fishList.push({
      mesh: fGrp,
      tail,
      ang,
      rad,
      speed: 0.28 + rng() * 0.22,
      depth,
      phase: rng() * Math.PI * 2,
    });
  }

  // ── 2. Shoreline Oasis Frogs (wet muddy bank & lily pad edges) ──────────────
  const frogCount = isLowQuality ? 4 : 8;
  const frogs: Array<{
    mesh: THREE.Group;
    x: number;
    z: number;
    baseY: number;
    phase: number;
    hopTimer: number;
    hopHeight: number;
    vocalSac: THREE.Mesh;
  }> = [];
  const frogMat = new THREE.MeshStandardMaterial({ color: '#4d9b41', roughness: 0.42 });
  const frogBellyMat = new THREE.MeshStandardMaterial({ color: '#d7e89a', roughness: 0.55 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1a120a', roughness: 0.12 });

  for (let i = 0; i < frogCount; i++) {
    const a = (i / frogCount) * Math.PI * 2 + 0.3;
    const r = OASIS_POOL_CENTER.radius + 0.15 + (i % 2) * 0.45;
    const x = OASIS_POOL_CENTER.x + Math.cos(a) * r;
    const z = OASIS_POOL_CENTER.z + Math.sin(a) * r;
    const baseY = Math.max(WATER_LEVEL + 0.03, getTerrainHeight(x, z));

    const fg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), frogMat);
    body.scale.set(1.0, 0.72, 1.35);
    fg.add(body);
    const vocalSac = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), frogBellyMat);
    vocalSac.position.set(0, -0.02, 0.13);
    fg.add(vocalSac);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 5), eyeMat);
      eye.position.set(sx * 0.06, 0.075, 0.09);
      fg.add(eye);
      const hind = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.1, 3, 5), frogMat);
      hind.position.set(sx * 0.11, -0.02, -0.06);
      hind.rotation.set(0.6, sx * 0.4, 0);
      fg.add(hind);
    }
    fg.position.set(x, baseY + 0.06, z);
    fg.rotation.y = a + Math.PI;
    group.add(fg);
    frogs.push({
      mesh: fg,
      x,
      z,
      baseY: baseY + 0.06,
      phase: i * 1.4,
      hopTimer: 3.0 + rng() * 5.0,
      hopHeight: 0,
      vocalSac,
    });
  }

  // ── 3. Flittering Oasis Butterflies between flowering shrubs ────────────────
  const butterflyCount = isLowQuality ? 6 : 12;
  const butterflies: Array<{
    mesh: THREE.Group;
    lWing: THREE.Mesh;
    rWing: THREE.Mesh;
    cx: number;
    cz: number;
    ang: number;
    rad: number;
    alt: number;
    phase: number;
  }> = [];
  const bfColors = ['#f59e0b', '#38bdf8', '#fb7185', '#facc15', '#c084fc'];
  const wingGeo = new THREE.CircleGeometry(0.11, 6);

  for (let i = 0; i < butterflyCount; i++) {
    const bg = new THREE.Group();
    const wMat = new THREE.MeshBasicMaterial({ color: bfColors[i % bfColors.length], side: THREE.DoubleSide });
    const lWing = new THREE.Mesh(wingGeo, wMat);
    lWing.position.set(-0.08, 0, 0);
    const rWing = new THREE.Mesh(wingGeo, wMat);
    rWing.position.set(0.08, 0, 0);
    bg.add(lWing, rWing);
    const ang = rng() * Math.PI * 2;
    const r = OASIS_POOL_CENTER.radius + 1.8 + rng() * 4.5;
    const cx = OASIS_POOL_CENTER.x + Math.cos(ang) * r;
    const cz = OASIS_POOL_CENTER.z + Math.sin(ang) * r;
    group.add(bg);
    butterflies.push({
      mesh: bg,
      lWing,
      rWing,
      cx,
      cz,
      ang: rng() * Math.PI * 2,
      rad: 1.4 + rng() * 1.8,
      alt: 1.1 + rng() * 1.5,
      phase: rng() * Math.PI * 2,
    });
  }

  // ── 4. Iridescent Water-Skimming Dragonflies ────────────────────────────────
  const dragonflyCount = isLowQuality ? 4 : 9;
  const dragonflies: Array<{
    mesh: THREE.Group;
    wings: THREE.Mesh;
    ang: number;
    rad: number;
    speed: number;
    phase: number;
  }> = [];
  const dfWingMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.65, side: THREE.DoubleSide });

  for (let i = 0; i < dragonflyCount; i++) {
    const dg = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.022, 0.34, 5),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#06b6d4' : '#eab308', roughness: 0.25, metalness: 0.6 }),
    );
    body.rotation.x = Math.PI * 0.5;
    dg.add(body);
    const wings = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.08), dfWingMat);
    wings.rotation.x = -Math.PI * 0.5;
    wings.position.y = 0.02;
    dg.add(wings);
    group.add(dg);
    dragonflies.push({
      mesh: dg,
      wings,
      ang: rng() * Math.PI * 2,
      rad: OASIS_POOL_CENTER.radius * (0.55 + rng() * 0.42),
      speed: 0.85 + rng() * 0.65,
      phase: rng() * Math.PI * 2,
    });
  }

  let frogSoundTimer = 5.0;
  let insectSoundTimer = 4.0;

  const update = (
    dt: number,
    timeSec: number,
    px: number,
    pz: number,
    stormIntensity: number,
    onFrog?: () => void,
    onInsect?: () => void,
  ) => {
    const distPool = Math.hypot(px - OASIS_POOL_CENTER.x, pz - OASIS_POOL_CENTER.z);
    if (distPool > 62) {
      group.visible = false;
      return;
    }
    group.visible = true;

    // Schooling fish undulating beneath water
    for (const f of fishList) {
      f.ang += dt * f.speed;
      const fx = OASIS_POOL_CENTER.x + Math.cos(f.ang) * (f.rad + Math.sin(timeSec * 0.8 + f.phase) * 0.6);
      const fz = OASIS_POOL_CENTER.z + Math.sin(f.ang) * (f.rad + Math.cos(timeSec * 0.7 + f.phase) * 0.6);
      f.mesh.position.set(fx, WATER_LEVEL - f.depth + Math.sin(timeSec * 2.1 + f.phase) * 0.04, fz);
      f.mesh.rotation.y = -f.ang;
      f.tail.rotation.y = Math.sin(timeSec * 12 + f.phase) * 0.42;
    }

    // Shoreline frogs hopping & pulsing vocal sacs
    for (const fr of frogs) {
      fr.hopTimer -= dt;
      if (fr.hopTimer <= 0) {
        fr.hopTimer = 3.2 + Math.random() * 5.0;
        fr.hopHeight = 0.28;
      }
      fr.hopHeight = Math.max(0, fr.hopHeight - dt * 1.15);
      const sacScale = 0.75 + Math.max(0, Math.sin(timeSec * 3.8 + fr.phase)) * 0.65;
      fr.vocalSac.scale.setScalar(sacScale);
      fr.mesh.position.y = fr.baseY + Math.sin(fr.hopHeight * Math.PI * 2.5) * 0.16;
    }

    // Butterflies & dragonflies slow down and hide slightly during sandstorms
    const bugVisible = stormIntensity < 0.7;
    for (const bf of butterflies) {
      bf.mesh.visible = bugVisible;
      if (!bugVisible) continue;
      bf.ang += dt * 0.75;
      bf.mesh.position.set(
        bf.cx + Math.cos(bf.ang) * bf.rad,
        getTerrainHeight(bf.cx, bf.cz) + bf.alt + Math.sin(timeSec * 3.2 + bf.phase) * 0.35,
        bf.cz + Math.sin(bf.ang * 1.3) * bf.rad,
      );
      const flap = Math.sin(timeSec * 18 + bf.phase) * 0.85;
      bf.lWing.rotation.y = flap;
      bf.rWing.rotation.y = -flap;
    }
    for (const df of dragonflies) {
      df.mesh.visible = bugVisible;
      if (!bugVisible) continue;
      df.ang += dt * df.speed;
      df.mesh.position.set(
        OASIS_POOL_CENTER.x + Math.cos(df.ang) * df.rad,
        WATER_LEVEL + 0.48 + Math.sin(timeSec * 4.5 + df.phase) * 0.16,
        OASIS_POOL_CENTER.z + Math.sin(df.ang) * df.rad,
      );
      df.mesh.rotation.y = -df.ang;
      df.wings.scale.y = 0.35 + Math.abs(Math.sin(timeSec * 42 + df.phase)) * 0.65;
    }

    // Occasional distance-attenuated ambient frog & insect audio near water
    if (distPool < OASIS_POOL_CENTER.radius + 9) {
      frogSoundTimer -= dt;
      if (frogSoundTimer <= 0) {
        frogSoundTimer = 6.5 + Math.random() * 8.5;
        onFrog?.();
      }
      if (bugVisible) {
        insectSoundTimer -= dt;
        if (insectSoundTimer <= 0) {
          insectSoundTimer = 7.0 + Math.random() * 9.0;
          onInsect?.();
        }
      }
    }
  };

  return {
    group,
    fishCount,
    frogCount,
    butterflyCount,
    dragonflyCount,
    update,
  };
}
