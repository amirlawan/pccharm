import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Users,
  GraduationCap,
  BookOpen,
  ListChecks,
  Bell,
  Megaphone,
  Inbox,
  Settings,
  ArrowLeft,
  Shield,
  Tags,
  FileText,
  Palette,
  Compass,
  Terminal,
} from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';
import { ToastBanner, ToastState } from '../../components/ui/Toast';
import { OverviewPanel } from './panels/OverviewPanel';
import { UsersPanel } from './panels/UsersPanel';
import { CoursesPanel } from './panels/CoursesPanel';
import { LessonsPanel } from './panels/LessonsPanel';
import { LabsPanel } from './panels/LabsPanel';
import { TracksPanel } from './panels/TracksPanel';
import { TaxonomyPanel } from './panels/TaxonomyPanel';
import { PostsPanel } from './panels/PostsPanel';
import { VisualsPanel } from './panels/VisualsPanel';
import { EnrollmentsPanel } from './panels/EnrollmentsPanel';
import { WaitlistPanel } from './panels/WaitlistPanel';
import { AnnouncementsPanel } from './panels/AnnouncementsPanel';
import { InboxPanel } from './panels/InboxPanel';
import { SettingsPanel } from './panels/SettingsPanel';

export type AdminTabId =
  | 'overview'
  | 'tracks'
  | 'courses'
  | 'lessons'
  | 'labs'
  | 'taxonomy'
  | 'posts'
  | 'users'
  | 'enrollments'
  | 'waitlist'
  | 'announcements'
  | 'inbox'
  | 'visuals'
  | 'settings';

interface TabDef {
  id: AdminTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: ('super_admin' | 'main_admin' | 'content_creator' | 'moderator')[];
}

const ALL_TABS: TabDef[] = [
  { id: 'overview', label: 'Overview', icon: Activity, roles: ['super_admin', 'main_admin'] },
  { id: 'tracks', label: 'Career Tracks', icon: Compass, roles: ['super_admin', 'main_admin', 'content_creator'] },
  { id: 'courses', label: 'Courses', icon: GraduationCap, roles: ['super_admin', 'main_admin', 'content_creator'] },
  { id: 'lessons', label: 'Lessons', icon: BookOpen, roles: ['super_admin', 'main_admin', 'content_creator'] },
  { id: 'labs', label: 'Lab Library', icon: Terminal, roles: ['super_admin', 'main_admin', 'content_creator'] },
  { id: 'taxonomy', label: 'Categories & Tags', icon: Tags, roles: ['super_admin', 'main_admin', 'content_creator'] },
  { id: 'posts', label: 'Engineering Notes', icon: FileText, roles: ['super_admin', 'main_admin', 'content_creator'] },
  { id: 'users', label: 'Users & Roles', icon: Users, roles: ['super_admin', 'main_admin'] },
  { id: 'enrollments', label: 'Enrollments', icon: ListChecks, roles: ['super_admin', 'main_admin'] },
  { id: 'waitlist', label: 'Waitlist & Leads', icon: Bell, roles: ['super_admin', 'main_admin', 'moderator'] },
  { id: 'announcements', label: 'Announcements', icon: Megaphone, roles: ['super_admin', 'main_admin'] },
  { id: 'inbox', label: 'Inbox & Support', icon: Inbox, roles: ['super_admin', 'main_admin', 'moderator'] },
  { id: 'visuals', label: 'Site Visuals & Themes', icon: Palette, roles: ['super_admin', 'main_admin'] },
  { id: 'settings', label: 'Settings & Backups', icon: Settings, roles: ['super_admin', 'main_admin'] },
];

export const AdminPage: React.FC = () => {
  const { role } = useAuth();

  const allowedTabs = useMemo(() => {
    const normalized =
      role === 'superadmin' ? 'super_admin' : role === 'admin' ? 'main_admin' : role;
    return ALL_TABS.filter((t) =>
      t.roles.includes(normalized as 'super_admin' | 'main_admin' | 'content_creator' | 'moderator')
    );
  }, [role]);

  const [activeTab, setActiveTab] = useState<AdminTabId>(
    () => allowedTabs[0]?.id || 'courses'
  );
  const [selectedCourseForLessons, setSelectedCourseForLessons] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  const currentTab = allowedTabs.some((t) => t.id === activeTab)
    ? activeTab
    : allowedTabs[0]?.id || 'courses';

  const notify = (message: string, type: ToastState['type'] = 'success') => {
    setToast({ message, type });
  };

  const openLessonsForCourse = (courseId: string) => {
    setSelectedCourseForLessons(courseId);
    setActiveTab('lessons');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#070A12] text-slate-100 lg:flex-row">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-[#0B1020] lg:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-800 px-5 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <div className="font-display text-sm font-bold text-white">PcCharm Control</div>
            <div className="font-mono text-[10px] text-[#FF7E5F] uppercase">
              {role.replace('_', ' ')}
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Admin sections">
          {allowedTabs.map((tab) => {
            const Icon = tab.icon;
            const active = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <Link
            to="/dashboard"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#0E1422] py-2 text-xs font-semibold text-slate-300 hover:border-slate-600 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Exit to Dashboard
          </Link>
        </div>
      </aside>

      {/* Mobile Top Nav */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1020] px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-cyan-400" />
          <span className="font-display text-sm font-bold text-white">Control</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Select admin section"
            value={currentTab}
            onChange={(e) => setActiveTab(e.target.value as AdminTabId)}
            className="rounded-lg border border-slate-700 bg-[#0E1422] px-2.5 py-1.5 text-xs text-white"
          >
            {allowedTabs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <Link
            to="/dashboard"
            className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300"
          >
            Exit
          </Link>
        </div>
      </div>

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-y-auto p-5 sm:p-8">
        <div className="mx-auto max-w-6xl">
          {currentTab === 'overview' && <OverviewPanel onNavigate={setActiveTab} />}
          {currentTab === 'tracks' && <TracksPanel notify={notify} />}
          {currentTab === 'users' && <UsersPanel notify={notify} />}
          {currentTab === 'courses' && (
            <CoursesPanel notify={notify} onManageLessons={openLessonsForCourse} />
          )}
          {currentTab === 'lessons' && (
            <LessonsPanel
              notify={notify}
              selectedCourseId={selectedCourseForLessons}
              onSelectCourse={setSelectedCourseForLessons}
              onOpenLabs={() => setActiveTab('labs')}
            />
          )}
          {currentTab === 'labs' && <LabsPanel notify={notify} />}
          {currentTab === 'taxonomy' && <TaxonomyPanel notify={notify} />}
          {currentTab === 'posts' && <PostsPanel notify={notify} />}
          {currentTab === 'enrollments' && <EnrollmentsPanel notify={notify} />}
          {currentTab === 'waitlist' && <WaitlistPanel notify={notify} />}
          {currentTab === 'announcements' && <AnnouncementsPanel notify={notify} />}
          {currentTab === 'inbox' && <InboxPanel notify={notify} />}
          {currentTab === 'visuals' && <VisualsPanel notify={notify} />}
          {currentTab === 'settings' && <SettingsPanel notify={notify} />}
        </div>
      </main>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};
