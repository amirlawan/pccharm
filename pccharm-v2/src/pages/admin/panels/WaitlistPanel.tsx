import React, { useEffect, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import { deleteLead, fetchLeads } from '../../../services/leadsService';
import type { WaitlistEntry } from '../../../types/database';

interface WaitlistPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const WaitlistPanel: React.FC<WaitlistPanelProps> = ({ notify }) => {
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const data = await fetchLeads();
    setEntries(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = entries.filter(
    (e) =>
      !search.trim() ||
      e.email.toLowerCase().includes(search.toLowerCase()) ||
      (e.course_id || '').toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async (id: string) => {
    const { error } = await deleteLead(id);
    if (error) notify(error.message, 'error');
    else {
      notify('Entry removed.');
      setEntries((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const exportCsv = () => {
    const header = 'Email,Source,CreatedAt\n';
    const body = filtered
      .map((w) => `${w.email},${w.course_id || 'general'},${w.created_at}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pccharm-waitlist-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Waitlist &amp; Leads</h1>
          <p className="text-xs text-slate-400">{filtered.length} subscribers</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email or source..."
              className="rounded-xl border border-slate-800 bg-[#0E1422] py-2 pr-3 pl-9 text-xs text-white"
            />
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0E1422]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 bg-[#0B1020] font-mono text-[11px] text-slate-400 uppercase">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Signed Up</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  No waitlist entries found.
                </td>
              </tr>
            ) : (
              filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-medium text-white">{item.email}</td>
                  <td className="px-4 py-3 font-mono text-cyan-300">
                    {item.course_id || 'general'}
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {new Date(item.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
