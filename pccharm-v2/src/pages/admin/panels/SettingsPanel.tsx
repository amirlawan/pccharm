import React, { useEffect, useState } from 'react';
import { Download, Save, ShieldCheck, Globe } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../features/auth/AuthContext';
import type { SiteSetting } from '../../../types/database';

interface SettingsPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const SETTING_KEYS = [
  { key: 'site_name', label: 'Site Name', placeholder: 'PcCharm™' },
  { key: 'site_tagline', label: 'Tagline', placeholder: 'Igniting Minds. Engineering the Future.' },
  { key: 'support_email', label: 'Support / Partnerships Email', placeholder: 'partners@pccharm.site' },
  { key: 'announcement_bar_text', label: 'Global Top Bar Text', placeholder: 'Founding Cohort Open' },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ notify }) => {
  const { isSuperAdmin } = useAuth();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase
      .from('site_settings')
      .select('*')
      .then(({ data }) => {
        const map: Record<string, string> = {};
        ((data as SiteSetting[]) || []).forEach((r) => {
          map[r.key] = r.value;
        });
        setValues(map);
      });
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const allKeys = [
      ...SETTING_KEYS.map((s) => s.key),
      'allow_new_signups',
      'maintenance_mode',
    ];
    const upserts = allKeys.map((key) => ({
      key,
      value: values[key] || '',
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase.from('site_settings').upsert(upserts, { onConflict: 'key' });
    setSaving(false);
    if (error) notify(error.message, 'error');
    else notify('Platform settings saved.');
  };

  const exportBackup = async () => {
    const [profiles, enrollments, courses, lessons, announcements] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('enrollments').select('*'),
      supabase.from('courses').select('*'),
      supabase.from('lessons').select('*'),
      supabase.from('announcements').select('*'),
    ]);
    const payload = {
      exportedAt: new Date().toISOString(),
      profiles: profiles.data || [],
      enrollments: enrollments.data || [],
      courses: courses.data || [],
      lessons: lessons.data || [],
      announcements: announcements.data || [],
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pccharm-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Full JSON backup downloaded.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white">Platform Settings</h1>
        <p className="text-xs text-slate-400">
          Configure global identity, access policies, role hierarchy reference, and backups.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={saveSettings}
          className="space-y-4 rounded-2xl border border-slate-800 bg-[#0E1422] p-6 text-xs lg:col-span-7"
        >
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Globe className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-base font-bold text-white">
              Brand &amp; Access Controls
            </h2>
          </div>

          {SETTING_KEYS.map((item) => (
            <div key={item.key}>
              <label className="mb-1 block text-slate-400">{item.label}</label>
              <input
                type="text"
                placeholder={item.placeholder}
                value={values[item.key] || ''}
                onChange={(e) => setValues((prev) => ({ ...prev, [item.key]: e.target.value }))}
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-sm text-white outline-none focus:border-[#22D3EE]"
              />
            </div>
          ))}

          <div className="grid gap-3 pt-2 sm:grid-cols-2">
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070A12] p-3 text-slate-200">
              <span>Allow New Signups</span>
              <input
                type="checkbox"
                checked={values.allow_new_signups !== 'false'}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    allow_new_signups: e.target.checked ? 'true' : 'false',
                  }))
                }
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070A12] p-3 text-slate-200">
              <span>Maintenance Mode</span>
              <input
                type="checkbox"
                checked={values.maintenance_mode === 'true'}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    maintenance_mode: e.target.checked ? 'true' : 'false',
                  }))
                }
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-5 py-2.5 font-semibold text-[#070A12]"
          >
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </form>

        <div className="space-y-6 lg:col-span-5">
          {/* Role Matrix Reference */}
          <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-amber-400" />
              <h2 className="font-display text-base font-bold text-white">Privilege Hierarchy</h2>
            </div>
            <div className="mt-4 space-y-2.5 text-xs">
              {[
                {
                  role: 'Super Admin',
                  desc: 'Full control: manage Main Admins, Site Visuals, Settings & Backups.',
                  color: 'text-amber-300',
                },
                {
                  role: 'Main Admin',
                  desc: 'Operations: manage Users, Enrollments, Courses, Lessons & Comms.',
                  color: 'text-cyan-300',
                },
                {
                  role: 'Content Creator',
                  desc: 'Author-only: add/edit/remove Courses, Lessons, Labs, Tags & Blog Notes.',
                  color: 'text-[#FF7E5F]',
                },
                {
                  role: 'Moderator',
                  desc: 'Manage Leads/Waitlist and assist learners.',
                  color: 'text-slate-300',
                },
              ].map((item) => (
                <div key={item.role} className="rounded-xl border border-slate-800 bg-[#070A12] p-3">
                  <div className={`font-mono text-[11px] font-bold ${item.color}`}>{item.role}</div>
                  <div className="mt-0.5 text-slate-400">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Export Backup */}
          <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
            <h2 className="font-display text-base font-bold text-white">Database Snapshot Export</h2>
            <p className="mt-1 text-xs text-slate-400">
              Export current profiles, courses, lessons, enrollments, and announcements before migrating databases.
            </p>
            <button
              type="button"
              onClick={exportBackup}
              disabled={!isSuperAdmin}
              title={isSuperAdmin ? 'Export JSON' : 'Super Admin privilege recommended'}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> Export Full JSON Backup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
