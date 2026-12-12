import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  Award,
  Flame,
  Play,
  Trash2,
  User as UserIcon,
  Shield,
  ArrowRight,
  Sparkles,
  KeyRound,
  X,
  Terminal,
  Compass,
  Layers,
  PartyPopper,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../features/auth/AuthContext';
import { useSiteVisuals } from '../../features/theme/SiteVisualsContext';
import { unenrollFromCourse } from '../../services/academyService';
import { fetchTracks } from '../../services/tracksService';
import { CourseIcon } from '../../components/ui/CourseIcon';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { ToastBanner, ToastState } from '../../components/ui/Toast';
import { SandboxRunner } from '../../features/studio/SandboxRunner';
import { OnboardingModal } from '../../features/onboarding/OnboardingModal';
import { ActivityHeatmap } from '../../features/dashboard/ActivityHeatmap';
import type {
  Announcement,
  CareerTrack,
  Course,
  Enrollment,
  LabSubmission,
  Lesson,
  NotificationItem,
  OnboardingProfile,
  UserActivityLog,
} from '../../types/database';

interface EnrolledCourseCard extends Enrollment {
  nextLessonTitle: string;
}

interface QuestRow {
  id: string;
  title: string;
  xp_reward: number;
  completed: boolean;
}

export const DashboardPage: React.FC = () => {
  const {
    user,
    profile,
    role,
    canAccessAdminPanel,
    isPasswordRecovery,
    clearPasswordRecovery,
    refreshProfile,
  } = useAuth();
  const { visuals } = useSiteVisuals();

  const [enrollments, setEnrollments] = useState<EnrolledCourseCard[]>([]);
  const [tracks, setTracks] = useState<CareerTrack[]>([]);
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [labSubmissions, setLabSubmissions] = useState<LabSubmission[]>([]);
  const [activityLogs, setActivityLogs] = useState<UserActivityLog[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissedAnn, setDismissedAnn] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('dismissedAnnouncements') || '[]');
    } catch {
      return [];
    }
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifReads, setNotifReads] = useState<string[]>([]);
  const [quests, setQuests] = useState<QuestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'courses' | 'quests' | 'account'>(
    'overview'
  );
  const [levelFilter, setLevelFilter] = useState('all');
  const [preferredTrackSlug, setPreferredTrackSlug] = useState('');

  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [unenrollTarget, setUnenrollTarget] = useState<EnrolledCourseCard | null>(null);
  const [unenrolling, setUnenrolling] = useState(false);
  const [quickSandboxId, setQuickSandboxId] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(profile?.full_name || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [githubUrl, setGithubUrl] = useState(profile?.github_url || '');
  const [linkedinUrl, setLinkedinUrl] = useState(profile?.linkedin_url || '');
  const [portfolioUrl, setPortfolioUrl] = useState(profile?.portfolio_url || '');
  const [publicPassport, setPublicPassport] = useState(Boolean(profile?.public_passport));
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(
    () => sessionStorage.getItem('pccharm_onboarding_dismissed') === '1'
  );
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    setDisplayName(profile?.full_name || user?.user_metadata?.full_name || '');
    setUsername(profile?.username || '');
    setBio(profile?.bio || '');
    setGithubUrl(profile?.github_url || '');
    setLinkedinUrl(profile?.linkedin_url || '');
    setPortfolioUrl(profile?.portfolio_url || '');
    setPublicPassport(Boolean(profile?.public_passport));
    setAvatarUrlInput(profile?.avatar_url || '');
    if (profile?.preferred_track) {
      setPreferredTrackSlug(profile.preferred_track);
    }
    if (profile && !profile.onboarding_profile?.completed && !onboardingDismissed) {
      setOnboardingOpen(true);
    }
  }, [profile, user, onboardingDismissed]);

  useEffect(() => {
    if (visuals.seasonal_effect === 'confetti') {
      const timer = setTimeout(() => {
        confetti({
          particleCount: 55,
          spread: 70,
          origin: { y: 0.25 },
          colors: [visuals.primary_color, visuals.secondary_color, '#10B981', '#FDE68A'],
        });
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [visuals.seasonal_effect, visuals.primary_color, visuals.secondary_color]);

  useEffect(() => {
    if (!user) return;
    if (sessionStorage.getItem('courseCompleted')) {
      sessionStorage.removeItem('courseCompleted');
      setToast({
        type: 'success',
        message: 'Course completed! Visit Certificates to export your credential.',
      });
    }

    const loadDashboard = async () => {
      setLoading(true);
      const [
        annRes,
        enrollRes,
        notifRes,
        readRes,
        tracksList,
        coursesRes,
        labsRes,
        activityRes,
      ] = await Promise.allSettled([
        supabase
          .from('announcements')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('enrollments')
          .select('course_id, progress, completed_lessons, enrolled_at, courses(*)')
          .eq('user_id', user.id),
        supabase.from('notifications').select('*').order('created_at', { ascending: false }),
        supabase.from('notification_reads').select('notification_id').eq('user_id', user.id),
        fetchTracks(),
        supabase.from('courses').select('*').eq('is_visible', true).eq('is_placeholder', false),
        supabase.from('lab_submissions').select('*').eq('user_id', user.id),
        supabase
          .from('user_activity_logs')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

      if (annRes.status === 'fulfilled' && !annRes.value.error) {
        setAnnouncements((annRes.value.data as Announcement[]) || []);
      }
      if (notifRes.status === 'fulfilled' && !notifRes.value.error) {
        setNotifications((notifRes.value.data as NotificationItem[]) || []);
      }
      if (readRes.status === 'fulfilled' && !readRes.value.error) {
        setNotifReads(
          ((readRes.value.data as { notification_id: string }[]) || []).map(
            (r) => r.notification_id
          )
        );
      }
      if (tracksList.status === 'fulfilled') {
        setTracks(tracksList.value);
        setPreferredTrackSlug((prev) => prev || tracksList.value[0]?.slug || '');
      }
      if (coursesRes.status === 'fulfilled' && !coursesRes.value.error) {
        setAllCourses((coursesRes.value.data as Course[]) || []);
      }
      if (labsRes.status === 'fulfilled' && !labsRes.value.error) {
        setLabSubmissions((labsRes.value.data as LabSubmission[]) || []);
      }
      if (activityRes.status === 'fulfilled' && !activityRes.value.error) {
        setActivityLogs((activityRes.value.data as UserActivityLog[]) || []);
      }

      let rows: Enrollment[] = [];
      if (enrollRes.status === 'fulfilled' && !enrollRes.value.error) {
        rows = (enrollRes.value.data as unknown as Enrollment[]) || [];
      } else {
        const { data: rawEnroll } = await supabase
          .from('enrollments')
          .select('course_id, progress, completed_lessons, enrolled_at')
          .eq('user_id', user.id);

        if (rawEnroll && rawEnroll.length > 0) {
          const cIds = rawEnroll.map((r: { course_id: string }) => r.course_id);
          const { data: cList } = await supabase.from('courses').select('*').in('id', cIds);
          const cMap = new Map(
            ((cList as Enrollment['courses'][]) || []).map((c) => [c?.id, c])
          );
          rows = rawEnroll.map(
            (r: {
              course_id: string;
              progress?: number;
              completed_lessons?: string[];
              enrolled_at: string;
            }) => ({
              user_id: user.id,
              course_id: r.course_id,
              progress: r.progress || 0,
              completed_lessons: r.completed_lessons || [],
              enrolled_at: r.enrolled_at,
              courses: cMap.get(r.course_id) || null,
            })
          );
        }
      }

      const courseIds = rows.map((r) => r.course_id);
      const lessonsMap: Record<string, Lesson[]> = {};
      if (courseIds.length > 0) {
        const { data: lessonData } = await supabase
          .from('lessons')
          .select('*')
          .in('course_id', courseIds);

        ((lessonData as Lesson[]) || [])
          .sort((a, b) => (a.order_index ?? a.order ?? 0) - (b.order_index ?? b.order ?? 0))
          .forEach((l) => {
            if (l.title?.toLowerCase().startsWith('module ')) return;
            if (!lessonsMap[l.course_id]) lessonsMap[l.course_id] = [];
            lessonsMap[l.course_id].push(l);
          });
      }

      const enriched: EnrolledCourseCard[] = rows.map((row) => {
        const cLessons = lessonsMap[row.course_id] || [];
        const done = row.completed_lessons || [];
        const next = cLessons.find((l) => !done.includes(l.id));
        return {
          ...row,
          nextLessonTitle: next
            ? next.title
            : (row.progress || 0) >= 100
            ? 'All modules completed!'
            : 'Ready to begin',
        };
      });
      setEnrollments(enriched);

      // Load live DB quests
      const today = new Date().toISOString().split('T')[0];
      const { data: qRows, error: qErr } = await supabase
        .from('quests')
        .select('id, title, xp_reward')
        .eq('is_active', true)
        .order('sort_order');

      if (!qErr && qRows && qRows.length > 0) {
        const { data: uqRows } = await supabase
          .from('user_quests')
          .select('quest_id')
          .eq('user_id', user.id)
          .eq('completed_date', today);
        const doneIds = new Set((uqRows || []).map((r: { quest_id: string }) => r.quest_id));
        setQuests(
          qRows.map((q: { id: string; title: string; xp_reward: number }) => ({
            ...q,
            completed: doneIds.has(q.id),
          }))
        );
      } else {
        setQuests([]);
      }

      setLoading(false);
    };

    loadDashboard();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel('v2-user-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload) => {
          const n = payload.new as NotificationItem;
          if (n.target_type === 'all' || (n.target_type === 'specific' && n.target_value === user.id)) {
            setNotifications((prev) => [n, ...prev]);
            setToast({ type: 'info', message: `New message: ${n.title}` });
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const unreadCount = notifications.filter((n) => !notifReads.includes(n.id)).length;
  const totalLessonsDone = enrollments.reduce(
    (sum, e) => sum + (e.completed_lessons?.length || 0),
    0
  );
  const completedCourses = enrollments.filter((e) => (e.progress || 0) >= 100);
  const labsPassedCount = labSubmissions.filter((l) => l.passed).length;

  const totalXp =
    typeof profile?.xp_total === 'number' && profile.xp_total > 0
      ? profile.xp_total
      : totalLessonsDone * 25 +
        completedCourses.length * 100 +
        labsPassedCount * 20 +
        quests.filter((q) => q.completed).reduce((a, q) => a + q.xp_reward, 0);

  const preferredTrack = useMemo(
    () => tracks.find((t) => t.slug === preferredTrackSlug) || tracks[0] || null,
    [tracks, preferredTrackSlug]
  );

  const filteredEnrollments = useMemo(() => {
    if (levelFilter === 'all') return enrollments;
    return enrollments.filter((e) => {
      const lvl = (e.courses?.level || 'Beginner').toLowerCase();
      if (levelFilter === 'Expert') return lvl === 'expert' || lvl === 'advanced';
      return lvl === levelFilter.toLowerCase();
    });
  }, [enrollments, levelFilter]);

  const continueTarget = useMemo(
    () => enrollments.find((e) => (e.progress || 0) < 100) || enrollments[0] || null,
    [enrollments]
  );

  // Career Track progress built dynamically from DB tracks + available courses + enrollments
  const trackCourseSteps = useMemo(() => {
    if (!preferredTrack) return [];
    const enrollMap = new Map(enrollments.map((e) => [e.course_id, e]));
    const courseMap = new Map(allCourses.map((c) => [c.id, c]));
    return preferredTrack.courseIds.map((cid) => {
      const e = enrollMap.get(cid);
      const c = courseMap.get(cid);
      return {
        courseId: cid,
        title: e?.courses?.title || c?.title || cid,
        progress: e?.progress || 0,
        enrolled: Boolean(e),
      };
    });
  }, [preferredTrack, enrollments, allCourses]);

  const trackCompletionPct = useMemo(() => {
    if (trackCourseSteps.length === 0) return 0;
    const sum = trackCourseSteps.reduce((acc, s) => acc + s.progress, 0);
    return Math.round(sum / trackCourseSteps.length);
  }, [trackCourseSteps]);

  // Dynamic sandbox options derived from enrolled courses first, then available lab courses
  const sandboxCandidates = useMemo(() => {
    if (enrollments.length > 0) {
      return enrollments.slice(0, 4).map((e) => ({
        id: e.course_id,
        title: e.courses?.title || e.course_id,
        category: e.courses?.category_label || e.courses?.category || 'Course Sandbox',
      }));
    }
    return allCourses.slice(0, 4).map((c) => ({
      id: c.id,
      title: c.title,
      category: c.category_label || c.category || 'Catalog Sandbox',
    }));
  }, [enrollments, allCourses]);

  // Real earned skills (only from completed courses or passed labs)
  const earnedSkills = useMemo(() => {
    const items = completedCourses.map(
      (c) => `${c.courses?.title || c.course_id} (${c.courses?.category_label || 'Completed'})`
    );
    if (labsPassedCount > 0) {
      items.push(`${labsPassedCount} Verified Sandbox Lab${labsPassedCount > 1 ? 's' : ''}`);
    }
    return items;
  }, [completedCourses, labsPassedCount]);

  const handleTrackSwitch = async (slug: string) => {
    setPreferredTrackSlug(slug);
    localStorage.setItem('pccharm_preferred_track', slug);
    if (user) {
      await supabase.from('profiles').update({ preferred_track: slug }).eq('id', user.id);
    }
    setToast({ type: 'info', message: 'Career track focus updated.' });
  };

  const toggleQuest = async (quest: QuestRow) => {
    if (!user) return;
    const nextState = !quest.completed;
    setQuests((prev) => prev.map((q) => (q.id === quest.id ? { ...q, completed: nextState } : q)));
    const today = new Date().toISOString().split('T')[0];

    if (nextState) {
      await supabase
        .from('user_quests')
        .upsert({ user_id: user.id, quest_id: quest.id, completed_date: today });
    } else {
      await supabase
        .from('user_quests')
        .delete()
        .eq('user_id', user.id)
        .eq('quest_id', quest.id)
        .eq('completed_date', today);
    }
  };

  const markRead = async (id: string) => {
    if (!user || notifReads.includes(id)) return;
    setNotifReads((prev) => [...prev, id]);
    await supabase
      .from('notification_reads')
      .upsert({ notification_id: id, user_id: user.id }, { onConflict: 'notification_id,user_id' });
  };

  const markAllRead = async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !notifReads.includes(n.id));
    if (unread.length === 0) return;
    setNotifReads(notifications.map((n) => n.id));
    await supabase
      .from('notification_reads')
      .upsert(unread.map((n) => ({ notification_id: n.id, user_id: user.id })), {
        onConflict: 'notification_id,user_id',
      });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 2 * 1024 * 1024) {
      setToast({ type: 'error', message: 'Image must be 2 MB or smaller.' });
      return;
    }
    setUploadingAvatar(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(path);
      const publicUrl = urlData.publicUrl;
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id);
      if (profileError) throw profileError;

      setAvatarUrlInput(publicUrl);
      await refreshProfile();
      setAvatarModalOpen(false);
      setToast({ type: 'success', message: 'Avatar uploaded and saved.' });
    } catch (err) {
      setToast({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Avatar upload failed. You can still paste an image URL.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleAvatarSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const { error } = await supabase
      .from('profiles')
      .update({ avatar_url: avatarUrlInput.trim() || null })
      .eq('id', user.id);
    if (error) setToast({ type: 'error', message: error.message });
    else {
      await refreshProfile();
      setAvatarModalOpen(false);
      setToast({ type: 'success', message: 'Avatar updated.' });
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || displayName.trim().length < 3) {
      setToast({ type: 'error', message: 'Name must be at least 3 characters.' });
      return;
    }
    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    setSavingAccount(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: displayName.trim(),
        username: cleanUsername || null,
        bio: bio.trim(),
        github_url: githubUrl.trim(),
        linkedin_url: linkedinUrl.trim(),
        portfolio_url: portfolioUrl.trim(),
        public_passport: publicPassport,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);
    setSavingAccount(false);
    if (error) setToast({ type: 'error', message: error.message });
    else {
      await refreshProfile();
      setToast({ type: 'success', message: 'Account details saved.' });
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setToast({ type: 'error', message: 'Password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setToast({ type: 'error', message: 'Passwords do not match.' });
      return;
    }
    setSavingAccount(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingAccount(false);
    if (error) setToast({ type: 'error', message: error.message });
    else {
      setNewPassword('');
      setConfirmPassword('');
      clearPasswordRecovery();
      setToast({ type: 'success', message: 'Password updated successfully.' });
    }
  };

  const confirmUnenroll = async () => {
    if (!user || !unenrollTarget) return;
    setUnenrolling(true);
    const { error } = await unenrollFromCourse(unenrollTarget.course_id, user.id);
    setUnenrolling(false);
    if (error) setToast({ type: 'error', message: error.message });
    else {
      setEnrollments((prev) => prev.filter((e) => e.course_id !== unenrollTarget.course_id));
      setUnenrollTarget(null);
      setToast({ type: 'info', message: 'Unenrolled from course.' });
    }
  };

  const dismissAnnouncement = (id: string) => {
    const next = [...dismissedAnn, id];
    setDismissedAnn(next);
    localStorage.setItem('dismissedAnnouncements', JSON.stringify(next));
  };

  const activeAnnouncements = announcements.filter((a) => !dismissedAnn.includes(a.id));

  const bannerThemeClasses =
    visuals.dashboard_banner_theme === 'holiday'
      ? 'border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-[#FF7E5F]/15 to-cyan-500/15'
      : visuals.dashboard_banner_theme === 'achievement'
      ? 'border-emerald-500/40 bg-gradient-to-r from-emerald-500/15 to-cyan-500/15'
      : 'border-cyan-500/35 bg-gradient-to-r from-cyan-500/15 to-indigo-500/15';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {visuals.dashboard_banner_enabled && visuals.dashboard_banner_title && (
        <div
          className={`mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 ${bannerThemeClasses}`}
        >
          <div className="flex items-start gap-3">
            <PartyPopper className="mt-0.5 h-5 w-5 shrink-0 text-[#FF7E5F]" />
            <div>
              <div className="font-display text-sm font-bold text-white">
                {visuals.dashboard_banner_title}
              </div>
              {visuals.dashboard_banner_message && (
                <p className="mt-0.5 text-xs text-slate-200">{visuals.dashboard_banner_message}</p>
              )}
            </div>
          </div>
          {visuals.seasonal_effect !== 'none' && (
            <span className="rounded-full border border-white/15 bg-black/25 px-3 py-1 font-mono text-[10px] text-cyan-200 uppercase">
              {visuals.seasonal_effect} theme active
            </span>
          )}
        </div>
      )}

      {activeAnnouncements.length > 0 && (
        <div className="mb-6 space-y-2">
          {activeAnnouncements.map((ann) => (
            <div
              key={ann.id}
              className="flex items-start justify-between gap-4 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100"
            >
              <div>
                <strong className="font-semibold text-white">{ann.title}:</strong> {ann.body}
              </div>
              <button
                type="button"
                onClick={() => dismissAnnouncement(ann.id)}
                aria-label="Dismiss announcement"
                className="rounded p-1 text-cyan-300 hover:bg-cyan-500/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0E1422] to-[#131C30] p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setAvatarModalOpen(true)}
            title="Update avatar"
            className="group relative h-16 w-16 overflow-hidden rounded-2xl border border-slate-700 bg-[#070A12]"
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name || 'Learner avatar'}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                <UserIcon className="h-7 w-7" />
              </div>
            )}
            <span className="absolute inset-x-0 bottom-0 bg-black/75 py-0.5 text-center font-mono text-[9px] text-cyan-300 opacity-0 transition group-hover:opacity-100">
              EDIT
            </span>
          </button>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold text-white">
                {profile?.full_name || user?.user_metadata?.full_name || 'PcCharm Builder'}
              </h1>
              {canAccessAdminPanel && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300 uppercase"
                >
                  <Shield className="h-3 w-3" /> {role.replace('_', ' ')}
                </Link>
              )}
            </div>
            <p className="text-xs text-slate-400">{user?.email}</p>
            {tracks.length > 0 && (
              <div className="mt-1.5 flex items-center gap-2 text-xs">
                <Compass className="h-3.5 w-3.5 text-[#FF7E5F]" />
                <select
                  aria-label="Select target career track"
                  value={preferredTrackSlug}
                  onChange={(e) => handleTrackSwitch(e.target.value)}
                  className="rounded-lg border border-slate-700/80 bg-[#070A12] px-2 py-0.5 font-mono text-[11px] text-[#FF7E5F] outline-none"
                >
                  {tracks.map((t) => (
                    <option key={t.id} value={t.slug}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setNotifDrawerOpen(true)}
            className="relative inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-600"
          >
            <Bell className="h-4 w-4 text-cyan-400" />
            Inbox
            {unreadCount > 0 && (
              <span className="rounded-full bg-[#FF7E5F] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#070A12]">
                {unreadCount}
              </span>
            )}
          </button>
          <Link
            to="/certificates"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-600"
          >
            <Award className="h-4 w-4 text-amber-400" /> Certificates
          </Link>
          <Link
            to="/academy"
            className="inline-flex items-center gap-2 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12] hover:brightness-110"
          >
            Browse Academy <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Live Telemetry KPIs */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Enrolled Courses', value: enrollments.length, icon: BookOpen, tone: 'text-cyan-400' },
          { label: 'Lessons Completed', value: totalLessonsDone, icon: CheckCircle2, tone: 'text-emerald-400' },
          { label: 'Labs Passed', value: labsPassedCount, icon: Terminal, tone: 'text-amber-400' },
          { label: 'Studio XP', value: totalXp.toLocaleString(), icon: Flame, tone: 'text-[#FF7E5F]' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-5"
            >
              <div>
                <div className="text-xs text-slate-400">{kpi.label}</div>
                <div className="mt-1 font-mono text-2xl font-bold text-white">{kpi.value}</div>
              </div>
              <Icon className={`h-6 w-6 ${kpi.tone}`} />
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-slate-800 pb-4">
        {[
          { id: 'overview', label: 'Studio Overview' },
          { id: 'courses', label: `My Courses (${enrollments.length})` },
          { id: 'quests', label: `Daily Quests (${quests.length})` },
          { id: 'account', label: 'Account & Customization' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              activeTab === t.id
                ? 'bg-[#FF7E5F] text-[#070A12]'
                : 'border border-slate-800 bg-[#0E1422] text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {continueTarget ? (
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-cyan-500/35 bg-[#0E1422] p-6 sm:flex-row sm:items-center">
                <div>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-cyan-300 uppercase">
                    <Sparkles className="h-3.5 w-3.5" /> Continue Where You Left Off
                  </span>
                  <h2 className="mt-1 font-display text-xl font-bold text-white">
                    {continueTarget.courses?.title || continueTarget.course_id}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Next: {continueTarget.nextLessonTitle} · {continueTarget.progress || 0}% complete
                  </p>
                </div>
                <Link
                  to={`/learn/${continueTarget.course_id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#22D3EE] px-5 py-2.5 text-xs font-semibold text-[#070A12] hover:brightness-110"
                >
                  <Play className="h-4 w-4" /> Launch Studio
                </Link>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
                <h2 className="font-display text-lg font-bold text-white">Start Your First Course</h2>
                <p className="mt-1 text-xs text-slate-400">
                  {allCourses.length > 0
                    ? `Browse ${allCourses.length} available courses in the Academy to begin tracking real progress.`
                    : 'No courses published yet — Admins can publish courses from the Control Panel.'}
                </p>
                <Link
                  to="/academy"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12]"
                >
                  Open Academy Catalog <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}

            {/* Personalized Recommendations based on Onboarding Interests */}
            {allCourses.length > 0 && (profile?.onboarding_profile?.interests?.length || 0) > 0 && (
              <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] text-cyan-300 uppercase">
                      Recommended For You
                    </span>
                    <h2 className="mt-0.5 font-display text-base font-bold text-white">
                      Matched to your interests ({profile?.onboarding_profile?.expertise?.replace('_', ' ') || 'builder'})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOnboardingOpen(true)}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Retake
                  </button>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {allCourses
                    .filter((c) => {
                      const ints = profile?.onboarding_profile?.interests || [];
                      return ints.includes(c.category || '') || preferredTrack?.courseIds.includes(c.id);
                    })
                    .slice(0, 3)
                    .map((c) => (
                      <Link
                        key={c.id}
                        to={enrollments.some((e) => e.course_id === c.id) ? `/learn/${c.id}` : `/academy?q=${encodeURIComponent(c.title)}`}
                        className="rounded-xl border border-slate-800 bg-[#070A12] p-3.5 transition hover:border-cyan-500/40"
                      >
                        <div className="font-mono text-[10px] text-[#FF7E5F]">
                          {c.level || 'Beginner'}
                        </div>
                        <div className="mt-1 font-display text-sm font-bold text-white">
                          {c.title}
                        </div>
                        <div className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                          {c.description}
                        </div>
                      </Link>
                    ))}
                </div>
              </div>
            )}

            {/* DB-Driven Track Roadmap */}
            {preferredTrack && (
              <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] text-[#FF7E5F] uppercase">
                      Active Career Track
                    </span>
                    <h2 className="mt-0.5 font-display text-lg font-bold text-white">
                      {preferredTrack.title}
                    </h2>
                  </div>
                  <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-xs font-semibold text-cyan-300">
                    {trackCompletionPct}% Track Mastery
                  </span>
                </div>

                {trackCourseSteps.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-400">
                    No courses have been assigned to this track yet. Admins can assign courses in Control → Tracks.
                  </p>
                ) : (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {trackCourseSteps.map((step, i) => (
                      <Link
                        key={step.courseId}
                        to={
                          step.enrolled
                            ? `/learn/${step.courseId}`
                            : `/academy?track=${preferredTrack.slug}`
                        }
                        className={`rounded-xl border p-3.5 transition ${
                          step.progress >= 100
                            ? 'border-emerald-500/40 bg-emerald-500/10'
                            : step.enrolled
                            ? 'border-cyan-500/35 bg-[#070A12]'
                            : 'border-slate-800 bg-[#070A12]/60 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="text-slate-400">STEP 0{i + 1}</span>
                          <span
                            className={
                              step.progress >= 100
                                ? 'text-emerald-300'
                                : step.enrolled
                                ? 'text-cyan-300'
                                : 'text-slate-500'
                            }
                          >
                            {step.progress >= 100
                              ? 'DONE'
                              : step.enrolled
                              ? `${step.progress}%`
                              : 'ENROLL'}
                          </span>
                        </div>
                        <div className="mt-1.5 font-display text-sm font-bold text-white">
                          {step.title}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Recent Activity Stream */}
            <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
              <h2 className="font-display text-base font-bold text-white">Recent Activity</h2>
              {activityLogs.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">
                  Your lesson completions, lab passes, and enrollments will appear here as you learn.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {activityLogs.slice(0, 6).map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070A12] px-3.5 py-2 text-xs"
                    >
                      <span className="text-slate-200">
                        {act.activity_type.replace('_', ' ')} ·{' '}
                        <span className="font-mono text-cyan-300">{act.course_id || 'studio'}</span>
                      </span>
                      <span className="font-mono text-[10px] text-[#FF7E5F]">
                        +{act.xp_earned} XP
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-6 lg:col-span-4">
            <ActivityHeatmap logs={activityLogs} />

            {/* Dynamic Quick Sandbox */}
            <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-5">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-cyan-400" />
                <h3 className="font-display text-sm font-bold text-white">Quick Sandbox</h3>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Launch a scratchpad aligned to your enrolled or available courses.
              </p>
              {sandboxCandidates.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No courses available yet.</p>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {sandboxCandidates.map((sb) => (
                    <button
                      key={sb.id}
                      type="button"
                      onClick={() => setQuickSandboxId(sb.id)}
                      className="rounded-xl border border-slate-800 bg-[#070A12] p-3 text-left transition hover:border-cyan-500/40"
                    >
                      <div className="truncate font-mono text-[10px] font-bold text-cyan-300">
                        {sb.category}
                      </div>
                      <div className="mt-0.5 truncate text-xs font-semibold text-white">
                        {sb.title}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Live Quests */}
            <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-white">Daily Quests</h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('quests')}
                  className="text-xs text-cyan-400 hover:underline"
                >
                  All
                </button>
              </div>
              {quests.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No active quests configured.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {quests.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => toggleQuest(q)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                        q.completed
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
                          : 'border-slate-800 bg-[#070A12] text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            q.completed ? 'text-emerald-400' : 'text-slate-600'
                          }`}
                        />
                        <span className={q.completed ? 'line-through' : ''}>{q.title}</span>
                      </span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] text-[#FF7E5F]">
                        +{q.xp_reward}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Verified Skills Passport (Zero fake uncompleted skills) */}
            <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-5">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#FF7E5F]" />
                <h3 className="font-display text-sm font-bold text-white">Verified Skills</h3>
              </div>
              {earnedSkills.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">
                  Complete a course or pass interactive labs to unlock verified skill badges.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {earnedSkills.map((sk) => (
                    <span
                      key={sk}
                      className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MY COURSES */}
      {activeTab === 'courses' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-white">
              Enrolled Courses ({filteredEnrollments.length})
            </h2>
            <div className="flex gap-1.5">
              {['all', 'Beginner', 'Intermediate', 'Expert'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    levelFilter === lvl
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'border border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {lvl === 'all' ? 'All Levels' : lvl}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-[#0E1422]" />
              ))}
            </div>
          ) : filteredEnrollments.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-10 text-center">
              <p className="text-sm text-slate-400">No enrolled courses match this filter.</p>
              <Link
                to="/academy"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#FF7E5F] px-5 py-2 text-xs font-semibold text-[#070A12]"
              >
                Explore Academy Catalog <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredEnrollments.map((item) => (
                <div
                  key={item.course_id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-[#070A12] text-cyan-400">
                        <CourseIcon icon={item.courses?.icon} category={item.courses?.category} />
                      </div>
                      <span className="font-mono text-xs font-semibold text-cyan-300">
                        {item.progress || 0}%
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-white">
                      {item.courses?.title || item.course_id}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">Next: {item.nextLessonTitle}</p>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FF7E5F] to-[#22D3EE]"
                        style={{ width: `${item.progress || 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
                    <button
                      type="button"
                      onClick={() => setUnenrollTarget(item)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Unenroll
                    </button>
                    <Link
                      to={`/learn/${item.course_id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-3.5 py-1.5 text-xs font-semibold text-[#070A12]"
                    >
                      <Play className="h-3.5 w-3.5" /> Studio
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* QUESTS */}
      {activeTab === 'quests' && (
        <div className="mt-6 max-w-2xl space-y-3">
          {quests.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-8 text-sm text-slate-400">
              No daily quests are active right now.
            </div>
          ) : (
            quests.map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => toggleQuest(q)}
                className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left transition ${
                  q.completed
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-slate-800 bg-[#0E1422] hover:border-slate-700'
                }`}
              >
                <span className="flex items-center gap-3">
                  <CheckCircle2
                    className={`h-5 w-5 ${q.completed ? 'text-emerald-400' : 'text-slate-600'}`}
                  />
                  <span
                    className={`text-sm font-medium ${
                      q.completed ? 'text-emerald-100 line-through' : 'text-white'
                    }`}
                  >
                    {q.title}
                  </span>
                </span>
                <span className="font-mono text-xs font-semibold text-[#FF7E5F]">
                  +{q.xp_reward} XP
                </span>
              </button>
            ))
          )}
        </div>
      )}

      {/* ACCOUNT & CUSTOMIZATION */}
      {activeTab === 'account' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleUpdateProfile}
            className="space-y-4 rounded-2xl border border-slate-800 bg-[#0E1422] p-6 text-xs"
          >
            <h2 className="font-display text-lg font-bold text-white">Profile &amp; Social Links</h2>
            <div>
              <label htmlFor="acc-name" className="mb-1 block text-slate-400">
                Full Name
              </label>
              <input
                id="acc-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-sm text-white outline-none focus:border-[#22D3EE]"
              />
            </div>
            <div>
              <label htmlFor="acc-username" className="mb-1 block text-slate-400">
                Public Handle (for /u/handle)
              </label>
              <input
                id="acc-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                placeholder="e.g. amir_dev"
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-sm text-white outline-none focus:border-[#22D3EE]"
              />
            </div>
            <div>
              <label htmlFor="acc-bio" className="mb-1 block text-slate-400">
                Engineering Bio
              </label>
              <textarea
                id="acc-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="What are you learning or building?"
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-sm text-white outline-none focus:border-[#22D3EE]"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="acc-gh" className="mb-1 block text-slate-400">
                  GitHub URL
                </label>
                <input
                  id="acc-gh"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white outline-none focus:border-[#22D3EE]"
                />
              </div>
              <div>
                <label htmlFor="acc-li" className="mb-1 block text-slate-400">
                  LinkedIn URL
                </label>
                <input
                  id="acc-li"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white outline-none focus:border-[#22D3EE]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="acc-port" className="mb-1 block text-slate-400">
                Portfolio / Website URL
              </label>
              <input
                id="acc-port"
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://yourportfolio.dev"
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-white outline-none focus:border-[#22D3EE]"
              />
            </div>
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070A12] px-3.5 py-2.5 text-slate-300">
              <span>Make Skills Passport Public</span>
              <input
                type="checkbox"
                checked={publicPassport}
                onChange={(e) => setPublicPassport(e.target.checked)}
              />
            </label>
            {publicPassport && user && (
              <div className="flex items-center justify-between rounded-xl border border-cyan-500/25 bg-cyan-500/5 px-3.5 py-2 text-[11px] text-cyan-300">
                <span>Public Passport URL: /u/{username.trim() || user.id}</span>
                <Link
                  to={`/u/${encodeURIComponent(username.trim() || user.id)}`}
                  className="font-semibold underline hover:text-white"
                >
                  Open →
                </Link>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="submit"
                disabled={savingAccount}
                className="rounded-xl bg-[#FF7E5F] px-5 py-2 text-xs font-semibold text-[#070A12]"
              >
                Save Profile
              </button>
              <button
                type="button"
                onClick={() => setOnboardingOpen(true)}
                className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs text-slate-300 hover:text-white"
              >
                Retake Path Personalization
              </button>
            </div>
          </form>

          <form
            onSubmit={handlePasswordChange}
            className="space-y-4 rounded-2xl border border-slate-800 bg-[#0E1422] p-6"
          >
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <KeyRound className="h-4 w-4 text-cyan-400" /> Update Password
            </h2>
            <div>
              <label htmlFor="acc-pass" className="mb-1.5 block text-xs text-slate-400">
                New Password (min 8 chars)
              </label>
              <input
                id="acc-pass"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-sm text-white outline-none focus:border-[#22D3EE]"
              />
            </div>
            <div>
              <label htmlFor="acc-pass2" className="mb-1.5 block text-xs text-slate-400">
                Confirm New Password
              </label>
              <input
                id="acc-pass2"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-sm text-white outline-none focus:border-[#22D3EE]"
              />
            </div>
            <button
              type="submit"
              disabled={savingAccount}
              className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-5 py-2 text-xs font-semibold text-cyan-200"
            >
              Update Password
            </button>
          </form>
        </div>
      )}

      {/* Quick Sandbox Modal */}
      <ModalDialog
        open={Boolean(quickSandboxId)}
        onClose={() => setQuickSandboxId(null)}
        title="Quick Sandbox Scratchpad"
        subtitle="Test code live inside the browser."
        maxWidthClass="max-w-3xl"
      >
        {quickSandboxId && (
          <div className="h-[460px] overflow-hidden rounded-xl border border-slate-800">
            <SandboxRunner courseId={quickSandboxId} activeLesson={null} />
          </div>
        )}
      </ModalDialog>

      <ModalDialog
        open={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        title="Update Profile Avatar"
        subtitle="Upload an image to Studio Storage or paste an image URL."
      >
        <form onSubmit={handleAvatarSave} className="space-y-4 text-xs">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#070A12] px-4 py-4 text-center transition hover:border-[#22D3EE]">
            <span className="font-semibold text-white">
              {uploadingAvatar ? 'Uploading image...' : 'Upload Image File (PNG, JPG, WebP, max 2 MB)'}
            </span>
            <span className="mt-1 text-[11px] text-slate-400">
              Stored in your PcCharm avatars bucket
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              disabled={uploadingAvatar}
              onChange={handleAvatarUpload}
              className="sr-only"
            />
          </label>
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-800" />
            <span className="mx-3 shrink font-mono text-[10px] uppercase text-slate-500">
              or image url
            </span>
            <div className="flex-grow border-t border-slate-800" />
          </div>
          <input
            type="url"
            value={avatarUrlInput}
            onChange={(e) => setAvatarUrlInput(e.target.value)}
            placeholder="https://avatars.githubusercontent.com/..."
            className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#22D3EE]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAvatarModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadingAvatar}
              className="rounded-xl bg-[#FF7E5F] px-5 py-2 font-semibold text-[#070A12] disabled:opacity-50"
            >
              Save Avatar
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(unenrollTarget)}
        onClose={() => setUnenrollTarget(null)}
        title="Confirm Unenrollment"
        subtitle="Your progress for this course will be removed."
      >
        <p className="text-sm text-slate-300">
          Are you sure you want to unenroll from{' '}
          <strong className="text-white">
            {unenrollTarget?.courses?.title || unenrollTarget?.course_id}
          </strong>
          ?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => setUnenrollTarget(null)}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={unenrolling}
            onClick={confirmUnenroll}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
          >
            {unenrolling ? 'Removing...' : 'Unenroll'}
          </button>
        </div>
      </ModalDialog>

      <ModalDialog
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        title="Notifications Inbox"
        subtitle={`${unreadCount} unread`}
      >
        <div className="space-y-3">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="text-xs font-semibold text-cyan-400 hover:underline"
            >
              Mark all as read
            </button>
          )}
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-400">No messages yet.</p>
          ) : (
            notifications.map((n) => {
              const isRead = notifReads.includes(n.id);
              return (
                <div
                  key={n.id}
                  onClick={() => markRead(n.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    isRead
                      ? 'border-slate-800 bg-[#070A12] opacity-75'
                      : 'border-cyan-500/40 bg-cyan-500/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-white">{n.title}</strong>
                    <span className="font-mono text-[10px] text-slate-400">
                      {new Date(n.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{n.body}</p>
                </div>
              );
            })
          )}
        </div>
      </ModalDialog>

      <ModalDialog
        open={isPasswordRecovery}
        onClose={clearPasswordRecovery}
        title="Set a New Password"
        subtitle="Password recovery session detected."
      >
        <form onSubmit={handlePasswordChange} className="space-y-4">
          <input
            type="password"
            required
            placeholder="New password (min 8 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-sm text-white"
          />
          <input
            type="password"
            required
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2 text-sm text-white"
          />
          <button
            type="submit"
            disabled={savingAccount}
            className="w-full rounded-xl bg-[#FF7E5F] py-2.5 text-sm font-semibold text-[#070A12]"
          >
            Save New Password
          </button>
        </form>
      </ModalDialog>

      {user && (
        <OnboardingModal
          open={onboardingOpen}
          onClose={() => {
            setOnboardingOpen(false);
            setOnboardingDismissed(true);
            sessionStorage.setItem('pccharm_onboarding_dismissed', '1');
          }}
          userId={user.id}
          tracks={tracks}
          initialProfile={profile?.onboarding_profile}
          onSaved={(_ob: OnboardingProfile, matchedTrack: string) => {
            if (matchedTrack) setPreferredTrackSlug(matchedTrack);
            refreshProfile();
            setToast({ type: 'success', message: 'Your personalized learning path is ready!' });
          }}
        />
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};
