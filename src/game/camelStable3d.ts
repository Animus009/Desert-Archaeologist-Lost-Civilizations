import * as THREE from 'three';
import { CAMEL_STABLE_POS, type StableCamelDef } from '../shared/oasisAndStable';
import { getTerrainHeight } from '../shared/worldData';
import type { PbrMaterialSet } from './textures';

/** Build the fully enterable traditional desert Camel Stable & outdoor fenced paddock matching getCamelStableColliders() EXACTLY */
export function buildCamelStableMesh(mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const wx = CAMEL_STABLE_POS.x;
  const wz = CAMEL_STABLE_POS.z;
  const gy = getTerrainHeight(wx, wz);
  g.position.set(0, gy, 0);

  const sandstoneWall = new THREE.MeshStandardMaterial({
    map: mats.sandstone.map,
    bumpMap: mats.sandstone.bumpMap,
    bumpScale: 0.08,
    color: '#d4b487',
    roughness: 0.9,
  });
  const beamMat = new THREE.MeshStandardMaterial({
    map: mats.wood.map,
    bumpMap: mats.wood.bumpMap,
    bumpScale: 0.07,
    color: '#6e492c',
    roughness: 0.88,
  });
  const hayMat = new THREE.MeshStandardMaterial({ color: '#d8b44c', roughness: 0.96 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#9c7852', roughness: 0.92, side: THREE.DoubleSide });
  const leatherMat = new THREE.MeshStandardMaterial({ color: '#6b3e23', roughness: 0.65 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#b59461', roughness: 0.95 });

  // Barn earthen & straw bedding floor (x in [37.5, 46.5], z in [-5.5, 9.5])
  const floor = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.1, 15.2), mats.sand);
  floor.position.set(wx, 0.03, wz);
  floor.receiveShadow = true;
  g.add(floor);

  const strawMat = new THREE.MeshStandardMaterial({ color: '#cfae58', roughness: 0.98 });
  for (const sz of [-2.2, 1.6, 5.5]) {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 3.0), strawMat);
    bed.position.set(44.2, 0.09, sz);
    bed.receiveShadow = true;
    g.add(bed);
  }

  // Front West Wall (x = 37.5) with wide grand open doorway z in [-0.8, 4.8]
  const wn = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 4.7), sandstoneWall);
  wn.position.set(37.5, 2.1, -3.15);
  wn.castShadow = wn.receiveShadow = true;
  g.add(wn);

  const ws = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 4.7), sandstoneWall);
  ws.position.set(37.5, 2.1, 7.15);
  ws.castShadow = ws.receiveShadow = true;
  g.add(ws);

  // Grand arched timber & sandstone entrance lintel + carved wooden sign
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 6.2), beamMat);
  lintel.position.set(37.5, 3.85, 2.0);
  lintel.castShadow = true;
  g.add(lintel);

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 4.4), beamMat);
  signBoard.position.set(37.05, 4.65, 2.0);
  g.add(signBoard);
  const signTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 4.5), mats.gold);
  signTrim.position.set(37.05, 5.05, 2.0);
  g.add(signTrim);

  // Side walls (North z = -5.5, South z = 9.5)
  const wallN = new THREE.Mesh(new THREE.BoxGeometry(9.2, 4.2, 0.55), sandstoneWall);
  wallN.position.set(wx, 2.1, -5.5);
  wallN.castShadow = wallN.receiveShadow = true;
  g.add(wallN);

  const wallS = new THREE.Mesh(new THREE.BoxGeometry(9.2, 4.2, 0.55), sandstoneWall);
  wallS.position.set(wx, 2.1, 9.5);
  wallS.castShadow = wallS.receiveShadow = true;
  g.add(wallS);

  // Back East wall (x = 46.5) with wide gate opening to paddock z in [0.0, 4.2]
  const en = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 5.5), sandstoneWall);
  en.position.set(46.5, 2.1, -2.75);
  en.castShadow = en.receiveShadow = true;
  g.add(en);
  const es = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 5.3), sandstoneWall);
  es.position.set(46.5, 2.1, 6.85);
  es.castShadow = es.receiveShadow = true;
  g.add(es);
  const backBeam = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 4.8), beamMat);
  backBeam.position.set(46.5, 3.6, 2.1);
  g.add(backBeam);

  // Heavy wooden roof rafters & shaded pergola roof
  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.28, 16.0), mats.mudbrick);
  roofSlab.position.set(wx, 4.28, wz);
  roofSlab.castShadow = roofSlab.receiveShadow = true;
  g.add(roofSlab);

  for (let rz = -4.2; rz <= 8.2; rz += 2.1) {
    const rafter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 10.6, 7), beamMat);
    rafter.rotation.z = Math.PI * 0.5;
    rafter.position.set(wx, 4.05, rz);
    g.add(rafter);
  }
  // Open courtyard support posts flanking walkway
  for (const pz of [-2.4, 2.0, 6.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.1, 0.28), beamMat);
    post.position.set(42.2, 2.05, pz);
    post.castShadow = true;
    g.add(post);
  }

  // Interior stall divider half-walls & feed baskets
  for (const dz of [-0.3, 3.5]) {
    const div = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.35, 0.24), beamMat);
    div.position.set(44.3, 0.68, dz);
    div.castShadow = div.receiveShadow = true;
    g.add(div);
  }
  // Hay feeding baskets inside stalls
  for (const hz of [-2.6, 1.5, 5.2]) {
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.48, 8), beamMat);
    basket.position.set(45.5, 0.28, hz);
    g.add(basket);
    const hayPile = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), hayMat);
    hayPile.scale.set(1.1, 0.58, 1.1);
    hayPile.position.set(45.5, 0.56, hz);
    g.add(hayPile);
  }

  // Hay storage bay stacked golden bales (south-east corner)
  const balePositions: Array<[number, number, number]> = [
    [45.3, 0.36, 8.2], [44.1, 0.36, 8.2], [44.7, 1.04, 8.2],
    [45.3, 0.36, 7.1], [44.1, 0.36, 7.1],
    [42.8, 0.36, 8.4],
  ];
  for (const [bx, by, bz] of balePositions) {
    const bale = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.68, 0.72), hayMat);
    bale.position.set(bx, by, bz);
    bale.rotation.y = (bx * 1.7 + bz) * 0.04;
    bale.castShadow = bale.receiveShadow = true;
    g.add(bale);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.71, 0.75), ropeMat);
    strap.position.set(bx, by, bz);
    g.add(strap);
  }

  // Stone water cistern & drinking trough (south-west interior corner x=40.4, z=6.5)
  const trough = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.88, 1.35), sandstoneWall);
  trough.position.set(40.4, 0.44, 6.5);
  trough.castShadow = trough.receiveShadow = true;
  g.add(trough);
  const tWater = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.02), mats.water);
  tWater.rotation.x = -Math.PI * 0.5;
  tWater.position.set(40.4, 0.89, 6.5);
  g.add(tWater);

  // Tack wall: draped leather saddles, coiled ropes & harnesses along north wall
  for (const sx of [42.0, 43.3, 44.6]) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.8), beamMat);
    rack.position.set(sx, 1.5, -5.0);
    g.add(rack);
    const saddle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.68, 8), leatherMat);
    saddle.rotation.x = Math.PI * 0.5;
    saddle.position.set(sx, 1.56, -4.85);
    g.add(saddle);
  }
  const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), ropeMat);
  ropeCoil.position.set(41.1, 1.65, -5.18);
  g.add(ropeCoil);

  // Stable keeper's corner office desk (x=39.6, z=-4.1)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.82, 0.92), beamMat);
  desk.position.set(39.6, 0.41, -4.1);
  desk.castShadow = desk.receiveShadow = true;
  g.add(desk);
  const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), mats.sandstone);
  scroll.rotation.z = Math.PI * 0.5;
  scroll.position.set(39.35, 0.88, -4.05);
  g.add(scroll);
  const deskLantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 1),
    new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffaa38', emissiveIntensity: 1.5 }),
  );
  deskLantern.position.set(40.15, 0.98, -4.1);
  g.add(deskLantern);

  // Warm hanging entrance lanterns
  for (const lz of [-0.6, 4.6]) {
    const lOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 1),
      new THREE.MeshStandardMaterial({ color: '#ffe0a3', emissive: '#ffaa38', emissiveIntensity: 1.4 }),
    );
    lOrb.position.set(36.9, 3.25, lz);
    g.add(lOrb);
  }

  // Outdoor fenced paddock (x in [46.5, 57.5], z in [-6.5, 10.5])
  const fenceSegment = (x1: number, z1: number, x2: number, z2: number): void => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    for (const ry of [0.55, 1.05]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, len), beamMat);
      rail.position.set(cx, ry, cz);
      rail.rotation.y = yaw;
      rail.castShadow = true;
      g.add(rail);
    }
    const postCount = Math.max(2, Math.floor(len / 2.2) + 1);
    for (let i = 0; i < postCount; i++) {
      const f = i / (postCount - 1);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.38, 6), beamMat);
      p.position.set(x1 + dx * f, 0.69, z1 + dz * f);
      p.castShadow = true;
      g.add(p);
    }
  };
  fenceSegment(46.5, -6.5, 57.5, -6.5);
  fenceSegment(46.5, 10.5, 57.5, 10.5);
  fenceSegment(57.5, -6.5, 57.5, 10.5);

  // Woven shade canopy over paddock north half + outdoor trough + hay ring
  for (const [px, pz] of [[49.5, -5.8], [55.2, -5.8], [49.5, -0.5], [55.2, -0.5]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.2, 6), beamMat);
    post.position.set(px, 1.6, pz);
    post.castShadow = true;
    g.add(post);
  }
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.08, 6.2), canopyMat);
  canopy.position.set(52.35, 3.22, -3.15);
  canopy.castShadow = canopy.receiveShadow = true;
  g.add(canopy);

  const outTrough = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 1.15), sandstoneWall);
  outTrough.position.set(49.2, 0.36, 7.6);
  outTrough.castShadow = outTrough.receiveShadow = true;
  g.add(outTrough);
  const outWater = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.84), mats.water);
  outWater.rotation.x = -Math.PI * 0.5;
  outWater.position.set(49.2, 0.73, 7.6);
  g.add(outWater);

  const outHay = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), hayMat);
  outHay.scale.set(1.3, 0.55, 1.2);
  outHay.position.set(53.4, 0.34, 7.2);
  g.add(outHay);

  return g;
}

/** Build an articulated, richly detailed camel (riding / pack / young) with optional saddle & storage bags */
export function buildDetailedCamelMesh(
  def: StableCamelDef,
  mats: PbrMaterialSet,
  saddleEquipped: boolean,
  bagsEquipped: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({
    color: def.coatHex,
    bumpMap: mats.furBump,
    bumpScale: 0.05,
    roughness: 0.9,
  });
  const furDark = new THREE.MeshStandardMaterial({
    color: def.coatDarkHex,
    bumpMap: mats.furBump,
    bumpScale: 0.06,
    roughness: 0.94,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1a120b', roughness: 0.12, metalness: 0.25 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: '#3b2e22', roughness: 0.82 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: def.saddleColorHex, roughness: 0.72 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: '#5c341d', roughness: 0.6 });
  const goldMat = mats.gold;

  const bodyRoot = new THREE.Group();
  bodyRoot.position.y = 1.48;
  g.add(bodyRoot);

  // Rounded barrel torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.54, 1.15 * def.bodyStretch, 6, 12), furMat);
  torso.rotation.x = Math.PI * 0.5;
  torso.scale.set(0.95, 1.0, 1.05);
  torso.castShadow = torso.receiveShadow = true;
  bodyRoot.add(torso);

  // Chest tuft & belly fur
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), furDark);
  chest.position.set(0, -0.08, 0.72 * def.bodyStretch);
  bodyRoot.add(chest);

  // Single dromedary hump or double Bactrian hump
  if (def.twoHump) {
    for (const hz of [-0.34, 0.34]) {
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), furDark);
      hump.scale.set(0.86, 1.18, 0.94);
      hump.position.set(0, 0.52, hz);
      hump.castShadow = true;
      bodyRoot.add(hump);
    }
  } else {
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), furDark);
    hump.scale.set(0.92, 1.18, 1.05);
    hump.position.set(0, 0.55, -0.02);
    hump.castShadow = true;
    bodyRoot.add(hump);
  }

  // Articulated S-curved neck + head group (nods down to eat/drink, turns toward player)
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.08, 0.85 * def.bodyStretch);
  bodyRoot.add(neckPivot);

  const lowerNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.92, 8), furMat);
  lowerNeck.rotation.x = 0.55;
  lowerNeck.position.set(0, 0.26, 0.32);
  lowerNeck.castShadow = true;
  neckPivot.add(lowerNeck);

  const upperNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.72, 8), furMat);
  upperNeck.rotation.x = 0.12;
  upperNeck.position.set(0, 0.86, 0.56);
  upperNeck.castShadow = true;
  neckPivot.add(upperNeck);

  const headGrp = new THREE.Group();
  headGrp.position.set(0, 1.24, 0.62);
  neckPivot.add(headGrp);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.42), furMat);
  skull.position.set(0, 0.02, 0.12);
  skull.castShadow = true;
  headGrp.add(skull);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.34), furDark);
  muzzle.position.set(0, -0.04, 0.42);
  headGrp.add(muzzle);

  // Glossy dark eyes & rounded camel ears
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 6), eyeMat);
    eye.position.set(sx * 0.165, 0.06, 0.18);
    headGrp.add(eye);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), furDark);
    ear.scale.set(0.65, 1.15, 0.65);
    ear.position.set(sx * 0.14, 0.18, -0.02);
    headGrp.add(ear);
  }

  // Swishing tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.1, -0.95 * def.bodyStretch);
  bodyRoot.add(tailPivot);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.72, 6), furDark);
  tail.position.set(0, -0.34, -0.08);
  tail.rotation.x = 0.18;
  tailPivot.add(tail);
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 6), furDark);
  tuft.position.set(0, -0.72, -0.14);
  tuft.rotation.x = Math.PI;
  tailPivot.add(tuft);

  // 4 Articulated Legs with padded feet
  const legs: THREE.Group[] = [];
  const legCoords: Array<[number, number]> = [
    [-0.36, 0.68 * def.bodyStretch],
    [0.36, 0.68 * def.bodyStretch],
    [-0.34, -0.68 * def.bodyStretch],
    [0.34, -0.68 * def.bodyStretch],
  ];
  for (const [lx, lz] of legCoords) {
    const hip = new THREE.Group();
    hip.position.set(lx, -0.12, lz);
    bodyRoot.add(hip);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.78, 7), furMat);
    upper.position.y = -0.36;
    upper.castShadow = true;
    hip.add(upper);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), furDark);
    knee.position.y = -0.74;
    hip.add(knee);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.66, 7), furDark);
    lower.position.y = -1.04;
    lower.castShadow = true;
    hip.add(lower);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.12, 8), hoofMat);
    foot.position.y = -1.36;
    hip.add(foot);
    legs.push(hip);
  }

  // Toggleable ornate desert riding saddle
  const saddleGroup = new THREE.Group();
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 1.05), saddleMat);
  blanket.position.set(0, 0.44, 0.0);
  saddleGroup.add(blanket);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.09, 1.09), goldMat);
  trim.position.set(0, 0.2, 0.0);
  saddleGroup.add(trim);
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.34, 7), leatherMat);
  pommel.position.set(0, 0.96, 0.34);
  saddleGroup.add(pommel);
  const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 12), leatherMat);
  bridle.position.set(0, -0.02, 0.42);
  headGrp.add(bridle);
  saddleGroup.visible = saddleEquipped;
  bodyRoot.add(saddleGroup);

  // Toggleable twin pack camel storage bags & rolled tent bedroll
  const bagsGroup = new THREE.Group();
  for (const sx of [-1, 1]) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.88), leatherMat);
    bag.position.set(sx * 0.68, 0.12, -0.08);
    bag.castShadow = true;
    bagsGroup.add(bag);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.14), goldMat);
    buckle.position.set(sx * 0.68, 0.22, -0.08);
    bagsGroup.add(buckle);
  }
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.96, 8), saddleMat);
  bedroll.rotation.z = Math.PI * 0.5;
  bedroll.position.set(0, 0.72, -0.58);
  bagsGroup.add(bedroll);
  bagsGroup.visible = bagsEquipped;
  bodyRoot.add(bagsGroup);

  g.scale.setScalar(def.scale);
  g.userData = {
    bodyRoot,
    neckPivot,
    headGrp,
    tailPivot,
    legs,
    saddleGroup,
    bagsGroup,
  };
  return g;
}

/** Small carried terracotta water jar or copper bucket prop for water-carrying NPCs */
export function buildCarriedWaterProp(kind: 'jar' | 'bucket', mats: PbrMaterialSet): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'jar') {
    const jar = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.14, 0.03),
        new THREE.Vector2(0.19, 0.18),
        new THREE.Vector2(0.09, 0.34),
        new THREE.Vector2(0.12, 0.4),
      ], 9),
      new THREE.MeshStandardMaterial({ color: '#b96942', roughness: 0.78 }),
    );
    jar.castShadow = true;
    g.add(jar);
  } else {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.11, 0.24, 8),
      new THREE.MeshStandardMaterial({ color: '#c47b47', roughness: 0.45, metalness: 0.65 }),
    );
    b.castShadow = true;
    g.add(b);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.12, 8), mats.water);
    water.rotation.x = -Math.PI * 0.5;
    water.position.y = 0.11;
    g.add(water);
  }
  return g;
}
