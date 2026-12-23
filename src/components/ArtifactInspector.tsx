import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { X, Hand, User, Sun, Sunset, Moon, Flame, Sparkles, Pause, Play } from 'lucide-react';
import { buildArtifactMesh } from '../game/models';
import { CONDITION_MAP, RARITY_MAP } from '../shared/catalog';
import type { ArtifactItem } from '../shared/types';
import { REGION_MAP } from '../shared/worldData';

type InspectLightMode = 'museum' | 'sunlight' | 'sunset' | 'lantern' | 'moonlight';

const LIGHT_PRESETS: Record<InspectLightMode, { label: string; bg: string; keyCol: string; keyInt: number; keyPos: [number, number, number]; hemiSky: string; hemiGnd: string; hemiInt: number; rimCol: string; rimInt: number; exposure: number }> = {
  museum: { label: 'Museum', bg: 'from-[#292119] to-[#120e0a]', keyCol: '#fff3dc', keyInt: 2.35, keyPos: [2.6, 5.2, 3.2], hemiSky: '#c7d9ea', hemiGnd: '#5c462e', hemiInt: 0.72, rimCol: '#9bc4e8', rimInt: 1.05, exposure: 1.12 },
  sunlight: { label: 'Sunlight', bg: 'from-[#445666] to-[#1b2229]', keyCol: '#fff7e0', keyInt: 2.95, keyPos: [5.0, 6.2, 3.5], hemiSky: '#a8d6f5', hemiGnd: '#9c7d50', hemiInt: 1.05, rimCol: '#e8d9b8', rimInt: 0.7, exposure: 1.18 },
  sunset: { label: 'Sunset', bg: 'from-[#4d2f20] to-[#170f0c]', keyCol: '#ff9e59', keyInt: 2.8, keyPos: [-5.5, 2.2, 2.8], hemiSky: '#a4708c', hemiGnd: '#59331d', hemiInt: 0.68, rimCol: '#ffd08f', rimInt: 1.15, exposure: 1.08 },
  lantern: { label: 'Lantern', bg: 'from-[#2b1d12] to-[#0f0a06]', keyCol: '#ffb357', keyInt: 2.65, keyPos: [1.5, 2.2, 2.8], hemiSky: '#4f3a24', hemiGnd: '#2b1b0d', hemiInt: 0.42, rimCol: '#ff8a3d', rimInt: 0.9, exposure: 1.05 },
  moonlight: { label: 'Moonlight', bg: 'from-[#182233] to-[#090d14]', keyCol: '#9cbbe6', keyInt: 1.8, keyPos: [3.2, 5.0, -2.5], hemiSky: '#567096', hemiGnd: '#1e2229', hemiInt: 0.48, rimCol: '#75a2db', rimInt: 1.1, exposure: 1.0 },
};

interface ArtifactInspectorProps {
  artifact: ArtifactItem;
  onClose: () => void;
  hintText?: string;
}

export const ArtifactInspector: React.FC<ArtifactInspectorProps> = ({ artifact, onClose, hintText }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [compareMode, setCompareMode] = useState<'none' | 'hand' | 'human'>('none');
  const [lightMode, setLightMode] = useState<InspectLightMode>('museum');
  const [spinning, setSpinning] = useState(true);
  const spinRef = useRef(true);
  const lightsRef = useRef<{
    key: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
    renderer: THREE.WebGLRenderer;
  } | null>(null);

  useEffect(() => {
    spinRef.current = spinning;
  }, [spinning]);

  useEffect(() => {
    const l = lightsRef.current;
    if (!l) return;
    const p = LIGHT_PRESETS[lightMode];
    l.key.color.set(p.keyCol);
    l.key.intensity = p.keyInt;
    l.key.position.set(p.keyPos[0], p.keyPos[1], p.keyPos[2]);
    l.hemi.color.set(p.hemiSky);
    l.hemi.groundColor.set(p.hemiGnd);
    l.hemi.intensity = p.hemiInt;
    l.rim.color.set(p.rimCol);
    l.rim.intensity = p.rimInt;
    l.renderer.toneMappingExposure = p.exposure;
  }, [lightMode]);

  const rarity = RARITY_MAP[artifact.rarity];
  const condition = CONDITION_MAP[artifact.condition];
  const region = REGION_MAP[artifact.regionId];
  const activePreset = LIGHT_PRESETS[lightMode];

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHT_PRESETS.museum.exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(el.clientWidth || 460, el.clientHeight || 400);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, (el.clientWidth || 460) / Math.max(1, el.clientHeight || 400), 0.05, 50);
    camera.position.set(1.25, 0.92, 1.85);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.62;
    controls.maxDistance = 4.6;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 0.38, 0);

    const p0 = LIGHT_PRESETS[lightMode];
    const key = new THREE.DirectionalLight(p0.keyCol, p0.keyInt);
    key.position.set(...p0.keyPos);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    scene.add(key);

    const hemi = new THREE.HemisphereLight(p0.hemiSky, p0.hemiGnd, p0.hemiInt);
    scene.add(hemi);

    const rim = new THREE.DirectionalLight(p0.rimCol, p0.rimInt);
    rim.position.set(-3.2, 2.8, -3.5);
    scene.add(rim);

    lightsRef.current = { key, rim, hemi, renderer };

    // Carved museum velvet & brass turntable pedestal
    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.06, 0.09, 48),
      new THREE.MeshStandardMaterial({ color: '#241c15', roughness: 0.72, metalness: 0.12 }),
    );
    stage.position.y = -0.045;
    stage.receiveShadow = true;
    scene.add(stage);

    const brassTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.96, 0.015, 10, 48),
      new THREE.MeshStandardMaterial({ color: '#c49642', metalness: 0.85, roughness: 0.28 }),
    );
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = -0.002;
    scene.add(brassTrim);

    // Physical size ratio in meters
    const heightM = artifact.heightCm / 100;
    const isComparing = compareMode !== 'none';
    const refHeightM = compareMode === 'hand' ? 0.2 : 1.75;
    const displayNorm = isComparing ? 0.82 / Math.max(heightM, refHeightM) : 0.82 / Math.max(0.25, Math.min(1.8, heightM || 0.7));

    const artMesh = buildArtifactMesh(artifact, isComparing ? Math.max(0.24, heightM * displayNorm) : 1.15, isSoftwareGl ? 'world' : 'hero');
    // Center bounding box cleanly on the turntable pedestal
    const bbox = new THREE.Box3().setFromObject(artMesh);
    const size = bbox.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    if (!isComparing) {
      const fitScale = 0.82 / maxDim;
      artMesh.scale.multiplyScalar(fitScale);
      bbox.setFromObject(artMesh);
    }
    const center = bbox.getCenter(new THREE.Vector3());
    artMesh.position.set(
      (isComparing ? -0.3 : 0) - center.x,
      -bbox.min.y + 0.004,
      -center.z,
    );
    scene.add(artMesh);

    const finalBox = new THREE.Box3().setFromObject(artMesh);
    const finalCenter = finalBox.getCenter(new THREE.Vector3());
    controls.target.set(isComparing ? 0 : finalCenter.x, Math.max(0.18, finalCenter.y), 0);
    camera.position.set(isComparing ? 1.5 : 0.95, Math.max(0.45, finalCenter.y + 0.42), isComparing ? 2.15 : 1.48);

    // Optional physical size comparison silhouette (20cm human hand OR 175cm human figure)
    if (isComparing) {
      const refGroup = new THREE.Group();
      refGroup.position.set(0.42, 0, 0);
      const silMat = new THREE.MeshStandardMaterial({ color: '#7a8a99', roughness: 0.65, transparent: true, opacity: 0.58 });
      const refH = refHeightM * displayNorm;
      if (compareMode === 'human') {
        const legs = new THREE.Mesh(new THREE.CylinderGeometry(refH * 0.09, refH * 0.07, refH * 0.46, 10), silMat);
        legs.position.y = refH * 0.23;
        refGroup.add(legs);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(refH * 0.13, refH * 0.11, refH * 0.34, 10), silMat);
        body.position.y = refH * 0.63;
        refGroup.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(refH * 0.085, 12, 10), silMat);
        head.position.y = refH * 0.9;
        refGroup.add(head);
      } else {
        const palm = new THREE.Mesh(new THREE.BoxGeometry(refH * 0.55, refH * 0.55, refH * 0.14), silMat);
        palm.position.y = refH * 0.3;
        refGroup.add(palm);
        for (let f = 0; f < 4; f++) {
          const finger = new THREE.Mesh(new THREE.CylinderGeometry(refH * 0.055, refH * 0.06, refH * 0.42, 6), silMat);
          finger.position.set((f - 1.5) * refH * 0.13, refH * 0.72, 0);
          refGroup.add(finger);
        }
      }
      scene.add(refGroup);
    }

    let raf = 0;
    let alive = true;
    const loop = () => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      if (spinRef.current) artMesh.rotation.y += 0.0055;
      controls.update();
      renderer.render(scene, camera);
    };
    loop();

    const onResize = () => {
      const w = el.clientWidth || 460;
      const h = el.clientHeight || 400;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      alive = false;
      lightsRef.current = null;
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(raf);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === el) el.removeChild(renderer.domElement);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artifact, compareMode]);

  const lightBtns: Array<{ id: InspectLightMode; icon: React.ReactNode }> = [
    { id: 'museum', icon: <Sparkles className="w-3 h-3" /> },
    { id: 'sunlight', icon: <Sun className="w-3 h-3" /> },
    { id: 'sunset', icon: <Sunset className="w-3 h-3" /> },
    { id: 'lantern', icon: <Flame className="w-3 h-3" /> },
    { id: 'moonlight', icon: <Moon className="w-3 h-3" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4">
      <div className="w-full max-w-5xl rounded-xl border border-[#d8a64f]/45 bg-[#16110d] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        <div className={`relative md:col-span-7 h-[360px] md:h-[480px] bg-gradient-to-b ${activePreset.bg} transition-colors duration-300`}>
          <div ref={mountRef} className="w-full h-full" />

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <p className="text-[11px] text-[#e8dcc4]/85 bg-black/45 px-2.5 py-1 rounded">
              Drag to rotate · Scroll to zoom closely
            </p>
            <button
              onClick={() => setSpinning((v) => !v)}
              className="pointer-events-auto flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-black/55 hover:bg-black/75 text-[#f5ecd9] border border-white/15 cursor-pointer"
            >
              {spinning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {spinning ? 'Pause' : 'Spin'}
            </button>
          </div>

          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 bg-black/55 p-1 rounded-lg border border-white/10">
              {lightBtns.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setLightMode(b.id)}
                  title={LIGHT_PRESETS[b.id].label}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium cursor-pointer transition-colors ${lightMode === b.id ? 'bg-[#d8a64f] text-[#14100c]' : 'text-[#e8dcc4] hover:bg-white/10'}`}
                >
                  {b.icon}
                  <span className="hidden sm:inline">{LIGHT_PRESETS[b.id].label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCompareMode((m) => (m === 'hand' ? 'none' : 'hand'))}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-medium border cursor-pointer ${compareMode === 'hand' ? 'bg-[#d8a64f] text-[#14100c] border-[#d8a64f]' : 'bg-black/55 text-[#f5ecd9] border-white/15 hover:bg-black/75'}`}
              >
                <Hand className="w-3 h-3" /> Hand
              </button>
              <button
                onClick={() => setCompareMode((m) => (m === 'human' ? 'none' : 'human'))}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-medium border cursor-pointer ${compareMode === 'human' ? 'bg-[#d8a64f] text-[#14100c] border-[#d8a64f]' : 'bg-black/55 text-[#f5ecd9] border-white/15 hover:bg-black/75'}`}
              >
                <User className="w-3 h-3" /> Human
              </button>
            </div>
          </div>
        </div>

        <div className="md:col-span-5 p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold tracking-wider uppercase" style={{ color: rarity.color }}>
                  Tier {rarity.tier} {rarity.name} · {artifact.category}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#f5ecd9] mt-1 leading-tight">{artifact.name}</h2>
                <p className="text-xs text-[#b8a382] mt-1">{artifact.era} · {region?.name ?? artifact.regionId}</p>
              </div>
              <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-[#b8a382] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-xs border-t border-white/10 pt-4">
              <div>
                <span className="text-[#b8a382]">Condition</span>
                <p className="font-semibold text-sm mt-0.5" style={{ color: condition.color }}>
                  {condition.name} (×{condition.valueMult})
                </p>
              </div>
              <div>
                <span className="text-[#b8a382]">Market Value</span>
                <p className="font-mono-tabular font-semibold text-sm text-[#e6b44c] mt-0.5">
                  {artifact.marketValue.toLocaleString()} gold
                </p>
              </div>
              <div>
                <span className="text-[#b8a382]">Dimensions</span>
                <p className="font-mono-tabular text-sm text-[#f5ecd9] mt-0.5">
                  {artifact.heightCm} × {artifact.widthCm} × {artifact.depthCm} cm
                </p>
              </div>
              <div>
                <span className="text-[#b8a382]">Weight</span>
                <p className="font-mono-tabular text-sm text-[#f5ecd9] mt-0.5">{artifact.weightKg} kg</p>
              </div>
              <div>
                <span className="text-[#b8a382]">Restoration</span>
                <p className="text-sm text-[#f5ecd9] mt-0.5">
                  {artifact.condition === 'pristine' || artifact.condition === 'excellent' ? 'Restored / Clean' : 'Field Uncleaned'}
                </p>
              </div>
              <div>
                <span className="text-[#b8a382]">Pack Footprint</span>
                <p className="font-mono-tabular text-sm text-[#f5ecd9] mt-0.5">{artifact.gridW} × {artifact.gridH} cells</p>
              </div>
            </div>

            {hintText && (
              <p className="mt-4 text-xs text-[#d6c2a0] bg-black/35 border border-[#d8a64f]/25 rounded-lg px-3 py-2">
                {hintText}
              </p>
            )}
          </div>

          <button onClick={onClose} className="w-full py-2.5 rounded-lg bg-[#d8a64f] text-[#14100c] font-semibold text-sm hover:bg-[#e5b864] transition-colors cursor-pointer">
            Close Inspection
          </button>
        </div>
      </div>
    </div>
  );
};
