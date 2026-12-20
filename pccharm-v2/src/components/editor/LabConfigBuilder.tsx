import React from 'react';
import { Terminal, Sparkles } from 'lucide-react';
import type { LabConfig, LabType } from '../../types/database';

interface LabPresetTemplate {
  label: string;
  language: string;
  filename: string;
  instructions: string;
  starter_code: string;
  validation_rule?: string;
  expected_flag?: string;
  hint?: string;
  seed_sql?: string;
}

const LAB_TEMPLATES: Record<LabType, LabPresetTemplate> = {
  web_sandbox: {
    label: 'Web Frontend (HTML / CSS Preview + DOM Checks)',
    language: 'html',
    filename: 'index.html',
    instructions: 'Build a semantic card layout containing <!doctype html>, <main>, and <h1>.',
    starter_code: `<!doctype html>\n<html lang="en">\n<head>\n  <style>\n    body { font-family: system-ui; background: #0b1120; color: #f8fafc; padding: 1.5rem; }\n    .card { border: 1px solid #22d3ee55; border-radius: 12px; padding: 1rem; }\n  </style>\n</head>\n<body>\n  <main class="card">\n    <h1>PcCharm Web Lab</h1>\n    <p>Update this markup and click Run.</p>\n  </main>\n</body>\n</html>`,
    validation_rule: '<!doctype html>,<h1>,<main>',
  },
  js_runner: {
    label: 'JavaScript Sandbox (Live Console & Assertions)',
    language: 'js',
    filename: 'solution.js',
    instructions: 'Implement the function and verify output in the sandbox console.',
    starter_code: `function sumScores(scores) {\n  return scores.reduce((a, b) => a + b, 0);\n}\n\nconsole.log('Total:', sumScores([10, 25, 40]));`,
    validation_rule: 'Total: 75',
  },
  python_pyodide: {
    label: 'Python & Data Science Lab',
    language: 'python',
    filename: 'main.py',
    instructions: 'Write a clean Python function and verify structure.',
    starter_code: `def normalize_score(val: float, max_val: float = 100.0) -> float:\n    return round((val / max_val) * 100, 2)\n\nprint(normalize_score(84, 100))`,
    validation_rule: 'def normalize_score',
  },
  sql_pglite: {
    label: 'SQL & PostgreSQL Query Lab',
    language: 'sql',
    filename: 'query.sql',
    instructions: 'Write a SELECT query ordered by title.',
    seed_sql: `CREATE TABLE IF NOT EXISTS courses (id TEXT PRIMARY KEY, title TEXT, level TEXT, is_visible BOOLEAN);\nINSERT INTO courses VALUES\n  ('html', 'HTML5 Foundations', 'Beginner', true),\n  ('sql', 'PostgreSQL Mastery', 'Intermediate', true),\n  ('pentest', 'Penetration Testing', 'Expert', true)\nON CONFLICT DO NOTHING;`,
    starter_code: `SELECT id, title, level\nFROM courses\nWHERE is_visible = true\nORDER BY title ASC;`,
    validation_rule: 'SELECT,FROM',
  },
  seclab_ctf: {
    label: 'SecLab Cybersecurity / CTF Flag Challenge',
    language: 'bash',
    filename: 'audit.log',
    instructions: 'Inspect the auth log snippet and find the attacker IP or decoded flag.',
    starter_code: `2026-12-08T02:14:11Z sshd[4821]: Failed password for invalid user admin from 198.51.100.42 port 51922\n2026-12-08T02:14:15Z sshd[4821]: Accepted publickey for analyst from 10.0.4.12\n# Flag format: PCC{198.51.100.42}`,
    expected_flag: 'PCC{198.51.100.42}',
    hint: 'Look for the external IP attempting invalid password auth.',
  },
  ai_eval: {
    label: 'AI Forge Prompt & Schema Evaluation Lab',
    language: 'python',
    filename: 'eval_suite.py',
    instructions: 'Define a deterministic check verifying JSON keys from an LLM response.',
    starter_code: `def validate_output(res: dict) -> bool:\n    required = {"summary", "confidence", "tags"}\n    return required.issubset(res.keys())\n\nprint(validate_output({"summary": "ok", "confidence": 0.92, "tags": ["ai"]}))`,
    validation_rule: 'def validate_output',
  },
};

interface LabConfigBuilderProps {
  hasLab: boolean;
  labType: LabType;
  labConfig: LabConfig;
  onChange: (next: {
    has_lab: boolean;
    lab_type: LabType;
    lab_config: LabConfig;
    lab_language: string;
    lab_filename: string;
    lab_starter_code: string;
    lab_instructions: string;
  }) => void;
}

export const LabConfigBuilder: React.FC<LabConfigBuilderProps> = ({
  hasLab,
  labType,
  labConfig,
  onChange,
}) => {
  const emit = (nextType: LabType, nextConfig: LabConfig, enabled = hasLab) => {
    const tpl = LAB_TEMPLATES[nextType];
    onChange({
      has_lab: enabled,
      lab_type: nextType,
      lab_config: nextConfig,
      lab_language: tpl.language,
      lab_filename: nextConfig.filename || tpl.filename,
      lab_starter_code: nextConfig.starter_code || '',
      lab_instructions: nextConfig.instructions || '',
    });
  };

  const applyTemplate = (targetType: LabType) => {
    const tpl = LAB_TEMPLATES[targetType];
    emit(
      targetType,
      {
        filename: tpl.filename,
        instructions: tpl.instructions,
        starter_code: tpl.starter_code,
        validation_rule: tpl.validation_rule,
        expected_flag: tpl.expected_flag,
        hint: tpl.hint,
        seed_sql: tpl.seed_sql,
      },
      true
    );
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0B1020] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-white">
          <input
            type="checkbox"
            checked={hasLab}
            onChange={(e) => emit(labType, labConfig, e.target.checked)}
          />
          <Terminal className="h-4 w-4 text-cyan-400" />
          Enable Interactive Category Lab
        </label>

        {hasLab && (
          <button
            type="button"
            onClick={() => applyTemplate(labType)}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-[10px] text-cyan-300 hover:bg-cyan-500/20"
          >
            <Sparkles className="h-3 w-3" /> Load Category Starter
          </button>
        )}
      </div>

      {hasLab && (
        <div className="mt-4 space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-slate-400">Lab Category Engine</label>
              <select
                value={labType}
                onChange={(e) => applyTemplate(e.target.value as LabType)}
                className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
              >
                {(Object.keys(LAB_TEMPLATES) as LabType[]).map((key) => (
                  <option key={key} value={key}>
                    {LAB_TEMPLATES[key].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Workspace Filename</label>
              <input
                type="text"
                value={labConfig.filename || ''}
                onChange={(e) => emit(labType, { ...labConfig, filename: e.target.value })}
                placeholder="e.g. index.html or challenge.log"
                className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 font-mono text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-slate-400">Learner Instructions</label>
            <input
              type="text"
              value={labConfig.instructions || ''}
              onChange={(e) => emit(labType, { ...labConfig, instructions: e.target.value })}
              placeholder="Explain what the learner needs to build or solve..."
              className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-slate-400">Starter Code / Log Artifact</label>
            <textarea
              rows={5}
              value={labConfig.starter_code || ''}
              onChange={(e) => emit(labType, { ...labConfig, starter_code: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-[#060911] p-3 font-mono text-xs text-cyan-200"
            />
          </div>

          {labType === 'sql_pglite' && (
            <div>
              <label className="mb-1 block text-slate-400">
                Seed SQL (runs before learner query in in-browser PostgreSQL)
              </label>
              <textarea
                rows={4}
                value={labConfig.seed_sql || ''}
                onChange={(e) => emit(labType, { ...labConfig, seed_sql: e.target.value })}
                placeholder="CREATE TABLE ...; INSERT INTO ... VALUES ...;"
                className="w-full rounded-lg border border-slate-700 bg-[#060911] p-3 font-mono text-xs text-emerald-200"
              />
            </div>
          )}

          {labType === 'seclab_ctf' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-slate-400">Expected Flag (SecLab Check)</label>
                <input
                  type="text"
                  value={labConfig.expected_flag || ''}
                  onChange={(e) => emit(labType, { ...labConfig, expected_flag: e.target.value })}
                  placeholder="PCC{...}"
                  className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 font-mono text-emerald-300"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Optional Hint</label>
                <input
                  type="text"
                  value={labConfig.hint || ''}
                  onChange={(e) => emit(labType, { ...labConfig, hint: e.target.value })}
                  placeholder="Hint shown if learner requests help"
                  className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-slate-400">
                Automated Check Tokens (comma-separated required snippets or expected output)
              </label>
              <input
                type="text"
                value={labConfig.validation_rule || ''}
                onChange={(e) => emit(labType, { ...labConfig, validation_rule: e.target.value })}
                placeholder="e.g. <!doctype html>,<h1>,<main> or Total: 75"
                className="w-full rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 font-mono text-white"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
