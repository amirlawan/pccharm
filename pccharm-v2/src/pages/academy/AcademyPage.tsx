import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  ArrowRight,
  CheckCircle2,
  Play,
  Sparkles,
  Layers,
  Filter,
  Clock,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../features/auth/AuthContext';
import { enrollInCourse, getUserEnrollments } from '../../services/academyService';
import { fetchTracks } from '../../services/tracksService';
import { submitLead } from '../../services/leadsService';
import { CourseIcon } from '../../components/ui/CourseIcon';
import { ToastBanner, ToastState } from '../../components/ui/Toast';
import type { CareerTrack, Course } from '../../types/database';

export const AcademyPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTrack = searchParams.get('track') || '';
  const initialQuery = searchParams.get('q') || '';

  const [courses, setCourses] = useState<Course[]>([]);
  const [tracks, setTracks] = useState<CareerTrack[]>([]);
  const [enrolledIds, setEnrolledIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'courses' | 'tracks'>(initialTrack ? 'tracks' : 'courses');
  const [selectedTrackSlug, setSelectedTrackSlug] = useState(initialTrack);
  const [search, setSearch] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistDone, setWaitlistDone] = useState(false);

  useEffect(() => {
    const loadCatalog = async () => {
      setLoading(true);
      const [{ data, error }, tList] = await Promise.all([
        supabase.from('courses').select('*').order('title', { ascending: true }),
        fetchTracks(),
      ]);

      if (!error && data) {
        setCourses(data as Course[]);
      }
      setTracks(tList);
      setLoading(false);
    };
    loadCatalog();
  }, []);

  useEffect(() => {
    if (authLoading || !user) return;
    getUserEnrollments(user.id).then(setEnrolledIds);
  }, [user, authLoading]);

  const visibleCourses = useMemo(
    () => courses.filter((c) => c.is_visible !== false),
    [courses]
  );

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    visibleCourses.forEach((c) => {
      if (c.category && !c.is_placeholder) {
        map.set(c.category, c.category_label || c.category);
      }
    });
    return Array.from(map.entries());
  }, [visibleCourses]);

  const activeTrack = useMemo(
    () => tracks.find((t) => t.slug === selectedTrackSlug) || null,
    [tracks, selectedTrackSlug]
  );

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleCourses.filter((c) => {
      if (activeTrack && !activeTrack.courseIds.includes(c.id)) return false;
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (levelFilter !== 'all') {
        const lvl = (c.level || '').toLowerCase();
        if (levelFilter === 'Expert') {
          if (lvl !== 'expert' && lvl !== 'advanced') return false;
        } else if (lvl !== levelFilter.toLowerCase()) {
          return false;
        }
      }
      if (q) {
        const matchTitle = c.title.toLowerCase().includes(q);
        const matchDesc = (c.description || '').toLowerCase().includes(q);
        if (!matchTitle && !matchDesc) return false;
      }
      return true;
    });
  }, [visibleCourses, activeTrack, categoryFilter, levelFilter, search]);

  const featuredCourse = useMemo(() => {
    const real = visibleCourses.filter((c) => !c.is_placeholder);
    return (
      real.find((c) => c.is_featured) ||
      real.find((c) => c.id === 'python') ||
      real.find((c) => c.id === 'html') ||
      real[0] ||
      null
    );
  }, [visibleCourses]);

  const handleEnroll = async (courseId: string) => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent('/academy')}`);
      return;
    }
    setEnrollingId(courseId);
    const { error } = await enrollInCourse(courseId, user.id);
    setEnrollingId(null);

    if (error) {
      setToast({ type: 'error', message: error.message || 'Could not enroll right now.' });
    } else {
      setEnrolledIds((prev) => (prev.includes(courseId) ? prev : [...prev, courseId]));
      setToast({
        type: 'success',
        message: 'Enrolled! Launch the Learning Studio whenever you are ready.',
      });
    }
  };

  const handleWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistEmail.trim()) return;
    const { error } = await submitLead(waitlistEmail.trim(), 'academy_upcoming');
    if (!error) {
      setWaitlistDone(true);
      setWaitlistEmail('');
    }
  };

  const selectTrack = (slug: string) => {
    setSelectedTrackSlug(slug);
    setViewMode('courses');
    if (slug) {
      setSearchParams({ track: slug });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 border-b border-slate-800 pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="font-mono text-xs font-semibold tracking-widest text-cyan-400 uppercase">
            PcCharm™ Academy
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-white sm:text-4xl">
            Courses &amp; Career Tracks
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Follow a role-based Career Track or pick individual skill modules—each powered by live browser sandboxes and assessments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl border border-slate-800 bg-[#0E1422] p-1">
            <button
              type="button"
              onClick={() => setViewMode('courses')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                viewMode === 'courses'
                  ? 'bg-[#FF7E5F] text-[#070A12]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Course Catalog ({visibleCourses.filter((c) => !c.is_placeholder).length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tracks')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                viewMode === 'tracks'
                  ? 'bg-[#FF7E5F] text-[#070A12]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Career Tracks ({tracks.length})
            </button>
          </div>
        </div>
      </div>

      {/* Featured Course Spotlight */}
      {featuredCourse && viewMode === 'courses' && !activeTrack && (
        <div className="mt-8 flex flex-col justify-between gap-6 rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0E1422] to-[#131C30] p-6 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FF7E5F] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#070A12]">
                <Sparkles className="h-3 w-3" /> FEATURED TRACK
              </span>
              {featuredCourse.level && (
                <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[11px] text-cyan-300">
                  {featuredCourse.level}
                </span>
              )}
              <span className="font-mono text-xs text-slate-400">
                +{featuredCourse.xp_reward || 100} XP
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-white">{featuredCourse.title}</h2>
            <p className="max-w-2xl text-sm text-slate-300">{featuredCourse.description}</p>
          </div>

          <div className="shrink-0">
            {enrolledIds.includes(featuredCourse.id) ? (
              <Link
                to={`/learn/${featuredCourse.id}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#22D3EE] px-5 py-2.5 text-sm font-semibold text-[#070A12] transition hover:brightness-110"
              >
                <Play className="h-4 w-4" /> Continue Studio
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => handleEnroll(featuredCourse.id)}
                disabled={enrollingId === featuredCourse.id}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF7E5F] px-5 py-2.5 text-sm font-semibold text-[#070A12] transition hover:brightness-110"
              >
                {enrollingId === featuredCourse.id ? 'Enrolling...' : 'Enroll Free'}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Career Tracks View */}
      {viewMode === 'tracks' && (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {tracks.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-10 text-center text-sm text-slate-400 md:col-span-2">
              No Career Tracks have been published yet. Admins can create Tracks inside Control → Tracks.
            </div>
          ) : (
            tracks.map((track) => {
            const trackCourses = track.courseIds
              .map((id) => visibleCourses.find((c) => c.id === id))
              .filter(Boolean) as Course[];
            const enrolledInTrack = trackCourses.filter((c) => enrolledIds.includes(c.id)).length;

            return (
              <div
                key={track.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 font-mono text-xs text-cyan-300">
                      <Layers className="h-3.5 w-3.5" />
                      {track.roleOutcome}
                    </span>
                    <span className="flex items-center gap-1 font-mono text-xs text-slate-400">
                      <Clock className="h-3.5 w-3.5" /> ~{track.estimatedHours}h
                    </span>
                  </div>
                  <h2 className="mt-4 font-display text-2xl font-bold text-white">{track.title}</h2>
                  <p className="mt-2 text-sm text-slate-400">{track.description}</p>

                  <div className="mt-5 space-y-2">
                    <div className="font-mono text-[11px] text-slate-500 uppercase">
                      Included Modules ({trackCourses.length || track.courseIds.length})
                      {user && ` · ${enrolledInTrack} enrolled`}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {track.courseIds.map((cid) => {
                        const found = visibleCourses.find((c) => c.id === cid);
                        const isEnrolled = enrolledIds.includes(cid);
                        return (
                          <span
                            key={cid}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs ${
                              isEnrolled
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                : 'border-slate-800 bg-[#070A12] text-slate-300'
                            }`}
                          >
                            {isEnrolled && <CheckCircle2 className="h-3 w-3" />}
                            {found?.title || cid.toUpperCase()}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4">
                  <span className="text-xs text-slate-400">
                    Skills: {track.skills.slice(0, 3).join(' · ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => selectTrack(track.slug)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12]"
                  >
                    Filter Track Courses <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
          )}
        </div>
      )}

      {/* Courses Catalog View */}
      {viewMode === 'courses' && (
        <>
          {activeTrack && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-4 py-3 text-sm">
              <div>
                <span className="font-mono text-xs text-cyan-300 uppercase">Active Track Filter:</span>{' '}
                <strong className="text-white">{activeTrack.title}</strong>
              </div>
              <button
                type="button"
                onClick={() => selectTrack('')}
                className="rounded-lg border border-cyan-500/40 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                Show All Courses
              </button>
            </div>
          )}

          {/* Filter Toolbar */}
          <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 inline-flex items-center gap-1 font-mono text-xs text-slate-500">
                <Filter className="h-3.5 w-3.5" /> Category:
              </span>
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  categoryFilter === 'all'
                    ? 'bg-[#FF7E5F] text-[#070A12]'
                    : 'border border-slate-800 bg-[#0E1422] text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              {categories.map(([slug, label]) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => setCategoryFilter(slug)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    categoryFilter === slug
                      ? 'bg-[#FF7E5F] text-[#070A12]'
                      : 'border border-slate-800 bg-[#0E1422] text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-nowrap">
              <select
                aria-label="Filter by difficulty level"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="rounded-xl border border-slate-800 bg-[#0E1422] px-3 py-2 text-xs font-medium text-slate-200 outline-none focus:border-[#22D3EE]"
              >
                <option value="all">All Levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Expert">Advanced / Expert</option>
              </select>

              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search courses..."
                  className="w-full rounded-xl border border-slate-800 bg-[#0E1422] py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
                />
              </div>
            </div>
          </div>

          {/* Course Grid */}
          {loading ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-56 animate-pulse rounded-2xl border border-slate-800 bg-[#0E1422]" />
              ))}
            </div>
          ) : (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course) => {
                if (course.is_placeholder) {
                  return (
                    <div
                      key={course.id}
                      className="flex flex-col justify-between rounded-2xl border border-dashed border-slate-700 bg-[#0B1020] p-6"
                    >
                      <div>
                        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                          UPCOMING TRACKS
                        </span>
                        <h3 className="mt-3 font-display text-lg font-bold text-white">
                          {course.title}
                        </h3>
                        <p className="mt-1.5 text-xs text-slate-400">{course.description}</p>
                      </div>

                      {waitlistDone ? (
                        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                          Waitlist confirmed! We will email you on release.
                        </div>
                      ) : (
                        <form onSubmit={handleWaitlist} className="mt-4 flex gap-2">
                          <input
                            type="email"
                            required
                            value={waitlistEmail}
                            onChange={(e) => setWaitlistEmail(e.target.value)}
                            placeholder="Notify email..."
                            className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-[#070A12] px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
                          />
                          <button
                            type="submit"
                            className="rounded-xl bg-[#FF7E5F] px-3 py-1.5 text-xs font-semibold text-[#070A12]"
                          >
                            Notify
                          </button>
                        </form>
                      )}
                    </div>
                  );
                }

                const isEnrolled = enrolledIds.includes(course.id);

                return (
                  <article
                    key={course.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-6 transition hover:border-cyan-500/40"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-[#070A12] text-[#22D3EE]">
                          <CourseIcon icon={course.icon} category={course.category} />
                        </div>
                        <div className="flex items-center gap-1.5">
                          {course.badge && (
                            <span className="rounded-full bg-[#FF7E5F]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FF7E5F]">
                              {course.badge}
                            </span>
                          )}
                          <span className="rounded-full border border-slate-700 bg-slate-800/70 px-2.5 py-0.5 font-mono text-[10px] text-slate-300">
                            {course.level || 'Beginner'}
                          </span>
                        </div>
                      </div>

                      <h3 className="mt-4 font-display text-lg font-bold text-white">
                        {course.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-400">
                        {course.description}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-slate-800/90 pt-4">
                      <span className="font-mono text-[11px] text-slate-500">
                        {course.category_label || course.category}
                      </span>

                      {isEnrolled ? (
                        <Link
                          to={`/learn/${course.id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/25"
                        >
                          <Play className="h-3.5 w-3.5" /> Continue
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleEnroll(course.id)}
                          disabled={enrollingId === course.id}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-3.5 py-1.5 text-xs font-semibold text-[#070A12] transition hover:brightness-110 disabled:opacity-60"
                        >
                          {enrollingId === course.id ? 'Enrolling...' : 'Enroll'}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!loading && filteredCourses.length === 0 && (
            <div className="mt-10 rounded-2xl border border-slate-800 bg-[#0E1422] p-10 text-center text-sm text-slate-400">
              No courses matched your current filter.
            </div>
          )}
        </>
      )}

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};
