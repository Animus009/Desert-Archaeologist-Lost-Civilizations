/** Zero-dependency procedural Web Audio synthesizer for Desert Archaeologist */
export type SurfaceMaterial =
  | 'soft_sand'
  | 'packed_sand'
  | 'gravel'
  | 'rock'
  | 'stone_floor'
  | 'ancient_tile'
  | 'wood_floor'
  | 'grass'
  | 'mud'
  | 'water_edge';

/** Exact 1:1 registry of user-supplied audio filenames expected under /public/audio/ */
export const CUSTOM_SOUND_FILES = {
  ancientPuzzle: 'Ancient puzzle mechanism moving.mp3',
  backpack: 'Backpack opening and closing.mp3',
  caveEchoes: 'Cave and temple atmospheric echoes.mp3',
  clothingMove: 'Clothing and backpack movement.mp3',
  coinsClink: 'Coins and gemstones clinking.mp3',
  desertNight: 'desert night.mp3',
  jumpLand: 'Jumping and landing.mp3',
  explorationMusic: 'Main exploration background music..mp3',
  mainMenuMusic: 'main menu music.mp3',
  detectorScan: 'Metal detector scanning.mp3',
  detectorSignal: 'Metal detector treasure signal.mp3',
  npcConv1: 'NPC Conversations.mp3',
  npcConv2: 'NPC Conversations 2.mp3',
  npcConv3: 'NPC Conversations 3.mp3',
  npcGreeting: 'NPC Greetings.mp3',
  npcReaction1: 'NPC Reactions.mp3',
  npcReaction2: 'NPC Reactions 2.mp3',
  npcWorking1: 'NPC Working.mp3',
  npcWorking2: 'NPC Working 2.mp3',
  playerBreath: 'Player breathing during exertion.mp3',
  questComplete: 'Quest completion and achievement notification.mp3',
  rareArtifact: 'Rare artifact discovery sound.mp3',
  sellItem: 'Selling an item and receiving money.mp3',
  shopGreeting1: 'Shopkeeper Greeting.mp3',
  shopGreeting2: 'Shopkeeper Greeting 2.mp3',
  shopGreeting3: 'Shopkeeper Greeting 3.mp3',
  shopGreeting4: 'Shopkeeper Greeting 4.mp3',
  shopGreeting5: 'Shopkeeper Greeting 5.mp3',
  shopAfterTrade: 'Shopkeeper Greeting After Trade .mp3',
  shopNoMoneyAnger: 'Shopkeeper Greeting Anger When No Money.mp3',
  shopNoMoney: 'Shopkeeper Greeting When No Money .mp3',
  shovelSand: 'Shovel digging into sand.mp3',
  shovelStone: 'Shovel hitting stone.mp3',
  townAmbiance: 'town ambiance.mp3',
  townSound2: 'town sound 2.mp3',
  walkSand: 'Walking on sand.mp3',
  wind1: 'wind.mp3',
  wind2: 'wind 2.mp3',
} as const;

export type CustomSoundKey = keyof typeof CUSTOM_SOUND_FILES;

const CUSTOM_AUDIO_DB = 'da_custom_audio_v1';
const CUSTOM_AUDIO_STORE = 'files';

function normalizeAudioName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/\.+\.(mp3|wav|ogg|m4a)$/i, '.$1')
    .replace(/\s+\.(mp3|wav|ogg|m4a)$/i, '.$1')
    .trim();
}

const NORMALIZED_SOUND_MAP = new Map<string, CustomSoundKey>(
  (Object.keys(CUSTOM_SOUND_FILES) as CustomSoundKey[]).map((k) => [
    normalizeAudioName(CUSTOM_SOUND_FILES[k]),
    k,
  ]),
);

function openAudioDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(CUSTOM_AUDIO_DB, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(CUSTOM_AUDIO_STORE)) {
          req.result.createObjectStore(CUSTOM_AUDIO_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetAudio(key: CustomSoundKey): Promise<ArrayBuffer | null> {
  const db = await openAudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_AUDIO_STORE, 'readonly');
      const req = tx.objectStore(CUSTOM_AUDIO_STORE).get(key);
      req.onsuccess = () => resolve(req.result instanceof ArrayBuffer ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutAudio(key: CustomSoundKey, buf: ArrayBuffer): Promise<void> {
  const db = await openAudioDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_AUDIO_STORE, 'readwrite');
      tx.objectStore(CUSTOM_AUDIO_STORE).put(buf, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbClearAudio(): Promise<void> {
  const db = await openAudioDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(CUSTOM_AUDIO_STORE, 'readwrite');
      tx.objectStore(CUSTOM_AUDIO_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

class DesertAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private buffers = new Map<CustomSoundKey, AudioBuffer>();
  private missingKeys = new Set<CustomSoundKey>();
  private loadingKeys = new Set<CustomSoundKey>();
  private lastPlayedAt = new Map<string, number>();
  private musicSource: { key: CustomSoundKey; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private activeFootstep: { key: CustomSoundKey; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private ambientLoops = new Map<CustomSoundKey, { src: AudioBufferSourceNode; gain: GainNode }>();
  private currentMusicTrack: CustomSoundKey | null = 'mainMenuMusic';
  private inMainMenu = true;
  private musicToken = 0;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private listenerChangeCbs = new Set<() => void>();

  onStatusChange(cb: () => void): () => void {
    this.listenerChangeCbs.add(cb);
    return () => { this.listenerChangeCbs.delete(cb); };
  }

  private emitChange(): void {
    for (const cb of this.listenerChangeCbs) cb();
  }

  private ensureBuses(): void {
    if (!this.ctx) return;
    if (!this.sfxGain) {
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.muted || this.inMainMenu ? 0 : 1;
      this.sfxGain.connect(this.ctx.destination);
    }
    if (!this.ambientGain) {
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.muted || this.inMainMenu ? 0 : 1;
      this.ambientGain.connect(this.ctx.destination);
    }
  }

  private gameplayPreloaded = false;
  private bufferBytes = new Map<CustomSoundKey, number>();
  private totalBufferBytes = 0;
  private readonly maxBufferBytes = (() => {
    if (typeof navigator === 'undefined') return 96 * 1024 * 1024;
    const mem = (navigator as { deviceMemory?: number }).deviceMemory;
    const isMob = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    if (isMob || (typeof mem === 'number' && mem <= 4)) return 96 * 1024 * 1024; // ~96 MB PCM cap for 4 GB / mobile
    return 192 * 1024 * 1024; // ~192 MB PCM cap for desktop
  })();

  private estimateBufferBytes(buf: AudioBuffer): number {
    return buf.length * Math.max(1, buf.numberOfChannels) * 4;
  }

  private setCachedBuffer(key: CustomSoundKey, buf: AudioBuffer): void {
    const prev = this.bufferBytes.get(key);
    if (prev !== undefined) this.totalBufferBytes -= prev;
    // Refresh insertion order for simple LRU tracking
    if (this.buffers.has(key)) this.buffers.delete(key);
    this.buffers.set(key, buf);
    const bytes = this.estimateBufferBytes(buf);
    this.bufferBytes.set(key, bytes);
    this.totalBufferBytes += bytes;
    this.evictBuffersIfOverBudget();
  }

  private touchBuffer(key: CustomSoundKey): AudioBuffer | undefined {
    const buf = this.buffers.get(key);
    if (!buf) return undefined;
    this.buffers.delete(key);
    this.buffers.set(key, buf);
    return buf;
  }

  private evictBuffersIfOverBudget(): void {
    if (this.totalBufferBytes <= this.maxBufferBytes) return;
    for (const key of this.buffers.keys()) {
      if (this.totalBufferBytes <= this.maxBufferBytes * 0.82) break;
      if (key === this.currentMusicTrack || this.musicSource?.key === key) continue;
      if (this.ambientLoops.has(key)) continue;
      if (this.activeFootstep?.key === key) continue;
      const b = this.bufferBytes.get(key) ?? 0;
      this.buffers.delete(key);
      this.bufferBytes.delete(key);
      this.totalBufferBytes = Math.max(0, this.totalBufferBytes - b);
    }
  }

  private preloadGameplayAudio(): void {
    if (this.gameplayPreloaded || !this.ctx) return;
    this.gameplayPreloaded = true;
    // Only preload small, frequent interactive SFX on entry.
    // Heavy multi-MB ambient beds & rare voice lines stream/decode lazily on demand to save hundreds of MB of PCM RAM!
    const coreSfx: CustomSoundKey[] = [
      'walkSand',
      'shovelSand',
      'shovelStone',
      'detectorScan',
      'detectorSignal',
      'jumpLand',
      'coinsClink',
      'backpack',
      'rareArtifact',
      'questComplete',
      'sellItem',
    ];
    let cursor = 0;
    const worker = async (): Promise<void> => {
      while (cursor < coreSfx.length && this.ctx && !this.inMainMenu) {
        const nextKey = coreSfx[cursor++];
        if (!this.buffers.has(nextKey) && !this.missingKeys.has(nextKey)) {
          await this.loadCustomBuffer(nextKey);
          await new Promise((r) => setTimeout(r, 90));
        }
      }
      if (this.inMainMenu && cursor < coreSfx.length) {
        this.gameplayPreloaded = false;
      }
    };
    void worker();
  }

  /** Strict audio gate: on Main Menu ONLY mainMenuMusic may play; in-game enables ambience + SFX */
  setInMainMenu(inMenu: boolean): void {
    this.inMainMenu = inMenu;
    if (this.ctx) {
      this.ensureBuses();
      const t = this.ctx.currentTime;
      if (this.sfxGain) {
        this.sfxGain.gain.cancelScheduledValues(t);
        this.sfxGain.gain.setValueAtTime(inMenu || this.muted ? 0 : 1, t);
      }
      if (this.ambientGain) {
        this.ambientGain.gain.cancelScheduledValues(t);
        this.ambientGain.gain.setValueAtTime(inMenu || this.muted ? 0 : 1, t);
      }
    }
    if (inMenu) {
      this.stopFootsteps();
      this.stopAllAmbientLoops();
      this.setMusicTrack('mainMenuMusic', 0.28);
    } else {
      this.preloadGameplayAudio();
      this.setMusicTrack('explorationMusic', 0.24);
    }
  }

  /** Immediately stop any active footstep audio so no trailing or double step can linger */
  stopFootsteps(): void {
    const cur = this.activeFootstep;
    if (!cur) return;
    this.activeFootstep = null;
    try {
      const ctx = this.ctx;
      if (ctx) {
        const t = ctx.currentTime;
        cur.gain.gain.cancelScheduledValues(t);
        cur.gain.gain.setValueAtTime(Math.max(0.0001, cur.gain.gain.value), t);
        cur.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
        cur.src.stop(t + 0.055);
      } else {
        cur.src.stop();
      }
    } catch {
      // already stopped
    }
  }

  private stopAllAmbientLoops(): void {
    const ctx = this.ctx;
    for (const [k, a] of this.ambientLoops.entries()) {
      try {
        if (ctx) {
          a.gain.gain.cancelScheduledValues(ctx.currentTime);
          a.gain.gain.setValueAtTime(0, ctx.currentTime);
        }
        a.src.stop();
      } catch {
        // already stopped
      }
      this.ambientLoops.delete(k);
    }
  }

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx) {
        this.ensureBuses();
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().then(() => {
            const desired = this.inMainMenu ? 'mainMenuMusic' : 'explorationMusic';
            if (!this.musicSource && !this.muted) {
              this.currentMusicTrack = null;
              this.setMusicTrack(desired, this.inMainMenu ? 0.28 : 0.24);
            }
          });
        } else if (!this.musicSource && !this.muted) {
          const desired = this.inMainMenu ? 'mainMenuMusic' : 'explorationMusic';
          this.currentMusicTrack = null;
          this.setMusicTrack(desired, this.inMainMenu ? 0.28 : 0.24);
        }
        if (!this.inMainMenu) this.preloadGameplayAudio();
      }
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.ensureBuses();
      const resumeDone = this.ctx.state === 'suspended' ? this.ctx.resume() : Promise.resolve();
      this.unlocked = true;
      void resumeDone.then(() => {
        const desired = this.inMainMenu ? 'mainMenuMusic' : 'explorationMusic';
        this.currentMusicTrack = null;
        this.setMusicTrack(desired, this.inMainMenu ? 0.28 : 0.24);
      });
      // Always prioritize mainMenuMusic first; defer the other 40 gameplay files until entering the world
      void this.loadCustomBuffer('mainMenuMusic');
      if (!this.inMainMenu) this.preloadGameplayAudio();
    } catch {
      // Audio unavailable
    }
  }

  /** Match & persistently save user-selected MP3 files from disk into IndexedDB */
  async importCustomAudioFiles(files: FileList | File[]): Promise<{ matched: number; total: number; unmatched: string[] }> {
    this.unlock();
    const list = Array.from(files);
    const unmatched: string[] = [];
    let matched = 0;

    for (const file of list) {
      // Exact filename match first, then normalized (handles trailing spaces / double dots / case)
      let hitKey: CustomSoundKey | undefined;
      for (const k of Object.keys(CUSTOM_SOUND_FILES) as CustomSoundKey[]) {
        if (CUSTOM_SOUND_FILES[k] === file.name) {
          hitKey = k;
          break;
        }
      }
      if (!hitKey) {
        hitKey = NORMALIZED_SOUND_MAP.get(normalizeAudioName(file.name));
      }
      if (!hitKey) {
        unmatched.push(file.name);
        continue;
      }
      try {
        const raw = await file.arrayBuffer();
        const copyForStore = raw.slice(0);
        await idbPutAudio(hitKey, copyForStore);
        if (this.ctx) {
          const decoded = await this.ctx.decodeAudioData(raw);
          this.setCachedBuffer(hitKey, decoded);
          this.missingKeys.delete(hitKey);
        }
        matched++;
      } catch {
        unmatched.push(file.name);
      }
    }

    // If current music track was just imported, start it immediately
    if (this.currentMusicTrack && this.buffers.has(this.currentMusicTrack) && !this.musicSource && !this.muted) {
      const target = this.currentMusicTrack;
      this.currentMusicTrack = null;
      this.setMusicTrack(target as 'mainMenuMusic' | 'explorationMusic', 0.24);
    }
    this.emitChange();
    return { matched, total: list.length, unmatched };
  }

  async clearCustomAudioBank(): Promise<void> {
    await idbClearAudio();
    this.buffers.clear();
    this.bufferBytes.clear();
    this.totalBufferBytes = 0;
    this.missingKeys.clear();
    if (this.musicSource) {
      try { this.musicSource.src.stop(); } catch { /* ended */ }
      this.musicSource = null;
    }
    for (const a of this.ambientLoops.values()) {
      try { a.src.stop(); } catch { /* ended */ }
    }
    this.ambientLoops.clear();
    this.emitChange();
  }

  getCustomAudioCounts(): { loaded: number; expected: number } {
    return {
      loaded: this.buffers.size,
      expected: Object.keys(CUSTOM_SOUND_FILES).length,
    };
  }

  private rateLimitUntil = 0;

  private async loadCustomBuffer(key: CustomSoundKey): Promise<AudioBuffer | null> {
    if (!this.ctx || this.missingKeys.has(key)) return null;
    if (Date.now() < this.rateLimitUntil) return null;
    const hit = this.touchBuffer(key);
    if (hit) return hit;
    if (this.loadingKeys.has(key)) return null;
    this.loadingKeys.add(key);
    try {
      // 1. Check persistent IndexedDB (imported via Settings -> Import Sound Pack)
      const stored = await idbGetAudio(key);
      if (stored && this.ctx) {
        const decoded = await this.ctx.decodeAudioData(stored.slice(0));
        this.setCachedBuffer(key, decoded);
        this.emitChange();
        return decoded;
      }

      // 2. Check static /public/audio/<exact-filename>
      const filename = CUSTOM_SOUND_FILES[key];
      const url = `/audio/${encodeURIComponent(filename)}`;
      const res = await fetch(url, { cache: 'force-cache' });
      if (res.status === 429) {
        const retrySec = Number(res.headers.get('retry-after'));
        const waitMs = Number.isFinite(retrySec) && retrySec > 0 ? Math.min(60_000, retrySec * 1000) : 15_000;
        this.rateLimitUntil = Date.now() + waitMs;
        return null;
      }
      if (!res.ok) {
        this.missingKeys.add(key);
        return null;
      }
      const cType = res.headers.get('content-type') || '';
      if (cType.includes('text/html')) {
        // SPA fallback returned index.html instead of an actual MP3
        this.missingKeys.add(key);
        return null;
      }
      const arr = await res.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arr);
      this.setCachedBuffer(key, decoded);
      this.emitChange();
      return decoded;
    } catch {
      this.missingKeys.add(key);
      return null;
    } finally {
      this.loadingKeys.delete(key);
    }
  }

  /** Play an exact user-supplied sound file if present in public/audio/ with optional 3D spatial position */
  playCustom(
    key: CustomSoundKey,
    opts?: {
      volume?: number;
      rate?: number;
      cooldownMs?: number;
      pos?: { x: number; y: number; z: number };
      maxDist?: number;
    },
  ): boolean {
    const ctx = this.getContext();
    if (!ctx) return false;
    const cd = opts?.cooldownMs ?? 80;
    const now = performance.now();
    const prev = this.lastPlayedAt.get(key) ?? 0;
    if (now - prev < cd) return true; // Prevent glitchy duplicate stacking

    const buf = this.touchBuffer(key);
    if (!buf) {
      if (!this.missingKeys.has(key)) void this.loadCustomBuffer(key);
      return false;
    }

    this.lastPlayedAt.set(key, now);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    if (opts?.rate) src.playbackRate.value = opts.rate;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, opts?.volume ?? 0.65));

    this.ensureBuses();
    const out = this.sfxGain ?? ctx.destination;
    if (opts?.pos) {
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 4;
      panner.maxDistance = opts.maxDist ?? 80;
      panner.rolloffFactor = 1.4;
      panner.positionX.value = opts.pos.x;
      panner.positionY.value = opts.pos.y;
      panner.positionZ.value = opts.pos.z;
      src.connect(gain).connect(panner).connect(out);
    } else {
      src.connect(gain).connect(out);
    }
    src.start(ctx.currentTime);
    return true;
  }

  /** Update Web Audio 3D listener position/heading from the player camera */
  updateListener(x: number, y: number, z: number, fx: number, fz: number): void {
    const ctx = this.ctx;
    if (!ctx || !ctx.listener) return;
    const L = ctx.listener;
    if ('positionX' in L) {
      L.positionX.value = x;
      L.positionY.value = y;
      L.positionZ.value = z;
      L.forwardX.value = fx;
      L.forwardY.value = 0;
      L.forwardZ.value = fz;
      L.upX.value = 0;
      L.upY.value = 1;
      L.upZ.value = 0;
    }
  }

  /** Smoothly switch looping background music track (mainMenuMusic strictly enforced while on Main Menu) */
  setMusicTrack(key: 'mainMenuMusic' | 'explorationMusic' | null, targetVol = 0.28): void {
    const safeKey = this.inMainMenu && key !== 'mainMenuMusic' ? 'mainMenuMusic' : key;
    if (this.currentMusicTrack === safeKey && this.musicSource) return;
    this.currentMusicTrack = safeKey;
    const token = ++this.musicToken;
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.musicSource) {
      const old = this.musicSource;
      try {
        old.gain.gain.cancelScheduledValues(ctx.currentTime);
        old.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
      } catch { /* ignore */ }
      setTimeout(() => { try { old.src.stop(); } catch { /* ended */ } }, 620);
      this.musicSource = null;
    }
    if (!safeKey || this.muted) return;
    void this.loadCustomBuffer(safeKey).then((buf) => {
      if (!buf || !this.ctx || token !== this.musicToken || this.currentMusicTrack !== safeKey || this.muted) return;
      if (this.inMainMenu && safeKey !== 'mainMenuMusic') return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(targetVol, this.ctx.currentTime + 0.85);
      src.connect(gain).connect(this.ctx.destination);
      src.start(this.ctx.currentTime);
      this.musicSource = { key: safeKey, src, gain };
    });
  }

  /** Update smoothly looped ambient bed volume (blocked strictly while on the Main Menu) */
  setAmbientLevel(key: CustomSoundKey, targetVol: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.inMainMenu) {
      if (this.ambientLoops.size > 0) this.stopAllAmbientLoops();
      return;
    }
    this.ensureBuses();
    const existing = this.ambientLoops.get(key);
    const v = this.muted ? 0 : Math.max(0, Math.min(0.85, targetVol));
    if (existing) {
      existing.gain.gain.linearRampToValueAtTime(v, ctx.currentTime + 0.6);
      return;
    }
    if (v <= 0.01) return;
    void this.loadCustomBuffer(key).then((buf) => {
      if (!buf || !this.ctx || this.inMainMenu || this.ambientLoops.has(key)) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(this.muted ? 0 : targetVol, this.ctx.currentTime + 0.9);
      src.connect(gain).connect(this.ambientGain ?? this.ctx.destination);
      src.start(this.ctx.currentTime);
      this.ambientLoops.set(key, { src, gain });
    });
  }

  /** Convenience triggers for the custom audio slots */
  playBackpack(): void { this.playCustom('backpack', { volume: 0.55, cooldownMs: 180 }); }
  playJumpLand(): void { this.playCustom('jumpLand', { volume: 0.52, cooldownMs: 220 }); }
  playQuestComplete(): void {
    if (!this.playCustom('questComplete', { volume: 0.65, cooldownMs: 400 })) this.playDiscovery(7);
  }
  playSellItem(): void {
    if (!this.playCustom('sellItem', { volume: 0.62, cooldownMs: 160 })) this.playCoin();
  }
  playPuzzleMechanism(pos?: { x: number; y: number; z: number }): void {
    this.playCustom('ancientPuzzle', { volume: 0.72, cooldownMs: 500, pos });
  }
  playClothingMove(): void { this.playCustom('clothingMove', { volume: 0.25, cooldownMs: 360 }); }
  playPlayerBreath(): void { this.playCustom('playerBreath', { volume: 0.35, cooldownMs: 1800 }); }
  playShopkeeperGreeting(kind: 'normal' | 'after_trade' | 'no_money' | 'anger'): void {
    if (kind === 'after_trade') { this.playCustom('shopAfterTrade', { volume: 0.7, cooldownMs: 900 }); return; }
    if (kind === 'no_money') { this.playCustom('shopNoMoney', { volume: 0.7, cooldownMs: 900 }); return; }
    if (kind === 'anger') { this.playCustom('shopNoMoneyAnger', { volume: 0.74, cooldownMs: 900 }); return; }
    const pool: CustomSoundKey[] = ['shopGreeting1', 'shopGreeting2', 'shopGreeting3', 'shopGreeting4', 'shopGreeting5'];
    this.playCustom(pool[Math.floor(Math.random() * pool.length)], { volume: 0.68, cooldownMs: 1400 });
  }
  playNpcVoice(kind: 'greeting' | 'conversation' | 'reaction' | 'working', pos?: { x: number; y: number; z: number }): void {
    const pools: Record<typeof kind, CustomSoundKey[]> = {
      greeting: ['npcGreeting'],
      conversation: ['npcConv1', 'npcConv2', 'npcConv3'],
      reaction: ['npcReaction1', 'npcReaction2'],
      working: ['npcWorking1', 'npcWorking2'],
    };
    const arr = pools[kind];
    this.playCustom(arr[Math.floor(Math.random() * arr.length)], { volume: 0.56, cooldownMs: 2200, pos, maxDist: 42 });
  }

  /** Report which custom audio files are loaded vs missing in public/audio/ */
  getCustomSoundStatus(): { loaded: string[]; missing: string[] } {
    return {
      loaded: Array.from(this.buffers.keys()).map((k) => CUSTOM_SOUND_FILES[k]),
      missing: Array.from(this.missingKeys).map((k) => CUSTOM_SOUND_FILES[k]),
    };
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (m) this.stopFootsteps();
    if (this.ctx) {
      this.ensureBuses();
      const t = this.ctx.currentTime;
      if (this.sfxGain) {
        this.sfxGain.gain.cancelScheduledValues(t);
        this.sfxGain.gain.setValueAtTime(m || this.inMainMenu ? 0 : 1, t);
      }
      if (this.ambientGain) {
        this.ambientGain.gain.cancelScheduledValues(t);
        this.ambientGain.gain.setValueAtTime(m || this.inMainMenu ? 0 : 1, t);
      }
      if (this.musicSource) {
        this.musicSource.gain.gain.linearRampToValueAtTime(m ? 0 : (this.inMainMenu ? 0.28 : 0.24), t + 0.25);
      } else if (!m) {
        const desired = this.inMainMenu ? 'mainMenuMusic' : 'explorationMusic';
        this.currentMusicTrack = null;
        this.setMusicTrack(desired, this.inMainMenu ? 0.28 : 0.24);
      }
      for (const a of this.ambientLoops.values()) {
        a.gain.gain.linearRampToValueAtTime(m || this.inMainMenu ? 0 : 0.18, t + 0.25);
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    // On Main Menu, block ALL world/gameplay sound effects so ONLY mainMenuMusic plays
    if (this.muted || this.inMainMenu || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private playFilteredNoise(
    durationSec: number,
    filterType: BiquadFilterType,
    freqHz: number,
    q: number,
    gainPeak: number,
    decayRate = 0.04,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.max(256, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * decayRate));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freqHz;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + durationSec);
    const out = this.sfxGain ?? ctx.destination;
    src.connect(filter).connect(g).connect(out);
    src.start(t);
  }

  /** Legacy wrapper preserved for compatibility */
  playFootstep(onStone: boolean): void {
    this.playSurfaceFootstep(onStone ? 'stone_floor' : 'soft_sand', 1.0, 1.0);
  }

  /** Play strictly ONE clean, non-overlapping footstep slice from a multi-step MP3 recording */
  private playSingleFootstepClip(key: CustomSoundKey, volume: number, rate: number, minCooldownMs: number): boolean {
    const ctx = this.getContext();
    if (!ctx) return false;
    const now = performance.now();
    const prev = this.lastPlayedAt.get('__footstep__') ?? 0;
    if (now - prev < minCooldownMs) return true;

    const buf = this.touchBuffer(key);
    if (!buf) {
      if (!this.missingKeys.has(key)) void this.loadCustomBuffer(key);
      return false;
    }

    // Stop any previous footstep voice BEFORE starting the new one (prevents double/overlapping steps!)
    this.stopFootsteps();
    this.lastPlayedAt.set('__footstep__', now);

    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;

    const gain = ctx.createGain();
    const peak = Math.max(0.001, Math.min(0.62, volume));
    this.ensureBuses();
    const out = this.sfxGain ?? ctx.destination;
    src.connect(gain).connect(out);

    // Slice a crisp single step from long multi-step recordings instead of playing the whole 5-30s file
    const isLongRecording = buf.duration > 0.7;
    const sliceDur = 0.26;
    const maxOffset = isLongRecording ? Math.max(0, buf.duration - sliceDur - 0.1) : 0;
    // Start slightly into the clip to avoid leading silence, cycling gently across clean offsets
    const offset = isLongRecording && maxOffset > 0.4 ? Math.min(maxOffset, ((Math.floor(now / 100) % 4) * 0.28) % Math.max(0.5, maxOffset * 0.5)) : 0;
    const playDur = isLongRecording ? Math.min(sliceDur, buf.duration - offset) : buf.duration;

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.015);
    gain.gain.setValueAtTime(peak, t + Math.max(0.025, playDur - 0.08));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + playDur);

    this.activeFootstep = { key, src, gain };
    src.onended = () => {
      if (this.activeFootstep?.src === src) {
        this.activeFootstep = null;
      }
    };
    if (isLongRecording) {
      src.start(t, offset, playDur + 0.02);
    } else {
      src.start(t);
    }
    return true;
  }

  /** Realistic physical surface-based footstep audio responding to material, speed & weight (single non-overlapping voice) */
  playSurfaceFootstep(surface: SurfaceMaterial, speedMult = 1.0, weightMult = 1.0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const isStone = surface === 'rock' || surface === 'stone_floor' || surface === 'ancient_tile' || surface === 'gravel';
    const minCd = speedMult > 1.15 ? 290 : 380;
    // Use crisp single-hit procedural audio on stone/gravel surfaces; single-voice sand clip otherwise
    if (!isStone && this.playSingleFootstepClip('walkSand', Math.min(0.52, 0.3 * speedMult * weightMult), 0.92 + Math.random() * 0.16, minCd)) return;
    const t = ctx.currentTime;
    const vol = Math.min(0.22, Math.max(0.03, 0.065 * speedMult * weightMult));
    const pitchJit = 0.92 + Math.random() * 0.16;

    switch (surface) {
      case 'soft_sand':
        this.playFilteredNoise(0.12, 'lowpass', 540 * pitchJit, 0.9, vol * 1.15, 0.045);
        break;
      case 'packed_sand':
        this.playFilteredNoise(0.09, 'bandpass', 780 * pitchJit, 1.1, vol * 1.05, 0.03);
        break;
      case 'gravel':
        this.playFilteredNoise(0.13, 'bandpass', 1850 * pitchJit, 2.2, vol * 1.1, 0.042);
        this.playFilteredNoise(0.07, 'highpass', 3200 * pitchJit, 0.7, vol * 0.4, 0.025);
        break;
      case 'rock':
      case 'stone_floor':
      case 'ancient_tile': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const base = surface === 'ancient_tile' ? 195 : surface === 'rock' ? 128 : 158;
        osc.frequency.setValueAtTime(base * pitchJit, t);
        osc.frequency.exponentialRampToValueAtTime(48 * pitchJit, t + 0.075);
        g.gain.setValueAtTime(vol * 0.95, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        osc.connect(g).connect(this.sfxGain ?? ctx.destination);
        osc.start(t);
        osc.stop(t + 0.1);
        if (surface === 'ancient_tile') {
          this.playFilteredNoise(0.14, 'bandpass', 1100, 3.0, vol * 0.35, 0.05);
        }
        break;
      }
      case 'wood_floor': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118 * pitchJit, t);
        osc.frequency.exponentialRampToValueAtTime(52 * pitchJit, t + 0.095);
        g.gain.setValueAtTime(vol * 1.25, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);
        break;
      }
      case 'grass':
        this.playFilteredNoise(0.11, 'bandpass', 1420 * pitchJit, 1.4, vol * 0.85, 0.042);
        break;
      case 'mud':
        this.playFilteredNoise(0.13, 'lowpass', 380 * pitchJit, 2.2, vol * 1.2, 0.05);
        break;
      case 'water_edge':
        this.playFilteredNoise(0.18, 'bandpass', 880 * pitchJit, 1.5, vol * 1.25, 0.065);
        break;
    }
  }

  playBirdFlock(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      this.playFilteredNoise(0.14, 'bandpass', 620 + i * 95, 1.5, 0.045, 0.05);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.065;
      osc.frequency.setValueAtTime(1950 + i * 260, st);
      osc.frequency.exponentialRampToValueAtTime(2480 + i * 190, st + 0.06);
      g.gain.setValueAtTime(0.025, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.08);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.09);
    }
  }

  playFurnitureMove(): void {
    this.playFilteredNoise(0.16, 'lowpass', 360, 1.4, 0.085, 0.055);
  }

  playFireCrackle(): void {
    this.playFilteredNoise(0.08, 'highpass', 2400, 1.1, 0.018, 0.022);
  }

  playDig(usingBrush: boolean): void {
    if (!usingBrush && this.playCustom('shovelSand', { volume: 0.68, cooldownMs: 240 })) return;
    this.playFilteredNoise(0.18, usingBrush ? 'bandpass' : 'lowpass', usingBrush ? 1800 : 420, 1.0, usingBrush ? 0.09 : 0.18, 0.055);
  }

  playDetectorPing(proximity: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const detKey: CustomSoundKey = proximity > 0.55 ? 'detectorSignal' : 'detectorScan';
    if (this.playCustom(detKey, { volume: Math.min(0.7, 0.25 + proximity * 0.45), rate: 0.9 + proximity * 0.25, cooldownMs: proximity > 0.55 ? 240 : 420 })) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const freq = 520 + Math.min(1, Math.max(0, proximity)) * 900;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playDiscovery(rarityTier: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    if (rarityTier >= 6 && this.playCustom('rareArtifact', { volume: 0.72, cooldownMs: 350 })) return;
    if (rarityTier < 6 && this.playCustom('questComplete', { volume: 0.58, cooldownMs: 350 })) return;
    const t = ctx.currentTime;
    const notes = rarityTier >= 8 ? [440, 554, 659, 880, 1108] : rarityTier >= 5 ? [392, 494, 587, 784] : [330, 440, 523];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = rarityTier >= 6 ? 'triangle' : 'sine';
      const st = t + idx * 0.08;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.11, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.55);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.58);
    });
  }

  playStormBreaker(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.45);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + 0.45);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(filter).connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  playBuild(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.14);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playTeleport(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.45);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.58);
  }

  playCoin(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    if (this.playCustom('coinsClink', { volume: 0.62, cooldownMs: 140 })) return;
    const t = ctx.currentTime;
    [1318, 1760].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + i * 0.055);
      g.gain.setValueAtTime(0.08, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.25);
      osc.connect(g).connect(ctx.destination);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.28);
    });
  }

  playDoor(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.linearRampToValueAtTime(62, t + 0.22);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playWaterCollect(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [320, 440, 560, 490, 680].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.055;
      osc.frequency.setValueAtTime(freq * 0.85, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, st + 0.08);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.085, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.12);
    });
  }

  playWaterDrink(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [220, 290, 250].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.09;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.45, st + 0.07);
      g.gain.setValueAtTime(0.075, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.09);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.1);
    });
  }

  playCamelCall(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(108, t);
    osc.frequency.linearRampToValueAtTime(138, t + 0.16);
    osc.frequency.exponentialRampToValueAtTime(76, t + 0.58);
    lfo.frequency.value = 18;
    lfoGain.gain.value = 9;
    lfo.connect(lfoGain).connect(osc.frequency);
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 2.6;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    osc.connect(filter).connect(g).connect(ctx.destination);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.65);
    lfo.stop(t + 0.65);
  }

  playAmbientBird(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = 1850 + Math.random() * 950;
    const notes = Math.random() > 0.45 ? [base, base * 1.24, base * 1.08] : [base * 1.15, base * 0.92];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.085;
      osc.frequency.setValueAtTime(f, st);
      osc.frequency.exponentialRampToValueAtTime(f * (i % 2 === 0 ? 1.18 : 0.88), st + 0.065);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.028, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.085);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.095);
    });
  }

  playWaterLap(): void {
    this.playFilteredNoise(0.45, 'bandpass', 520 + Math.random() * 180, 1.8, 0.022, 0.14);
  }

  playFoxCall(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(1180, t + 0.09);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.28);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.042, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  playGazelleCall(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(310, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.22);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 2.0;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.038, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(filter).connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playFrogCroak(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    [132, 146].forEach((base, i) => {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = base;
      lfo.frequency.value = 26;
      lg.gain.value = 16;
      lfo.connect(lg).connect(osc.frequency);
      const st = t + i * 0.14;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 3.0;
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.025, st + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.12);
      osc.connect(filter).connect(g).connect(ctx.destination);
      osc.start(st);
      lfo.start(st);
      osc.stop(st + 0.13);
      lfo.stop(st + 0.13);
    });
  }

  playInsectBuzz(): void {
    this.playFilteredNoise(0.24, 'bandpass', 1120 + Math.random() * 260, 4.5, 0.012, 0.09);
  }
}

export const desertAudio = new DesertAudio();
