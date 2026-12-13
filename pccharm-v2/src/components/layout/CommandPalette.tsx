import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Compass, BookOpen, Shield, Award, LayoutDashboard } from 'lucide-react';
import { ModalDialog } from '../ui/ModalDialog';
import { fetchTracks } from '../../services/tracksService';
import { useAuth } from '../../features/auth/AuthContext';
import { supabase } from '../../lib/supabase';
import type { CareerTrack, Course } from '../../types/database';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const [query, setQuery] = useState('');
  const [courses, setCourses] = useState<Course[]>([]);
  const [tracks, setTracks] = useState<CareerTrack[]>([]);

  useEffect(() => {
    if (!open || courses.length > 0) return;
    Promise.all([
      supabase
        .from('courses')
        .select('id, title, category_label, level, is_visible, is_placeholder'),
      fetchTracks(),
    ]).then(([cRes, tList]) => {
      if (cRes.data) {
        setCourses(
          (cRes.data as Course[]).filter((c) => c.is_visible !== false && !c.is_placeholder)
        );
      }
      setTracks(tList);
    });
  }, [open, courses.length]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const navItems = useMemo(() => {
    const base = [
      { label: 'Home', hint: 'Platform overview', path: '/', icon: Compass },
      { label: 'Academy Catalog', hint: 'Tracks & courses', path: '/academy', icon: BookOpen },
      { label: 'Ecosystem: AI Forge & SecLab', hint: 'Applied sandboxes', path: '/ecosystem', icon: Shield },
      { label: 'Engineering Blog', hint: 'Articles & notes', path: '/blog', icon: BookOpen },
      { label: 'PcCharm Connect', hint: 'Network & collaboration', path: '/connect', icon: Compass },
    ];
    if (user) {
      base.push(
        { label: 'Learner Dashboard', hint: 'Progress, quests & labs', path: '/dashboard', icon: LayoutDashboard },
        { label: 'Certificates', hint: 'Earned credentials', path: '/certificates', icon: Award }
      );
    }
    if (isAdmin) {
      base.push({ label: 'Admin Control Panel', hint: 'Manage users, courses & system', path: '/admin', icon: Shield });
    }
    return base;
  }, [user, isAdmin]);

  const q = query.trim().toLowerCase();

  const matchingNav = navItems.filter(
    (item) => !q || item.label.toLowerCase().includes(q) || item.hint.toLowerCase().includes(q)
  );
  const matchingTracks = tracks.filter(
    (t) => !q || t.title.toLowerCase().includes(q) || t.tagline.toLowerCase().includes(q)
  );
  const matchingCourses = courses
    .filter(
      (c) =>
        !q ||
        c.title.toLowerCase().includes(q) ||
        (c.category_label || '').toLowerCase().includes(q)
    )
    .slice(0, 6);

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Quick Command"
      subtitle="Jump to any track, course, workspace, or community channel"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            autoFocus
            aria-label="Search courses, career tracks, or pages"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses, career tracks, or pages..."
            className="w-full rounded-xl border border-slate-700 bg-[#070A12] py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
          />
        </div>

        <div className="space-y-4" role="region" aria-label="Command search results">
          {matchingNav.length > 0 && (
            <div>
              <p className="mb-1.5 font-mono text-[11px] tracking-wider text-slate-500 uppercase">
                Navigation
              </p>
              <div className="space-y-1">
                {matchingNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => go(item.path)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition hover:bg-slate-800/80"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-[#22D3EE]" />
                        <span className="font-medium text-slate-100">{item.label}</span>
                        <span className="text-xs text-slate-500">{item.hint}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {matchingTracks.length > 0 && (
            <div>
              <p className="mb-1.5 font-mono text-[11px] tracking-wider text-slate-500 uppercase">
                Career Tracks
              </p>
              <div className="space-y-1">
                {matchingTracks.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => go(`/academy?track=${track.slug}`)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition hover:bg-slate-800/80"
                  >
                    <div>
                      <span className="font-medium text-slate-100">{track.title}</span>
                      <span className="ml-2 font-mono text-xs text-[#FF7E5F]">
                        {track.courseIds.length} courses
                      </span>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingCourses.length > 0 && (
            <div>
              <p className="mb-1.5 font-mono text-[11px] tracking-wider text-slate-500 uppercase">
                Courses
              </p>
              <div className="grid gap-1 sm:grid-cols-2">
                {matchingCourses.map((course) => (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => go(user ? `/learn/${course.id}` : `/academy?q=${encodeURIComponent(course.title)}`)}
                    className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/50 px-3 py-2 text-left text-sm transition hover:border-[#22D3EE]/50 hover:bg-slate-800/70"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-100">{course.title}</div>
                      <div className="truncate text-xs text-slate-500">{course.category_label}</div>
                    </div>
                    <span className="ml-2 shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      {course.level || 'Core'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalDialog>
  );
};
