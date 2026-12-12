import React, { useEffect, useMemo, useState } from 'react';
import { Search, Shield, RotateCcw, Eye } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../features/auth/AuthContext';
import { ModalDialog } from '../../../components/ui/ModalDialog';
import type { Enrollment, Profile, UserRole } from '../../../types/database';

interface UsersPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ROLE_OPTIONS: { value: UserRole; label: string; superOnly?: boolean }[] = [
  { value: 'learner', label: 'Learner' },
  { value: 'moderator', label: 'Moderator' },
  { value: 'content_creator', label: 'Content Creator (Courses & Notes only)' },
  { value: 'main_admin', label: 'Main Admin', superOnly: true },
  { value: 'super_admin', label: 'Super Admin', superOnly: true },
];

export const UsersPanel: React.FC<UsersPanelProps> = ({ notify }) => {
  const { user: currentUser, isSuperAdmin } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 20;

  const [drawerUser, setDrawerUser] = useState<Profile | null>(null);
  const [drawerEnrollments, setDrawerEnrollments] = useState<Enrollment[]>([]);
  const [roleTarget, setRoleTarget] = useState<Profile | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole>('learner');
  const [resetTarget, setResetTarget] = useState<Profile | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    const [{ data: profiles }, { data: enrollments }] = await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('enrollments').select('user_id'),
    ]);

    const counts: Record<string, number> = {};
    (enrollments || []).forEach((e: { user_id: string }) => {
      counts[e.user_id] = (counts[e.user_id] || 0) + 1;
    });

    const list = ((profiles as Profile[]) || [])
      .map((p) => ({ ...p, enrollmentCount: counts[p.id] || 0 }))
      .sort((a, b) => (b.enrollmentCount || 0) - (a.enrollmentCount || 0));

    setUsers(list);
    setLoading(false);
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.full_name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
    );
  }, [users, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paged = filtered.slice((page - 1) * perPage, page * perPage);

  const openDrawer = async (u: Profile) => {
    setDrawerUser(u);
    const { data } = await supabase
      .from('enrollments')
      .select('*, courses(title)')
      .eq('user_id', u.id);
    setDrawerEnrollments((data as unknown as Enrollment[]) || []);
  };

  const openRoleDialog = (u: Profile) => {
    setRoleTarget(u);
    setSelectedRole((u.role as UserRole) || (u.is_admin ? 'main_admin' : 'learner'));
  };

  const confirmRoleChange = async () => {
    if (!roleTarget) return;
    if (roleTarget.id === currentUser?.id) {
      notify('You cannot change your own role.', 'error');
      setRoleTarget(null);
      return;
    }

    // Try V2 promote_user_role RPC first, fall back to legacy toggle_admin_status
    const { error: v2Err } = await supabase.rpc('promote_user_role', {
      target_user_id: roleTarget.id,
      new_role: selectedRole,
    });

    if (!v2Err) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === roleTarget.id
            ? {
                ...u,
                role: selectedRole,
                is_admin: selectedRole === 'main_admin' || selectedRole === 'super_admin',
              }
            : u
        )
      );
      notify(`Assigned "${selectedRole}" to ${roleTarget.full_name || roleTarget.email}.`);
      setRoleTarget(null);
      return;
    }

    const legacyAdminFlag = selectedRole === 'main_admin' || selectedRole === 'super_admin';
    const { error: legacyErr } = await supabase.rpc('toggle_admin_status', {
      target_user_id: roleTarget.id,
      new_status: legacyAdminFlag,
    });
    if (legacyErr) {
      notify(v2Err.message || legacyErr.message, 'error');
    } else {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === roleTarget.id ? { ...u, is_admin: legacyAdminFlag } : u
        )
      );
      notify(
        `Updated legacy admin status. (Run V2 SQL for full Content Creator/Moderator roles.)`,
        'info'
      );
    }
    setRoleTarget(null);
  };

  const confirmResetProgress = async () => {
    if (!resetTarget) return;
    const { error } = await supabase.rpc('reset_user_progress', {
      target_user_id: resetTarget.id,
    });
    if (error) notify(error.message, 'error');
    else {
      notify(`Progress reset for ${resetTarget.full_name || resetTarget.email}.`);
      if (drawerUser?.id === resetTarget.id) openDrawer(resetTarget);
    }
    setResetTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Users &amp; Privileges</h1>
          <p className="text-xs text-slate-400">
            {users.length} profiles · Manage learners, Content Creators, Main Admins &amp; Super Admins
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or email..."
            className="w-full rounded-xl border border-slate-800 bg-[#0E1422] py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0E1422]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0B1020] font-mono text-[11px] text-slate-400 uppercase">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role / Privilege</th>
              <th className="px-4 py-3">Enrollments</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  Loading users...
                </td>
              </tr>
            ) : paged.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  No users found.
                </td>
              </tr>
            ) : (
              paged.map((u) => {
                const displayRole = u.role || (u.is_admin ? 'main_admin' : 'learner');
                return (
                  <tr key={u.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{u.full_name || 'Unnamed'}</div>
                      <div className="text-slate-400">{u.email || u.id}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          displayRole === 'super_admin'
                            ? 'bg-amber-500/15 text-amber-300'
                            : displayRole === 'main_admin' || u.is_admin
                            ? 'bg-cyan-500/15 text-cyan-300'
                            : displayRole === 'content_creator'
                            ? 'bg-[#FF7E5F]/15 text-[#FF7E5F]'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {displayRole.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-300">
                      {u.enrollmentCount || 0}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDrawer(u)}
                          className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300 hover:text-white"
                        >
                          <Eye className="inline h-3.5 w-3.5" /> Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => openRoleDialog(u)}
                          title="Assign role"
                          className="rounded-lg border border-cyan-500/35 px-2.5 py-1 text-cyan-300 hover:bg-cyan-500/15"
                        >
                          <Shield className="inline h-3.5 w-3.5" /> Role
                        </button>
                        <button
                          type="button"
                          onClick={() => setResetTarget(u)}
                          title="Reset progress"
                          className="rounded-lg border border-amber-500/35 px-2.5 py-1 text-amber-300 hover:bg-amber-500/15"
                        >
                          <RotateCcw className="inline h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-800 px-3 py-1 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-800 px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <ModalDialog
        open={Boolean(drawerUser)}
        onClose={() => setDrawerUser(null)}
        title={drawerUser?.full_name || 'Learner Profile'}
        subtitle={drawerUser?.email || drawerUser?.id}
      >
        <div className="space-y-3">
          {drawerEnrollments.length === 0 ? (
            <p className="text-sm text-slate-400">No active enrollments.</p>
          ) : (
            drawerEnrollments.map((e) => (
              <div
                key={e.course_id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070A12] px-4 py-3 text-xs"
              >
                <span className="font-semibold text-white">{e.courses?.title || e.course_id}</span>
                <span className="font-mono text-cyan-300">{e.progress || 0}%</span>
              </div>
            ))
          )}
        </div>
      </ModalDialog>

      <ModalDialog
        open={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        title="Assign Privilege Level"
        subtitle={roleTarget?.full_name || roleTarget?.email || undefined}
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-400">
            Select the exact scope for this user. <strong>Content Creators</strong> can only manage Courses, Lessons, Categories/Tags, and Engineering Notes.
          </p>
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as UserRole)}
            className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2.5 text-sm text-white"
          >
            {ROLE_OPTIONS.filter((opt) => !opt.superOnly || isSuperAdmin).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRoleTarget(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmRoleChange}
              className="rounded-xl bg-[#FF7E5F] px-4 py-2 font-semibold text-[#070A12]"
            >
              Apply Role
            </button>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset User Progress"
      >
        <p className="text-sm text-slate-300">
          Reset all course progress for{' '}
          <strong className="text-white">{resetTarget?.full_name || resetTarget?.email}</strong> to 0%?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setResetTarget(null)}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmResetProgress}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Reset Progress
          </button>
        </div>
      </ModalDialog>
    </div>
  );
};
