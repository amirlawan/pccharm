import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Eye, EyeOff, BookOpen } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { fetchCategories, fetchTags } from '../../../services/taxonomyService';
import {
  fetchTrackIdsForCourse,
  fetchTracks,
  setTracksForCourse,
} from '../../../services/tracksService';
import { ModalDialog } from '../../../components/ui/ModalDialog';
import { CourseIcon } from '../../../components/ui/CourseIcon';
import type { CareerTrack, CategoryItem, Course, TagItem } from '../../../types/database';

interface CoursesPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onManageLessons: (courseId: string) => void;
}

const EMPTY_COURSE: Course = {
  id: '',
  title: '',
  description: '',
  icon: 'fas fa-code',
  category: 'web-development',
  category_label: 'Programming & Web Dev',
  level: 'Beginner',
  price: 0,
  xp_reward: 100,
  is_visible: true,
  is_featured: false,
  is_placeholder: false,
};

export const CoursesPanel: React.FC<CoursesPanelProps> = ({ notify, onManageLessons }) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [allTags, setAllTags] = useState<TagItem[]>([]);
  const [allTracks, setAllTracks] = useState<CareerTrack[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Course | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);

  const load = async () => {
    setLoading(true);
    const [{ data: cData }, { data: eData }, cats, tgs, trks] = await Promise.all([
      supabase.from('courses').select('*').order('title'),
      supabase.from('enrollments').select('course_id'),
      fetchCategories(),
      fetchTags(),
      fetchTracks(true),
    ]);
    setCategories(cats);
    setAllTags(tgs);
    setAllTracks(trks);
    const counts: Record<string, number> = {};
    (eData || []).forEach((e: { course_id: string }) => {
      counts[e.course_id] = (counts[e.course_id] || 0) + 1;
    });
    setCourses(
      ((cData as Course[]) || []).map((c) => ({ ...c, enrollmentCount: counts[c.id] || 0 }))
    );
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openEditCourse = async (c: Course) => {
    setIsNew(false);
    setEditing({ ...c });
    try {
      const [{ data }, tIds] = await Promise.all([
        supabase.from('course_tags').select('tag_id').eq('course_id', c.id),
        fetchTrackIdsForCourse(c.id),
      ]);
      setSelectedTagIds(((data as { tag_id: string }[]) || []).map((r) => r.tag_id));
      setSelectedTrackIds(tIds);
    } catch {
      setSelectedTagIds([]);
      setSelectedTrackIds([]);
    }
  };

  const toggleTag = (id: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    const id = editing.id.trim() || editing.title.toLowerCase().replace(/\s+/g, '-');
    const matchedCat = categories.find((c) => c.slug === editing.category);

    const payload = {
      ...editing,
      id,
      category_label: matchedCat?.name || editing.category_label || editing.category,
    };
    delete payload.enrollmentCount;
    delete payload.tags;

    const { error } = await supabase.from('courses').upsert(payload);
    if (error) {
      notify(error.message, 'error');
      return;
    }

    // Sync course_tags & track_courses
    try {
      await supabase.from('course_tags').delete().eq('course_id', id);
      const realTagIds = selectedTagIds.filter((tid) => !tid.startsWith('tag-'));
      if (realTagIds.length > 0) {
        await supabase
          .from('course_tags')
          .insert(realTagIds.map((tag_id) => ({ course_id: id, tag_id })));
      }
      await setTracksForCourse(id, selectedTrackIds);
    } catch {
      // Ignore gracefully on legacy DB
    }

    notify(isNew ? 'Course created.' : 'Course updated.');
    setEditing(null);
    load();
  };

  const toggleVisibility = async (course: Course) => {
    const next = course.is_visible === false;
    const { error } = await supabase
      .from('courses')
      .update({ is_visible: next })
      .eq('id', course.id);
    if (error) notify(error.message, 'error');
    else load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from('courses').delete().eq('id', deleteTarget.id);
    if (error) notify(error.message, 'error');
    else {
      notify('Course deleted.');
      setDeleteTarget(null);
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Courses Manager</h1>
          <p className="text-xs text-slate-400">
            {courses.length} catalog records · Organized by Categories &amp; Tags
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsNew(true);
            setSelectedTagIds([]);
            setSelectedTrackIds([]);
            setEditing({ ...EMPTY_COURSE });
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12]"
        >
          <Plus className="h-4 w-4" /> New Course
        </button>
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-[#0E1422]" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-[#070A12] text-cyan-400">
                    <CourseIcon icon={c.icon} category={c.category} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                      {c.enrollmentCount || 0} enrolled
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleVisibility(c)}
                      title={c.is_visible !== false ? 'Visible' : 'Hidden'}
                      className="rounded-lg border border-slate-700 p-1 text-slate-400 hover:text-white"
                    >
                      {c.is_visible !== false ? (
                        <Eye className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                      )}
                    </button>
                  </div>
                </div>
                <h2 className="mt-3 font-display text-base font-bold text-white">{c.title}</h2>
                <p className="mt-0.5 font-mono text-[10px] text-cyan-300">
                  {c.category_label || c.category} · {c.level || 'Beginner'}
                </p>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">{c.description}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                <button
                  type="button"
                  onClick={() => onManageLessons(c.id)}
                  className="inline-flex items-center gap-1 font-semibold text-cyan-400 hover:underline"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Lessons
                </button>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditCourse(c)}
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(c)}
                    className="rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={isNew ? 'Create Course' : `Edit ${editing?.title}`}
        maxWidthClass="max-w-2xl"
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-slate-400">Slug ID</label>
                <input
                  type="text"
                  disabled={!isNew}
                  value={editing.id}
                  onChange={(e) => setEditing({ ...editing, id: e.target.value })}
                  placeholder="e.g. rust-basics"
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white disabled:opacity-50"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Title</label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Description</label>
              <textarea
                rows={3}
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-slate-400">Category Dropdown</label>
                <select
                  value={editing.category || ''}
                  onChange={(e) => {
                    const cat = categories.find((c) => c.slug === e.target.value);
                    setEditing({
                      ...editing,
                      category: e.target.value,
                      category_label: cat?.name || e.target.value,
                    });
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                >
                  {categories.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Difficulty Level</label>
                <select
                  value={editing.level || 'Beginner'}
                  onChange={(e) => setEditing({ ...editing, level: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Expert">Expert</option>
                </select>
              </div>
            </div>

            {allTracks.length > 0 && (
              <div>
                <label className="mb-1.5 block text-slate-400">
                  Assign to Career Track(s)
                </label>
                <div className="flex flex-wrap gap-2">
                  {allTracks.map((trk) => {
                    const active = selectedTrackIds.includes(trk.id);
                    return (
                      <button
                        key={trk.id}
                        type="button"
                        onClick={() =>
                          setSelectedTrackIds((prev) =>
                            prev.includes(trk.id)
                              ? prev.filter((x) => x !== trk.id)
                              : [...prev, trk.id]
                          )
                        }
                        className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                          active
                            ? 'border-[#FF7E5F] bg-[#FF7E5F]/15 text-[#FF7E5F]'
                            : 'border-slate-700 bg-[#070A12] text-slate-400 hover:text-white'
                        }`}
                      >
                        {trk.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-slate-400">Tags (Multi-Select Chips)</label>
              <div className="flex flex-wrap gap-2">
                {allTags.map((tg) => {
                  const active = selectedTagIds.includes(tg.id);
                  return (
                    <button
                      key={tg.id}
                      type="button"
                      onClick={() => toggleTag(tg.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-700 bg-[#070A12] text-slate-400 hover:text-white'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: tg.color || '#22D3EE' }}
                      />
                      {tg.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={editing.is_visible !== false}
                  onChange={(e) => setEditing({ ...editing, is_visible: e.target.checked })}
                />
                Visible in catalog
              </label>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(editing.is_featured)}
                  onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })}
                />
                Featured track
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3">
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
                Save Course
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Course"
      >
        <p className="text-sm text-slate-300">
          Delete <strong className="text-white">{deleteTarget?.title}</strong> and its associated records?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmDelete}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Delete
          </button>
        </div>
      </ModalDialog>
    </div>
  );
};
