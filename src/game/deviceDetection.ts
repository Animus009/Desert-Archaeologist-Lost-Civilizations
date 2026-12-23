import type { GraphicsQuality } from './WorldEngine';

export interface DeviceProfile {
  recommendedQuality: GraphicsQuality;
  cores: number;
  memoryGb: number | null;
  isMobile: boolean;
  gpuRenderer: string;
  maxTextureSize: number;
  pixelRatio: number;
}

export interface PerformanceSnapshot {
  avgFps: number;
  minFps: number;
  onePercentLowFps: number;
  pointOnePercentLowFps: number;
  frameTimeMs: number;
  maxFrameTimeMs: number;
  spikeCount: number;
  memoryMb: number | null;
}

/**
 * Inspect real browser & WebGL device capabilities on first launch to pick
 * a balanced starting graphics preset without forcing low-end hardware into
 * heavy Ultra/Cinematic rendering.
 */
export function detectDeviceCapabilities(): DeviceProfile {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const win = typeof window !== 'undefined' ? window : null;

  const ua = nav?.userAgent ?? '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const cores = typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const memoryGb =
    nav && 'deviceMemory' in nav && typeof (nav as { deviceMemory?: number }).deviceMemory === 'number'
      ? (nav as { deviceMemory: number }).deviceMemory
      : null;
  const pixelRatio = win?.devicePixelRatio ?? 1;

  let gpuRenderer = 'Unknown GPU';
  let maxTextureSize = 4096;
  if (typeof document !== 'undefined') {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (gl && gl instanceof WebGLRenderingContext) {
        maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          gpuRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || 'Unknown GPU');
        }
      }
    } catch {
      // Safe fallback when WebGL probe is blocked
    }
  }

  const lowerGpu = gpuRenderer.toLowerCase();
  const isSoftware =
    lowerGpu.includes('swiftshader') ||
    lowerGpu.includes('llvmpipe') ||
    lowerGpu.includes('software') ||
    lowerGpu.includes('mesa');
  const isIntegratedOrLow =
    isSoftware ||
    lowerGpu.includes('intel hd') ||
    lowerGpu.includes('intel(r) uhd') ||
    lowerGpu.includes('adreno 3') ||
    lowerGpu.includes('adreno 4') ||
    lowerGpu.includes('adreno 5') ||
    lowerGpu.includes('mali-g3') ||
    lowerGpu.includes('mali-g5') ||
    lowerGpu.includes('mali-t');
  const isHighEndGpu =
    /rtx|rx 6|rx 7|rx 8|radeon pro|apple m[1-9]|gtx 16|gtx 1080|gtx 1070|geforce mx5/.test(lowerGpu);

  let recommendedQuality: GraphicsQuality = 'medium';
  if (isSoftware || maxTextureSize < 4096 || (memoryGb !== null && memoryGb <= 3) || cores <= 2) {
    recommendedQuality = 'low';
  } else if (isMobile) {
    recommendedQuality = memoryGb !== null && memoryGb >= 6 && cores >= 6 ? 'medium' : 'low';
  } else if (isHighEndGpu && cores >= 8 && (memoryGb === null || memoryGb >= 8)) {
    recommendedQuality = 'ultra';
  } else if (!isIntegratedOrLow && cores >= 6 && (memoryGb === null || memoryGb >= 6)) {
    recommendedQuality = 'high';
  } else if (isIntegratedOrLow) {
    recommendedQuality = 'low';
  }

  return {
    recommendedQuality,
    cores,
    memoryGb,
    isMobile,
    gpuRenderer,
    maxTextureSize,
    pixelRatio,
  };
}

/** Lightweight rolling performance tracker used by Settings → Graphics diagnostics */
export function sampleRuntimeMemoryMb(): number | null {
  if (typeof performance === 'undefined') return null;
  const mem = (performance as { memory?: { usedJSHeapSize: number } }).memory;
  if (!mem || !mem.usedJSHeapSize) return null;
  return Math.round(mem.usedJSHeapSize / (1024 * 1024));
}

export class FramePerfTracker {
  private samples: Float32Array = new Float32Array(300);
  private writeIdx = 0;
  private count = 0;
  private spikes = 0;

  recordFrame(dtMs: number): void {
    if (!Number.isFinite(dtMs) || dtMs <= 0 || dtMs > 500) return;
    this.samples[this.writeIdx] = dtMs;
    this.writeIdx = (this.writeIdx + 1) % this.samples.length;
    if (this.count < this.samples.length) this.count += 1;
    if (dtMs > 34) this.spikes += 1;
  }

  getRollingAvgMs(windowSize = 45): number {
    const n = Math.min(windowSize, this.count);
    if (n === 0) return 16.7;
    let sum = 0;
    const len = this.samples.length;
    for (let i = 1; i <= n; i++) {
      sum += this.samples[(this.writeIdx - i + len) % len];
    }
    return sum / n;
  }

  getSnapshot(): PerformanceSnapshot {
    if (this.count === 0) {
      return {
        avgFps: 0,
        minFps: 0,
        onePercentLowFps: 0,
        pointOnePercentLowFps: 0,
        frameTimeMs: 0,
        maxFrameTimeMs: 0,
        spikeCount: this.spikes,
        memoryMb: sampleRuntimeMemoryMb(),
      };
    }
    const vals = new Array<number>(this.count);
    let sum = 0;
    let maxDt = 0;
    for (let i = 0; i < this.count; i++) {
      const v = this.samples[i];
      vals[i] = v;
      sum += v;
      if (v > maxDt) maxDt = v;
    }
    vals.sort((a, b) => b - a); // descending frame times (worst first)
    const p1Count = Math.max(1, Math.ceil(this.count * 0.01));
    const p01Count = Math.max(1, Math.ceil(this.count * 0.001));
    let p1Sum = 0;
    for (let i = 0; i < p1Count; i++) p1Sum += vals[i];
    let p01Sum = 0;
    for (let i = 0; i < p01Count; i++) p01Sum += vals[i];

    const avgDt = sum / this.count;
    return {
      avgFps: Math.round(Math.min(240, 1000 / Math.max(1, avgDt))),
      minFps: Math.round(Math.min(240, 1000 / Math.max(1, maxDt))),
      onePercentLowFps: Math.round(Math.min(240, 1000 / Math.max(1, p1Sum / p1Count))),
      pointOnePercentLowFps: Math.round(Math.min(240, 1000 / Math.max(1, p01Sum / p01Count))),
      frameTimeMs: Number(avgDt.toFixed(1)),
      maxFrameTimeMs: Number(maxDt.toFixed(1)),
      spikeCount: this.spikes,
      memoryMb: sampleRuntimeMemoryMb(),
    };
  }
}

export const GRAPHICS_PRESET_DETAILS: Record<
  GraphicsQuality,
  { label: string; summary: string }
> = {
  low: { label: 'Low', summary: 'Prioritizes smooth FPS on mobile & low-end GPUs (no shadows, 1.0× DPR).' },
  medium: { label: 'Medium', summary: 'Balanced lighting, soft shadows & steady frame pacing.' },
  high: { label: 'High', summary: 'Crisp shadows, rich vegetation density & full reflections.' },
  ultra: { label: 'Ultra', summary: 'Maximum detail, sharp shadow cascades & long view distances.' },
  cinematic: { label: 'Cinematic', summary: 'Highest atmospheric fidelity for dedicated desktop GPUs.' },
};
