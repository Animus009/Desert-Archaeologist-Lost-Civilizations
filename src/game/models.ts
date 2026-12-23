import * as THREE from 'three';
import { ANIMAL_MAP, BUILDING_MAP, CONDITION_MAP, CROP_MAP, PROP_MAP, RARITY_MAP } from '../shared/catalog';
import { BUILD_MATERIAL_MAP, MODULAR_META_MAP } from '../shared/modularBuilding';
import type { HouseBuildingDef, ShopBuildingDef, TreasureShape } from '../shared/treasureLoot';
import type { ArtifactCategory, ArtifactItem, BuildingTypeDef, ConditionId, FarmPlot, OwnedAnimal, PlacedBuilding, PlacedProp, PropTypeDef, RarityId } from '../shared/types';
import { buildDetailedArtifactMesh, buildDetailedTreasureMesh, type ArtifactDetailTier } from './artifactAssets';
import { buildDetailedToolMesh } from './toolAssets';
import type { PbrMaterialSet } from './textures';

function pickBuildingMaterial(mat: BuildingTypeDef['material'], mats: PbrMaterialSet, variantId?: string): THREE.Material {
  if (variantId && BUILD_MATERIAL_MAP[variantId]) {
    const vm = BUILD_MATERIAL_MAP[variantId];
    return new THREE.MeshStandardMaterial({
      color: vm.colorHex,
      map: vm.baseMaterial === 'wood' ? mats.wood.map : vm.baseMaterial === 'mudbrick' ? mats.mudbrick.map : vm.baseMaterial === 'sandstone' ? mats.sandstone.map : mats.reinforced.map,
      bumpMap: vm.baseMaterial === 'wood' ? mats.wood.bumpMap : mats.sandstone.bumpMap,
      bumpScale: 0.08,
      roughness: vm.roughness,
      metalness: vm.metalness,
    });
  }
  switch (mat) {
    case 'wood': return mats.wood;
    case 'mudbrick': return mats.mudbrick;
    case 'sandstone': return mats.sandstone;
    case 'reinforced': return mats.reinforced;
    case 'marble': return mats.marble;
    case 'glass': return mats.glass;
    case 'metal': return mats.metal;
    default: return mats.sandstone;
  }
}

/** Build a flat extruded horizontal polygon centered in XZ with bottom resting at Y=0 */
function extrudeFlatShape(pts: Array<[number, number]>, height: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Build a vertical extruded wall/gable profile centered in X/Z with bottom resting at Y=0 */
function extrudeWallShape(pts: Array<[number, number]>, thickness: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geo.translate(0, 0, -thickness * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Build a composite multi-part 3D mesh for ANY of the 70+ classic or modular building types (pivot at bottom-center) */
export function buildStructureMesh(
  b: PlacedBuilding | { typeId: string; isOpen?: boolean; breachProgress?: number; materialVariant?: string; rotX?: number; rotZ?: number },
  mats: PbrMaterialSet,
): THREE.Group {
  const def = BUILDING_MAP[b.typeId];
  const group = new THREE.Group();
  if (!def) return group;

  const mainMat = pickBuildingMaterial(def.material, mats, b.materialVariant);
  const { width: w, height: h, depth: d } = def;
  const modMeta = MODULAR_META_MAP[def.id];

  // Modular true geometric shapes (triangles, polygons, sloped walls/roofs, beams, fences, bridges)
  if (modMeta && !def.isDoor) {
    const hw = w * 0.5;
    const hd = d * 0.5;
    switch (modMeta.shape) {
      case 'tri_equilateral': {
        const triH = (Math.sqrt(3) / 2) * w;
        group.add(extrudeFlatShape([[-hw, -triH / 3], [hw, -triH / 3], [0, (triH * 2) / 3]], h, mainMat));
        return group;
      }
      case 'tri_half_square':
      case 'tri_right':
      case 'tri_long':
      case 'tri_narrow': {
        group.add(extrudeFlatShape([[-hw, -hd], [hw, -hd], [-hw, hd]], h, mainMat));
        return group;
      }
      case 'diagonal': {
        group.add(extrudeFlatShape([[0, -hd], [hw, 0], [0, hd], [-hw, 0]], h, mainMat));
        return group;
      }
      case 'pentagon': {
        const pts: Array<[number, number]> = Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          return [Math.cos(a) * hw, Math.sin(a) * hw];
        });
        group.add(extrudeFlatShape(pts, h, mainMat));
        return group;
      }
      case 'hexagon': {
        const pts: Array<[number, number]> = Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2;
          return [Math.cos(a) * hw, Math.sin(a) * hw];
        });
        group.add(extrudeFlatShape(pts, h, mainMat));
        return group;
      }
      case 'octagon': {
        const pts: Array<[number, number]> = Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
          return [Math.cos(a) * hw, Math.sin(a) * hw];
        });
        group.add(extrudeFlatShape(pts, h, mainMat));
        return group;
      }
      case 'circle': {
        const deck = new THREE.Mesh(new THREE.CylinderGeometry(hw, hw, h, 24), mainMat);
        deck.position.y = h * 0.5;
        deck.castShadow = true;
        deck.receiveShadow = true;
        group.add(deck);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(hw, 0.06, 6, 24), mats.sandstone);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = h;
        group.add(rim);
        return group;
      }
      case 'wall_tri': {
        group.add(extrudeWallShape([[-hw, 0], [hw, 0], [0, h]], d, mainMat));
        return group;
      }
      case 'wall_slope': {
        group.add(extrudeWallShape([[-hw, 0], [hw, 0], [hw, h * 0.42], [-hw, h]], d, mainMat));
        return group;
      }
      case 'wall_corner': {
        const t = 0.38;
        const a = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mainMat);
        a.position.set(0, h * 0.5, -hd + t * 0.5);
        a.castShadow = true;
        a.receiveShadow = true;
        group.add(a);
        const c = new THREE.Mesh(new THREE.BoxGeometry(t, h, d - t), mainMat);
        c.position.set(-hw + t * 0.5, h * 0.5, t * 0.5);
        c.castShadow = true;
        c.receiveShadow = true;
        group.add(c);
        return group;
      }
      case 'wall_window': {
        const shape = new THREE.Shape();
        shape.moveTo(-hw, 0);
        shape.lineTo(hw, 0);
        shape.lineTo(hw, h);
        shape.lineTo(-hw, h);
        shape.closePath();
        const hole = new THREE.Path();
        const ww = Math.min(w * 0.42, 1.4);
        const wh = Math.min(h * 0.42, 1.3);
        const wy = h * 0.38;
        hole.moveTo(-ww * 0.5, wy);
        hole.lineTo(ww * 0.5, wy);
        hole.lineTo(ww * 0.5, wy + wh);
        hole.lineTo(-ww * 0.5, wy + wh);
        hole.closePath();
        shape.holes.push(hole);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
        geo.translate(0, 0, -d * 0.5);
        const wm = new THREE.Mesh(geo, mainMat);
        wm.castShadow = true;
        wm.receiveShadow = true;
        group.add(wm);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.06), mats.glass);
        glass.position.set(0, wy + wh * 0.5, 0);
        group.add(glass);
        return group;
      }
      case 'wall_doorframe': {
        const shape = new THREE.Shape();
        shape.moveTo(-hw, 0);
        shape.lineTo(hw, 0);
        shape.lineTo(hw, h);
        shape.lineTo(-hw, h);
        shape.closePath();
        const dw = Math.min(w * 0.44, 1.5);
        const dh = Math.min(h - 0.5, 2.35);
        const hole = new THREE.Path();
        hole.moveTo(-dw * 0.5, 0);
        hole.lineTo(dw * 0.5, 0);
        hole.lineTo(dw * 0.5, dh);
        hole.lineTo(-dw * 0.5, dh);
        hole.closePath();
        shape.holes.push(hole);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
        geo.translate(0, 0, -d * 0.5);
        const dm = new THREE.Mesh(geo, mainMat);
        dm.castShadow = true;
        dm.receiveShadow = true;
        group.add(dm);
        return group;
      }
      case 'roof_tri': {
        const triH = (Math.sqrt(3) / 2) * w;
        group.add(extrudeFlatShape([[-hw, -triH / 3], [hw, -triH / 3], [0, (triH * 2) / 3]], h, mainMat));
        return group;
      }
      case 'roof_slope': {
        const m = extrudeWallShape([[-hw, 0], [hw, 0], [-hw, h]], d, mainMat);
        m.castShadow = true;
        group.add(m);
        return group;
      }
      case 'roof_gable': {
        const gMesh = extrudeWallShape([[-hw, 0], [hw, 0], [0, h]], d, mainMat);
        gMesh.castShadow = true;
        group.add(gMesh);
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, d + 0.16), mats.wood);
        ridge.position.set(0, h, 0);
        group.add(ridge);
        return group;
      }
      case 'roof_corner': {
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(w * 0.68, h, 4), mainMat);
        pyr.rotation.y = Math.PI / 4;
        pyr.position.y = h * 0.5;
        pyr.castShadow = true;
        group.add(pyr);
        return group;
      }
      case 'roof_pyramid': {
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, h, 4), mainMat);
        pyr.rotation.y = Math.PI / 4;
        pyr.position.y = h * 0.5;
        pyr.castShadow = true;
        group.add(pyr);
        const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mats.gold);
        finial.position.y = h + 0.12;
        group.add(finial);
        return group;
      }
      case 'pillar': {
        const base = new THREE.Mesh(new THREE.BoxGeometry(w * 1.28, 0.22, d * 1.28), mats.sandstone);
        base.position.y = 0.11;
        group.add(base);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.44, w * 0.5, h - 0.36, 10), mainMat);
        shaft.position.y = h * 0.5;
        shaft.castShadow = true;
        group.add(shaft);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.32, 0.22, d * 1.32), mats.sandstone);
        cap.position.y = h - 0.11;
        group.add(cap);
        return group;
      }
      case 'beam': {
        const bm = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
        bm.position.y = h * 0.5;
        bm.castShadow = true;
        group.add(bm);
        return group;
      }
      case 'railing':
      case 'fence': {
        const railH = modMeta.shape === 'fence' ? h : h;
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), mainMat);
        topBar.position.y = railH - 0.08;
        topBar.castShadow = true;
        group.add(topBar);
        const midBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d * 0.85), mainMat);
        midBar.position.y = railH * 0.45;
        group.add(midBar);
        const posts = 5;
        for (let i = 0; i < posts; i++) {
          const px = -hw + (i / (posts - 1)) * w;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, railH, 0.14), mainMat);
          post.position.set(px, railH * 0.5, 0);
          post.castShadow = true;
          group.add(post);
        }
        return group;
      }
      case 'ladder': {
        for (const lx of [-hw + 0.1, hw - 0.1]) {
          const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, h, 6), mainMat);
          rail.position.set(lx, h * 0.5, 0);
          rail.castShadow = true;
          group.add(rail);
        }
        const rungs = 9;
        for (let i = 0; i < rungs; i++) {
          const r = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, w - 0.18, 5), mats.wood);
          r.rotation.z = Math.PI / 2;
          r.position.y = 0.25 + (i / (rungs - 1)) * (h - 0.5);
          group.add(r);
        }
        return group;
      }
      case 'balcony': {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), mainMat);
        deck.position.y = 0.11;
        deck.castShadow = true;
        deck.receiveShadow = true;
        group.add(deck);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.14), mats.sandstone);
        rail.position.set(0, h - 0.06, hd - 0.08);
        group.add(rail);
        for (let i = -2; i <= 2; i++) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, h - 0.1, 0.14), mainMat);
          p.position.set(i * (w * 0.22), h * 0.5, hd - 0.08);
          group.add(p);
        }
        return group;
      }
      case 'bridge': {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), mainMat);
        deck.position.y = 0.3;
        deck.castShadow = true;
        deck.receiveShadow = true;
        group.add(deck);
        for (const sx of [-hw + 0.15, hw - 0.15]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, d), mats.wood);
          rail.position.set(sx, 1.05, 0);
          group.add(rail);
          for (let i = -2; i <= 2; i++) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), mats.wood);
            p.position.set(sx, 0.52, i * (d * 0.22));
            group.add(p);
          }
        }
        return group;
      }
      case 'room_storage': {
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
        body.position.y = h * 0.5;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.18), mats.wood);
        door.position.set(0, 1.05, hd + 0.04);
        group.add(door);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.22, d + 0.2), mats.sandstone);
        trim.position.y = h - 0.05;
        group.add(trim);
        return group;
      }
      default:
        break;
    }
  }

  if (def.isTeleport) {
    // Glowing two-way teleportation dais with concentric marble rings and cyan runes
    const base = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.54, h * 0.6, 8), mats.marble);
    base.position.y = h * 0.3;
    base.receiveShadow = true;
    base.castShadow = true;
    group.add(base);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(w * 0.34, 0.08, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.8, roughness: 0.2 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = h * 0.62;
    ring.name = 'teleport_ring';
    group.add(ring);

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(w * 0.28, w * 0.28, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: 0x7be3ff, emissive: 0x2ea89c, emissiveIntensity: 1.1, transparent: true, opacity: 0.72 }),
    );
    core.position.y = h * 0.6;
    group.add(core);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const pyl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.35, 6), mats.gold);
      pyl.position.set(Math.cos(ang) * (w * 0.42), 0.67, Math.sin(ang) * (w * 0.42));
      pyl.castShadow = true;
      group.add(pyl);
    }
    return group;
  }

  if (def.isDoor) {
    // Frame pillars + swinging door leaf
    const frameThick = 0.22;
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(frameThick, h, d + 0.1), mats.sandstone);
    leftPost.position.set(-w * 0.5 + frameThick * 0.5, h * 0.5, 0);
    leftPost.castShadow = true;
    group.add(leftPost);

    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(frameThick, h, d + 0.1), mats.sandstone);
    rightPost.position.set(w * 0.5 - frameThick * 0.5, h * 0.5, 0);
    rightPost.castShadow = true;
    group.add(rightPost);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.28, d + 0.16), mats.reinforced);
    lintel.position.set(0, h + 0.1, 0);
    lintel.castShadow = true;
    group.add(lintel);

    const hinge = new THREE.Group();
    hinge.position.set(-w * 0.5 + frameThick, 0, 0);
    hinge.name = 'door_hinge';
    const leafW = Math.max(0.6, w - frameThick * 2);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, h - 0.08, Math.max(0.16, d * 0.55)), mainMat);
    leaf.position.set(leafW * 0.5, (h - 0.08) * 0.5, 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    hinge.add(leaf);

    // Metallic bracing / handle
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mats.gold);
    handle.position.set(leafW - 0.18, h * 0.48, d * 0.35);
    hinge.add(handle);

    if (def.id === 'dr_reinf' || def.id === 'dr_vault') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(leafW * 0.92, 0.18, d * 0.72), mats.metal);
      bar.position.set(leafW * 0.5, h * 0.65, 0);
      hinge.add(bar);
      const bar2 = bar.clone();
      bar2.position.y = h * 0.3;
      hinge.add(bar2);
    }

    hinge.rotation.y = b.isOpen ? Math.PI * 0.48 : 0;
    group.add(hinge);
    return group;
  }

  if (def.id === 'rf_dome') {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), mats.sandstone);
    rim.position.y = 0.18;
    rim.castShadow = true;
    group.add(rim);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.45, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mainMat);
    dome.position.y = 0.32;
    dome.castShadow = true;
    group.add(dome);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 8), mats.gold);
    spire.position.y = 0.32 + w * 0.45 + 0.4;
    group.add(spire);
    return group;
  }

  if (def.id.startsWith('tw_')) {
    // Watchtower / Bastion / Minaret spire
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.76, d * 0.72), mainMat);
    shaft.position.y = h * 0.38;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.45, d), mats.wood);
    deck.position.y = h * 0.78;
    deck.castShadow = true;
    group.add(deck);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.62, h * 0.24, 4), def.tier >= 4 ? mats.gold : mats.fabricSaffron);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = h * 0.96;
    roof.castShadow = true;
    group.add(roof);
    return group;
  }

  if (def.id === 'ut_windmill') {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.26, w * 0.42, h * 0.88, 8), mats.sandstone);
    tower.position.y = h * 0.44;
    tower.castShadow = true;
    group.add(tower);
    const hub = new THREE.Group();
    hub.position.set(0, h * 0.76, w * 0.3);
    hub.name = 'windmill_blades';
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.8, 0.08), mats.fabricSaffron);
      blade.position.y = 1.5;
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      arm.add(blade);
      hub.add(arm);
    }
    group.add(hub);
    return group;
  }

  if (def.isGreenhouse) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d), mats.sandstone);
    base.position.y = 0.275;
    group.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.15, h - 0.8, d - 0.15), mats.glass);
    body.position.y = 0.55 + (h - 0.8) * 0.5;
    group.add(body);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.22, d + 0.1), mats.metal);
    frameTop.position.y = h - 0.12;
    group.add(frameTop);
    return group;
  }

  if (def.category === 'room') {
    // Full composite house/villa/museum/workshop with walls, cornice, dome/roof, and entry arch
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.86, d), mainMat);
    body.position.y = h * 0.43;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.36, d + 0.3), def.tier >= 3 ? mats.gold : mats.wood);
    trim.position.y = h * 0.88;
    trim.castShadow = true;
    group.add(trim);

    const roof = new THREE.Mesh(
      def.tier >= 4
        ? new THREE.SphereGeometry(Math.min(w, d) * 0.34, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)
        : new THREE.BoxGeometry(w + 0.15, 0.26, d + 0.15),
      def.tier >= 4 ? mats.marble : mats.sandstone,
    );
    roof.position.y = h * 0.92;
    roof.castShadow = true;
    group.add(roof);

    const entry = new THREE.Mesh(new THREE.BoxGeometry(Math.min(1.6, w * 0.3), Math.min(2.3, h * 0.6), 0.3), mats.wood);
    entry.position.set(0, Math.min(1.15, h * 0.3), d * 0.5 + 0.04);
    group.add(entry);
    return group;
  }

  if (def.isStairs) {
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const sh = h / steps;
      const sd = d / steps;
      const st = new THREE.Mesh(new THREE.BoxGeometry(w, sh, sd), mainMat);
      st.position.set(0, sh * (i + 0.5), -d * 0.5 + sd * (i + 0.5));
      st.castShadow = true;
      st.receiveShadow = true;
      group.add(st);
    }
    return group;
  }

  // Standard foundation, wall, window, floor, roof, or utility block with trim detail
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  if (def.category === 'wall' || def.category === 'opening') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.16, d + 0.08), def.tier >= 3 ? mats.gold : mats.sandstone);
    cap.position.y = h - 0.06;
    group.add(cap);
    if (def.id.startsWith('wn_')) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, h * 0.42, d + 0.06), mats.glass);
      pane.position.y = h * 0.54;
      group.add(pane);
    }
  } else if (def.isFloor) {
    const border = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), def.tier >= 3 ? mats.gold : mats.sandstone);
    border.position.y = h - 0.02;
    group.add(border);
  }

  return group;
}

/** Build a composite multi-part 3D mesh for ANY of the 200 unique base props */
export function buildPropMesh(p: PlacedProp | { typeId: string; isOn?: boolean }, mats: PbrMaterialSet): THREE.Group {
  const def: PropTypeDef | undefined = PROP_MAP[p.typeId];
  const group = new THREE.Group();
  if (!def) return group;

  const primary = new THREE.MeshStandardMaterial({
    color: def.colorHex,
    roughness: def.category === 'workshop' || def.category === 'defence_utility' ? 0.42 : 0.72,
    metalness: def.category === 'lighting' || def.category === 'workshop' ? 0.55 : 0.12,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: def.accentHex,
    roughness: 0.35,
    metalness: def.interactive === 'light' || def.interactive === 'teleport' ? 0.4 : 0.25,
    emissive: def.interactive === 'light' && p.isOn !== false
      ? new THREE.Color(def.accentHex)
      : def.interactive === 'teleport'
        ? new THREE.Color('#38bdf8')
        : def.interactive === 'alarm'
          ? new THREE.Color('#d94a38')
          : new THREE.Color(0x000000),
    emissiveIntensity: def.interactive === 'light' && p.isOn !== false ? 1.4 : def.interactive === 'teleport' ? 1.1 : 0.4,
  });

  const { width: w, height: h, depth: d } = def;

  if (def.category === 'lighting') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, h * 0.82, 8), primary);
    pole.position.y = h * 0.41;
    pole.castShadow = true;
    group.add(pole);
    const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(Math.max(0.14, Math.min(0.32, w * 0.45)), 1), accent);
    bulb.position.y = h * 0.86;
    group.add(bulb);
  } else if (def.interactive === 'bed') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.55, d), mats.wood);
    frame.position.y = h * 0.275;
    frame.castShadow = true;
    group.add(frame);
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(w - 0.14, 0.22, d - 0.14), mats.fabricSaffron);
    mattress.position.y = h * 0.62;
    group.add(mattress);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.18, 0.45), mats.marble);
    pillow.position.set(0, h * 0.78, -d * 0.3);
    group.add(pillow);
  } else if (def.interactive === 'storage') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.88, d), primary);
    body.position.y = h * 0.44;
    body.castShadow = true;
    group.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.09, d + 0.04), accent);
    band.position.y = h * 0.62;
    group.add(band);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.08), mats.gold);
    latch.position.set(0, h * 0.6, d * 0.52);
    group.add(latch);
  } else if (def.interactive === 'water') {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.54, h * 0.7, 12), mats.sandstone);
    basin.position.y = h * 0.35;
    basin.castShadow = true;
    group.add(basin);
    const surf = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.42, 0.08, 12), mats.water);
    surf.position.y = h * 0.68;
    group.add(surf);
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.78, d), primary);
    base.position.y = h * 0.39;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, Math.max(0.08, h * 0.22), d * 0.82), accent);
    cap.position.y = h * 0.86;
    cap.castShadow = true;
    group.add(cap);
  }

  return group;
}

/** Build a genuine ultra-detailed PBR 3D artifact model reflecting category, condition wear, engravings, and rarity */
export function buildArtifactMesh(art: ArtifactItem, targetScale = 1, detail: ArtifactDetailTier = 'hero'): THREE.Group {
  return buildDetailedArtifactMesh(art, targetScale, detail);
}

/** Build detailed realistic PBR 3D first-person tool (supports live LCD detector, radar scanner, upgradeable spade & Storm Breaker) */
export function buildToolMesh(toolId: string, mats: PbrMaterialSet, opts?: { digLevel?: number }): THREE.Group {
  return buildDetailedToolMesh(toolId, mats, opts);
}

/** Build a composite desert palm tree */
export function buildPalmTree(mats: PbrMaterialSet, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const segs = 5;
  let y = 0;
  let xOff = 0;
  for (let i = 0; i < segs; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.2 - i * 0.02, 0.24 - i * 0.02, 1.4, 7), mats.palmBark);
    seg.position.set(xOff, y + 0.7, 0);
    seg.rotation.z = -0.06;
    seg.castShadow = true;
    g.add(seg);
    y += 1.3;
    xOff += 0.09;
  }
  const crown = new THREE.Group();
  crown.position.set(xOff, y + 0.1, 0);
  for (let f = 0; f < 8; f++) {
    const ang = (f / 8) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.9, 4), mats.palmLeaf);
    frond.scale.set(1, 1, 0.22);
    frond.rotation.z = -Math.PI * 0.36;
    frond.position.set(Math.cos(ang) * 1.15, -0.15, Math.sin(ang) * 1.15);
    frond.rotation.y = -ang;
    frond.castShadow = true;
    crown.add(frond);
  }
  // Golden ripening date clusters tucked beneath the palm crown
  const dateMat = new THREE.MeshStandardMaterial({ color: '#d48a28', roughness: 0.62, metalness: 0.05 });
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2 + 0.35;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.42, 4), mats.palmBark);
    stalk.position.set(Math.cos(a) * 0.32, -0.35, Math.sin(a) * 0.32);
    crown.add(stalk);
    const bunch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), dateMat);
    bunch.scale.set(0.85, 1.35, 0.85);
    bunch.position.set(Math.cos(a) * 0.36, -0.62, Math.sin(a) * 0.36);
    crown.add(bunch);
  }
  g.add(crown);
  g.scale.setScalar(scale);
  return g;
}

/** Build a crop plot visual across growth stages 0..4 */
export function buildFarmPlotMesh(plot: FarmPlot, mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 2.3), mats.wood);
  rim.position.y = 0.09;
  g.add(rim);
  const soilMat = plot.moisture > 45 ? mats.soilWet : mats.soil;
  const soil = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.2, 2.05), soilMat);
  soil.position.y = 0.12;
  soil.receiveShadow = true;
  g.add(soil);

  if (plot.cropId && plot.stage > 0) {
    const def = CROP_MAP[plot.cropId];
    if (def) {
      const hScale = 0.25 + (plot.stage / 4) * 1.1;
      const mat = new THREE.MeshStandardMaterial({ color: plot.stage >= 4 ? def.colorHex : '#578a3e', roughness: 0.72 });
      const spots = [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55], [0, 0]];
      for (const [sx, sz] of spots) {
        const plant = new THREE.Mesh(
          def.isTree
            ? new THREE.CylinderGeometry(0.12, 0.16, 1.4 * hScale, 6)
            : new THREE.ConeGeometry(0.24 * hScale, 0.72 * hScale, 6),
          mat,
        );
        plant.position.set(sx, 0.22 + (def.isTree ? 0.7 * hScale : 0.36 * hScale), sz);
        plant.castShadow = true;
        g.add(plant);
      }
      if (plot.stage >= 4) {
        const glow = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.03, 6, 20),
          new THREE.MeshBasicMaterial({ color: '#e6b44c', transparent: true, opacity: 0.7 }),
        );
        glow.rotation.x = Math.PI / 2;
        glow.position.y = 0.26;
        g.add(glow);
      }
    }
  }
  return g;
}

/** Build an ultra-detailed composite multi-part desert or domestic animal with PBR fur/scales/feathers and animated joints */
export function buildAnimalMesh(
  animal: OwnedAnimal | { speciesId: string },
  mats?: PbrMaterialSet,
): THREE.Group {
  const def = ANIMAL_MAP[animal.speciesId];
  const g = new THREE.Group();
  if (!def) return g;

  const sp = animal.speciesId;
  const sc = def.scale;
  const isReptile = sp === 'lizard' || sp === 'gecko' || sp === 'snake' || sp === 'tortoise';
  const isBird = sp === 'bird' || sp === 'eagle' || sp === 'vulture' || sp === 'owl' || sp === 'chicken' || sp === 'duck' || sp === 'turkey';
  const isArthropod = sp === 'scorpion' || sp === 'beetle';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: def.colorHex,
    bumpMap: isReptile ? mats?.scaleBump : isArthropod ? undefined : mats?.furBump,
    bumpScale: isReptile ? 0.045 : isBird ? 0.025 : 0.032,
    roughness: sp === 'beetle' ? 0.24 : isReptile ? 0.62 : 0.88,
    metalness: sp === 'beetle' ? 0.58 : 0.02,
  });
  const accMat = new THREE.MeshStandardMaterial({
    color: def.accentHex,
    bumpMap: isReptile ? mats?.scaleBump : mats?.furBump,
    bumpScale: 0.022,
    roughness: 0.78,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.12, metalness: 0.1 });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const hoofMat = new THREE.MeshStandardMaterial({ color: '#2b221a', roughness: 0.68 });
  const legs: THREE.Object3D[] = [];
  let leftWing: THREE.Object3D | null = null;
  let rightWing: THREE.Object3D | null = null;
  const headGroup = new THREE.Group();
  const tail = new THREE.Group();

  const addEyes = (parent: THREE.Object3D, ex: number, ey: number, ez: number, er: number) => {
    for (const side of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(er, 8, 6), eyeMat);
      e.position.set(side * ex, ey, ez);
      parent.add(e);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(er * 0.36, 4, 4), glintMat);
      gl.position.set(side * ex + er * 0.25, ey + er * 0.28, ez + er * 0.72);
      parent.add(gl);
    }
  };

  if (sp === 'snake') {
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const seg = new THREE.Mesh(new THREE.SphereGeometry((0.095 - t * 0.055) * sc, 8, 6), i % 2 === 0 ? bodyMat : accMat);
      seg.scale.set(1, 0.72, 1.85);
      seg.position.set(Math.sin(t * Math.PI * 2.1) * 0.22 * sc, 0.07 * sc, (0.55 - t * 1.45) * sc);
      seg.castShadow = true;
      g.add(seg);
    }
    headGroup.position.set(0, 0.14 * sc, 0.65 * sc);
    const hd = new THREE.Mesh(new THREE.ConeGeometry(0.12 * sc, 0.3 * sc, 6), bodyMat);
    hd.rotation.x = Math.PI / 2;
    headGroup.add(hd);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.018 * sc, 0.08 * sc, 4), accMat);
      horn.position.set(side * 0.055 * sc, 0.09 * sc, -0.02 * sc);
      headGroup.add(horn);
    }
    addEyes(headGroup, 0.06 * sc, 0.04 * sc, 0.03 * sc, 0.018 * sc);
    g.add(headGroup);
  } else if (sp === 'scorpion') {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16 * sc, 0.55 * sc, 4, 8), bodyMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.16 * sc;
    g.add(body);
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * sc, 0.014 * sc, 0.34 * sc, 4), accMat);
        leg.position.set(side * 0.24 * sc, 0.12 * sc, (0.2 - i * 0.14) * sc);
        leg.rotation.z = side * 1.1;
        g.add(leg);
        legs.push(leg);
      }
    }
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08 * sc, 0.06 * sc, 0.38 * sc), accMat);
      arm.position.set(side * 0.2 * sc, 0.19 * sc, 0.44 * sc);
      arm.rotation.y = side * -0.35;
      g.add(arm);
      const claw = new THREE.Mesh(new THREE.TorusGeometry(0.075 * sc, 0.024 * sc, 5, 8, Math.PI * 1.4), accMat);
      claw.position.set(side * 0.28 * sc, 0.19 * sc, 0.62 * sc);
      claw.rotation.x = Math.PI / 2;
      g.add(claw);
    }
    tail.position.set(0, 0.22 * sc, -0.35 * sc);
    for (let i = 0; i < 5; i++) {
      const a = i * 0.45;
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.068 * sc, 6, 6), i === 4 ? accMat : bodyMat);
      seg.position.set(0, Math.sin(a) * 0.36 * sc, -Math.cos(a) * 0.28 * sc);
      tail.add(seg);
    }
    g.add(tail);
  } else if (sp === 'tortoise') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.45 * sc, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), bodyMat);
    shell.scale.set(0.95, 0.72, 1.25);
    shell.position.y = 0.16 * sc;
    shell.castShadow = true;
    g.add(shell);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42 * sc, 0.045 * sc, 6, 16), accMat);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(0.95, 1.25, 1);
    rim.position.y = 0.18 * sc;
    g.add(rim);
    headGroup.position.set(0, 0.2 * sc, 0.58 * sc);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.14 * sc, 8, 8), accMat);
    headGroup.add(hd);
    addEyes(headGroup, 0.075 * sc, 0.04 * sc, 0.09 * sc, 0.02 * sc);
    g.add(headGroup);
    for (const [lx, lz] of [[-0.28, 0.28], [0.28, 0.28], [-0.28, -0.28], [0.28, -0.28]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * sc, 0.095 * sc, 0.24 * sc, 7), accMat);
      leg.position.set(lx * sc, 0.12 * sc, lz * sc);
      g.add(leg);
      legs.push(leg);
    }
  } else if (sp === 'beetle') {
    const carapace = new THREE.Mesh(new THREE.SphereGeometry(0.32 * sc, 12, 8), bodyMat);
    carapace.scale.set(0.85, 0.58, 1.3);
    carapace.position.y = 0.22 * sc;
    g.add(carapace);
    const pronotum = new THREE.Mesh(new THREE.SphereGeometry(0.2 * sc, 10, 8), accMat);
    pronotum.position.set(0, 0.2 * sc, 0.42 * sc);
    g.add(pronotum);
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * sc, 0.015 * sc, 0.28 * sc, 4), hoofMat);
        leg.position.set(side * 0.28 * sc, 0.12 * sc, (0.18 - i * 0.18) * sc);
        leg.rotation.z = side * 0.9;
        g.add(leg);
        legs.push(leg);
      }
    }
  } else if (isBird) {
    const flying = sp === 'bird' || sp === 'eagle' || sp === 'vulture' || sp === 'owl';
    const baseY = flying ? 2.8 : 0.45 * sc;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18 * sc, 0.36 * sc, 5, 10), bodyMat);
    torso.rotation.x = flying ? Math.PI * 0.48 : Math.PI * 0.36;
    torso.position.y = baseY;
    torso.castShadow = true;
    g.add(torso);
    headGroup.position.set(0, baseY + (flying ? 0.08 : 0.26 * sc), (flying ? 0.32 : 0.24) * sc);
    const hd = new THREE.Mesh(new THREE.SphereGeometry((sp === 'owl' ? 0.17 : 0.13) * sc, 10, 8), sp === 'vulture' ? accMat : bodyMat);
    headGroup.add(hd);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055 * sc, 0.16 * sc, 5), new THREE.MeshStandardMaterial({ color: sp === 'duck' ? '#e59a24' : '#3a2d20', roughness: 0.45 }));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.01 * sc, 0.16 * sc);
    headGroup.add(beak);
    addEyes(headGroup, 0.065 * sc, 0.03 * sc, 0.095 * sc, 0.024 * sc);
    if (sp === 'chicken' || sp === 'turkey') {
      const comb = new THREE.Mesh(new THREE.BoxGeometry(0.04 * sc, 0.1 * sc, 0.16 * sc), new THREE.MeshStandardMaterial({ color: '#c83428', roughness: 0.6 }));
      comb.position.set(0, 0.14 * sc, 0.04 * sc);
      headGroup.add(comb);
    }
    g.add(headGroup);

    const span = flying ? 1.05 * sc : 0.34 * sc;
    leftWing = new THREE.Group();
    leftWing.position.set(-0.15 * sc, baseY + 0.05 * sc, 0);
    const lwMesh = new THREE.Mesh(new THREE.BoxGeometry(span, 0.035 * sc, 0.34 * sc), accMat);
    lwMesh.position.x = -span * 0.5;
    leftWing.add(lwMesh);
    g.add(leftWing);

    rightWing = new THREE.Group();
    rightWing.position.set(0.15 * sc, baseY + 0.05 * sc, 0);
    const rwMesh = new THREE.Mesh(new THREE.BoxGeometry(span, 0.035 * sc, 0.34 * sc), accMat);
    rwMesh.position.x = span * 0.5;
    rightWing.add(rwMesh);
    g.add(rightWing);

    if (sp === 'turkey') {
      const fan = new THREE.Mesh(new THREE.CircleGeometry(0.45 * sc, 10, 0, Math.PI), accMat);
      fan.position.set(0, baseY + 0.25 * sc, -0.35 * sc);
      g.add(fan);
    }
    if (!flying) {
      for (const lx of [-0.1, 0.1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * sc, 0.022 * sc, 0.42 * sc, 5), new THREE.MeshStandardMaterial({ color: '#c98834', roughness: 0.7 }));
        leg.position.set(lx * sc, 0.21 * sc, 0);
        g.add(leg);
        legs.push(leg);
      }
    }
  } else {
    // Detailed Quadrupeds: Camel, Horse, Donkey, Cow, Goat, Sheep, Gazelle, Fennec Fox, Lizard, Gecko, Hare, Rodent
    const isLow = sp === 'lizard' || sp === 'gecko';
    const isLongNeck = sp === 'camel' || sp === 'horse' || sp === 'gazelle';
    const bodyH = isLow ? 0.22 * sc : 0.76 * sc;
    const bodyL = isLow ? 0.92 * sc : 1.05 * sc;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28 * sc, bodyL * 0.65, 6, 12), bodyMat);
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(sp === 'sheep' ? 1.2 : 0.96, 1, isLow ? 0.55 : 0.96);
    torso.position.y = bodyH;
    torso.castShadow = true;
    torso.receiveShadow = true;
    g.add(torso);

    if (sp === 'camel') {
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.32 * sc, 12, 10), accMat);
      hump.scale.set(0.88, 1.05, 1.12);
      hump.position.set(0, bodyH + 0.34 * sc, -0.02 * sc);
      hump.castShadow = true;
      g.add(hump);
      // Woven desert saddle blanket
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.62 * sc, 0.14 * sc, 0.78 * sc), mats?.fabricCrimson ?? accMat);
      blanket.position.set(0, bodyH + 0.22 * sc, -0.02 * sc);
      g.add(blanket);
    } else if (sp === 'gazelle') {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.56 * sc, 0.08 * sc, 0.78 * sc), accMat);
      stripe.position.set(0, bodyH - 0.08 * sc, 0);
      g.add(stripe);
    } else if (sp === 'sheep') {
      for (const ox of [-0.14, 0, 0.14]) {
        const fleece = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 * sc, 0), bodyMat);
        fleece.position.set(ox * sc, bodyH + 0.18 * sc, (ox === 0 ? 0.18 : -0.15) * sc);
        g.add(fleece);
      }
    }

    // Neck & expressive sculpted head group
    if (isLongNeck) {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * sc, 0.17 * sc, 0.62 * sc, 8), bodyMat);
      neck.position.set(0, bodyH + 0.36 * sc, 0.56 * sc);
      neck.rotation.x = sp === 'camel' ? 0.22 : 0.42;
      neck.castShadow = true;
      g.add(neck);
      headGroup.position.set(0, bodyH + 0.66 * sc, 0.76 * sc);
    } else {
      headGroup.position.set(0, bodyH + (isLow ? 0.05 : 0.18) * sc, (bodyL * 0.52) * sc);
    }

    const hd = new THREE.Mesh(new THREE.SphereGeometry((isLow ? 0.16 : 0.21) * sc, 10, 8), bodyMat);
    hd.scale.set(0.86, isLow ? 0.68 : 0.92, 1.18);
    hd.castShadow = true;
    headGroup.add(hd);

    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.068 * sc, 0.11 * sc, 0.28 * sc, 8), sp === 'horse' || sp === 'sheep' || sp === 'gazelle' ? accMat : bodyMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.02 * sc, 0.22 * sc);
    headGroup.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042 * sc, 6, 6), hoofMat);
    nose.position.set(0, 0.01 * sc, 0.35 * sc);
    headGroup.add(nose);

    addEyes(headGroup, 0.11 * sc, 0.065 * sc, 0.14 * sc, 0.028 * sc);

    // Species-specific ears & horns
    if (sp === 'fox' || sp === 'hare' || sp === 'rabbit' || sp === 'donkey' || sp === 'rodent') {
      const earH = sp === 'hare' || sp === 'rabbit' ? 0.42 : sp === 'fox' ? 0.34 : 0.26;
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075 * sc, earH * sc, 5), bodyMat);
        ear.position.set(side * 0.11 * sc, (0.18 + earH * 0.36) * sc, -0.04 * sc);
        ear.rotation.z = side * -0.24;
        headGroup.add(ear);
      }
    } else if (!isLow) {
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055 * sc, 0.18 * sc, 5), accMat);
        ear.position.set(side * 0.13 * sc, 0.16 * sc, -0.04 * sc);
        ear.rotation.z = side * -0.65;
        headGroup.add(ear);
      }
    }
    if (sp === 'gazelle' || sp === 'goat' || sp === 'cow') {
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.032 * sc, (sp === 'gazelle' ? 0.36 : 0.22) * sc, 6), hoofMat);
        horn.position.set(side * 0.08 * sc, 0.28 * sc, -0.06 * sc);
        horn.rotation.x = -0.35;
        horn.rotation.z = side * -0.18;
        headGroup.add(horn);
      }
    }
    g.add(headGroup);

    // Articulated tail
    tail.position.set(0, bodyH + (isLow ? -0.02 : 0.04) * sc, -bodyL * 0.48 * sc);
    const tailLen = sp === 'lizard' || sp === 'gecko' ? 0.85 : sp === 'fox' || sp === 'rodent' ? 0.62 : 0.42;
    const tMesh = new THREE.Mesh(new THREE.ConeGeometry((sp === 'fox' ? 0.12 : 0.055) * sc, tailLen * sc, 7), sp === 'fox' ? accMat : bodyMat);
    tMesh.rotation.x = -Math.PI * (isLow ? 0.48 : 0.68);
    tMesh.position.set(0, (isLow ? -0.02 : -0.1) * sc, -tailLen * 0.38 * sc);
    tail.add(tMesh);
    g.add(tail);

    // Legs with knee caps & hooves/paws
    const legH = isLow ? 0.2 * sc : 0.66 * sc;
    const legOffsets = isLow
      ? [[-0.22, 0.26], [0.22, 0.26], [-0.22, -0.26], [0.22, -0.26]]
      : [[-0.19, 0.36], [0.19, 0.36], [-0.19, -0.36], [0.19, -0.36]];
    for (const [lx, lz] of legOffsets) {
      const legGrp = new THREE.Group();
      legGrp.position.set(lx * sc, legH, lz * sc);
      const lMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * sc, 0.042 * sc, legH, 6), accMat);
      lMesh.position.y = -legH * 0.5;
      lMesh.castShadow = true;
      legGrp.add(lMesh);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * sc, 0.062 * sc, 0.08 * sc, 6), hoofMat);
      foot.position.y = -legH + 0.04 * sc;
      legGrp.add(foot);
      g.add(legGrp);
      legs.push(legGrp);
    }
  }

  g.userData = { headGroup, tail, leftWing, rightWing, legs, isFlying: sp === 'bird' || sp === 'eagle' || sp === 'vulture' || sp === 'owl' };
  return g;
}

/** Build a composite pirate enemy or remote explorer */
export function buildCharacterMesh(colorHex: string, isPirate = false, hasStormBreaker = false): THREE.Group {
  const g = new THREE.Group();
  const cloakMat = new THREE.MeshStandardMaterial({ color: isPirate ? '#5c1f1c' : colorHex, roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#c4926a', roughness: 0.75 });
  const accMat = new THREE.MeshStandardMaterial({ color: isPirate ? '#1a1614' : '#e6d3ad', roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.05, 8), cloakMat);
  body.position.y = 0.82;
  body.castShadow = true;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinMat);
  head.position.y = 1.54;
  head.castShadow = true;
  g.add(head);

  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.16, 10), accMat);
  hat.position.y = 1.72;
  g.add(hat);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.22), new THREE.MeshStandardMaterial({ color: '#6b4e2f', roughness: 0.85 }));
  pack.position.set(0, 1.02, -0.3);
  g.add(pack);

  if (isPirate) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.08), new THREE.MeshStandardMaterial({ color: '#d4dce6', metalness: 0.85, roughness: 0.2 }));
    blade.position.set(0.4, 1.05, 0.25);
    blade.rotation.x = 0.6;
    g.add(blade);
    const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff4d4d' }));
    eyeGlow.position.set(0, 1.88, 0);
    g.add(eyeGlow);
  } else if (hasStormBreaker) {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    orb.position.set(0.42, 1.25, 0.24);
    g.add(orb);
  }
  return g;
}

/** Build the Travelling Epic Storm Breaker Merchant tent + floating Storm Breaker relic */
export function buildStormMerchantMesh(mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.3, 8), mats.reinforced);
  base.position.y = 0.15;
  g.add(base);

  const tent = new THREE.Mesh(new THREE.ConeGeometry(3.0, 2.8, 6), mats.fabricTeal);
  tent.position.y = 3.1;
  tent.castShadow = true;
  g.add(tent);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 6), mats.gold);
    post.position.set(Math.cos(a) * 2.5, 1.35, Math.sin(a) * 2.5);
    g.add(post);
  }

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.48, 36, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
  );
  beacon.position.y = 19;
  g.add(beacon);

  const sb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), mats.forgedStorm);
  sb.position.y = 1.6;
  sb.name = 'floating_storm_breaker';
  g.add(sb);

  return g;
}

export interface DetailedCharacterOpts {
  skinHex: string;
  robeHex: string;
  accentHex: string;
  hairHex: string;
  eyeHex?: string;
  headwear?: 'turban' | 'brim' | 'hood' | 'crown' | 'circlet' | 'none';
  beardStyle?: 'none' | 'stubble' | 'full' | 'royal';
  ageGroup?: 'young' | 'adult' | 'elder';
  jewellery?: boolean;
  rare?: boolean;
  hasStormBreaker?: boolean;
  detailLevel?: 'high' | 'low';
  mats?: PbrMaterialSet;
}

/**
 * Ultra-detailed procedural character generator supporting natural facial structure,
 * eyes with iris/pupil/highlight, eyelids for blinking, eyebrows, eyelashes, facial hair,
 * hair strands, age wrinkles, stitched cloth weave, leather belts/pouches, jewellery,
 * and dust weathering — plus a low-detail LOD variant for distant crowd performance.
 */
let sharedNpcShadowGeo: THREE.PlaneGeometry | null = null;
let sharedNpcShadowMat: THREE.MeshBasicMaterial | null = null;

function getSharedNpcShadow(): { geo: THREE.PlaneGeometry; mat: THREE.MeshBasicMaterial } {
  if (!sharedNpcShadowGeo || !sharedNpcShadowMat) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
    grad.addColorStop(0, 'rgba(18, 12, 6, 0.46)');
    grad.addColorStop(0.55, 'rgba(18, 12, 6, 0.22)');
    grad.addColorStop(1, 'rgba(18, 12, 6, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    sharedNpcShadowGeo = new THREE.PlaneGeometry(1.05, 1.05);
    sharedNpcShadowGeo.rotateX(-Math.PI / 2);
    sharedNpcShadowMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }
  return { geo: sharedNpcShadowGeo, mat: sharedNpcShadowMat };
}

export function buildDetailedCharacterMesh(opts: DetailedCharacterOpts): THREE.Group {
  const g = new THREE.Group();
  const isHigh = opts.detailLevel !== 'low';

  // Grounded soft contact shadow directly beneath every character (reduces floating feel)
  const sh = getSharedNpcShadow();
  const contactShadow = new THREE.Mesh(sh.geo, sh.mat);
  contactShadow.position.y = 0.028;
  contactShadow.name = 'npc_contact_shadow';
  g.add(contactShadow);

  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinHex,
    bumpMap: opts.mats?.skinBump,
    bumpScale: isHigh ? 0.018 : 0.008,
    roughness: 0.72,
    metalness: 0.02,
  });
  const robeMat = new THREE.MeshStandardMaterial({
    color: opts.robeHex,
    bumpMap: opts.mats?.fabricBump,
    bumpScale: isHigh ? 0.048 : 0.022,
    roughness: 0.84,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accentHex,
    bumpMap: opts.mats?.fabricBump,
    bumpScale: isHigh ? 0.028 : 0.014,
    roughness: opts.rare ? 0.34 : 0.62,
    metalness: opts.rare ? 0.52 : 0.18,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairHex, roughness: 0.88 });
  const leatherMat = opts.mats?.leather ?? new THREE.MeshStandardMaterial({ color: '#5b3922', roughness: 0.62 });
  const goldMat = opts.mats?.gold ?? new THREE.MeshStandardMaterial({ color: '#e6b44c', metalness: 0.9, roughness: 0.22 });

  // Torso & layered desert robe
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.88;
  const lowerRobe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.82, isHigh ? 14 : 8), robeMat);
  lowerRobe.position.y = -0.34;
  lowerRobe.castShadow = isHigh;
  lowerRobe.receiveShadow = true;
  torsoGroup.add(lowerRobe);

  // Woven embroidered bottom hem trim on all characters
  const hemTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.352, 0.362, 0.055, isHigh ? 14 : 8), accentMat);
  hemTrim.position.y = -0.71;
  torsoGroup.add(hemTrim);

  const upperTunic = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.23, 0.56, isHigh ? 14 : 8), robeMat);
  upperTunic.position.y = 0.24;
  upperTunic.castShadow = isHigh;
  torsoGroup.add(upperTunic);

  // Diagonal embroidered sash & stitched leather utility belt
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.036, 6, isHigh ? 18 : 10), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.02;
  torsoGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.05), goldMat);
  buckle.position.set(0, 0.02, 0.255);
  torsoGroup.add(buckle);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.045), accentMat);
  sash.position.set(0, 0.26, 0.22);
  sash.rotation.z = 0.42;
  torsoGroup.add(sash);

  // Subtle folded neck collar for all NPCs
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.024, 6, isHigh ? 14 : 8), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.52;
  torsoGroup.add(collar);

  if (isHigh) {
    // Leather satchel pouch hanging off hip
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.17, 0.1), leatherMat);
    pouch.position.set(0.27, -0.04, 0.08);
    torsoGroup.add(pouch);

    // Shoulder mantle / draped cloak collar with dust hem trim
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.18, 12), accentMat);
    mantle.position.y = 0.48;
    torsoGroup.add(mantle);

    // Subtle hem dust band near ankles
    const dustTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.355, 0.365, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#c8a675', roughness: 0.96, transparent: true, opacity: 0.45 }),
    );
    dustTrim.position.y = -0.69;
    torsoGroup.add(dustTrim);

    // Detailed adventurer leather backpack with brass buckles & rolled blanket
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.2), leatherMat);
    pack.position.set(0, 0.22, -0.27);
    pack.castShadow = true;
    torsoGroup.add(pack);
    const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.36, 8), accentMat);
    bedroll.rotation.z = Math.PI / 2;
    bedroll.position.set(0, 0.48, -0.27);
    torsoGroup.add(bedroll);

    // Subtle wind-reactive draped cloak hem
    const cloakTail = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.62, 0.04),
      robeMat,
    );
    cloakTail.position.set(0, 0.05, -0.21);
    cloakTail.name = 'cloak_tail';
    torsoGroup.add(cloakTail);

    // Jewellery (necklace & pendant)
    if (opts.jewellery || opts.rare) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 6, 16), goldMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.54;
      torsoGroup.add(collar);
      const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), opts.rare ? new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.4 }) : goldMat);
      pendant.position.set(0, 0.46, 0.23);
      torsoGroup.add(pendant);
    }
  }

  g.add(torsoGroup);

  // Arms & hands (with sculpted palm + thumb/fingers & leather cuffs)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 1.34, 0);
  const laMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.5, isHigh ? 10 : 6), robeMat);
  laMesh.position.y = -0.22;
  laMesh.castShadow = isHigh;
  leftArm.add(laMesh);
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.085, 0.055), skinMat);
  lHand.position.y = -0.49;
  leftArm.add(lHand);
  if (isHigh) {
    const lThumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.042, 0.022), skinMat);
    lThumb.position.set(0.036, -0.495, 0.02);
    leftArm.add(lThumb);
  }
  if (isHigh && (opts.jewellery || opts.rare)) {
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 8), goldMat);
    bracer.position.y = -0.4;
    leftArm.add(bracer);
  }
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 1.34, 0);
  const raMesh = laMesh.clone();
  rightArm.add(raMesh);
  const rHand = lHand.clone();
  rightArm.add(rHand);
  if (isHigh && (opts.jewellery || opts.rare)) {
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 8), goldMat);
    bracer.position.y = -0.4;
    rightArm.add(bracer);
  }
  g.add(rightArm);

  // Legs & leather sandals
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.12, 0.52, 0);
  const llMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.48, 8), leatherMat);
  llMesh.position.y = -0.24;
  leftLeg.add(llMesh);
  const lFoot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.2), leatherMat);
  lFoot.position.set(0, -0.49, 0.05);
  leftLeg.add(lFoot);
  g.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.12, 0.52, 0);
  rightLeg.add(llMesh.clone());
  rightLeg.add(lFoot.clone());
  g.add(rightLeg);

  // Detailed Sculpted Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.62, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.14, 10), skinMat);
  neck.position.y = -0.18;
  headGroup.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.195, isHigh ? 18 : 10, isHigh ? 14 : 8), skinMat);
  cranium.scale.set(0.92, 1.06, 0.98);
  cranium.castShadow = isHigh;
  headGroup.add(cranium);

  const blinkMeshes: THREE.Object3D[] = [];
  let mouthMesh: THREE.Object3D | null = null;

  if (isHigh) {
    // Nose bridge & cheekbones & ears
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.085, 5), skinMat);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, 0.005, 0.195);
    headGroup.add(nose);

    const earGeo = new THREE.SphereGeometry(0.032, 6, 6);
    const lEar = new THREE.Mesh(earGeo, skinMat);
    lEar.scale.set(0.55, 1, 0.75);
    lEar.position.set(-0.18, 0.01, 0.01);
    headGroup.add(lEar);
    const rEar = lEar.clone();
    rEar.position.x = 0.18;
    headGroup.add(rEar);

    if (opts.jewellery) {
      const earringGeo = new THREE.TorusGeometry(0.018, 0.005, 4, 8);
      const eL = new THREE.Mesh(earringGeo, goldMat);
      eL.position.set(-0.19, -0.02, 0.01);
      headGroup.add(eL);
      const eR = eL.clone();
      eR.position.x = 0.19;
      headGroup.add(eR);
    }

    // Natural Eyes: sclera, colored iris, pupil, specular glint, eyelashes, eyelids
    const scleraMat = new THREE.MeshStandardMaterial({ color: '#f5f2eb', roughness: 0.25 });
    const irisMat = new THREE.MeshStandardMaterial({
      color: opts.eyeHex || '#3a2b20',
      roughness: 0.18,
      emissive: opts.rare ? new THREE.Color(opts.accentHex) : new THREE.Color(0x000000),
      emissiveIntensity: opts.rare ? 0.45 : 0,
    });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#0d0c0a' });
    const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.068, 0.036, 0.165);
      const scl = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), scleraMat);
      scl.scale.set(1.15, 0.85, 0.55);
      eye.add(scl);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), irisMat);
      iris.position.z = 0.011;
      eye.add(iris);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), pupilMat);
      pupil.position.z = 0.02;
      eye.add(pupil);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.004, 4, 4), glintMat);
      glint.position.set(0.005, 0.005, 0.026);
      eye.add(glint);

      // Eyelashes + eyebrow
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.014), hairMat);
      lash.position.set(0, 0.022, 0.014);
      eye.add(lash);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.034, 0.022), skinMat);
      lid.position.set(0, 0.012, 0.016);
      lid.scale.y = 0.1;
      eye.add(lid);
      blinkMeshes.push(lid);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.02), hairMat);
      brow.position.set(side * 0.068, 0.078, 0.172);
      brow.rotation.z = side * -0.08;
      headGroup.add(brow);
      headGroup.add(eye);
    }

    // Lips / expressive animated mouth for talking lip-sync
    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.018, 0.02),
      new THREE.MeshStandardMaterial({ color: '#7d4b3b', roughness: 0.65 }),
    );
    mouth.position.set(0, -0.068, 0.174);
    headGroup.add(mouth);
    mouthMesh = mouth;

    // Subtle age wrinkle lines on forehead for elder characters
    if (opts.ageGroup === 'elder') {
      const wrMat = new THREE.MeshBasicMaterial({ color: '#6b4730', transparent: true, opacity: 0.42 });
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.005, 0.01), wrMat);
      w1.position.set(0, 0.105, 0.165);
      headGroup.add(w1);
      const w2 = w1.clone();
      w2.position.y = 0.122;
      w2.scale.x = 0.85;
      headGroup.add(w2);
    }

    // Facial hair variations
    if (opts.beardStyle === 'stubble') {
      const stb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.45), new THREE.MeshStandardMaterial({ color: opts.hairHex, transparent: true, opacity: 0.42, roughness: 1 }));
      stb.position.set(0, -0.04, 0.04);
      headGroup.add(stb);
    } else if (opts.beardStyle === 'full' || opts.beardStyle === 'royal') {
      const beard = new THREE.Mesh(
        new THREE.ConeGeometry(0.135, opts.beardStyle === 'royal' ? 0.28 : 0.2, 8),
        hairMat,
      );
      beard.rotation.x = Math.PI;
      beard.position.set(0, opts.beardStyle === 'royal' ? -0.17 : -0.13, 0.08);
      headGroup.add(beard);
      const stache = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.03), hairMat);
      stache.position.set(0, -0.045, 0.18);
      headGroup.add(stache);
      if (opts.beardStyle === 'royal') {
        const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 8), goldMat);
        clasp.position.set(0, -0.22, 0.08);
        headGroup.add(clasp);
      }
    }

    // Hair strands flowing slightly past ears
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.018, 0.22, 6), hairMat);
      lock.position.set(side * 0.165, -0.02, -0.04);
      lock.rotation.z = side * 0.15;
      headGroup.add(lock);
    }
  }

  // Headwear variations
  const hw = opts.headwear || 'turban';
  if (hw === 'turban') {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.068, 8, 16), accentMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.y = 0.13;
    headGroup.add(wrap);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), robeMat);
    dome.position.y = 0.12;
    headGroup.add(dome);
  } else if (hw === 'brim') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.025, 14), leatherMat);
    brim.position.y = 0.145;
    headGroup.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.16, 12), leatherMat);
    crown.position.y = 0.22;
    headGroup.add(crown);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.014, 6, 14), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.165;
    headGroup.add(band);
  } else if (hw === 'hood') {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), robeMat);
    hood.position.set(0, 0.04, -0.04);
    headGroup.add(hood);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.02, 6, 16), accentMat);
    trim.position.set(0, 0.06, 0.08);
    headGroup.add(trim);
  } else if (hw === 'crown') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.08, 12), goldMat);
    band.position.y = 0.18;
    headGroup.add(band);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 4), goldMat);
      spike.position.set(Math.cos(a) * 0.17, 0.25, Math.sin(a) * 0.17);
      headGroup.add(spike);
    }
  } else if (hw === 'circlet') {
    const circ = new THREE.Mesh(new THREE.TorusGeometry(0.188, 0.015, 6, 18), goldMat);
    circ.rotation.x = Math.PI / 2;
    circ.position.y = 0.13;
    headGroup.add(circ);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), new THREE.MeshStandardMaterial({ color: opts.accentHex, emissive: opts.accentHex, emissiveIntensity: 0.9 }));
    gem.position.set(0, 0.14, 0.195);
    headGroup.add(gem);
  } else {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    cap.position.y = 0.04;
    headGroup.add(cap);
  }

  g.add(headGroup);

  // Subtle vertical aura pillar for Rare Legendary NPCs so explorers can spot legends across the dunes
  if (opts.rare) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.03, 6, 24),
      new THREE.MeshBasicMaterial({ color: opts.accentHex, transparent: true, opacity: 0.72 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.42, 18, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: opts.accentHex, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
    );
    beam.position.y = 9.2;
    g.add(beam);
  }

  if (opts.hasStormBreaker) {
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    orb.position.set(0.46, 1.25, 0.24);
    g.add(orb);
  }

  g.userData = {
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    blinkMeshes,
    mouthMesh,
  };
  return g;
}

/**
 * High-contrast archaeological excavation pit with 4-corner timber frame, guide ropes,
 * excavated dark soil, exposed terracotta amphora, glinting gold relic, tall crimson pennant,
 * and translucent amber vertical locator beam visible right from Great Oasis spawn!
 */
export function buildExcavationSiteMesh(mats: PbrMaterialSet): THREE.Group {
  const mg = new THREE.Group();

  // Outer golden ground locator ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.065, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#f5be4f', transparent: true, opacity: 0.85 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.09;
  mg.add(ring);

  // Dark excavated earth mound & rim
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.15, 0.28, 12), mats.sandstone);
  rim.position.y = 0.14;
  rim.receiveShadow = true;
  mg.add(rim);

  const pitSoil = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.55, 0.34, 10), mats.soilWet);
  pitSoil.position.y = 0.17;
  pitSoil.receiveShadow = true;
  mg.add(pitSoil);

  // Exposed ancient terracotta amphora & gleaming golden relic shard
  const amphora = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.65, 10), mats.terracotta);
  amphora.position.set(0.32, 0.42, -0.18);
  amphora.rotation.set(0.25, 0.3, -0.52);
  amphora.castShadow = true;
  mg.add(amphora);

  const relic = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({ color: '#f7c852', emissive: '#d8a64f', emissiveIntensity: 0.85, metalness: 0.92, roughness: 0.18 }),
  );
  relic.position.set(-0.32, 0.44, 0.22);
  relic.name = 'dig_relic_glint';
  mg.add(relic);

  // 4-corner archaeology timber frame & guide ropes
  const corners: Array<[number, number]> = [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]];
  for (const [cx, cz] of corners) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 1.05, 6), mats.wood);
    post.position.set(cx, 0.52, cz);
    post.castShadow = true;
    mg.add(post);
  }
  const barGeo = new THREE.BoxGeometry(3.05, 0.045, 0.045);
  for (const side of [-1.5, 1.5]) {
    const ropeX = new THREE.Mesh(barGeo, mats.fabricSaffron);
    ropeX.position.set(0, 0.86, side);
    mg.add(ropeX);
    const ropeZ = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 3.05), mats.fabricSaffron);
    ropeZ.position.set(side, 0.86, 0);
    mg.add(ropeZ);
  }

  // Tall 2.9m crimson excavation pennant banner
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.95, 6), mats.wood);
  pole.position.set(-1.5, 1.48, -1.5);
  pole.castShadow = true;
  mg.add(pole);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.05), mats.fabricCrimson);
  flag.position.set(-1.02, 2.55, -1.5);
  mg.add(flag);

  // Translucent amber vertical locator beam visible across dunes & from spawn
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.55, 10.5, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: '#f5be4f', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = 5.3;
  beam.name = 'dig_beam';
  mg.add(beam);

  return mg;
}

/** Build a glowing carved stone entrance portal for the 4 secret underground civilizations (with cascading waterfall mist!) */
export function buildUndergroundPortalMesh(mats: PbrMaterialSet, accentHex = '#38bdf8'): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.55, 3.6), mats.reinforced);
  base.position.y = 0.27;
  g.add(base);

  const lPillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.4, 1.5), mats.sandstone);
  lPillar.position.set(-2.0, 2.2, 0);
  lPillar.castShadow = true;
  g.add(lPillar);

  const rPillar = lPillar.clone();
  rPillar.position.x = 2.0;
  g.add(rPillar);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.0, 1.9), mats.marble);
  lintel.position.set(0, 4.65, 0);
  lintel.castShadow = true;
  g.add(lintel);

  // Shimmering subterranean waterfall/mist veil
  const portal = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 3.8),
    new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.52, side: THREE.DoubleSide }),
  );
  portal.position.set(0, 2.25, 0);
  portal.name = 'ug_portal_veil';
  g.add(portal);

  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.4, 20), mats.water);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.08, 1.9);
  g.add(pool);

  return g;
}

/** Build a towering, articulated armored Ancient Guardian Colossus with carved bronze plates, crested helm & gripped ceremonial halberd-staff */
export function buildGuardianBossMesh(colorHex: string, accentHex: string, mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    map: mats.sandstone.map,
    bumpMap: mats.sandstone.bumpMap,
    bumpScale: 0.16,
    roughness: 0.52,
    metalness: 0.48,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: '#a37c40',
    bumpMap: mats.reinforced.bumpMap,
    bumpScale: 0.08,
    roughness: 0.34,
    metalness: 0.76,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: '#6e221d',
    bumpMap: mats.fabricBump,
    bumpScale: 0.05,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.5,
    roughness: 0.18,
    metalness: 0.65,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#4e331f',
    map: mats.wood.map,
    bumpMap: mats.wood.bumpMap,
    bumpScale: 0.08,
    roughness: 0.82,
  });

  // Grounded carved octagonal base ring
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.55, 0.32, 8), mats.reinforced);
  ped.position.y = 0.16;
  ped.receiveShadow = true;
  g.add(ped);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.075, 8, 28), glowMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.36;
  halo.name = 'boss_halo';
  g.add(halo);

  // Sculpted armored legs, boots, knee guards & shin greaves
  for (const side of [-1, 1]) {
    const legGrp = new THREE.Group();
    legGrp.position.set(side * 0.72, 0.32, 0);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 1.15), bronzeMat);
    boot.position.set(0, 0.22, 0.18);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 1.15, 8), armorMat);
    shin.position.set(0, 0.95, 0);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), bronzeMat);
    knee.position.set(0, 1.55, 0.16);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 1.0, 8), armorMat);
    thigh.position.set(0, 2.02, 0);
    [boot, shin, knee, thigh].forEach((m) => { m.castShadow = true; m.receiveShadow = true; legGrp.add(m); });
    g.add(legGrp);
  }

  // Armored hip belt, buckle & draped warrior sash
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.98, 0.65, 8), bronzeMat);
  pelvis.position.y = 2.75;
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.12), clothMat);
  sash.position.set(0, 2.05, 0.92);
  sash.rotation.x = -0.06;
  g.add(pelvis, sash);

  // Tapered muscular armored chest cuirass & glowing heart core socket
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.05, 1.95, 8), armorMat);
  torso.scale.set(1.08, 1.0, 0.72);
  torso.position.y = 3.92;
  torso.castShadow = true;
  g.add(torso);
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.15, 0.34), bronzeMat);
  chestPlate.position.set(0, 4.18, 0.8);
  g.add(chestPlate);
  const coreFrame = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.09, 8, 16), bronzeMat);
  coreFrame.position.set(0, 4.15, 1.0);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 1), glowMat);
  core.position.set(0, 4.15, 1.0);
  core.name = 'boss_core';
  g.add(coreFrame, core);

  // Draped sweeping desert sentinel cape behind shoulders
  const cape = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 0.1), clothMat);
  cape.position.set(0, 3.15, -0.95);
  cape.rotation.x = 0.14;
  cape.castShadow = true;
  g.add(cape);

  // Sculpted shoulder pauldrons & articulated arms (upper, elbow, bracer, gripping hand)
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), bronzeMat);
    pauldron.position.set(side * 1.56, 4.65, 0);
    pauldron.rotation.z = side * -0.35;
    pauldron.castShadow = true;
    g.add(pauldron);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.65, 5), bronzeMat);
    crest.position.set(side * 1.82, 5.15, 0);
    crest.rotation.z = side * -0.4;
    g.add(crest);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.15, 8), armorMat);
    upperArm.position.set(side * 1.68, 3.92, 0.05);
    upperArm.rotation.z = side * 0.14;
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), bronzeMat);
    elbow.position.set(side * 1.78, 3.28, 0.15);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 1.05, 8), bronzeMat);
    forearm.position.set(side * 1.72, 2.88, side > 0 ? 0.56 : 0.35);
    forearm.rotation.x = side > 0 ? -0.92 : -0.48;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), armorMat);
    hand.position.set(side * 1.66, 2.55, side > 0 ? 0.96 : 0.62);
    [upperArm, elbow, forearm, hand].forEach((m) => { m.castShadow = true; g.add(m); });

    // Forged Ceremonial Guardian Halberd-Staff held squarely INSIDE the right hand!
    if (side === 1) {
      const staffGrp = new THREE.Group();
      staffGrp.position.copy(hand.position);
      staffGrp.rotation.x = 0.22;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 5.8, 10), woodMat);
      shaft.position.y = 0.65;
      shaft.castShadow = true;
      const collarTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.42, 8), bronzeMat);
      collarTop.position.y = 3.25;
      const bladeMain = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.55, 4), bronzeMat);
      bladeMain.scale.set(0.32, 1.0, 1.0);
      bladeMain.position.y = 4.1;
      const axeWing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.95), glowMat);
      axeWing.position.set(0, 3.45, 0.42);
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), bronzeMat);
      pommel.position.y = -2.25;
      staffGrp.add(shaft, collarTop, bladeMain, axeWing, pommel);
      g.add(staffGrp);
    }
  }

  // Crested Pharaoh Sentinel Helm, cheek guards, glowing visor eyes & neck collar
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.48, 8), armorMat);
  neck.position.y = 5.05;
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 1.05, 8), armorMat);
  helm.position.y = 5.65;
  helm.castShadow = true;
  const nemes = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.25, 0.72), bronzeMat);
  nemes.position.set(0, 5.55, -0.2);
  const eyeBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.15, 0.18), glowMat);
  eyeBar.position.set(0, 5.7, 0.54);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.05, 6), glowMat);
  crown.position.set(0, 6.62, 0.08);
  g.add(neck, helm, nemes, eyeBar, crown);

  return g;
}

/** Generate a weathered painted wood signboard texture with crisp desert shop typography */
function createShopSignTexture(title: string, subtitle: string, bgHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Subtle wood-grain horizontal strokes
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 3;
    for (let y = 12; y < canvas.height; y += 18) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y + (y % 36 === 0 ? 3 : -2));
      ctx.stroke();
    }
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.fillStyle = '#fbf3e2';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.toUpperCase(), canvas.width / 2, 56);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(subtitle, canvas.width / 2, 102);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Add realistic palm-wood roof beams sticking through adobe mud-brick eaves */
function addAdobeRoofBeams(g: THREE.Group, width: number, depth: number, height: number, woodMat: THREE.Material): void {
  const count = Math.max(4, Math.floor(width / 1.15));
  const beamGeo = new THREE.CylinderGeometry(0.065, 0.075, depth + 0.72, 6);
  beamGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const bx = -width * 0.42 + t * width * 0.84;
    const beam = new THREE.Mesh(beamGeo, woodMat);
    beam.position.set(bx, height - 0.14, 0);
    beam.castShadow = true;
    g.add(beam);
  }
}

/** Add a wooden climbing ladder leaning organically against a mud-brick outer wall */
function addRoofLadder(g: THREE.Group, x: number, z: number, height: number, rotY: number, woodMat: THREE.Material): void {
  const lad = new THREE.Group();
  lad.position.set(x, 0, z);
  lad.rotation.y = rotY;
  lad.rotation.x = -0.18;
  const railGeo = new THREE.CylinderGeometry(0.045, 0.05, height + 0.85, 6);
  for (const rx of [-0.26, 0.26]) {
    const r = new THREE.Mesh(railGeo, woodMat);
    r.position.set(rx, (height + 0.85) * 0.5, 0);
    r.castShadow = true;
    lad.add(r);
  }
  const rungCount = Math.floor(height / 0.42);
  const rungGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.52, 5);
  rungGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < rungCount; i++) {
    const rung = new THREE.Mesh(rungGeo, woodMat);
    rung.position.set(0, 0.42 + i * 0.42, 0);
    lad.add(rung);
  }
  g.add(lad);
}

/**
 * Build a traditional, enterable sun-dried mud-brick desert shop with:
 * - weathered clay plaster & sandstone base foundation
 * - open walkable doorway (matching collision.ts exactly!)
 * - timber lintels, protruding palm-wood roof beams, reed awning & parapet
 * - hanging painted sign board
 * - accessible furnished interior (counter, rugs, shelves, pots, crates, lamps, displayed treasures)
 */
export function buildMudBrickShopMesh(shop: ShopBuildingDef, mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const { width: w, depth: d, height: h, doorWidth: dw } = shop;
  const wallT = 0.36;

  // Custom weathered mud-brick plaster material with real PBR brick/mortar relief
  const plasterMat = new THREE.MeshStandardMaterial({
    color: shop.plasterHex,
    map: mats.mudbrick.map,
    bumpMap: mats.mudbrick.bumpMap,
    bumpScale: 0.18,
    roughness: 0.94,
    metalness: 0.02,
  });
  const patchMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(shop.plasterHex).offsetHSL(0.01, -0.04, -0.08),
    bumpMap: mats.mudbrick.bumpMap,
    bumpScale: 0.12,
    roughness: 0.97,
    metalness: 0.0,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    color: shop.awningHex,
    bumpMap: mats.fabricBump,
    bumpScale: 0.04,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: shop.trimHex,
    map: mats.wood.map,
    bumpMap: mats.wood.bumpMap,
    bumpScale: 0.08,
    roughness: 0.84,
    metalness: 0.05,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#3b322b', roughness: 0.62, metalness: 0.72 });
  const sandDriftMat = new THREE.MeshStandardMaterial({ color: '#d2b27c', roughness: 0.97 });
  const foundMat = mats.sandstone;

  // Compact raised dressed sandstone foundation plinth
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 0.24, d + 0.42), foundMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  g.add(floor);
  const baseCourse = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.52, d + 0.18), foundMat);
  baseCourse.position.y = 0.28;
  baseCourse.receiveShadow = true;
  g.add(baseCourse);
  // Corner stone quoins for crisp masonry silhouettes
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let q = 0; q < 4; q++) {
        const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.46), foundMat);
        quoin.position.set(sx * (w * 0.5 - 0.1), 0.52 + q * 0.82, sz * (d * 0.5 - 0.1));
        g.add(quoin);
      }
    }
  }

  // Foundation plinth skirt around outer walls
  const addWallSeg = (wx: number, wy: number, wz: number, sw: number, sh: number, sd: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), plasterMat);
    m.position.set(wx, wy, wz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };

  // Back wall (-Z)
  addWallSeg(0, h * 0.5, -d * 0.5 + wallT * 0.5, w, h, wallT);
  // Left wall (-X)
  addWallSeg(-w * 0.5 + wallT * 0.5, h * 0.5, 0, wallT, h, d);
  // Right wall (+X)
  addWallSeg(w * 0.5 - wallT * 0.5, h * 0.5, 0, wallT, h, d);

  // Front wall (+Z) split cleanly around the open doorway!
  const sideW = Math.max(0.4, (w - dw) * 0.5);
  const doorH = Math.min(h - 0.55, 2.55);
  addWallSeg(-w * 0.5 + sideW * 0.5, h * 0.5, d * 0.5 - wallT * 0.5, sideW, h, wallT);
  addWallSeg(w * 0.5 - sideW * 0.5, h * 0.5, d * 0.5 - wallT * 0.5, sideW, h, wallT);
  // Lintel wall above open doorway
  const lintelH = Math.max(0.3, h - doorH);
  addWallSeg(0, doorH + lintelH * 0.5, d * 0.5 - wallT * 0.5, dw + 0.1, lintelH, wallT);

  // Rough timber doorway frame (left post, right post, top beam)
  const postGeo = new THREE.BoxGeometry(0.18, doorH, wallT + 0.14);
  for (const px of [-dw * 0.5, dw * 0.5]) {
    const p = new THREE.Mesh(postGeo, trimMat);
    p.position.set(px, doorH * 0.5, d * 0.5 - wallT * 0.5);
    p.castShadow = true;
    g.add(p);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.45, 0.22, wallT + 0.18), trimMat);
  topBeam.position.set(0, doorH + 0.08, d * 0.5 - wallT * 0.5);
  g.add(topBeam);

  // Weathered mud repair patches on outer walls for organic non-boxy character
  const patch1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 0.08), patchMat);
  patch1.position.set(-w * 0.5 - 0.02, 1.3, 0.9);
  g.add(patch1);
  const patch2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.72, 0.08), patchMat);
  patch2.position.set(w * 0.25, 0.95, -d * 0.5 - 0.02);
  g.add(patch2);

  // Flat adobe roof slab + raised uneven parapet lip
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.24, d + 0.16), patchMat);
  roof.position.y = h - 0.02;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  const paraH = 0.42;
  addWallSeg(0, h + paraH * 0.5, -d * 0.5 + 0.16, w + 0.08, paraH, 0.26);
  addWallSeg(0, h + paraH * 0.5, d * 0.5 - 0.16, w + 0.08, paraH, 0.26);
  addWallSeg(-w * 0.5 + 0.16, h + paraH * 0.5, 0, 0.26, paraH, d);
  addWallSeg(w * 0.5 - 0.16, h + paraH * 0.5, 0, 0.26, paraH, d);

  // Exposed palm-wood roof beams
  addAdobeRoofBeams(g, w, d, h, trimMat);

  // Front fabric/reed shade awning & timber support poles
  const awDepth = 2.05;
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.08, awDepth), awningMat);
  awning.position.set(0, doorH + 0.34, d * 0.5 + awDepth * 0.46);
  awning.rotation.x = 0.2;
  awning.castShadow = true;
  g.add(awning);

  for (const ax of [-w * 0.41, w * 0.41]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, doorH + 0.18, 6), trimMat);
    pole.position.set(ax, (doorH + 0.18) * 0.5, d * 0.5 + awDepth * 0.88);
    pole.castShadow = true;
    g.add(pole);
  }

  // Painted hanging signboard above doorway
  const signTex = createShopSignTexture(shop.shortTitle, shop.keeperRole, '#352517', shop.accentHex);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(3.3, w * 0.55), 0.82, 0.08),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.78 }),
  );
  sign.position.set(0, doorH + 0.82, d * 0.5 + 0.12);
  g.add(sign);

  // Exterior warm lantern on wrought-iron wall bracket beside doorway
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.34), ironMat);
  bracket.position.set(dw * 0.5 + 0.38, 2.28, d * 0.5 + 0.14);
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.14, 0.28, 6),
    new THREE.MeshStandardMaterial({ color: '#ffd584', emissive: '#e6a03b', emissiveIntensity: 0.9, roughness: 0.35 }),
  );
  lantern.position.set(dw * 0.5 + 0.38, 2.04, d * 0.5 + 0.24);
  g.add(bracket, lantern);

  // Side framed windows with stone sills, wooden shutters & recessed dark pane
  for (const sx of [-1, 1]) {
    const wx = sx * (w * 0.5 + 0.02);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 1.05), foundMat);
    sill.position.set(wx, 1.5, 0.0);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 0.92), trimMat);
    frame.position.set(wx, 1.98, 0.0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.68), new THREE.MeshStandardMaterial({ color: '#2b2219', roughness: 0.28, metalness: 0.3 }));
    glass.position.set(wx, 1.98, 0.0);
    const shutterL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.28), trimMat);
    shutterL.position.set(wx + sx * 0.08, 1.98, -0.58);
    const shutterR = shutterL.clone();
    shutterR.position.z = 0.58;
    g.add(sill, frame, glass, shutterL, shutterR);
  }

  // Rooftop wooden drainage waterspouts (scuppers), clay chimney & sand drift accumulation
  for (const sx of [-w * 0.3, w * 0.3]) {
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.68), trimMat);
    spout.position.set(sx, h + 0.02, -d * 0.5 - 0.18);
    g.add(spout);
  }
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.78, 8), mats.terracotta);
  vent.position.set(-w * 0.28, h + 0.45, -d * 0.22);
  const roofSand = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 6), sandDriftMat);
  roofSand.scale.set(1.5, 0.14, 1.1);
  roofSand.position.set(w * 0.22, h + 0.1, -d * 0.24);
  const baseSand = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), sandDriftMat);
  baseSand.scale.set(1.8, 0.24, 0.9);
  baseSand.position.set(-w * 0.32, 0.08, -d * 0.5 - 0.32);
  g.add(vent, roofSand, baseSand);

  // Ladder on the side outer wall
  addRoofLadder(g, w * 0.5 + 0.28, -0.6, h, Math.PI * 0.5, trimMat);

  // Clay jars, baskets & firewood outside the shop doorway
  for (const [px, pz, sc] of [[-dw * 0.5 - 0.75, d * 0.5 + 0.55, 1.0], [-dw * 0.5 - 1.25, d * 0.5 + 0.38, 0.72], [dw * 0.5 + 0.95, d * 0.5 + 0.52, 0.88]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.26 * sc, 0.58 * sc, 8), mats.terracotta);
    pot.position.set(px, 0.29 * sc, pz);
    pot.castShadow = true;
    g.add(pot);
  }

  // ---- ACCESSIBLE FURNISHED INTERIOR ----
  // Woven rug on the shop floor right in front of counter
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(2.8, w * 0.48), 0.04, 1.7),
    new THREE.MeshStandardMaterial({ color: shop.awningHex, roughness: 0.96 }),
  );
  rug.position.set(0, 0.12, 1.05);
  rug.receiveShadow = true;
  g.add(rug);

  // Interior timber counter (matches collision.ts counter collider!)
  const counterW = (w * 0.5 - 0.2) * 1.1;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(counterW, 1.02, 0.62), trimMat);
  counter.position.set(0, 0.58, -0.35);
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(counterW + 0.14, 0.08, 0.76), mats.wood);
  counterTop.position.set(0, 1.1, -0.35);
  g.add(counterTop);

  // Brass scale / lamp on counter
  const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 6), mats.gold);
  lamp.position.set(counterW * 0.32, 1.24, -0.35);
  g.add(lamp);

  // Back wall wooden display shelves stocked with shop-specific goods
  const shelfX = 0;
  const shelfZ = -d * 0.5 + 0.55;
  for (const sy of [0.95, 1.65, 2.35]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 0.08, 0.45), mats.wood);
    plank.position.set(shelfX, sy, shelfZ);
    g.add(plank);
    // Stocked merchandise props along each shelf
    for (let i = 0; i < 4; i++) {
      const ix = -w * 0.32 + i * (w * 0.21);
      const itemMat = shop.id === 'treasure_buyer' || shop.id === 'antique_shop'
        ? (i % 2 === 0 ? mats.gold : mats.terracotta)
        : shop.id === 'tool_shop'
          ? mats.metal
          : shop.id === 'backpack_shop'
            ? mats.wood
            : mats.fabricSaffron;
      const itemMesh = i % 2 === 0
        ? new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.32, 7), itemMat)
        : new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.24), itemMat);
      itemMesh.position.set(ix, sy + 0.2, shelfZ);
      g.add(itemMesh);
    }
  }

  // Soft interior warm lantern glow so interiors feel inviting
  const intLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#ffcf7d' }),
  );
  intLamp.position.set(0, h - 0.55, 0.2);
  g.add(intLamp);

  // Special exterior detail for Vehicle Garage (wooden canopy + spare wheel)
  if (shop.id === 'vehicle_garage') {
    const wheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.13, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#1f1f1f', roughness: 0.9 }),
    );
    wheel.position.set(-w * 0.5 - 0.16, 0.65, 1.1);
    wheel.rotation.y = Math.PI / 2;
    g.add(wheel);
  }

  // Special exterior display table for Treasure Buyer & Antique Shop
  if (shop.id === 'treasure_buyer' || shop.id === 'antique_shop') {
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.8), trimMat);
    table.position.set(dw * 0.5 + 1.15, 0.36, d * 0.5 + 0.85);
    table.castShadow = true;
    g.add(table);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.44, 8), shop.id === 'antique_shop' ? mats.gold : mats.terracotta);
    vase.position.set(dw * 0.5 + 1.15, 0.94, d * 0.5 + 0.85);
    g.add(vase);
  }

  return g;
}

/** Build an organic weathered mud-brick residential home for the Great Oasis village */
export function buildMudBrickHouseMesh(house: HouseBuildingDef, mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const { width: w, depth: d, height: h, doorWidth: dw } = house;
  const wallT = 0.34;
  const plasterMat = new THREE.MeshStandardMaterial({
    color: house.plasterHex,
    map: mats.mudbrick.map,
    bumpMap: mats.mudbrick.bumpMap,
    bumpScale: 0.18,
    roughness: 0.95,
    metalness: 0.0,
  });
  const awningMat = new THREE.MeshStandardMaterial({
    color: house.awningHex,
    bumpMap: mats.fabricBump,
    bumpScale: 0.04,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
  const trimMat = mats.wood;
  const foundMat = mats.sandstone;
  const ironMat = new THREE.MeshStandardMaterial({ color: '#3b322b', roughness: 0.62, metalness: 0.72 });
  const sandDriftMat = new THREE.MeshStandardMaterial({ color: '#d2b27c', roughness: 0.97 });

  // Raised dressed sandstone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.44, d + 0.28), foundMat);
  plinth.position.y = 0.16;
  plinth.receiveShadow = true;
  g.add(plinth);

  const addSeg = (wx: number, wy: number, wz: number, sw: number, sh: number, sd: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), plasterMat);
    m.position.set(wx, wy, wz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };

  addSeg(0, h * 0.5, -d * 0.5 + wallT * 0.5, w, h, wallT);
  addSeg(-w * 0.5 + wallT * 0.5, h * 0.5, 0, wallT, h, d);
  addSeg(w * 0.5 - wallT * 0.5, h * 0.5, 0, wallT, h, d);

  const sideW = Math.max(0.4, (w - dw) * 0.5);
  const doorH = Math.min(h - 0.5, 2.25);
  addSeg(-w * 0.5 + sideW * 0.5, h * 0.5, d * 0.5 - wallT * 0.5, sideW, h, wallT);
  addSeg(w * 0.5 - sideW * 0.5, h * 0.5, d * 0.5 - wallT * 0.5, sideW, h, wallT);
  addSeg(0, doorH + (h - doorH) * 0.5, d * 0.5 - wallT * 0.5, dw + 0.1, h - doorH, wallT);

  // Corner sandstone quoins
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let q = 0; q < 3; q++) {
        const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), foundMat);
        quoin.position.set(sx * (w * 0.5 - 0.08), 0.58 + q * 0.88, sz * (d * 0.5 - 0.08));
        g.add(quoin);
      }
    }
  }

  // Handcrafted wooden paneled doorway with iron strap hinges, lockplate & handle
  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.36, 0.2, wallT + 0.14), trimMat);
  doorFrameTop.position.set(0, doorH + 0.06, d * 0.5 - wallT * 0.5);
  const doorWood = new THREE.Mesh(new THREE.BoxGeometry(dw - 0.12, doorH - 0.05, 0.14), trimMat);
  doorWood.position.set(0, (doorH - 0.05) * 0.5, d * 0.5 - wallT * 0.72);
  for (const hy of [0.55, 1.55]) {
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(dw * 0.72, 0.08, 0.04), ironMat);
    hinge.position.set(0, hy, d * 0.5 - wallT * 0.72 + 0.09);
    g.add(hinge);
  }
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), mats.gold);
  handle.position.set(dw * 0.28, 1.05, d * 0.5 - wallT * 0.72 + 0.12);
  g.add(doorFrameTop, doorWood, handle);

  // Shuttered side windows with stone sills
  for (const sx of [-1, 1]) {
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.88), foundMat);
    sill.position.set(sx * (w * 0.5 + 0.02), 1.38, 0);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 0.68), new THREE.MeshStandardMaterial({ color: '#2b2219', roughness: 0.3 }));
    pane.position.set(sx * (w * 0.5 + 0.01), 1.82, 0);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 0.24), trimMat);
    sh.position.set(sx * (w * 0.5 + 0.08), 1.82, 0.46);
    g.add(sill, pane, sh);
  }

  // Roof + uneven adobe parapet + drainage scupper + clay chimney + sand drift
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.22, d + 0.12), plasterMat);
  roof.position.y = h - 0.02;
  roof.castShadow = true;
  g.add(roof);
  addAdobeRoofBeams(g, w, d, h, trimMat);
  const spout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.55), trimMat);
  spout.position.set(w * 0.25, h + 0.02, -d * 0.5 - 0.16);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.68, 7), mats.terracotta);
  chim.position.set(-w * 0.25, h + 0.38, -d * 0.2);
  const roofSand = new THREE.Mesh(new THREE.SphereGeometry(0.75, 7, 5), sandDriftMat);
  roofSand.scale.set(1.4, 0.12, 1.0);
  roofSand.position.set(w * 0.18, h + 0.08, d * 0.14);
  const baseSand = new THREE.Mesh(new THREE.SphereGeometry(0.75, 7, 5), sandDriftMat);
  baseSand.scale.set(1.6, 0.22, 0.8);
  baseSand.position.set(-w * 0.28, 0.08, -d * 0.5 - 0.25);
  g.add(spout, chim, roofSand, baseSand);

  if (house.hasSecondTier) {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, 1.9, d * 0.58), plasterMat);
    upper.position.set(-w * 0.14, h + 0.92, -d * 0.12);
    upper.castShadow = true;
    g.add(upper);
    addAdobeRoofBeams(g, w * 0.52, d * 0.58, h + 1.85, trimMat);
  }

  // Small reed porch overhang & support poles
  const awning = new THREE.Mesh(new THREE.BoxGeometry(dw + 1.2, 0.06, 1.35), awningMat);
  awning.position.set(0, doorH + 0.25, d * 0.5 + 0.6);
  awning.rotation.x = 0.24;
  g.add(awning);
  for (const ax of [-dw * 0.5 - 0.45, dw * 0.5 + 0.45]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, doorH + 0.1, 6), trimMat);
    pole.position.set(ax, (doorH + 0.1) * 0.5, d * 0.5 + 1.15);
    g.add(pole);
  }

  if (house.hasRoofLadder) {
    addRoofLadder(g, -w * 0.5 - 0.26, 0.4, h, -Math.PI * 0.5, trimMat);
  }

  // Clay water jar beside doorway
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.56, 8), mats.terracotta);
  jar.position.set(dw * 0.5 + 0.55, 0.28, d * 0.5 + 0.35);
  g.add(jar);

  // Furnished Home Interior (rug, bed with blanket, wooden table, chest & pottery)
  const rug = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.04, d * 0.42), awningMat);
  rug.position.set(0, 0.39, 0);
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.38, 1.9), trimMat);
  bedFrame.position.set(-w * 0.26, 0.55, -d * 0.2);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 1.25), mats.fabricCrimson);
  blanket.position.set(-w * 0.26, 0.78, -d * 0.28);
  const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.55, 0.65), trimMat);
  tbl.position.set(w * 0.22, 0.64, -d * 0.18);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.46, 0.52), trimMat);
  chest.position.set(w * 0.24, 0.58, d * 0.18);
  g.add(rug, bedFrame, blanket, tbl, chest);

  return g;
}

/**
 * Realistic excavated sand pit props designed to sit inside a real terrain-carved crater:
 * - soft asymmetric mound of shoveled loose sand tossed to one side
 * - irregular scattered earth clods & pebbles around the lip
 * - dark damp subsurface sand disc resting at the pit floor
 * No floating donuts, rings, or markers — scales smoothly back to 0 as wind refills the soil!
 */
export function buildDigHoleMesh(depth: number, maxDepth: number, mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const frac = Math.max(0.18, Math.min(1, depth / Math.max(1, maxDepth)));
  const radius = 0.58 + frac * 0.58;

  // Damp darker subsurface sand resting inside the carved bottom of the crater
  const bottom = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.86, 16),
    mats.soilWet,
  );
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = -(0.34 + frac * 0.44) + 0.04;
  bottom.receiveShadow = true;
  bottom.name = 'dig_bottom';
  g.add(bottom);

  // Realistic crescent spoil pile of loose freshly-dug sand tossed beside the pit
  const spoilMat = new THREE.MeshStandardMaterial({
    color: '#c7a26d',
    map: mats.sand.map,
    roughness: 0.96,
    metalness: 0.0,
  });
  const moundMain = new THREE.Mesh(new THREE.SphereGeometry(0.46 + frac * 0.34, 12, 8), spoilMat);
  moundMain.scale.set(1.45, 0.38 + frac * 0.14, 0.95);
  moundMain.position.set(radius * 0.92, 0.04 + frac * 0.05, 0.12);
  moundMain.rotation.y = 0.25;
  moundMain.castShadow = true;
  moundMain.receiveShadow = true;
  g.add(moundMain);

  const moundSide = new THREE.Mesh(new THREE.SphereGeometry(0.32 + frac * 0.2, 10, 7), spoilMat);
  moundSide.scale.set(1.3, 0.3, 0.85);
  moundSide.position.set(radius * 0.55, 0.02, -radius * 0.68);
  moundSide.rotation.y = -0.55;
  moundSide.receiveShadow = true;
  g.add(moundSide);

  // Scattered loose clods & pebbles kicked out around the natural crater lip
  const clodPositions: Array<[number, number, number]> = [
    [-radius * 0.82, -0.25, 0.09],
    [-radius * 0.62, 0.68, 0.11],
    [0.24, radius * 0.92, 0.08],
    [-0.18, -radius * 0.94, 0.1],
    [radius * 0.4, 0.86, 0.07],
    [-radius * 0.96, 0.18, 0.06],
  ];
  for (let i = 0; i < clodPositions.length; i++) {
    const [cx, cz, cr] = clodPositions[i];
    const clod = new THREE.Mesh(
      new THREE.DodecahedronGeometry(cr + frac * 0.05, 0),
      i % 2 === 0 ? spoilMat : mats.rock,
    );
    clod.position.set(cx, 0.04, cz);
    clod.scale.set(1.25, 0.58, 0.95);
    clod.rotation.set(i * 0.7, i * 1.3, i * 0.3);
    g.add(clod);
  }

  return g;
}

/** Lightweight BufferGeometry merger for GPU-instanced multi-part desert vegetation */
function mergeSimpleGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (const raw of geos) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    totalVerts += g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const raw of geos) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    positions.set(p.array as Float32Array, offset);
    normals.set(n.array as Float32Array, offset);
    offset += p.array.length;
    if (g !== raw) g.dispose();
    raw.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.computeBoundingSphere();
  return out;
}

/** Realistic multi-arm Saguaro desert cactus geometry (trunk + 2 curved upturned arms + rounded crowns) */
export function buildSaguaroGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.19, 0.25, 2.75, 7);
  trunk.translate(0, 1.375, 0);
  parts.push(trunk);

  const cap = new THREE.SphereGeometry(0.19, 7, 5);
  cap.translate(0, 2.75, 0);
  parts.push(cap);

  // Right arm (out + up)
  const rOut = new THREE.CylinderGeometry(0.12, 0.14, 0.62, 6);
  rOut.rotateZ(-Math.PI * 0.48);
  rOut.translate(0.38, 1.48, 0);
  parts.push(rOut);
  const rUp = new THREE.CylinderGeometry(0.115, 0.13, 1.05, 6);
  rUp.translate(0.68, 1.98, 0);
  parts.push(rUp);
  const rCap = new THREE.SphereGeometry(0.115, 6, 4);
  rCap.translate(0.68, 2.5, 0);
  parts.push(rCap);

  // Left arm (slightly lower & rotated for natural asymmetry)
  const lOut = new THREE.CylinderGeometry(0.11, 0.13, 0.56, 6);
  lOut.rotateZ(Math.PI * 0.48);
  lOut.rotateY(0.42);
  lOut.translate(-0.34, 1.15, 0.12);
  parts.push(lOut);
  const lUp = new THREE.CylinderGeometry(0.105, 0.12, 0.85, 6);
  lUp.translate(-0.6, 1.56, 0.24);
  parts.push(lUp);
  const lCap = new THREE.SphereGeometry(0.105, 6, 4);
  lCap.translate(-0.6, 1.98, 0.24);
  parts.push(lCap);

  return mergeSimpleGeos(parts);
}

/** Gnarled leafless dead desert tree geometry (sun-bleached trunk + 4 forked angled dead limbs) */
export function buildDeadTreeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.11, 0.28, 2.35, 6);
  trunk.rotateZ(0.14);
  trunk.translate(0.08, 1.15, 0);
  parts.push(trunk);

  const b1 = new THREE.CylinderGeometry(0.045, 0.105, 1.45, 5);
  b1.rotateZ(-0.68);
  b1.rotateY(0.35);
  b1.translate(0.55, 2.15, 0.15);
  parts.push(b1);

  const b2 = new THREE.CylinderGeometry(0.038, 0.095, 1.35, 5);
  b2.rotateZ(0.76);
  b2.rotateY(-0.55);
  b2.translate(-0.36, 2.28, -0.22);
  parts.push(b2);

  const b3 = new THREE.CylinderGeometry(0.032, 0.075, 1.05, 5);
  b3.rotateX(0.62);
  b3.rotateZ(-0.22);
  b3.translate(0.15, 1.92, 0.38);
  parts.push(b3);

  const twig = new THREE.CylinderGeometry(0.022, 0.04, 0.72, 4);
  twig.rotateZ(-0.95);
  twig.translate(0.95, 2.55, 0.22);
  parts.push(twig);

  return mergeSimpleGeos(parts);
}

/** Tangled dry desert thorn bush / scrub cluster (irregular low organic lobes) */
export function buildDryBushGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const specs: Array<[number, number, number, number, number, number]> = [
    [0, 0.26, 0, 0.56, 0.36, 0.52],
    [0.34, 0.22, 0.18, 0.38, 0.28, 0.34],
    [-0.32, 0.2, -0.14, 0.36, 0.26, 0.38],
    [0.08, 0.34, -0.26, 0.3, 0.24, 0.3],
  ];
  for (const [x, y, z, sx, sy, sz] of specs) {
    const lobe = new THREE.DodecahedronGeometry(1.0, 0);
    lobe.scale(sx, sy, sz);
    lobe.translate(x, y, z);
    parts.push(lobe);
  }
  return mergeSimpleGeos(parts);
}

/** Fallen weathered dead desert log / dry branch geometry */
export function buildFallenLogGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const log = new THREE.CylinderGeometry(0.09, 0.13, 2.0, 6);
  log.rotateZ(Math.PI / 2);
  log.translate(0, 0.09, 0);
  parts.push(log);

  const stub = new THREE.CylinderGeometry(0.035, 0.06, 0.58, 5);
  stub.rotateZ(-0.65);
  stub.rotateX(0.42);
  stub.translate(0.32, 0.22, 0.16);
  parts.push(stub);

  return mergeSimpleGeos(parts);
}

/**
 * Physical ultra-detailed PBR 3D treasure mesh sitting inside an excavated sand hole.
 * Shares exact geometry, material aging, engravings & condition wear with inspection & backpack views.
 */
export function buildTreasureItemMesh(
  shape: TreasureShape,
  rarity: RarityId,
  _mats: PbrMaterialSet,
  opts?: { id?: string; name?: string; era?: string; category?: ArtifactCategory; conditionId?: ConditionId; detail?: ArtifactDetailTier },
): THREE.Group {
  return buildDetailedTreasureMesh(shape, rarity, opts);
}
