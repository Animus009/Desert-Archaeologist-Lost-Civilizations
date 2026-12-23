import React, { useState } from 'react';
import { Eye, RotateCcw, Sliders, X } from 'lucide-react';
import { loadSavedHudPresets, saveCustomHudPreset } from '../game/saveManager';
import {
  DEFAULT_HUD_CONFIG,
  HUD_PRESET_CONFIGS,
  type HudConfig,
  type HudPresetId,
  type HudSectionVisibility,
} from '../shared/hudAndSaveTypes';

interface HudCustomizeModalProps {
  open: boolean;
  config: HudConfig;
  onChange: (next: HudConfig) => void;
  onClose: () => void;
}

const SECTION_LABELS: Array<{ key: keyof HudSectionVisibility; label: string }> = [
  { key: 'profile', label: 'Top-Left Player Profile' },
  { key: 'compass', label: 'Top-Centre Compass' },
  { key: 'currency', label: 'Top-Right Currency & Alerts' },
  { key: 'statusBars', label: 'Bottom-Left Status Bars' },
  { key: 'hotbar', label: 'Bottom-Centre 8-Slot Hotbar' },
  { key: 'minimap', label: 'Bottom-Right Minimap' },
  { key: 'questTracker', label: 'Left Quest Tracker' },
  { key: 'notifications', label: 'Notification Toasts' },
  { key: 'modeHints', label: 'Dynamic Gameplay Mode Hints' },
];

export const HudCustomizeModal: React.FC<HudCustomizeModalProps> = ({ open, config, onChange, onClose }) => {
  const [presetName, setPresetName] = useState('');
  const [savedPresets, setSavedPresets] = useState(() => loadSavedHudPresets());
  if (!open) return null;

  const applyPreset = (id: HudPresetId) => {
    const p = HUD_PRESET_CONFIGS[id];
    onChange({ ...config, preset: id, hideNormalStatusText: p.hideNormalStatusText, sections: { ...p.sections } });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-xl bg-[#18120d] border border-[#d8a64f]/45 shadow-2xl overflow-hidden text-[#f5ecd9]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d8a64f]/25 bg-[#120d09]">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#d8a64f]" />
            <h2 className="font-display text-lg font-bold">HUD Customization & Accessibility</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded hover:bg-white/10 text-[#b8a382] cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-5">
          {/* Built-in Presets & Cinematic Mode */}
          <div className="space-y-2">
            <p className="font-semibold text-[#e6c37a]">Built-in Layout Presets</p>
            <div className="flex flex-wrap gap-2">
              {(['minimal', 'standard', 'detailed'] as HudPresetId[]).map((p) => (
                <button
                  key={p}
                  onClick={() => applyPreset(p)}
                  className={`px-3.5 py-1.5 rounded capitalize font-semibold cursor-pointer ${config.preset === p ? 'bg-[#d8a64f] text-[#14100c]' : 'bg-white/10 text-[#f5ecd9]'}`}
                >
                  {p}
                </button>
              ))}
              <button
                onClick={() => onChange({ ...config, cinematicMode: !config.cinematicMode })}
                className={`px-3.5 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer ${config.cinematicMode ? 'bg-[#38bdf8] text-[#0f172a]' : 'bg-white/10 text-[#f5ecd9]'}`}
              >
                <Eye className="w-3.5 h-3.5" /> Cinematic Mode (F10)
              </button>
              <button
                onClick={() => onChange(DEFAULT_HUD_CONFIG)}
                className="px-3 py-1.5 rounded bg-white/10 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Default
              </button>
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg bg-[#211912] p-3.5 border border-white/10">
            <label className="space-y-1">
              <span className="text-[#b8a382]">UI Scale ({Math.round(config.uiScale * 100)}%)</span>
              <input type="range" min={0.8} max={1.25} step={0.05} value={config.uiScale} onChange={(e) => onChange({ ...config, uiScale: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="text-[#b8a382]">Opacity ({Math.round(config.opacity * 100)}%)</span>
              <input type="range" min={0.55} max={1} step={0.05} value={config.opacity} onChange={(e) => onChange({ ...config, opacity: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="space-y-1">
              <span className="text-[#b8a382]">Minimap ({config.minimapSize}px)</span>
              <input type="range" min={108} max={184} step={4} value={config.minimapSize} onChange={(e) => onChange({ ...config, minimapSize: Number(e.target.value) })} className="w-full" />
            </label>
          </div>

          {/* Toggle HUD Sections */}
          <div className="space-y-2">
            <p className="font-semibold text-[#e6c37a]">Visible HUD Elements</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SECTION_LABELS.map((s) => (
                <label key={s.key} className="flex items-center gap-2 rounded bg-[#211912] px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.sections[s.key]}
                    onChange={(e) => onChange({ ...config, sections: { ...config.sections, [s.key]: e.target.checked } })}
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Accessibility */}
          <div className="space-y-2">
            <p className="font-semibold text-[#e6c37a]">Accessibility Options</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-center justify-between rounded bg-[#211912] px-3 py-2">
                <span>Text Size</span>
                <select
                  value={config.accessibility.textSize}
                  onChange={(e) => onChange({ ...config, accessibility: { ...config.accessibility, textSize: e.target.value as 'sm' | 'md' | 'lg' } })}
                  className="bg-[#120d09] rounded px-2 py-1 border border-white/15"
                >
                  <option value="sm">Compact</option>
                  <option value="md">Standard</option>
                  <option value="lg">Large</option>
                </select>
              </label>
              <label className="flex items-center gap-2 rounded bg-[#211912] px-3 py-2 cursor-pointer">
                <input type="checkbox" checked={config.accessibility.colorblindMode} onChange={(e) => onChange({ ...config, accessibility: { ...config.accessibility, colorblindMode: e.target.checked } })} />
                <span>Colourblind-Friendly Status Symbols</span>
              </label>
              <label className="flex items-center gap-2 rounded bg-[#211912] px-3 py-2 cursor-pointer">
                <input type="checkbox" checked={config.accessibility.highContrast} onChange={(e) => onChange({ ...config, accessibility: { ...config.accessibility, highContrast: e.target.checked } })} />
                <span>High-Contrast Panels</span>
              </label>
              <label className="flex items-center gap-2 rounded bg-[#211912] px-3 py-2 cursor-pointer">
                <input type="checkbox" checked={config.accessibility.reducedMotion} onChange={(e) => onChange({ ...config, accessibility: { ...config.accessibility, reducedMotion: e.target.checked } })} />
                <span>Reduced Animation</span>
              </label>
            </div>
          </div>

          {/* Notification Category Filters */}
          <div className="space-y-2">
            <p className="font-semibold text-[#e6c37a]">Notification Categories</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(config.notifyCategories) as Array<keyof HudConfig['notifyCategories']>).map((cat) => (
                <label key={cat} className="flex items-center gap-1.5 rounded bg-[#211912] px-2.5 py-1.5 capitalize cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.notifyCategories[cat]}
                    onChange={(e) => onChange({ ...config, notifyCategories: { ...config.notifyCategories, [cat]: e.target.checked } })}
                  />
                  <span>{cat}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Save Custom Preset */}
          <div className="space-y-2">
            <p className="font-semibold text-[#e6c37a]">Saved Custom Presets</p>
            <div className="flex gap-2">
              <input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="Preset name..." className="flex-1 rounded bg-[#140f0b] border border-[#d8a64f]/35 px-3 py-1.5 text-[#f5ecd9]" />
              <button
                onClick={() => {
                  if (!presetName.trim()) return;
                  setSavedPresets(saveCustomHudPreset(presetName.trim(), config));
                  setPresetName('');
                }}
                className="px-4 py-1.5 rounded bg-[#d8a64f] text-[#14100c] font-semibold cursor-pointer"
              >
                Save Preset
              </button>
            </div>
            {savedPresets.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {savedPresets.map((p) => (
                  <button key={p.name} onClick={() => onChange(p.config)} className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 cursor-pointer">
                    Load: {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
