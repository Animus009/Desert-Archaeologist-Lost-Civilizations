import * as THREE from 'three';

export interface PbrMaterialSet {
  sand: THREE.MeshStandardMaterial;
  sandstone: THREE.MeshStandardMaterial;
  mudbrick: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  reinforced: THREE.MeshStandardMaterial;
  marble: THREE.MeshPhysicalMaterial;
  metal: THREE.MeshPhysicalMaterial;
  forgedStorm: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  soil: THREE.MeshStandardMaterial;
  soilWet: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  palmBark: THREE.MeshStandardMaterial;
  palmLeaf: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  gold: THREE.MeshPhysicalMaterial;
  fabricTeal: THREE.MeshStandardMaterial;
  fabricCrimson: THREE.MeshStandardMaterial;
  fabricSaffron: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  skinBump: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  scaleBump: THREE.CanvasTexture;
  waterfallFoam: THREE.CanvasTexture;
  leather: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(canvas: HTMLCanvasElement, isColor: boolean, maxAniso: number, repeat = 2): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Generate paired Albedo + Bump/Normal-like Height + Roughness procedural CanvasTextures */
function createSandMaps(size: number, maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size);
  const [cb, b] = makeCanvas(size);
  const [cr, r] = makeCanvas(size);

  const imgA = a.createImageData(size, size);
  const imgB = b.createImageData(size, size);
  const imgR = r.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const ripple = Math.sin(v * 7 + Math.sin(u * 2) * 1.1) * 0.5 + 0.5;
      const grain = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const g = Math.abs(grain);
      const lum = 0.8 + ripple * 0.14 + (g - 0.5) * 0.08;

      imgA.data[i] = Math.min(255, Math.round(224 * lum));
      imgA.data[i + 1] = Math.min(255, Math.round(186 * lum));
      imgA.data[i + 2] = Math.min(255, Math.round(126 * lum));
      imgA.data[i + 3] = 255;

      const h = Math.round((ripple * 0.72 + g * 0.28) * 255);
      imgB.data[i] = imgB.data[i + 1] = imgB.data[i + 2] = h;
      imgB.data[i + 3] = 255;

      const rv = Math.round((0.82 + (1 - ripple) * 0.14) * 255);
      imgR.data[i] = imgR.data[i + 1] = imgR.data[i + 2] = rv;
      imgR.data[i + 3] = 255;
    }
  }
  a.putImageData(imgA, 0, 0);
  b.putImageData(imgB, 0, 0);
  r.putImageData(imgR, 0, 0);

  return {
    map: finalizeTex(ca, true, maxAniso, 16),
    bump: finalizeTex(cb, false, maxAniso, 16),
    rough: finalizeTex(cr, false, maxAniso, 16),
  };
}

function createStoneBlockMaps(
  size: number,
  maxAniso: number,
  baseRgb: [number, number, number],
  mortarRgb: [number, number, number],
  rows: number,
  cols: number,
  roughBase: number,
  repeat = 2,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size);
  const [cb, b] = makeCanvas(size);

  a.fillStyle = `rgb(${mortarRgb[0]},${mortarRgb[1]},${mortarRgb[2]})`;
  a.fillRect(0, 0, size, size);
  b.fillStyle = 'rgb(40,40,40)';
  b.fillRect(0, 0, size, size);

  const bh = size / rows;
  const bw = size / cols;
  for (let row = 0; row < rows; row++) {
    const offset = (row % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const jitter = Math.sin(row * 17.3 + col * 31.7) * 14;
      const cr = Math.max(0, Math.min(255, Math.round(baseRgb[0] + jitter)));
      const cg = Math.max(0, Math.min(255, Math.round(baseRgb[1] + jitter * 0.9)));
      const cbv = Math.max(0, Math.min(255, Math.round(baseRgb[2] + jitter * 0.8)));
      a.fillStyle = `rgb(${cr},${cg},${cbv})`;
      const x = col * bw + offset + 3;
      const y = row * bh + 3;
      a.fillRect(x, y, bw - 6, bh - 6);

      // subtle weathering specks
      a.fillStyle = `rgba(0,0,0,${0.05 + roughBase * 0.06})`;
      for (let s = 0; s < 4; s++) {
        const sx = x + ((Math.sin(row * 11 + col * 7 + s * 19) * 0.5 + 0.5) * (bw - 12));
        const sy = y + ((Math.cos(row * 13 + col * 5 + s * 23) * 0.5 + 0.5) * (bh - 12));
        a.fillRect(sx, sy, 4 + s * 2, 2);
      }

      const bShade = 175 + Math.round(jitter * 2);
      b.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
      b.fillRect(x, y, bw - 6, bh - 6);
    }
  }

  return {
    map: finalizeTex(ca, true, maxAniso, repeat),
    bump: finalizeTex(cb, false, maxAniso, repeat),
  };
}

function createWoodMaps(size: number, maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size);
  const [cb, b] = makeCanvas(size);
  const plankCount = 4;
  const plankH = size / plankCount;
  const plankTones = [1.0, 0.91, 1.07, 0.95];

  for (let y = 0; y < size; y++) {
    const pIdx = Math.min(plankCount - 1, Math.floor(y / plankH));
    const localY = y - pIdx * plankH;
    const tone = plankTones[pIdx];
    const edgeDist = Math.min(localY, plankH - localY);
    const bevel = edgeDist < 5 ? 0.72 + (edgeDist / 5) * 0.28 : localY < 9 ? 1.08 : 1.0;
    const wave =
      Math.sin(y * 0.16 + pIdx * 1.9) * 14 +
      Math.sin(y * 0.58 - pIdx * 0.8) * 6 +
      Math.sin(y * 1.45 + pIdx * 3.1) * 3;
    const shade = (1 + wave * 0.0085) * tone * bevel;
    a.fillStyle = `rgb(${Math.min(255, Math.round(142 * shade))},${Math.min(255, Math.round(95 * shade))},${Math.min(255, Math.round(54 * shade))})`;
    a.fillRect(0, y, size, 1);
    const bv = Math.max(0, Math.min(255, Math.round((128 + wave * 3.6) * bevel)));
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(0, y, size, 1);
  }
  // Fine horizontal grain streaks
  for (let i = 0; i < Math.round(size * 0.9); i++) {
    const gx = (i * 53) % size;
    const gy = (i * 29) % size;
    const gw = 18 + (i % 46);
    a.fillStyle = i % 2 === 0 ? 'rgba(64,38,18,0.18)' : 'rgba(196,146,96,0.14)';
    a.fillRect(gx, gy, gw, 1);
  }
  // Subtle wood knots & plank joints + iron nail heads
  for (let p = 0; p < plankCount; p++) {
    const py = Math.round(p * plankH);
    const kx = ((p * 97 + 44) % (size - 40)) + 20;
    const ky = py + plankH * (0.38 + (p % 2) * 0.24);
    const kr = Math.max(4, size * 0.032);
    a.strokeStyle = 'rgba(54,30,14,0.34)';
    a.lineWidth = Math.max(1, size * 0.007);
    a.beginPath();
    a.ellipse(kx, ky, kr * 1.9, kr * 0.72, 0.06, 0, Math.PI * 2);
    a.stroke();
    a.fillStyle = 'rgba(46,24,10,0.45)';
    a.beginPath();
    a.ellipse(kx, ky, kr * 0.75, kr * 0.34, 0, 0, Math.PI * 2);
    a.fill();

    // Seam shadow
    if (p > 0) {
      a.fillStyle = 'rgba(26,15,6,0.72)';
      a.fillRect(0, py - 1, size, Math.max(2, Math.round(size * 0.011)));
      b.fillStyle = 'rgb(16,16,16)';
      b.fillRect(0, py - 1, size, Math.max(2, Math.round(size * 0.011)));
    }
    // Iron nail heads near staggered vertical joint
    const jx = ((p * Math.round(size * 0.37) + Math.round(size * 0.22)) % (size - 24)) + 12;
    a.fillStyle = 'rgba(32,20,10,0.5)';
    a.fillRect(jx, py, 2, plankH);
    const nr = Math.max(1.5, size * 0.009);
    for (const offY of [plankH * 0.26, plankH * 0.74]) {
      for (const offX of [-nr * 3.5, nr * 4.5]) {
        a.fillStyle = 'rgba(48,44,40,0.78)';
        a.beginPath();
        a.arc(jx + offX, py + offY, nr, 0, Math.PI * 2);
        a.fill();
        b.fillStyle = 'rgb(210,210,210)';
        b.beginPath();
        b.arc(jx + offX, py + offY, nr, 0, Math.PI * 2);
        b.fill();
      }
    }
  }
  return {
    map: finalizeTex(ca, true, maxAniso, 2),
    bump: finalizeTex(cb, false, maxAniso, 2),
  };
}

function createForgedStormMaps(size: number, maxAniso: number): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size);
  const [ce, e] = makeCanvas(size);
  a.fillStyle = '#1f2633';
  a.fillRect(0, 0, size, size);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, size, size);

  // Hammered dark steel facets
  for (let i = 0; i < 64; i++) {
    const x = ((i * 73) % size);
    const y = ((i * 137) % size);
    a.fillStyle = i % 2 === 0 ? 'rgba(56,66,88,0.38)' : 'rgba(18,22,30,0.4)';
    a.fillRect(x, y, 26, 18);
  }

  // Ancient glowing blue engravings
  a.strokeStyle = '#38bdf8';
  a.lineWidth = 3;
  e.strokeStyle = '#38bdf8';
  e.lineWidth = 4;
  for (let k = 0; k < 4; k++) {
    const y = (k + 0.5) * (size / 4);
    a.beginPath();
    e.beginPath();
    a.moveTo(0, y);
    e.moveTo(0, y);
    for (let x = 0; x <= size; x += 24) {
      const oy = y + (x % 48 === 0 ? -10 : 10);
      a.lineTo(x, oy);
      e.lineTo(x, oy);
    }
    a.stroke();
    e.stroke();
  }

  return {
    map: finalizeTex(ca, true, maxAniso, 1),
    emissive: finalizeTex(ce, true, maxAniso, 1),
  };
}

function createFabricMap(size: number, maxAniso: number, baseHex: string, stripeHex: string): THREE.CanvasTexture {
  const [ca, a] = makeCanvas(size);
  a.fillStyle = baseHex;
  a.fillRect(0, 0, size, size);

  // Subtle vertical cloth fold shading
  for (let x = 0; x < size; x += 2) {
    const fold = Math.sin((x / size) * Math.PI * 6) * 0.06;
    a.fillStyle = fold > 0 ? `rgba(255,248,232,${fold.toFixed(3)})` : `rgba(18,12,8,${(-fold).toFixed(3)})`;
    a.fillRect(x, 0, 2, size);
  }
  // Woven primary & secondary desert stripes
  const step = Math.max(24, Math.round(size / 8));
  for (let x = 0; x < size; x += step) {
    a.fillStyle = stripeHex;
    a.fillRect(x, 0, Math.round(step * 0.34), size);
    a.fillStyle = 'rgba(36,22,12,0.22)';
    a.fillRect(x - 2, 0, 2, size);
    a.fillRect(x + Math.round(step * 0.34), 0, 2, size);
    a.fillStyle = 'rgba(255,246,224,0.25)';
    a.fillRect(x + Math.round(step * 0.44), 0, Math.max(1, Math.round(step * 0.08)), size);
  }
  // Geometric diamond border band
  const bandY = Math.round(size * 0.84);
  a.fillStyle = 'rgba(30,18,10,0.28)';
  a.fillRect(0, bandY, size, Math.max(6, Math.round(size * 0.08)));
  a.fillStyle = stripeHex;
  const dStep = Math.max(10, Math.round(size / 18));
  for (let dx = dStep * 0.5; dx < size; dx += dStep) {
    a.beginPath();
    a.moveTo(dx, bandY + 2);
    a.lineTo(dx + dStep * 0.34, bandY + size * 0.04);
    a.lineTo(dx, bandY + size * 0.08 - 2);
    a.lineTo(dx - dStep * 0.34, bandY + size * 0.04);
    a.closePath();
    a.fill();
  }
  // Cross-hatch warp & weft linen grain
  a.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 0; y < size; y += 3) {
    a.fillRect(0, y, size, 1);
  }
  a.fillStyle = 'rgba(0,0,0,0.06)';
  for (let x = 0; x < size; x += 4) {
    a.fillRect(x, 0, 1, size);
  }
  // Visible stitched seam dots
  a.fillStyle = 'rgba(255,244,210,0.52)';
  for (let y = 6; y < size; y += 10) {
    a.fillRect(8, y, 2, 5);
    a.fillRect(size - 10, y, 2, 5);
  }
  return finalizeTex(ca, true, maxAniso, 2);
}

function createSkinPoreBump(size: number, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const pore = Math.abs((Math.sin(x * 37.1 + y * 91.7) * 43758.5453) % 1);
      const ridge = Math.sin(y * 0.45) * 0.08 + Math.sin(x * 0.18 + y * 0.14) * 0.05;
      const v = Math.max(0, Math.min(255, Math.round((0.55 + ridge + (pore - 0.5) * 0.28) * 255)));
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTex(c, false, maxAniso, 3);
}

function createFabricWeaveBump(size: number, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = 'rgb(118,118,118)';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 6) {
    for (let x = 0; x < size; x += 6) {
      const odd = ((x + y) / 6) % 2 === 0;
      ctx.fillStyle = odd ? 'rgb(185,185,185)' : 'rgb(88,88,88)';
      ctx.fillRect(x, y, 5, 2);
      ctx.fillStyle = odd ? 'rgb(96,96,96)' : 'rgb(175,175,175)';
      ctx.fillRect(x, y + 3, 2, 3);
    }
  }
  return finalizeTex(c, false, maxAniso, 4);
}

function createLeatherMaps(size: number, maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size);
  const [cb, b] = makeCanvas(size);
  a.fillStyle = '#5c3b24';
  a.fillRect(0, 0, size, size);
  b.fillStyle = 'rgb(120,120,120)';
  b.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 2; i++) {
    const px = ((i * 59) % size);
    const py = ((i * 97) % size);
    a.fillStyle = i % 2 === 0 ? 'rgba(110,72,44,0.22)' : 'rgba(42,24,12,0.22)';
    a.fillRect(px, py, 6, 4);
    b.fillStyle = i % 2 === 0 ? 'rgb(156,156,156)' : 'rgb(92,92,92)';
    b.fillRect(px, py, 5, 3);
  }
  // Leather saddle stitch line
  a.fillStyle = '#d8b47c';
  for (let x = 4; x < size; x += 12) {
    a.fillRect(x, 6, 5, 2);
    a.fillRect(x, size - 8, 5, 2);
  }
  return {
    map: finalizeTex(ca, true, maxAniso, 2),
    bump: finalizeTex(cb, false, maxAniso, 2),
  };
}

function createWaterMaps(size: number, maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size);
  const [cb, b] = makeCanvas(size);
  const imgA = a.createImageData(size, size);
  const imgB = b.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      // Seamless multi-octave wave height for ripples
      const w1 = Math.sin(u * 3 + Math.cos(v * 2) * 1.15);
      const w2 = Math.cos(v * 4 - Math.sin(u * 3) * 0.9);
      const w3 = Math.sin((u + v) * 6) * 0.45 + Math.cos((u * 2 - v * 5)) * 0.35;
      const h = (w1 * 0.38 + w2 * 0.34 + w3 * 0.28);
      const bv = Math.max(0, Math.min(255, Math.round((0.5 + h * 0.45) * 255)));
      imgB.data[i] = imgB.data[i + 1] = imgB.data[i + 2] = bv;
      imgB.data[i + 3] = 255;

      // Caustic turquoise luminance shimmer (tileable)
      const cRaw = Math.pow(Math.max(0, 1 - Math.abs(Math.sin(u * 3 + w2 * 0.65) + Math.cos(v * 3 - w1 * 0.55)) * 0.6), 2.4);
      const depthMix = 0.5 + 0.5 * Math.sin(u * 2 + v * 1.0);
      const r = Math.min(255, Math.round(18 + depthMix * 24 + cRaw * 82));
      const g = Math.min(255, Math.round(122 + depthMix * 36 + cRaw * 78));
      const bl = Math.min(255, Math.round(138 + depthMix * 32 + cRaw * 68));
      imgA.data[i] = r;
      imgA.data[i + 1] = g;
      imgA.data[i + 2] = bl;
      imgA.data[i + 3] = 255;
    }
  }
  a.putImageData(imgA, 0, 0);
  b.putImageData(imgB, 0, 0);
  return {
    map: finalizeTex(ca, true, maxAniso, 3),
    bump: finalizeTex(cb, false, maxAniso, 4),
  };
}

function createTerracottaMaps(size: number, maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size);
  const [cb, b] = makeCanvas(size);
  for (let y = 0; y < size; y++) {
    const t = y / size;
    const wheelBand = Math.sin(y * 0.42) * 8 + Math.sin(y * 1.15) * 3;
    const kiln = t < 0.14 ? 0.78 + t * 1.55 : t > 0.86 ? 0.85 : 1.0;
    const r = Math.max(40, Math.min(235, Math.round((184 + wheelBand) * kiln)));
    const g = Math.max(30, Math.min(180, Math.round((96 + wheelBand * 0.6) * kiln)));
    const bl = Math.max(20, Math.min(140, Math.round((62 + wheelBand * 0.45) * kiln)));
    a.fillStyle = `rgb(${r},${g},${bl})`;
    a.fillRect(0, y, size, 1);
    const bv = Math.max(0, Math.min(255, Math.round(128 + wheelBand * 4.5)));
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(0, y, size, 1);
  }
  // Subtle mineral speckles & slipped decorative band
  for (let i = 0; i < size * 2; i++) {
    const sx = (i * 67) % size;
    const sy = (i * 103) % size;
    a.fillStyle = i % 2 === 0 ? 'rgba(68,32,18,0.2)' : 'rgba(232,186,142,0.18)';
    a.fillRect(sx, sy, 2, 2);
  }
  a.fillStyle = 'rgba(238,208,158,0.48)';
  a.fillRect(0, Math.round(size * 0.28), size, Math.max(3, Math.round(size * 0.025)));
  a.fillRect(0, Math.round(size * 0.34), size, Math.max(2, Math.round(size * 0.015)));
  return {
    map: finalizeTex(ca, true, maxAniso, 1),
    bump: finalizeTex(cb, false, maxAniso, 1),
  };
}

function createPalmLeafMap(size: number, maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [ca, a] = makeCanvas(size);
  const [cb, b] = makeCanvas(size);
  const grad = a.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#2c5a2a');
  grad.addColorStop(0.5, '#3e7738');
  grad.addColorStop(1, '#618f40');
  a.fillStyle = grad;
  a.fillRect(0, 0, size, size);
  b.fillStyle = 'rgb(112,112,112)';
  b.fillRect(0, 0, size, size);

  // Central frond spine
  a.fillStyle = '#5c7c3d';
  a.fillRect(size * 0.47, 0, size * 0.06, size);
  b.fillStyle = 'rgb(218,218,218)';
  b.fillRect(size * 0.47, 0, size * 0.06, size);

  // Feather leaflet veins radiating diagonally
  const leaflets = Math.max(12, Math.round(size / 8));
  for (let i = 0; i < leaflets; i++) {
    const y = (i / leaflets) * size;
    a.strokeStyle = i % 2 === 0 ? 'rgba(32,64,28,0.45)' : 'rgba(134,174,84,0.34)';
    a.lineWidth = Math.max(1, size * 0.015);
    b.strokeStyle = i % 2 === 0 ? 'rgb(64,64,64)' : 'rgb(176,176,176)';
    b.lineWidth = Math.max(1, size * 0.015);
    for (const dir of [-1, 1]) {
      a.beginPath();
      a.moveTo(size * 0.5, y);
      a.lineTo(size * 0.5 + dir * size * 0.48, y + size * 0.08);
      a.stroke();
      b.beginPath();
      b.moveTo(size * 0.5, y);
      b.lineTo(size * 0.5 + dir * size * 0.48, y + size * 0.08);
      b.stroke();
    }
  }
  return {
    map: finalizeTex(ca, true, maxAniso, 1),
    bump: finalizeTex(cb, false, maxAniso, 1),
  };
}

function createSoilMap(size: number, maxAniso: number, baseRgb: [number, number, number]): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 4; i++) {
    const x = (i * 53) % size;
    const y = (i * 89) % size;
    const rad = 1 + (i % 5);
    ctx.fillStyle = i % 3 === 0
      ? 'rgba(30,20,10,0.22)'
      : i % 3 === 1
        ? 'rgba(165,134,92,0.16)'
        : 'rgba(62,84,38,0.14)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTex(c, true, maxAniso, 4);
}

function createCrackedBarkBump(size: number, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = 'rgb(138,138,138)';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 1.4; i++) {
    const x = (i * 47) % size;
    const y = (i * 83) % size;
    const w = 2 + (i % 5);
    const h = 14 + (i % 26);
    ctx.fillStyle = i % 3 === 0 ? 'rgb(48,48,48)' : 'rgb(198,198,198)';
    ctx.fillRect(x, y, w, h);
  }
  return finalizeTex(c, false, maxAniso, 3);
}

function createFurBump(size: number, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = 'rgb(112,112,112)';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 6; i++) {
    const x = (i * 31) % size;
    const y = (i * 71) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgb(185,185,185)' : 'rgb(72,72,72)';
    ctx.fillRect(x, y, 2, 7 + (i % 6));
  }
  return finalizeTex(c, false, maxAniso, 4);
}

function createScaleBump(size: number, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = 'rgb(75,75,75)';
  ctx.fillRect(0, 0, size, size);
  const step = Math.max(8, Math.round(size / 20));
  for (let row = 0; row < size / step; row++) {
    for (let col = 0; col < size / step; col++) {
      const cx = col * step + (row % 2) * (step * 0.5);
      const cy = row * step;
      ctx.fillStyle = 'rgb(208,208,208)';
      ctx.beginPath();
      ctx.arc(cx, cy, step * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeTex(c, false, maxAniso, 5);
}

function createWaterfallFoamMap(size: number, maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size);
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#9ae6f0');
  grad.addColorStop(0.5, '#eafaff');
  grad.addColorStop(1, '#9ae6f0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    const x = (i * 37) % size;
    const y = (i * 59) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(130,218,232,0.45)';
    ctx.fillRect(x, y, 4 + (i % 9), 28 + (i % 64));
  }
  return finalizeTex(c, true, maxAniso, 1);
}

export function createPbrMaterials(
  renderer: THREE.WebGLRenderer,
  quality: 'low' | 'medium' | 'high' | 'ultra' | 'cinematic',
  isSoftwareGl: boolean,
): PbrMaterialSet {
  const texSize =
    quality === 'low' || isSoftwareGl ? 128
      : quality === 'medium' ? 256
        : quality === 'high' ? 512
          : 1024;
  const maxAniso = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
  const disposables: Array<THREE.Texture | THREE.Material> = [];

  const sandMaps = createSandMaps(texSize, maxAniso);
  const sandstoneMaps = createStoneBlockMaps(texSize, maxAniso, [206, 170, 118], [134, 102, 64], 6, 3, 0.85, 2);
  const mudMaps = createStoneBlockMaps(texSize, maxAniso, [168, 126, 86], [108, 76, 48], 8, 4, 0.92, 2);
  const reinfMaps = createStoneBlockMaps(texSize, maxAniso, [94, 96, 102], [48, 50, 56], 6, 3, 0.65, 2);
  const marbleMaps = createStoneBlockMaps(texSize, maxAniso, [232, 224, 206], [196, 182, 150], 4, 2, 0.25, 2);
  const woodMaps = createWoodMaps(texSize, maxAniso);
  const stormMaps = createForgedStormMaps(texSize, maxAniso);
  const rockMaps = createStoneBlockMaps(texSize, maxAniso, [138, 108, 80], [92, 68, 48], 5, 2, 0.94, 1);

  const fabTeal = createFabricMap(texSize, maxAniso, '#1e6e68', '#d8a64f');
  const fabCrimson = createFabricMap(texSize, maxAniso, '#8c312c', '#e6c37a');
  const fabSaffron = createFabricMap(texSize, maxAniso, '#c48a33', '#f5ecd9');
  const skinBump = createSkinPoreBump(texSize, maxAniso);
  const fabricBump = createFabricWeaveBump(texSize, maxAniso);
  const barkBump = createCrackedBarkBump(texSize, maxAniso);
  const furBump = createFurBump(texSize, maxAniso);
  const scaleBump = createScaleBump(texSize, maxAniso);
  const waterfallFoam = createWaterfallFoamMap(Math.min(512, texSize), maxAniso);
  const leatherMaps = createLeatherMaps(texSize, maxAniso);
  const waterMaps = createWaterMaps(texSize, maxAniso);
  const terracottaMaps = createTerracottaMaps(Math.min(512, texSize), maxAniso);
  const palmLeafMaps = createPalmLeafMap(Math.min(256, texSize), maxAniso);
  const soilMap = createSoilMap(Math.min(256, texSize), maxAniso, [97, 67, 40]);
  const soilWetMap = createSoilMap(Math.min(256, texSize), maxAniso, [61, 40, 22]);

  disposables.push(
    sandMaps.map, sandMaps.bump, sandMaps.rough,
    sandstoneMaps.map, sandstoneMaps.bump,
    mudMaps.map, mudMaps.bump,
    reinfMaps.map, reinfMaps.bump,
    marbleMaps.map, marbleMaps.bump,
    woodMaps.map, woodMaps.bump,
    stormMaps.map, stormMaps.emissive,
    rockMaps.map, rockMaps.bump,
    fabTeal, fabCrimson, fabSaffron,
    skinBump, fabricBump, barkBump, furBump, scaleBump, waterfallFoam,
    leatherMaps.map, leatherMaps.bump,
    waterMaps.map, waterMaps.bump,
    terracottaMaps.map, terracottaMaps.bump,
    palmLeafMaps.map, palmLeafMaps.bump,
    soilMap, soilWetMap,
  );

  const sand = new THREE.MeshStandardMaterial({
    map: sandMaps.map,
    bumpMap: sandMaps.bump,
    bumpScale: 0.22,
    roughnessMap: sandMaps.rough,
    roughness: 0.92,
    metalness: 0.02,
    vertexColors: true,
  });

  const sandstone = new THREE.MeshStandardMaterial({
    map: sandstoneMaps.map,
    bumpMap: sandstoneMaps.bump,
    bumpScale: 0.09,
    roughness: 0.82,
    metalness: 0.04,
  });

  const mudbrick = new THREE.MeshStandardMaterial({
    map: mudMaps.map,
    bumpMap: mudMaps.bump,
    bumpScale: 0.12,
    roughness: 0.9,
    metalness: 0.02,
  });

  const wood = new THREE.MeshStandardMaterial({
    map: woodMaps.map,
    bumpMap: woodMaps.bump,
    bumpScale: 0.06,
    roughness: 0.78,
    metalness: 0.05,
  });

  const reinforced = new THREE.MeshStandardMaterial({
    map: reinfMaps.map,
    bumpMap: reinfMaps.bump,
    bumpScale: 0.11,
    roughness: 0.52,
    metalness: 0.48,
  });

  const marble = new THREE.MeshPhysicalMaterial({
    map: marbleMaps.map,
    bumpMap: marbleMaps.bump,
    bumpScale: 0.03,
    roughness: 0.22,
    metalness: 0.08,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  });

  const metal = new THREE.MeshPhysicalMaterial({
    color: 0x3b424d,
    roughness: 0.28,
    metalness: 0.88,
    clearcoat: 0.35,
  });

  const forgedStorm = new THREE.MeshPhysicalMaterial({
    map: stormMaps.map,
    emissive: new THREE.Color('#38bdf8'),
    emissiveMap: stormMaps.emissive,
    emissiveIntensity: 1.5,
    roughness: 0.24,
    metalness: 0.92,
    clearcoat: 0.65,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x9be2f2,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: isSoftwareGl ? 0.38 : 0.42,
    transmission: isSoftwareGl ? 0 : 0.55,
    ior: 1.48,
    depthWrite: false,
  });

  const soil = new THREE.MeshStandardMaterial({ map: soilMap, bumpMap: rockMaps.bump, bumpScale: 0.08, roughness: 0.95, metalness: 0.0 });
  const soilWet = new THREE.MeshStandardMaterial({ map: soilWetMap, bumpMap: rockMaps.bump, bumpScale: 0.06, roughness: 0.56, metalness: 0.06 });

  const rock = new THREE.MeshStandardMaterial({
    map: rockMaps.map,
    bumpMap: rockMaps.bump,
    bumpScale: 0.28,
    roughness: 0.93,
    metalness: 0.03,
  });

  const palmBark = new THREE.MeshStandardMaterial({
    color: 0x6b4b2a,
    bumpMap: barkBump,
    bumpScale: 0.2,
    roughness: 0.94,
    metalness: 0.0,
  });
  const palmLeaf = new THREE.MeshStandardMaterial({
    map: palmLeafMaps.map,
    bumpMap: palmLeafMaps.bump,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const terracotta = new THREE.MeshStandardMaterial({
    map: terracottaMaps.map,
    bumpMap: terracottaMaps.bump,
    bumpScale: 0.08,
    roughness: 0.74,
    metalness: 0.05,
  });
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xe6b44c,
    roughness: 0.18,
    metalness: 0.94,
    clearcoat: 0.5,
  });

  const fabricTeal = new THREE.MeshStandardMaterial({ map: fabTeal, bumpMap: fabricBump, bumpScale: 0.05, roughness: 0.84, side: THREE.DoubleSide });
  const fabricCrimson = new THREE.MeshStandardMaterial({ map: fabCrimson, bumpMap: fabricBump, bumpScale: 0.05, roughness: 0.84, side: THREE.DoubleSide });
  const fabricSaffron = new THREE.MeshStandardMaterial({ map: fabSaffron, bumpMap: fabricBump, bumpScale: 0.05, roughness: 0.84, side: THREE.DoubleSide });
  const leather = new THREE.MeshStandardMaterial({ map: leatherMaps.map, bumpMap: leatherMaps.bump, bumpScale: 0.07, roughness: 0.56, metalness: 0.08 });

  const water = new THREE.MeshPhysicalMaterial({
    map: waterMaps.map,
    bumpMap: waterMaps.bump,
    bumpScale: 0.16,
    color: 0xdffbff,
    roughness: 0.07,
    metalness: 0.34,
    transparent: true,
    opacity: 0.86,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
  });

  disposables.push(
    sand, sandstone, mudbrick, wood, reinforced, marble, metal, forgedStorm,
    glass, soil, soilWet, rock, palmBark, palmLeaf, terracotta, gold,
    fabricTeal, fabricCrimson, fabricSaffron, leather, water,
  );

  return {
    sand, sandstone, mudbrick, wood, reinforced, marble, metal, forgedStorm,
    glass, soil, soilWet, rock, palmBark, palmLeaf, terracotta, gold,
    fabricTeal, fabricCrimson, fabricSaffron, water,
    skinBump, fabricBump, barkBump, furBump, scaleBump, waterfallFoam, leather,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
