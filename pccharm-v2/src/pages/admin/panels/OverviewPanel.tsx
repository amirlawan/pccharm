import React, { useEffect, useState } from 'react';
import { Users, BookOpen, CheckCircle2, Bell, RefreshCw, Activity } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { countLeads } from '../../../services/leadsService';
import type { AdminTabId } from '../AdminPage';

interface OverviewPanelProps {
  onNavigate: (tab: AdminTabId) => void;
}

interface RecentRow {
  user_id: string;
  course_id: string;
  progress: number;
  enrolled_at: string;
  profiles?: { full_name?: string | null; email?: string | null } | null;
  courses?: { title?: string | null } | null;
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({ onNavigate }) => {
  const [loading, setLoading] = useState(true);
  const [latencyMs, setLatencyMs] = useState(0);
  const [stats, setStats] = useState({
    users: 0,
    enrollments: 0,
    completions: 0,
    waitlist: 0,
    courses: 0,
  });
  const [recent, setRecent] = useState<RecentRow[]>([]);
  const [topCourses, setTopCourses] = useState<{ id: string; title: string; count: number }[]>([]);

  const load = async () => {
    setLoading(true);
    const t0 = performance.now();
    const [uRes, eRes, cRes, leadsCount, crsRes, recRes, allEnrRes] = await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
      supabase.from('enrollments').select('*', { count: 'exact', head: true }),
      supabase.from('enrollments').select('*', { count: 'exact', head: true }).eq('progress', 100),
      countLeads(),
      supabase.from('courses').select('*', { count: 'exact', head: true }),
      supabase
        .from('enrollments')
        .select('user_id, course_id, progress, enrolled_at, profiles(full_name, email), courses(title)')
        .order('enrolled_at', { ascending: false })
        .limit(8),
      supabase.from('enrollments').select('course_id, courses(title)'),
    ]);
    setLatencyMs(Math.round(performance.now() - t0));

    setStats({
      users: uRes.count || 0,
      enrollments: eRes.count || 0,
      completions: cRes.count || 0,
      waitlist: leadsCount,
      courses: crsRes.count || 0,
    });

    setRecent((recRes.data as unknown as RecentRow[]) || []);

    const counts: Record<string, { id: string; title: string; count: number }> = {};
    ((allEnrRes.data as unknown as { course_id: string; courses?: { title?: string } | null }[]) || []).forEach(
      (row) => {
        if (!counts[row.course_id]) {
          counts[row.course_id] = {
            id: row.course_id,
            title: row.courses?.title || row.course_id,
            count: 0,
          };
        }
        counts[row.course_id].count += 1;
      }
    );
    setTopCourses(
      Object.values(counts)
        .sort((a, b) => b.count - a.count)
        .slice(0, 6)
    );
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const maxCount = topCourses[0]?.count || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Platform Telemetry</h1>
          <p className="text-xs text-slate-400">
            Connected to live Supabase database · API roundtrip {latencyMs}ms
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0E1422] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-600"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Users', value: stats.users, icon: Users, tab: 'users' as const, color: 'text-cyan-400' },
          { label: 'Courses', value: stats.courses, icon: BookOpen, tab: 'courses' as const, color: 'text-[#FF7E5F]' },
          { label: 'Enrollments', value: stats.enrollments, icon: Activity, tab: 'enrollments' as const, color: 'text-sky-400' },
          { label: 'Completions', value: stats.completions, icon: CheckCircle2, tab: 'enrollments' as const, color: 'text-emerald-400' },
          { label: 'Waitlist / Leads', value: stats.waitlist, icon: Bell, tab: 'waitlist' as const, color: 'text-amber-400' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className="rounded-2xl border border-slate-800 bg-[#0E1422] p-5 text-left transition hover:border-slate-700"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.color}`} />
              </div>
              <div className="mt-2 font-mono text-2xl font-bold text-white">
                {loading ? '—' : card.value.toLocaleString()}
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top Courses Bar Chart */}
        <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
          <h2 className="font-display text-base font-bold text-white">Top Courses by Enrollment</h2>
          <div className="mt-4 space-y-3">
            {topCourses.length === 0 ? (
              <p className="text-xs text-slate-500">No enrollments recorded yet.</p>
            ) : (
              topCourses.map((c) => (
                <div key={c.id}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-200">{c.title}</span>
                    <span className="font-mono text-cyan-300">{c.count}</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FF7E5F] to-[#22D3EE]"
                      style={{ width: `${Math.round((c.count / maxCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
          <h2 className="font-display text-base font-bold text-white">Recent Enrollments</h2>
          <div className="mt-4 space-y-2.5">
            {recent.length === 0 ? (
              <p className="text-xs text-slate-500">No recent enrollments.</p>
            ) : (
              recent.map((row) => (
                <div
                  key={`${row.user_id}-${row.course_id}-${row.enrolled_at}`}
                  className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#070A12] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">
                      {row.profiles?.full_name || row.profiles?.email || 'Learner'}
                    </div>
                    <div className="truncate text-slate-400">
                      {row.courses?.title || row.course_id}
                    </div>
                  </div>
                  <span className="ml-3 shrink-0 font-mono text-cyan-300">
                    {row.progress || 0}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
