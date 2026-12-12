import React, { useEffect, useMemo, useState } from 'react';
import { Search, RotateCcw, Trash2 } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { ModalDialog } from '../../../components/ui/ModalDialog';
import type { Enrollment } from '../../../types/database';

interface EnrollmentsPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const EnrollmentsPanel: React.FC<EnrollmentsPanelProps> = ({ notify }) => {
  const [rows, setRows] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [resetTarget, setResetTarget] = useState<Enrollment | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Enrollment | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('enrollments')
      .select('*, courses(title)')
      .order('enrolled_at', { ascending: false });

    if (error) {
      notify(error.message, 'error');
      setLoading(false);
      return;
    }

    const enrollments = (data as unknown as Enrollment[]) || [];
    const userIds = Array.from(new Set(enrollments.map((e) => e.user_id).filter(Boolean)));
    const profileMap = new Map<string, { full_name: string | null; email: string | null }>();

    if (userIds.length > 0) {
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', userIds);
      for (const p of (profilesData || []) as Array<{ id: string; full_name: string | null; email: string | null }>) {
        profileMap.set(p.id, { full_name: p.full_name, email: p.email });
      }
    }

    setRows(
      enrollments.map((row) => ({
        ...row,
        profiles: profileMap.get(row.user_id) || undefined,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q) {
        const name = (r.profiles?.full_name || r.profiles?.email || r.user_id).toLowerCase();
        const course = (r.courses?.title || r.course_id).toLowerCase();
        if (!name.includes(q) && !course.includes(q)) return false;
      }
      const p = r.progress || 0;
      if (statusFilter === 'Completed' && p < 100) return false;
      if (statusFilter === 'In Progress' && (p <= 0 || p >= 100)) return false;
      if (statusFilter === 'Not Started' && p !== 0) return false;
      return true;
    });
  }, [rows, search, statusFilter]);

  const confirmReset = async () => {
    if (!resetTarget) return;
    const { error } = await supabase
      .from('enrollments')
      .update({ progress: 0, completed_lessons: [] })
      .eq('user_id', resetTarget.user_id)
      .eq('course_id', resetTarget.course_id);
    if (error) notify(error.message, 'error');
    else {
      notify('Enrollment progress reset.');
      setResetTarget(null);
      load();
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;
    const { error } = await supabase
      .from('enrollments')
      .delete()
      .eq('user_id', removeTarget.user_id)
      .eq('course_id', removeTarget.course_id);
    if (error) notify(error.message, 'error');
    else {
      notify('Enrollment removed.');
      setRemoveTarget(null);
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Enrollments</h1>
          <p className="text-xs text-slate-400">{filtered.length} matching records</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-800 bg-[#0E1422] px-3 py-2 text-xs text-white"
          >
            <option value="All">All Statuses</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Not Started">Not Started</option>
          </select>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user or course..."
              className="rounded-xl border border-slate-800 bg-[#0E1422] py-2 pr-3 pl-9 text-xs text-white"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0E1422]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0B1020] font-mono text-[11px] text-slate-400 uppercase">
            <tr>
              <th className="px-4 py-3">Learner</th>
              <th className="px-4 py-3">Course</th>
              <th className="px-4 py-3">Progress</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  Loading enrollments...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  No enrollments match your filter.
                </td>
              </tr>
            ) : (
              filtered.slice(0, 60).map((row) => (
                <tr key={`${row.user_id}-${row.course_id}`} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">
                      {row.profiles?.full_name || 'Learner'}
                    </div>
                    <div className="text-slate-400">{row.profiles?.email || row.user_id}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-200">
                    {row.courses?.title || row.course_id}
                  </td>
                  <td className="px-4 py-3 font-mono text-cyan-300">{row.progress || 0}%</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setResetTarget(row)}
                        title="Reset progress"
                        className="rounded-lg border border-amber-500/35 p-1.5 text-amber-300 hover:bg-amber-500/15"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoveTarget(row)}
                        title="Remove enrollment"
                        className="rounded-lg border border-red-500/35 p-1.5 text-red-400 hover:bg-red-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ModalDialog
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset Enrollment Progress"
      >
        <p className="text-sm text-slate-300">
          Reset progress to 0% for this enrollment?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setResetTarget(null)}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmReset}
            className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950"
          >
            Reset
          </button>
        </div>
      </ModalDialog>

      <ModalDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title="Remove Enrollment"
      >
        <p className="text-sm text-slate-300">
          Permanently remove this learner's enrollment?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setRemoveTarget(null)}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmRemove}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Remove
          </button>
        </div>
      </ModalDialog>
    </div>
  );
};
