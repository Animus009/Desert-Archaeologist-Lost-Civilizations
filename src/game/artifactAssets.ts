import * as THREE from 'three';
import { CONDITION_MAP, RARITY_MAP } from '../shared/catalog';
import type { TreasureShape } from '../shared/treasureLoot';
import type { ArtifactCategory, ArtifactItem, ConditionId, RarityId } from '../shared/types';

/** Quality tier for procedural PBR canvas synthesis */
export type ArtifactDetailTier = 'world' | 'hero';

/** Surface families matching real historical materials */
export type ArtifactMatKind =
  | 'gold_ancient'
  | 'silver_tarnished'
  | 'bronze_verdigris'
  | 'copper_aged'
  | 'electrum_coin'
  | 'terracotta_pottery'
  | 'glazed_ceramic'
  | 'sandstone_carved'
  | 'limestone_weathered'
  | 'marble_veined'
  | 'granite_speckled'
  | 'wood_aged'
  | 'papyrus_scroll'
  | 'leather_tooled'
  | 'bone_fossil'
  | 'iron_corroded'
  | 'sand_crust';

interface PbrTexBundle {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
}

interface GemPalette {
  name: string;
  color: string;
  attenuation: string;
  ior: number;
  roughness: number;
  transmission: number;
  sheen?: string;
}

const GEM_PALETTES: GemPalette[] = [
  { name: 'ruby', color: '#a8142b', attenuation: '#6b0717', ior: 1.77, roughness: 0.08, transmission: 0.45 },
  { name: 'emerald', color: '#147a52', attenuation: '#07452d', ior: 1.58, roughness: 0.1, transmission: 0.48 },
  { name: 'sapphire', color: '#19479c', attenuation: '#0b2259', ior: 1.77, roughness: 0.08, transmission: 0.5 },
  { name: 'amethyst', color: '#6b3394', attenuation: '#3a1457', ior: 1.55, roughness: 0.1, transmission: 0.55 },
  { name: 'turquoise', color: '#2b9e96', attenuation: '#135c57', ior: 1.61, roughness: 0.24, transmission: 0.06 },
  { name: 'quartz', color: '#ede6d8', attenuation: '#cfc2ad', ior: 1.54, roughness: 0.07, transmission: 0.65 },
  { name: 'lapis', color: '#1d3c80', attenuation: '#12244f', ior: 1.5, roughness: 0.28, transmission: 0.0 },
  { name: 'obsidian', color: '#1a1b1f', attenuation: '#08080a', ior: 1.49, roughness: 0.06, transmission: 0.0 },
  { name: 'citrine', color: '#cf8c1d', attenuation: '#824d07', ior: 1.55, roughness: 0.09, transmission: 0.52 },
  { name: 'carnelian', color: '#b5421b', attenuation: '#6e2109', ior: 1.53, roughness: 0.18, transmission: 0.22 },
];

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n | 0;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

/** Generate cached tangent-space normal map from a grayscale height canvas using Sobel filter */
function heightToNormalCanvas(hCanvas: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const w = hCanvas.width;
  const h = hCanvas.height;
  const hCtx = hCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const oCtx = outCanvas.getContext('2d')!;
  const out = oCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const i = (y * w + x) * 4;
      dst[i] = clampByte((dx * invLen * 0.5 + 0.5) * 255);
      dst[i + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      dst[i + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  oCtx.putImageData(out, 0, 0);
  return outCanvas;
}

function finalizeTexture(canvas: HTMLCanvasElement, isColor: boolean, maxAniso = 8): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

const TEX_CACHE = new Map<string, PbrTexBundle>();
const COIN_FACE_CACHE = new Map<string, PbrTexBundle>();
const SCROLL_FACE_CACHE = new Map<string, PbrTexBundle>();
const MAT_CACHE = new Map<string, THREE.MeshPhysicalMaterial>();

/** Wear factor [0..1]: 0 = pristine, 1 = heavily damaged/weathered */
function getWearAmount(condition: ConditionId): number {
  switch (condition) {
    case 'pristine': return 0.06;
    case 'excellent': return 0.2;
    case 'preserved': return 0.42;
    case 'worn': return 0.68;
    case 'damaged': return 0.94;
    default: return 0.45;
  }
}

/** Draw cracks, scratches, oxidation/patina, and sand-in-crevices onto any PBR canvas pair */
function applyAgingPass(
  aCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  aoCtx: CanvasRenderingContext2D,
  size: number,
  wear: number,
  rng: () => number,
  patinaColor: string | null,
  sandAmt: number,
): void {
  // Micro-scratches
  const scratchCount = Math.floor((14 + wear * 58) * (size / 512));
  for (let i = 0; i < scratchCount; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const ang = rng() * Math.PI * 2;
    const len = (0.04 + rng() * 0.16) * size;
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    const alpha = 0.08 + rng() * 0.2 * wear;
    aCtx.strokeStyle = `rgba(38,28,18,${alpha.toFixed(3)})`;
    aCtx.lineWidth = Math.max(0.7, (0.6 + rng() * 1.1) * (size / 512));
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    hCtx.strokeStyle = `rgba(55,55,55,${(0.25 + wear * 0.45).toFixed(3)})`;
    hCtx.lineWidth = aCtx.lineWidth;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x2, y2);
    hCtx.stroke();

    rCtx.strokeStyle = 'rgba(210,210,210,0.45)';
    rCtx.lineWidth = aCtx.lineWidth * 1.2;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();
  }

  // Deep hairline fractures for worn/damaged objects
  if (wear > 0.35) {
    const cracks = Math.floor((wear - 0.2) * 8);
    for (let c = 0; c < cracks; c++) {
      let cx = rng() * size;
      let cy = rng() * size;
      let ang = rng() * Math.PI * 2;
      const steps = 6 + Math.floor(rng() * 10);
      aCtx.strokeStyle = `rgba(26,18,12,${(0.45 + wear * 0.35).toFixed(2)})`;
      aCtx.lineWidth = Math.max(1, (1.1 + wear * 1.6) * (size / 512));
      hCtx.strokeStyle = 'rgba(8,8,8,0.85)';
      hCtx.lineWidth = aCtx.lineWidth * 1.3;
      aoCtx.strokeStyle = 'rgba(40,40,40,0.75)';
      aoCtx.lineWidth = aCtx.lineWidth * 2.0;

      aCtx.beginPath(); hCtx.beginPath(); aoCtx.beginPath();
      aCtx.moveTo(cx, cy); hCtx.moveTo(cx, cy); aoCtx.moveTo(cx, cy);
      for (let s = 0; s < steps; s++) {
        ang += (rng() - 0.5) * 0.85;
        const stepLen = (0.025 + rng() * 0.06) * size;
        cx += Math.cos(ang) * stepLen;
        cy += Math.sin(ang) * stepLen;
        aCtx.lineTo(cx, cy); hCtx.lineTo(cx, cy); aoCtx.lineTo(cx, cy);
      }
      aCtx.stroke(); hCtx.stroke(); aoCtx.stroke();
    }
  }

  // Oxidation / patina / verdigris mottling
  if (patinaColor && wear > 0.18) {
    const [pr, pg, pb] = hexToRgb(patinaColor);
    const blobs = Math.floor(18 + wear * 46);
    for (let i = 0; i < blobs; i++) {
      const bx = rng() * size;
      const by = rng() * size;
      const br = (0.04 + rng() * 0.14) * size;
      const g = aCtx.createRadialGradient(bx, by, 1, bx, by, br);
      const op = (0.08 + rng() * 0.28) * wear;
      g.addColorStop(0, `rgba(${pr},${pg},${pb},${op.toFixed(3)})`);
      g.addColorStop(1, `rgba(${pr},${pg},${pb},0)`);
      aCtx.fillStyle = g;
      aCtx.fillRect(bx - br, by - br, br * 2, br * 2);

      const rg = rCtx.createRadialGradient(bx, by, 1, bx, by, br);
      rg.addColorStop(0, `rgba(235,235,235,${(0.35 * wear).toFixed(3)})`);
      rg.addColorStop(1, 'rgba(235,235,235,0)');
      rCtx.fillStyle = rg;
      rCtx.fillRect(bx - br, by - br, br * 2, br * 2);
    }
  }

  // Embedded ochre desert sand & dust inside recesses
  if (sandAmt > 0.05) {
    const grains = Math.floor(90 + sandAmt * 480);
    for (let i = 0; i < grains; i++) {
      const sx = rng() * size;
      const sy = rng() * size;
      const sr = (0.002 + rng() * 0.006) * size;
      aCtx.fillStyle = rng() > 0.45
        ? `rgba(196,162,110,${(0.18 + sandAmt * 0.35).toFixed(2)})`
        : `rgba(164,128,82,${(0.15 + sandAmt * 0.3).toFixed(2)})`;
      aCtx.fillRect(sx, sy, sr, sr);
      rCtx.fillStyle = `rgba(242,242,242,${(0.35 + sandAmt * 0.45).toFixed(2)})`;
      rCtx.fillRect(sx, sy, sr * 1.4, sr * 1.4);
    }
  }
}

/** Synthesize full PBR texture bundle for a historical artifact material */
function getArtifactPbrTextures(
  kind: ArtifactMatKind,
  condition: ConditionId,
  variantSeed: number,
  detail: ArtifactDetailTier,
): PbrTexBundle {
  const size = detail === 'hero' ? 1024 : 512;
  const wearBucket = Math.round(getWearAmount(condition) * 4);
  const key = `${kind}_${wearBucket}_${variantSeed % 3}_${size}`;
  const cached = TEX_CACHE.get(key);
  if (cached) return cached;

  const rng = mulberry32(hashStr(key));
  const wear = wearBucket / 4;

  const aCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  const aoCanvas = document.createElement('canvas');
  aCanvas.width = hCanvas.width = rCanvas.width = aoCanvas.width = size;
  aCanvas.height = hCanvas.height = rCanvas.height = aoCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const hCtx = hCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;
  const aoCtx = aoCanvas.getContext('2d')!;

  // Base fill per material
  const defaults: Record<ArtifactMatKind, { base: string; alt: string; roughByte: number; patina: string | null; normStr: number }> = {
    gold_ancient: { base: '#cca049', alt: '#9c7127', roughByte: 68 + wear * 75, patina: '#6c5832', normStr: 2.3 },
    silver_tarnished: { base: '#c7c5bd', alt: '#858279', roughByte: 62 + wear * 80, patina: '#2b2824', normStr: 2.2 },
    bronze_verdigris: { base: '#9e7442', alt: '#694923', roughByte: 88 + wear * 90, patina: '#4f8f7e', normStr: 2.8 },
    copper_aged: { base: '#b86842', alt: '#783c23', roughByte: 84 + wear * 86, patina: '#4d9c82', normStr: 2.6 },
    electrum_coin: { base: '#d4be74', alt: '#9c8646', roughByte: 76 + wear * 78, patina: '#5e5a3e', normStr: 3.1 },
    terracotta_pottery: { base: '#b5633e', alt: '#854227', roughByte: 196 + wear * 40, patina: '#ccb999', normStr: 3.0 },
    glazed_ceramic: { base: '#276b73', alt: '#19494f', roughByte: 52 + wear * 95, patina: '#cbb792', normStr: 2.4 },
    sandstone_carved: { base: '#c49d6e', alt: '#997246', roughByte: 210 + wear * 32, patina: '#785a3b', normStr: 3.4 },
    limestone_weathered: { base: '#d1c2a5', alt: '#a8977a', roughByte: 204 + wear * 36, patina: '#7d7360', normStr: 3.1 },
    marble_veined: { base: '#e3dcd0', alt: '#b3aba0', roughByte: 78 + wear * 92, patina: '#9c9282', normStr: 1.8 },
    granite_speckled: { base: '#6e655e', alt: '#423c38', roughByte: 155 + wear * 55, patina: '#8f7b64', normStr: 3.0 },
    wood_aged: { base: '#6b472b', alt: '#422a17', roughByte: 192 + wear * 42, patina: '#8f7354', normStr: 3.2 },
    papyrus_scroll: { base: '#cfb482', alt: '#a68856', roughByte: 218 + wear * 28, patina: '#6e4e2a', normStr: 2.2 },
    leather_tooled: { base: '#5e3722', alt: '#3b2012', roughByte: 174 + wear * 48, patina: '#8c6949', normStr: 2.8 },
    bone_fossil: { base: '#d4c6a8', alt: '#9e8d6d', roughByte: 176 + wear * 52, patina: '#6e583c', normStr: 3.2 },
    iron_corroded: { base: '#5c5854', alt: '#36322e', roughByte: 120 + wear * 90, patina: '#8c441e', normStr: 3.1 },
    sand_crust: { base: '#c9a66f', alt: '#9e7c48', roughByte: 235, patina: null, normStr: 2.6 },
  };
  const cfg = defaults[kind];

  aCtx.fillStyle = cfg.base;
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  const rb = clampByte(cfg.roughByte);
  rCtx.fillStyle = `rgb(${rb},${rb},${rb})`;
  rCtx.fillRect(0, 0, size, size);
  aoCtx.fillStyle = '#e8e8e8';
  aoCtx.fillRect(0, 0, size, size);

  const [ar, ag, ab] = hexToRgb(cfg.alt);

  // Material-specific micro-structure
  if (kind === 'gold_ancient' || kind === 'silver_tarnished' || kind === 'bronze_verdigris' || kind === 'copper_aged' || kind === 'iron_corroded' || kind === 'electrum_coin') {
    // Hammered artisanal dimples & subtle directional burnishing
    const dimples = Math.floor(140 * (size / 512));
    for (let i = 0; i < dimples; i++) {
      const dx = rng() * size;
      const dy = rng() * size;
      const dr = (0.015 + rng() * 0.045) * size;
      const hg = hCtx.createRadialGradient(dx, dy, 0, dx, dy, dr);
      hg.addColorStop(0, 'rgba(92,92,92,0.4)');
      hg.addColorStop(1, 'rgba(128,128,128,0)');
      hCtx.fillStyle = hg;
      hCtx.fillRect(dx - dr, dy - dr, dr * 2, dr * 2);

      const ag2 = aCtx.createRadialGradient(dx, dy, 0, dx, dy, dr);
      ag2.addColorStop(0, `rgba(${ar},${ag},${ab},0.16)`);
      ag2.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
      aCtx.fillStyle = ag2;
      aCtx.fillRect(dx - dr, dy - dr, dr * 2, dr * 2);
    }
    // Engraved decorative fretwork band
    const bandY = size * 0.42;
    const bandH = size * 0.14;
    aCtx.strokeStyle = `rgba(${Math.max(0, ar - 32)},${Math.max(0, ag - 28)},${Math.max(0, ab - 24)},0.65)`;
    aCtx.lineWidth = Math.max(1.5, size * 0.008);
    hCtx.strokeStyle = 'rgba(32,32,32,0.75)';
    hCtx.lineWidth = aCtx.lineWidth;
    aoCtx.strokeStyle = 'rgba(85,85,85,0.6)';
    aoCtx.lineWidth = aCtx.lineWidth * 1.4;
    aCtx.strokeRect(0, bandY, size, bandH);
    hCtx.strokeRect(0, bandY, size, bandH);
    aoCtx.strokeRect(0, bandY, size, bandH);

    const teeth = 16;
    const step = size / teeth;
    for (let t = 0; t < teeth; t++) {
      const tx = t * step;
      aCtx.beginPath(); hCtx.beginPath();
      aCtx.moveTo(tx + step * 0.15, bandY + bandH * 0.5);
      aCtx.lineTo(tx + step * 0.5, bandY + bandH * 0.15);
      aCtx.lineTo(tx + step * 0.85, bandY + bandH * 0.5);
      aCtx.lineTo(tx + step * 0.5, bandY + bandH * 0.85);
      aCtx.closePath();
      hCtx.moveTo(tx + step * 0.15, bandY + bandH * 0.5);
      hCtx.lineTo(tx + step * 0.5, bandY + bandH * 0.15);
      hCtx.lineTo(tx + step * 0.85, bandY + bandH * 0.5);
      hCtx.lineTo(tx + step * 0.5, bandY + bandH * 0.85);
      hCtx.closePath();
      aCtx.stroke();
      hCtx.stroke();
    }
  } else if (kind === 'terracotta_pottery' || kind === 'glazed_ceramic') {
    // Horizontal wheel-thrown clay striations
    for (let y = 0; y < size; y += 2) {
      const n = Math.sin(y * 0.22 + rng() * 1.4) * 18 + (rng() - 0.5) * 14;
      const v = clampByte(128 + n);
      hCtx.fillStyle = `rgb(${v},${v},${v})`;
      hCtx.fillRect(0, y, size, 2);
      aCtx.fillStyle = n > 0 ? `rgba(240,210,175,0.08)` : `rgba(${ar},${ag},${ab},0.12)`;
      aCtx.fillRect(0, y, size, 2);
    }
    // Painted ancient civilization geometric frieze bands
    const stripeColor = kind === 'glazed_ceramic' ? '#d8b663' : '#2f2018';
    const accentColor = kind === 'glazed_ceramic' ? '#e8e0cf' : '#d6b67c';
    const y1 = size * 0.32;
    const y2 = size * 0.62;
    aCtx.fillStyle = stripeColor;
    aCtx.globalAlpha = Math.max(0.32, 0.85 - wear * 0.5);
    aCtx.fillRect(0, y1, size, size * 0.028);
    aCtx.fillRect(0, y1 + size * 0.14, size, size * 0.028);
    aCtx.fillRect(0, y2, size, size * 0.022);
    // Zig-zag chevron motif between bands
    aCtx.strokeStyle = accentColor;
    aCtx.lineWidth = Math.max(2, size * 0.012);
    aCtx.beginPath();
    const zigN = 12;
    for (let i = 0; i <= zigN; i++) {
      const zx = (i / zigN) * size;
      const zy = i % 2 === 0 ? y1 + size * 0.045 : y1 + size * 0.12;
      if (i === 0) aCtx.moveTo(zx, zy);
      else aCtx.lineTo(zx, zy);
    }
    aCtx.stroke();
    // Rosette dots
    for (let i = 0; i < zigN; i++) {
      const zx = ((i + 0.5) / zigN) * size;
      aCtx.beginPath();
      aCtx.arc(zx, y1 + size * 0.082, size * 0.011, 0, Math.PI * 2);
      aCtx.fill();
    }
    aCtx.globalAlpha = 1.0;

    // Glaze crackle network
    if (kind === 'glazed_ceramic') {
      aCtx.strokeStyle = 'rgba(28,38,38,0.34)';
      aCtx.lineWidth = 1;
      for (let i = 0; i < 65; i++) {
        const cx = rng() * size;
        const cy = rng() * size;
        aCtx.beginPath();
        aCtx.moveTo(cx, cy);
        aCtx.lineTo(cx + (rng() - 0.5) * size * 0.16, cy + (rng() - 0.5) * size * 0.16);
        aCtx.stroke();
      }
      // Raw unglazed terracotta clay foot band at bottom
      aCtx.fillStyle = '#a86442';
      aCtx.fillRect(0, size * 0.88, size, size * 0.12);
      rCtx.fillStyle = 'rgb(220,220,220)';
      rCtx.fillRect(0, size * 0.88, size, size * 0.12);
    }
  } else if (kind === 'sandstone_carved' || kind === 'limestone_weathered' || kind === 'granite_speckled' || kind === 'bone_fossil') {
    // Sedimentary strata / mineral speckles & diagonal chisel tool marks
    const bands = kind === 'sandstone_carved' ? 28 : 12;
    for (let b = 0; b < bands; b++) {
      const by = rng() * size;
      const bh = (0.01 + rng() * 0.05) * size;
      aCtx.fillStyle = `rgba(${ar},${ag},${ab},${(0.08 + rng() * 0.18).toFixed(2)})`;
      aCtx.fillRect(0, by, size, bh);
    }
    const pores = Math.floor((kind === 'granite_speckled' ? 950 : 380) * (size / 512));
    for (let i = 0; i < pores; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const pr = (0.002 + rng() * 0.007) * size;
      const dark = rng() > 0.35;
      aCtx.fillStyle = dark ? `rgba(${ar - 28},${ag - 28},${ab - 28},0.35)` : 'rgba(245,235,215,0.28)';
      aCtx.fillRect(px, py, pr, pr);
      if (dark) {
        hCtx.fillStyle = 'rgba(72,72,72,0.55)';
        hCtx.fillRect(px, py, pr, pr);
      }
    }
    if (kind === 'sandstone_carved' || kind === 'limestone_weathered') {
      // Artisanal diagonal chisel marks
      hCtx.strokeStyle = 'rgba(98,98,98,0.4)';
      hCtx.lineWidth = Math.max(1, size * 0.003);
      for (let i = 0; i < 80; i++) {
        const x = rng() * size;
        const y = rng() * size;
        hCtx.beginPath();
        hCtx.moveTo(x, y);
        hCtx.lineTo(x + size * 0.025, y + size * 0.012);
        hCtx.stroke();
      }
    }
  } else if (kind === 'marble_veined') {
    // Organic calcite veining
    for (let v = 0; v < 14; v++) {
      let vx = rng() * size;
      let vy = rng() * size;
      let ang = rng() * Math.PI * 2;
      aCtx.strokeStyle = v % 3 === 0 ? 'rgba(138,118,92,0.28)' : 'rgba(112,112,118,0.24)';
      aCtx.lineWidth = Math.max(1, (1.2 + rng() * 3.8) * (size / 512));
      aCtx.beginPath();
      aCtx.moveTo(vx, vy);
      for (let s = 0; s < 18; s++) {
        ang += (rng() - 0.5) * 0.55;
        vx += Math.cos(ang) * size * 0.045;
        vy += Math.sin(ang) * size * 0.045;
        aCtx.lineTo(vx, vy);
      }
      aCtx.stroke();
    }
  } else if (kind === 'wood_aged') {
    // Rich cedar grain fibers & plank seams
    for (let y = 0; y < size; y += 2) {
      const wave = Math.sin(y * 0.08 + Math.sin(y * 0.014) * 3.5);
      const tone = wave > 0 ? 12 : -18;
      aCtx.fillStyle = tone > 0 ? `rgba(148,104,64,0.16)` : `rgba(${ar},${ag},${ab},0.22)`;
      aCtx.fillRect(0, y, size, 2);
      const hv = clampByte(128 + wave * 24);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(0, y, size, 2);
    }
    // Plank horizontal joints
    for (const py of [0.25, 0.5, 0.75]) {
      aCtx.fillStyle = 'rgba(24,14,8,0.75)';
      aCtx.fillRect(0, size * py, size, size * 0.009);
      hCtx.fillStyle = 'rgb(20,20,20)';
      hCtx.fillRect(0, size * py, size, size * 0.009);
    }
  } else if (kind === 'leather_tooled') {
    // Pebbled saddle leather + gold-stamped border
    for (let i = 0; i < 650; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const pr = (0.004 + rng() * 0.01) * size;
      aCtx.fillStyle = rng() > 0.5 ? `rgba(${ar},${ag},${ab},0.3)` : 'rgba(130,84,52,0.22)';
      aCtx.beginPath();
      aCtx.arc(px, py, pr, 0, Math.PI * 2);
      aCtx.fill();
      hCtx.fillStyle = rng() > 0.5 ? 'rgba(155,155,155,0.4)' : 'rgba(105,105,105,0.4)';
      hCtx.beginPath();
      hCtx.arc(px, py, pr, 0, Math.PI * 2);
      hCtx.fill();
    }
    // Stamped gold diamond emblem
    const m = size * 0.08;
    aCtx.strokeStyle = 'rgba(208,162,72,0.72)';
    aCtx.lineWidth = Math.max(2, size * 0.012);
    aCtx.strokeRect(m, m, size - m * 2, size - m * 2);
    aCtx.beginPath();
    aCtx.moveTo(size * 0.5, size * 0.25);
    aCtx.lineTo(size * 0.72, size * 0.5);
    aCtx.lineTo(size * 0.5, size * 0.75);
    aCtx.lineTo(size * 0.28, size * 0.5);
    aCtx.closePath();
    aCtx.stroke();
  }

  // Global physical aging pass (scratches, fractures, patina, sand in grooves)
  applyAgingPass(aCtx, hCtx, rCtx, aoCtx, size, wear, rng, cfg.patina, 0.22 + wear * 0.72);

  const normalCanvas = heightToNormalCanvas(hCanvas, cfg.normStr);
  const bundle: PbrTexBundle = {
    map: finalizeTexture(aCanvas, true),
    normalMap: finalizeTexture(normalCanvas, false),
    roughnessMap: finalizeTexture(rCanvas, false),
    aoMap: finalizeTexture(aoCanvas, false),
  };
  TEX_CACHE.set(key, bundle);
  return bundle;
}

/** Generate unique stamped ancient coin face texture with ruler/emblem relief, border & inscriptions */
function getCoinFaceTextures(
  metal: 'gold_ancient' | 'silver_tarnished' | 'bronze_verdigris' | 'copper_aged' | 'electrum_coin',
  condition: ConditionId,
  seed: number,
  detail: ArtifactDetailTier,
): PbrTexBundle {
  const size = detail === 'hero' ? 1024 : 512;
  const motif = seed % 5; // 0=Sun-King, 1=Scarab, 2=Falcon, 3=Crescent Star, 4=Sphinx
  const key = `coin_${metal}_${condition}_${motif}_${size}`;
  const cached = COIN_FACE_CACHE.get(key);
  if (cached) return cached;

  const rng = mulberry32(hashStr(key));
  const wear = getWearAmount(condition);
  const baseBundle = getArtifactPbrTextures(metal, condition, seed, detail);

  const aCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  const aoCanvas = document.createElement('canvas');
  aCanvas.width = hCanvas.width = rCanvas.width = aoCanvas.width = size;
  aCanvas.height = hCanvas.height = rCanvas.height = aoCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const hCtx = hCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;
  const aoCtx = aoCanvas.getContext('2d')!;

  aCtx.drawImage(baseBundle.map.image as HTMLCanvasElement, 0, 0);
  hCtx.fillStyle = '#707070';
  hCtx.fillRect(0, 0, size, size);
  const rb = clampByte(70 + wear * 95);
  rCtx.fillStyle = `rgb(${rb},${rb},${rb})`;
  rCtx.fillRect(0, 0, size, size);
  aoCtx.fillStyle = '#e0e0e0';
  aoCtx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.46;

  // Recessed die field ring
  hCtx.fillStyle = '#505050';
  hCtx.beginPath(); hCtx.arc(cx, cy, outerR * 0.88, 0, Math.PI * 2); hCtx.fill();

  // Raised beaded border (42 individual mint pellets!)
  const beads = 42;
  for (let i = 0; i < beads; i++) {
    const ang = (i / beads) * Math.PI * 2;
    const bx = cx + Math.cos(ang) * outerR * 0.91;
    const by = cy + Math.sin(ang) * outerR * 0.91;
    const br = size * 0.017;
    hCtx.fillStyle = '#eaeaea';
    hCtx.beginPath(); hCtx.arc(bx, by, br, 0, Math.PI * 2); hCtx.fill();
    aCtx.fillStyle = 'rgba(255,244,205,0.34)';
    aCtx.beginPath(); aCtx.arc(bx, by, br, 0, Math.PI * 2); aCtx.fill();
    aoCtx.strokeStyle = 'rgba(40,40,40,0.45)';
    aoCtx.lineWidth = 2;
    aoCtx.beginPath(); aoCtx.arc(bx, by, br * 1.15, 0, Math.PI * 2); aoCtx.stroke();
  }

  // Raised inner inscription collar
  hCtx.strokeStyle = '#dcdcdc';
  hCtx.lineWidth = size * 0.014;
  hCtx.beginPath(); hCtx.arc(cx, cy, outerR * 0.78, 0, Math.PI * 2); hCtx.stroke();

  // Archaic geometric inscription glyphs around ring
  const glyphCount = 16;
  hCtx.strokeStyle = '#ececec';
  aCtx.strokeStyle = 'rgba(35,24,10,0.55)';
  hCtx.lineWidth = size * 0.01;
  aCtx.lineWidth = size * 0.008;
  for (let i = 0; i < glyphCount; i++) {
    const ang = (i / glyphCount) * Math.PI * 2;
    const gx = cx + Math.cos(ang) * outerR * 0.835;
    const gy = cy + Math.sin(ang) * outerR * 0.835;
    hCtx.save(); hCtx.translate(gx, gy); hCtx.rotate(ang + Math.PI / 2);
    aCtx.save(); aCtx.translate(gx, gy); aCtx.rotate(ang + Math.PI / 2);
    const s = size * 0.018;
    const path = new Path2D();
    if (i % 3 === 0) { path.moveTo(-s, s); path.lineTo(0, -s); path.lineTo(s, s); }
    else if (i % 3 === 1) { path.moveTo(0, -s); path.lineTo(0, s); path.moveTo(-s * 0.7, 0); path.lineTo(s * 0.7, 0); }
    else { path.arc(0, 0, s * 0.65, 0, Math.PI * 2); }
    hCtx.stroke(path);
    aCtx.stroke(path);
    hCtx.restore();
    aCtx.restore();
  }

  // Central stamped civilization portrait / emblem relief
  hCtx.fillStyle = '#efefef';
  hCtx.strokeStyle = '#ffffff';
  aCtx.strokeStyle = 'rgba(42,30,14,0.45)';
  hCtx.lineWidth = size * 0.012;
  aCtx.lineWidth = size * 0.008;

  if (motif === 0) {
    // Solar Monarch radiate profile crown
    for (let r = 0; r < 12; r++) {
      const a = (r / 12) * Math.PI * 2;
      hCtx.beginPath();
      hCtx.moveTo(cx + Math.cos(a) * size * 0.14, cy + Math.sin(a) * size * 0.14);
      hCtx.lineTo(cx + Math.cos(a) * size * 0.28, cy + Math.sin(a) * size * 0.28);
      hCtx.stroke();
    }
    hCtx.beginPath(); hCtx.arc(cx, cy, size * 0.14, 0, Math.PI * 2); hCtx.fill();
    aCtx.beginPath(); aCtx.arc(cx, cy, size * 0.14, 0, Math.PI * 2); aCtx.stroke();
  } else if (motif === 1) {
    // Winged Scarab
    hCtx.beginPath(); hCtx.ellipse(cx, cy, size * 0.08, size * 0.14, 0, 0, Math.PI * 2); hCtx.fill();
    hCtx.beginPath(); hCtx.moveTo(cx - size * 0.07, cy - size * 0.04); hCtx.quadraticCurveTo(cx - size * 0.25, cy - size * 0.14, cx - size * 0.28, cy + size * 0.04); hCtx.lineTo(cx - size * 0.07, cy + size * 0.05); hCtx.fill();
    hCtx.beginPath(); hCtx.moveTo(cx + size * 0.07, cy - size * 0.04); hCtx.quadraticCurveTo(cx + size * 0.25, cy - size * 0.14, cx + size * 0.28, cy + size * 0.04); hCtx.lineTo(cx + size * 0.07, cy + size * 0.05); hCtx.fill();
  } else if (motif === 2) {
    // Ruler side silhouette bust
    hCtx.beginPath();
    hCtx.moveTo(cx - size * 0.14, cy + size * 0.2);
    hCtx.quadraticCurveTo(cx - size * 0.16, cy - size * 0.18, cx + size * 0.02, cy - size * 0.22);
    hCtx.lineTo(cx + size * 0.13, cy - size * 0.06);
    hCtx.lineTo(cx + size * 0.08, cy + size * 0.01);
    hCtx.lineTo(cx + size * 0.11, cy + size * 0.08);
    hCtx.lineTo(cx + size * 0.03, cy + size * 0.12);
    hCtx.lineTo(cx + size * 0.07, cy + size * 0.2);
    hCtx.closePath();
    hCtx.fill();
    aCtx.stroke();
  } else if (motif === 3) {
    // Ankh / Key of Life emblem
    hCtx.lineWidth = size * 0.042;
    hCtx.beginPath(); hCtx.ellipse(cx, cy - size * 0.11, size * 0.075, size * 0.1, 0, 0, Math.PI * 2); hCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(cx, cy - size * 0.01); hCtx.lineTo(cx, cy + size * 0.22); hCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(cx - size * 0.16, cy + size * 0.03); hCtx.lineTo(cx + size * 0.16, cy + size * 0.03); hCtx.stroke();
  } else {
    // Crescent Moon & Oasis Star
    hCtx.beginPath(); hCtx.arc(cx, cy, size * 0.2, 0, Math.PI * 2); hCtx.fill();
    hCtx.fillStyle = '#505050';
    hCtx.beginPath(); hCtx.arc(cx + size * 0.075, cy - size * 0.03, size * 0.17, 0, Math.PI * 2); hCtx.fill();
    hCtx.fillStyle = '#efefef';
    hCtx.beginPath(); hCtx.arc(cx + size * 0.11, cy - size * 0.03, size * 0.045, 0, Math.PI * 2); hCtx.fill();
  }

  // Crevice dirt & raised gleam
  applyAgingPass(aCtx, hCtx, rCtx, aoCtx, size, wear, rng, metal === 'bronze_verdigris' || metal === 'copper_aged' ? '#4a8f7b' : '#4a3a22', 0.28 + wear * 0.65);

  const normCanvas = heightToNormalCanvas(hCanvas, 4.4);
  const bundle: PbrTexBundle = {
    map: finalizeTexture(aCanvas, true),
    normalMap: finalizeTexture(normCanvas, false),
    roughnessMap: finalizeTexture(rCanvas, false),
    aoMap: finalizeTexture(aoCanvas, false),
  };
  COIN_FACE_CACHE.set(key, bundle);
  return bundle;
}

/** Generate detailed ancient papyrus scroll / map / inscribed tablet texture */
function getScrollFaceTextures(title: string, era: string, condition: ConditionId, seed: number, detail: ArtifactDetailTier): PbrTexBundle {
  const size = detail === 'hero' ? 1024 : 512;
  const key = `scroll_${hashStr(title)}_${condition}_${size}`;
  const cached = SCROLL_FACE_CACHE.get(key);
  if (cached) return cached;

  const rng = mulberry32(hashStr(key) + seed);
  const wear = getWearAmount(condition);

  const aCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  const aoCanvas = document.createElement('canvas');
  aCanvas.width = hCanvas.width = rCanvas.width = aoCanvas.width = size;
  aCanvas.height = hCanvas.height = rCanvas.height = aoCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;
  const hCtx = hCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;
  const aoCtx = aoCanvas.getContext('2d')!;

  aCtx.fillStyle = '#d4ba88';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(225,225,225)';
  rCtx.fillRect(0, 0, size, size);
  aoCtx.fillStyle = '#eaeaea';
  aoCtx.fillRect(0, 0, size, size);

  // Woven criss-cross papyrus fibers
  for (let i = 0; i < size; i += 4) {
    aCtx.fillStyle = rng() > 0.5 ? 'rgba(148,112,62,0.12)' : 'rgba(240,218,176,0.14)';
    aCtx.fillRect(0, i, size, 2);
    aCtx.fillRect(i, 0, 2, size);
    const hv = clampByte(120 + rng() * 18);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(0, i, size, 2);
  }

  // Aged burnt/water-stained vignette border
  const vg = aCtx.createRadialGradient(size * 0.5, size * 0.5, size * 0.24, size * 0.5, size * 0.5, size * 0.68);
  vg.addColorStop(0, 'rgba(92,58,28,0)');
  vg.addColorStop(1, `rgba(74,44,18,${(0.38 + wear * 0.42).toFixed(2)})`);
  aCtx.fillStyle = vg;
  aCtx.fillRect(0, 0, size, size);

  // Decorative inked frame & cartouche emblem
  const pad = size * 0.09;
  aCtx.strokeStyle = 'rgba(66,34,18,0.78)';
  aCtx.lineWidth = size * 0.008;
  aCtx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
  aCtx.strokeStyle = 'rgba(148,46,28,0.68)';
  aCtx.lineWidth = size * 0.004;
  aCtx.strokeRect(pad + size * 0.018, pad + size * 0.018, size - (pad + size * 0.018) * 2, size - (pad + size * 0.018) * 2);

  // Title header & designed sun-compass diagram
  aCtx.fillStyle = 'rgba(48,26,14,0.86)';
  aCtx.textAlign = 'center';
  aCtx.font = `bold ${Math.round(size * 0.044)}px serif`;
  aCtx.fillText(title.slice(0, 26).toUpperCase(), size * 0.5, size * 0.2);
  aCtx.font = `${Math.round(size * 0.026)}px serif`;
  aCtx.fillStyle = 'rgba(110,48,24,0.78)';
  aCtx.fillText(era, size * 0.5, size * 0.25);

  // Sun-star compass / desert map diagram
  const mx = size * 0.5;
  const my = size * 0.44;
  aCtx.strokeStyle = 'rgba(54,30,16,0.75)';
  aCtx.lineWidth = size * 0.006;
  aCtx.beginPath(); aCtx.arc(mx, my, size * 0.12, 0, Math.PI * 2); aCtx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    aCtx.beginPath();
    aCtx.moveTo(mx, my);
    aCtx.lineTo(mx + Math.cos(a) * size * 0.14, my + Math.sin(a) * size * 0.14);
    aCtx.stroke();
  }
  aCtx.fillStyle = 'rgba(148,46,28,0.82)';
  aCtx.beginPath(); aCtx.arc(mx, my, size * 0.022, 0, Math.PI * 2); aCtx.fill();

  // Structured original glyph rows
  for (let row = 0; row < 5; row++) {
    const ry = size * (0.64 + row * 0.052);
    for (let col = 0; col < 14; col++) {
      const rx = size * (0.15 + col * 0.052);
      aCtx.strokeStyle = `rgba(52,28,16,${(0.45 + rng() * 0.35 - wear * 0.15).toFixed(2)})`;
      aCtx.lineWidth = size * 0.005;
      aCtx.beginPath();
      const s = size * 0.015;
      const g = (row * 14 + col + seed) % 6;
      if (g === 0) { aCtx.moveTo(rx - s, ry); aCtx.lineTo(rx, ry - s); aCtx.lineTo(rx + s, ry); }
      else if (g === 1) { aCtx.arc(rx, ry, s * 0.65, 0, Math.PI * 2); }
      else if (g === 2) { aCtx.moveTo(rx - s, ry - s); aCtx.lineTo(rx + s, ry + s); aCtx.moveTo(rx + s, ry - s); aCtx.lineTo(rx - s, ry + s); }
      else if (g === 3) { aCtx.moveTo(rx, ry - s); aCtx.lineTo(rx, ry + s); aCtx.moveTo(rx - s, ry); aCtx.lineTo(rx + s, ry); }
      else if (g === 4) { aCtx.rect(rx - s * 0.6, ry - s * 0.6, s * 1.2, s * 1.2); }
      else { aCtx.moveTo(rx - s, ry + s * 0.5); aCtx.quadraticCurveTo(rx, ry - s, rx + s, ry + s * 0.5); }
      aCtx.stroke();
    }
  }

  applyAgingPass(aCtx, hCtx, rCtx, aoCtx, size, wear, rng, '#694726', 0.25 + wear * 0.6);

  const bundle: PbrTexBundle = {
    map: finalizeTexture(aCanvas, true),
    normalMap: finalizeTexture(heightToNormalCanvas(hCanvas, 2.4), false),
    roughnessMap: finalizeTexture(rCanvas, false),
    aoMap: finalizeTexture(aoCanvas, false),
  };
  SCROLL_FACE_CACHE.set(key, bundle);
  return bundle;
}

/** Build or fetch a cached physically-based MeshPhysicalMaterial */
function getArtifactMaterial(
  kind: ArtifactMatKind,
  condition: ConditionId,
  rarity: RarityId,
  seed: number,
  detail: ArtifactDetailTier,
  emissiveAllow = false,
): THREE.MeshPhysicalMaterial {
  const rar = RARITY_MAP[rarity] ?? RARITY_MAP.common;
  const allowGlow = emissiveAllow && rar.tier >= 8;
  const key = `${kind}_${condition}_${rar.tier >= 8 ? rarity : 'std'}_${seed % 3}_${detail}_${allowGlow ? 1 : 0}`;
  const hit = MAT_CACHE.get(key);
  if (hit) return hit;

  const tex = getArtifactPbrTextures(kind, condition, seed, detail);
  const cond = CONDITION_MAP[condition] ?? CONDITION_MAP.preserved;
  const isMetal = kind === 'gold_ancient' || kind === 'silver_tarnished' || kind === 'bronze_verdigris' || kind === 'copper_aged' || kind === 'electrum_coin' || kind === 'iron_corroded';
  const isGlazed = kind === 'glazed_ceramic';
  const isMarble = kind === 'marble_veined';

  const mat = new THREE.MeshPhysicalMaterial({
    map: tex.map,
    normalMap: tex.normalMap,
    normalScale: new THREE.Vector2(isMetal ? 0.85 : 1.05, isMetal ? 0.85 : 1.05),
    roughnessMap: tex.roughnessMap,
    aoMap: tex.aoMap,
    aoMapIntensity: 0.72,
    metalness: isMetal ? Math.max(0.58, 0.94 - getWearAmount(condition) * 0.28) : isGlazed ? 0.08 : 0.0,
    roughness: isMetal ? Math.max(0.18, Math.min(0.68, cond.wearRoughness * 0.65)) : isGlazed ? 0.24 : isMarble ? 0.34 : 0.92,
    clearcoat: isGlazed ? 0.88 : isMarble ? 0.32 : isMetal ? 0.14 : 0.0,
    clearcoatRoughness: isGlazed ? 0.16 : 0.38,
    emissive: allowGlow ? new THREE.Color(rar.glow) : new THREE.Color(0x000000),
    emissiveIntensity: allowGlow ? 0.28 : 0.0,
    side: kind === 'papyrus_scroll' ? THREE.DoubleSide : THREE.FrontSide,
  });
  MAT_CACHE.set(key, mat);
  return mat;
}

/** Realistic optical gemstone material (faceted highlights, clearcoat, IOR — no fake neon cubes) */
function makeGemMaterial(gem: GemPalette, wear: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: gem.color,
    metalness: gem.name === 'obsidian' ? 0.28 : 0.04,
    roughness: Math.min(0.45, gem.roughness + wear * 0.22),
    ior: gem.ior,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: Math.min(0.35, 0.06 + wear * 0.2),
    transparent: gem.transmission > 0.15,
    opacity: gem.transmission > 0.15 ? 0.84 : 1.0,
    attenuationColor: new THREE.Color(gem.attenuation),
    attenuationDistance: 0.4,
  });
}

function pickGemPalette(name: string, seed: number): GemPalette {
  const n = name.toLowerCase();
  if (n.includes('ruby')) return GEM_PALETTES[0];
  if (n.includes('emerald')) return GEM_PALETTES[1];
  if (n.includes('sapphire')) return GEM_PALETTES[2];
  if (n.includes('amethyst')) return GEM_PALETTES[3];
  if (n.includes('turquoise') || n.includes('oasis')) return GEM_PALETTES[4];
  if (n.includes('quartz') || n.includes('moonstone')) return GEM_PALETTES[5];
  if (n.includes('lapis')) return GEM_PALETTES[6];
  if (n.includes('obsidian')) return GEM_PALETTES[7];
  if (n.includes('citrine') || n.includes('amber')) return GEM_PALETTES[8];
  if (n.includes('carnelian')) return GEM_PALETTES[9];
  return GEM_PALETTES[seed % GEM_PALETTES.length];
}

function pickMetalKind(name: string, rarity: RarityId, seed: number): 'gold_ancient' | 'silver_tarnished' | 'bronze_verdigris' | 'copper_aged' | 'electrum_coin' {
  const n = name.toLowerCase();
  if (n.includes('silver') || n.includes('moon') || n.includes('drachma')) return 'silver_tarnished';
  if (n.includes('copper')) return 'copper_aged';
  if (n.includes('bronze') || n.includes('iron')) return 'bronze_verdigris';
  if (n.includes('electrum')) return 'electrum_coin';
  if (n.includes('gold') || n.includes('aureus') || n.includes('dinar') || n.includes('royal')) return 'gold_ancient';
  const tier = RARITY_MAP[rarity]?.tier ?? 1;
  if (tier >= 7) return 'gold_ancient';
  if (tier >= 5) return 'electrum_coin';
  const pool: Array<'gold_ancient' | 'silver_tarnished' | 'bronze_verdigris' | 'copper_aged' | 'electrum_coin'> = [
    'bronze_verdigris', 'copper_aged', 'silver_tarnished', 'electrum_coin', 'gold_ancient',
  ];
  return pool[seed % pool.length];
}

function pickStoneKind(name: string, seed: number): ArtifactMatKind {
  const n = name.toLowerCase();
  if (n.includes('marble')) return 'marble_veined';
  if (n.includes('granite') || n.includes('obsidian')) return 'granite_speckled';
  if (n.includes('limestone')) return 'limestone_weathered';
  if (n.includes('bronze') || n.includes('gold')) return 'bronze_verdigris';
  const pool: ArtifactMatKind[] = ['sandstone_carved', 'limestone_weathered', 'marble_veined', 'granite_speckled', 'bronze_verdigris'];
  return pool[seed % pool.length];
}

/** Add subtle sand dust clumped on upward-facing crevices when condition is worn/damaged/preserved */
function addSandDustPatch(group: THREE.Group, condition: ConditionId, radius: number, baseY: number, seed: number, detail: ArtifactDetailTier): void {
  const wear = getWearAmount(condition);
  if (wear < 0.35) return;
  const rng = mulberry32(seed + 77);
  const sandMat = getArtifactMaterial('sand_crust', 'worn', 'common', seed, detail);
  const count = condition === 'damaged' ? 4 : condition === 'worn' ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const patch = new THREE.Mesh(
      new THREE.SphereGeometry(radius * (0.18 + rng() * 0.16), 8, 6),
      sandMat,
    );
    const a = rng() * Math.PI * 2;
    patch.scale.set(1.4, 0.24, 1.1);
    patch.position.set(Math.cos(a) * radius * 0.42, baseY, Math.sin(a) * radius * 0.42);
    patch.rotation.y = rng() * Math.PI;
    group.add(patch);
  }
}

/** Copy uv to uv2 so Three.js aoMap binds correctly */
function enableAoUv(g: THREE.Group): void {
  g.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const geo = obj.geometry;
      if (geo && geo.attributes.uv && !geo.attributes.uv2) {
        geo.setAttribute('uv2', geo.attributes.uv);
      }
    }
  });
}

function buildDetailedCoinGroup(name: string, rarity: RarityId, condition: ConditionId, seed: number, detail: ArtifactDetailTier): THREE.Group {
  const g = new THREE.Group();
  const metal = pickMetalKind(name, rarity, seed);
  const rimMat = getArtifactMaterial(metal, condition, rarity, seed, detail);
  const faceBundle = getCoinFaceTextures(metal, condition, seed, detail);
  const cond = CONDITION_MAP[condition] ?? CONDITION_MAP.preserved;
  const faceMat = new THREE.MeshPhysicalMaterial({
    map: faceBundle.map,
    normalMap: faceBundle.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: faceBundle.roughnessMap,
    aoMap: faceBundle.aoMap,
    aoMapIntensity: 0.78,
    metalness: Math.max(0.68, 0.96 - getWearAmount(condition) * 0.24),
    roughness: Math.max(0.18, cond.wearRoughness * 0.62),
    clearcoat: 0.16,
  });

  // Hero standing coin with hammered irregular rim & stamped obverse/reverse faces
  const segs = detail === 'hero' ? 48 : 28;
  const coinGeo = new THREE.CylinderGeometry(0.32, 0.315, 0.058, segs, 1, false);
  // Subtle uneven worn edge displacement
  const pos = coinGeo.attributes.position as THREE.BufferAttribute;
  const wear = getWearAmount(condition);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.28) {
      const ang = Math.atan2(z, x);
      const wobble = 1 + (Math.sin(ang * 7 + seed) * 0.015 + Math.cos(ang * 13 + seed) * 0.01) * (0.4 + wear);
      pos.setX(i, x * wobble);
      pos.setZ(i, z * wobble);
    }
  }
  coinGeo.computeVertexNormals();

  const heroCoin = new THREE.Mesh(coinGeo, [rimMat, faceMat, faceMat]);
  heroCoin.rotation.x = Math.PI / 2 - 0.12;
  heroCoin.rotation.z = -0.18;
  heroCoin.position.set(0, 0.34, 0.04);
  g.add(heroCoin);

  // Reeded milled border ring
  const reed = new THREE.Mesh(new THREE.TorusGeometry(0.316, 0.018, 10, segs), rimMat);
  reed.position.copy(heroCoin.position);
  reed.rotation.set(-0.12, 0, -0.18);
  g.add(reed);

  // Two smaller companion coins nestled beside hero coin for rich hoard read
  const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.158, 0.032, 24), [rimMat, faceMat, faceMat]);
  c2.position.set(0.28, 0.025, -0.12);
  c2.rotation.set(0.08, 0.7, 0.05);
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.142, 0.028, 22), [rimMat, faceMat, faceMat]);
  c3.position.set(-0.26, 0.02, -0.09);
  c3.rotation.set(-0.06, -0.5, -0.12);
  g.add(c3);

  addSandDustPatch(g, condition, 0.3, 0.03, seed, detail);
  return g;
}

function buildDetailedPotteryGroup(
  shapeKind: 'pottery' | 'vase' | 'bowl',
  name: string,
  rarity: RarityId,
  condition: ConditionId,
  seed: number,
  detail: ArtifactDetailTier,
): THREE.Group {
  const g = new THREE.Group();
  const isGlazed = (RARITY_MAP[rarity]?.tier ?? 1) >= 4 || /glaze|lotus|goblet|blue|jade|royal/i.test(name);
  const matKind: ArtifactMatKind = isGlazed ? 'glazed_ceramic' : 'terracotta_pottery';
  const bodyMat = getArtifactMaterial(matKind, condition, rarity, seed, detail);
  const rimMat = getArtifactMaterial(isGlazed ? 'gold_ancient' : 'terracotta_pottery', condition, rarity, seed + 1, detail);
  const interiorMat = new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.96, metalness: 0.0 });
  const segs = detail === 'hero' ? 36 : 22;

  let pts: THREE.Vector2[];
  if (shapeKind === 'bowl') {
    pts = [
      new THREE.Vector2(0.0, 0.02),
      new THREE.Vector2(0.14, 0.02),
      new THREE.Vector2(0.16, 0.06),
      new THREE.Vector2(0.28, 0.16),
      new THREE.Vector2(0.36, 0.28),
      new THREE.Vector2(0.38, 0.33),
      new THREE.Vector2(0.35, 0.34),
      new THREE.Vector2(0.26, 0.2),
      new THREE.Vector2(0.13, 0.08),
      new THREE.Vector2(0.0, 0.06),
    ];
  } else if (shapeKind === 'vase' || /amphora|krater|jar/i.test(name)) {
    pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.12, 0.08),
      new THREE.Vector2(0.28, 0.28),
      new THREE.Vector2(0.31, 0.44),
      new THREE.Vector2(0.22, 0.56),
      new THREE.Vector2(0.12, 0.64),
      new THREE.Vector2(0.13, 0.78),
      new THREE.Vector2(0.2, 0.84),
      new THREE.Vector2(0.175, 0.85),
      new THREE.Vector2(0.105, 0.77),
      new THREE.Vector2(0.1, 0.62),
      new THREE.Vector2(0.0, 0.58),
    ];
  } else {
    // Squat storage jar / oil lamp inspired profile
    pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.32, 0.18),
      new THREE.Vector2(0.35, 0.36),
      new THREE.Vector2(0.28, 0.52),
      new THREE.Vector2(0.16, 0.6),
      new THREE.Vector2(0.21, 0.68),
      new THREE.Vector2(0.185, 0.69),
      new THREE.Vector2(0.135, 0.59),
      new THREE.Vector2(0.0, 0.54),
    ];
  }

  const latheGeo = new THREE.LatheGeometry(pts, segs);
  // Subtle organic handmade wobble + chipped rim on damaged items
  const pos = latheGeo.attributes.position as THREE.BufferAttribute;
  const wear = getWearAmount(condition);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const wobble = 1 + Math.sin(ang * 5 + y * 9 + seed) * 0.016;
    pos.setX(i, x * wobble);
    pos.setZ(i, z * wobble);
    if (condition === 'damaged' && y > 0.55 && Math.sin(ang + seed) > 0.55) {
      pos.setY(i, y - 0.08 * (Math.sin(ang + seed) - 0.55));
    }
  }
  latheGeo.computeVertexNormals();
  const body = new THREE.Mesh(latheGeo, bodyMat);
  g.add(body);

  // Darkened residue interior disc
  const resY = shapeKind === 'bowl' ? 0.09 : 0.48;
  const resDisc = new THREE.Mesh(new THREE.CircleGeometry(shapeKind === 'bowl' ? 0.18 : 0.1, 18), interiorMat);
  resDisc.rotation.x = -Math.PI / 2;
  resDisc.position.y = resY;
  g.add(resDisc);

  // Raised molded shoulder band
  if (shapeKind !== 'bowl') {
    const bandY = shapeKind === 'vase' ? 0.45 : 0.37;
    const bandR = shapeKind === 'vase' ? 0.312 : 0.35;
    const band = new THREE.Mesh(new THREE.TorusGeometry(bandR, 0.016, 8, segs), rimMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = bandY;
    g.add(band);

    // Curved strap handles (skip one handle on damaged items for authentic broken look!)
    const handleSides = condition === 'damaged' ? [-1] : [-1, 1];
    for (const s of handleSides) {
      const topY = shapeKind === 'vase' ? 0.72 : 0.54;
      const botY = shapeKind === 'vase' ? 0.47 : 0.35;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.13, topY, 0),
        new THREE.Vector3(s * 0.31, topY + 0.03, 0),
        new THREE.Vector3(s * 0.39, (topY + botY) * 0.5, 0),
        new THREE.Vector3(s * 0.28, botY, 0),
      ]);
      const hMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.028, 8, false), bodyMat);
      g.add(hMesh);
    }
    if (condition === 'damaged') {
      // Broken clay handle stub on opposite side
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.09, 7), bodyMat);
      stub.position.set(0.29, bandY + 0.02, 0);
      stub.rotation.z = -1.1;
      g.add(stub);
    }
  }

  // Foot ring grounding base
  const foot = new THREE.Mesh(new THREE.TorusGeometry(shapeKind === 'bowl' ? 0.14 : 0.155, 0.02, 8, segs), bodyMat);
  foot.rotation.x = Math.PI / 2;
  foot.position.y = 0.018;
  g.add(foot);

  if (wear > 0.65) {
    // Fallen broken sherd beside vessel
    const sherd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.11), bodyMat);
    sherd.position.set(0.32, 0.018, 0.22);
    sherd.rotation.set(0.12, 0.8, 0.15);
    g.add(sherd);
  }
  addSandDustPatch(g, condition, 0.28, 0.03, seed, detail);
  return g;
}

function buildDetailedJewelleryGroup(
  kind: 'ring' | 'necklace' | 'amulet' | 'jewellery',
  name: string,
  rarity: RarityId,
  condition: ConditionId,
  seed: number,
  detail: ArtifactDetailTier,
): THREE.Group {
  const g = new THREE.Group();
  const metal = pickMetalKind(name, rarity, seed);
  const metalMat = getArtifactMaterial(metal, condition, rarity, seed, detail, true);
  const accentMat = getArtifactMaterial('gold_ancient', condition, rarity, seed + 2, detail);
  const gem = pickGemPalette(name, seed);
  const gemMat = makeGemMaterial(gem, getWearAmount(condition));
  const secondaryGemMat = makeGemMaterial(GEM_PALETTES[(seed + 4) % GEM_PALETTES.length], getWearAmount(condition));

  if (kind === 'ring') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 16, detail === 'hero' ? 48 : 28), metalMat);
    band.position.y = 0.29;
    band.rotation.y = 0.45;
    g.add(band);

    // Sculpted bezel crown gallery
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.09, 8), accentMat);
    bezel.position.set(0, 0.55, 0);
    g.add(bezel);

    // 6 raised prong claws cradling the faceted gem
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.015, 0.13, 6), accentMat);
      prong.position.set(Math.cos(a) * 0.088, 0.61, Math.sin(a) * 0.088);
      prong.rotation.z = Math.cos(a) * -0.18;
      prong.rotation.x = Math.sin(a) * 0.18;
      g.add(prong);
    }

    // Cut gemstone with crown + pavilion
    const stone = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), gemMat);
    stone.scale.set(1.0, 0.82, 1.0);
    stone.position.y = 0.635;
    g.add(stone);

    // Shoulder filigree granulation beads
    for (const s of [-1, 1]) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), accentMat);
      bead.position.set(s * 0.15, 0.5, 0);
      g.add(bead);
    }
  } else if (/crown|diadem|tiara/i.test(name)) {
    // Royal diadem with arched crest & multi-stone inlaid band
    const circlet = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 12, 36), metalMat);
    circlet.rotation.x = Math.PI / 2;
    circlet.position.y = 0.18;
    g.add(circlet);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const h = i === 0 ? 0.28 : i % 2 === 0 ? 0.18 : 0.12;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, h, 4), metalMat);
      spike.position.set(Math.cos(a) * 0.32, 0.21 + h * 0.45, Math.sin(a) * 0.32);
      g.add(spike);
      if (i % 2 === 0 && !(condition === 'damaged' && i === 4)) {
        const inlay = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), i === 0 ? gemMat : secondaryGemMat);
        inlay.position.set(Math.cos(a) * 0.355, 0.19, Math.sin(a) * 0.355);
        g.add(inlay);
      }
    }
  } else if (kind === 'necklace' || kind === 'jewellery') {
    // Articulated multi-link chain arc resting gracefully + pectoral medallion
    const links = 18;
    for (let i = 0; i < links; i++) {
      const t = i / (links - 1);
      const ang = -Math.PI * 0.8 + t * Math.PI * 1.6;
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 6, 12), metalMat);
      link.position.set(Math.sin(ang) * 0.31, 0.18 + Math.cos(ang) * 0.22 + 0.14, 0);
      link.rotation.set(i % 2 === 0 ? Math.PI / 2 : 0, 0, -ang);
      g.add(link);
    }
    // Carved pectoral pendant with cloisonne inlay
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.04, 8), accentMat);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(0, 0.15, 0.02);
    g.add(plate);
    const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), gemMat);
    centerGem.scale.set(0.95, 1.2, 0.55);
    centerGem.position.set(0, 0.15, 0.05);
    g.add(centerGem);
    // Flanking drop gems
    for (const s of [-1, 1]) {
      if (condition === 'damaged' && s === 1) continue;
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), secondaryGemMat);
      drop.position.set(s * 0.18, 0.12, 0.02);
      g.add(drop);
    }
  } else {
    // Amulet: Scarab / winged sun disc / Eye of Horus medallion
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 18), accentMat);
    bail.position.set(0, 0.62, 0);
    g.add(bail);
    const backing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.045, 24), metalMat);
    backing.rotation.x = Math.PI / 2;
    backing.position.y = 0.34;
    g.add(backing);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.028, 10, 28), accentMat);
    frame.position.y = 0.34;
    g.add(frame);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), gemMat);
    core.scale.set(0.85, 1.25, 0.55);
    core.position.set(0, 0.34, 0.035);
    g.add(core);
    // Flanking carved falcon wings
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.075, 0.025), metalMat);
      wing.position.set(s * 0.25, 0.35, 0);
      wing.rotation.z = s * 0.18;
      g.add(wing);
    }
  }
  addSandDustPatch(g, condition, 0.22, 0.02, seed, detail);
  return g;
}

function buildDetailedGemGroup(name: string, condition: ConditionId, seed: number, detail: ArtifactDetailTier): THREE.Group {
  const g = new THREE.Group();
  const gem = pickGemPalette(name, seed);
  const wear = getWearAmount(condition);
  const gemMat = makeGemMaterial(gem, wear);
  const matrixMat = getArtifactMaterial('granite_speckled', condition, 'common', seed, detail);

  // Rough sedimentary host matrix rock base (makes raw buried gems look authentic!)
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), matrixMat);
  rock.scale.set(1.25, 0.45, 1.05);
  rock.position.y = 0.11;
  g.add(rock);

  // Hero faceted hexagonal crystal prism with terminated pyramidal tip
  const buildCrystal = (r: number, h: number): THREE.Group => {
    const cg = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, h, 6), gemMat);
    shaft.position.y = h * 0.5;
    cg.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.88, r * 1.45, 6), gemMat);
    tip.position.y = h + r * 0.725;
    cg.add(tip);
    return cg;
  };

  const mainCrystal = buildCrystal(0.145, 0.44);
  mainCrystal.position.set(-0.02, 0.14, 0);
  mainCrystal.rotation.set(0.12, 0.3, -0.14);
  g.add(mainCrystal);

  const sub1 = buildCrystal(0.085, 0.3);
  sub1.position.set(0.16, 0.14, 0.08);
  sub1.rotation.set(0.28, 0.8, -0.45);
  g.add(sub1);

  if (condition !== 'damaged') {
    const sub2 = buildCrystal(0.072, 0.24);
    sub2.position.set(-0.18, 0.14, -0.05);
    sub2.rotation.set(-0.22, -0.6, 0.42);
    g.add(sub2);
  }
  const sub3 = buildCrystal(0.052, 0.17);
  sub3.position.set(0.06, 0.14, -0.16);
  sub3.rotation.set(-0.4, 0.4, -0.2);
  g.add(sub3);

  return g;
}

function buildDetailedStatueGroup(name: string, rarity: RarityId, condition: ConditionId, seed: number, detail: ArtifactDetailTier): THREE.Group {
  const g = new THREE.Group();
  const matKind = pickStoneKind(name, seed);
  const bodyMat = getArtifactMaterial(matKind, condition, rarity, seed, detail);
  const trimMat = getArtifactMaterial('gold_ancient', condition, rarity, seed + 3, detail);
  const lapisMat = makeGemMaterial(GEM_PALETTES[6], getWearAmount(condition));

  // Stepped carved plinth with recessed inscription plate
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.46), bodyMat);
  p1.position.y = 0.045;
  g.add(p1);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.36), bodyMat);
  p2.position.y = 0.125;
  g.add(p2);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.02), trimMat);
  plaque.position.set(0, 0.05, 0.232);
  g.add(plaque);

  // Pleated lower robe / skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.175, 0.32, 12), bodyMat);
  skirt.position.y = 0.32;
  g.add(skirt);

  // Sculpted torso with broad shoulders
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.115, 0.26, 12), bodyMat);
  torso.position.y = 0.59;
  g.add(torso);

  // Carved broad pectoral collar necklace
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.026, 8, 18, Math.PI * 1.15), trimMat);
  collar.rotation.set(Math.PI * 0.44, 0, Math.PI * 0.92);
  collar.position.set(0, 0.67, 0.055);
  g.add(collar);

  // Articulated shoulders & folded forearms holding scepter
  for (const s of [-1, 1]) {
    if (condition === 'damaged' && s === 1) continue; // Missing arm on damaged sculpture
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), bodyMat);
    shoulder.position.set(s * 0.165, 0.66, 0);
    g.add(shoulder);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.2, 8), bodyMat);
    arm.position.set(s * 0.145, 0.56, 0.07);
    arm.rotation.set(0.75, 0, s * -0.4);
    g.add(arm);
  }

  // Carved head with distinct facial features (nose bridge, brow ridge, inlaid eyes, lips, ear flanges)
  const headY = 0.815;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), bodyMat);
  head.scale.set(0.88, 1.06, 0.94);
  head.position.y = headY;
  g.add(head);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.058, 4), bodyMat);
  nose.rotation.x = Math.PI * 0.45;
  nose.position.set(0, headY - 0.004, 0.105);
  g.add(nose);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), lapisMat);
    eye.position.set(s * 0.036, headY + 0.018, 0.092);
    g.add(eye);
  }

  const lips = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.016), bodyMat);
  lips.position.set(0, headY - 0.042, 0.095);
  g.add(lips);

  // Royal headdress / nemes side lappets & uraeus crest
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.125, 0.15, 8), trimMat);
  crown.position.set(0, headY + 0.1, -0.01);
  g.add(crown);
  for (const s of [-1, 1]) {
    const lappet = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.22, 0.075), bodyMat);
    lappet.position.set(s * 0.115, headY - 0.05, -0.025);
    lappet.rotation.z = s * 0.1;
    g.add(lappet);
  }
  const uraeus = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.075, 6), trimMat);
  uraeus.position.set(0, headY + 0.12, 0.11);
  g.add(uraeus);

  addSandDustPatch(g, condition, 0.26, 0.09, seed, detail);
  return g;
}

function buildDetailedWeaponGroup(name: string, rarity: RarityId, condition: ConditionId, seed: number, detail: ArtifactDetailTier): THREE.Group {
  const g = new THREE.Group();
  const metal = pickMetalKind(name, rarity, seed);
  const bladeMat = getArtifactMaterial(metal, condition, rarity, seed, detail);
  const guardMat = getArtifactMaterial('gold_ancient', condition, rarity, seed + 1, detail);
  const gripMat = getArtifactMaterial('leather_tooled', condition, 'common', seed + 2, detail);

  // Curved ceremonial Khopesh or leaf-bladed dagger profile using ExtrudeGeometry with bevels
  const shape = new THREE.Shape();
  if (/khopesh|sickle/i.test(name)) {
    shape.moveTo(-0.032, 0);
    shape.lineTo(0.032, 0);
    shape.quadraticCurveTo(0.04, 0.24, 0.15, 0.42);
    shape.quadraticCurveTo(0.24, 0.58, 0.12, 0.78);
    shape.lineTo(0.05, 0.74);
    shape.quadraticCurveTo(0.14, 0.56, 0.06, 0.4);
    shape.quadraticCurveTo(-0.03, 0.22, -0.032, 0);
  } else {
    shape.moveTo(-0.048, 0);
    shape.lineTo(0.048, 0);
    shape.quadraticCurveTo(0.065, 0.34, 0.0, 0.76);
    shape.quadraticCurveTo(-0.065, 0.34, -0.048, 0);
  }
  const bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 });
  bladeGeo.center();
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.y = 0.58;
  g.add(blade);

  // Crossguard with rivets
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.075), guardMat);
  guard.position.y = 0.22;
  g.add(guard);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), guardMat);
    fin.position.set(s * 0.125, 0.22, 0);
    g.add(fin);
  }

  // Ribbed leather grip & crescent bronze pommel
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.22, 12), gripMat);
  grip.position.y = 0.11;
  g.add(grip);
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.048, 12), guardMat);
  pommel.position.y = 0.01;
  g.add(pommel);

  addSandDustPatch(g, condition, 0.18, 0.02, seed, detail);
  return g;
}

function buildDetailedDocumentGroup(name: string, era: string, rarity: RarityId, condition: ConditionId, seed: number, detail: ArtifactDetailTier): THREE.Group {
  const g = new THREE.Group();
  const isTablet = /tablet|slab|cipher|encoded|stone|cuneiform/i.test(name);
  const isBook = /book|codex|manuscript|journal|record/i.test(name);

  if (isTablet) {
    const stoneMat = getArtifactMaterial('sandstone_carved', condition, rarity, seed, detail);
    const faceTex = getScrollFaceTextures(name, era, condition, seed, detail);
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex.map,
      normalMap: faceTex.normalMap,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: faceTex.roughnessMap,
      color: '#c9a675',
      roughness: 0.92,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.085), [stoneMat, stoneMat, stoneMat, stoneMat, faceMat, stoneMat]);
    body.position.y = 0.3;
    body.rotation.x = -0.18;
    g.add(body);
    return g;
  }

  if (isBook) {
    const leatherMat = getArtifactMaterial('leather_tooled', condition, rarity, seed, detail);
    const brassMat = getArtifactMaterial('bronze_verdigris', condition, rarity, seed + 1, detail);
    const pageMat = new THREE.MeshStandardMaterial({ color: '#d9c496', roughness: 0.95 });
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.095), leatherMat);
    cover.position.y = 0.28;
    cover.rotation.x = -0.22;
    g.add(cover);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.49, 0.068), pageMat);
    pages.position.set(0.015, 0.28, 0);
    pages.rotation.x = -0.22;
    g.add(pages);
    for (const [cx, cy] of [[-0.17, 0.22], [0.17, 0.22], [-0.17, -0.22], [0.17, -0.22]]) {
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), brassMat);
      boss.position.set(cx, 0.28 + cy * 0.96, 0.052 + cy * -0.15);
      g.add(boss);
    }
    return g;
  }

  // Partially unrolled papyrus scroll with turned wooden dowels, real glyph map & wax seal!
  const scrollTex = getScrollFaceTextures(name, era, condition, seed, detail);
  const paperMat = new THREE.MeshStandardMaterial({
    map: scrollTex.map,
    normalMap: scrollTex.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: scrollTex.roughnessMap,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const dowelMat = getArtifactMaterial('wood_aged', condition, 'common', seed + 3, detail);
  const waxMat = new THREE.MeshStandardMaterial({ color: '#7c1d18', roughness: 0.48, metalness: 0.05 });

  // Open flat parchment sheet
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.42, 8, 4), paperMat);
  sheet.rotation.x = -Math.PI / 2 + 0.14;
  sheet.position.y = 0.12;
  g.add(sheet);

  // Rolled scroll cylinders left & right + wooden finial spindles
  for (const s of [-1, 1]) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.44, 18), paperMat);
    roll.rotation.x = Math.PI / 2 + 0.14;
    roll.position.set(s * 0.29, 0.145, 0);
    g.add(roll);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 12), dowelMat);
    rod.rotation.x = Math.PI / 2 + 0.14;
    rod.position.set(s * 0.29, 0.145, 0);
    g.add(rod);
  }
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.018, 16), waxMat);
  seal.position.set(0.14, 0.138, 0.12);
  g.add(seal);

  return g;
}

function buildDetailedFossilGroup(name: string, condition: ConditionId, seed: number, detail: ArtifactDetailTier): THREE.Group {
  const g = new THREE.Group();
  const boneMat = getArtifactMaterial('bone_fossil', condition, 'common', seed, detail);
  const rockMat = getArtifactMaterial('limestone_weathered', condition, 'common', seed + 1, detail);

  // Fractured sedimentary rock matrix slab
  const slab = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), rockMat);
  slab.scale.set(1.22, 0.28, 1.05);
  slab.position.y = 0.08;
  g.add(slab);

  if (/tooth|claw/i.test(name)) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.16, 0),
      new THREE.Vector3(0.0, 0.34, 0),
      new THREE.Vector3(0.1, 0.48, 0.02),
    ]);
    const tooth = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.085, 12, false), boneMat);
    // Taper to realistic sharp fang tip
    const pos = tooth.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, (y - 0.15) / 0.34));
      const shrink = 1 - t * 0.85;
      pos.setX(i, pos.getX(i) * shrink + t * 0.08);
      pos.setZ(i, pos.getZ(i) * shrink);
    }
    tooth.geometry.computeVertexNormals();
    g.add(tooth);
  } else {
    // True ribbed logarithmic spiral Ammonite fossil shell!
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      const ang = t * Math.PI * 3.8;
      const rad = 0.03 + t * 0.23;
      pts.push(new THREE.Vector3(Math.cos(ang) * rad, 0.18 + t * 0.03, Math.sin(ang) * rad));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, detail === 'hero' ? 64 : 36, 0.055, 10, false);
    const shell = new THREE.Mesh(tubeGeo, boneMat);
    g.add(shell);

    // Transverse rib ridges along outer whorl
    for (let i = 10; i < 35; i += 2) {
      const p = curve.getPoint(i / 36);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.009, 6, 12), boneMat);
      rib.position.copy(p);
      rib.lookAt(0, p.y, 0);
      g.add(rib);
    }
  }
  addSandDustPatch(g, condition, 0.28, 0.15, seed, detail);
  return g;
}

function buildDetailedChestGroup(rarity: RarityId, condition: ConditionId, seed: number, detail: ArtifactDetailTier): THREE.Group {
  const g = new THREE.Group();
  const woodMat = getArtifactMaterial('wood_aged', condition, 'common', seed, detail);
  const ironMat = getArtifactMaterial((RARITY_MAP[rarity]?.tier ?? 1) >= 6 ? 'gold_ancient' : 'iron_corroded', condition, rarity, seed + 1, detail);
  const coinMat = getArtifactMaterial('gold_ancient', 'excellent', 'legendary', seed + 2, detail);

  // Lower slatted chest box
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.34, 0.42), woodMat);
  body.position.y = 0.17;
  g.add(body);

  // Corner vertical iron binding straps & studs
  for (const sx of [-0.3, 0, 0.3]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.355, 0.44), ironMat);
    strap.position.set(sx, 0.172, 0);
    g.add(strap);
  }
  // Ornate front lockplate & keyhole hasp
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.032), ironMat);
  lock.position.set(0, 0.26, 0.22);
  g.add(lock);
  // Side carrying bail rings
  for (const sx of [-0.335, 0.335]) {
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 8, 16), ironMat);
    bail.rotation.y = Math.PI / 2;
    bail.position.set(sx, 0.19, 0);
    g.add(bail);
  }

  // Barrel-arched hinged lid (slightly ajar revealing warm glint of buried coins!)
  const lidGrp = new THREE.Group();
  lidGrp.position.set(0, 0.34, -0.21);
  lidGrp.rotation.x = condition === 'damaged' ? -0.46 : -0.22;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.65, 16, 1, false, 0, Math.PI), woodMat);
  lid.rotation.z = Math.PI / 2;
  lid.position.set(0, 0, 0.21);
  lidGrp.add(lid);
  for (const sx of [-0.3, 0, 0.3]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 8, 18, Math.PI), ironMat);
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(sx, 0, 0.21);
    lidGrp.add(hoop);
  }
  g.add(lidGrp);

  // Subtle gold coin hoard peeking out from inside the ajar seam
  for (let i = 0; i < 6; i++) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.014, 14), coinMat);
    coin.position.set(-0.18 + i * 0.072, 0.35, 0.08 + (i % 2) * 0.05);
    coin.rotation.set(0.2, i * 0.5, 0.15);
    g.add(coin);
  }
  addSandDustPatch(g, condition, 0.34, 0.36, seed, detail);
  return g;
}

function buildDetailedToolGroup(name: string, rarity: RarityId, condition: ConditionId, seed: number, detail: ArtifactDetailTier): THREE.Group {
  const g = new THREE.Group();
  const brassMat = getArtifactMaterial('bronze_verdigris', condition, rarity, seed, detail);
  const woodMat = getArtifactMaterial('wood_aged', condition, 'common', seed + 1, detail);

  if (/compass|astrolabe|measure|dial/i.test(name)) {
    // Ancient graduated brass compass / astrolabe with rotating alidade bar
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.27, 0.045, 32), brassMat);
    plate.position.y = 0.08;
    g.add(plate);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.024, 10, 32), getArtifactMaterial('gold_ancient', condition, rarity, seed, detail));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.105;
    g.add(rim);
    const alidade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.02, 0.042), brassMat);
    alidade.position.y = 0.125;
    alidade.rotation.y = 0.6;
    g.add(alidade);
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.075, 8), getArtifactMaterial('gold_ancient', condition, rarity, seed, detail));
    pin.position.y = 0.16;
    g.add(pin);
  } else {
    // Ancient bronze adze / chisel with riveted hardwood handle
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.56, 10), woodMat);
    handle.rotation.z = Math.PI / 2 - 0.15;
    handle.position.set(-0.08, 0.14, 0);
    g.add(handle);
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.09, 10), brassMat);
    ferrule.rotation.z = Math.PI / 2 - 0.15;
    ferrule.position.set(0.18, 0.18, 0);
    g.add(ferrule);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.11), brassMat);
    head.position.set(0.29, 0.19, 0);
    head.rotation.z = -0.18;
    g.add(head);
  }
  addSandDustPatch(g, condition, 0.22, 0.04, seed, detail);
  return g;
}

function buildDetailedRelicGroup(name: string, era: string, rarity: RarityId, condition: ConditionId, seed: number, detail: ArtifactDetailTier): THREE.Group {
  if (/scroll|papyrus|map|tablet|slab|cipher|encoded|codex|book|document/i.test(name)) {
    return buildDetailedDocumentGroup(name, era, rarity, condition, seed, detail);
  }
  const g = new THREE.Group();
  const goldMat = getArtifactMaterial('gold_ancient', condition, rarity, seed, detail, true);
  const stoneMat = getArtifactMaterial('limestone_weathered', condition, 'common', seed + 1, detail);
  const rar = RARITY_MAP[rarity] ?? RARITY_MAP.common;
  const gemMat = makeGemMaterial(pickGemPalette(name, seed), getWearAmount(condition));

  // Carved stone display base
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.1, 8), stoneMat);
  ped.position.y = 0.05;
  g.add(ped);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.18, 12), goldMat);
  stem.position.y = 0.17;
  g.add(stem);

  // Concentric engraved armillary gyroscope rings
  const segs = detail === 'hero' ? 40 : 24;
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 10, segs), goldMat);
  r1.position.y = 0.48;
  r1.rotation.y = 0.35;
  g.add(r1);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.018, 10, segs), goldMat);
  r2.position.y = 0.48;
  r2.rotation.set(Math.PI * 0.42, 0.6, 0.2);
  g.add(r2);
  const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.014, 8, segs), goldMat);
  r3.position.y = 0.48;
  r3.rotation.set(0.2, 0, Math.PI * 0.38);
  g.add(r3);

  // Cardinal jewel bosses
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const boss = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), gemMat);
    boss.position.set(Math.cos(a) * 0.28 * Math.cos(0.35), 0.48 + Math.sin(a) * 0.28, -Math.cos(a) * 0.28 * Math.sin(0.35));
    g.add(boss);
  }

  // Faceted central mineral core — subtle inner glow ONLY for Mythical/Ancient/Divine relics!
  const coreMat = rar.tier >= 8
    ? new THREE.MeshPhysicalMaterial({ color: rar.color, emissive: new THREE.Color(rar.glow), emissiveIntensity: 0.62, metalness: 0.2, roughness: 0.12, clearcoat: 1.0 })
    : gemMat;
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), coreMat);
  core.position.y = 0.48;
  g.add(core);

  return g;
}

/** Master ultra-detailed 3D artifact factory used consistently in world, backpack, trading, museum & 3D inspection */
export function buildDetailedArtifactMesh(art: ArtifactItem, targetScale = 1, detail: ArtifactDetailTier = 'hero'): THREE.Group {
  const seed = hashStr(art.id || art.name);
  let g: THREE.Group;
  switch (art.category) {
    case 'coin':
      g = buildDetailedCoinGroup(art.name, art.rarity, art.condition, seed, detail);
      break;
    case 'pottery':
      g = buildDetailedPotteryGroup(/bowl|goblet/i.test(art.name) ? 'bowl' : /amphora|krater|vase/i.test(art.name) ? 'vase' : 'pottery', art.name, art.rarity, art.condition, seed, detail);
      break;
    case 'amulet':
      g = buildDetailedJewelleryGroup('amulet', art.name, art.rarity, art.condition, seed, detail);
      break;
    case 'jewellery':
      g = buildDetailedJewelleryGroup(/ring/i.test(art.name) ? 'ring' : 'necklace', art.name, art.rarity, art.condition, seed, detail);
      break;
    case 'weapon':
      g = buildDetailedWeaponGroup(art.name, art.rarity, art.condition, seed, detail);
      break;
    case 'statue':
      g = buildDetailedStatueGroup(art.name, art.rarity, art.condition, seed, detail);
      break;
    case 'fossil':
      g = buildDetailedFossilGroup(art.name, art.condition, seed, detail);
      break;
    case 'relic':
    default:
      g = buildDetailedRelicGroup(art.name, art.era, art.rarity, art.condition, seed, detail);
      break;
  }
  enableAoUv(g);
  g.scale.setScalar(targetScale);
  return g;
}

/** Master ultra-detailed buried dig-hole treasure factory sharing 100% visual parity with inspection & backpack */
export function buildDetailedTreasureMesh(
  shape: TreasureShape,
  rarity: RarityId,
  opts?: { id?: string; name?: string; era?: string; category?: ArtifactCategory; conditionId?: ConditionId; detail?: ArtifactDetailTier },
): THREE.Group {
  const name = opts?.name ?? shape;
  const era = opts?.era ?? 'Ancient Dynasty';
  const condition: ConditionId = opts?.conditionId ?? 'worn';
  const detail: ArtifactDetailTier = opts?.detail ?? 'world';
  const seed = hashStr(opts?.id ?? `${shape}_${name}_${rarity}`);

  let g: THREE.Group;
  switch (shape) {
    case 'coin':
      g = buildDetailedCoinGroup(name, rarity, condition, seed, detail);
      break;
    case 'ring':
      g = buildDetailedJewelleryGroup('ring', name, rarity, condition, seed, detail);
      break;
    case 'necklace':
      g = buildDetailedJewelleryGroup('necklace', name, rarity, condition, seed, detail);
      break;
    case 'gem':
      g = buildDetailedGemGroup(name, condition, seed, detail);
      break;
    case 'pottery':
    case 'vase':
    case 'bowl':
      g = buildDetailedPotteryGroup(shape, name, rarity, condition, seed, detail);
      break;
    case 'statue':
      g = buildDetailedStatueGroup(name, rarity, condition, seed, detail);
      break;
    case 'weapon':
      g = buildDetailedWeaponGroup(name, rarity, condition, seed, detail);
      break;
    case 'fossil':
      g = buildDetailedFossilGroup(name, condition, seed, detail);
      break;
    case 'chest':
      g = buildDetailedChestGroup(rarity, condition, seed, detail);
      break;
    case 'tool':
      g = buildDetailedToolGroup(name, rarity, condition, seed, detail);
      break;
    case 'relic':
    default:
      g = buildDetailedRelicGroup(name, era, rarity, condition, seed, detail);
      break;
  }
  enableAoUv(g);
  return g;
}
