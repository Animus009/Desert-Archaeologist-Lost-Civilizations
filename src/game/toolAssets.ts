import * as THREE from 'three';
import type { PbrMaterialSet } from './textures';

/** Shared procedural PBR textures for realistic archaeological expedition tools */
interface ToolTexSet {
  steel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  aluminum: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  dustyPlastic: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  bristles: THREE.MeshStandardMaterial;
  sandDust: THREE.MeshStandardMaterial;
  skinHand: THREE.MeshStandardMaterial;
  tapeYellow: THREE.MeshStandardMaterial;
}

let cachedMats: ToolTexSet | null = null;

function makeGrainCanvas(w: number, h: number, baseHex: string, streakHex: string, scratchAlpha: number, vertical = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = streakHex;
  for (let i = 0; i < 120; i++) {
    ctx.globalAlpha = 0.08 + ((i * 37) % 10) * 0.015;
    const pos = ((i * 53) % (vertical ? w : h));
    if (vertical) ctx.fillRect(pos, 0, 1 + (i % 3), h);
    else ctx.fillRect(0, pos, w, 1 + (i % 3));
  }
  if (scratchAlpha > 0) {
    ctx.strokeStyle = `rgba(240,235,220,${scratchAlpha})`;
    ctx.lineWidth = 1;
    for (let s = 0; s < 36; s++) {
      ctx.globalAlpha = 0.14 + (s % 5) * 0.04;
      const sx = (s * 71) % w;
      const sy = (s * 43) % h;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + ((s % 7) - 3) * 14, sy + ((s % 5) - 2) * 10);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return c;
}

function makeKnurlCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#252629';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#3c3e44';
  ctx.lineWidth = 2;
  for (let i = -128; i < 256; i += 10) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128); ctx.stroke();
  }
  return c;
}

function getToolMats(): ToolTexSet {
  if (cachedMats) return cachedMats;

  const steelTex = new THREE.CanvasTexture(makeGrainCanvas(256, 256, '#8e959c', '#585e64', 0.35));
  steelTex.colorSpace = THREE.SRGBColorSpace;
  steelTex.wrapS = steelTex.wrapT = THREE.RepeatWrapping;

  const alumTex = new THREE.CanvasTexture(makeGrainCanvas(256, 256, '#b7bcc2', '#7d838a', 0.25));
  alumTex.colorSpace = THREE.SRGBColorSpace;
  alumTex.wrapS = alumTex.wrapT = THREE.RepeatWrapping;

  const woodTex = new THREE.CanvasTexture(makeGrainCanvas(256, 256, '#7a5230', '#482d17', 0.08, true));
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;

  const rubberTex = new THREE.CanvasTexture(makeKnurlCanvas());
  rubberTex.colorSpace = THREE.SRGBColorSpace;
  rubberTex.wrapS = rubberTex.wrapT = THREE.RepeatWrapping;
  rubberTex.repeat.set(3, 3);

  const leatherTex = new THREE.CanvasTexture(makeGrainCanvas(128, 128, '#5d3821', '#382012', 0.14));
  leatherTex.colorSpace = THREE.SRGBColorSpace;

  cachedMats = {
    steel: new THREE.MeshStandardMaterial({ map: steelTex, metalness: 0.86, roughness: 0.34 }),
    darkSteel: new THREE.MeshStandardMaterial({ map: steelTex, color: '#454a52', metalness: 0.88, roughness: 0.38 }),
    aluminum: new THREE.MeshStandardMaterial({ map: alumTex, metalness: 0.82, roughness: 0.28 }),
    brass: new THREE.MeshStandardMaterial({ color: '#c49642', metalness: 0.88, roughness: 0.28 }),
    copper: new THREE.MeshStandardMaterial({ color: '#b86842', metalness: 0.82, roughness: 0.32 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82, metalness: 0.02 }),
    rubber: new THREE.MeshStandardMaterial({ map: rubberTex, bumpMap: rubberTex, bumpScale: 0.02, roughness: 0.92, metalness: 0.04 }),
    leather: new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.84, metalness: 0.03 }),
    dustyPlastic: new THREE.MeshStandardMaterial({ color: '#2b2926', roughness: 0.72, metalness: 0.08 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#b6d6e6', roughness: 0.06, metalness: 0.05, clearcoat: 1.0, transparent: true, opacity: 0.45 }),
    bristles: new THREE.MeshStandardMaterial({ color: '#c9a66b', roughness: 0.94, metalness: 0.0 }),
    sandDust: new THREE.MeshStandardMaterial({ color: '#b89460', roughness: 0.96, metalness: 0.0 }),
    skinHand: new THREE.MeshStandardMaterial({ color: '#c6936c', roughness: 0.78, metalness: 0.02 }),
    tapeYellow: new THREE.MeshStandardMaterial({ color: '#d89b24', roughness: 0.42, metalness: 0.1 }),
  };
  return cachedMats;
}

/** Live updatable LCD display helper attached to Detector & Scanner meshes */
export interface LiveScreenController {
  update: (strength: number, distM: number, label?: string) => void;
}

const SCREEN_CTRLS = new WeakMap<THREE.Object3D, LiveScreenController>();

export function updateToolLiveScreen(toolMesh: THREE.Object3D | null, strength: number, distM: number, label?: string): void {
  if (!toolMesh) return;
  const ctrl = SCREEN_CTRLS.get(toolMesh);
  if (ctrl) ctrl.update(strength, distM, label);
}

/** Dispose per-instance geometries, dynamic LCD materials, and canvas textures when swapping tools */
export function disposeToolObject(toolMesh: THREE.Object3D | null): void {
  if (!toolMesh) return;
  const sharedMats = cachedMats ? new Set<THREE.Material>(Object.values(cachedMats)) : new Set<THREE.Material>();
  toolMesh.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    const matsList = Array.isArray(mat) ? mat : mat ? [mat] : [];
    for (const m of matsList) {
      if (sharedMats.has(m)) continue;
      // Preserve shared world PbrMaterialSet textures/materials by checking for canvas-backed maps or non-shared emissive/basic mats
      const std = m as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
      if (std.map instanceof THREE.CanvasTexture) {
        std.map.dispose();
        std.dispose();
      } else if (m.type === 'MeshBasicMaterial' || child.name === 'storm_core' || (m as THREE.MeshStandardMaterial).emissiveIntensity !== undefined) {
        // Avoid disposing mats.forgedStorm (which has a real image/canvas map from textures.ts)
        if (!std.map) {
          m.dispose();
        }
      }
    }
  });
}

/** Create an ergonomic articulated gloved/bare right-hand grip holding a tool handle */
function makeErgonomicHand(m: ToolTexSet): THREE.Group {
  const h = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.18, 10), m.leather);
  sleeve.rotation.x = Math.PI * 0.45;
  sleeve.position.set(0.01, -0.1, 0.2);
  h.add(sleeve);

  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.009, 6, 14), m.brass);
  cuff.position.set(0.01, -0.088, 0.12);
  h.add(cuff);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.072, 0.105), m.skinHand);
  palm.position.set(0, -0.06, 0.06);
  h.add(palm);

  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.012, 0.068, 6), m.skinHand);
    f.rotation.z = Math.PI / 2;
    f.position.set(-0.022, -0.028 - i * 0.016, 0.032 + i * 0.014);
    h.add(f);
  }
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.013, 0.06, 6), m.skinHand);
  thumb.rotation.x = Math.PI * 0.35;
  thumb.position.set(0.042, -0.022, 0.035);
  h.add(thumb);
  return h;
}

/** Draw live crisp Metal Detector LCD screen */
function drawDetectorLcd(ctx: CanvasRenderingContext2D, strength: number, distM: number, label: string): void {
  ctx.fillStyle = '#0e1b18';
  ctx.fillRect(0, 0, 256, 128);
  // Subtle backlit grid
  ctx.strokeStyle = 'rgba(72, 210, 178, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke(); }
  for (let y = 0; y <= 128; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }

  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('TARGET ID', 12, 24);
  ctx.fillStyle = strength > 0.65 ? '#f59e0b' : '#7dd3fc';
  ctx.fillText(distM < 99 ? `${distM.toFixed(1)}m` : '--.-m', 186, 24);

  // Signal strength bar graph (10 segments)
  const bars = 10;
  const active = Math.round(Math.max(0, Math.min(1, strength)) * bars);
  for (let i = 0; i < bars; i++) {
    const bx = 14 + i * 23;
    const bh = 18 + i * 4.5;
    const by = 92 - bh;
    ctx.fillStyle = i < active ? (i >= 7 ? '#ef4444' : i >= 4 ? '#f59e0b' : '#34d399') : 'rgba(255,255,255,0.12)';
    ctx.fillRect(bx, by, 18, bh);
  }

  ctx.fillStyle = '#e5f5f0';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(label.slice(0, 18).toUpperCase(), 14, 118);
  // Battery icon
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 2;
  ctx.strokeRect(216, 103, 26, 13);
  ctx.fillStyle = '#34d399';
  ctx.fillRect(219, 106, 19, 7);
  ctx.fillRect(243, 106, 3, 7);
}

/** Draw live sweeping radar oscilloscope for Ground Pulse Scanner */
function drawScannerLcd(ctx: CanvasRenderingContext2D, strength: number, distM: number, phase: number): void {
  ctx.fillStyle = '#091521';
  ctx.fillRect(0, 0, 256, 160);
  const cx = 88;
  const cy = 80;
  ctx.strokeStyle = 'rgba(56,189,248,0.35)';
  ctx.lineWidth = 1.5;
  for (const r of [20, 42, 64]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(cx - 66, cy); ctx.lineTo(cx + 66, cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy - 66); ctx.lineTo(cx, cy + 66); ctx.stroke();

  // Rotating radar sweep line
  const a = phase * 3.2;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62);
  ctx.stroke();

  if (strength > 0.05) {
    const bd = (1 - Math.min(1, strength)) * 52 + 8;
    ctx.fillStyle = strength > 0.65 ? '#f59e0b' : '#38bdf8';
    ctx.beginPath(); ctx.arc(cx + bd * 0.6, cy - bd * 0.45, 5 + strength * 4, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('DEPTH SCAN', 164, 34);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`${Math.round(strength * 100)}%`, 166, 68);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '14px monospace';
  ctx.fillText(distM < 99 ? `RNG ${distM.toFixed(1)}m` : 'RNG --', 166, 102);
  ctx.fillStyle = strength > 0.55 ? '#f59e0b' : '#34d399';
  ctx.fillText(strength > 0.55 ? 'RELIC LOCK' : 'SWEEPING', 166, 134);
}

/** Build detailed AAA-quality composite 3D tool mesh for first-person & third-person equipment */
export function buildDetailedToolMesh(
  toolId: string,
  mats: PbrMaterialSet,
  opts?: { digLevel?: number },
): THREE.Group {
  const m = getToolMats();
  const g = new THREE.Group();
  const digLv = Math.max(1, Math.min(3, opts?.digLevel ?? 1));
  g.add(makeErgonomicHand(m));

  if (toolId === 'detector') {
    // ── Professional Handheld Metal Detector with LIVE LCD Screen, Coiled Cable & Dual-D Coil ──
    const shaftGrp = new THREE.Group();
    shaftGrp.name = 'detector_sweep';

    // Upper padded armrest cuff + stitched leather forearm strap
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.14, 14, 1, true, 0, Math.PI * 1.25), m.dustyPlastic);
    cuff.rotation.set(Math.PI * 0.42, 0, Math.PI * 0.88);
    cuff.position.set(0.0, 0.06, 0.18);
    shaftGrp.add(cuff);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.009, 6, 18, Math.PI * 1.2), m.leather);
    strap.position.set(0, 0.06, 0.18);
    shaftGrp.add(strap);

    // Knurled rubber grip & control box mount
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.18, 12), m.rubber);
    grip.position.set(0, -0.02, 0.02);
    grip.rotation.x = 0.25;
    shaftGrp.add(grip);

    // Angled electronics control housing with screws & tactile buttons
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.072, 0.13), m.dustyPlastic);
    pod.position.set(0, 0.09, -0.06);
    pod.rotation.x = -0.35;
    shaftGrp.add(pod);
    const podBezel = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.062, 0.012), m.darkSteel);
    podBezel.position.set(0, 0.108, -0.002);
    podBezel.rotation.x = -0.35;
    shaftGrp.add(podBezel);

    // Live LCD screen canvas!
    const lcdCanvas = document.createElement('canvas');
    lcdCanvas.width = 256;
    lcdCanvas.height = 128;
    const lcdCtx = lcdCanvas.getContext('2d')!;
    drawDetectorLcd(lcdCtx, 0, 99, 'READY');
    const lcdTex = new THREE.CanvasTexture(lcdCanvas);
    lcdTex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.092, 0.048),
      new THREE.MeshBasicMaterial({ map: lcdTex }),
    );
    screen.position.set(0, 0.112, 0.007);
    screen.rotation.x = -0.35;
    shaftGrp.add(screen);

    // Tactile power & sensitivity buttons + signal LED
    const ledMat = new THREE.MeshStandardMaterial({ color: '#34d399', emissive: '#34d399', emissiveIntensity: 0.65, roughness: 0.2 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), ledMat);
    led.position.set(0.04, 0.13, -0.01);
    shaftGrp.add(led);
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), m.brass);
      btn.rotation.x = Math.PI / 2 - 0.35;
      btn.position.set(-0.025 + b * 0.025, 0.072, -0.01);
      shaftGrp.add(btn);
    }

    // Telescoping anodized aluminum adjustable shaft + brass cam-lock collar
    const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.44, 10), m.aluminum);
    upperShaft.rotation.x = Math.PI * 0.31;
    upperShaft.position.set(0, -0.04, -0.18);
    shaftGrp.add(upperShaft);
    const lockCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.055, 10), m.brass);
    lockCollar.rotation.x = Math.PI * 0.31;
    lockCollar.position.set(0, -0.13, -0.35);
    shaftGrp.add(lockCollar);
    const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.42, 10), m.darkSteel);
    lowerShaft.rotation.x = Math.PI * 0.31;
    lowerShaft.position.set(0, -0.22, -0.5);
    shaftGrp.add(lowerShaft);

    // Coiled spiral cable wrapped neatly around the telescoping shaft
    const coilPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = t * Math.PI * 10;
      const y = -0.02 - t * 0.28;
      const z = -0.14 - t * 0.48;
      coilPts.push(new THREE.Vector3(Math.cos(a) * 0.024, y + Math.sin(a) * 0.016, z));
    }
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 56, 0.0045, 5, false), m.rubber);
    shaftGrp.add(cable);

    // Articulated Y-yoke & Dual-D Waterproof Search Coil
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.05), m.dustyPlastic);
    yoke.position.set(0, -0.31, -0.66);
    shaftGrp.add(yoke);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.072, 8), m.brass);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0, -0.31, -0.66);
    shaftGrp.add(bolt);

    const coilRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 10, 28), m.dustyPlastic);
    coilRim.rotation.x = Math.PI / 2;
    coilRim.position.set(0, -0.32, -0.66);
    shaftGrp.add(coilRim);
    const coilBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.31), m.darkSteel);
    coilBar.position.set(0, -0.32, -0.66);
    shaftGrp.add(coilBar);
    const coilSkid = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.01, 6, 28), m.sandDust);
    coilSkid.rotation.x = Math.PI / 2;
    coilSkid.position.set(0, -0.336, -0.66);
    shaftGrp.add(coilSkid);

    g.add(shaftGrp);
    let lastDraw = 0;
    SCREEN_CTRLS.set(g, {
      update: (strength, distM, label = 'SCANNING') => {
        const now = performance.now();
        if (now - lastDraw < 110) return;
        lastDraw = now;
        drawDetectorLcd(lcdCtx, strength, distM, label);
        lcdTex.needsUpdate = true;
        if (strength > 0.65) { ledMat.color.set('#ef4444'); ledMat.emissive.set('#ef4444'); ledMat.emissiveIntensity = 1.8; }
        else if (strength > 0.3) { ledMat.color.set('#f59e0b'); ledMat.emissive.set('#f59e0b'); ledMat.emissiveIntensity = 1.2; }
        else { ledMat.color.set('#34d399'); ledMat.emissive.set('#34d399'); ledMat.emissiveIntensity = 0.5; }
      },
    });
    return g;
  }

  if (toolId === 'scanner') {
    // ── Ruggedized Digital Ground Pulse Scanner with LIVE Sonar Radar Display ──
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.065), m.dustyPlastic);
    body.position.set(0, 0.14, -0.14);
    body.rotation.x = -0.45;
    g.add(body);
    // Side rubber bumper guards
    for (const sx of [-0.082, 0.082]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.25, 0.078), m.rubber);
      bumper.position.set(sx, 0.14, -0.14);
      bumper.rotation.x = -0.45;
      g.add(bumper);
    }
    // Live sweeping oscilloscope radar screen
    const sCanvas = document.createElement('canvas');
    sCanvas.width = 256;
    sCanvas.height = 160;
    const sCtx = sCanvas.getContext('2d')!;
    drawScannerLcd(sCtx, 0, 99, 0);
    const sTex = new THREE.CanvasTexture(sCanvas);
    sTex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.095), new THREE.MeshBasicMaterial({ map: sTex }));
    scr.position.set(0, 0.18, -0.1);
    scr.rotation.x = -0.45;
    g.add(scr);
    // Tactical buttons
    for (let i = 0; i < 4; i++) {
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.016, 0.014), i === 0 ? m.brass : m.aluminum);
      btn.position.set(-0.045 + i * 0.03, 0.085, -0.09);
      btn.rotation.x = -0.45;
      g.add(btn);
    }
    // RF Antenna & forward parabolic ground-pulse dish
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.16, 6), m.darkSteel);
    ant.position.set(0.055, 0.3, -0.22);
    g.add(ant);
    const dish = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 8, 22), mats.forgedStorm);
    dish.position.set(0, 0.16, -0.24);
    dish.rotation.x = -0.3;
    g.add(dish);
    const emitter = new THREE.Mesh(
      new THREE.CircleGeometry(0.078, 18),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.75, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    emitter.position.set(0, 0.16, -0.242);
    emitter.rotation.x = -0.3;
    g.add(emitter);

    let lastDraw = 0;
    SCREEN_CTRLS.set(g, {
      update: (strength, distM) => {
        const now = performance.now();
        if (now - lastDraw < 90) return;
        lastDraw = now;
        drawScannerLcd(sCtx, strength, distM, now / 1000);
        sTex.needsUpdate = true;
      },
    });
    return g;
  }

  if (toolId === 'brush') {
    // ── Fine Archaeological Brush (turned wood, crimped metal ferrule, layered natural bristles) ──
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 0.34, 12), m.wood);
    handle.rotation.x = Math.PI * 0.28;
    handle.position.set(0, 0.08, -0.1);
    g.add(handle);
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.019, 0.068, 12), m.aluminum);
    ferrule.scale.set(1.35, 1.0, 0.55);
    ferrule.rotation.x = Math.PI * 0.28;
    ferrule.position.set(0, 0.19, -0.21);
    g.add(ferrule);
    for (let i = -2; i <= 2; i++) {
      const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.095, 0.014 + (2 - Math.abs(i)) * 0.004), m.bristles);
      tuft.rotation.x = Math.PI * 0.28;
      tuft.position.set(i * 0.016, 0.235, -0.265);
      g.add(tuft);
    }
    return g;
  }

  if (toolId === 'shovel') {
    // ── Authentic Archaeological Digging Spade (visibly upgraded by Dig Speed Level 1..3!) ──
    const bladeMat = digLv >= 3 ? m.darkSteel : digLv === 2 ? m.aluminum : m.steel;
    const collarMat = digLv >= 3 ? m.brass : digLv === 2 ? m.copper : m.darkSteel;

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.68, 10), m.wood);
    shaft.rotation.x = Math.PI * 0.28;
    shaft.position.set(0, 0.08, -0.2);
    g.add(shaft);

    // Steel socket ferrule & rivets
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.12, 10), collarMat);
    socket.rotation.x = Math.PI * 0.28;
    socket.position.set(0, -0.05, -0.34);
    g.add(socket);

    // Contoured beveled steel digging blade with foot tread
    const shape = new THREE.Shape();
    shape.moveTo(-0.095, 0.14);
    shape.lineTo(0.095, 0.14);
    shape.lineTo(0.082, -0.05);
    shape.quadraticCurveTo(0, -0.17, -0.082, -0.05);
    shape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 });
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.x = -Math.PI * 0.22;
    blade.position.set(0, -0.13, -0.45);
    g.add(blade);

    // Fine sand patina coating on digging edge
    const dirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.018), m.sandDust);
    dirt.rotation.x = -Math.PI * 0.22;
    dirt.position.set(0, -0.19, -0.5);
    g.add(dirt);

    // Upper D-ring grip collar on rear shaft
    const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.01, 6, 14, Math.PI), m.rubber);
    dRing.position.set(0, 0.24, 0.04);
    dRing.rotation.x = Math.PI * 0.72;
    g.add(dRing);
    return g;
  }

  if (toolId === 'hammer') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.44, 10), m.wood);
    handle.position.set(0, 0.14, -0.12);
    handle.rotation.x = Math.PI * 0.18;
    g.add(handle);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.027, 0.14, 10), m.leather);
    grip.position.set(0, 0.02, -0.04);
    grip.rotation.x = Math.PI * 0.18;
    g.add(grip);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.088, 0.092), m.darkSteel);
    head.position.set(0, 0.34, -0.2);
    g.add(head);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.06), m.brass);
    collar.position.set(0, 0.285, -0.18);
    g.add(collar);
    return g;
  }

  if (toolId === 'watering_can') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.118, 0.22, 16), m.copper);
    body.position.set(0, 0.08, -0.16);
    g.add(body);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.009, 6, 18), m.brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.19, -0.16);
    g.add(rim);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.24, 10), m.copper);
    spout.rotation.x = -Math.PI * 0.34;
    spout.position.set(0, 0.15, -0.32);
    g.add(spout);
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.02, 0.036, 12), m.brass);
    rose.rotation.x = -Math.PI * 0.34;
    rose.position.set(0, 0.21, -0.43);
    g.add(rose);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.011, 8, 18, Math.PI * 1.15), m.brass);
    handle.rotation.z = Math.PI * 0.45;
    handle.rotation.y = Math.PI / 2;
    handle.position.set(0, 0.2, -0.14);
    g.add(handle);
    return g;
  }

  if (toolId === 'saber') {
    const shape = new THREE.Shape();
    shape.moveTo(-0.018, 0);
    shape.lineTo(0.018, 0);
    shape.quadraticCurveTo(0.025, 0.3, 0.075, 0.56);
    shape.lineTo(0.032, 0.62);
    shape.quadraticCurveTo(-0.005, 0.32, -0.018, 0);
    const bGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
    const blade = new THREE.Mesh(bGeo, m.steel);
    blade.position.set(0, 0.08, -0.08);
    blade.rotation.set(-0.2, Math.PI / 2, 0);
    g.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.028, 0.16), m.brass);
    guard.position.set(0, 0.07, -0.05);
    g.add(guard);
    const knuckle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.009, 6, 14, Math.PI), m.brass);
    knuckle.rotation.y = Math.PI / 2;
    knuckle.position.set(0, 0.01, -0.02);
    g.add(knuckle);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.16, 10), m.leather);
    grip.position.set(0, -0.02, 0.02);
    g.add(grip);
    return g;
  }

  if (toolId === 'storm_breaker') {
    // Hero Siege Tool: Heavy dark forged hammer, riveted steel plates, crackling plasma core!
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.74, 12), mats.forgedStorm);
    shaft.rotation.x = Math.PI * 0.12;
    shaft.position.set(0, 0.16, -0.14);
    g.add(shaft);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.2, 10), m.leather);
    wrap.rotation.x = Math.PI * 0.12;
    wrap.position.set(0, 0.0, -0.04);
    g.add(wrap);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.42), mats.forgedStorm);
    head.position.set(0, 0.44, -0.26);
    g.add(head);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 1),
      new THREE.MeshStandardMaterial({ color: 0x7be3ff, emissive: 0x38bdf8, emissiveIntensity: 2.6, roughness: 0.1 }),
    );
    core.position.set(0, 0.44, -0.26);
    core.name = 'storm_core';
    g.add(core);
    const arc1 = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.014, 6, 18), new THREE.MeshBasicMaterial({ color: 0x7be3ff }));
    arc1.position.set(0, 0.44, -0.26);
    arc1.name = 'storm_arc_1';
    g.add(arc1);
    const arc2 = arc1.clone();
    arc2.rotation.y = Math.PI / 2;
    arc2.name = 'storm_arc_2';
    g.add(arc2);
    return g;
  }

  // Bonus realistic expedition tools ready for future expansion slots (pickaxe, trowel, compass, camera, flashlight, lantern, gps, tape, crowbar, kit)
  if (toolId === 'lantern') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.04, 12), m.brass);
    base.position.set(0, 0.02, -0.16);
    g.add(base);
    const globe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.062, 0.15, 12),
      new THREE.MeshStandardMaterial({ color: '#ffdf9a', emissive: '#ffaa38', emissiveIntensity: 1.8, transparent: true, opacity: 0.85 }),
    );
    globe.position.set(0, 0.115, -0.16);
    g.add(globe);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.055, 12), m.brass);
    cap.position.set(0, 0.215, -0.16);
    g.add(cap);
    return g;
  }

  // Fallback compact hand trowel
  const tHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.16, 10), m.wood);
  tHandle.rotation.x = Math.PI * 0.4;
  tHandle.position.set(0, 0.02, -0.06);
  g.add(tHandle);
  const tBlade = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), m.steel);
  tBlade.scale.set(1, 1, 0.2);
  tBlade.rotation.x = -Math.PI * 0.5;
  tBlade.position.set(0, 0.01, -0.22);
  g.add(tBlade);
  return g;
}
