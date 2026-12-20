import React, { useEffect, useState } from 'react';
import {
  Plus,
  FolderPlus,
  Edit3,
  Trash2,
  ArrowUp,
  ArrowDown,
  Terminal,
  Video,
  Bot,
} from 'lucide-react';
import { marked } from 'marked';
import { supabase } from '../../../lib/supabase';
import { sanitizeLessonHtml } from '../../../lib/sanitize';
import { fetchTags } from '../../../services/taxonomyService';
import {
  attachLabToLesson,
  detachLabFromLesson,
  fetchAllLabs,
  fetchLessonLabs,
} from '../../../services/labsService';
import { ModalDialog } from '../../../components/ui/ModalDialog';
import { RichContentEditor } from '../../../components/editor/RichContentEditor';
import { LabConfigBuilder } from '../../../components/editor/LabConfigBuilder';
import type { Course, LabType, Lesson, LessonLabLink, StandaloneLab, TagItem } from '../../../types/database';

interface LessonsPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  selectedCourseId: string;
  onSelectCourse: (courseId: string) => void;
  onOpenLabs?: () => void;
}

export const LessonsPanel: React.FC<LessonsPanelProps> = ({
  notify,
  selectedCourseId,
  onSelectCourse,
  onOpenLabs,
}) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [allTags, setAllTags] = useState<TagItem[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [allLabs, setAllLabs] = useState<StandaloneLab[]>([]);
  const [labsTableAvailable, setLabsTableAvailable] = useState(false);
  const [attachedLabs, setAttachedLabs] = useState<{ lab_id: string; is_required: boolean }[]>([]);
  const [initialAttachedLabIds, setInitialAttachedLabIds] = useState<string[]>([]);
  const [pickLabId, setPickLabId] = useState('');
  const [loading, setLoading] = useState(false);

  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [moduleTitle, setModuleTitle] = useState('');

  const [editingLesson, setEditingLesson] = useState<Partial<Lesson> | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Lesson | null>(null);
  const [aiDrafting, setAiDrafting] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase.from('courses').select('id, title').order('title'),
      fetchTags(),
      fetchAllLabs(),
    ]).then(([cRes, tgs, labsRes]) => {
      setCourses((cRes.data as Course[]) || []);
      setAllTags(tgs);
      setAllLabs(labsRes.data);
      setLabsTableAvailable(!labsRes.missingTable);
    });
  }, []);

  const loadLessons = async (cid: string) => {
    if (!cid) {
      setLessons([]);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.from('lessons').select('*').eq('course_id', cid);

    if (error) {
      notify(`Could not load lessons: ${error.message}`, 'error');
      setLessons([]);
      setLoading(false);
      return;
    }

    const sorted = ((data as Lesson[]) || [])
      .map((l, idx) => ({
        ...l,
        order_index: typeof l.order_index === 'number' ? l.order_index : l.order || idx + 1,
      }))
      .sort((a, b) => (a.order_index || 0) - (b.order_index || 0));

    setLessons(sorted);
    setLoading(false);
  };

  useEffect(() => {
    loadLessons(selectedCourseId);
  }, [selectedCourseId]);

  const draftLessonWithAi = async () => {
    if (!editingLesson?.title?.trim() || aiDrafting) return;
    setAiDrafting(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: {
          mode: 'instructor',
          courseId: selectedCourseId,
          lessonId: editingLesson.id,
          message: `Draft a clear, practical lesson with objectives, explanation, examples, practice checks, and a short recap for the topic: "${editingLesson.title}".`,
          context: `Course ID: ${selectedCourseId}\nExisting lesson content: ${editingLesson.content || 'None'}`,
        },
      });
      if (error) throw error;
      const markdown = data?.answer || '';
      const rawHtml = marked.parse(markdown, { async: false, breaks: true, gfm: true }) as string;
      const html = sanitizeLessonHtml(rawHtml);
      setEditingLesson((prev) => (prev ? { ...prev, content: html } : prev));
      notify('AI lesson draft generated. Review and edit before saving.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not generate lesson draft.', 'error');
    } finally {
      setAiDrafting(false);
    }
  };

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !moduleTitle.trim()) return;
    const modCount = lessons.filter((l) => l.title.toLowerCase().startsWith('module ')).length;
    const nextOrder =
      lessons.length > 0 ? Math.max(...lessons.map((l) => l.order_index || 0)) + 1 : 1;

    const { error } = await supabase.from('lessons').insert([
      {
        course_id: selectedCourseId,
        title: `Module ${modCount + 1}: ${moduleTitle.trim()}`,
        content: '',
        duration_minutes: 0,
        order_index: nextOrder,
      },
    ]);

    if (error) notify(error.message, 'error');
    else {
      notify('Module header added.');
      setModuleTitle('');
      setModuleModalOpen(false);
      loadLessons(selectedCourseId);
    }
  };

  const openNewLesson = () => {
    const nextOrder =
      lessons.length > 0 ? Math.max(...lessons.map((l) => l.order_index || 0)) + 1 : 1;
    setSelectedTagIds([]);
    setAttachedLabs([]);
    setInitialAttachedLabIds([]);
    setPickLabId('');
    setEditingLesson({
      course_id: selectedCourseId,
      title: '',
      content: '',
      video_url: '',
      video_source_type: 'external',
      duration_minutes: 10,
      order_index: nextOrder,
      has_quiz: false,
      quiz_question: '',
      quiz_options: ['', '', '', ''],
      quiz_correct_index: 0,
      quiz_pass_score: 70,
      has_lab: false,
      lab_type: 'web_sandbox',
      lab_config: {},
      lab_language: 'html',
      lab_filename: 'index.html',
      lab_starter_code: '',
      lab_instructions: '',
    });
  };

  const openEditLesson = async (lesson: Lesson) => {
    setEditingLesson({
      ...lesson,
      lab_type: lesson.lab_type || 'web_sandbox',
      lab_config: lesson.lab_config || {
        filename: lesson.lab_filename || undefined,
        starter_code: lesson.lab_starter_code || undefined,
        instructions: lesson.lab_instructions || undefined,
      },
    });
    try {
      const { data } = await supabase
        .from('lesson_tags')
        .select('tag_id')
        .eq('lesson_id', lesson.id);
      setSelectedTagIds(((data as { tag_id: string }[]) || []).map((r) => r.tag_id));
    } catch {
      setSelectedTagIds([]);
    }

    if (labsTableAvailable) {
      const llRes = await fetchLessonLabs(lesson.id);
      const links = llRes.data.map((l: LessonLabLink) => ({
        lab_id: l.lab_id,
        is_required: l.is_required,
      }));
      setAttachedLabs(links);
      setInitialAttachedLabIds(links.map((l) => l.lab_id));
      setPickLabId('');
    } else {
      setAttachedLabs([]);
      setInitialAttachedLabIds([]);
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson || !editingLesson.title?.trim() || !selectedCourseId) return;

    const orderVal = editingLesson.order_index || 1;
    const basePayload: Record<string, unknown> = {
      course_id: selectedCourseId,
      title: editingLesson.title.trim(),
      content: editingLesson.content || '',
      video_url: editingLesson.video_url || '',
      duration_minutes: editingLesson.duration_minutes || 10,
      has_quiz: Boolean(editingLesson.has_quiz),
      quiz_question: editingLesson.quiz_question || '',
      quiz_options: editingLesson.quiz_options || ['', '', '', ''],
      quiz_correct_index: editingLesson.quiz_correct_index || 0,
      quiz_pass_score: editingLesson.quiz_pass_score || 70,
      order_index: orderVal,
    };

    const fullPayload: Record<string, unknown> = {
      ...basePayload,
      video_source_type: editingLesson.video_source_type || 'external',
      content_json: editingLesson.content_json || {},
      has_lab: Boolean(editingLesson.has_lab),
      lab_type: editingLesson.has_lab ? editingLesson.lab_type || 'web_sandbox' : null,
      lab_config: editingLesson.has_lab ? editingLesson.lab_config || {} : {},
    };

    let savedId = editingLesson.id;
    let usedFallback = false;
    let res = editingLesson.id
      ? await supabase.from('lessons').update(fullPayload).eq('id', editingLesson.id).select('id').single()
      : await supabase.from('lessons').insert([fullPayload]).select('id').single();

    // Only retry with basePayload if the DB is missing Sprint 1/2 optional columns (e.g. video_source_type)
    if (res.error && /column .* does not exist|schema cache/i.test(res.error.message)) {
      usedFallback = true;
      res = editingLesson.id
        ? await supabase.from('lessons').update(basePayload).eq('id', editingLesson.id).select('id').single()
        : await supabase.from('lessons').insert([basePayload]).select('id').single();
    }

    if (res.error) {
      notify(res.error.message, 'error');
      return;
    }

    savedId = (res.data as { id?: string })?.id || savedId;
    if (savedId) {
      try {
        await supabase.from('lesson_tags').delete().eq('lesson_id', savedId);
        const realTagIds = selectedTagIds.filter((tid) => !tid.startsWith('tag-'));
        if (realTagIds.length > 0) {
          await supabase
            .from('lesson_tags')
            .insert(realTagIds.map((tag_id) => ({ lesson_id: savedId, tag_id })));
        }
      } catch {
        // Ignore on legacy DB
      }

      if (labsTableAvailable) {
        const currentIds = attachedLabs.map((l) => l.lab_id);
        const removed = initialAttachedLabIds.filter((id) => !currentIds.includes(id));
        await Promise.all([
          ...removed.map((id) => detachLabFromLesson(savedId, id)),
          ...attachedLabs.map((link, idx) =>
            attachLabToLesson(savedId, link.lab_id, idx + 1, link.is_required)
          ),
        ]);
      }
    }

    if (usedFallback) {
      notify(
        'Lesson saved without lab/video metadata (run latest DB migration to enable those columns).',
        'info'
      );
    } else {
      notify(editingLesson.id ? 'Lesson updated.' : 'Lesson created.');
    }
    setEditingLesson(null);
    loadLessons(selectedCourseId);
  };

  const moveLesson = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= lessons.length) return;
    const copy = [...lessons];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);

    const updated = copy.map((l, i) => ({ ...l, order_index: i + 1 }));
    setLessons(updated);

    const results = await Promise.all(
      updated.map((item) =>
        supabase
          .from('lessons')
          .update({ order_index: item.order_index })
          .eq('id', item.id)
      )
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) {
      notify(`Could not save order: ${failed.error.message}`, 'error');
      loadLessons(selectedCourseId);
      return;
    }
    notify('Order saved.');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from('lessons').delete().eq('id', deleteTarget.id);
    if (error) notify(error.message, 'error');
    else {
      notify('Lesson deleted.');
      setDeleteTarget(null);
      loadLessons(selectedCourseId);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Lessons &amp; Labs Studio</h1>
          <p className="text-xs text-slate-400">
            Visual WYSIWYG lesson editor, tag selector, and multi-category interactive Lab Builder.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!selectedCourseId}
            onClick={() => setModuleModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-300 disabled:opacity-40"
          >
            <FolderPlus className="h-4 w-4" /> Add Module
          </button>
          <button
            type="button"
            disabled={!selectedCourseId}
            onClick={openNewLesson}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12] disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> Add Lesson
          </button>
        </div>
      </div>

      <div className="max-w-sm">
        <label htmlFor="lesson-course-select" className="mb-1.5 block text-xs text-slate-400">
          Select Course
        </label>
        <select
          id="lesson-course-select"
          value={selectedCourseId}
          onChange={(e) => onSelectCourse(e.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-[#0E1422] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#22D3EE]"
        >
          <option value="">-- Choose a course --</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      {!selectedCourseId ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-10 text-center text-sm text-slate-400">
          Select a course above to view and edit its curriculum.
        </div>
      ) : loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-[#0E1422]" />
      ) : lessons.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-10 text-center text-sm text-slate-400">
          No lessons yet for this course. Add a Module or Lesson to begin.
        </div>
      ) : (
        <div className="space-y-2 rounded-2xl border border-slate-800 bg-[#0E1422] p-4">
          {lessons.map((lesson, idx) => {
            const isModule = lesson.title.toLowerCase().startsWith('module ');
            return (
              <div
                key={lesson.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                  isModule
                    ? 'border-cyan-500/30 bg-cyan-500/10'
                    : 'border-slate-800 bg-[#070A12]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-500">#{idx + 1}</span>
                    <span className={`truncate text-sm ${isModule ? 'font-bold text-cyan-200' : 'font-medium text-white'}`}>
                      {lesson.title}
                    </span>
                    {lesson.has_lab && (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                        <Terminal className="h-3 w-3" /> {lesson.lab_type || 'LAB'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveLesson(idx, -1)}
                    aria-label="Move up"
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === lessons.length - 1}
                    onClick={() => moveLesson(idx, 1)}
                    aria-label="Move down"
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditLesson(lesson)}
                    aria-label="Edit lesson"
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(lesson)}
                    aria-label="Delete lesson"
                    className="rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={moduleModalOpen}
        onClose={() => setModuleModalOpen(false)}
        title="Add Curriculum Module"
      >
        <form onSubmit={handleAddModule} className="space-y-4">
          <input
            type="text"
            required
            autoFocus
            value={moduleTitle}
            onChange={(e) => setModuleTitle(e.target.value)}
            placeholder="e.g. Memory & Pointers"
            className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2.5 text-sm text-white"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModuleModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12]"
            >
              Create Module
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(editingLesson)}
        onClose={() => setEditingLesson(null)}
        title={editingLesson?.id ? 'Edit Lesson' : 'New Lesson'}
        maxWidthClass="max-w-4xl"
      >
        {editingLesson && (
          <form onSubmit={handleSaveLesson} className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-400">Title</label>
                <input
                  type="text"
                  required
                  value={editingLesson.title || ''}
                  onChange={(e) => setEditingLesson({ ...editingLesson, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Duration (mins)</label>
                <input
                  type="number"
                  value={editingLesson.duration_minutes || 10}
                  onChange={(e) =>
                    setEditingLesson({
                      ...editingLesson,
                      duration_minutes: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
            </div>

            {/* Lesson Video (Source-Masked External URL OR Direct Upload) */}
            <div className="rounded-xl border border-slate-800 bg-[#0B1020] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold text-white">
                  <Video className="h-4 w-4 text-[#FF7E5F]" />
                  Lesson Video (Built-In Studio Player)
                </span>
                <select
                  aria-label="Video source type"
                  value={editingLesson.video_source_type || 'external'}
                  onChange={(e) =>
                    setEditingLesson({
                      ...editingLesson,
                      video_source_type: e.target.value as 'external' | 'upload',
                    })
                  }
                  className="rounded-lg border border-slate-700 bg-[#070A12] px-2.5 py-1 text-white"
                >
                  <option value="external">External Link (YouTube/Vimeo — Masked)</option>
                  <option value="upload">Direct MP4 / Uploaded Video</option>
                </select>
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  value={editingLesson.video_url || ''}
                  onChange={(e) =>
                    setEditingLesson({ ...editingLesson, video_url: e.target.value })
                  }
                  placeholder={
                    editingLesson.video_source_type === 'upload'
                      ? 'https://.../lesson.mp4 or upload a file →'
                      : 'https://www.youtube.com/watch?v=... or https://vimeo.com/...'
                  }
                  className="flex-1 rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
                {editingLesson.video_source_type === 'upload' && (
                  <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 font-semibold text-cyan-300 hover:bg-cyan-500/20">
                    {uploadingVideo ? 'Uploading...' : 'Upload MP4'}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/ogg"
                      className="hidden"
                      disabled={uploadingVideo}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file || !selectedCourseId) return;
                        setUploadingVideo(true);
                        const path = `${selectedCourseId}/${Date.now()}-${file.name.replace(/[^a-z0-9.]/gi, '_')}`;
                        const { error: upErr } = await supabase.storage
                          .from('lesson-media')
                          .upload(path, file, { upsert: true });
                        if (upErr) {
                          notify(
                            `Storage upload requires a public "lesson-media" bucket: ${upErr.message}`,
                            'error'
                          );
                        } else {
                          const { data: pub } = supabase.storage
                            .from('lesson-media')
                            .getPublicUrl(path);
                          setEditingLesson((prev) =>
                            prev ? { ...prev, video_url: pub.publicUrl, video_source_type: 'upload' } : prev
                          );
                          notify('Video uploaded!');
                        }
                        setUploadingVideo(false);
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-3">
                <label className="text-slate-400">Lesson Content (Visual Editor)</label>
                <button
                  type="button"
                  onClick={draftLessonWithAi}
                  disabled={aiDrafting || !editingLesson.title?.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 disabled:opacity-40"
                >
                  <Bot className="h-3.5 w-3.5" />
                  {aiDrafting ? 'Drafting...' : 'AI Draft Lesson'}
                </button>
              </div>
              <RichContentEditor
                value={editingLesson.content || ''}
                onChange={(html, json) =>
                  setEditingLesson({ ...editingLesson, content: html, content_json: json })
                }
              />
            </div>

            <div>
              <label className="mb-1.5 block text-slate-400">Lesson Tags</label>
              <div className="flex flex-wrap gap-2">
                {allTags.map((tg) => {
                  const active = selectedTagIds.includes(tg.id);
                  return (
                    <button
                      key={tg.id}
                      type="button"
                      onClick={() =>
                        setSelectedTagIds((prev) =>
                          prev.includes(tg.id) ? prev.filter((x) => x !== tg.id) : [...prev, tg.id]
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-700 bg-[#070A12] text-slate-400'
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

            {labsTableAvailable ? (
              <div className="rounded-xl border border-slate-800 bg-[#0B1020] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Terminal className="h-4 w-4 text-cyan-400" />
                    Attached Labs ({attachedLabs.length})
                  </span>
                  {onOpenLabs && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLesson(null);
                        onOpenLabs();
                      }}
                      className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                    >
                      + New Lab in Library
                    </button>
                  )}
                </div>

                <div className="mt-3 flex gap-2">
                  <select
                    value={pickLabId}
                    onChange={(e) => setPickLabId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-xs text-white"
                  >
                    <option value="">-- Select a lab from library --</option>
                    {allLabs
                      .filter((lab) => !attachedLabs.some((a) => a.lab_id === lab.id))
                      .map((lab) => (
                        <option key={lab.id} value={lab.id}>
                          [{lab.engine.toUpperCase()}] {lab.title}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!pickLabId}
                    onClick={() => {
                      if (!pickLabId) return;
                      setAttachedLabs((prev) => [...prev, { lab_id: pickLabId, is_required: false }]);
                      setPickLabId('');
                    }}
                    className="rounded-lg bg-cyan-500/20 px-3 py-2 font-semibold text-cyan-200 disabled:opacity-40"
                  >
                    Attach
                  </button>
                </div>

                {attachedLabs.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {attachedLabs.map((link) => {
                      const lab = allLabs.find((l) => l.id === link.lab_id);
                      return (
                        <div
                          key={link.lab_id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#070A12] px-3 py-2"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300 uppercase">
                              {lab?.engine || 'lab'}
                            </span>
                            <span className="font-medium text-white">
                              {lab?.title || link.lab_id}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                              <input
                                type="checkbox"
                                checked={link.is_required}
                                onChange={(e) =>
                                  setAttachedLabs((prev) =>
                                    prev.map((x) =>
                                      x.lab_id === link.lab_id
                                        ? { ...x, is_required: e.target.checked }
                                        : x
                                    )
                                  )
                                }
                              />
                              Required
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setAttachedLabs((prev) =>
                                  prev.filter((x) => x.lab_id !== link.lab_id)
                                )
                              }
                              className="text-red-400 hover:text-red-300"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <LabConfigBuilder
                hasLab={Boolean(editingLesson.has_lab)}
                labType={(editingLesson.lab_type as LabType) || 'web_sandbox'}
                labConfig={editingLesson.lab_config || {}}
                onChange={(next) => setEditingLesson({ ...editingLesson, ...next })}
              />
            )}

            {/* Inline Quick-Check Quiz */}
            <div className="rounded-xl border border-slate-800 bg-[#0B1020] p-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-white">
                <input
                  type="checkbox"
                  checked={Boolean(editingLesson.has_quiz)}
                  onChange={(e) =>
                    setEditingLesson({ ...editingLesson, has_quiz: e.target.checked })
                  }
                />
                Include Quick-Check Quiz Question
              </label>

              {editingLesson.has_quiz && (
                <div className="mt-4 space-y-3 text-xs">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-slate-400">Question</label>
                      <input
                        type="text"
                        value={editingLesson.quiz_question || ''}
                        onChange={(e) =>
                          setEditingLesson({ ...editingLesson, quiz_question: e.target.value })
                        }
                        placeholder="e.g. Which SQL clause filters rows before grouping?"
                        className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-slate-400">Pass Score (%)</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={editingLesson.quiz_pass_score ?? 70}
                        onChange={(e) =>
                          setEditingLesson({
                            ...editingLesson,
                            quiz_pass_score: Number(e.target.value) || 70,
                          })
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-slate-400">
                      Answer Options (select the correct one)
                    </label>
                    {[0, 1, 2, 3].map((optIdx) => {
                      const opts = [...(editingLesson.quiz_options || ['', '', '', ''])];
                      while (opts.length < 4) opts.push('');
                      return (
                        <div key={optIdx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="quiz_correct_index"
                            checked={(editingLesson.quiz_correct_index ?? 0) === optIdx}
                            onChange={() =>
                              setEditingLesson({ ...editingLesson, quiz_correct_index: optIdx })
                            }
                            aria-label={`Mark option ${optIdx + 1} as correct`}
                          />
                          <input
                            type="text"
                            value={opts[optIdx]}
                            onChange={(e) => {
                              const nextOpts = [...opts];
                              nextOpts[optIdx] = e.target.value;
                              setEditingLesson({ ...editingLesson, quiz_options: nextOpts });
                            }}
                            placeholder={`Option ${optIdx + 1}`}
                            className="flex-1 rounded-lg border border-slate-700 bg-[#070A12] px-3 py-1.5 text-white"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingLesson(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#FF7E5F] px-5 py-2 font-semibold text-[#070A12]"
              >
                Save Lesson
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Lesson"
      >
        <p className="text-sm text-slate-300">
          Delete <strong className="text-white">{deleteTarget?.title}</strong>?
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
