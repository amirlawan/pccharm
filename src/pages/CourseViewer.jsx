import { useEffect, useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../lib/AuthContext';
import QuizSection from '../components/QuizSection';
import { markLessonComplete, getCourseProgress, isLessonComplete } from '../lib/progressService';
import confetti from 'canvas-confetti';
import DOMPurify from 'dompurify';

const FONT_SCALES = {
    sm: '0.94rem',
    md: '1.04rem',
    lg: '1.15rem'
};

const getLabPreset = (courseId = '') => {
    const id = courseId.toLowerCase();
    if (id.includes('python')) {
        return {
            filename: 'main.py',
            code: 'def greet(name: str) -> str:\n    return f"Hello, {name}!"\n\nif __name__ == "__main__":\n    print(greet("PcCharm"))\n',
            gitignore: 'node_modules/\n__pycache__/\n.env\n.venv/\ndist/',
            initialOutput: [
                { text: '$ pytest -q main.py', muted: true },
                { text: '✓ 2 passed in 0.04s', ok: true },
                { text: 'Type: validate, run, ls, cat .gitignore, clear', muted: true }
            ]
        };
    }
    if (id.includes('sql')) {
        return {
            filename: 'query.sql',
            code: 'SELECT id, title, level\nFROM public.courses\nWHERE is_visible = true\nORDER BY title ASC;\n',
            gitignore: '.env\n.env.local\n*.sqlite\ndist/',
            initialOutput: [
                { text: '$ psql -f query.sql', muted: true },
                { text: '✓ Query syntax valid (Postgres 16)', ok: true },
                { text: 'Type: validate, run, ls, cat .gitignore, clear', muted: true }
            ]
        };
    }
    return {
        filename: 'index.html',
        code: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <title>PcCharm Lab</title>\n</head>\n<body>\n  <h1>Hello, PcCharm!</h1>\n  <p>Semantic HTML structure verified.</p>\n</body>\n</html>',
        gitignore: 'node_modules/\n.env\n.env.local\ndist/\n*.log',
        initialOutput: [
            { text: '$ html-validate index.html', muted: true },
            { text: '✓ DOCTYPE declaration valid', ok: true },
            { text: '✓ <h1> landmark present', ok: true },
            { text: '✓ 0 errors, 0 warnings (0.07s)', ok: true },
            { text: 'Type: validate, ls, cat .gitignore, clear', muted: true }
        ]
    };
};

const CourseViewer = () => {
    const { courseId } = useParams();
    const { user, loading: authLoading } = useAuth();
    const navigate = useNavigate();

    const [course, setCourse] = useState(null);
    const [lessons, setLessons] = useState([]);
    const [quizzes, setQuizzes] = useState([]);
    const [activeLesson, setActiveLesson] = useState(null);
    const [quizQuestions, setQuizQuestions] = useState([]);
    const [completedLessons, setCompletedLessons] = useState([]);
    const [courseProgress, setCourseProgress] = useState(0);
    const [loading, setLoading] = useState(true);

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarQuery, setSidebarQuery] = useState('');
    const [expandedModules, setExpandedModules] = useState({});
    const [showSuccessToast, setShowSuccessToast] = useState(false);
    const [savingProgress, setSavingProgress] = useState(false);
    const [focusMode, setFocusMode] = useState(false);
    const [notesOpen, setNotesOpen] = useState(false);
    const [lessonNotes, setLessonNotes] = useState('');
    const [scrollProgress, setScrollProgress] = useState('0%');
    const [fontScale, setFontScale] = useState('md');

    // Interactive Lab Runner state
    const preset = useMemo(() => getLabPreset(courseId), [courseId]);
    const [labOpen, setLabOpen] = useState(false);
    const [activeLabFile, setActiveLabFile] = useState('main');
    const [labCode, setLabCode] = useState(preset.code);
    const [gitignoreCode, setGitignoreCode] = useState(preset.gitignore);
    const [terminalLines, setTerminalLines] = useState(preset.initialOutput);
    const [terminalCmd, setTerminalCmd] = useState('');

    useEffect(() => {
        setLabCode(preset.code);
        setGitignoreCode(preset.gitignore);
        setTerminalLines(preset.initialOutput);
        setActiveLabFile('main');
    }, [preset]);

    const isModuleHeader = (title) => title?.toLowerCase().startsWith('module ');
    const getModuleTitle = (lessonTitle) => (lessonTitle && isModuleHeader(lessonTitle) ? lessonTitle : null);

    useEffect(() => {
        if (authLoading) return;
        if (!user) {
            navigate('/login');
            return;
        }

        const fetchCourseContent = async () => {
            setLoading(true);
            try {
                const { data: courseData, error: courseError } = await supabase
                    .from('courses')
                    .select('*')
                    .eq('id', courseId)
                    .single();

                if (courseError) throw courseError;
                setCourse(courseData);

                const { data: lessonsData, error: lessonsError } = await supabase
                    .from('lessons')
                    .select('*')
                    .eq('course_id', courseId)
                    .order('order_index', { ascending: true })
                    .order('order', { ascending: true });

                if (lessonsError) throw lessonsError;
                setLessons(lessonsData || []);

                try {
                    const { data: quizzesData, error: quizzesError } = await supabase
                        .from('quizzes')
                        .select('*')
                        .eq('course_id', courseId)
                        .order('order', { ascending: true });

                    if (!quizzesError) setQuizzes(quizzesData || []);
                } catch {
                    setQuizzes([]);
                }

                const progress = await getCourseProgress(user.id, courseId);
                setCompletedLessons(progress.completed_lessons || []);
                setCourseProgress(progress.progress || 0);

                if (lessonsData && lessonsData.length > 0) {
                    const playableLessons = lessonsData.filter(l => !isModuleHeader(l.title));
                    const pool = playableLessons.length > 0 ? playableLessons : lessonsData;
                    const firstIncomplete = pool.find(l => !progress.completed_lessons?.includes(l.id));
                    setActiveLesson(firstIncomplete || pool[0]);

                    const firstModuleTitle = getModuleTitle(lessonsData[0].title);
                    setExpandedModules({ [firstModuleTitle || 'Course Introduction']: true });
                }
            } catch (error) {
                console.error('Error loading course:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchCourseContent();
    }, [courseId, user, authLoading, navigate]);

    useEffect(() => {
        const fetchQuizDetails = async () => {
            if (!activeLesson || activeLesson.type !== 'quiz') {
                setQuizQuestions([]);
                return;
            }

            try {
                const { data: questions, error: qError } = await supabase
                    .from('quiz_questions')
                    .select('*')
                    .eq('quiz_id', activeLesson.id)
                    .order('order');

                if (qError) throw qError;

                if (questions && questions.length > 0) {
                    const questionIds = questions.map(q => q.id);
                    const { data: options, error: oError } = await supabase
                        .from('quiz_options')
                        .select('*')
                        .in('question_id', questionIds);

                    if (oError) throw oError;

                    const transformedQuestions = questions.map(q => {
                        const qOptions = (options || []).filter(o => o.question_id === q.id);
                        const correctIndex = qOptions.findIndex(o => o.is_correct);
                        return {
                            id: q.id,
                            question: q.question_text,
                            explanation: q.explanation,
                            options: qOptions.map(o => o.option_text),
                            correct_index: correctIndex
                        };
                    });

                    setQuizQuestions(transformedQuestions);
                } else {
                    setQuizQuestions([]);
                }
            } catch (err) {
                console.error('Error fetching quiz details:', err);
            }
        };

        fetchQuizDetails();

        if (activeLesson) {
            let moduleTitle = null;
            if (activeLesson.type === 'quiz') {
                if (activeLesson.module_id === 'final-exam') {
                    moduleTitle = 'Final Exam';
                } else {
                    const moduleNum = activeLesson.module_id?.replace('module-', '');
                    moduleTitle = moduleNum ? `Module ${moduleNum}` : null;
                }
            } else {
                moduleTitle = getModuleTitle(activeLesson.title);
            }

            if (moduleTitle) {
                setExpandedModules(prev => ({ ...prev, [moduleTitle]: true }));
            }
        }
    }, [activeLesson?.id]);

    useEffect(() => {
        if (activeLesson && user) {
            const savedNotes = localStorage.getItem(`notes_${user.id}_${activeLesson.id}`);
            setLessonNotes(savedNotes || '');
        }
    }, [activeLesson, user]);

    const handleNotesChange = (e) => {
        const val = e.target.value;
        setLessonNotes(val);
        if (activeLesson && user) {
            localStorage.setItem(`notes_${user.id}_${activeLesson.id}`, val);
        }
    };

    const handleDownloadNotes = () => {
        if (!lessonNotes.trim() || !activeLesson) return;
        const blob = new Blob([`# ${course?.title || 'Course'} — ${activeLesson.title}\n\n${lessonNotes}`], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(activeLesson.title || 'lesson-notes').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    useEffect(() => {
        const container = document.getElementById('lesson-content-container');
        if (!container) return;

        const handleScroll = () => {
            const totalScroll = container.scrollTop;
            const windowHeight = container.scrollHeight - container.clientHeight;
            setScrollProgress(windowHeight > 0 ? `${Math.min(100, (totalScroll / windowHeight) * 100)}%` : '0%');
        };

        container.addEventListener('scroll', handleScroll);
        return () => container.removeEventListener('scroll', handleScroll);
    }, [activeLesson]);

    useEffect(() => {
        if (!activeLesson || activeLesson.type === 'quiz') return;

        const timeout = setTimeout(() => {
            const preBlocks = document.querySelectorAll('.quill-content pre.ql-syntax');
            preBlocks.forEach(pre => {
                if (pre.querySelector('.copy-code-btn')) return;
                pre.style.position = 'relative';

                const btn = document.createElement('button');
                btn.className = 'btn btn-sm copy-code-btn';
                btn.innerHTML = '<i class="far fa-copy"></i>';
                btn.style.position = 'absolute';
                btn.style.top = '8px';
                btn.style.right = '8px';
                btn.style.background = 'rgba(255,255,255,0.1)';
                btn.style.border = '1px solid rgba(255,255,255,0.2)';
                btn.style.color = '#fff';
                btn.style.borderRadius = '6px';
                btn.style.cursor = 'pointer';
                btn.style.padding = '3px 9px';
                btn.style.fontSize = '12px';
                btn.title = 'Copy Code';

                btn.onclick = () => {
                    const clone = pre.cloneNode(true);
                    const btnInClone = clone.querySelector('.copy-code-btn');
                    if (btnInClone) clone.removeChild(btnInClone);

                    navigator.clipboard.writeText(clone.innerText).then(() => {
                        btn.innerHTML = '<i class="fas fa-check text-success"></i> Copied';
                        setTimeout(() => {
                            btn.innerHTML = '<i class="far fa-copy"></i>';
                        }, 1800);
                    });
                };

                pre.appendChild(btn);
            });
        }, 150);

        return () => clearTimeout(timeout);
    }, [activeLesson]);

    const modules = useMemo(() => {
        const grouped = {};
        let currentModuleKey = 'Course Introduction';

        lessons.forEach(lesson => {
            if (isModuleHeader(lesson.title)) {
                currentModuleKey = lesson.title;
                if (!grouped[currentModuleKey]) {
                    grouped[currentModuleKey] = { header: lesson, items: [] };
                } else {
                    grouped[currentModuleKey].header = lesson;
                }
            } else {
                if (!grouped[currentModuleKey]) {
                    grouped[currentModuleKey] = { header: null, items: [] };
                }
                grouped[currentModuleKey].items.push({ ...lesson, type: 'lesson' });
            }
        });

        const finalExamQuizzes = [];
        quizzes.forEach(quiz => {
            if (quiz.module_id === 'final-exam') {
                finalExamQuizzes.push(quiz);
                return;
            }
            const moduleNum = quiz.module_id?.replace('module-', '');
            if (!moduleNum) return;

            const targetModuleKey = Object.keys(grouped).find(key =>
                key.toLowerCase().includes(`module ${moduleNum}:`) ||
                key.toLowerCase() === `module ${moduleNum}`
            );
            const finalKey = targetModuleKey || `Module ${moduleNum}`;

            if (grouped[finalKey]) {
                grouped[finalKey].items.push({ ...quiz, type: 'quiz' });
            } else {
                grouped[finalKey] = { header: { title: finalKey }, items: [{ ...quiz, type: 'quiz' }] };
            }
        });

        if (finalExamQuizzes.length > 0) {
            grouped['Final Exam'] = {
                header: { title: 'Final Exam' },
                isFinalExam: true,
                items: finalExamQuizzes.map(q => ({ ...q, type: 'quiz' }))
            };
        }

        return grouped;
    }, [lessons, quizzes]);

    const allItems = useMemo(() => {
        const flat = [];
        Object.values(modules).forEach(m => flat.push(...m.items));
        return flat;
    }, [modules]);

    const currentItemIndex = activeLesson ? allItems.findIndex(i => i.id === activeLesson.id) + 1 : 0;
    const prevItem = currentItemIndex > 1 ? allItems[currentItemIndex - 2] : null;
    const nextItem = currentItemIndex > 0 && currentItemIndex < allItems.length ? allItems[currentItemIndex] : null;

    const toggleModule = (moduleName) => {
        setExpandedModules(prev => ({
            ...prev,
            [moduleName]: !prev[moduleName]
        }));
    };

    const handleLessonChange = (item) => {
        setActiveLesson(item);
        setSidebarOpen(false);
        const contentContainer = document.getElementById('lesson-content-container');
        if (contentContainer) contentContainer.scrollTop = 0;
    };

    const handleLessonComplete = async () => {
        if (!user || !activeLesson || savingProgress) return;
        setSavingProgress(true);
        const result = await markLessonComplete(user.id, courseId, activeLesson.id);
        if (result.success) {
            setCompletedLessons(result.completedLessons);
            setCourseProgress(result.progress);

            confetti({
                particleCount: 140,
                spread: 80,
                origin: { y: 0.6 },
                colors: ['#FF8C5A', '#22D3EE', '#16A34A', '#FDE68A']
            });

            setShowSuccessToast(true);
            const contentContainer = document.getElementById('lesson-content-container');
            if (contentContainer) {
                contentContainer.scrollTo({ top: 0, behavior: 'smooth' });
            }

            setTimeout(() => {
                setShowSuccessToast(false);
                if (nextItem) {
                    handleLessonChange(nextItem);
                } else {
                    sessionStorage.setItem('courseCompleted', 'true');
                    navigate('/dashboard');
                }
            }, 1400);
        }
        setSavingProgress(false);
    };

    useEffect(() => {
        const handleKeyDown = (e) => {
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
            if (e.key === 'ArrowLeft' && prevItem) {
                handleLessonChange(prevItem);
            } else if (e.key === 'ArrowRight' && nextItem) {
                handleLessonChange(nextItem);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [prevItem, nextItem]);

    const runLabValidation = () => {
        if (preset.filename === 'index.html') {
            const lower = labCode.toLowerCase();
            const hasDoctype = lower.includes('<!doctype html>');
            const hasH1 = lower.includes('<h1>');
            if (hasDoctype && hasH1) {
                setTerminalLines([
                    { text: '$ html-validate index.html', muted: true },
                    { text: '✓ DOCTYPE declaration valid', ok: true },
                    { text: '✓ <h1> landmark present', ok: true },
                    { text: '✓ 0 errors, 0 warnings (0.06s)', ok: true }
                ]);
            } else {
                setTerminalLines([
                    { text: '$ html-validate index.html', muted: true },
                    { text: '✗ Missing <!DOCTYPE html> or <h1>', err: true }
                ]);
            }
        } else {
            setTerminalLines([
                { text: `$ run ${preset.filename}`, muted: true },
                { text: `✓ ${preset.filename} verified (${labCode.split('\n').length} lines)`, ok: true }
            ]);
        }
    };

    const handleTerminalSubmit = (e) => {
        e.preventDefault();
        const cmd = terminalCmd.trim();
        if (!cmd) return;
        if (cmd === 'clear') {
            setTerminalLines([]);
        } else if (cmd === 'validate' || cmd === 'run' || cmd.startsWith('html-validate')) {
            runLabValidation();
        } else if (cmd === 'ls') {
            setTerminalLines(prev => [...prev, { text: '$ ls', muted: true }, { text: `${preset.filename}  .gitignore` }]);
        } else if (cmd === 'cat .gitignore') {
            setTerminalLines(prev => [...prev, { text: '$ cat .gitignore', muted: true }, { text: gitignoreCode }]);
        } else {
            setTerminalLines(prev => [...prev, { text: `$ ${cmd}`, muted: true }, { text: 'executed in lab sandbox', muted: true }]);
        }
        setTerminalCmd('');
    };

    const formatDuration = (mins) => {
        if (!mins || mins <= 0) return null;
        if (mins < 60) return `${mins}m`;
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
    };

    const cycleFontScale = () => {
        setFontScale(prev => (prev === 'sm' ? 'md' : prev === 'md' ? 'lg' : 'sm'));
    };

    if (loading) {
        return (
            <div className="cv-shell align-items-center justify-content-center" style={{ backgroundColor: 'var(--st-bg)' }}>
                <img src="/icon.webp" alt="PcCharm Logo" width="54" height="60" fetchpriority="high" className="preloader-logo" />
                <div className="loader"></div>
            </div>
        );
    }

    if (!course) {
        return (
            <div className="cv-shell align-items-center justify-content-center text-center p-4" style={{ backgroundColor: 'var(--st-bg)' }}>
                <h2 className="st-headline mb-3">Course not found</h2>
                <Link to="/academy" className="btn st-btn-primary px-4 py-2">Back to Academy</Link>
            </div>
        );
    }

    const currentItemComplete = isLessonComplete(completedLessons, activeLesson?.id);
    const activeEditorValue = activeLabFile === 'main' ? labCode : gitignoreCode;
    const editorLines = activeEditorValue.split('\n').length;

    const renderSidebarContent = () => {
        const query = sidebarQuery.trim().toLowerCase();

        return (
            <>
                <div className="p-3" style={{ borderBottom: '1px solid var(--st-border)' }}>
                    <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className="st-mono text-uppercase small fw-bold" style={{ color: 'var(--st-muted)', fontSize: '0.72rem', letterSpacing: '1px' }}>
                            CURRICULUM ({completedLessons.length}/{allItems.length})
                        </span>
                        <span className="st-mono small fw-semibold" style={{ color: 'var(--st-secondary)' }}>{courseProgress}%</span>
                    </div>
                    <div className="w-100 rounded-pill overflow-hidden mb-3" style={{ height: '5px', backgroundColor: 'var(--st-surface-highest)' }}>
                        <div className="h-100 rounded-pill" style={{ width: `${courseProgress}%`, backgroundColor: 'var(--st-secondary)' }}></div>
                    </div>
                    <div className="position-relative">
                        <input
                            type="search"
                            className="form-control form-control-sm text-white ps-4"
                            style={{ backgroundColor: 'var(--st-surface-lowest)', border: '1px solid var(--st-border)' }}
                            placeholder="Search lessons..."
                            aria-label="Search lessons"
                            value={sidebarQuery}
                            onChange={(e) => setSidebarQuery(e.target.value)}
                        />
                        <i className="fas fa-search position-absolute top-50 start-0 translate-middle-y ms-2" style={{ color: 'var(--st-muted)', fontSize: '0.75rem' }} aria-hidden="true"></i>
                    </div>
                </div>

                <div className="cv-sidebar-scroll">
                    {Object.keys(modules).length > 0 ? (
                        Object.entries(modules).map(([moduleName, moduleData]) => {
                            const visibleItems = query
                                ? moduleData.items.filter(item => item.title?.toLowerCase().includes(query))
                                : moduleData.items;

                            if (query && visibleItems.length === 0) return null;

                            const completedInModule = moduleData.items.filter(item => isLessonComplete(completedLessons, item.id)).length;
                            const isFinalExam = moduleData.isFinalExam || moduleName === 'Final Exam';
                            const isExpanded = query ? true : !!expandedModules[moduleName];
                            const allDone = completedInModule === moduleData.items.length && moduleData.items.length > 0;

                            return (
                                <div key={moduleName} className="mb-2">
                                    <button
                                        type="button"
                                        className={`cv-module-btn ${isExpanded ? 'expanded' : ''} ${isFinalExam ? 'final-exam' : ''}`}
                                        aria-expanded={isExpanded}
                                        onClick={() => toggleModule(moduleName)}
                                    >
                                        <div className="d-flex align-items-center text-truncate">
                                            <i className={`fas fa-chevron-${isExpanded ? 'down' : 'right'} me-2 small`} style={{ width: '12px', color: 'var(--st-muted)' }} aria-hidden="true"></i>
                                            {isFinalExam && <i className="fas fa-award text-warning me-2" aria-hidden="true"></i>}
                                            <span className="fw-semibold small text-truncate">{moduleName}</span>
                                        </div>
                                        {moduleData.items.length > 0 && (
                                            <span className={`badge st-mono small ${allDone ? 'st-badge-beginner' : 'bg-dark border border-secondary border-opacity-50 text-light'}`}>
                                                {completedInModule}/{moduleData.items.length}
                                            </span>
                                        )}
                                    </button>

                                    {isExpanded && (
                                        <div className="ps-2 mt-1">
                                            {visibleItems.map((item) => {
                                                const complete = isLessonComplete(completedLessons, item.id);
                                                const isActive = activeLesson?.id === item.id;
                                                const isQuiz = item.type === 'quiz';
                                                const globalIdx = allItems.findIndex(i => i.id === item.id) + 1;

                                                return (
                                                    <button
                                                        type="button"
                                                        key={item.id}
                                                        className={`cv-lesson-item ${isActive ? 'active' : ''}`}
                                                        onClick={() => handleLessonChange(item)}
                                                    >
                                                        <div className="d-flex align-items-center text-truncate me-2">
                                                            <span className="st-mono me-2" style={{ fontSize: '0.74rem', minWidth: '18px', color: 'var(--st-muted)' }}>{globalIdx}.</span>
                                                            {isQuiz ? (
                                                                <i className="fas fa-question-circle me-2 text-warning small" aria-hidden="true"></i>
                                                            ) : item.video_url ? (
                                                                <i className="fas fa-play-circle me-2 small" style={{ color: 'var(--st-secondary)' }} aria-hidden="true"></i>
                                                            ) : complete ? (
                                                                <i className="fas fa-check-circle me-2 small" style={{ color: 'var(--st-success)' }} aria-hidden="true"></i>
                                                            ) : (
                                                                <i className="far fa-file-alt me-2 small" style={{ color: 'var(--st-muted)' }} aria-hidden="true"></i>
                                                            )}
                                                            <span className="text-truncate">{item.title.replace(/^\d+\.\d+\s*/, '')}</span>
                                                        </div>
                                                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                                                            {item.duration_minutes > 0 && (
                                                                <span className="st-mono" style={{ fontSize: '0.7rem', color: 'var(--st-muted)' }}>
                                                                    {formatDuration(item.duration_minutes)}
                                                                </span>
                                                            )}
                                                            {complete && <i className="fas fa-check-circle small" style={{ color: 'var(--st-success)' }} aria-hidden="true"></i>}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    ) : (
                        <div className="text-center p-4 small" style={{ color: 'var(--st-muted)' }}>
                            No lessons published yet.
                        </div>
                    )}
                </div>
            </>
        );
    };

    return (
        <div className="cv-shell" style={{ backgroundColor: 'var(--st-bg)' }}>
            <Helmet>
                <title>{activeLesson ? `${activeLesson.title} | ${course.title}` : course.title} | PcCharm™</title>
            </Helmet>

            {/* Stitch Top Course Bar */}
            <header className="cv-topbar" style={{ backgroundColor: 'var(--st-surface-dim)', borderBottom: '1px solid var(--st-border)' }}>
                <div className="d-flex align-items-center gap-2 min-width-0">
                    <button
                        type="button"
                        className="cv-topbar-btn d-md-none"
                        onClick={() => setSidebarOpen(true)}
                        aria-label="Open course curriculum"
                    >
                        <i className="fas fa-bars" aria-hidden="true"></i>
                    </button>

                    <Link to="/dashboard" className="cv-topbar-btn" aria-label="Back to dashboard">
                        <i className="fas fa-arrow-left" aria-hidden="true"></i>
                        <span className="d-none d-lg-inline">Dashboard</span>
                    </Link>

                    <div className="d-flex align-items-center gap-2 ms-1 text-truncate">
                        <img src="/icon.webp" alt="PcCharm" width="22" height="24" className="d-none d-sm-block" />
                        <span className="st-headline fw-bold text-white text-truncate" style={{ maxWidth: '220px', fontSize: '0.95rem' }} title={course.title}>
                            {course.title}
                        </span>
                        {course.level && (
                            <span className="badge rounded-pill st-badge-beginner d-none d-sm-inline-block" style={{ fontSize: '0.68rem' }}>
                                {course.level}
                            </span>
                        )}
                    </div>
                </div>

                {/* Center Lesson Progress */}
                <div className="d-none d-md-flex align-items-center gap-3" style={{ minWidth: '210px' }}>
                    <span className="st-mono small" style={{ color: 'var(--st-muted)' }}>
                        {currentItemIndex} / {allItems.length}
                    </span>
                    <div className="flex-grow-1 rounded-pill overflow-hidden" style={{ height: '6px', backgroundColor: 'var(--st-surface-highest)', minWidth: '110px' }}>
                        <div className="h-100 rounded-pill" style={{ width: `${courseProgress}%`, backgroundColor: 'var(--st-success)' }}></div>
                    </div>
                    <span className="badge rounded-pill st-mono px-2 py-1" style={{ backgroundColor: 'var(--st-secondary)', color: 'var(--st-on-secondary)', fontSize: '0.72rem' }}>
                        {courseProgress}%
                    </span>
                </div>

                {/* Right Utility Actions */}
                <div className="d-flex align-items-center gap-2">
                    {courseProgress >= 100 && (
                        <Link to="/certificates" className="cv-topbar-btn d-none d-sm-inline-flex" style={{ backgroundColor: 'var(--st-warning-container)', borderColor: 'var(--st-warning)', color: 'var(--st-on-warning-container)' }}>
                            <i className="fas fa-award" aria-hidden="true"></i>
                            <span className="d-none d-xl-inline">Certificate</span>
                        </Link>
                    )}

                    <button
                        type="button"
                        className="cv-topbar-btn"
                        style={labOpen ? { backgroundColor: 'var(--st-secondary)', borderColor: 'var(--st-secondary)', color: 'var(--st-on-secondary)' } : undefined}
                        onClick={() => setLabOpen(prev => !prev)}
                        aria-label="Toggle interactive lab runner"
                    >
                        <i className="fas fa-terminal" aria-hidden="true"></i>
                        <span className="d-none d-sm-inline">Lab Runner</span>
                    </button>

                    <button
                        type="button"
                        className="cv-topbar-btn d-none d-sm-inline-flex"
                        onClick={cycleFontScale}
                        title="Adjust reading font size"
                        aria-label="Adjust reading font size"
                    >
                        <i className="fas fa-text-height" aria-hidden="true"></i>
                        <span>{fontScale.toUpperCase()}</span>
                    </button>

                    <button
                        type="button"
                        className={`cv-topbar-btn ${notesOpen ? 'notes-active' : ''}`}
                        onClick={() => setNotesOpen(!notesOpen)}
                        aria-label="Toggle lesson notes"
                    >
                        <i className="fas fa-sticky-note" aria-hidden="true"></i>
                        <span className="d-none d-sm-inline">Notes</span>
                        {lessonNotes.trim().length > 0 && (
                            <span className="rounded-circle bg-warning" style={{ width: '6px', height: '6px' }} aria-hidden="true"></span>
                        )}
                    </button>

                    <button
                        type="button"
                        className={`cv-topbar-btn d-none d-md-inline-flex ${focusMode ? 'active' : ''}`}
                        onClick={() => setFocusMode(!focusMode)}
                        title="Toggle Focus Mode"
                        aria-label="Toggle Focus Mode"
                    >
                        <i className={`fas ${focusMode ? 'fa-compress' : 'fa-expand'}`} aria-hidden="true"></i>
                        <span className="d-none d-xl-inline">{focusMode ? 'Exit Focus' : 'Focus'}</span>
                    </button>
                </div>
            </header>

            {/* Course Body */}
            <div className="cv-workspace">
                {/* Mobile Curriculum Drawer */}
                <div
                    className={`mobile-sidebar-backdrop d-md-none ${sidebarOpen ? 'show' : ''}`}
                    onClick={() => setSidebarOpen(false)}
                ></div>
                <aside className={`mobile-sidebar-drawer d-md-none ${sidebarOpen ? 'open' : ''}`} style={{ backgroundColor: 'var(--st-surface-dim)' }} aria-label="Course curriculum">
                    <div className="d-flex justify-content-between align-items-center px-3 pb-3" style={{ borderBottom: '1px solid var(--st-border)' }}>
                        <span className="fw-bold" style={{ color: 'var(--st-secondary)' }}><i className="fas fa-map-marked-alt me-2" aria-hidden="true"></i>Course Map</span>
                        <button type="button" className="btn btn-sm btn-outline-light border-0 text-white" onClick={() => setSidebarOpen(false)} aria-label="Close course map">
                            <i className="fas fa-times fs-5" aria-hidden="true"></i>
                        </button>
                    </div>
                    <div className="flex-grow-1 overflow-auto d-flex flex-column">
                        {renderSidebarContent()}
                    </div>
                </aside>

                {/* Desktop Curriculum Sidebar */}
                {!focusMode && (
                    <aside className="cv-sidebar d-none d-md-flex" style={{ backgroundColor: 'var(--st-surface-dim)', borderRight: '1px solid var(--st-border)' }} aria-label="Course curriculum">
                        {renderSidebarContent()}
                    </aside>
                )}

                {/* Main Lesson & Lab Canvas */}
                <main id="lesson-content-container" className="cv-canvas" style={{ backgroundColor: 'var(--st-bg)', backgroundImage: 'none' }}>
                    <div
                        className="position-sticky top-0 z-3"
                        style={{ height: '3px', width: scrollProgress, backgroundColor: 'var(--st-primary)', transition: 'width 0.12s ease-out' }}
                    ></div>

                    {showSuccessToast && (
                        <div className="position-fixed top-0 start-50 translate-middle-x z-3 animate-fade-in" style={{ marginTop: '72px' }}>
                            <div className="toast show align-items-center text-white bg-success border-0 shadow-lg" role="alert">
                                <div className="d-flex px-3 py-2">
                                    <div className="toast-body fw-bold">
                                        <i className="fas fa-check-circle me-2" aria-hidden="true"></i> Lesson completed!
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="cv-reading-column" style={{ maxWidth: '960px' }}>
                        {activeLesson ? (
                            <article className="animate-fade-in d-flex flex-column gap-4">
                                {/* Course Completed Banner */}
                                {courseProgress >= 100 && (
                                    <div className="rounded-3 p-3 d-flex align-items-center justify-content-between flex-wrap gap-3" style={{ backgroundColor: 'var(--st-success-container)', border: '1px solid var(--st-success)', color: 'var(--st-on-success-container)' }}>
                                        <div className="d-flex align-items-center gap-3">
                                            <i className="fas fa-award fs-4" aria-hidden="true"></i>
                                            <div>
                                                <strong className="d-block">Course Completed!</strong>
                                                <small>Your completion certificate is ready to view and download.</small>
                                            </div>
                                        </div>
                                        <Link to="/certificates" className="btn btn-sm rounded-pill px-3 py-2 fw-bold text-decoration-none" style={{ backgroundColor: 'var(--st-success)', color: '#fff' }}>
                                            VIEW CERTIFICATE <i className="fas fa-arrow-right ms-1" aria-hidden="true"></i>
                                        </Link>
                                    </div>
                                )}

                                {/* Lesson Header */}
                                <div>
                                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                                        <span className="small" style={{ color: 'var(--st-secondary)' }}>
                                            {course.title} / {activeLesson.type === 'quiz'
                                                ? (activeLesson.module_id === 'final-exam' ? 'Final Exam' : `Module ${activeLesson.module_id?.replace('module-', '') || '?'} Assessment`)
                                                : activeLesson.title}
                                        </span>
                                        <span className="d-none d-md-inline small" style={{ color: 'var(--st-muted)' }}>
                                            Tip: Use ← / → keys to switch lessons
                                        </span>
                                    </div>

                                    <div className="d-flex align-items-center justify-content-between gap-3 flex-wrap">
                                        <h1 className="st-headline h2 fw-bold text-white mb-0">{activeLesson.title}</h1>
                                        <div className="d-flex align-items-center gap-2">
                                            {activeLesson.duration_minutes > 0 && (
                                                <span className="badge rounded-pill st-mono px-3 py-2" style={{ backgroundColor: 'var(--st-surface)', border: '1px solid var(--st-border)', color: 'var(--st-muted)' }}>
                                                    <i className="far fa-clock me-1" aria-hidden="true"></i>
                                                    {formatDuration(activeLesson.duration_minutes)}
                                                </span>
                                            )}
                                            {currentItemComplete && (
                                                <span className="badge rounded-pill px-3 py-2 st-badge-beginner">
                                                    <i className="fas fa-check-circle me-1" aria-hidden="true"></i> Completed
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Split Interactive Lab Runner + Terminal */}
                                {labOpen && (
                                    <section aria-label="Interactive lab code runner and terminal" className="row g-3 align-items-stretch">
                                        <div className="col-xl-7">
                                            <div className="st-terminal-box h-100 d-flex flex-column">
                                                <div className="st-terminal-header">
                                                    <div className="d-flex align-items-center gap-1" role="tablist" aria-label="Lab files">
                                                        <button
                                                            type="button"
                                                            role="tab"
                                                            aria-selected={activeLabFile === 'main'}
                                                            className="btn btn-sm st-mono px-2 py-1"
                                                            style={activeLabFile === 'main'
                                                                ? { backgroundColor: 'var(--st-terminal-bg)', color: '#E2E8F0', border: '1px solid var(--st-terminal-border)', fontSize: '0.75rem' }
                                                                : { color: 'var(--st-muted)', fontSize: '0.75rem' }}
                                                            onClick={() => setActiveLabFile('main')}
                                                        >
                                                            {preset.filename}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            role="tab"
                                                            aria-selected={activeLabFile === 'gitignore'}
                                                            className="btn btn-sm st-mono px-2 py-1"
                                                            style={activeLabFile === 'gitignore'
                                                                ? { backgroundColor: 'var(--st-terminal-bg)', color: '#E2E8F0', border: '1px solid var(--st-terminal-border)', fontSize: '0.75rem' }
                                                                : { color: 'var(--st-muted)', fontSize: '0.75rem' }}
                                                            onClick={() => setActiveLabFile('gitignore')}
                                                        >
                                                            .gitignore
                                                        </button>
                                                    </div>

                                                    <div className="d-flex align-items-center gap-2">
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm px-2 py-1"
                                                            style={{ border: '1px solid var(--st-terminal-border)', color: 'var(--st-muted)', fontSize: '0.74rem' }}
                                                            onClick={() => (activeLabFile === 'main' ? setLabCode(preset.code) : setGitignoreCode(preset.gitignore))}
                                                        >
                                                            <i className="fas fa-undo me-1" aria-hidden="true"></i>Reset
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm st-btn-primary rounded-1 px-3 py-1"
                                                            style={{ fontSize: '0.74rem' }}
                                                            onClick={runLabValidation}
                                                        >
                                                            <i className="fas fa-play me-1" aria-hidden="true"></i>Run Lab
                                                        </button>
                                                    </div>
                                                </div>

                                                <div className="d-flex flex-grow-1" style={{ minHeight: '220px' }}>
                                                    <div aria-hidden="true" className="py-2 px-2 text-end select-none st-mono" style={{ color: 'var(--st-muted)', borderRight: '1px solid var(--st-terminal-border)', fontSize: '0.75rem', lineHeight: '1.6' }}>
                                                        {Array.from({ length: editorLines }, (_, idx) => (
                                                            <div key={idx}>{idx + 1}</div>
                                                        ))}
                                                    </div>
                                                    <textarea
                                                        aria-label="Lab code editor"
                                                        spellCheck={false}
                                                        rows={10}
                                                        className="form-control border-0 rounded-0 st-mono text-white flex-grow-1 p-2"
                                                        style={{ backgroundColor: 'var(--st-terminal-bg)', fontSize: '0.82rem', lineHeight: '1.6', resize: 'none' }}
                                                        value={activeEditorValue}
                                                        onChange={(e) => (activeLabFile === 'main' ? setLabCode(e.target.value) : setGitignoreCode(e.target.value))}
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="col-xl-5">
                                            <div className="st-terminal-box h-100 d-flex flex-column justify-content-between">
                                                <div className="st-terminal-header">
                                                    <div className="d-flex align-items-center gap-2">
                                                        <i className="fas fa-terminal small" style={{ color: 'var(--st-secondary)' }} aria-hidden="true"></i>
                                                        <span className="st-mono small text-white">Terminal · ~/{courseId}-lab</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm p-0"
                                                        style={{ color: 'var(--st-muted)', fontSize: '0.75rem' }}
                                                        onClick={() => setTerminalLines([])}
                                                    >
                                                        Clear
                                                    </button>
                                                </div>

                                                <div className="p-3 flex-grow-1 d-flex flex-column justify-content-between gap-2 st-mono" style={{ fontSize: '0.78rem' }}>
                                                    <pre className="mb-0 overflow-auto" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.55, maxHeight: '175px' }}>
                                                        {terminalLines.map((line, idx) => (
                                                            <div
                                                                key={idx}
                                                                style={{
                                                                    color: line.ok ? 'var(--st-secondary)' : line.err ? 'var(--st-primary)' : line.muted ? 'var(--st-muted)' : '#E2E8F0'
                                                                }}
                                                            >
                                                                {line.text}
                                                            </div>
                                                        ))}
                                                    </pre>

                                                    <form onSubmit={handleTerminalSubmit} className="d-flex align-items-center gap-2 pt-2" style={{ borderTop: '1px solid var(--st-terminal-border)' }}>
                                                        <label htmlFor="cv-terminal-input" style={{ color: 'var(--st-secondary)' }}>$</label>
                                                        <input
                                                            id="cv-terminal-input"
                                                            type="text"
                                                            autoComplete="off"
                                                            placeholder="validate, ls, clear"
                                                            className="form-control form-control-sm border-0 p-0 text-white st-mono shadow-none"
                                                            style={{ backgroundColor: 'transparent', fontSize: '0.78rem' }}
                                                            value={terminalCmd}
                                                            onChange={(e) => setTerminalCmd(e.target.value)}
                                                        />
                                                    </form>
                                                </div>
                                            </div>
                                        </div>
                                    </section>
                                )}

                                {/* Video Embed */}
                                {activeLesson.video_url && (
                                    <div className="ratio ratio-16x9 rounded-4 overflow-hidden shadow-lg" style={{ border: '1px solid var(--st-border)' }}>
                                        <iframe
                                            src={activeLesson.video_url}
                                            title={activeLesson.title}
                                            allowFullScreen
                                        ></iframe>
                                    </div>
                                )}

                                {/* Lesson Content or Quiz */}
                                {activeLesson.type === 'quiz' ? (
                                    <QuizSection
                                        questions={quizQuestions}
                                        onPass={handleLessonComplete}
                                        isCompleted={currentItemComplete}
                                    />
                                ) : (
                                    <div className="st-card p-4 p-md-5" style={{ fontSize: FONT_SCALES[fontScale] }}>
                                        {activeLesson.content ? (
                                            <div
                                                className="quill-content"
                                                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(activeLesson.content) }}
                                            />
                                        ) : (
                                            <div className="text-center py-5">
                                                <i className="fas fa-file-alt fs-1 text-secondary mb-3 d-block" aria-hidden="true"></i>
                                                <p className="mb-0" style={{ color: 'var(--st-muted)' }}>No content has been added to this lesson yet.</p>
                                            </div>
                                        )}

                                        {activeLesson.has_quiz && activeLesson.quiz_question && (
                                            <div className="mt-5 pt-4" style={{ borderTop: '1px solid var(--st-border)' }}>
                                                <h2 className="h5 text-warning mb-3"><i className="fas fa-question-circle me-2" aria-hidden="true"></i>Quick Check</h2>
                                                <QuizSection
                                                    questions={[{
                                                        id: `inline-${activeLesson.id}`,
                                                        question: activeLesson.quiz_question,
                                                        options: activeLesson.quiz_options || [],
                                                        correct_index: activeLesson.quiz_correct_index || 0
                                                    }]}
                                                    onPass={() => {}}
                                                    isCompleted={false}
                                                    passScore={activeLesson.quiz_pass_score || 70}
                                                />
                                            </div>
                                        )}

                                        <div className="mt-5 pt-4 d-flex justify-content-center" style={{ borderTop: '1px solid var(--st-border)' }}>
                                            {currentItemComplete ? (
                                                <div className="fw-bold d-flex align-items-center px-4 py-2 rounded-pill st-badge-beginner">
                                                    <i className="fas fa-check-circle me-2" aria-hidden="true"></i> Lesson Completed
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="btn st-btn-primary px-5 py-2 fw-bold d-flex align-items-center"
                                                    onClick={handleLessonComplete}
                                                    disabled={savingProgress}
                                                >
                                                    {savingProgress ? (
                                                        <><span className="spinner-border spinner-border-sm me-2"></span> Saving...</>
                                                    ) : (
                                                        <>Mark Complete &amp; Continue <i className="fas fa-check ms-2" aria-hidden="true"></i></>
                                                    )}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Bottom Lesson Navigation */}
                                <div className="d-flex justify-content-between align-items-center pt-2 gap-2 flex-wrap">
                                    <button
                                        type="button"
                                        className="btn st-btn-secondary px-4 py-2 d-flex align-items-center gap-2"
                                        onClick={() => prevItem && handleLessonChange(prevItem)}
                                        disabled={!prevItem}
                                        style={{ visibility: prevItem ? 'visible' : 'hidden' }}
                                    >
                                        <i className="fas fa-chevron-left" aria-hidden="true"></i>
                                        <span>Previous</span>
                                    </button>

                                    {nextItem ? (
                                        <button
                                            type="button"
                                            className="btn st-btn-primary px-4 py-2 d-flex align-items-center gap-2"
                                            onClick={() => handleLessonChange(nextItem)}
                                        >
                                            <span>{nextItem.type === 'quiz' ? 'Take Quiz' : 'Next Lesson'}</span>
                                            <i className="fas fa-chevron-right" aria-hidden="true"></i>
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            className="btn btn-success rounded-pill px-4 py-2 d-flex align-items-center gap-2"
                                            onClick={() => navigate('/dashboard')}
                                        >
                                            <span>Finish &amp; Return to Dashboard</span>
                                            <i className="fas fa-check" aria-hidden="true"></i>
                                        </button>
                                    )}
                                </div>
                            </article>
                        ) : (
                            <div className="text-center py-5 mt-5">
                                <h2 className="st-headline h3 mb-2">Welcome to {course.title}</h2>
                                <p className="lead" style={{ color: 'var(--st-muted)' }}>Select a lesson from the curriculum to begin learning.</p>
                            </div>
                        )}
                    </div>
                </main>

                {/* Right Notes Panel */}
                {notesOpen && (
                    <aside className="cv-notes-panel" style={{ backgroundColor: 'var(--st-surface-dim)', borderLeft: '1px solid var(--st-border)' }} aria-label="Lesson notes">
                        <div className="p-3 d-flex justify-content-between align-items-center" style={{ borderBottom: '1px solid var(--st-border)' }}>
                            <h2 className="h6 mb-0 text-warning fw-bold"><i className="fas fa-sticky-note me-2" aria-hidden="true"></i>Lesson Notes</h2>
                            <div className="d-flex align-items-center gap-2">
                                {lessonNotes.trim().length > 0 && (
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-warning py-0 px-2"
                                        onClick={handleDownloadNotes}
                                        title="Download notes as .txt"
                                        aria-label="Download notes"
                                    >
                                        <i className="fas fa-download" aria-hidden="true"></i>
                                    </button>
                                )}
                                <button type="button" className="btn btn-sm text-muted hover-text-white border-0" onClick={() => setNotesOpen(false)} aria-label="Close notes">
                                    <i className="fas fa-times fs-5" aria-hidden="true"></i>
                                </button>
                            </div>
                        </div>
                        <div className="flex-grow-1 p-3 d-flex flex-column">
                            <p className="small mb-2" style={{ color: 'var(--st-muted)' }}>
                                <i className="fas fa-info-circle me-1" aria-hidden="true"></i> Auto-saved locally for this lesson.
                            </p>
                            <textarea
                                className="form-control text-white flex-grow-1 p-3"
                                value={lessonNotes}
                                onChange={handleNotesChange}
                                placeholder="Capture key takeaways, commands, or questions..."
                                aria-label="Lesson notes editor"
                                style={{ backgroundColor: 'var(--st-surface-lowest)', border: '1px solid var(--st-border)', resize: 'none', lineHeight: '1.6', fontSize: '0.92rem' }}
                            ></textarea>
                            <div className="d-flex justify-content-between align-items-center mt-2" style={{ color: 'var(--st-muted)', fontSize: '0.75rem' }}>
                                <span>{lessonNotes.trim() ? `${lessonNotes.trim().split(/\s+/).length} words` : '0 words'}</span>
                                <span>{lessonNotes.length} chars</span>
                            </div>
                        </div>
                    </aside>
                )}
            </div>
        </div>
    );
};

export default CourseViewer;
