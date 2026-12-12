import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Compass, CheckCircle2 } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { deleteTrack, fetchTracks, saveTrack } from '../../../services/tracksService';
import { ModalDialog } from '../../../components/ui/ModalDialog';
import type { CareerTrack, Course } from '../../../types/database';

interface TracksPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const TracksPanel: React.FC<TracksPanelProps> = ({ notify }) => {
  const [tracks, setTracks] = useState<CareerTrack[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<{
    id: string;
    slug: string;
    title: string;
    tagline: string;
    description: string;
    roleOutcome: string;
    accent: string;
    estimatedHours: number;
    skillsText: string;
    is_published: boolean;
    sort_order: number;
    courseIds: string[];
  } | null>(null);
  const [isNew, setIsNew] = useState(false);

  const load = async () => {
    setLoading(true);
    const [tList, cRes] = await Promise.all([
      fetchTracks(true),
      supabase.from('courses').select('id, title, is_placeholder').order('title'),
    ]);
    setTracks(tList);
    setCourses(((cRes.data as Course[]) || []).filter((c) => !c.is_placeholder));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    setIsNew(true);
    setEditing({
      id: '',
      slug: '',
      title: '',
      tagline: '',
      description: '',
      roleOutcome: '',
      accent: 'coral',
      estimatedHours: 30,
      skillsText: '',
      is_published: true,
      sort_order: tracks.length + 1,
      courseIds: [],
    });
  };

  const openEdit = (t: CareerTrack) => {
    setIsNew(false);
    setEditing({
      id: t.id,
      slug: t.slug,
      title: t.title,
      tagline: t.tagline,
      description: t.description,
      roleOutcome: t.roleOutcome,
      accent: t.accent,
      estimatedHours: t.estimatedHours,
      skillsText: t.skills.join(', '),
      is_published: t.is_published !== false,
      sort_order: t.sort_order || 1,
      courseIds: [...t.courseIds],
    });
  };

  const toggleCourse = (courseId: string) => {
    if (!editing) return;
    setEditing({
      ...editing,
      courseIds: editing.courseIds.includes(courseId)
        ? editing.courseIds.filter((c) => c !== courseId)
        : [...editing.courseIds, courseId],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    const slug =
      editing.slug.trim() ||
      editing.title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
    const id = editing.id.trim() || `track-${slug}`;

    const { error } = await saveTrack({
      id,
      slug,
      title: editing.title.trim(),
      tagline: editing.tagline.trim(),
      description: editing.description.trim(),
      role_outcome: editing.roleOutcome.trim() || 'Engineer',
      accent: editing.accent,
      estimated_hours: editing.estimatedHours || 20,
      skills: editing.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      is_published: editing.is_published,
      sort_order: editing.sort_order,
      courseIds: editing.courseIds,
    });

    if (error) {
      notify(error.message, 'error');
    } else {
      notify(isNew ? 'Career Track created.' : 'Career Track updated.');
      setEditing(null);
      load();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await deleteTrack(id);
    if (error) notify(error.message, 'error');
    else {
      notify('Track deleted.');
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Career Tracks Builder</h1>
          <p className="text-xs text-slate-400">
            Create role-based tracks and link available courses in order.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12]"
        >
          <Plus className="h-4 w-4" /> New Career Track
        </button>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl border border-slate-800 bg-[#0E1422]" />
      ) : tracks.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-10 text-center text-sm text-slate-400">
          <Compass className="mx-auto mb-3 h-8 w-8 text-slate-600" />
          No Career Tracks yet. Click New Career Track to create one.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tracks.map((t) => (
            <div
              key={t.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[10px] text-cyan-300">
                    {t.roleOutcome} · ~{t.estimatedHours}h
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                      t.is_published !== false
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {t.is_published !== false ? 'Published' : 'Draft'}
                  </span>
                </div>
                <h2 className="mt-3 font-display text-lg font-bold text-white">{t.title}</h2>
                <p className="mt-1 text-xs text-slate-400">{t.tagline}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {t.courseIds.length === 0 ? (
                    <span className="text-[11px] text-slate-500">No courses linked yet</span>
                  ) : (
                    t.courseIds.map((cid) => (
                      <span
                        key={cid}
                        className="rounded-md border border-slate-800 bg-[#070A12] px-2 py-0.5 font-mono text-[10px] text-slate-300"
                      >
                        {courses.find((c) => c.id === cid)?.title || cid}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-4 flex justify-end gap-2 border-t border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(t)}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t.id)}
                  className="rounded-lg border border-red-500/30 p-1.5 text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={isNew ? 'Create Career Track' : `Edit ${editing?.title}`}
        maxWidthClass="max-w-2xl"
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-slate-400">Track Title</label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Role Outcome</label>
                <input
                  type="text"
                  value={editing.roleOutcome}
                  onChange={(e) => setEditing({ ...editing, roleOutcome: e.target.value })}
                  placeholder="e.g. Full-Stack Engineer"
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-400">Tagline</label>
                <input
                  type="text"
                  value={editing.tagline}
                  onChange={(e) => setEditing({ ...editing, tagline: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Est. Hours</label>
                <input
                  type="number"
                  value={editing.estimatedHours}
                  onChange={(e) =>
                    setEditing({ ...editing, estimatedHours: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Description</label>
              <textarea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Skills (comma-separated)</label>
              <input
                type="text"
                value={editing.skillsText}
                onChange={(e) => setEditing({ ...editing, skillsText: e.target.value })}
                placeholder="Linux CLI, Networking, Ethical Hacking"
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-slate-400">
                Courses Included in This Track ({editing.courseIds.length} selected)
              </label>
              <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-xl border border-slate-800 bg-[#070A12] p-3">
                {courses.length === 0 ? (
                  <span className="text-slate-500">Create courses first to link them.</span>
                ) : (
                  courses.map((c) => {
                    const active = editing.courseIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCourse(c.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-700 bg-[#0E1422] text-slate-400'
                        }`}
                      >
                        {active && <CheckCircle2 className="h-3 w-3 text-cyan-300" />}
                        {c.title}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={editing.is_published}
                onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
              />
              Published to Academy &amp; Onboarding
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
                Save Track
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
};
