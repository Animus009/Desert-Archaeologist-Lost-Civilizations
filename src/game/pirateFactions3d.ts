import * as THREE from 'three';
import {
  DESERT_PIRATE_ROSTER,
  PIRATE_CAMP_LAYOUTS,
  PIRATE_FACTIONS,
} from '../shared/desertPirates';
import type { WorldBoxCollider } from '../shared/types';
import { getTerrainHeight } from '../shared/worldData';
import { buildDetailedCharacterMesh } from './models';
import type { PbrMaterialSet } from './textures';

/** Solid colliders matching every spawned pirate camp tent, watchtower post, table, chest, crate & fire ring */
export function buildPirateCampColliders(isLowQuality: boolean): WorldBoxCollider[] {
  const out: WorldBoxCollider[] = [];
  const campsToSpawn = isLowQuality ? PIRATE_CAMP_LAYOUTS.slice(0, 4) : PIRATE_CAMP_LAYOUTS.slice(0, 6);

  const pushLocal = (
    id: string,
    cx: number,
    cz: number,
    rotY: number,
    gy: number,
    lx: number,
    lz: number,
    w: number,
    h: number,
    d: number,
    label: string,
  ) => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const wx = cx + lx * cos + lz * sin;
    const wz = cz - lx * sin + lz * cos;
    const ac = Math.abs(cos);
    const as = Math.abs(sin);
    const hx = (w * ac + d * as) * 0.5;
    const hz = (w * as + d * ac) * 0.5;
    out.push({
      id,
      minX: wx - hx,
      maxX: wx + hx,
      minY: gy - 0.5,
      maxY: gy + h,
      minZ: wz - hz,
      maxZ: wz + hz,
      kind: 'world',
      solid: true,
      label,
    });
  };

  for (const camp of campsToSpawn) {
    const gy = getTerrainHeight(camp.x, camp.z);
    pushLocal(`pirate_fire_${camp.id}`, camp.x, camp.z, camp.rotY, gy, 0, 0, 1.9, 1.2, 1.9, 'Pirate Campfire');

    for (let t = 0; t < camp.tentCount; t++) {
      const a = (t / camp.tentCount) * Math.PI * 2 + 0.4;
      const d = camp.radius * 0.52;
      pushLocal(
        `pirate_tent_${camp.id}_${t}`,
        camp.x,
        camp.z,
        camp.rotY,
        gy,
        Math.cos(a) * d,
        Math.sin(a) * d,
        3.4,
        3.4,
        3.4,
        'Pirate Camp Tent',
      );
    }

    if (camp.hasWatchtower) {
      const wx = -camp.radius * 0.62;
      const wz = -camp.radius * 0.52;
      for (const sx of [-1.1, 1.1]) {
        for (const sz of [-1.1, 1.1]) {
          pushLocal(
            `pirate_wt_${camp.id}_${sx}_${sz}`,
            camp.x,
            camp.z,
            camp.rotY,
            gy,
            wx + sx,
            wz + sz,
            0.55,
            5.2,
            0.55,
            'Watchtower Post',
          );
        }
      }
    }

    pushLocal(`pirate_tbl_${camp.id}`, camp.x, camp.z, camp.rotY, gy, 2.8, 1.6, 2.1, 0.9, 1.05, 'Planning Table');
    pushLocal(`pirate_chest_${camp.id}`, camp.x, camp.z, camp.rotY, gy, 3.2, -1.8, 1.05, 0.85, 0.68, 'Pirate Chest');
    pushLocal(`pirate_crate_${camp.id}`, camp.x, camp.z, camp.rotY, gy, -2.6, 2.2, 0.95, 0.95, 0.95, 'Supply Crate');
  }
  return out;
}

/** Build the nearest 6 occupied Desert Pirate Camps around the playable desert perimeter with tents, watch platforms, campfires, flags, crates, planning tables & unique faction pirates */
export function buildPirateCampsGroup(mats: PbrMaterialSet, isLowQuality: boolean): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'desert_pirate_camps';
  const campsToSpawn = isLowQuality ? PIRATE_CAMP_LAYOUTS.slice(0, 4) : PIRATE_CAMP_LAYOUTS.slice(0, 6);

  const emberMat = new THREE.MeshStandardMaterial({ color: '#451a03', emissive: '#ff5e1f', emissiveIntensity: 1.0 });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffae34', transparent: true, opacity: 0.9 });
  const woodMat = mats.wood;

  let rosterCursor = 0;

  for (const camp of campsToSpawn) {
    const fac = PIRATE_FACTIONS[camp.factionId];
    const campG = new THREE.Group();
    const gy = getTerrainHeight(camp.x, camp.z);
    campG.name = `pirate_camp_${camp.id}`;
    campG.position.set(camp.x, gy, camp.z);
    campG.rotation.y = camp.rotY;

    const canvasMat = new THREE.MeshStandardMaterial({
      color: fac.primaryHex,
      bumpMap: mats.fabricBump,
      bumpScale: 0.05,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });
    const flagMat = new THREE.MeshStandardMaterial({
      color: fac.flagHex,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });

    // Central campfire ring with logs, embers & flame
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mats.rock);
      st.position.set(Math.cos(a) * 0.95, 0.14, Math.sin(a) * 0.95);
      campG.add(st);
    }
    const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.12, 8), emberMat);
    coals.position.y = 0.08;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 6), flameMat);
    flame.position.y = 0.48;
    flame.name = 'campfire_flame';
    campG.add(coals, flame);

    // Large canvas pirate tents arranged around campfire
    for (let t = 0; t < camp.tentCount; t++) {
      const a = (t / camp.tentCount) * Math.PI * 2 + 0.4;
      const d = camp.radius * 0.52;
      const tent = new THREE.Group();
      tent.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      tent.rotation.y = -a + Math.PI * 0.5;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.8, 4), canvasMat);
      roof.position.y = 2.4;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      roof.receiveShadow = true;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.8, 6), woodMat);
      pole.position.y = 1.9;
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.9, 5), woodMat);
      flagPole.position.set(2.1, 2.45, 0);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), flagMat);
      flag.position.set(2.85, 4.45, 0);
      tent.add(roof, pole, flagPole, flag);
      campG.add(tent);
    }

    // Wooden watch platform for fortified hideouts & caravan camps
    if (camp.hasWatchtower) {
      const wt = new THREE.Group();
      wt.position.set(-camp.radius * 0.62, 0, -camp.radius * 0.52);
      for (const sx of [-1.1, 1.1]) {
        for (const sz of [-1.1, 1.1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 6), woodMat);
          post.position.set(sx, 2.6, sz);
          post.castShadow = true;
          wt.add(post);
        }
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 2.8), woodMat);
      deck.position.y = 4.2;
      const awning = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 3.1), canvasMat);
      awning.position.y = 6.2;
      wt.add(deck, awning);
      campG.add(wt);
    }

    // Supply crates, planning table, treasure chest & clay water jars
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 1.05), woodMat);
    table.position.set(2.8, 0.39, 1.6);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 0.68), mats.reinforced);
    chest.position.set(3.2, 0.31, -1.8);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.95), woodMat);
    crate.position.set(-2.6, 0.42, 2.2);
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.72, 8), mats.terracotta);
    jar.position.set(-2.9, 0.36, 1.05);
    campG.add(table, chest, crate, jar);

    // Populate camp with visually unique pirate variants straight from the 300-design roster!
    const pCount = isLowQuality ? Math.min(2, camp.pirateCount) : camp.pirateCount;
    for (let pi = 0; pi < pCount; pi++) {
      const variant = DESERT_PIRATE_ROSTER[rosterCursor % DESERT_PIRATE_ROSTER.length];
      rosterCursor++;
      const mesh = buildDetailedCharacterMesh({
        skinHex: variant.skinHex,
        robeHex: variant.robeHex,
        accentHex: variant.accentHex,
        hairHex: variant.hairHex,
        headwear: variant.headwear,
        beardStyle: variant.beardStyle === 'short' ? 'royal' : variant.beardStyle,
        detailLevel: pi === 0 ? 'high' : 'low',
        mats,
      });
      mesh.scale.set(variant.buildScale, variant.heightScale, variant.buildScale);
      const pa = (pi / pCount) * Math.PI * 2 + 0.6;
      const pr = 2.8 + (pi % 2) * 1.4;
      mesh.position.set(Math.cos(pa) * pr, 0, Math.sin(pa) * pr);
      mesh.rotation.y = -pa + Math.PI * 0.5;
      campG.add(mesh);
    }

    grp.add(campG);
  }
  return grp;
}
