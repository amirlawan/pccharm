import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../lib/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import CourseCard from '../components/CourseCard';
import { coursesData } from '../data/courses';
import { unenrollUser } from '../lib/enrollmentService';
import confetti from 'canvas-confetti';
import { Chart as ChartJS, ArcElement, Tooltip as ChartTooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, ChartTooltip, Legend);

const AVATAR_OPTIONS = [
    { name: 'Cyberpunk Coder', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=cyberpunk' },
    { name: 'Code Wizard', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=programmer' },
    { name: 'Pixel Hacker', url: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=wizard' },
    { name: 'Terminal Bot', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=hacker' },
    { name: 'System Architect', url: 'https://api.dicebear.com/7.x/avataaars/svg?seed=architect' },
    { name: 'AI Explorer', url: 'https://api.dicebear.com/7.x/bottts/svg?seed=ai' }
];

const QUICK_LABS = [
    { id: 'python', label: 'python', tag: '3.12', color: 'var(--st-primary)' },
    { id: 'sql', label: 'sql', tag: 'pg16', color: 'var(--st-secondary)' },
    { id: 'html', label: 'html/js', tag: 'vite', color: 'var(--st-tertiary)' },
    { id: 'linux', label: 'bash', tag: 'kali', color: 'var(--st-text)' }
];

const Dashboard = () => {
    const { user, isAdmin } = useAuth();
    const navigate = useNavigate();

    const [profile, setProfile] = useState({ full_name: '', avatar_url: '' });
    const [enrolledCourses, setEnrolledCourses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [totalLessonsCompleted, setTotalLessonsCompleted] = useState(0);
    const [courseCompletedBanner, setCourseCompletedBanner] = useState(false);
    const [announcements, setAnnouncements] = useState([]);
    const [dismissedAnnouncements, setDismissedAnnouncements] = useState(() => {
        try { return JSON.parse(localStorage.getItem('dismissedAnnouncements') || '[]'); } catch { return []; }
    });

    const [levelFilter, setLevelFilter] = useState('all'); // 'all' | 'Beginner' | 'Intermediate' | 'Expert'
    const [courseToUnenroll, setCourseToUnenroll] = useState(null);
    const [isUnenrolling, setIsUnenrolling] = useState(false);

    const [notifications, setNotifications] = useState([]);
    const [notifReads, setNotifReads] = useState([]);
    const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
    const [expandedNotif, setExpandedNotif] = useState(null);
    const [notifLoading, setNotifLoading] = useState(true);
    const [notifToast, setNotifToast] = useState(null);
    const [statusBanner, setStatusBanner] = useState(null);

    const [avatarModalOpen, setAvatarModalOpen] = useState(false);
    const [updatingAvatar, setUpdatingAvatar] = useState(false);

    const [recoveryModalOpen, setRecoveryModalOpen] = useState(false);
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [updatingPassword, setUpdatingPassword] = useState(false);
    const [passwordError, setPasswordError] = useState('');

    const [activeSubTab, setActiveSubTab] = useState('learning');

    const [quests, setQuests] = useState(() => {
        try {
            const saved = localStorage.getItem('dailyQuests');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.date === new Date().toDateString()) {
                    return parsed.quests;
                }
            }
        } catch { /* ignore */ }
        return [
            { id: 'quest_check', title: 'Daily Check-in Complete', completed: true },
            { id: 'quest_lesson', title: 'Complete a Lesson Module', completed: false },
            { id: 'quest_catalog', title: 'Pass 1 Lab Terminal Check', completed: false }
        ];
    });

    useEffect(() => {
        localStorage.setItem('dailyQuests', JSON.stringify({ date: new Date().toDateString(), quests }));
    }, [quests]);

    const showStatus = (type, message) => {
        setStatusBanner({ type, message });
        setTimeout(() => setStatusBanner(null), 4000);
    };

    const timeAgo = (date) => {
        const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
        if (seconds < 60) return 'just now';
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        const days = Math.floor(hours / 24);
        if (days < 30) return `${days}d ago`;
        return new Date(date).toLocaleDateString();
    };

    const fetchNotifications = async () => {
        if (!user) return;
        setNotifLoading(true);
        try {
            const { data: notifs } = await supabase.from('notifications').select('*').order('created_at', { ascending: false });
            const { data: reads } = await supabase.from('notification_reads').select('notification_id').eq('user_id', user.id);
            setNotifications(notifs || []);
            setNotifReads((reads || []).map(r => r.notification_id));
        } catch { /* silently skip */ }
        setNotifLoading(false);
    };

    const markAsRead = async (notifId) => {
        if (notifReads.includes(notifId)) return;
        try {
            await supabase.from('notification_reads').upsert({ notification_id: notifId, user_id: user.id }, { onConflict: 'notification_id,user_id' });
            setNotifReads(prev => [...prev, notifId]);
        } catch { /* ignore */ }
    };

    const markAllAsRead = async () => {
        const unread = notifications.filter(n => !notifReads.includes(n.id));
        if (unread.length === 0) return;
        try {
            const upserts = unread.map(n => ({ notification_id: n.id, user_id: user.id }));
            await supabase.from('notification_reads').upsert(upserts, { onConflict: 'notification_id,user_id' });
            setNotifReads(notifications.map(n => n.id));
        } catch { /* ignore */ }
    };

    useEffect(() => {
        if (!user) return;

        if (sessionStorage.getItem('courseCompleted')) {
            setCourseCompletedBanner(true);
            sessionStorage.removeItem('courseCompleted');
        }

        const loadDashboard = async () => {
            const [annResult, enrollResult, notifResult, readsResult, profileResult] = await Promise.allSettled([
                supabase.from('announcements').select('*').eq('is_active', true).order('created_at', { ascending: false }),
                supabase.from('enrollments').select(`course_id, progress, completed_lessons, enrolled_at, courses (id, title, description, icon, category, category_label, level)`).eq('user_id', user.id),
                supabase.from('notifications').select('*').order('created_at', { ascending: false }),
                supabase.from('notification_reads').select('notification_id').eq('user_id', user.id),
                supabase.from('profiles').select('full_name, avatar_url').eq('id', user.id).single()
            ]);

            if (annResult.status === 'fulfilled' && !annResult.value.error) {
                setAnnouncements(annResult.value.data || []);
            }

            if (profileResult.status === 'fulfilled' && !profileResult.value.error && profileResult.value.data) {
                setProfile({
                    full_name: profileResult.value.data.full_name || user.user_metadata?.full_name || 'Developer',
                    avatar_url: profileResult.value.data.avatar_url || user.user_metadata?.avatar_url || ''
                });
            } else {
                setProfile({
                    full_name: user.user_metadata?.full_name || 'Developer',
                    avatar_url: user.user_metadata?.avatar_url || ''
                });
            }

            if (enrollResult.status === 'fulfilled' && !enrollResult.value.error) {
                const data = enrollResult.value.data || [];
                const formattedDetails = data.map(item => ({
                    ...item.courses,
                    progress: item.progress || 0,
                    completed_lessons: item.completed_lessons || [],
                    enrolled_at: item.enrolled_at
                }));

                const total = data.reduce((acc, item) => acc + (item.completed_lessons?.length || 0), 0);
                setTotalLessonsCompleted(total);

                const courseIds = formattedDetails.map(c => c.id);
                let lessonsMap = {};
                if (courseIds.length > 0) {
                    const { data: allLessons } = await supabase
                        .from('lessons')
                        .select('id, title, course_id, order')
                        .in('course_id', courseIds)
                        .order('order', { ascending: true });

                    if (allLessons) {
                        allLessons.forEach(l => {
                            if (!lessonsMap[l.course_id]) lessonsMap[l.course_id] = [];
                            lessonsMap[l.course_id].push(l);
                        });
                    }
                }

                const updatedCourses = formattedDetails.map(course => {
                    const courseLessons = lessonsMap[course.id] || [];
                    const nextLesson = courseLessons.find(l => !course.completed_lessons.includes(l.id));
                    return {
                        ...course,
                        nextLessonTitle: nextLesson ? nextLesson.title : (course.progress >= 100 ? 'All modules completed!' : 'No lessons available'),
                        nextLessonId: nextLesson ? nextLesson.id : null
                    };
                });

                setEnrolledCourses(updatedCourses);
            }

            if (notifResult.status === 'fulfilled' && !notifResult.value.error) {
                setNotifications(notifResult.value.data || []);
            }
            if (readsResult.status === 'fulfilled' && !readsResult.value.error) {
                setNotifReads((readsResult.value.data || []).map(r => r.notification_id));
            }

            setLoading(false);
            setNotifLoading(false);
        };

        loadDashboard();
    }, [user]);

    useEffect(() => {
        if (!user) return;
        const channel = supabase.channel('user-notifications')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
                const newNotif = payload.new;
                if (newNotif.target_type === 'all' || (newNotif.target_type === 'specific' && newNotif.target_value === user.id)) {
                    setNotifications(prev => [newNotif, ...prev]);
                    setNotifToast(newNotif.title);
                    setTimeout(() => setNotifToast(null), 4000);
                } else {
                    fetchNotifications();
                }
            })
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [user]);

    useEffect(() => {
        if (user && sessionStorage.getItem('isPasswordRecovery') === 'true') {
            setRecoveryModalOpen(true);
        }
    }, [user]);

    useEffect(() => {
        const handleEsc = (e) => { if (e.key === 'Escape') setNotifDrawerOpen(false); };
        window.addEventListener('keydown', handleEsc);
        return () => window.removeEventListener('keydown', handleEsc);
    }, []);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        navigate('/');
    };

    const confirmUnenroll = async () => {
        if (!courseToUnenroll) return;
        setIsUnenrolling(true);
        const { error } = await unenrollUser(courseToUnenroll.id, user.id);
        if (error) {
            showStatus('error', `Failed to unenroll: ${error.message}`);
        } else {
            setEnrolledCourses(prev => prev.filter(c => c.id !== courseToUnenroll.id));
            showStatus('success', `Unenrolled from ${courseToUnenroll.title}.`);
        }
        setIsUnenrolling(false);
        setCourseToUnenroll(null);
    };

    const handleToggleQuest = (questId) => {
        setQuests(prev => prev.map(q => {
            if (q.id === questId) {
                const nextState = !q.completed;
                if (nextState) {
                    confetti({
                        particleCount: 80,
                        spread: 60,
                        origin: { y: 0.8 },
                        colors: ['#FF8C5A', '#22D3EE', '#FDE68A']
                    });
                }
                return { ...q, completed: nextState };
            }
            return q;
        }));
    };

    const handleSelectAvatar = async (avatarUrl) => {
        if (!user) return;
        setUpdatingAvatar(true);
        try {
            const { error: authError } = await supabase.auth.updateUser({ data: { avatar_url: avatarUrl } });
            const { error: profileError } = await supabase.from('profiles').update({ avatar_url: avatarUrl }).eq('id', user.id);

            if (!authError && !profileError) {
                setProfile(prev => ({ ...prev, avatar_url: avatarUrl }));
                setAvatarModalOpen(false);
                confetti({ particleCount: 50, spread: 50, origin: { y: 0.6 } });
                showStatus('success', 'Avatar updated!');
            } else {
                showStatus('error', `Failed to update avatar: ${authError?.message || profileError?.message}`);
            }
        } catch (err) {
            console.error('Avatar update error:', err);
        } finally {
            setUpdatingAvatar(false);
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        if (newPassword.length < 8) {
            setPasswordError('Password must be at least 8 characters long.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordError('Passwords do not match.');
            return;
        }
        setUpdatingPassword(true);
        setPasswordError('');
        try {
            const { error } = await supabase.auth.updateUser({ password: newPassword });
            if (error) throw error;
            sessionStorage.removeItem('isPasswordRecovery');
            setRecoveryModalOpen(false);
            setNewPassword('');
            setConfirmPassword('');
            showStatus('success', 'Password updated successfully!');
        } catch (err) {
            setPasswordError(err.message);
        } finally {
            setUpdatingPassword(false);
        }
    };

    if (!user) return null;

    const completedCourses = enrolledCourses.filter(c => c.progress >= 100).length;
    const inProgressCourses = enrolledCourses.filter(c => c.progress < 100);
    const resumeCourse = inProgressCourses[0] || enrolledCourses[0] || null;
    const starterCourses = coursesData.filter(c => ['html', 'python', 'linux'].includes(c.id));
    const unreadCount = notifications.filter(n => !notifReads.includes(n.id)).length;
    const enrolledIds = new Set(enrolledCourses.map(c => c.id));

    const filteredEnrolledCourses = enrolledCourses.filter(c => {
        if (levelFilter === 'all') return true;
        const lvl = (c.level || 'Beginner').toLowerCase();
        if (levelFilter === 'Expert') return lvl === 'expert' || lvl === 'advanced';
        return lvl === levelFilter.toLowerCase();
    });

    const getLevelBadgeClass = (lvl) => {
        const val = (lvl || 'Beginner').toLowerCase();
        if (val === 'beginner') return 'st-badge-beginner';
        if (val === 'intermediate') return 'st-badge-intermediate';
        return 'st-badge-expert';
    };

    const currentXP = (totalLessonsCompleted * 10) + (completedCourses * 100);
    const level = Math.floor(currentXP / 100) + 1;
    const xpInCurrentLevel = currentXP % 100;
    const xpPercent = Math.min(xpInCurrentLevel, 100);

    const getUserRank = (lvl) => {
        if (lvl >= 10) return 'Arch-Wizard Developer';
        if (lvl >= 7) return 'Senior Code Master';
        if (lvl >= 5) return 'Fullstack Explorer';
        if (lvl >= 3) return 'Advanced Script Squire';
        return 'Code Initiate';
    };

    const categoryGroup = {};
    enrolledCourses.forEach(c => {
        const cat = c.category_label || c.category || 'Other';
        if (!categoryGroup[cat]) categoryGroup[cat] = { count: 0, total: 0 };
        categoryGroup[cat].count += 1;
        categoryGroup[cat].total += c.progress || 0;
    });

    const hasEnrolled = enrolledCourses.length > 0;
    const chartLabels = hasEnrolled ? Object.keys(categoryGroup) : ['Web Development', 'Cybersecurity', 'OS & Networking', 'AI & Data Science'];
    const chartDataValues = hasEnrolled
        ? chartLabels.map(label => Math.round(categoryGroup[label].total / categoryGroup[label].count))
        : [25, 25, 25, 25];

    const doughnutData = {
        labels: chartLabels,
        datasets: [{
            data: chartDataValues,
            backgroundColor: [
                'rgba(255, 140, 90, 0.85)',
                'rgba(34, 211, 238, 0.85)',
                'rgba(96, 165, 250, 0.85)',
                'rgba(22, 163, 74, 0.85)',
                'rgba(217, 119, 6, 0.85)'
            ],
            borderColor: '#131B2E',
            borderWidth: 2,
            hoverOffset: 6
        }]
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom',
                labels: { color: '#94A3B8', font: { family: 'Instrument Sans', size: 11 }, padding: 14 }
            },
            tooltip: {
                enabled: hasEnrolled,
                callbacks: { label: (context) => ` ${context.label}: ${context.raw}% Avg Progress` }
            }
        },
        cutout: '66%'
    };

    const achievements = [
        { id: 'badge_welcome', title: 'First Code Step', desc: 'Enrolled in your first course at PcCharm Academy.', icon: 'fas fa-door-open', unlocked: enrolledCourses.length >= 1 },
        { id: 'badge_lessons', title: 'Fast Learner', desc: 'Completed 3 or more lessons successfully.', icon: 'fas fa-bolt', unlocked: totalLessonsCompleted >= 3 },
        { id: 'badge_polymath', title: 'Polymath Squire', desc: 'Enrolled across at least 2 distinct categories.', icon: 'fas fa-brain', unlocked: new Set(enrolledCourses.map(c => c.category)).size >= 2 },
        { id: 'badge_complete', title: 'Deep Diver', desc: 'Graduated from your first PcCharm course with 100% progress.', icon: 'fas fa-award', unlocked: completedCourses >= 1 },
        { id: 'badge_expert', title: 'Code Specialist', desc: 'Completed 10 or more lessons.', icon: 'fas fa-graduation-cap', unlocked: totalLessonsCompleted >= 10 },
        { id: 'badge_admin', title: 'The Overseer', desc: 'Granted administrative keys to the realm.', icon: 'fas fa-key', unlocked: isAdmin }
    ];
    const unlockedAchievementsCount = achievements.filter(a => a.unlocked).length;
    const completedQuestsCount = quests.filter(q => q.completed).length;

    const timelineEvents = [];
    enrolledCourses.forEach(c => {
        if (c.enrolled_at) {
            timelineEvents.push({
                type: 'enroll',
                title: `Started learning ${c.title}`,
                desc: `Enrolled under ${c.category_label || c.category}`,
                date: new Date(c.enrolled_at),
                icon: c.icon || 'fas fa-book'
            });
        }
        if (c.completed_lessons && c.completed_lessons.length > 0) {
            timelineEvents.push({
                type: 'progress',
                title: `Progressed in ${c.title}`,
                desc: `Completed ${c.completed_lessons.length} lessons (${c.progress}% progress).`,
                date: new Date(c.enrolled_at),
                icon: 'fas fa-tasks'
            });
        }
        if (c.progress >= 100) {
            timelineEvents.push({
                type: 'complete',
                title: `Graduated from ${c.title}!`,
                desc: 'Completed all modules and unlocked your certificate.',
                date: new Date(c.enrolled_at),
                icon: 'fas fa-award'
            });
        }
    });
    const sortedEvents = timelineEvents.sort((a, b) => b.date - a.date).slice(0, 5);

    if (loading) {
        return (
            <section className="st-page" style={{ paddingTop: '108px', paddingBottom: '72px' }}>
                <Helmet>
                    <title>My Dashboard | PcCharm™</title>
                </Helmet>
                <div className="container">
                    <div className="st-card p-4 mb-4 skeleton-card">
                        <div className="skeleton-shimmer"></div>
                        <div className="d-flex align-items-center gap-4 flex-wrap">
                            <div className="skeleton-avatar"></div>
                            <div className="flex-grow-1">
                                <div className="skeleton-item title" style={{ width: '210px' }}></div>
                                <div className="skeleton-item short" style={{ width: '140px' }}></div>
                                <div className="skeleton-item" style={{ width: '280px', height: '10px', marginTop: '12px' }}></div>
                            </div>
                        </div>
                    </div>

                    <div className="row g-3 mb-4">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="col-6 col-lg-3">
                                <div className="st-card p-3 skeleton-card" style={{ height: '84px' }}>
                                    <div className="skeleton-shimmer"></div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="dashboard-content-area">
                        <div className="row g-4">
                            <div className="col-lg-8">
                                <div className="st-card p-4 skeleton-card" style={{ minHeight: '360px' }}>
                                    <div className="skeleton-shimmer"></div>
                                </div>
                            </div>
                            <div className="col-lg-4">
                                <div className="st-card p-4 skeleton-card" style={{ minHeight: '360px' }}>
                                    <div className="skeleton-shimmer"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className="st-page" style={{ paddingTop: '108px', paddingBottom: '72px' }}>
            <Helmet>
                <title>My Dashboard | PcCharm™</title>
                <link rel="canonical" href="https://pccharm.vercel.app/dashboard" />
            </Helmet>

            <div className="container">
                {/* Inline Status Feedback */}
                {statusBanner && (
                    <div className={`alert ${statusBanner.type === 'success' ? 'alert-success' : 'alert-danger'} d-flex align-items-center justify-content-between mb-4`} role="alert">
                        <span>
                            <i className={`fas ${statusBanner.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'} me-2`} aria-hidden="true"></i>
                            {statusBanner.message}
                        </span>
                        <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={() => setStatusBanner(null)}></button>
                    </div>
                )}

                {/* Active Announcements */}
                {announcements.filter(a => !dismissedAnnouncements.includes(a.id)).length > 0 && (
                    <div className="mb-4 d-flex flex-column gap-3">
                        {announcements.filter(a => !dismissedAnnouncements.includes(a.id)).map(ann => {
                            const typeMap = {
                                info: { bg: 'linear-gradient(135deg, rgba(13,110,253,0.15), rgba(13,110,253,0.05))', border: '#0d6efd', icon: 'fa-info-circle', badgeBg: '#0d6efd' },
                                warning: { bg: 'linear-gradient(135deg, rgba(255,193,7,0.15), rgba(255,193,7,0.05))', border: '#ffc107', icon: 'fa-exclamation-triangle', badgeBg: '#ffc107' },
                                success: { bg: 'linear-gradient(135deg, rgba(25,135,84,0.15), rgba(25,135,84,0.05))', border: '#198754', icon: 'fa-check-circle', badgeBg: '#198754' },
                                danger: { bg: 'linear-gradient(135deg, rgba(220,53,69,0.15), rgba(220,53,69,0.05))', border: '#dc3545', icon: 'fa-exclamation-circle', badgeBg: '#dc3545' },
                            };
                            const t = typeMap[ann.type] || typeMap.info;
                            return (
                                <div key={ann.id} className="position-relative rounded-4 p-4 shadow-sm" style={{
                                    background: t.bg,
                                    border: `1px solid ${t.border}33`,
                                    borderLeft: `4px solid ${t.border}`,
                                }}>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-light border-0 position-absolute top-0 end-0 m-2 opacity-75"
                                        aria-label="Dismiss announcement"
                                        onClick={() => {
                                            const updated = [...dismissedAnnouncements, ann.id];
                                            setDismissedAnnouncements(updated);
                                            localStorage.setItem('dismissedAnnouncements', JSON.stringify(updated));
                                        }}
                                    >
                                        <i className="fas fa-times" aria-hidden="true"></i>
                                    </button>
                                    <div className="d-flex align-items-start gap-3">
                                        <div className="flex-shrink-0 d-flex align-items-center justify-content-center rounded-circle" style={{
                                            width: '44px', height: '44px', background: `${t.border}25`, color: t.border, fontSize: '1.2rem'
                                        }}>
                                            <i className={`fas ${t.icon}`} aria-hidden="true"></i>
                                        </div>
                                        <div className="flex-grow-1">
                                            <div className="d-flex align-items-center gap-2 mb-1">
                                                <span className="badge rounded-pill text-white" style={{ background: t.badgeBg, fontSize: '0.68rem' }}>{(ann.type || 'info').toUpperCase()}</span>
                                                <small className="text-muted">{new Date(ann.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</small>
                                            </div>
                                            <h2 className="h6 text-white mb-1 fw-bold">{ann.title}</h2>
                                            <p className="mb-0 text-light small" style={{ opacity: 0.88, lineHeight: 1.5 }}>{ann.body}</p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {courseCompletedBanner && (
                    <div className="alert alert-success alert-dismissible fade show text-center border-0 shadow-sm mb-4" role="alert" style={{ backgroundColor: 'var(--st-success-container)', color: 'var(--st-on-success-container)' }}>
                        <i className="fas fa-award me-2" aria-hidden="true"></i>
                        <strong>Congratulations!</strong> You have successfully completed your course.
                        <button type="button" className="btn-close btn-close-white" onClick={() => setCourseCompletedBanner(false)} aria-label="Close"></button>
                    </div>
                )}

                {/* Stitch Hero Profile Card */}
                <div className="st-card p-4 mb-4">
                    <div className="row align-items-center g-4">
                        <div className="col-auto mx-auto mx-md-0">
                            <div className="avatar-badge-wrapper" onClick={() => setAvatarModalOpen(true)} title="Change Custom Avatar" role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setAvatarModalOpen(true)}>
                                {profile.avatar_url ? (
                                    <img
                                        src={profile.avatar_url}
                                        alt={profile.full_name}
                                        width="84"
                                        height="84"
                                        style={{ width: '84px', height: '84px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--st-primary)' }}
                                    />
                                ) : (
                                    <div style={{
                                        width: '84px', height: '84px', backgroundColor: 'var(--st-primary)', color: 'var(--st-on-primary)',
                                        borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem'
                                    }}>
                                        <i className="fas fa-user" aria-hidden="true"></i>
                                    </div>
                                )}
                                <div className="avatar-edit-overlay">
                                    <i className="fas fa-camera" aria-hidden="true"></i>
                                </div>
                            </div>
                        </div>

                        <div className="col-md text-center text-md-start">
                            <h1 className="st-headline h3 fw-bold text-white mb-2">{profile.full_name}</h1>
                            <div className="d-flex flex-wrap align-items-center justify-content-center justify-content-md-start gap-2 mb-2">
                                <span className="badge rounded-pill px-2.5 py-1 st-mono fw-bold" style={{ backgroundColor: 'var(--st-warning)', color: '#2A2A2A', fontSize: '0.72rem' }}>
                                    LEVEL {level}
                                </span>
                                <span className="badge rounded-pill px-2.5 py-1 fw-bold" style={{ backgroundColor: 'var(--st-secondary)', color: 'var(--st-on-secondary)', fontSize: '0.72rem' }}>
                                    {getUserRank(level).toUpperCase()}
                                </span>
                            </div>
                            <p className="small mb-2" style={{ color: 'var(--st-muted)' }}>
                                Keep your momentum going — earn 10 XP per lesson and 100 XP per completed course.
                            </p>

                            <div className="d-flex align-items-center justify-content-center justify-content-md-start gap-3">
                                <div className="flex-grow-1 rounded-pill overflow-hidden" style={{ maxWidth: '340px', height: '8px', backgroundColor: 'var(--st-surface-highest)' }}>
                                    <div className="h-100 rounded-pill" style={{ width: `${xpPercent}%`, backgroundColor: 'var(--st-primary)' }}></div>
                                </div>
                                <span className="st-mono small text-white text-nowrap">{xpInCurrentLevel} / 100 XP</span>
                            </div>
                        </div>

                        <div className="col-lg-auto">
                            <div className="d-flex flex-wrap justify-content-center justify-content-lg-end align-items-center gap-2">
                                {resumeCourse && (
                                    <Link to={`/learn/${resumeCourse.id}`} className="btn btn-sm st-btn-primary px-3 py-2 d-inline-flex align-items-center gap-2">
                                        <i className="fas fa-play" aria-hidden="true"></i>
                                        <span>RESUME {resumeCourse.title.split(' ')[0].toUpperCase()}</span>
                                    </Link>
                                )}
                                <Link to="/academy" className="btn btn-sm st-btn-secondary px-3 py-2 d-inline-flex align-items-center gap-2">
                                    <i className="fas fa-book-open" aria-hidden="true"></i>
                                    <span>CATALOG</span>
                                </Link>
                                <Link to="/certificates" className="btn btn-sm st-btn-secondary px-3 py-2 d-inline-flex align-items-center gap-2">
                                    <i className="fas fa-award" aria-hidden="true"></i>
                                    <span>CERTIFICATES</span>
                                </Link>
                                <button
                                    type="button"
                                    className="btn btn-sm rounded-circle position-relative d-inline-flex align-items-center justify-content-center"
                                    style={{ width: '36px', height: '36px', color: 'var(--st-secondary)', backgroundColor: 'var(--st-surface)', border: '1px solid var(--st-border)' }}
                                    onClick={() => setNotifDrawerOpen(true)}
                                    aria-label="Open notifications"
                                >
                                    <i className="fas fa-bell" aria-hidden="true"></i>
                                    {unreadCount > 0 && (
                                        <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.6rem' }}>
                                            {unreadCount > 99 ? '99+' : unreadCount}
                                        </span>
                                    )}
                                </button>
                                {isAdmin && (
                                    <Link to="/admin" className="btn btn-sm btn-outline-warning rounded-pill px-3 py-2 d-inline-flex align-items-center gap-1">
                                        <i className="fas fa-tools" aria-hidden="true"></i>
                                        <span>ADMIN</span>
                                    </Link>
                                )}
                                <button type="button" onClick={handleLogout} className="btn btn-sm btn-outline-danger rounded-pill px-3 py-2" aria-label="Sign out" title="Sign out">
                                    <i className="fas fa-sign-out-alt" aria-hidden="true"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 4-Column KPI Stat Cards */}
                <div className="row g-3 mb-4">
                    <div className="col-6 col-lg-3">
                        <div className="st-card p-3 d-flex align-items-center gap-3">
                            <div className="d-flex align-items-center justify-content-center rounded flex-shrink-0" style={{ width: '42px', height: '42px', backgroundColor: 'var(--st-secondary)', color: 'var(--st-on-secondary)' }}>
                                <i className="fas fa-layer-group" aria-hidden="true"></i>
                            </div>
                            <div>
                                <div className="st-headline st-mono h5 text-white mb-0">{enrolledCourses.length}</div>
                                <div className="small" style={{ color: 'var(--st-muted)' }}>Active Courses</div>
                            </div>
                        </div>
                    </div>
                    <div className="col-6 col-lg-3">
                        <div className="st-card p-3 d-flex align-items-center gap-3">
                            <div className="d-flex align-items-center justify-content-center rounded flex-shrink-0" style={{ width: '42px', height: '42px', backgroundColor: 'var(--st-tertiary)', color: '#0B1120' }}>
                                <i className="fas fa-check-circle" aria-hidden="true"></i>
                            </div>
                            <div>
                                <div className="st-headline st-mono h5 text-white mb-0">{totalLessonsCompleted}</div>
                                <div className="small" style={{ color: 'var(--st-muted)' }}>Lessons Completed</div>
                            </div>
                        </div>
                    </div>
                    <div className="col-6 col-lg-3">
                        <div className="st-card p-3 d-flex align-items-center gap-3">
                            <div className="d-flex align-items-center justify-content-center rounded flex-shrink-0" style={{ width: '42px', height: '42px', backgroundColor: 'var(--st-success)', color: '#ffffff' }}>
                                <i className="fas fa-award" aria-hidden="true"></i>
                            </div>
                            <div>
                                <div className="st-headline st-mono h5 text-white mb-0">{completedCourses}</div>
                                <div className="small" style={{ color: 'var(--st-muted)' }}>Courses Completed</div>
                            </div>
                        </div>
                    </div>
                    <div className="col-6 col-lg-3">
                        <div className="st-card p-3 d-flex align-items-center gap-3">
                            <div className="d-flex align-items-center justify-content-center rounded flex-shrink-0" style={{ width: '42px', height: '42px', backgroundColor: 'var(--st-warning)', color: '#2A2A2A' }}>
                                <i className="fas fa-bolt" aria-hidden="true"></i>
                            </div>
                            <div>
                                <div className="st-headline st-mono h5 text-white mb-0">{currentXP} XP</div>
                                <div className="small" style={{ color: 'var(--st-muted)' }}>Total Earned</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Sub-Navigation Tabs */}
                <div className="mb-4">
                    <div className="st-pill-tab-group" role="tablist" aria-label="Dashboard sections">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeSubTab === 'learning'}
                            className={`st-pill-tab d-inline-flex align-items-center gap-2 ${activeSubTab === 'learning' ? 'active' : ''}`}
                            onClick={() => setActiveSubTab('learning')}
                        >
                            <i className="fas fa-book-reader" aria-hidden="true"></i>
                            <span>Learning &amp; Quests</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeSubTab === 'analytics'}
                            className={`st-pill-tab d-inline-flex align-items-center gap-2 ${activeSubTab === 'analytics' ? 'active' : ''}`}
                            onClick={() => setActiveSubTab('analytics')}
                        >
                            <i className="fas fa-chart-line" aria-hidden="true"></i>
                            <span>Analytics &amp; Activity</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeSubTab === 'milestones'}
                            className={`st-pill-tab d-inline-flex align-items-center gap-2 ${activeSubTab === 'milestones' ? 'active' : ''}`}
                            onClick={() => setActiveSubTab('milestones')}
                        >
                            <i className="fas fa-trophy" aria-hidden="true"></i>
                            <span>Achievements ({unlockedAchievementsCount}/{achievements.length})</span>
                        </button>
                    </div>
                </div>

                {/* Tab Content Area */}
                <div className="dashboard-content-area">
                    {activeSubTab === 'learning' && (
                        <div className="dashboard-tab-panel">
                            <div className="row g-4 align-items-start">
                                {/* Left: My Learning Progress (8 cols) */}
                                <div className="col-xl-8">
                                    <div className="st-card p-4">
                                        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 mb-4">
                                            <div>
                                                <h2 className="st-headline h5 mb-0 text-white">My Learning Progress</h2>
                                                <small style={{ color: 'var(--st-muted)' }}>Pick up right where you left off or filter by skill level.</small>
                                            </div>

                                            {enrolledCourses.length > 0 && (
                                                <div className="d-flex flex-wrap gap-1" role="group" aria-label="Filter by skill level">
                                                    {['all', 'Beginner', 'Intermediate', 'Expert'].map(lvl => (
                                                        <button
                                                            key={lvl}
                                                            type="button"
                                                            className={`st-level-chip ${levelFilter === lvl ? 'active' : ''}`}
                                                            onClick={() => setLevelFilter(lvl)}
                                                        >
                                                            {lvl === 'all' ? 'All Levels' : lvl}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {enrolledCourses.length > 0 ? (
                                            filteredEnrolledCourses.length > 0 ? (
                                                <div className="row g-3">
                                                    {filteredEnrolledCourses.map(course => {
                                                        const isDone = course.progress >= 100;
                                                        return (
                                                            <div key={course.id} className="col-md-6">
                                                                <article className="st-card-lowest st-card-hover p-3 h-100 d-flex flex-column justify-content-between gap-3">
                                                                    <div>
                                                                        <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
                                                                            <div className="d-flex align-items-center gap-2 min-width-0">
                                                                                <span className="d-inline-flex align-items-center justify-content-center rounded flex-shrink-0" style={{ width: '36px', height: '36px', backgroundColor: 'var(--st-surface)', color: 'var(--st-secondary)' }}>
                                                                                    <i className={course.icon || 'fas fa-code'} aria-hidden="true"></i>
                                                                                </span>
                                                                                <div className="min-width-0">
                                                                                    <h3 className="h6 mb-0 text-white fw-bold text-truncate" title={course.title}>{course.title}</h3>
                                                                                    <small className="text-truncate d-block" style={{ color: 'var(--st-muted)', fontSize: '0.78rem' }}>{course.category_label || course.category}</small>
                                                                                </div>
                                                                            </div>
                                                                            <div className="d-flex align-items-center gap-1 flex-shrink-0">
                                                                                {course.level && (
                                                                                    <span className={`badge rounded-pill px-2 py-1 ${getLevelBadgeClass(course.level)}`} style={{ fontSize: '0.68rem' }}>
                                                                                        {course.level}
                                                                                    </span>
                                                                                )}
                                                                                <button
                                                                                    type="button"
                                                                                    className="btn btn-sm text-muted hover-text-danger border-0 p-1"
                                                                                    title="Unenroll from course"
                                                                                    aria-label={`Unenroll from ${course.title}`}
                                                                                    onClick={() => setCourseToUnenroll(course)}
                                                                                >
                                                                                    <i className="fas fa-trash-alt small" aria-hidden="true"></i>
                                                                                </button>
                                                                            </div>
                                                                        </div>

                                                                        <div>
                                                                            <div className="d-flex justify-content-between small mb-1">
                                                                                <span style={{ color: 'var(--st-muted)' }}>Progress</span>
                                                                                <span className="st-mono text-white">{course.progress}%</span>
                                                                            </div>
                                                                            <div className="w-100 rounded-pill overflow-hidden" style={{ height: '6px', backgroundColor: 'var(--st-surface-highest)' }}>
                                                                                <div
                                                                                    className="h-100 rounded-pill"
                                                                                    style={{
                                                                                        width: `${course.progress}%`,
                                                                                        backgroundColor: isDone ? 'var(--st-success)' : 'var(--st-primary)'
                                                                                    }}
                                                                                ></div>
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                    <footer className="pt-2 d-flex align-items-center justify-content-between gap-2" style={{ borderTop: '1px solid var(--st-border)' }}>
                                                                        <small className="st-mono text-truncate" style={{ color: 'var(--st-muted)', fontSize: '0.75rem' }} title={course.nextLessonTitle}>
                                                                            {course.nextLessonTitle}
                                                                        </small>
                                                                        <Link
                                                                            to={`/learn/${course.id}`}
                                                                            className={`btn btn-sm rounded-pill px-3 py-1 fw-semibold flex-shrink-0 ${isDone ? 'st-badge-beginner text-decoration-none' : 'st-btn-primary'}`}
                                                                            style={{ fontSize: '0.72rem' }}
                                                                        >
                                                                            {isDone ? 'REVIEW' : 'RESUME'}
                                                                        </Link>
                                                                    </footer>
                                                                </article>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <div className="text-center py-5">
                                                    <p className="mb-3" style={{ color: 'var(--st-muted)' }}>No enrolled courses match this skill level.</p>
                                                    <button type="button" className="btn btn-sm st-btn-secondary px-4 py-2" onClick={() => setLevelFilter('all')}>
                                                        Show All Courses
                                                    </button>
                                                </div>
                                            )
                                        ) : (
                                            <div className="text-center py-4">
                                                <p className="mb-3" style={{ color: 'var(--st-muted)' }}>You haven't enrolled in any courses yet.</p>
                                                <Link to="/academy" className="btn st-btn-primary px-4 py-2 mb-4">
                                                    Explore Courses
                                                </Link>
                                                <div className="text-start mt-4 pt-4" style={{ borderTop: '1px solid var(--st-border)' }}>
                                                    <h3 className="h6 mb-3 fw-bold" style={{ color: 'var(--st-primary)' }}>Recommended Starter Tracks</h3>
                                                    <div className="row g-3">
                                                        {starterCourses.map((course, idx) => (
                                                            <CourseCard
                                                                key={course.id}
                                                                course={course}
                                                                index={idx}
                                                                isEnrolled={false}
                                                                onEnroll={() => navigate('/academy')}
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Right: Daily Quests & Quick Lab Terminal (4 cols) */}
                                <div className="col-xl-4 d-flex flex-column gap-4">
                                    {/* Daily Quests */}
                                    <div className="st-card p-4">
                                        <div className="d-flex justify-content-between align-items-center mb-2">
                                            <h2 className="st-headline h6 mb-0 text-white d-flex align-items-center gap-2">
                                                <i className="fas fa-fire" style={{ color: 'var(--st-primary)' }} aria-hidden="true"></i>
                                                <span>Daily Quests</span>
                                            </h2>
                                            <span className="st-mono small" style={{ color: 'var(--st-muted)' }}>
                                                {completedQuestsCount}/{quests.length}
                                            </span>
                                        </div>
                                        <p className="small mb-3" style={{ color: 'var(--st-muted)' }}>
                                            Complete daily goals to keep your study streak alive.
                                        </p>

                                        <div className="w-100 rounded-pill overflow-hidden mb-3" style={{ height: '6px', backgroundColor: 'var(--st-surface-highest)' }}>
                                            <div
                                                className="h-100 rounded-pill"
                                                style={{
                                                    width: `${Math.round((completedQuestsCount / quests.length) * 100)}%`,
                                                    backgroundColor: 'var(--st-warning)'
                                                }}
                                            ></div>
                                        </div>

                                        <div className="d-flex flex-column gap-2">
                                            {quests.map(quest => (
                                                <div
                                                    key={quest.id}
                                                    className="st-card-lowest p-3 d-flex align-items-center justify-content-between gap-2"
                                                    onClick={() => handleToggleQuest(quest.id)}
                                                    role="checkbox"
                                                    aria-checked={quest.completed}
                                                    tabIndex={0}
                                                    style={{ cursor: 'pointer' }}
                                                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleToggleQuest(quest.id)}
                                                >
                                                    <div className="d-flex align-items-center gap-2 min-width-0">
                                                        <i
                                                            className={`${quest.completed ? 'fas fa-check-square' : 'far fa-square'}`}
                                                            style={{ color: quest.completed ? 'var(--st-primary)' : 'var(--st-muted)' }}
                                                            aria-hidden="true"
                                                        ></i>
                                                        <span
                                                            className={`small text-truncate ${quest.completed ? 'text-decoration-line-through' : 'text-white'}`}
                                                            style={{ color: quest.completed ? 'var(--st-muted)' : 'var(--st-text)' }}
                                                        >
                                                            {quest.title}
                                                        </span>
                                                    </div>
                                                    {quest.completed && (
                                                        <span className="badge st-badge-beginner px-2 py-1" style={{ fontSize: '0.68rem' }}>Done</span>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Quick Lab Terminal */}
                                    <div className="st-card p-4">
                                        <h2 className="st-headline h6 mb-1 text-white">Quick Lab Terminal</h2>
                                        <p className="small mb-3" style={{ color: 'var(--st-muted)' }}>Launch an interactive lab runner directly.</p>
                                        <div className="row g-2">
                                            {QUICK_LABS.map(lab => (
                                                <div key={lab.id} className="col-6">
                                                    <Link
                                                        to={enrolledIds.has(lab.id) ? `/learn/${lab.id}` : '/academy'}
                                                        className="d-flex align-items-center justify-content-between px-3 py-2 rounded text-decoration-none st-card-hover"
                                                        style={{ backgroundColor: 'var(--st-terminal-bg)', border: '1px solid var(--st-terminal-border)' }}
                                                    >
                                                        <span className="st-mono small fw-semibold" style={{ color: lab.color }}>{lab.label}</span>
                                                        <span className="st-mono small" style={{ color: 'var(--st-muted)', fontSize: '0.72rem' }}>{lab.tag}</span>
                                                    </Link>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeSubTab === 'analytics' && (
                        <div className="dashboard-tab-panel">
                            <div className="row g-4">
                                <div className="col-lg-6">
                                    <div className="st-card p-4 h-100">
                                        <h2 className="st-headline h5 text-white mb-2">
                                            <i className="fas fa-chart-pie me-2" style={{ color: 'var(--st-secondary)' }} aria-hidden="true"></i>Learning Analytics
                                        </h2>
                                        <p className="small mb-4" style={{ color: 'var(--st-muted)' }}>Average progress across your enrolled subject areas.</p>
                                        <div className="position-relative" style={{ height: '250px' }}>
                                            <Doughnut data={doughnutData} options={chartOptions} />
                                            {!hasEnrolled && (
                                                <div className="position-absolute inset-0 d-flex flex-column align-items-center justify-content-center text-center p-3" style={{ background: 'rgba(11,17,32,0.88)', borderRadius: '14px' }}>
                                                    <i className="fas fa-lock fs-4 mb-2" style={{ color: 'var(--st-muted)' }} aria-hidden="true"></i>
                                                    <span className="small" style={{ color: 'var(--st-muted)' }}>Enroll in a course to unlock live category analytics.</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="col-lg-6">
                                    <div className="st-card p-4 h-100">
                                        <h2 className="st-headline h5 text-white mb-2">
                                            <i className="fas fa-history me-2" style={{ color: 'var(--st-secondary)' }} aria-hidden="true"></i>Recent Activity
                                        </h2>
                                        <p className="small mb-4" style={{ color: 'var(--st-muted)' }}>Latest enrollments, lessons, and milestones.</p>
                                        <div className="scrollable-panel">
                                            {sortedEvents.length > 0 ? (
                                                <div className="study-timeline">
                                                    {sortedEvents.map((evt, idx) => (
                                                        <div key={idx} className="study-timeline-item">
                                                            <div className="d-flex align-items-center gap-2 mb-1">
                                                                <i className={evt.icon} style={{ color: 'var(--st-secondary)', fontSize: '0.9rem' }} aria-hidden="true"></i>
                                                                <h3 className="h6 text-white m-0 fw-bold" style={{ fontSize: '0.95rem', textTransform: 'none', letterSpacing: '0' }}>{evt.title}</h3>
                                                            </div>
                                                            <p className="small mb-1" style={{ color: 'var(--st-muted)' }}>{evt.desc}</p>
                                                            <small className="st-mono" style={{ color: 'var(--st-muted)', fontSize: '0.75rem' }}>{timeAgo(evt.date)}</small>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="mb-0 small" style={{ color: 'var(--st-muted)' }}>Enroll in courses or complete lessons to build your activity timeline.</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeSubTab === 'milestones' && (
                        <div className="dashboard-tab-panel">
                            <div className="st-card p-4">
                                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
                                    <div>
                                        <h2 className="st-headline h5 text-white mb-1">
                                            <i className="fas fa-trophy me-2" style={{ color: 'var(--st-warning)' }} aria-hidden="true"></i>Milestones &amp; Achievements
                                        </h2>
                                        <p className="small mb-0" style={{ color: 'var(--st-muted)' }}>Unlock badges as you complete lessons, tracks, and final exams.</p>
                                    </div>
                                    <span className="badge rounded-pill px-3 py-2 fw-bold st-mono" style={{ backgroundColor: 'var(--st-warning)', color: '#2A2A2A' }}>
                                        {unlockedAchievementsCount} / {achievements.length} Unlocked
                                    </span>
                                </div>

                                <div className="row g-3">
                                    {achievements.map(badge => (
                                        <div key={badge.id} className="col-xl-4 col-md-6">
                                            <div className={`achievement-badge-card p-4 text-center h-100 d-flex flex-column justify-content-center ${badge.unlocked ? 'unlocked' : ''}`} title={badge.desc}>
                                                <div className="achievement-icon-circle mb-3" style={{ width: '68px', height: '68px', fontSize: '1.7rem' }}>
                                                    <i className={badge.icon} aria-hidden="true"></i>
                                                </div>
                                                <h3 className="h6 m-0 text-white fw-bold mb-1" style={{ fontSize: '0.95rem', textTransform: 'none', letterSpacing: '0' }}>{badge.title}</h3>
                                                <p className="small mb-2" style={{ color: 'var(--st-muted)', fontSize: '0.8rem' }}>{badge.desc}</p>
                                                <span className={`badge small align-self-center ${badge.unlocked ? 'st-badge-beginner' : 'bg-secondary-subtle text-secondary'}`}>
                                                    {badge.unlocked ? 'Unlocked' : 'Locked'}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Unenroll Confirmation Modal */}
            {courseToUnenroll && (
                <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center" style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(5px)', zIndex: 2000 }}>
                    <div className="st-card p-4 p-md-5 m-3 text-center animate-fade-in" style={{ maxWidth: '500px', borderColor: 'rgba(220, 53, 69, 0.4)' }}>
                        <div className="icon-circle mx-auto mb-4 bg-danger bg-opacity-25 text-danger" style={{ width: '80px', height: '80px', fontSize: '2.5rem' }}>
                            <i className="fas fa-exclamation-triangle" aria-hidden="true"></i>
                        </div>
                        <h2 className="st-headline h4 mb-3 text-white">Unenroll from Course?</h2>
                        <p className="mb-4" style={{ color: 'var(--st-muted)' }}>
                            Are you sure you want to unenroll from <strong className="text-white">{courseToUnenroll.title}</strong>?<br /><br />
                            <span className="text-danger fw-bold"><i className="fas fa-radiation me-2" aria-hidden="true"></i>This will permanently delete all your progress. This action cannot be undone.</span>
                        </p>
                        <div className="d-flex justify-content-center gap-3">
                            <button type="button" className="btn btn-outline-light px-4" onClick={() => setCourseToUnenroll(null)} disabled={isUnenrolling}>
                                Cancel
                            </button>
                            <button type="button" className="btn btn-danger px-4 d-flex align-items-center gap-2" onClick={confirmUnenroll} disabled={isUnenrolling}>
                                {isUnenrolling ? (
                                    <><span className="spinner-border spinner-border-sm"></span> Processing...</>
                                ) : (
                                    <><i className="fas fa-trash-alt" aria-hidden="true"></i> Yes, Unenroll</>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Custom Avatar Selector Modal */}
            {avatarModalOpen && (
                <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(5px)', zIndex: 2100 }}>
                    <div className="st-card p-4 m-3 text-center animate-fade-in" style={{ maxWidth: '550px' }}>
                        <h2 className="st-headline h4 mb-2 text-white fw-bold">Select Custom Avatar</h2>
                        <p className="small mb-4" style={{ color: 'var(--st-muted)' }}>Choose a developer persona for your profile.</p>

                        <div className="row g-3 mb-4">
                            {AVATAR_OPTIONS.map((av, index) => {
                                const isActive = profile.avatar_url === av.url;
                                return (
                                    <div key={index} className="col-4">
                                        <div className={`avatar-picker-option p-2 ${isActive ? 'active' : ''}`} onClick={() => handleSelectAvatar(av.url)}>
                                            <img src={av.url} alt={av.name} className="w-100 rounded-circle" style={{ background: 'rgba(255,255,255,0.05)', aspectRatio: '1/1' }} />
                                            <span className="small d-block mt-2 text-truncate" style={{ color: 'var(--st-muted)', fontSize: '0.75rem' }}>{av.name}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="d-flex justify-content-end">
                            <button type="button" className="btn st-btn-secondary px-4 py-2" onClick={() => setAvatarModalOpen(false)} disabled={updatingAvatar}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Password Recovery Modal */}
            {recoveryModalOpen && (
                <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)', zIndex: 2200 }}>
                    <div className="st-card p-4 p-md-5 m-3 text-center animate-fade-in" style={{ maxWidth: '500px' }}>
                        <div className="icon-circle mx-auto mb-4 bg-warning bg-opacity-25 text-warning" style={{ width: '76px', height: '76px', fontSize: '2.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' }}>
                            <i className="fas fa-key" aria-hidden="true"></i>
                        </div>
                        <h2 className="st-headline h4 mb-2 text-white fw-bold">Reset Your Password</h2>
                        <p className="small mb-4" style={{ color: 'var(--st-muted)' }}>Enter a new password below to update your account credentials.</p>

                        {passwordError && <div className="alert alert-danger mb-3 py-2 text-start small">{passwordError}</div>}

                        <form onSubmit={handleResetPassword}>
                            <div className="mb-3 text-start">
                                <label className="form-label text-light small fw-semibold">New Password</label>
                                <input
                                    type="password"
                                    className="form-control bg-dark text-white border-secondary"
                                    required
                                    placeholder="Min. 8 characters"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                />
                            </div>
                            <div className="mb-4 text-start">
                                <label className="form-label text-light small fw-semibold">Confirm Password</label>
                                <input
                                    type="password"
                                    className="form-control bg-dark text-white border-secondary"
                                    required
                                    placeholder="Re-enter new password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                />
                            </div>
                            <div className="d-flex justify-content-end gap-3">
                                <button
                                    type="button"
                                    className="btn st-btn-secondary px-4 py-2"
                                    onClick={() => {
                                        sessionStorage.removeItem('isPasswordRecovery');
                                        setRecoveryModalOpen(false);
                                    }}
                                    disabled={updatingPassword}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn st-btn-primary px-4 py-2" disabled={updatingPassword}>
                                    {updatingPassword ? (
                                        <><span className="spinner-border spinner-border-sm me-2"></span> Updating...</>
                                    ) : (
                                        'Save Password'
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Notification Drawer */}
            {notifDrawerOpen && (
                <>
                    <div className="position-fixed top-0 start-0 w-100 h-100" style={{ background: 'rgba(0,0,0,0.55)', zIndex: 2050 }} onClick={() => setNotifDrawerOpen(false)}></div>
                    <div className="position-fixed top-0 end-0 h-100 d-flex flex-column" style={{ width: '420px', maxWidth: '90vw', zIndex: 2060, backgroundColor: 'var(--st-surface-dim)', borderLeft: '1px solid var(--st-border)', animation: 'fadeInUp 0.25s ease-out' }}>
                        <div className="d-flex justify-content-between align-items-center p-4" style={{ borderBottom: '1px solid var(--st-border)' }}>
                            <h2 className="st-headline h5 text-white mb-0"><i className="fas fa-bell me-2" style={{ color: 'var(--st-secondary)' }} aria-hidden="true"></i>Notifications</h2>
                            <div className="d-flex gap-2">
                                {unreadCount > 0 && (
                                    <button type="button" className="btn btn-sm btn-outline-info" onClick={markAllAsRead}>
                                        <i className="fas fa-check-double me-1" aria-hidden="true"></i>Mark all read
                                    </button>
                                )}
                                <button type="button" className="btn btn-sm btn-outline-secondary text-white border-0" onClick={() => setNotifDrawerOpen(false)} aria-label="Close notifications">
                                    <i className="fas fa-times fs-5" aria-hidden="true"></i>
                                </button>
                            </div>
                        </div>
                        <div className="flex-grow-1 overflow-auto p-3">
                            {notifLoading ? (
                                <div className="d-flex flex-column gap-3">
                                    {[1, 2, 3].map(i => <div key={i} className="rounded p-3" style={{ background: 'rgba(255,255,255,0.05)', height: '80px', animation: 'pulse 1.5s infinite' }}></div>)}
                                </div>
                            ) : notifications.length === 0 ? (
                                <div className="text-center py-5" style={{ color: 'var(--st-muted)' }}>
                                    <i className="fas fa-bell-slash fs-1 mb-3 d-block opacity-25" aria-hidden="true"></i>
                                    <p>No notifications yet.</p>
                                </div>
                            ) : (
                                <div className="d-flex flex-column gap-2">
                                    {notifications.map(n => {
                                        const isRead = notifReads.includes(n.id);
                                        const isExpanded = expandedNotif === n.id;
                                        const colorMap = { info: '#0d6efd', warning: '#ffc107', success: '#198754', danger: '#dc3545' };
                                        const color = colorMap[n.type] || colorMap.info;
                                        return (
                                            <div
                                                key={n.id}
                                                className="rounded p-3 position-relative"
                                                style={{ borderLeft: `4px solid ${color}`, background: isRead ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.06)', cursor: 'pointer', transition: 'background 0.2s' }}
                                                onClick={() => { setExpandedNotif(isExpanded ? null : n.id); markAsRead(n.id); }}
                                            >
                                                <div className="d-flex justify-content-between align-items-start">
                                                    <div className="flex-grow-1">
                                                        <div className="d-flex align-items-center gap-2 mb-1">
                                                            <span className={`badge bg-${n.type}`} style={{ fontSize: '0.6rem' }}>{n.type}</span>
                                                            <small style={{ color: 'var(--st-muted)' }}>{timeAgo(n.created_at)}</small>
                                                        </div>
                                                        <h3 className={`h6 mb-1 ${isRead ? 'fw-normal' : 'text-white fw-bold'}`} style={{ fontSize: '0.95rem', color: isRead ? 'var(--st-muted)' : '#fff' }}>{n.title}</h3>
                                                        <p className="text-light mb-0 small" style={{ opacity: 0.78, display: isExpanded ? 'block' : '-webkit-box', WebkitLineClamp: isExpanded ? 'unset' : 2, WebkitBoxOrient: 'vertical', overflow: isExpanded ? 'visible' : 'hidden' }}>{n.body}</p>
                                                    </div>
                                                    {!isRead && <span className="flex-shrink-0 ms-2 mt-1 rounded-circle" style={{ width: '10px', height: '10px', backgroundColor: 'var(--st-secondary)' }}></span>}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}

            {/* Realtime Notification Toast */}
            {notifToast && (
                <div className="position-fixed bottom-0 end-0 p-3" style={{ zIndex: 2100, animation: 'fadeInUp 0.3s ease-out' }}>
                    <div className="alert alert-info alert-dismissible shadow-lg mb-0 d-flex align-items-center" style={{ minWidth: '280px' }}>
                        <i className="fas fa-bell me-2 fs-5" aria-hidden="true"></i>
                        <span>New notification: <strong>{notifToast}</strong></span>
                        <button type="button" className="btn-close" onClick={() => setNotifToast(null)} aria-label="Close"></button>
                    </div>
                </div>
            )}
        </section>
    );
};

export default Dashboard;
