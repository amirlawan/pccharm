import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2 } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { ModalDialog } from '../../../components/ui/ModalDialog';
import type { Announcement } from '../../../types/database';

interface AnnouncementsPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const AnnouncementsPanel: React.FC<AnnouncementsPanelProps> = ({ notify }) => {
  const [items, setItems] = useState<Announcement[]>([]);
  const [editing, setEditing] = useState<Partial<Announcement> | null>(null);

  const load = async () => {
    const { data } = await supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });
    setItems((data as Announcement[]) || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim() || !editing?.body?.trim()) return;
    const payload = {
      title: editing.title.trim(),
      body: editing.body.trim(),
      type: editing.type || 'info',
      is_active: editing.is_active !== false,
    };
    const { error } = editing.id
      ? await supabase.from('announcements').update(payload).eq('id', editing.id)
      : await supabase.from('announcements').insert([payload]);

    if (error) notify(error.message, 'error');
    else {
      notify('Announcement saved.');
      setEditing(null);
      load();
    }
  };

  const toggleActive = async (item: Announcement) => {
    const { error } = await supabase
      .from('announcements')
      .update({ is_active: !item.is_active })
      .eq('id', item.id);
    if (error) notify(error.message, 'error');
    else load();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('announcements').delete().eq('id', id);
    if (error) notify(error.message, 'error');
    else {
      notify('Announcement deleted.');
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Announcements</h1>
          <p className="text-xs text-slate-400">Broadcast banners shown on learner dashboards.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ title: '', body: '', type: 'info', is_active: true })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12]"
        >
          <Plus className="h-4 w-4" /> New Announcement
        </button>
      </div>

      <div className="space-y-3">
        {items.map((ann) => (
          <div
            key={ann.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0E1422] p-5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold text-white">{ann.title}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    ann.is_active
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {ann.is_active ? 'Active' : 'Paused'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{ann.body}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleActive(ann)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
              >
                {ann.is_active ? 'Pause' : 'Activate'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(ann)}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-300"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(ann.id)}
                className="rounded-lg border border-red-500/30 p-1.5 text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit Announcement' : 'New Announcement'}
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <input
              type="text"
              required
              placeholder="Title"
              value={editing.title || ''}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
            <textarea
              required
              rows={3}
              placeholder="Message body"
              value={editing.body || ''}
              onChange={(e) => setEditing({ ...editing, body: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={editing.is_active !== false}
                onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
              />
              Active immediately
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#FF7E5F] px-5 py-2 font-semibold text-[#070A12]"
              >
                Save
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
};
