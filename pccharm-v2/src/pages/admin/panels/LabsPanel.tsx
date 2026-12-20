import React, { useEffect, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Terminal,
  ShieldAlert,
  FileCode2,
  CheckSquare,
  Lightbulb,
  Play,
  Sparkles,
} from 'lucide-react';
import { ModalDialog } from '../../../components/ui/ModalDialog';
import {
  deleteStandaloneLab,
  fetchAllLabs,
  fetchLabSecretFlag,
  saveStandaloneLab,
} from '../../../services/labsService';
import type {
  LabCheck,
  LabDifficulty,
  LabEngine,
  LabFile,
  StandaloneLab,
} from '../../../types/database';

interface LabsPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ENGINE_META: Record<
  LabEngine,
  { label: string; badge: string; starterFile: LabFile; setupScript?: string; checks: LabCheck[] }
> = {
  web: {
    label: 'Web Frontend (HTML / CSS / JS)',
    badge: 'bg-cyan-500/15 text-cyan-300',
    starterFile: {
      path: 'index.html',
      content: `<!doctype html>\n<html lang="en">\n<head>\n  <style>\n    body { font-family: system-ui; background: #0b1120; color: #f8fafc; padding: 1.5rem; }\n    .card { border: 1px solid #22d3ee55; border-radius: 12px; padding: 1rem; }\n  </style>\n</head>\n<body>\n  <main class="card">\n    <h1>PcCharm Web Lab</h1>\n    <p>Update this markup and click Run.</p>\n  </main>\n</body>\n</html>`,
    },
    checks: [
      { id: 'c1', label: 'Uses semantic <main>', kind: 'code_contains', value: '<main' },
      { id: 'c2', label: 'Includes <h1> heading', kind: 'code_contains', value: '<h1' },
    ],
  },
  js: {
    label: 'JavaScript (Isolated Web Worker)',
    badge: 'bg-amber-500/15 text-amber-300',
    starterFile: {
      path: 'solution.js',
      content: `function sumScores(scores) {\n  return scores.reduce((a, b) => a + b, 0);\n}\n\nconsole.log('Total:', sumScores([10, 25, 40]));`,
    },
    checks: [
      { id: 'c1', label: 'Prints Total: 75', kind: 'stdout_contains', expected: 'Total: 75' },
    ],
  },
  python: {
    label: 'Python 3.12 (Pyodide WASM)',
    badge: 'bg-emerald-500/15 text-emerald-300',
    starterFile: {
      path: 'main.py',
      content: `def normalize_score(val: float, max_val: float = 100.0) -> float:\n    return round((val / max_val) * 100, 2)\n\nprint(normalize_score(84, 100))`,
    },
    checks: [
      { id: 'c1', label: 'Prints 84.0', kind: 'stdout_contains', expected: '84.0' },
    ],
  },
  sql: {
    label: 'PostgreSQL (In-Browser PGlite)',
    badge: 'bg-violet-500/15 text-violet-300',
    starterFile: {
      path: 'query.sql',
      content: `SELECT id, title, level\nFROM courses\nWHERE is_visible = true\nORDER BY title ASC;`,
    },
    setupScript: `CREATE TABLE IF NOT EXISTS courses (id TEXT PRIMARY KEY, title TEXT, level TEXT, is_visible BOOLEAN);\nINSERT INTO courses VALUES\n  ('html', 'HTML5 Foundations', 'Beginner', true),\n  ('sql', 'PostgreSQL Mastery', 'Intermediate', true),\n  ('pentest', 'Penetration Testing', 'Expert', true)\nON CONFLICT DO NOTHING;`,
    checks: [
      { id: 'c1', label: 'Returns 3 rows', kind: 'sql_row_count', expected: 3 },
      { id: 'c2', label: 'Columns id, title, level', kind: 'sql_matches_columns', columns: ['id', 'title', 'level'] },
    ],
  },
  ctf: {
    label: 'SecLab CTF (Server-Verified Flag)',
    badge: 'bg-rose-500/15 text-rose-300',
    starterFile: {
      path: 'audit.log',
      content: `2026-12-08T02:14:11Z sshd[4821]: Failed password for invalid user admin from 198.51.100.42 port 51922\n2026-12-08T02:14:15Z sshd[4821]: Accepted publickey for analyst from 10.0.4.12`,
    },
    checks: [
      { id: 'c1', label: 'Submit valid flag', kind: 'ctf_flag' },
    ],
  },
};

export const LabsPanel: React.FC<LabsPanelProps> = ({ notify }) => {
  const [labs, setLabs] = useState<StandaloneLab[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [engineFilter, setEngineFilter] = useState<'all' | LabEngine>('all');

  const [editing, setEditing] = useState<Partial<StandaloneLab> | null>(null);
  const [secretFlag, setSecretFlag] = useState('');
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StandaloneLab | null>(null);

  const load = async () => {
    setLoading(true);
    const res = await fetchAllLabs();
    setLabs(res.data);
    setMissingTable(res.missingTable);
    if (res.error && !res.missingTable) {
      notify(res.error, 'error');
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openNew = () => {
    const meta = ENGINE_META.web;
    setSecretFlag('');
    setActiveFileIdx(0);
    setEditing({
      title: '',
      slug: '',
      engine: 'web',
      difficulty: 'beginner',
      xp_reward: 20,
      instructions_md: 'Update the starter code and click Run to verify all checks.',
      files: [{ ...meta.starterFile }],
      setup_script: '',
      checks: [...meta.checks],
      hints: [],
      status: 'published',
    });
  };

  const openEdit = async (lab: StandaloneLab) => {
    setActiveFileIdx(0);
    setEditing({
      ...lab,
      files: lab.files?.length ? lab.files : [{ ...ENGINE_META[lab.engine].starterFile }],
      checks: lab.checks || [],
      hints: lab.hints || [],
    });
    if (lab.engine === 'ctf') {
      const flag = await fetchLabSecretFlag(lab.id);
      setSecretFlag(flag);
    } else {
      setSecretFlag('');
    }
  };

  const applyEngineTemplate = (engine: LabEngine) => {
    if (!editing) return;
    const meta = ENGINE_META[engine];
    setActiveFileIdx(0);
    setEditing({
      ...editing,
      engine,
      files: [{ ...meta.starterFile }],
      setup_script: meta.setupScript || '',
      checks: [...meta.checks],
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim()) return;
    setSaving(true);
    const { data, error } = await saveStandaloneLab(editing, secretFlag);
    setSaving(false);
    if (error) {
      notify(error, 'error');
      return;
    }
    if (data) {
      notify(editing.id ? 'Lab updated.' : 'Lab created in library.');
      setEditing(null);
      load();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await deleteStandaloneLab(deleteTarget.id);
    if (error) notify(error, 'error');
    else {
      notify('Lab deleted.');
      setDeleteTarget(null);
      load();
    }
  };

  const visibleLabs =
    engineFilter === 'all' ? labs : labs.filter((l) => l.engine === engineFilter);

  const files = editing?.files || [];
  const activeFile = files[activeFileIdx] || files[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Lab Library</h1>
          <p className="text-xs text-slate-400">
            Standalone, reusable labs with multi-file workspaces, typed checks, and server-verified CTF flags.
          </p>
        </div>

        <button
          type="button"
          disabled={missingTable}
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12] disabled:opacity-40"
        >
          <Plus className="h-4 w-4" /> New Lab
        </button>
      </div>

      {missingTable && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold text-amber-100">Database migration required</p>
            <p className="mt-1 text-amber-200/80">
              Run <code className="rounded bg-slate-900/70 px-1.5 py-0.5 font-mono">database/10_standalone_labs.sql</code> in
              Supabase SQL Editor to enable the Lab Library, private <code className="font-mono">lab_secrets</code>, and automatic backfill of legacy labs.
            </p>
          </div>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'web', 'js', 'python', 'sql', 'ctf'] as const).map((eng) => (
          <button
            key={eng}
            type="button"
            onClick={() => setEngineFilter(eng)}
            className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] uppercase transition ${
              engineFilter === eng
                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-[#0E1422] text-slate-400 hover:text-white'
            }`}
          >
            {eng}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-[#0E1422]" />
      ) : visibleLabs.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-10 text-center text-sm text-slate-400">
          {missingTable
            ? 'Lab Library will appear here after running the migration.'
            : 'No labs yet. Create your first reusable lab above.'}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {visibleLabs.map((lab) => (
            <div
              key={lab.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0E1422] p-4"
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      ENGINE_META[lab.engine].badge
                    }`}
                  >
                    {lab.engine}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 uppercase">
                    {lab.status}
                  </span>
                  <span className="font-mono text-[10px] text-amber-300">+{lab.xp_reward} XP</span>
                </div>
                <h3 className="truncate font-display text-sm font-bold text-white">{lab.title}</h3>
                <p className="truncate font-mono text-[11px] text-slate-500">
                  {lab.files?.length || 0} file(s) · {lab.checks?.length || 0} check(s) · {lab.slug}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(lab)}
                  aria-label="Edit lab"
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(lab)}
                  aria-label="Delete lab"
                  className="rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lab Editor Modal */}
      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit Standalone Lab' : 'Create Standalone Lab'}
        maxWidthClass="max-w-4xl"
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-400">Title</label>
                <input
                  type="text"
                  required
                  value={editing.title || ''}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="e.g. Inspect SSH Brute-Force Log"
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Status</label>
                <select
                  value={editing.status || 'draft'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      status: e.target.value as 'draft' | 'published' | 'archived',
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">XP Reward</label>
                <input
                  type="number"
                  min={0}
                  value={editing.xp_reward ?? 20}
                  onChange={(e) =>
                    setEditing({ ...editing, xp_reward: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-400">Runtime Engine</label>
                <div className="flex gap-2">
                  <select
                    value={editing.engine || 'web'}
                    onChange={(e) =>
                      setEditing({ ...editing, engine: e.target.value as LabEngine })
                    }
                    className="flex-1 rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                  >
                    {(Object.keys(ENGINE_META) as LabEngine[]).map((k) => (
                      <option key={k} value={k}>
                        {ENGINE_META[k].label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => applyEngineTemplate((editing.engine || 'web') as LabEngine)}
                    className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 font-mono text-[10px] text-cyan-300"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Load Template
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Difficulty</label>
                <select
                  value={editing.difficulty || 'beginner'}
                  onChange={(e) =>
                    setEditing({ ...editing, difficulty: e.target.value as LabDifficulty })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Learner Instructions</label>
              <textarea
                rows={2}
                value={editing.instructions_md || ''}
                onChange={(e) => setEditing({ ...editing, instructions_md: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] p-3 text-white"
              />
            </div>

            {/* Multi-file workspace */}
            <div className="rounded-xl border border-slate-800 bg-[#0B1020] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold text-white">
                  <FileCode2 className="h-4 w-4 text-cyan-400" /> Workspace Files ({files.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = [...files, { path: `file${files.length + 1}.txt`, content: '' }];
                    setEditing({ ...editing, files: next });
                    setActiveFileIdx(next.length - 1);
                  }}
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-cyan-300 hover:bg-slate-800"
                >
                  + Add File
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {files.map((f, idx) => (
                  <div key={idx} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => setActiveFileIdx(idx)}
                      className={`rounded-l-lg border px-2.5 py-1 font-mono text-[11px] ${
                        idx === activeFileIdx
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-700 bg-[#070A12] text-slate-400'
                      }`}
                    >
                      {f.path}
                    </button>
                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = files.filter((_, i) => i !== idx);
                          setEditing({ ...editing, files: next });
                          setActiveFileIdx(0);
                        }}
                        className="rounded-r-lg border border-l-0 border-slate-700 bg-[#070A12] px-1.5 py-1 text-[11px] text-red-400 hover:bg-red-500/15"
                        aria-label={`Remove ${f.path}`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {activeFile && (
                <div className="mt-3 space-y-2">
                  <input
                    type="text"
                    value={activeFile.path}
                    onChange={(e) => {
                      const next = [...files];
                      next[activeFileIdx] = { ...activeFile, path: e.target.value };
                      setEditing({ ...editing, files: next });
                    }}
                    placeholder="Filename (e.g. index.html or auth.log)"
                    className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-1.5 font-mono text-white"
                  />
                  <textarea
                    rows={6}
                    value={activeFile.content}
                    onChange={(e) => {
                      const next = [...files];
                      next[activeFileIdx] = { ...activeFile, content: e.target.value };
                      setEditing({ ...editing, files: next });
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#060911] p-3 font-mono text-xs text-cyan-200"
                  />
                </div>
              )}
            </div>

            {editing.engine === 'sql' && (
              <div className="rounded-xl border border-slate-800 bg-[#0B1020] p-4">
                <label className="mb-1.5 flex items-center gap-2 font-semibold text-white">
                  <Play className="h-4 w-4 text-emerald-400" /> Setup / Seed SQL
                </label>
                <textarea
                  rows={4}
                  value={editing.setup_script || ''}
                  onChange={(e) => setEditing({ ...editing, setup_script: e.target.value })}
                  placeholder="CREATE TABLE ...; INSERT INTO ...;"
                  className="w-full rounded-lg border border-slate-700 bg-[#060911] p-3 font-mono text-xs text-emerald-200"
                />
              </div>
            )}

            {editing.engine === 'ctf' && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4">
                <label className="mb-1.5 flex items-center gap-2 font-semibold text-rose-200">
                  <Terminal className="h-4 w-4 text-rose-400" />
                  Expected Flag (stored privately in <code className="font-mono">lab_secrets</code>)
                </label>
                <input
                  type="text"
                  value={secretFlag}
                  onChange={(e) => setSecretFlag(e.target.value)}
                  placeholder="PCC{...}"
                  className="w-full rounded-lg border border-rose-500/40 bg-[#070A12] px-3 py-2 font-mono text-emerald-300"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Verified server-side via <code className="font-mono">verify_lab_flag()</code> — never sent to learners' browsers.
                </p>
              </div>
            )}

            {/* Typed Checks */}
            {editing.engine !== 'ctf' && (
              <div className="rounded-xl border border-slate-800 bg-[#0B1020] p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold text-white">
                    <CheckSquare className="h-4 w-4 text-emerald-400" /> Automated Checks
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextCheck: LabCheck =
                        editing.engine === 'sql'
                          ? { id: `c-${Date.now()}`, label: 'Returns rows', kind: 'sql_row_count', expected: 1 }
                          : editing.engine === 'js' || editing.engine === 'python'
                          ? { id: `c-${Date.now()}`, label: 'Output contains', kind: 'stdout_contains', expected: '' }
                          : { id: `c-${Date.now()}`, label: 'Code contains', kind: 'code_contains', value: '' };
                      setEditing({ ...editing, checks: [...(editing.checks || []), nextCheck] });
                    }}
                    className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-emerald-300 hover:bg-slate-800"
                  >
                    + Add Check
                  </button>
                </div>

                <div className="mt-3 space-y-2">
                  {(editing.checks || []).map((chk, idx) => (
                    <div key={chk.id || idx} className="grid gap-2 rounded-lg border border-slate-800 bg-[#070A12] p-2.5 sm:grid-cols-12">
                      <input
                        type="text"
                        value={chk.label}
                        onChange={(e) => {
                          const next = [...(editing.checks || [])];
                          next[idx] = { ...chk, label: e.target.value };
                          setEditing({ ...editing, checks: next });
                        }}
                        placeholder="Check label"
                        className="rounded border border-slate-700 bg-[#0B1020] px-2 py-1 text-white sm:col-span-4"
                      />
                      <select
                        value={chk.kind}
                        onChange={(e) => {
                          const kind = e.target.value as LabCheck['kind'];
                          const next = [...(editing.checks || [])];
                          if (kind === 'code_contains') next[idx] = { id: chk.id, label: chk.label, kind, value: '' };
                          else if (kind === 'code_regex') next[idx] = { id: chk.id, label: chk.label, kind, pattern: '' };
                          else if (kind === 'stdout_contains' || kind === 'stdout_equals')
                            next[idx] = { id: chk.id, label: chk.label, kind, expected: '' };
                          else if (kind === 'sql_row_count')
                            next[idx] = { id: chk.id, label: chk.label, kind, expected: 1 };
                          else if (kind === 'sql_matches_columns')
                            next[idx] = { id: chk.id, label: chk.label, kind, columns: [] };
                          setEditing({ ...editing, checks: next });
                        }}
                        className="rounded border border-slate-700 bg-[#0B1020] px-2 py-1 font-mono text-[11px] text-cyan-300 sm:col-span-3"
                      >
                        <option value="code_contains">code_contains</option>
                        <option value="code_regex">code_regex</option>
                        <option value="stdout_contains">stdout_contains</option>
                        <option value="stdout_equals">stdout_equals</option>
                        <option value="sql_row_count">sql_row_count</option>
                        <option value="sql_matches_columns">sql_matches_columns</option>
                      </select>
                      <input
                        type="text"
                        value={
                          chk.kind === 'code_contains'
                            ? chk.value
                            : chk.kind === 'code_regex'
                            ? chk.pattern
                            : chk.kind === 'stdout_contains' || chk.kind === 'stdout_equals'
                            ? chk.expected
                            : chk.kind === 'sql_row_count'
                            ? String(chk.expected)
                            : chk.kind === 'sql_matches_columns'
                            ? chk.columns.join(', ')
                            : ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          const next = [...(editing.checks || [])];
                          if (chk.kind === 'code_contains') next[idx] = { ...chk, value: val };
                          else if (chk.kind === 'code_regex') next[idx] = { ...chk, pattern: val };
                          else if (chk.kind === 'stdout_contains' || chk.kind === 'stdout_equals')
                            next[idx] = { ...chk, expected: val };
                          else if (chk.kind === 'sql_row_count')
                            next[idx] = { ...chk, expected: Number(val) || 0 };
                          else if (chk.kind === 'sql_matches_columns')
                            next[idx] = {
                              ...chk,
                              columns: val
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            };
                          setEditing({ ...editing, checks: next });
                        }}
                        placeholder="Expected value"
                        className="rounded border border-slate-700 bg-[#0B1020] px-2 py-1 font-mono text-white sm:col-span-4"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            checks: (editing.checks || []).filter((_, i) => i !== idx),
                          })
                        }
                        className="rounded border border-red-500/30 px-2 py-1 text-red-400 hover:bg-red-500/15 sm:col-span-1"
                        aria-label="Remove check"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Hints */}
            <div className="rounded-xl border border-slate-800 bg-[#0B1020] p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-white">
                  <Lightbulb className="h-4 w-4 text-amber-400" /> Hints
                </span>
                <button
                  type="button"
                  onClick={() => setEditing({ ...editing, hints: [...(editing.hints || []), ''] })}
                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-amber-300"
                >
                  + Add Hint
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {(editing.hints || []).map((h, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      value={h}
                      onChange={(e) => {
                        const next = [...(editing.hints || [])];
                        next[idx] = e.target.value;
                        setEditing({ ...editing, hints: next });
                      }}
                      placeholder={`Hint ${idx + 1}`}
                      className="flex-1 rounded-lg border border-slate-700 bg-[#070A12] px-3 py-1.5 text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          hints: (editing.hints || []).filter((_, i) => i !== idx),
                        })
                      }
                      className="rounded-lg border border-red-500/30 px-2.5 text-red-400"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#FF7E5F] px-5 py-2 font-semibold text-[#070A12] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Lab'}
              </button>
            </div>
          </form>
        )}
      </ModalDialog>

      <ModalDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Lab"
      >
        <p className="text-sm text-slate-300">
          Delete <strong className="text-white">{deleteTarget?.title}</strong>? It will also be detached from any lessons using it.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Delete
          </button>
        </div>
      </ModalDialog>
    </div>
  );
};
