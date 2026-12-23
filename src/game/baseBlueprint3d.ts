import * as THREE from 'three';
import {
  BASE_MATERIAL_MAP,
  BASE_MATERIAL_STYLES,
  type BaseBlueprintDef,
  type BaseMaterialStyleId,
  type BaseUpgradeId,
} from '../shared/baseBlueprints';
import { buildOrientedAABB } from '../shared/collision';
import type { WorldBoxCollider } from '../shared/types';

export interface BuildBaseMeshOptions {
  materialStyle?: BaseMaterialStyleId;
  upgrades?: BaseUpgradeId[];
  ghost?: 'valid' | 'invalid' | null;
}

/** Rotate local offset (lx, lz) around Y by rotY into world coordinates */
function localToWorldXZ(ox: number, oz: number, rotY: number, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return { x: ox + lx * c + lz * s, z: oz - lx * s + lz * c };
}

/**
 * Procedural multi-part 3D mesh generator for all 25 Pre-Built Base Blueprints.
 * Builds genuine multi-room architectural buildings with open walk-through doorways,
 * windows, stairs, domes, towers, courtyards, interiors, lighting & 12 visual upgrades.
 */
export function buildPreBuiltBaseMesh(
  bp: BaseBlueprintDef,
  opts: BuildBaseMeshOptions = {},
): THREE.Group {
  const g = new THREE.Group();
  g.name = `prebuilt_base_${bp.id}`;

  const matStyle = BASE_MATERIAL_MAP[opts.materialStyle ?? bp.defaultMaterial] ?? BASE_MATERIAL_STYLES[0];
  const upgrades = new Set<BaseUpgradeId>(opts.upgrades ?? []);
  const ghost = opts.ghost ?? null;

  const makeMat = (hex: string, roughness = 0.88, metalness = 0.04, emissive?: string, emissiveIntensity = 0) => {
    if (ghost) {
      return new THREE.MeshBasicMaterial({
        color: ghost === 'valid' ? '#22c55e' : '#ef4444',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
    }
    return new THREE.MeshStandardMaterial({
      color: hex,
      roughness,
      metalness,
      emissive: emissive ?? '#000000',
      emissiveIntensity,
    });
  };

  const wallMat = makeMat(matStyle.wallHex, 0.9);
  const trimMat = makeMat(matStyle.trimHex, 0.84);
  const roofMat = makeMat(matStyle.roofHex, 0.92);
  const floorMat = makeMat(matStyle.floorHex, 0.86);
  const accentMat = makeMat(matStyle.accentHex, 0.42, 0.45);
  const woodMat = makeMat('#6b472b', 0.9);
  const clothMat = makeMat('#d9c39a', 0.94);
  const leafMat = makeMat('#4c7b38', 0.88);
  const waterMat = makeMat('#1f8fa8', 0.16, 0.2, '#0c4a58', 0.18);
  const lanternMat = ghost
    ? makeMat('#22c55e')
    : new THREE.MeshBasicMaterial({ color: '#ffd27d' });

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (!ghost) {
      m.castShadow = cast;
      m.receiveShadow = true;
    }
    parent.add(m);
    return m;
  };

  const W = bp.width;
  const D = bp.depth;
  const H = bp.wallHeight;
  const wallT = 0.45;
  const hw = W * 0.5;
  const hd = D * 0.5;

  // Inner core building occupies a portion of footprint if there is a courtyard/garden/pen
  const hasYard = bp.hasCourtyard || bp.hasPerimeterWall || upgrades.has('additional_courtyard');
  const coreW = hasYard ? W * 0.62 : W * 0.92;
  const coreD = hasYard ? D * 0.56 : D * 0.9;
  const coreZ = hasYard ? -D * 0.16 : 0;
  const chw = coreW * 0.5;
  const chd = coreD * 0.5;
  const doorW = Math.min(bp.doorWidth, coreW - 1.8);
  const doorH = 2.45;

  // 1. Stepped Foundation Plinth seated slightly below y=0 so zero floating on sloped dunes
  addBox(g, W + 0.8, 0.75, D + 0.8, 0, -0.15, 0, trimMat, false);
  addBox(g, W + 0.2, 0.22, D + 0.2, 0, 0.3, 0, floorMat, false);

  // 2. Ground Floor Shell with OPEN Walk-Through Front Doorway + Recessed Windows
  const fy0 = 0.4;
  // Back wall
  addBox(g, coreW, H, wallT, 0, fy0 + H * 0.5, coreZ - chd, wallMat);
  // Left & Right walls with carved dark window frames
  addBox(g, wallT, H, coreD, -chw, fy0 + H * 0.5, coreZ, wallMat);
  addBox(g, wallT, H, coreD, chw, fy0 + H * 0.5, coreZ, wallMat);
  if (!ghost) {
    const winMat = new THREE.MeshStandardMaterial({ color: '#1b2630', roughness: 0.2, metalness: 0.65 });
    for (const sx of [-chw - 0.06, chw + 0.06]) {
      const winZCount = Math.max(1, Math.floor(coreD / 4.2));
      for (let wi = 0; wi < winZCount; wi++) {
        const wz = coreZ - chd * 0.55 + (winZCount === 1 ? chd * 0.55 : (wi / (winZCount - 1)) * coreD * 0.65);
        addBox(g, 0.18, 1.05, 1.15, sx, fy0 + H * 0.56, wz, winMat, false);
        addBox(g, 0.26, 0.14, 1.38, sx, fy0 + H * 0.56 - 0.56, wz, trimMat, false);
      }
    }
  }
  // Front wall split around doorway
  const sideW = Math.max(0.6, (coreW - doorW) * 0.5);
  addBox(g, sideW, H, wallT, -doorW * 0.5 - sideW * 0.5, fy0 + H * 0.5, coreZ + chd, wallMat);
  addBox(g, sideW, H, wallT, doorW * 0.5 + sideW * 0.5, fy0 + H * 0.5, coreZ + chd, wallMat);
  // Lintel above doorway + decorative brass frame
  addBox(g, doorW + 0.5, Math.max(0.45, H - doorH), wallT + 0.12, 0, fy0 + doorH + Math.max(0.45, H - doorH) * 0.5, coreZ + chd, trimMat);
  addBox(g, 0.22, doorH, 0.62, -doorW * 0.5, fy0 + doorH * 0.5, coreZ + chd, accentMat);
  addBox(g, 0.22, doorH, 0.62, doorW * 0.5, fy0 + doorH * 0.5, coreZ + chd, accentMat);

  // Entry lanterns flanking doorway
  for (const lx of [-doorW * 0.5 - 0.65, doorW * 0.5 + 0.65]) {
    addBox(g, 0.24, 0.34, 0.24, lx, fy0 + 2.15, coreZ + chd + 0.42, lanternMat, false);
    addBox(g, 0.32, 0.08, 0.32, lx, fy0 + 2.34, coreZ + chd + 0.42, trimMat, false);
  }

  // Front entry step pad
  addBox(g, doorW + 1.4, 0.22, 1.4, 0, 0.22, coreZ + chd + 0.78, trimMat, false);

  // 3. Interior Starter Furniture (Bed, Storage Chest, Research/Crafting Desk, Water Jar, Hearth)
  if (!ghost) {
    // Bed
    addBox(g, 1.9, 0.42, 1.15, -chw + 1.35, fy0 + 0.21, coreZ - chd + 1.0, woodMat);
    addBox(g, 1.72, 0.18, 0.98, -chw + 1.35, fy0 + 0.5, coreZ - chd + 1.0, clothMat);
    // Storage Chest
    addBox(g, 1.15, 0.62, 0.68, chw - 1.1, fy0 + 0.31, coreZ - chd + 0.8, woodMat);
    addBox(g, 1.2, 0.12, 0.72, chw - 1.1, fy0 + 0.64, coreZ - chd + 0.8, accentMat);
    // Research/Crafting Table
    addBox(g, 1.7, 0.76, 0.82, -chw + 1.4, fy0 + 0.38, coreZ + chd * 0.25, woodMat);
    // Water Amphora / Jar
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.78, 8), trimMat);
    jar.position.set(chw - 0.9, fy0 + 0.39, coreZ + chd * 0.28);
    g.add(jar);
    // Interior Carpet
    addBox(g, Math.min(3.4, coreW * 0.48), 0.04, Math.min(2.6, coreD * 0.48), 0, fy0 + 0.02, coreZ + 0.2, accentMat, false);
  }

  // 4. Multi-Floor Upper Storeys & Exterior Access Stairs
  let topY = fy0 + H;
  addBox(g, coreW + 0.5, 0.32, coreD + 0.5, 0, topY + 0.16, coreZ, roofMat);

  if (bp.floors >= 2) {
    for (let fl = 2; fl <= bp.floors; fl++) {
      const fScale = fl === 2 ? 0.86 : 0.62;
      const fw = coreW * fScale;
      const fd = coreD * fScale;
      const fh = H * 0.88;
      const baseY = topY + 0.32;
      addBox(g, fw, fh, fd, 0, baseY + fh * 0.5, coreZ, wallMat);
      addBox(g, fw + 0.55, 0.3, fd + 0.55, 0, baseY + fh + 0.15, coreZ, trimMat);
      // Balcony parapet railing
      addBox(g, fw + 0.5, 0.75, 0.22, 0, baseY + fh + 0.65, coreZ + fd * 0.5 + 0.16, trimMat);
      // Windows across upper storey
      if (!ghost) {
        const winMat = new THREE.MeshStandardMaterial({ color: '#1b2630', roughness: 0.22, metalness: 0.65 });
        const wc = Math.max(2, Math.floor(fw / 3.4));
        for (let i = 0; i < wc; i++) {
          const wx = -fw * 0.35 + (wc === 1 ? 0 : (i / (wc - 1)) * fw * 0.7);
          addBox(g, 0.92, 1.1, 0.18, wx, baseY + fh * 0.55, coreZ + fd * 0.5 + 0.04, winMat, false);
        }
      }
      topY = baseY + fh + 0.3;
    }

    // Side Exterior Staircase to 2nd level terrace
    const stairSteps = 7;
    for (let s = 0; s < stairSteps; s++) {
      const frac = (s + 1) / stairSteps;
      addBox(g, 1.25, 0.36, 0.58, chw + 0.85, fy0 + frac * (H + 0.2), coreZ + chd - s * 0.58 - 0.5, trimMat);
    }
  } else {
    // Low desert parapet along flat roof edge
    addBox(g, coreW + 0.4, 0.52, 0.26, 0, topY + 0.52, coreZ - chd - 0.12, trimMat);
    addBox(g, coreW + 0.4, 0.52, 0.26, 0, topY + 0.52, coreZ + chd + 0.12, trimMat);
    addBox(g, 0.26, 0.52, coreD + 0.4, -chw - 0.12, topY + 0.52, coreZ, trimMat);
    addBox(g, 0.26, 0.52, coreD + 0.4, chw + 0.12, topY + 0.52, coreZ, trimMat);
  }

  // 5. Roof Dome (palaces, research HQ, mud-brick domes)
  if (bp.hasDome) {
    const domeR = Math.min(coreW, coreD) * (bp.category === 'premium' ? 0.34 : 0.28);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(domeR, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      bp.category === 'premium' ? accentMat : roofMat,
    );
    dome.position.set(0, topY + 0.22, coreZ);
    if (!ghost) dome.castShadow = true;
    g.add(dome);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.5, 6), accentMat);
    spire.position.set(0, topY + domeR + 0.8, coreZ);
    g.add(spire);
  }

  // 6. Woven Sun-Shade Canopy / Front Veranda Awning
  if (bp.hasTentCanopy) {
    const awW = coreW * 0.78;
    const awD = 2.8;
    const awZ = coreZ + chd + awD * 0.5 + 0.15;
    addBox(g, awW, 0.12, awD, 0, fy0 + 2.95, awZ, clothMat);
    for (const px of [-awW * 0.46, awW * 0.46]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.95, 6), woodMat);
      pole.position.set(px, fy0 + 1.48, awZ + awD * 0.45);
      g.add(pole);
    }
  }

  // 7. Corner Watchtower / Observation Tower (Blueprint OR Upgrade)
  if (bp.hasTower || upgrades.has('observation_tower')) {
    const tx = -hw + 2.1;
    const tz = -hd + 2.1;
    const th = topY + 3.6;
    addBox(g, 3.0, th, 3.0, tx, th * 0.5 + 0.2, tz, wallMat);
    addBox(g, 3.55, 0.42, 3.55, tx, th + 0.4, tz, trimMat);
    addBox(g, 3.55, 0.72, 0.24, tx, th + 0.92, tz + 1.65, trimMat);
    addBox(g, 3.55, 0.72, 0.24, tx, th + 0.92, tz - 1.65, trimMat);
    addBox(g, 0.24, 0.72, 3.55, tx + 1.65, th + 0.92, tz, trimMat);
    addBox(g, 0.24, 0.72, 3.55, tx - 1.65, th + 0.92, tz, trimMat);
    addBox(g, 0.55, 0.65, 0.55, tx, th + 0.95, tz, lanternMat, false);
  }

  // 8. Fortified Perimeter Wall with Open Front Entry Gate (Blueprint OR Upgrade)
  if (bp.hasPerimeterWall || upgrades.has('defensive_perimeter')) {
    const pH = 1.95;
    const pT = 0.45;
    addBox(g, W, pH, pT, 0, fy0 + pH * 0.5, -hd + 0.25, trimMat);
    addBox(g, pT, pH, D, -hw + 0.25, fy0 + pH * 0.5, 0, trimMat);
    addBox(g, pT, pH, D, hw - 0.25, fy0 + pH * 0.5, 0, trimMat);
    const gateW = Math.max(3.6, doorW + 1.4);
    const segW = Math.max(0.8, (W - gateW) * 0.5);
    addBox(g, segW, pH, pT, -gateW * 0.5 - segW * 0.5, fy0 + pH * 0.5, hd - 0.25, trimMat);
    addBox(g, segW, pH, pT, gateW * 0.5 + segW * 0.5, fy0 + pH * 0.5, hd - 0.25, trimMat);
    // Gate pillars with glowing braziers
    for (const gx of [-gateW * 0.5, gateW * 0.5]) {
      addBox(g, 0.9, 2.9, 0.9, gx, fy0 + 1.45, hd - 0.25, wallMat);
      addBox(g, 0.42, 0.36, 0.42, gx, fy0 + 3.08, hd - 0.25, lanternMat, false);
    }
  }

  // 9. Covered Vehicle Bay / Garage (Blueprint OR Upgrade)
  if (bp.hasVehicleBay || upgrades.has('vehicle_garage')) {
    const vx = hw - 2.6;
    const vz = hd - 3.0;
    addBox(g, 4.4, 0.14, 5.2, vx, fy0 + 3.1, vz, roofMat);
    for (const sx of [-2.0, 2.0]) {
      for (const sz of [-2.3, 2.3]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.1, 6), woodMat);
        post.position.set(vx + sx, fy0 + 1.55, vz + sz);
        g.add(post);
      }
    }
  }

  // 10. Camel & Mount Pen (Blueprint OR Upgrade)
  if (bp.hasCamelPen || upgrades.has('camel_stable')) {
    const px = -hw + 2.6;
    const pz = hd - 2.8;
    addBox(g, 4.2, 0.12, 0.14, px, fy0 + 0.95, pz - 1.9, woodMat);
    addBox(g, 0.14, 0.12, 3.8, px - 2.05, fy0 + 0.95, pz, woodMat);
    addBox(g, 1.3, 0.48, 0.65, px - 0.9, fy0 + 0.24, pz - 1.2, trimMat);
    addBox(g, 1.1, 0.08, 0.46, px - 0.9, fy0 + 0.5, pz - 1.2, waterMat, false);
  }

  // 11. Irrigated Oasis Garden Terrace (Blueprint OR Upgrade)
  if (bp.hasGarden || upgrades.has('garden_area')) {
    const gx = 0;
    const gz = coreZ + chd + (hasYard ? 3.2 : 1.8);
    if (bp.hasCourtyard || upgrades.has('garden_area')) {
      for (const side of [-1, 1]) {
        const bx = gx + side * Math.min(3.4, hw * 0.42);
        addBox(g, 2.2, 0.42, 1.6, bx, fy0 + 0.21, gz, trimMat);
        const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), leafMat);
        shrub.position.set(bx, fy0 + 0.72, gz);
        g.add(shrub);
      }
    }
  }

  // 12. Visual Upgrade Add-ons (Cistern Tower, Storage Shed, Museum Wing, Research Lab, Workshop)
  if (upgrades.has('water_storage')) {
    const cistern = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.18, 2.8, 12), waterMat);
    cistern.position.set(hw - 1.6, fy0 + 1.8, -hd + 1.6);
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.28, 0.6, 12), trimMat);
    frame.position.set(hw - 1.6, fy0 + 0.3, -hd + 1.6);
    g.add(cistern, frame);
  }
  if (upgrades.has('bigger_storage')) {
    addBox(g, 2.4, 1.8, 1.6, hw - 1.8, fy0 + 0.9, coreZ - chd + 1.2, woodMat);
  }
  if (upgrades.has('research_lab')) {
    addBox(g, 2.6, 0.25, 2.6, 0, topY + 0.55, coreZ + chd * 0.2, accentMat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), makeMat('#38bdf8', 0.2, 0.55));
    dome.position.set(0, topY + 0.68, coreZ + chd * 0.2);
    g.add(dome);
  }
  if (upgrades.has('artifact_museum')) {
    addBox(g, 3.8, 0.16, 1.2, 0, fy0 + 0.08, coreZ + chd + 1.6, accentMat, false);
  }
  if (upgrades.has('workshop')) {
    addBox(g, 1.8, 0.92, 1.0, chw + 1.4, fy0 + 0.46, coreZ + 0.5, makeMat('#545861', 0.55, 0.72));
  }
  if (upgrades.has('additional_bedroom')) {
    addBox(g, 3.2, 2.8, 3.0, -chw - 1.6, fy0 + 1.4, coreZ, wallMat);
    addBox(g, 3.45, 0.28, 3.25, -chw - 1.6, fy0 + 2.94, coreZ, roofMat);
  }

  return g;
}

/**
 * Generate solid WorldBoxCollider array matching the placed pre-built base's walls,
 * tower, and perimeter fence — keeping ALL doorways and front gates cleanly walkable!
 */
export function buildPreBuiltBaseColliders(
  bp: BaseBlueprintDef,
  wx: number,
  wy: number,
  wz: number,
  rotY: number,
  upgrades: BaseUpgradeId[],
  idPrefix: string,
): WorldBoxCollider[] {
  const cols: WorldBoxCollider[] = [];
  const upg = new Set<BaseUpgradeId>(upgrades);
  const W = bp.width;
  const D = bp.depth;
  const H = bp.wallHeight * bp.floors;
  const hw = W * 0.5;
  const hd = D * 0.5;
  const hasYard = bp.hasCourtyard || bp.hasPerimeterWall || upg.has('additional_courtyard');
  const coreW = hasYard ? W * 0.62 : W * 0.92;
  const coreD = hasYard ? D * 0.56 : D * 0.9;
  const coreZ = hasYard ? -D * 0.16 : 0;
  const chw = coreW * 0.5;
  const chd = coreD * 0.5;
  const doorW = Math.min(bp.doorWidth, coreW - 1.8);
  const wallT = 0.55;

  const pushLocal = (suffix: string, lx: number, lz: number, bw: number, bh: number, bd: number, kind: WorldBoxCollider['kind'] = 'building') => {
    const wp = localToWorldXZ(wx, wz, rotY, lx, lz);
    cols.push(buildOrientedAABB(`${idPrefix}_${suffix}`, wp.x, wy, wp.z, bw, bh, bd, rotY, kind, true, undefined, undefined, bp.name));
  };

  // Back wall
  pushLocal('back', 0, coreZ - chd, coreW, H, wallT);
  // Left & Right walls
  pushLocal('left', -chw, coreZ, wallT, H, coreD);
  pushLocal('right', chw, coreZ, wallT, H, coreD);
  // Front wall split around doorway so players walk right inside!
  const sideW = Math.max(0.6, (coreW - doorW) * 0.5);
  pushLocal('fl', -doorW * 0.5 - sideW * 0.5, coreZ + chd, sideW, H, wallT);
  pushLocal('fr', doorW * 0.5 + sideW * 0.5, coreZ + chd, sideW, H, wallT);

  // Corner watchtower
  if (bp.hasTower || upg.has('observation_tower')) {
    pushLocal('tower', -hw + 2.1, -hd + 2.1, 3.0, H + 4.0, 3.0);
  }

  // Fortified perimeter wall leaving wide open front gate
  if (bp.hasPerimeterWall || upg.has('defensive_perimeter')) {
    const pH = 2.0;
    pushLocal('p_back', 0, -hd + 0.25, W, pH, 0.5);
    pushLocal('p_left', -hw + 0.25, 0, 0.5, pH, D);
    pushLocal('p_right', hw - 0.25, 0, 0.5, pH, D);
    const gateW = Math.max(3.6, doorW + 1.4);
    const segW = Math.max(0.8, (W - gateW) * 0.5);
    pushLocal('p_fl', -gateW * 0.5 - segW * 0.5, hd - 0.25, segW, pH, 0.5);
    pushLocal('p_fr', gateW * 0.5 + segW * 0.5, hd - 0.25, segW, pH, 0.5);
  }

  // Additional bedroom wing
  if (upg.has('additional_bedroom')) {
    pushLocal('bed_wing', -chw - 1.6, coreZ, 3.2, 2.8, 3.0);
  }

  return cols;
}
