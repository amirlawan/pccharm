import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Maximize2,
  Minimize2,
  PanelLeft,
  Search,
  StickyNote,
  Terminal,
  Trophy,
  HelpCircle,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { sanitizeLessonHtml } from '../../lib/sanitize';
import { useAuth } from '../../features/auth/AuthContext';
import {
  getCourseProgress,
  loadLessonNote,
  markLessonComplete,
  saveLessonNote,
} from '../../services/academyService';
import { fetchLessonLabs, getPassedLabIds } from '../../services/labsService';
import { QuizEngine } from '../../features/studio/QuizEngine';
import { SandboxRunner } from '../../features/studio/SandboxRunner';
import { StudioVideoPlayer } from '../../features/studio/StudioVideoPlayer';
import { StudioCoach } from '../../features/studio/StudioCoach';
import type {
  Course,
  Lesson,
  LessonLabLink,
  Quiz,
  QuizOption,
  QuizQuestion,
  TransformedQuizQuestion,
} from '../../types/database';

type CurriculumItem =
  | (Lesson & { itemType: 'lesson' })
  | (Quiz & { itemType: 'quiz' });

interface ModuleGroup {
  title: string;
  isFinalExam?: boolean;
  items: CurriculumItem[];
}

const FONT_CLASS: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-lg',
};

export const CourseViewerPage: React.FC = () => {
  const { courseId = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const [activeItem, setActiveItem] = useState<CurriculumItem | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<TransformedQuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [passedQuizIds, setPassedQuizIds] = useState<string[]>([]);
  const [lessonLabs, setLessonLabs] = useState<LessonLabLink[]>([]);
  const [passedLabIds, setPassedLabIds] = useState<string[]>([]);
  const [requiredLabWarning, setRequiredLabWarning] = useState(false);

  const [sidebarSearch, setSidebarSearch] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');
  const [focusMode, setFocusMode] = useState(false);
  const [rightPanel, setRightPanel] = useState<'none' | 'lab' | 'notes'>('none');
  const [notes, setNotes] = useState('');
  const [noteStatus, setNoteStatus] = useState<'idle' | 'saving' | 'cloud' | 'local'>('idle');
  const [savingComplete, setSavingComplete] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);

  const isModuleHeader = (title?: string) => title?.toLowerCase().startsWith('module ') ?? false;

  useEffect(() => {
    if (!user || !courseId) {
      setLoading(false);
      return;
    }
    const load = async () => {
      setLoading(true);
      setLoadError(null);
      const [courseRes, lessonsRes, quizzesRes, prog] = await Promise.all([
        supabase.from('courses').select('*').eq('id', courseId).single(),
        supabase
          .from('lessons')
          .select('*')
          .eq('course_id', courseId),
        supabase
          .from('quizzes')
          .select('*')
          .eq('course_id', courseId)
          .order('order_index', { ascending: true }),
        getCourseProgress(user.id, courseId),
      ]);

      if (courseRes.error) {
        setLoadError(courseRes.error.message || 'Could not load course details.');
      } else if (courseRes.data) {
        setCourse(courseRes.data as Course);
      }

      if (lessonsRes.error) {
        setLoadError(lessonsRes.error.message || 'Could not load course lessons.');
      }

      const fetchedLessons = ((lessonsRes.data as Lesson[]) || []).sort(
        (a, b) => (a.order_index ?? a.order ?? 0) - (b.order_index ?? b.order ?? 0)
      );
      setLessons(fetchedLessons);
      const fetchedQuizzes = (quizzesRes.data as Quiz[]) || [];
      setQuizzes(fetchedQuizzes);
      setCompletedIds(prog.completed_lessons);
      setProgress(prog.progress);

      if (fetchedQuizzes.length > 0) {
        const { data: attempts } = await supabase
          .from('quiz_attempts')
          .select('quiz_id')
          .eq('user_id', user.id)
          .eq('passed', true)
          .in('quiz_id', fetchedQuizzes.map((q) => q.id));
        if (attempts) {
          setPassedQuizIds(Array.from(new Set(attempts.map((a: { quiz_id: string }) => a.quiz_id))));
        }
      }

      const playable = fetchedLessons.filter((l) => !isModuleHeader(l.title));
      const pool = playable.length > 0 ? playable : fetchedLessons;
      const firstIncomplete = pool.find((l) => !prog.completed_lessons.includes(l.id));
      const chosen = firstIncomplete || pool[0];
      if (chosen) {
        setActiveItem({ ...chosen, itemType: 'lesson' });
      }
      if (fetchedLessons[0] && isModuleHeader(fetchedLessons[0].title)) {
        setExpandedModules({ [fetchedLessons[0].title]: true });
      } else {
        setExpandedModules({ 'Course Modules': true });
      }
      setLoading(false);
    };
    load();
  }, [courseId, user]);

  const moduleGroups = useMemo<ModuleGroup[]>(() => {
    const groups: Record<string, ModuleGroup> = {};
    let currentKey = 'Course Modules';

    lessons.forEach((lesson) => {
      if (isModuleHeader(lesson.title)) {
        currentKey = lesson.title;
        if (!groups[currentKey]) {
          groups[currentKey] = { title: currentKey, items: [] };
        }
      } else {
        if (!groups[currentKey]) {
          groups[currentKey] = { title: currentKey, items: [] };
        }
        groups[currentKey].items.push({ ...lesson, itemType: 'lesson' });
      }
    });

    const finals: Quiz[] = [];
    quizzes.forEach((quiz) => {
      if (quiz.module_id === 'final-exam') {
        finals.push(quiz);
        return;
      }
      const modNum = quiz.module_id?.replace('module-', '');
      const matchingKey = Object.keys(groups).find(
        (k) =>
          k.toLowerCase().includes(`module ${modNum}:`) ||
          k.toLowerCase() === `module ${modNum}`
      );
      const targetKey = matchingKey || `Module ${modNum || 'Quiz'}`;
      if (!groups[targetKey]) {
        groups[targetKey] = { title: targetKey, items: [] };
      }
      groups[targetKey].items.push({ ...quiz, itemType: 'quiz' });
    });

    if (finals.length > 0) {
      groups['Final Exam'] = {
        title: 'Final Exam',
        isFinalExam: true,
        items: finals.map((q) => ({ ...q, itemType: 'quiz' })),
      };
    }

    return Object.values(groups);
  }, [lessons, quizzes]);

  const flatItems = useMemo(
    () => moduleGroups.flatMap((g) => g.items),
    [moduleGroups]
  );

  const currentIndex = activeItem
    ? flatItems.findIndex((i) => i.id === activeItem.id)
    : -1;
  const prevItem = currentIndex > 0 ? flatItems[currentIndex - 1] : null;
  const nextItem =
    currentIndex >= 0 && currentIndex < flatItems.length - 1
      ? flatItems[currentIndex + 1]
      : null;

  // Fetch quiz details when active item is a quiz
  useEffect(() => {
    if (!activeItem || activeItem.itemType !== 'quiz') {
      setQuizQuestions([]);
      return;
    }
    const fetchQuiz = async () => {
      let { data: qData, error: qErr } = await supabase
        .from('quiz_questions')
        .select('*')
        .eq('quiz_id', activeItem.id)
        .order('order_index', { ascending: true });

      if (qErr && /column .*order_index.* does not exist/i.test(qErr.message)) {
        const legacy = await supabase
          .from('quiz_questions')
          .select('*')
          .eq('quiz_id', activeItem.id)
          .order('order', { ascending: true });
        qData = legacy.data;
        qErr = legacy.error;
      }

      if (qErr) {
        setQuizQuestions([]);
        return;
      }

      const questions = (qData as QuizQuestion[]) || [];
      if (questions.length === 0) {
        setQuizQuestions([]);
        return;
      }

      const { data: oData } = await supabase
        .from('quiz_options')
        .select('*')
        .in('question_id', questions.map((q) => q.id));

      const options = (oData as QuizOption[]) || [];
      setQuizQuestions(
        questions.map((q) => {
          const qOpts = options.filter((o) => o.question_id === q.id);
          return {
            id: q.id,
            question: q.question_text,
            explanation: q.explanation,
            options: qOpts.map((o) => o.option_text),
            correct_index: qOpts.findIndex((o) => o.is_correct),
          };
        })
      );
    };
    fetchQuiz();
  }, [activeItem]);

  // Load synced notes & update last_lesson_id when active item changes
  useEffect(() => {
    if (!user || !activeItem) return;
    setNoteStatus('idle');
    loadLessonNote(user.id, activeItem.id).then(setNotes);
    if (contentRef.current) contentRef.current.scrollTop = 0;
    setScrollPct(0);

    if (activeItem.itemType === 'lesson') {
      supabase
        .from('enrollments')
        .update({ last_lesson_id: activeItem.id, last_accessed_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .then(() => {});

      setRequiredLabWarning(false);
      fetchLessonLabs(activeItem.id).then(async ({ data }) => {
        setLessonLabs(data);
        const ids = data.map((l) => l.lab_id);
        if (ids.length > 0) {
          const passed = await getPassedLabIds(user.id, ids);
          setPassedLabIds(passed);
        } else {
          setPassedLabIds([]);
        }
      });
    } else {
      setLessonLabs([]);
      setPassedLabIds([]);
      setRequiredLabWarning(false);
    }
  }, [user, activeItem, courseId]);

  const sanitizedHtml = useMemo(() => {
    if (!activeItem || activeItem.itemType !== 'lesson') return '';
    return sanitizeLessonHtml(activeItem.content);
  }, [activeItem]);

  // Wrap every <pre> in the rendered lesson with a clear CODE header bar & Copy button
  useEffect(() => {
    const root = contentRef.current;
    if (!root) return;

    const enhanceCodeBlocks = () => {
      const pres = root.querySelectorAll('.studio-prose pre');
      pres.forEach((pre) => {
        if (pre.parentElement?.classList.contains('studio-code-wrapper')) return;
        const codeEl = pre.querySelector('code');
        const langMatch = codeEl?.className.match(/language-([a-z0-9]+)/i);
        const langLabel = langMatch ? langMatch[1].toUpperCase() : 'CODE';

        const wrapper = document.createElement('div');
        wrapper.className = 'studio-code-wrapper';

        const header = document.createElement('div');
        header.className =
          'flex items-center justify-between border-b border-slate-800 bg-[#0B1020] px-3.5 py-2 text-[11px] font-mono';

        const badge = document.createElement('span');
        badge.className = 'text-cyan-300 font-semibold';
        badge.textContent = `CODE · ${langLabel}`;

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className =
          'rounded border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300 hover:text-white';
        copyBtn.textContent = 'Copy';
        copyBtn.onclick = () => {
          navigator.clipboard.writeText(codeEl?.textContent || pre.textContent || '').then(() => {
            copyBtn.textContent = 'Copied!';
            setTimeout(() => {
              copyBtn.textContent = 'Copy';
            }, 1500);
          });
        };

        header.appendChild(badge);
        header.appendChild(copyBtn);

        pre.parentNode?.insertBefore(wrapper, pre);
        wrapper.appendChild(header);
        wrapper.appendChild(pre);
      });
    };

    enhanceCodeBlocks();
    const observer = new MutationObserver(enhanceCodeBlocks);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [activeItem, sanitizedHtml]);

  // Debounced cloud note save
  useEffect(() => {
    if (!user || !activeItem || noteStatus !== 'saving') return;
    const timer = setTimeout(async () => {
      const target = await saveLessonNote(user.id, courseId, activeItem.id, notes);
      setNoteStatus(target);
    }, 500);
    return () => clearTimeout(timer);
  }, [notes, noteStatus, user, activeItem, courseId]);

  const handleSelectItem = (item: CurriculumItem) => {
    setActiveItem(item);
    setMobileSidebarOpen(false);
  };

  const handleCompleteAndNext = async (
    quizResult?: { score: number; passed: boolean },
    bypassRequiredLab = false
  ) => {
    if (!user || !activeItem || savingComplete) return;

    // Soft-block: warn once if an attached required lab isn't passed yet
    if (activeItem.itemType === 'lesson' && !bypassRequiredLab) {
      const missingRequired = lessonLabs.some(
        (ll) => ll.is_required && !passedLabIds.includes(ll.lab_id)
      );
      if (missingRequired) {
        setRequiredLabWarning(true);
        return;
      }
    }
    setRequiredLabWarning(false);
    setSavingComplete(true);

    if (activeItem.itemType === 'quiz') {
      const score = quizResult?.score ?? 100;
      const passed = quizResult?.passed ?? true;
      await supabase.from('quiz_attempts').insert([
        {
          user_id: user.id,
          quiz_id: activeItem.id,
          score,
          passed,
          answers: {},
        },
      ]);
      if (passed) {
        setPassedQuizIds((prev) => (prev.includes(activeItem.id) ? prev : [...prev, activeItem.id]));
        supabase
          .from('user_activity_logs')
          .insert([
            {
              user_id: user.id,
              activity_type: 'quiz_pass',
              course_id: courseId,
              xp_earned: 30,
            },
          ])
          .then(() => {});
        confetti({
          particleCount: 110,
          spread: 75,
          origin: { y: 0.65 },
          colors: ['#FF7E5F', '#22D3EE', '#10B981', '#FDE68A'],
        });
        setTimeout(() => {
          if (nextItem) {
            handleSelectItem(nextItem);
          } else {
            sessionStorage.setItem('courseCompleted', 'true');
            navigate('/dashboard');
          }
        }, 900);
      }
      setSavingComplete(false);
      return;
    }

    const result = await markLessonComplete(user.id, courseId, activeItem.id);
    if (result.success) {
      setCompletedIds(result.completedLessons);
      setProgress(result.progress);
      confetti({
        particleCount: 110,
        spread: 75,
        origin: { y: 0.65 },
        colors: ['#FF7E5F', '#22D3EE', '#10B981', '#FDE68A'],
      });
      setTimeout(() => {
        if (nextItem) {
          handleSelectItem(nextItem);
        } else {
          sessionStorage.setItem('courseCompleted', 'true');
          navigate('/dashboard');
        }
      }, 900);
    }
    setSavingComplete(false);
  };

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft' && prevItem) handleSelectItem(prevItem);
      if (e.key === 'ArrowRight' && nextItem) handleSelectItem(nextItem);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prevItem, nextItem]);

  const downloadNotes = () => {
    if (!notes.trim() || !activeItem) return;
    const blob = new Blob(
      [`# ${course?.title || courseId} — ${activeItem.title}\n\n${notes}`],
      { type: 'text/markdown;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeItem.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-[#070A12]">
        <img src="/icon.webp" alt="PcCharm" className="h-12 w-11 animate-pulse" />
        <p className="font-mono text-xs tracking-widest text-slate-400 uppercase">
          Loading Learning Studio...
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#070A12] text-slate-100">
      {/* Studio Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1020] px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen((v) => !v)}
            aria-label="Toggle curriculum drawer"
            className="rounded-lg border border-slate-700/80 p-1.5 text-slate-300 lg:hidden"
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0E1422] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>

          <div className="min-w-0">
            <h1 className="truncate font-display text-sm font-bold text-white sm:text-base">
              {course?.title || courseId}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Progress Pill */}
          <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-[#0E1422] px-3 py-1 sm:flex">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF7E5F] to-[#22D3EE] transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="font-mono text-xs font-semibold text-cyan-300">{progress}%</span>
          </div>

          {/* Font Scale */}
          <div className="hidden rounded-lg border border-slate-800 bg-[#0E1422] p-0.5 md:flex">
            {(['sm', 'md', 'lg'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontScale(sz)}
                className={`rounded px-2 py-0.5 font-mono text-[11px] uppercase ${
                  fontScale === sz ? 'bg-slate-700 text-white' : 'text-slate-400'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setRightPanel((p) => (p === 'lab' ? 'none' : 'lab'))}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              rightPanel === 'lab'
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                : 'border-slate-800 bg-[#0E1422] text-slate-300 hover:text-white'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sandbox</span>
          </button>

          <button
            type="button"
            onClick={() => setRightPanel((p) => (p === 'notes' ? 'none' : 'notes'))}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              rightPanel === 'notes'
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-slate-800 bg-[#0E1422] text-slate-300 hover:text-white'
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Notes</span>
          </button>

          <button
            type="button"
            onClick={() => setFocusMode((f) => !f)}
            title={focusMode ? 'Exit Focus Mode' : 'Focus Mode'}
            className="hidden rounded-lg border border-slate-800 bg-[#0E1422] p-1.5 text-slate-300 hover:text-white lg:inline-flex"
          >
            {focusMode ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Scroll indicator */}
      <div className="h-0.5 w-full bg-slate-900">
        <div
          className="h-full bg-[#22D3EE] transition-all duration-150"
          style={{ width: `${scrollPct}%` }}
        />
      </div>

      {/* Main 3-Pane Workspace */}
      <div className="relative flex min-h-0 flex-1">
        {/* Curriculum Sidebar */}
        {!focusMode && (
          <aside
            className={`${
              mobileSidebarOpen ? 'fixed inset-y-14 left-0 z-30 flex' : 'hidden lg:flex'
            } w-76 shrink-0 flex-col border-r border-slate-800 bg-[#0B1020]`}
          >
            <div className="border-b border-slate-800 p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  placeholder="Filter lessons..."
                  className="w-full rounded-lg border border-slate-800 bg-[#070A12] py-1.5 pr-3 pl-8 text-xs text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
                />
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {moduleGroups.map((group) => {
                const q = sidebarSearch.trim().toLowerCase();
                const visibleItems = q
                  ? group.items.filter((i) => i.title.toLowerCase().includes(q))
                  : group.items;
                if (q && visibleItems.length === 0) return null;

                const isOpen = q ? true : expandedModules[group.title] ?? true;

                return (
                  <div key={group.title} className="rounded-xl border border-slate-800/80 bg-[#0E1422]/70">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedModules((prev) => ({
                          ...prev,
                          [group.title]: !isOpen,
                        }))
                      }
                      className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-white"
                    >
                      <span className="flex items-center gap-2 truncate">
                        {group.isFinalExam && <Trophy className="h-3.5 w-3.5 text-amber-400" />}
                        <span className="truncate">{group.title}</span>
                      </span>
                      {isOpen ? (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="space-y-0.5 border-t border-slate-800/70 p-1.5">
                        {visibleItems.map((item) => {
                          const isActive = activeItem?.id === item.id;
                          const done =
                            item.itemType === 'quiz'
                              ? passedQuizIds.includes(item.id)
                              : completedIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectItem(item)}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                                isActive
                                  ? 'bg-cyan-500/15 font-semibold text-cyan-200'
                                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                {item.itemType === 'quiz' ? (
                                  done ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                  ) : (
                                    <HelpCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                                  )
                                ) : done ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                ) : (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-slate-700" />
                                )}
                                <span className="truncate">{item.title}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        {/* Center Lesson / Quiz Canvas */}
        <main
          ref={contentRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const max = el.scrollHeight - el.clientHeight;
            setScrollPct(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
          }}
          className="min-w-0 flex-1 overflow-y-auto px-4 py-8 sm:px-8"
        >
          {activeItem ? (
            <div className="mx-auto max-w-3xl space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <span className="font-mono text-[11px] text-cyan-400 uppercase">
                    {activeItem.itemType === 'quiz' ? 'Assessment' : 'Module Lesson'}
                    {currentIndex >= 0 && ` · ${currentIndex + 1} / ${flatItems.length}`}
                  </span>
                  <h2 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
                    {activeItem.title}
                  </h2>
                </div>
                {(activeItem.itemType === 'quiz'
                  ? passedQuizIds.includes(activeItem.id)
                  : completedIds.includes(activeItem.id)) && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {activeItem.itemType === 'quiz' ? 'Passed' : 'Completed'}
                  </span>
                )}
              </div>

              {activeItem.itemType === 'quiz' ? (
                <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
                  <QuizEngine
                    title={activeItem.title}
                    questions={quizQuestions}
                    onComplete={handleCompleteAndNext}
                  />
                </div>
              ) : (
                <>
                  {activeItem.video_url && (
                    <StudioVideoPlayer
                      videoUrl={activeItem.video_url}
                      videoSourceType={activeItem.video_source_type}
                      title={activeItem.title}
                    />
                  )}

                  <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6 sm:p-8">
                    {sanitizedHtml ? (
                      <div
                        className={`studio-prose ${FONT_CLASS[fontScale]}`}
                        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
                      />
                    ) : (
                      <p className="text-sm text-slate-400">
                        This module is ready for hands-on practice in the Sandbox drawer.
                      </p>
                    )}
                  </div>

                  {activeItem.has_quiz && activeItem.quiz_question && (
                    <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
                      <QuizEngine
                        title="Lesson Quick Check"
                        passScore={activeItem.quiz_pass_score || 70}
                        questions={[
                          {
                            id: activeItem.id,
                            question: activeItem.quiz_question,
                            options: activeItem.quiz_options || [],
                            correct_index: activeItem.quiz_correct_index || 0,
                          },
                        ]}
                        onComplete={() => handleCompleteAndNext()}
                      />
                    </div>
                  )}
                </>
              )}

              {requiredLabWarning && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
                  <span>
                    This lesson has a <strong>required lab</strong> that hasn&apos;t been passed yet. Open the Sandbox to complete it, or continue anyway if a browser runtime is blocked.
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRightPanel('lab')}
                      className="rounded-lg bg-amber-400 px-3 py-1.5 font-semibold text-slate-950"
                    >
                      Open Lab
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCompleteAndNext(undefined, true)}
                      className="rounded-lg border border-amber-400/50 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/15"
                    >
                      Continue Anyway
                    </button>
                  </div>
                </div>
              )}

              {/* Bottom Navigation Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-6">
                <button
                  type="button"
                  disabled={!prevItem}
                  onClick={() => prevItem && handleSelectItem(prevItem)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0E1422] px-4 py-2 text-xs font-semibold text-slate-300 hover:border-slate-700 disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Previous
                </button>

                <div className="flex items-center gap-2.5">
                  {activeItem.itemType === 'lesson' && (
                    <button
                      type="button"
                      disabled={savingComplete}
                      onClick={() => handleCompleteAndNext()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-5 py-2.5 text-xs font-semibold text-[#070A12] transition hover:brightness-110 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {savingComplete
                        ? 'Saving...'
                        : completedIds.includes(activeItem.id)
                        ? nextItem
                          ? 'Continue Next'
                          : 'Finish Course'
                        : nextItem
                        ? 'Complete & Continue'
                        : 'Complete Course'}
                    </button>
                  )}

                  {nextItem && (
                    <button
                      type="button"
                      onClick={() => handleSelectItem(nextItem)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0E1422] px-4 py-2 text-xs font-semibold text-slate-300 hover:border-slate-700"
                    >
                      Skip <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-800 bg-[#0E1422] p-8 text-center text-sm text-slate-400">
              {loadError
                ? `Failed to load course: ${loadError}`
                : 'No lessons have been published for this course yet.'}
            </div>
          )}
          {activeItem?.itemType === 'lesson' && (
            <StudioCoach
              courseId={courseId}
              lessonId={activeItem.id}
              lessonTitle={activeItem.title}
              lessonContext={activeItem.content || ''}
            />
          )}
        </main>

        {/* Right Slide-Over Panel (Sandbox OR Notes) */}
        {rightPanel !== 'none' && (
          <aside className="fixed inset-y-14 right-0 z-30 flex w-full max-w-md flex-col border-l border-slate-800 bg-[#0B1020] shadow-2xl lg:static lg:w-[420px]">
            {rightPanel === 'lab' ? (
              <SandboxRunner
                courseId={courseId}
                activeLesson={activeItem?.itemType === 'lesson' ? activeItem : null}
                standaloneLab={lessonLabs[0]?.lab || null}
                onLabPassed={(labId) => {
                  setPassedLabIds((prev) => (prev.includes(labId) ? prev : [...prev, labId]));
                  setRequiredLabWarning(false);
                }}
              />
            ) : (
              <div className="flex h-full flex-col">
                <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">Lesson Notes</h3>
                    <p className="font-mono text-[10px] text-slate-400">
                      {noteStatus === 'saving'
                        ? 'Syncing...'
                        : noteStatus === 'cloud'
                        ? 'Synced to cloud'
                        : noteStatus === 'local'
                        ? 'Saved locally'
                        : 'Markdown supported'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={downloadNotes}
                    disabled={!notes.trim()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:text-white disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" /> Export .md
                  </button>
                </div>
                <textarea
                  aria-label="Lesson notes"
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setNoteStatus('saving');
                  }}
                  placeholder="Write code takeaways, commands, or questions for this lesson..."
                  className="flex-1 resize-none bg-[#070A12] p-4 text-sm leading-relaxed text-slate-200 placeholder-slate-600 outline-none"
                />
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
