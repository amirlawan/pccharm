import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { SiteVisuals } from '../../types/database';

export const DEFAULT_VISUALS: SiteVisuals = {
  id: 'active',
  theme_preset: 'obsidian_studio',
  primary_color: '#FF7E5F',
  secondary_color: '#22D3EE',
  surface_bg: '#070A12',
  hero_badge: 'Early Access · Founding Cohort Open',
  hero_headline: 'Igniting Minds. Engineering the Future.',
  dashboard_banner_enabled: false,
  dashboard_banner_title: '',
  dashboard_banner_message: '',
  dashboard_banner_theme: 'default',
  seasonal_effect: 'none',
};

const STORAGE_KEY = 'pccharm_site_visuals_v2';

interface SiteVisualsContextValue {
  visuals: SiteVisuals;
  saveVisuals: (next: SiteVisuals) => Promise<{ persistedToDb: boolean; error?: string }>;
  refreshVisuals: () => Promise<void>;
}

const SiteVisualsContext = createContext<SiteVisualsContextValue>({
  visuals: DEFAULT_VISUALS,
  saveVisuals: async () => ({ persistedToDb: false }),
  refreshVisuals: async () => {},
});

export const useSiteVisuals = () => useContext(SiteVisualsContext);

function applyVisualTokens(v: SiteVisuals) {
  const root = document.documentElement;
  root.style.setProperty('--pc-coral', v.primary_color || DEFAULT_VISUALS.primary_color);
  root.style.setProperty('--pc-cyan', v.secondary_color || DEFAULT_VISUALS.secondary_color);
  root.style.setProperty('--pc-bg', v.surface_bg || DEFAULT_VISUALS.surface_bg);
}

export const SiteVisualsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visuals, setVisuals] = useState<SiteVisuals>(() => {
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) return { ...DEFAULT_VISUALS, ...JSON.parse(cached) };
    } catch {
      // ignore
    }
    return DEFAULT_VISUALS;
  });

  const refreshVisuals = async () => {
    try {
      const { data, error } = await supabase
        .from('site_visuals')
        .select('*')
        .eq('id', 'active')
        .maybeSingle();

      if (!error && data) {
        const merged = { ...DEFAULT_VISUALS, ...(data as SiteVisuals) };
        setVisuals(merged);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        applyVisualTokens(merged);
        return;
      }
    } catch {
      // Fallback gracefully on old database without site_visuals table
    }
    applyVisualTokens(visuals);
  };

  useEffect(() => {
    applyVisualTokens(visuals);
    refreshVisuals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveVisuals = async (next: SiteVisuals) => {
    const clean = { ...DEFAULT_VISUALS, ...next, id: 'active' };
    setVisuals(clean);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    applyVisualTokens(clean);

    try {
      const { error } = await supabase
        .from('site_visuals')
        .upsert({ ...clean, updated_at: new Date().toISOString() }, { onConflict: 'id' });
      if (error) {
        return { persistedToDb: false, error: error.message };
      }
      return { persistedToDb: true };
    } catch (err) {
      return {
        persistedToDb: false,
        error: err instanceof Error ? err.message : 'Saved locally (DB table not yet migrated)',
      };
    }
  };

  return (
    <SiteVisualsContext.Provider value={{ visuals, saveVisuals, refreshVisuals }}>
      {children}
    </SiteVisualsContext.Provider>
  );
};
