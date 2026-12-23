import * as THREE from 'three';
import { isInsidePathClearance } from '../shared/pathClearance';
import type { WorldBoxCollider } from '../shared/types';
import { getTerrainHeight, mulberry32 } from '../shared/worldData';
import type { PbrMaterialSet } from './textures';

export interface MegaTemplesHandle {
  group: THREE.Group;
  extraColliders: WorldBoxCollider[];
  update: (timeSec: number) => void;
  dispose: () => void;
}

export const PILLAR_DESIGN_VARIANT_COUNT = 64;

/**
 * High-contrast Karnak-inspired sunk-relief sandstone texture (cartouches, solar discs,
 * standing offering figures, lotus fans, bird/reed glyph registers, drum seams & cracks).
 * Deep dark height-channel grooves give dramatic raking shadows at golden hour.
 */
function createCarvedReliefTextures(size = 1024): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const ca = document.createElement('canvas');
  ca.width = size; ca.height = size;
  const a = ca.getContext('2d')!;
  const cb = document.createElement('canvas');
  cb.width = size; cb.height = size;
  const b = cb.getContext('2d')!;
  const rng = mulberry32(331981);

  // Sun-baked ochre sandstone surface
  a.fillStyle = '#c89b66';
  a.fillRect(0, 0, size, size);
  b.fillStyle = 'rgb(218,218,218)';
  b.fillRect(0, 0, size, size);

  // Fine mineral grain & slight block-to-block tone variation
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 16 + rng() * 64;
    const h = 8 + rng() * 28;
    const delta = Math.round((rng() - 0.5) * 20);
    a.fillStyle = `rgba(${198 + delta},${152 + delta},${100 + delta},0.16)`;
    a.fillRect(x, y, w, h);
  }

  // Horizontal stacked sandstone drum bands + crisp recessed joints
  const drumRows = 6;
  const dh = size / drumRows;
  for (let r = 0; r < drumRows; r++) {
    const y = r * dh;
    const shift = Math.round((rng() - 0.5) * 14);
    a.fillStyle = `rgba(${200 + shift},${156 + shift},${104 + shift},0.28)`;
    a.fillRect(0, y, size, dh);
    // Deep recessed horizontal drum seam
    a.fillStyle = 'rgba(72,44,20,0.72)';
    a.fillRect(0, y, size, Math.max(2, size * 0.004));
    b.fillStyle = 'rgb(30,30,30)';
    b.fillRect(0, y, size, Math.max(3, size * 0.006));

    // Vertical masonry block seam staggered per drum
    const cols = 3;
    const off = (r % 2) * (size / 6);
    for (let c = 0; c < cols; c++) {
      const vx = (off + (c * size) / cols) % size;
      a.fillStyle = 'rgba(76,48,22,0.5)';
      a.fillRect(vx, y, Math.max(1.5, size * 0.0028), dh);
      b.fillStyle = 'rgb(52,52,52)';
      b.fillRect(vx, y, Math.max(2, size * 0.004), dh);
    }

    // Sunk relief carvings tailored per register (like reference photo!)
    const s = size / 1024;
    a.strokeStyle = '#5a3618';
    a.fillStyle = '#7c4d24';
    b.strokeStyle = 'rgb(36,36,36)';
    b.fillStyle = 'rgb(70,70,70)';
    a.lineWidth = 2.6 * s;
    b.lineWidth = 4.2 * s;

    if (r === 1 || r === 3) {
      // Iconic royal cartouche ovals densely packed in horizontal frieze
      const count = 8;
      const cw = size / count;
      for (let c = 0; c < count; c++) {
        const cx = c * cw + cw * 0.5;
        const cy = y + dh * 0.5;
        // Outer cartouche ring + flat base bar
        a.beginPath(); a.ellipse(cx, cy - 4 * s, cw * 0.34, dh * 0.34, 0, 0, Math.PI * 2); a.stroke();
        b.beginPath(); b.ellipse(cx, cy - 4 * s, cw * 0.34, dh * 0.34, 0, 0, Math.PI * 2); b.stroke();
        a.fillRect(cx - cw * 0.28, cy + dh * 0.33, cw * 0.56, 5 * s);
        b.fillRect(cx - cw * 0.28, cy + dh * 0.33, cw * 0.56, 6 * s);

        // Internal glyphs (sun disc, reed, scarab dot, bars)
        a.beginPath(); a.arc(cx, cy - dh * 0.16, 11 * s, 0, Math.PI * 2); a.fill();
        b.beginPath(); b.arc(cx, cy - dh * 0.16, 12 * s, 0, Math.PI * 2); b.fill();
        a.fillRect(cx - cw * 0.16, cy + 2 * s, cw * 0.32, 6 * s);
        b.fillRect(cx - cw * 0.16, cy + 2 * s, cw * 0.32, 7 * s);
        a.fillRect(cx - cw * 0.08, cy + 16 * s, cw * 0.16, 18 * s);
        b.fillRect(cx - cw * 0.08, cy + 16 * s, cw * 0.16, 19 * s);
      }
    } else if (r === 2 || r === 4) {
      // Standing ceremonial offering scenes flanked by vertical hieroglyph columns
      const scenes = 3;
      const sw = size / scenes;
      for (let sc = 0; sc < scenes; sc++) {
        const sx = sc * sw;
        const baseLine = y + dh * 0.88;
        // Offering figure silhouette (left)
        const fx = sx + sw * 0.28;
        a.beginPath(); a.arc(fx, y + dh * 0.3, 14 * s, 0, Math.PI * 2); a.fill();
        b.beginPath(); b.arc(fx, y + dh * 0.3, 15 * s, 0, Math.PI * 2); b.fill();
        a.beginPath();
        a.moveTo(fx - 18 * s, y + dh * 0.4); a.lineTo(fx + 18 * s, y + dh * 0.4);
        a.lineTo(fx + 14 * s, baseLine); a.lineTo(fx - 14 * s, baseLine);
        a.closePath(); a.stroke(); b.stroke();
        // Outstretched offering arm + lotus chalice
        a.beginPath(); a.moveTo(fx + 14 * s, y + dh * 0.48); a.lineTo(fx + 52 * s, y + dh * 0.42); a.stroke();
        b.beginPath(); b.moveTo(fx + 14 * s, y + dh * 0.48); a.lineTo(fx + 52 * s, y + dh * 0.42); b.stroke();

        // Ruler silhouette with tall double crown (right)
        const rx = sx + sw * 0.68;
        a.fillRect(rx - 10 * s, y + dh * 0.08, 20 * s, 26 * s);
        b.fillRect(rx - 10 * s, y + dh * 0.08, 20 * s, 26 * s);
        a.beginPath(); a.arc(rx, y + dh * 0.28, 13 * s, 0, Math.PI * 2); a.fill();
        b.beginPath(); b.arc(rx, y + dh * 0.28, 14 * s, 0, Math.PI * 2); b.fill();
        a.beginPath();
        a.moveTo(rx - 20 * s, y + dh * 0.38); a.lineTo(rx + 20 * s, y + dh * 0.38);
        a.lineTo(rx + 26 * s, baseLine); a.lineTo(rx - 22 * s, baseLine);
        a.closePath(); a.stroke(); b.stroke();

        // Vertical carved inscription divider column
        const gx = sx + sw * 0.48;
        a.beginPath(); a.moveTo(gx, y + 6 * s); a.lineTo(gx, y + dh - 6 * s); a.stroke();
        b.beginPath(); b.moveTo(gx, y + 6 * s); b.lineTo(gx, y + dh - 6 * s); b.stroke();
        for (let k = 0; k < 5; k++) {
          const ky = y + 18 * s + k * 24 * s;
          a.fillRect(gx + 6 * s, ky, 14 * s, 5 * s);
          b.fillRect(gx + 6 * s, ky, 14 * s, 6 * s);
        }
      }
    } else {
      // Alternating solar birds, lotus fans & chevron bands
      const count = 12;
      const cw = size / count;
      for (let c = 0; c < count; c++) {
        const cx = c * cw + cw * 0.5;
        const cy = y + dh * 0.5;
        if (c % 2 === 0) {
          a.beginPath(); a.arc(cx, cy, 14 * s, 0, Math.PI * 2); a.stroke();
          b.beginPath(); b.arc(cx, cy, 14 * s, 0, Math.PI * 2); b.stroke();
          a.beginPath(); a.moveTo(cx - 26 * s, cy); a.lineTo(cx + 26 * s, cy); a.stroke();
          b.beginPath(); b.moveTo(cx - 26 * s, cy); b.lineTo(cx + 26 * s, cy); b.stroke();
        } else {
          a.beginPath();
          a.moveTo(cx, cy + 28 * s);
          a.lineTo(cx - 18 * s, cy - 16 * s);
          a.lineTo(cx + 18 * s, cy - 16 * s);
          a.closePath();
          a.stroke(); b.stroke();
        }
      }
    }
  }

  // Deep erosion pits, hairline cracks & weathered edges
  for (let i = 0; i < 65; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 18 + rng() * 68;
    a.strokeStyle = 'rgba(56,34,14,0.44)';
    b.strokeStyle = 'rgb(28,28,28)';
    a.lineWidth = 1.4;
    b.lineWidth = 2.6;
    a.beginPath(); a.moveTo(x, y); a.lineTo(x + (rng() - 0.5) * 24, y + len); a.stroke();
    b.beginPath(); b.moveTo(x, y); b.lineTo(x + (rng() - 0.5) * 24, y + len); b.stroke();
  }

  // Warm sand dust accumulation clinging subtly near column base
  const dust = a.createLinearGradient(0, size, 0, size * 0.6);
  dust.addColorStop(0, 'rgba(222, 188, 134, 0.36)');
  dust.addColorStop(1, 'rgba(222, 188, 134, 0.0)');
  a.fillStyle = dust;
  a.fillRect(0, 0, size, size);

  const map = new THREE.CanvasTexture(ca);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(cb);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = 8;
  return { map, bump };
}

/**
 * Airy, feathery olive-green acacia foliage alpha-cutout card texture (matching reference photo!)
 * Renders fine radiating dark twigs + hundreds of tiny individual olive leaflets with open sky gaps.
 */
function createFeatheryAcaciaCardTexture(size = 256): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(994417);
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.54;

  // Fine branching dark inner twigs visible beneath foliage
  ctx.strokeStyle = '#3d3024';
  for (let t = 0; t < 22; t++) {
    const a = -Math.PI * 0.92 + (t / 22) * Math.PI * 0.84 + (rng() - 0.5) * 0.25;
    const len = size * (0.24 + rng() * 0.24);
    ctx.lineWidth = 1.2 + rng() * 2.2;
    ctx.beginPath();
    ctx.moveTo(cx + (rng() - 0.5) * 28, cy + 28);
    ctx.quadraticCurveTo(
      cx + Math.cos(a) * len * 0.5,
      cy + Math.sin(a) * len * 0.5 + (rng() - 0.5) * 18,
      cx + Math.cos(a) * len,
      cy + Math.sin(a) * len,
    );
    ctx.stroke();
  }

  // Hundreds of tiny feathery olive-green acacia leaflets leaving natural sky holes
  const leafPalette = ['#4b5f2e', '#5d7337', '#6f8540', '#415226', '#7b8e46', '#566931'];
  for (let i = 0; i < 680; i++) {
    const ang = rng() * Math.PI * 2;
    const dist = Math.pow(rng(), 0.62);
    const lx = cx + Math.cos(ang) * dist * size * 0.45;
    const ly = cy + Math.sin(ang) * dist * size * 0.34 - (rng() * 14);
    ctx.fillStyle = leafPalette[Math.floor(rng() * leafPalette.length)];
    ctx.beginPath();
    ctx.ellipse(lx, ly, 2.2 + rng() * 4.8, 1.0 + rng() * 2.1, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Build an authentic massive Karnak-style sandstone column (papyrus/lotus/palm/square/broken) */
function buildCarvedPillar(
  style: 'papyrus' | 'lotus' | 'palm' | 'square' | 'broken',
  height: number,
  radius: number,
  stoneMat: THREE.Material,
  reliefMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  // Grounded circular/square plinth seated deep so zero floating on dunes
  const plinth = new THREE.Mesh(
    style === 'square'
      ? new THREE.BoxGeometry(radius * 2.9, 1.8, radius * 2.9)
      : new THREE.CylinderGeometry(radius * 1.45, radius * 1.62, 1.6, 18),
    stoneMat,
  );
  plinth.position.y = 0.0;
  plinth.castShadow = plinth.receiveShadow = true;
  g.add(plinth);

  const shaftH = style === 'broken' ? height * 0.56 : height - 2.6;
  // Massive carved cylindrical shaft with subtle entasis bulge like Karnak columns
  const shaftGeo =
    style === 'square'
      ? new THREE.BoxGeometry(radius * 1.85, shaftH, radius * 1.85)
      : new THREE.CylinderGeometry(radius * 0.9, radius * 1.06, shaftH, 24, 4);
  if (style !== 'square') {
    const pos = shaftGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const normY = (py + shaftH * 0.5) / shaftH; // 0..1
      const entasis = 1.0 + Math.sin(normY * Math.PI) * 0.085;
      pos.setX(i, pos.getX(i) * entasis);
      pos.setZ(i, pos.getZ(i) * entasis);
    }
    shaftGeo.computeVertexNormals();
  }
  const shaft = new THREE.Mesh(shaftGeo, reliefMat);
  shaft.position.y = 0.8 + shaftH * 0.5;
  shaft.castShadow = shaft.receiveShadow = true;
  g.add(shaft);

  if (style !== 'broken') {
    // Subtle carved sandstone torus ring (NO fake bright plastic gold band!)
    const collar = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.95, radius * 0.12, 8, 22), stoneMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.y = 0.8 + shaftH - 0.1;
    g.add(collar);

    let cap: THREE.Mesh;
    if (style === 'papyrus') {
      // Classic Karnak closed-bud bulbous/flared papyrus bell capital
      cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.62, radius * 0.92, 2.6, 22), reliefMat);
    } else if (style === 'lotus') {
      cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.24, radius * 1.48, 2.4, 18), reliefMat);
    } else if (style === 'palm') {
      cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.78, radius * 0.9, 2.5, 10), stoneMat);
    } else {
      cap = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.35, 1.4, radius * 2.35), reliefMat);
    }
    cap.position.y = 0.8 + shaftH + 1.2;
    cap.castShadow = cap.receiveShadow = true;
    g.add(cap);

    const abacus = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.15, 0.9, radius * 2.15), stoneMat);
    abacus.position.y = 0.8 + shaftH + 2.7;
    abacus.castShadow = true;
    g.add(abacus);
  }
  return g;
}

/** Build monumental seated ruler colossus framing temple pylon entrances */
function buildSeatedColossus(stoneMat: THREE.Material, reliefMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.4, 6.2), reliefMat);
  base.position.y = 0.4;
  const throne = new THREE.Mesh(new THREE.BoxGeometry(3.8, 6.8, 3.2), reliefMat);
  throne.position.set(0, 4.6, -1.1);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 3.4), stoneMat);
  legs.position.set(0, 2.9, 1.2);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(2.9, 3.6, 1.9), stoneMat);
  torso.position.set(0, 5.8, -0.1);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.85, 1.6), stoneMat);
  head.position.set(0, 8.6, 0.1);
  const nemes = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.62, 2.3, 6), reliefMat);
  nemes.position.set(0, 8.5, -0.15);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.72, 1.4, 8), stoneMat);
  crown.position.set(0, 10.2, 0.1);
  for (const m of [base, throne, legs, torso, head, nemes, crown]) {
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

/**
 * Build an authentic Namibian desert Acacia tree matching the reference photo:
 * twisted furrowed multi-fork trunk splitting low into sweeping crooked limbs,
 * fine exposed inner twigs, and airy double-lobed feathery olive foliage cards!
 */
function buildFeatheryDesertAcacia(
  barkMat: THREE.Material,
  foliageCardMat: THREE.Material,
  rng: () => number,
): THREE.Group {
  const g = new THREE.Group();

  // Slightly tilted crooked short base trunk grounded beneath sand
  const baseTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.56, 2.1, 8), barkMat);
  baseTrunk.position.set(0.18, 0.75, 0);
  baseTrunk.rotation.z = -0.24;
  baseTrunk.castShadow = true;
  g.add(baseTrunk);

  // Two sweeping primary gnarled forks creating the iconic V-Y desert acacia silhouette
  const forkSpecs = [
    { dir: new THREE.Vector3(-1, 0.55, 0.15).normalize(), len: 4.8, r0: 0.28, r1: 0.12 },
    { dir: new THREE.Vector3(0.95, 0.62, -0.12).normalize(), len: 5.1, r0: 0.3, r1: 0.12 },
    { dir: new THREE.Vector3(-0.15, 0.95, 0.45).normalize(), len: 4.1, r0: 0.22, r1: 0.09 },
  ];
  const cardGeo = new THREE.PlaneGeometry(5.6, 4.2);

  for (let f = 0; f < forkSpecs.length; f++) {
    const spec = forkSpecs[f];
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), spec.dir);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(spec.r1, spec.r0, spec.len, 7), barkMat);
    const origin = new THREE.Vector3(0.38, 1.55, 0);
    const mid = origin.clone().addScaledVector(spec.dir, spec.len * 0.5);
    limb.position.copy(mid);
    limb.quaternion.copy(q);
    limb.castShadow = true;
    g.add(limb);

    const tip = origin.clone().addScaledVector(spec.dir, spec.len);

    // Secondary twisting dark branches fanning outward
    for (let sb = 0; sb < 3; sb++) {
      const sDir = spec.dir.clone().add(new THREE.Vector3((rng() - 0.5) * 0.85, 0.18 + rng() * 0.35, (rng() - 0.5) * 0.9)).normalize();
      const sLen = 2.1 + rng() * 1.4;
      const sub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.11, sLen, 5), barkMat);
      sub.position.copy(tip).addScaledVector(sDir, sLen * 0.46);
      sub.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sDir);
      sub.castShadow = true;
      g.add(sub);

      // Cluster of airy intersecting alpha-cutout feathery olive leaf cards!
      const cPos = tip.clone().addScaledVector(sDir, sLen * 0.82);
      for (let cp = 0; cp < 3; cp++) {
        const card = new THREE.Mesh(cardGeo, foliageCardMat);
        card.position.set(
          cPos.x + (rng() - 0.5) * 1.1,
          cPos.y + (rng() - 0.5) * 0.65,
          cPos.z + (rng() - 0.5) * 1.1,
        );
        card.rotation.set(
          (rng() - 0.5) * 0.55,
          (cp / 3) * Math.PI + rng() * 0.5,
          (rng() - 0.5) * 0.35,
        );
        const sc = 0.78 + rng() * 0.42;
        card.scale.set(sc, sc * 0.82, sc);
        card.castShadow = true;
        g.add(card);
      }
    }
  }

  return g;
}

/**
 * Builds 3 monumental explorable Egyptian-inspired carved sandstone temple complexes
 * matching the reference Karnak hypostyle column hall & feathery Namibian desert acacia trees.
 */
export function buildMegaTemplesAndPillars(
  mats: PbrMaterialSet,
  isLowQuality: boolean,
): MegaTemplesHandle {
  const group = new THREE.Group();
  group.name = 'mega_temples_and_pillars';
  const extraColliders: WorldBoxCollider[] = [];
  const relicOrbs: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const rng = mulberry32(805519);

  const reliefTex = createCarvedReliefTextures(isLowQuality ? 512 : 1024);
  const acaciaTex = createFeatheryAcaciaCardTexture(isLowQuality ? 128 : 256);
  disposables.push(reliefTex.map, reliefTex.bump, acaciaTex);

  const reliefSandMat = new THREE.MeshStandardMaterial({
    map: reliefTex.map,
    bumpMap: reliefTex.bump,
    bumpScale: 0.44, // Deep raking carved shadow response!
    roughness: 0.9,
    metalness: 0.02,
  });
  const redReliefMat = new THREE.MeshStandardMaterial({
    map: reliefTex.map,
    bumpMap: reliefTex.bump,
    bumpScale: 0.44,
    color: '#c27656',
    roughness: 0.91,
  });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: '#c69963',
    map: mats.sandstone.map,
    bumpMap: mats.sandstone.bumpMap,
    bumpScale: 0.22,
    roughness: 0.9,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: '#6b4228',
    bumpMap: mats.barkBump,
    bumpScale: 0.26,
    roughness: 0.96,
  });
  const acaciaCardMat = new THREE.MeshStandardMaterial({
    map: acaciaTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
  });
  const relicMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#f59e0b',
    emissiveIntensity: 1.15,
    roughness: 0.2,
    metalness: 0.85,
  });
  disposables.push(reliefSandMat, redReliefMat, stoneTrimMat, barkMat, acaciaCardMat, relicMat);

  const addLocalCollider = (
    id: string,
    tx: number,
    tz: number,
    rotY: number,
    gy: number,
    lx: number,
    ly: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    label: string,
  ) => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const wx = tx + lx * cos + lz * sin;
    const wz = tz - lx * sin + lz * cos;
    const ac = Math.abs(cos);
    const as = Math.abs(sin);
    const hx = (w * ac + d * as) * 0.5;
    const hz = (w * as + d * ac) * 0.5;
    extraColliders.push({
      id,
      minX: wx - hx,
      maxX: wx + hx,
      minY: gy + ly - 1.0,
      maxY: gy + ly + h,
      minZ: wz - hz,
      maxZ: wz + hz,
      kind: 'world',
      solid: true,
      label,
    });
  };

  // ── 1. GRAND HYPOSTYLE SUN TEMPLE (NE Desert Flank: 124, -148) ──
  const buildHypostyleTemple = (tx: number, tz: number, rotY: number) => {
    const tg = new THREE.Group();
    const gy = getTerrainHeight(tx, tz);
    tg.position.set(tx, gy, tz);
    tg.rotation.y = rotY;
    tg.name = 'temple_grand_hypostyle';

    const floor = new THREE.Mesh(new THREE.BoxGeometry(38, 2.2, 46), stoneTrimMat);
    floor.position.y = -0.7;
    floor.receiveShadow = true;
    tg.add(floor);

    // Monumental Split Pylon Entrance Gateway (18m tall)
    for (const sx of [-11.5, 11.5]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(11.5, 18, 5.2), reliefSandMat);
      pylon.position.set(sx, 8.6, 18.5);
      pylon.castShadow = pylon.receiveShadow = true;
      tg.add(pylon);
      addLocalCollider(`hypo_pylon_${sx}`, tx, tz, rotY, gy, sx, 0, 18.5, 11.5, 18.0, 5.2, 'Hypostyle Temple Pylon');
    }
    const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(14, 3.2, 4.6), reliefSandMat);
    gateLintel.position.set(0, 15.8, 18.5);
    gateLintel.castShadow = true;
    tg.add(gateLintel);

    // Flanking Carved Obelisks (22m) & Seated Ruler Colossi
    for (const sx of [-8.5, 8.5]) {
      const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 22, 4), reliefSandMat);
      ob.position.set(sx, 10.6, 26.5);
      ob.rotation.y = Math.PI * 0.25;
      ob.castShadow = true;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.2, 4), stoneTrimMat);
      tip.position.set(sx, 22.6, 26.5);
      tip.rotation.y = Math.PI * 0.25;
      tg.add(ob, tip);
      addLocalCollider(`hypo_obelisk_${sx}`, tx, tz, rotY, gy, sx, 0, 26.5, 2.4, 22.0, 2.4, 'Temple Obelisk');
    }
    for (const sx of [-14.5, 14.5]) {
      const colossus = buildSeatedColossus(stoneTrimMat, reliefSandMat);
      colossus.position.set(sx, 0, 23.2);
      tg.add(colossus);
      addLocalCollider(`hypo_colossus_${sx}`, tx, tz, rotY, gy, sx, 0, 23.2, 4.2, 11.5, 5.2, 'Seated Ruler Colossus');
    }

    // Tightly spaced Karnak-style Giant Carved Column Forest (17.5m tall, dramatic raking light corridors!)
    const styles: Array<'papyrus' | 'lotus' | 'palm' | 'square'> = ['papyrus', 'lotus', 'papyrus', 'palm'];
    const rowZs = [9, 2, -5, -12];
    const colXs = [-11.5, -5.2, 5.2, 11.5];
    for (let r = 0; r < rowZs.length; r++) {
      for (let c = 0; c < colXs.length; c++) {
        const pillar = buildCarvedPillar(
          styles[(r + c) % styles.length],
          17.5,
          1.55,
          stoneTrimMat,
          reliefSandMat,
        );
        pillar.position.set(colXs[c], 0, rowZs[r]);
        tg.add(pillar);
        addLocalCollider(`hypo_pillar_${r}_${c}`, tx, tz, rotY, gy, colXs[c], 0, rowZs[r], 2.9, 17.5, 2.9, 'Carved Temple Column');
      }
    }

    // Stone roof beams framing dramatic diagonal sunlight shafts
    for (const rx of colXs) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 26), reliefSandMat);
      beam.position.set(rx, 17.8, -1.5);
      beam.castShadow = true;
      tg.add(beam);
    }

    const altar = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 3.2), stoneTrimMat);
    altar.position.set(0, 1.1, -18.5);
    addLocalCollider('hypo_altar', tx, tz, rotY, gy, 0, 0, -18.5, 4.6, 2.2, 3.2, 'Sun Temple Altar');
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), relicMat);
    orb.position.set(0, 3.8, -18.5);
    orb.userData.baseY = 3.8;
    relicOrbs.push(orb);
    tg.add(altar, orb);

    // Feathery gnarled Namibian desert Acacia trees flanking the courtyard corners
    const acaciaSpots: Array<[number, number]> = [[-25, 23], [25, 20], [-24, -22], [24, -18]];
    for (let ai = 0; ai < acaciaSpots.length; ai++) {
      const [ax, az] = acaciaSpots[ai];
      const tree = buildFeatheryDesertAcacia(barkMat, acaciaCardMat, rng);
      tree.position.set(ax, 0, az);
      tg.add(tree);
      addLocalCollider(`hypo_acacia_${ai}`, tx, tz, rotY, gy, ax + 0.18, 0, az, 1.05, 4.2, 1.05, 'Desert Acacia Trunk');
    }

    group.add(tg);
  };

  buildHypostyleTemple(96, -158, 0);

  // ── 2. LOTUS SANCTUARY OF THE SUNKEN DUNES (WSW: -148, 12) ──
  const buildBuriedSanctuary = (tx: number, tz: number) => {
    const tg = new THREE.Group();
    const gy = getTerrainHeight(tx, tz);
    const rotY = Math.PI * 0.48;
    tg.position.set(tx, gy, tz);
    tg.rotation.y = rotY;
    tg.name = 'temple_lotus_sanctuary';

    const styles: Array<'lotus' | 'broken' | 'papyrus'> = ['lotus', 'broken', 'papyrus', 'broken'];
    for (let r = 0; r < 3; r++) {
      for (const cx of [-8, 8]) {
        const pStyle = styles[(r + (cx > 0 ? 1 : 0)) % styles.length];
        const lz = r * 8.2 - 8.2;
        const p = buildCarvedPillar(pStyle, 16, 1.38, stoneTrimMat, reliefSandMat);
        p.position.set(cx, -1.6, lz);
        if (r === 1 && cx === 8) p.rotation.z = 0.14;
        tg.add(p);
        addLocalCollider(`lotus_pillar_${r}_${cx}`, tx, tz, rotY, gy, cx, -1.6, lz, 2.7, 14.5, 2.7, 'Sanctuary Pillar');
      }
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(20, 2.2, 2.8), reliefSandMat);
    lintel.position.set(0, 14.0, -8.2);
    lintel.castShadow = true;
    tg.add(lintel);
    const tree = buildFeatheryDesertAcacia(barkMat, acaciaCardMat, rng);
    tree.position.set(-16, 0, 12);
    tg.add(tree);
    addLocalCollider('lotus_acacia_0', tx, tz, rotY, gy, -15.8, 0, 12, 1.05, 4.2, 1.05, 'Desert Acacia Trunk');
    group.add(tg);
  };
  buildBuriedSanctuary(-148, 12);

  // ── 3. CRIMSON PILLAR COURTYARD & BURIED RULER HEAD (SE: 112, 134) ──
  const buildCrimsonCourtyard = (tx: number, tz: number) => {
    const tg = new THREE.Group();
    const gy = getTerrainHeight(tx, tz);
    const rotY = -0.35;
    tg.position.set(tx, gy, tz);
    tg.rotation.y = rotY;
    tg.name = 'temple_crimson_courtyard';

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lx = Math.cos(a) * 14;
      const lz = Math.sin(a) * 14;
      const pH = 15 + (i % 2) * 3;
      const p = buildCarvedPillar(i % 2 === 0 ? 'papyrus' : 'broken', pH, 1.25, redReliefMat, redReliefMat);
      p.position.set(lx, -0.8, lz);
      tg.add(p);
      addLocalCollider(`crimson_pillar_${i}`, tx, tz, rotY, gy, lx, -0.8, lz, 2.5, pH, 2.5, 'Crimson Courtyard Pillar');
    }
    const head = new THREE.Mesh(new THREE.BoxGeometry(5.6, 6.2, 5.2), redReliefMat);
    head.position.set(0, 1.4, -2);
    head.rotation.set(-0.18, 0.22, 0.08);
    head.castShadow = true;
    addLocalCollider('crimson_ruler_head', tx, tz, rotY, gy, 0, 0, -2, 5.6, 7.6, 5.2, 'Buried Ruler Colossus Head');
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.2, 3.4, 6), stoneTrimMat);
    crown.position.set(0.2, 5.2, -2.5);
    crown.rotation.set(-0.18, 0.22, 0.08);
    tg.add(head, crown);
    const tree = buildFeatheryDesertAcacia(barkMat, acaciaCardMat, rng);
    tree.position.set(-20, 0, 13);
    tg.add(tree);
    addLocalCollider('crimson_acacia_0', tx, tz, rotY, gy, -19.8, 0, 13, 1.05, 4.2, 1.05, 'Desert Acacia Trunk');
    group.add(tg);
  };
  buildCrimsonCourtyard(112, 134);

  // Signature roadside feathery desert Acacia right along the East Caravan Trail (strictly outside path buffer)
  if (!isInsidePathClearance(62, 12, 1.8, 3.4)) {
    const roadsideTree = buildFeatheryDesertAcacia(barkMat, acaciaCardMat, rng);
    const rTreeGy = getTerrainHeight(62, 12);
    roadsideTree.position.set(62, rTreeGy, 12);
    roadsideTree.scale.setScalar(1.18);
    group.add(roadsideTree);
    addLocalCollider('roadside_acacia_0', 62, 12, 0, rTreeGy, 0.2, 0, 0, 1.15, 4.5, 1.15, 'Desert Acacia Trunk');
  }

  const update = (timeSec: number) => {
    for (let i = 0; i < relicOrbs.length; i++) {
      const orb = relicOrbs[i];
      orb.rotation.y = timeSec * 0.9 + i;
      orb.position.y = ((orb.userData.baseY as number) || 3.8) + Math.sin(timeSec * 2.1 + i) * 0.26;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { group, extraColliders, update, dispose };
}
