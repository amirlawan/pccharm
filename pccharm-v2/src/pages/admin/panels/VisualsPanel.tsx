import React, { useState } from 'react';
import { Palette, Sparkles, Save, RotateCcw } from 'lucide-react';
import {
  DEFAULT_VISUALS,
  useSiteVisuals,
} from '../../../features/theme/SiteVisualsContext';
import type { SiteVisuals } from '../../../types/database';

interface VisualsPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const PRESETS: { id: SiteVisuals['theme_preset']; label: string; patch: Partial<SiteVisuals> }[] = [
  {
    id: 'obsidian_studio',
    label: 'Obsidian Studio (Default)',
    patch: {
      theme_preset: 'obsidian_studio',
      primary_color: '#FF7E5F',
      secondary_color: '#22D3EE',
      surface_bg: '#070A12',
      seasonal_effect: 'none',
    },
  },
  {
    id: 'cyber_grid',
    label: 'Cyber SecLab Neon',
    patch: {
      theme_preset: 'cyber_grid',
      primary_color: '#22D3EE',
      secondary_color: '#10B981',
      surface_bg: '#050910',
      seasonal_effect: 'sparkles',
    },
  },
  {
    id: 'holiday_festive',
    label: 'Holiday / Cohort Celebration',
    patch: {
      theme_preset: 'holiday_festive',
      primary_color: '#F59E0B',
      secondary_color: '#FF7E5F',
      surface_bg: '#090C18',
      dashboard_banner_enabled: true,
      dashboard_banner_theme: 'holiday',
      dashboard_banner_title: 'Season of Building — Double Studio XP Week!',
      dashboard_banner_message: 'Complete any Sandbox or Module this week to celebrate with the cohort.',
      seasonal_effect: 'confetti',
    },
  },
];

export const VisualsPanel: React.FC<VisualsPanelProps> = ({ notify }) => {
  const { visuals, saveVisuals } = useSiteVisuals();
  const [draft, setDraft] = useState<SiteVisuals>(visuals);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await saveVisuals(draft);
    setSaving(false);
    if (res.persistedToDb) {
      notify('Site visuals saved globally!');
    } else {
      notify('Applied live in browser! (Run V2 DB SQL to persist globally across devices.)', 'info');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white">
          Site Visuals &amp; Seasonal Studio
        </h1>
        <p className="text-xs text-slate-400">
          Customize global brand tokens, Hero messaging, and seasonal or achievement overlays on User Dashboards.
        </p>
      </div>

      {/* Presets */}
      <div className="grid gap-3 sm:grid-cols-3">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setDraft((prev) => ({ ...prev, ...p.patch }))}
            className={`rounded-2xl border p-4 text-left transition ${
              draft.theme_preset === p.id
                ? 'border-cyan-400 bg-cyan-500/10'
                : 'border-slate-800 bg-[#0E1422] hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <Palette className="h-4 w-4 text-[#FF7E5F]" />
              <div className="flex gap-1">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: p.patch.primary_color }}
                />
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: p.patch.secondary_color }}
                />
              </div>
            </div>
            <div className="mt-3 font-display text-sm font-bold text-white">{p.label}</div>
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-slate-800 bg-[#0E1422] p-6 text-xs">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-slate-400">Primary Brand Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={draft.primary_color}
                onChange={(e) => setDraft({ ...draft, primary_color: e.target.value, theme_preset: 'custom' })}
                className="h-9 w-12 rounded-lg border border-slate-700 bg-[#070A12]"
              />
              <span className="font-mono text-white">{draft.primary_color}</span>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-slate-400">Secondary Telemetry Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={draft.secondary_color}
                onChange={(e) => setDraft({ ...draft, secondary_color: e.target.value, theme_preset: 'custom' })}
                className="h-9 w-12 rounded-lg border border-slate-700 bg-[#070A12]"
              />
              <span className="font-mono text-white">{draft.secondary_color}</span>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-slate-400">Canvas Background</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={draft.surface_bg}
                onChange={(e) => setDraft({ ...draft, surface_bg: e.target.value, theme_preset: 'custom' })}
                className="h-9 w-12 rounded-lg border border-slate-700 bg-[#070A12]"
              />
              <span className="font-mono text-white">{draft.surface_bg}</span>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-slate-400">Homepage Hero Badge</label>
            <input
              type="text"
              value={draft.hero_badge}
              onChange={(e) => setDraft({ ...draft, hero_badge: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-slate-400">Homepage Hero Headline</label>
            <input
              type="text"
              value={draft.hero_headline}
              onChange={(e) => setDraft({ ...draft, hero_headline: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
          </div>
        </div>

        {/* User Dashboard Holiday / Achievement Overlay */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#070A12] p-4">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 font-semibold text-white">
              <input
                type="checkbox"
                checked={draft.dashboard_banner_enabled}
                onChange={(e) =>
                  setDraft({ ...draft, dashboard_banner_enabled: e.target.checked })
                }
              />
              <Sparkles className="h-4 w-4 text-amber-400" />
              Show Holiday / Achievement Visual Banner on User Dashboard
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-400">Banner Theme</label>
              <select
                value={draft.dashboard_banner_theme}
                onChange={(e) => setDraft({ ...draft, dashboard_banner_theme: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#0E1422] px-3 py-2 text-white"
              >
                <option value="default">Default Studio</option>
                <option value="holiday">Holiday / Festive</option>
                <option value="achievement">Achievement Milestone</option>
                <option value="launch">Platform Release</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Celebration Effect</label>
              <select
                value={draft.seasonal_effect}
                onChange={(e) => setDraft({ ...draft, seasonal_effect: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#0E1422] px-3 py-2 text-white"
              >
                <option value="none">None</option>
                <option value="confetti">Celebration Confetti</option>
                <option value="sparkles">Sparkles</option>
                <option value="snow">Winter Snow</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            value={draft.dashboard_banner_title}
            onChange={(e) => setDraft({ ...draft, dashboard_banner_title: e.target.value })}
            placeholder="Banner title e.g. Happy New Year, Builders!"
            className="w-full rounded-lg border border-slate-700 bg-[#0E1422] px-3 py-2 text-white"
          />
          <input
            type="text"
            value={draft.dashboard_banner_message}
            onChange={(e) => setDraft({ ...draft, dashboard_banner_message: e.target.value })}
            placeholder="Subtitle message..."
            className="w-full rounded-lg border border-slate-700 bg-[#0E1422] px-3 py-2 text-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setDraft(DEFAULT_VISUALS)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-5 py-2.5 font-semibold text-[#070A12]"
          >
            <Save className="h-4 w-4" /> {saving ? 'Applying...' : 'Save & Apply Visuals'}
          </button>
        </div>
      </form>
    </div>
  );
};
