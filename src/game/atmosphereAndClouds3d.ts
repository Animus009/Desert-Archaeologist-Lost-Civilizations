import * as THREE from 'three';
import type { WeatherMode } from '../shared/expansionData';
import { mulberry32 } from '../shared/worldData';

export interface AtmosphereHandle {
  group: THREE.Group;
  update: (
    dt: number,
    timeSec: number,
    dayTime01: number,
    weather: WeatherMode,
    stormIntensity: number,
    px: number,
    pz: number,
  ) => void;
  dispose: () => void;
}

type QualityTier = 'low' | 'medium' | 'high' | 'ultra' | 'cinematic';

/**
 * Generates a realistic billowing **cumulus cloud sprite** (like the reference photo):
 * flat cool slate-blue shadowed base + crisp stacked snow-white sunlit cauliflower domes
 * + delicate translucent inner shadow creases + feathered fractal edges.
 */
function createCumulusCloudTexture(
  width: number,
  height: number,
  seed: number,
  isStorm = false,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(seed);
  ctx.clearRect(0, 0, width, height);

  const baseY = height * 0.72;
  const lobes: Array<{ x: number; y: number; r: number }> = [];

  // 1) Broad horizontal flat-bottom deck puffs
  const deckCount = 9;
  for (let i = 0; i < deckCount; i++) {
    const t = i / (deckCount - 1);
    const edgeFalloff = Math.sin(t * Math.PI);
    const lx = width * (0.12 + t * 0.76) + (rng() - 0.5) * width * 0.04;
    const ly = baseY - edgeFalloff * height * 0.06 + (rng() - 0.5) * height * 0.05;
    const lr = height * (0.13 + edgeFalloff * 0.14 + rng() * 0.05);
    lobes.push({ x: lx, y: ly, r: lr });
  }

  // 2) Tall billowing central cauliflower towers
  const peakCount = 2 + Math.floor(rng() * 2);
  for (let p = 0; p < peakCount; p++) {
    const px = width * (0.3 + (p / Math.max(1, peakCount - 1)) * 0.4) + (rng() - 0.5) * width * 0.08;
    const maxR = height * (0.19 + rng() * 0.09);
    const layers = 4;
    for (let l = 0; l < layers; l++) {
      const frac = l / layers;
      const lr = maxR * (1.0 - frac * 0.34);
      lobes.push({
        x: px + (rng() - 0.5) * maxR * 0.95,
        y: baseY - height * (0.14 + frac * 0.32) + (rng() - 0.5) * height * 0.04,
        r: lr,
      });
    }
  }

  // 3) Fine outer cauliflower frills along the silhouette
  const countSoFar = lobes.length;
  for (let i = 0; i < countSoFar; i++) {
    const parent = lobes[i];
    if (parent.y > baseY + height * 0.03) continue;
    for (let k = 0; k < 3; k++) {
      const ang = -Math.PI * 0.92 + rng() * Math.PI * 0.84;
      lobes.push({
        x: parent.x + Math.cos(ang) * parent.r * 0.72,
        y: parent.y + Math.sin(ang) * parent.r * 0.62,
        r: parent.r * (0.34 + rng() * 0.24),
      });
    }
  }

  // Pass A: Soft cool slate-blue shadowed cloud undersides (defines volume!)
  for (const lb of lobes) {
    const grad = ctx.createRadialGradient(lb.x, lb.y + lb.r * 0.18, lb.r * 0.08, lb.x, lb.y + lb.r * 0.1, lb.r * 1.06);
    if (isStorm) {
      grad.addColorStop(0.0, 'rgba(66, 78, 96, 0.94)');
      grad.addColorStop(0.62, 'rgba(84, 98, 118, 0.78)');
      grad.addColorStop(1.0, 'rgba(84, 98, 118, 0.0)');
    } else {
      const bottomFactor = Math.max(0, Math.min(1, (lb.y - height * 0.25) / (height * 0.55)));
      const sr = Math.round(182 - bottomFactor * 68);
      const sg = Math.round(198 - bottomFactor * 60);
      const sb = Math.round(218 - bottomFactor * 42);
      grad.addColorStop(0.0, `rgba(${sr},${sg},${sb},0.9)`);
      grad.addColorStop(0.65, `rgba(${sr + 14},${sg + 12},${sb + 10},0.68)`);
      grad.addColorStop(1.0, `rgba(${sr + 20},${sg + 18},${sb + 14},0.0)`);
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lb.x, lb.y + lb.r * 0.08, lb.r * 1.06, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pass B: Luminous sunlit snow-white upper cauliflower puffs offset upward toward the sun!
  const sorted = [...lobes].sort((a, b) => b.y - a.y);
  for (const lb of sorted) {
    const sunBias = Math.max(0, Math.min(1, 1.0 - (lb.y - height * 0.16) / (height * 0.62)));
    const alpha = isStorm ? 0.5 + sunBias * 0.35 : 0.42 + sunBias * 0.58;
    const gx = lb.x - lb.r * 0.12;
    const gy = lb.y - lb.r * 0.22;
    const grad = ctx.createRadialGradient(gx, gy, lb.r * 0.04, lb.x, lb.y - lb.r * 0.08, lb.r * 0.92);
    if (isStorm) {
      grad.addColorStop(0.0, `rgba(214,222,232,${alpha})`);
      grad.addColorStop(0.58, `rgba(148,162,180,${alpha * 0.72})`);
      grad.addColorStop(1.0, 'rgba(110,124,142,0.0)');
    } else {
      grad.addColorStop(0.0, `rgba(255,255,255,${alpha})`);
      grad.addColorStop(0.58, `rgba(244,248,255,${alpha * 0.8})`);
      grad.addColorStop(1.0, 'rgba(220,232,245,0.0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy + lb.r * 0.08, lb.r * 0.92, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pass C: Subtle flat condensation bottom darkening (distinct cumulus flat base!)
  ctx.globalCompositeOperation = 'source-atop';
  const baseShade = ctx.createLinearGradient(0, baseY - height * 0.18, 0, height * 0.88);
  baseShade.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  baseShade.addColorStop(0.55, isStorm ? 'rgba(42,54,70,0.42)' : 'rgba(92,122,154,0.34)');
  baseShade.addColorStop(1.0, isStorm ? 'rgba(30,40,55,0.62)' : 'rgba(74,104,136,0.52)');
  ctx.fillStyle = baseShade;
  ctx.fillRect(0, baseY - height * 0.18, width, height * 0.5);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Generate wispy high-altitude cirrus ice streaks or soft low mist */
function createCirrusStreakTexture(size = 256, seed = 771): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(seed);
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 14; i++) {
    const x = size * (0.1 + rng() * 0.8);
    const y = size * (0.28 + rng() * 0.44);
    const rx = size * (0.12 + rng() * 0.24);
    const ry = size * (0.03 + rng() * 0.055);
    const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, 'rgba(248,252,255,0.48)');
    g.addColorStop(1, 'rgba(240,246,255,0.0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * AAA Dynamic Sky Dome Shader, Crisp Sculpted Cumulus Clouds with Lit White Tops & Slate-Blue Bases,
 * 7 Weather-Reactive Cloud Categories, Moon Disc, Moving Cloud Shadows & Golden-Hour God Rays.
 */
export function buildAtmosphereAndClouds(quality: QualityTier): AtmosphereHandle {
  const group = new THREE.Group();
  group.name = 'aaa_atmosphere_and_clouds';
  const disposables: Array<{ dispose: () => void }> = [];

  // ── 1. Vibrant Rayleigh/Mie Sky Dome Shader matching reference clear azure sky ──
  const skyUniforms = {
    uTopColor: { value: new THREE.Color('#0c72ba') },
    uMidColor: { value: new THREE.Color('#3ca2de') },
    uHorizonColor: { value: new THREE.Color('#bfe2f5') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
    uSunColor: { value: new THREE.Color('#fff5d6') },
    uHaze: { value: 0.16 },
  };
  const skyGeo = new THREE.SphereGeometry(540, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uHaze;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.34, h));
        col = mix(col, uTopColor, smoothstep(0.28, 0.9, h));
        float sunAmt = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
        float glow = pow(sunAmt, 16.0) * 0.36 + pow(sunAmt, 240.0) * 1.1;
        col += uSunColor * glow * (1.0 - uHaze * 0.5);
        col = mix(col, uHorizonColor, uHaze * (1.0 - h * 0.7));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -10;
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // ── 2. Moon Disc ──
  const moonMat = new THREE.MeshBasicMaterial({ color: '#e6edf7', fog: false, transparent: true, opacity: 0.92 });
  const moonGeo = new THREE.CircleGeometry(14, 24);
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  group.add(moonMesh);
  disposables.push(moonGeo, moonMat);

  // ── 3. Distinct Sculpted Cumulus, Cirrus, Stratus, Storm, Altocumulus, Fog & Dust Textures ──
  const cw = quality === 'low' ? 256 : 512;
  const ch = quality === 'low' ? 128 : 256;
  const cumulusTexA = createCumulusCloudTexture(cw, ch, 1011, false);
  const cumulusTexB = createCumulusCloudTexture(cw, ch, 2029, false);
  const cumulusTexC = createCumulusCloudTexture(cw, ch, 3037, false);
  const stormTex = createCumulusCloudTexture(cw, ch, 4049, true);
  const wispTex = createCirrusStreakTexture(quality === 'low' ? 128 : 256, 5051);
  disposables.push(cumulusTexA, cumulusTexB, cumulusTexC, stormTex, wispTex);

  type CloudCategory =
    | 'cumulus'
    | 'cirrus'
    | 'stratus'
    | 'cumulonimbus'
    | 'altocumulus'
    | 'mountain_fog'
    | 'desert_dust';

  interface CloudCluster {
    category: CloudCategory;
    obj: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    bx: number;
    by: number;
    bz: number;
    speed: number;
    baseOpacity: number;
    phase: number;
  }

  const clouds: CloudCluster[] = [];
  const rng = mulberry32(990711);
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(planeGeo);

  const countScale =
    quality === 'low' ? 0.55
      : quality === 'medium' ? 0.8
        : quality === 'high' ? 1.0
          : 1.25;

  const spawnCloud = (
    category: CloudCategory,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    opacity: number,
    speed: number,
    colorHex: string,
    tex: THREE.Texture,
    flat = false,
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: category === 'mountain_fog' || category === 'desert_dust',
    });
    const m = new THREE.Mesh(planeGeo, mat);
    m.scale.set(w, h, 1);
    m.position.set(x, y, z);
    if (flat) m.rotation.x = -Math.PI * 0.5;
    group.add(m);
    disposables.push(mat);
    clouds.push({
      category,
      obj: m,
      mat,
      bx: x,
      by: y,
      bz: z,
      speed,
      baseOpacity: opacity,
      phase: rng() * Math.PI * 2,
    });
  };

  const cumulusTexs = [cumulusTexA, cumulusTexB, cumulusTexC];

  // 1) Hero Cumulus Ring across the clear sky & horizon (matching the photo!)
  const heroCumulusCount = Math.round(22 * countScale);
  for (let i = 0; i < heroCumulusCount; i++) {
    const ang = (i / heroCumulusCount) * Math.PI * 2 + (rng() - 0.5) * 0.18;
    const isNear = i % 3 !== 0;
    const dist = isNear ? 250 + rng() * 140 : 390 + rng() * 90;
    const height = isNear ? 112 + rng() * 48 : 66 + rng() * 32;
    const cwS = isNear ? 120 + rng() * 75 : 95 + rng() * 55;
    spawnCloud(
      'cumulus',
      Math.cos(ang) * dist,
      height,
      Math.sin(ang) * dist,
      cwS,
      cwS * 0.52,
      0.94,
      2.6 + rng() * 1.8,
      '#ffffff',
      cumulusTexs[i % cumulusTexs.length],
    );
  }
  // 2) Cirrus high wispy streaks
  for (let i = 0; i < Math.round(10 * countScale); i++) {
    spawnCloud('cirrus', (rng() - 0.5) * 780, 215 + rng() * 28, (rng() - 0.5) * 780, 175 + rng() * 80, 72 + rng() * 30, 0.36, 1.5 + rng() * 1.0, '#f8fbff', wispTex, true);
  }
  // 3) Stratus overcast blankets (only visible in fog/rain)
  for (let i = 0; i < Math.round(6 * countScale); i++) {
    spawnCloud('stratus', (rng() - 0.5) * 720, 108 + rng() * 16, (rng() - 0.5) * 720, 210 + rng() * 70, 140 + rng() * 45, 0.14, 2.0, '#cbd5e1', wispTex, true);
  }
  // 4) Cumulonimbus towering storm clouds
  for (let i = 0; i < Math.round(6 * countScale); i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.4;
    spawnCloud('cumulonimbus', Math.cos(ang) * 340, 132, Math.sin(ang) * 340, 185, 118, 0.12, 3.4, '#b8c4d4', stormTex);
  }
  // 5) Altocumulus dappled mid-altitude puffs
  for (let i = 0; i < Math.round(10 * countScale); i++) {
    spawnCloud('altocumulus', (rng() - 0.5) * 760, 176 + rng() * 22, (rng() - 0.5) * 760, 110 + rng() * 45, 58 + rng() * 22, 0.42, 2.2 + rng() * 1.2, '#f8fafc', cumulusTexs[i % cumulusTexs.length], true);
  }
  // 6) Low mountain valley fog wisps around tall canyon/spire regions
  const fogSpots: Array<[number, number, number]> = [
    [-245, 24, -215], [270, 42, -245], [0, 32, -295], [-265, 20, 175],
    [210, 16, 165], [365, 30, -40], [-360, 24, -35], [315, 28, 255],
  ];
  for (const [fx, fy, fz] of fogSpots) {
    spawnCloud('mountain_fog', fx, fy, fz, 84, 34, 0.2, 0.7, '#eef6fc', wispTex);
  }
  // 7) Desert dust clouds along outer dunes during windstorms
  for (let i = 0; i < Math.round(6 * countScale); i++) {
    spawnCloud('desert_dust', (rng() - 0.5) * 520, 16 + rng() * 12, (rng() - 0.5) * 520, 145, 42, 0.08, 5.4, '#d8b07b', wispTex);
  }

  // ── 4. Dynamic Moving Ground Cloud Shadows ──
  const shadowMat = new THREE.MeshBasicMaterial({
    map: wispTex,
    color: '#1b1a18',
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI * 0.5);
  disposables.push(shadowMat, shadowGeo);

  const cloudShadows: Array<{ mesh: THREE.Mesh; bx: number; bz: number; speed: number }> = [];
  const shCount = quality === 'low' ? 4 : 8;
  for (let i = 0; i < shCount; i++) {
    const sm = new THREE.Mesh(shadowGeo, shadowMat);
    const sx = (rng() - 0.5) * 440;
    const sz = (rng() - 0.5) * 440;
    sm.position.set(sx, 0.35, sz);
    sm.scale.set(96 + rng() * 48, 1, 68 + rng() * 36);
    group.add(sm);
    cloudShadows.push({ mesh: sm, bx: sx, bz: sz, speed: 3.0 + rng() * 1.8 });
  }

  // ── 5. Subtle Golden-Hour God Rays ──
  const rayMat = new THREE.MeshBasicMaterial({
    color: '#ffe4a8',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const rayGeo = new THREE.ConeGeometry(16, 110, 12, 1, true);
  const godRays: THREE.Mesh[] = [];
  if (quality !== 'low') {
    for (let i = 0; i < 3; i++) {
      const rm = new THREE.Mesh(rayGeo, rayMat);
      rm.position.set((i - 1) * 58, 42, -90 - i * 28);
      rm.rotation.z = 0.42;
      group.add(rm);
      godRays.push(rm);
    }
  }
  disposables.push(rayMat, rayGeo);

  const tmpTop = new THREE.Color();
  const tmpMid = new THREE.Color();
  const tmpHor = new THREE.Color();
  const tmpSunCol = new THREE.Color();
  const tmpCloudTint = new THREE.Color();

  const update = (
    dt: number,
    timeSec: number,
    dayTime01: number,
    weather: WeatherMode,
    stormIntensity: number,
    px: number,
    pz: number,
  ) => {
    skyDome.position.set(px, 0, pz);

    const angle = dayTime01 * Math.PI * 2;
    const elev = Math.sin(angle - Math.PI * 0.5);
    const sx = Math.cos(angle) * 0.85;
    const sy = elev;
    const sz = 0.42;
    skyUniforms.uSunDir.value.set(sx, sy, sz).normalize();

    const isRain = weather === 'rain' || weather === 'thunderstorm';
    const isFog = weather === 'fog';
    const isStorm = weather === 'sandstorm';
    const isGolden = elev > -0.06 && elev < 0.28;
    const isNight = elev <= -0.06;

    if (isStorm) {
      tmpTop.set('#8f6840'); tmpMid.set('#bd8e59'); tmpHor.set('#d4a66e'); tmpSunCol.set('#ffd299');
    } else if (isRain) {
      tmpTop.set('#2c3947'); tmpMid.set('#4c5c6e'); tmpHor.set('#738291'); tmpSunCol.set('#cfd8e3');
    } else if (isFog) {
      tmpTop.set('#7f8a94'); tmpMid.set('#b4afa3'); tmpHor.set('#d4cab6'); tmpSunCol.set('#f0e8d8');
    } else if (isNight) {
      tmpTop.set('#081020'); tmpMid.set('#142038'); tmpHor.set('#25314a'); tmpSunCol.set('#9ab8e6');
    } else if (isGolden) {
      tmpTop.set('#2c5896'); tmpMid.set('#d4845a'); tmpHor.set('#f5be84'); tmpSunCol.set('#ffd48a');
    } else {
      tmpTop.set('#0c72ba'); tmpMid.set('#3ca2de'); tmpHor.set('#bfe2f5'); tmpSunCol.set('#fff5d6');
    }

    skyUniforms.uTopColor.value.copy(tmpTop);
    skyUniforms.uMidColor.value.copy(tmpMid);
    skyUniforms.uHorizonColor.value.copy(tmpHor);
    skyUniforms.uSunColor.value.copy(tmpSunCol);
    skyUniforms.uHaze.value = isFog ? 0.78 : isStorm ? 0.68 : isRain ? 0.42 : 0.16;

    moonMesh.visible = isNight || isGolden;
    moonMesh.position.set(px - sx * 360, Math.max(40, -sy * 320 + 60), pz - sz * 360);
    moonMesh.lookAt(px, 0, pz);

    if (isNight) tmpCloudTint.set('#4b5d7a');
    else if (isGolden) tmpCloudTint.set('#ffd8b5');
    else if (isRain) tmpCloudTint.set('#8090a4');
    else if (isStorm) tmpCloudTint.set('#d8ac72');
    else tmpCloudTint.set('#ffffff');

    const windBoost = 1 + stormIntensity * 2.0;
    for (const c of clouds) {
      if (c.category !== 'mountain_fog') {
        c.bx += c.speed * windBoost * dt;
        if (c.bx > 440) c.bx -= 880;
        c.obj.position.set(c.bx, c.by + Math.sin(timeSec * 0.25 + c.phase) * 0.9, c.bz);
      } else {
        c.obj.position.set(
          c.bx + Math.sin(timeSec * 0.12 + c.phase) * 14,
          c.by + Math.cos(timeSec * 0.22 + c.phase) * 1.1,
          c.bz,
        );
      }

      // Vertical cloud sprites smoothly face the player so cumulus volume NEVER turns edge-on/flat!
      if (c.category === 'cumulus' || c.category === 'cumulonimbus' || c.category === 'mountain_fog' || c.category === 'desert_dust') {
        c.obj.lookAt(px, c.by, pz);
      }

      let op = c.baseOpacity;
      if (c.category === 'cumulus') op = isFog ? 0.35 : isStorm ? 0.55 : isRain ? 0.85 : 0.94;
      if (c.category === 'cumulonimbus') op = isRain ? 0.9 : isStorm ? 0.36 : 0.08;
      if (c.category === 'stratus') op = isRain || isFog ? 0.58 : 0.0;
      if (c.category === 'mountain_fog') op = isFog || isRain ? 0.44 : 0.2;
      if (c.category === 'desert_dust') op = isStorm ? 0.54 : Math.max(0.0, stormIntensity * 0.32);
      if (isNight) op *= 0.5;
      c.mat.opacity = op;
      c.mat.color.copy(tmpCloudTint);
    }

    shadowMat.opacity = isNight || isFog || isRain ? 0.0 : isStorm ? 0.08 : 0.14;
    for (const s of cloudShadows) {
      s.bx += s.speed * windBoost * dt;
      if (s.bx > 260) s.bx -= 520;
      s.mesh.position.set(s.bx, 0.35, s.bz);
    }

    const rayOp = !isRain && !isStorm && !isFog && isGolden ? 0.09 : 0.0;
    rayMat.opacity = rayOp;
    for (let i = 0; i < godRays.length; i++) {
      godRays[i].visible = rayOp > 0.005;
      godRays[i].position.x = px + (i - 1) * 62 + Math.sin(timeSec * 0.12 + i) * 6;
      godRays[i].position.z = pz - 95 - i * 24;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return { group, update, dispose };
}
