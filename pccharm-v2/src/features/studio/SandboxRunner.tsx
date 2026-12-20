import React, { useEffect, useMemo, useState } from 'react';
import { Play, RotateCcw, CheckCircle2, Terminal, Eye, Code, Flag } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/AuthContext';
import { evaluateLabChecks, verifyLabFlag } from '../../services/labsService';
import type { LabCheck, LabFile, Lesson, StandaloneLab } from '../../types/database';

interface SandboxRunnerProps {
  courseId: string;
  activeLesson: Lesson | null;
  standaloneLab?: StandaloneLab | null;
  onLabPassed?: (labId: string) => void;
}

interface SandboxPreset {
  mode: 'web' | 'js' | 'python' | 'sql' | 'ctf';
  filename: string;
  files: LabFile[];
  starterCode: string;
  instructions: string;
  validationTokens: string[];
  checks: LabCheck[];
  expectedFlag?: string;
  hint?: string;
  hints: string[];
  seedSql?: string;
  isStandalone?: boolean;
}

interface SqlResultTable {
  columns: string[];
  rows: Record<string, unknown>[];
}

// Lazy Pyodide loader (browser WASM Python 3.12, zero bundle impact)
interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (opts: { batched: (msg: string) => void }) => void;
  setStderr: (opts: { batched: (msg: string) => void }) => void;
}

let pyodidePromise: Promise<PyodideInstance> | null = null;

async function getPyodideRuntime(): Promise<PyodideInstance> {
  if (pyodidePromise) return pyodidePromise;
  pyodidePromise = new Promise((resolve, reject) => {
    const win = window as unknown as {
      loadPyodide?: (opts: { indexURL: string }) => Promise<PyodideInstance>;
    };
    const boot = () => {
      if (!win.loadPyodide) {
        reject(new Error('Pyodide loader unavailable'));
        return;
      }
      win
        .loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/' })
        .then(resolve)
        .catch(reject);
    };

    if (win.loadPyodide) {
      boot();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
    script.async = true;
    script.onload = boot;
    script.onerror = () => reject(new Error('Failed to load Python WASM runtime from CDN.'));
    document.head.appendChild(script);
  });
  return pyodidePromise;
}

function runJsInWorker(code: string): Promise<{ logs: string[]; error?: string }> {
  return new Promise((resolve) => {
    const workerSrc = `
      self.onmessage = (e) => {
        const logs = [];
        const console = {
          log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')),
          error: (...args) => logs.push('ERROR: ' + args.map(String).join(' ')),
          warn: (...args) => logs.push('WARN: ' + args.map(String).join(' '))
        };
        try {
          const fn = new Function('console', '"use strict";\\n' + e.data);
          fn(console);
          self.postMessage({ logs });
        } catch (err) {
          self.postMessage({ logs, error: err && err.message ? err.message : String(err) });
        }
      };
    `;
    const blob = new Blob([workerSrc], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const timer = setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({ logs: [], error: 'Execution timed out (2000ms limit).' });
    }, 2000);

    worker.onmessage = (ev) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve(ev.data as { logs: string[]; error?: string });
    };
    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({ logs: [], error: err.message });
    };
    worker.postMessage(code);
  });
}

function resolveSandboxPreset(
  courseId: string,
  lesson: Lesson | null,
  standaloneLab?: StandaloneLab | null
): SandboxPreset {
  if (standaloneLab) {
    const files =
      standaloneLab.files && standaloneLab.files.length > 0
        ? standaloneLab.files
        : [{ path: 'main.txt', content: '' }];
    return {
      mode: standaloneLab.engine,
      filename: files[0].path,
      files,
      starterCode: files[0].content,
      instructions: standaloneLab.instructions_md || 'Complete the task below and click Run.',
      validationTokens: [],
      checks: standaloneLab.checks || [],
      hints: standaloneLab.hints || [],
      hint: standaloneLab.hints?.[0],
      seedSql: standaloneLab.setup_script || undefined,
      isStandalone: true,
    };
  }

  if (lesson?.has_lab && (lesson.lab_config?.starter_code || lesson.lab_starter_code)) {
    const cfg = lesson.lab_config || {};
    const lt = lesson.lab_type;
    const lang = (lesson.lab_language || '').toLowerCase();

    let mode: SandboxPreset['mode'] = 'web';
    if (lt === 'seclab_ctf' || lang === 'bash' || lang === 'linux') mode = 'ctf';
    else if (lt === 'js_runner' || lang === 'js' || lang === 'javascript') mode = 'js';
    else if (lt === 'sql_pglite' || lang === 'sql') mode = 'sql';
    else if (lt === 'python_pyodide' || lt === 'ai_eval' || lang === 'python') mode = 'python';

    const filename = cfg.filename || lesson.lab_filename || 'main.txt';
    const starterCode = cfg.starter_code || lesson.lab_starter_code || '';

    return {
      mode,
      filename,
      files: [{ path: filename, content: starterCode }],
      starterCode,
      instructions:
        cfg.instructions ||
        lesson.lab_instructions ||
        'Edit the code below and click Run to validate.',
      validationTokens: (cfg.validation_rule || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      checks: [],
      expectedFlag: cfg.expected_flag,
      hint: cfg.hint,
      hints: cfg.hint ? [cfg.hint] : [],
      seedSql: cfg.seed_sql,
    };
  }

  const id = courseId.toLowerCase();
  if (id.includes('js') || id.includes('react')) {
    const starterCode = `function buildTrackSummary(courses) {\n  return courses.map((c, i) => \`\${i + 1}. \${c.toUpperCase()}\`);\n}\n\nconsole.log(buildTrackSummary(['html', 'css', 'react']));`;
    return {
      mode: 'js',
      filename: 'index.js',
      files: [{ path: 'index.js', content: starterCode }],
      instructions: 'Write JavaScript below and execute inside an isolated Web Worker.',
      starterCode,
      validationTokens: [],
      checks: [],
      hints: [],
    };
  }
  if (id.includes('python') || id.includes('ai') || id.includes('data')) {
    const starterCode = `def score_submission(passed_tests: int, total_tests: int) -> int:\n    if total_tests <= 0:\n        return 0\n    return round((passed_tests / total_tests) * 100)\n\nprint("Score:", score_submission(9, 10))`;
    return {
      mode: 'python',
      filename: 'main.py',
      files: [{ path: 'main.py', content: starterCode }],
      instructions: 'Run real Python 3.12 in the browser via Pyodide WebAssembly.',
      starterCode,
      validationTokens: [],
      checks: [],
      hints: [],
    };
  }
  if (id.includes('sql')) {
    const starterCode = `SELECT id, title, level\nFROM courses\nWHERE is_visible = true\nORDER BY title ASC;`;
    return {
      mode: 'sql',
      filename: 'query.sql',
      files: [{ path: 'query.sql', content: starterCode }],
      instructions: 'Run real PostgreSQL queries against an in-browser PGlite database.',
      seedSql: `
        CREATE TABLE IF NOT EXISTS courses (id TEXT PRIMARY KEY, title TEXT, level TEXT, is_visible BOOLEAN);
        INSERT INTO courses VALUES
          ('html', 'HTML5 Foundations', 'Beginner', true),
          ('sql', 'PostgreSQL Mastery', 'Intermediate', true),
          ('pentest', 'Penetration Testing', 'Expert', true)
        ON CONFLICT DO NOTHING;
      `,
      starterCode,
      validationTokens: [],
      checks: [],
      hints: [],
    };
  }
  if (id.includes('linux') || id.includes('sec') || id.includes('hack') || id.includes('pentest')) {
    const starterCode = `2026-12-08T02:14:11Z sshd[4821]: Failed password for admin from 198.51.100.42\n2026-12-08T02:14:15Z sshd[4821]: Accepted publickey for analyst from 10.0.4.12\n# Flag format: PCC{198.51.100.42}`;
    return {
      mode: 'ctf',
      filename: 'audit.log',
      files: [{ path: 'audit.log', content: starterCode }],
      instructions: 'Use terminal commands (ls, cat audit.log, grep Failed) and submit the flag.',
      starterCode,
      validationTokens: [],
      checks: [],
      expectedFlag: 'PCC{198.51.100.42}',
      hint: 'Check the source IP address on the Failed password line.',
      hints: ['Check the source IP address on the Failed password line.'],
    };
  }

  const starterCode = `<!doctype html>\n<html lang="en">\n<head>\n  <style>\n    body { font-family: system-ui; background: #0b1120; color: #f1f5f9; padding: 1.5rem; }\n    .card { border: 1px solid #22d3ee55; border-radius: 12px; padding: 1rem 1.25rem; background: #131b2e; }\n    h1 { color: #ff7e5f; margin: 0 0 .5rem; font-size: 1.25rem; }\n  </style>\n</head>\n<body>\n  <main class="card">\n    <h1>PcCharm Live Preview</h1>\n    <p>Edit this HTML and click Run to render live.</p>\n  </main>\n</body>\n</html>`;
  return {
    mode: 'web',
    filename: 'index.html',
    files: [{ path: 'index.html', content: starterCode }],
    instructions: 'Edit HTML/CSS below to see a live sandboxed iframe preview and DOM check.',
    starterCode,
    validationTokens: ['<!doctype html>', '<h1', '<main'],
    checks: [],
    hints: [],
  };
}

export const SandboxRunner: React.FC<SandboxRunnerProps> = ({
  courseId,
  activeLesson,
  standaloneLab,
  onLabPassed,
}) => {
  const { user } = useAuth();
  const preset = useMemo(
    () => resolveSandboxPreset(courseId, activeLesson, standaloneLab),
    [courseId, activeLesson, standaloneLab]
  );

  const [files, setFiles] = useState<LabFile[]>(preset.files);
  const [activeFileIdx, setActiveFileIdx] = useState(0);
  const [code, setCode] = useState(preset.starterCode);
  const [renderedHtml, setRenderedHtml] = useState(preset.starterCode);
  const [running, setRunning] = useState(false);
  const [labPassed, setLabPassed] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [flagInput, setFlagInput] = useState('');
  const [terminalCmd, setTerminalCmd] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [sqlTable, setSqlTable] = useState<SqlResultTable | null>(null);
  const [logs, setLogs] = useState<{ text: string; tone: 'ok' | 'err' | 'muted' }[]>([
    { text: `Ready: ${preset.filename} (${preset.mode.toUpperCase()} sandbox)`, tone: 'muted' },
  ]);
  const [view, setView] = useState<'code' | 'preview'>('code');

  // Load saved submission if activeLesson or standaloneLab exists
  useEffect(() => {
    setFiles(preset.files);
    setActiveFileIdx(0);
    setCode(preset.starterCode);
    setRenderedHtml(preset.starterCode);
    setFlagInput('');
    setTerminalCmd('');
    setShowHint(false);
    setSqlTable(null);
    setLabPassed(false);
    setAttempts(0);
    setLogs([
      { text: `Ready: ${preset.filename} (${preset.mode.toUpperCase()} sandbox)`, tone: 'muted' },
    ]);

    if (!user) return;
    const query = standaloneLab?.id
      ? supabase
          .from('lab_submissions')
          .select('code, passed, attempts')
          .eq('user_id', user.id)
          .eq('lab_id', standaloneLab.id)
          .maybeSingle()
      : activeLesson?.id
      ? supabase
          .from('lab_submissions')
          .select('code, passed, attempts')
          .eq('user_id', user.id)
          .eq('lesson_id', activeLesson.id)
          .maybeSingle()
      : null;

    if (!query) return;
    query.then(({ data }) => {
      if (data) {
        if (data.code) {
          setCode(data.code as string);
          setRenderedHtml(data.code as string);
        }
        setLabPassed(Boolean(data.passed));
        setAttempts((data.attempts as number) || 0);
      }
    });
  }, [preset, user, activeLesson?.id, standaloneLab?.id]);

  const persistSubmission = async (
    passed: boolean,
    outputText: string,
    score?: number
  ) => {
    if (!user || (!activeLesson?.id && !standaloneLab?.id)) return;
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (passed) {
      setLabPassed(true);
      if (standaloneLab?.id && onLabPassed) onLabPassed(standaloneLab.id);
    }

    if (standaloneLab?.id) {
      await supabase.from('lab_submissions').upsert(
        {
          user_id: user.id,
          course_id: courseId || null,
          lesson_id: activeLesson?.id || null,
          lab_id: standaloneLab.id,
          code,
          files,
          passed: passed || labPassed,
          score: score ?? (passed ? 100 : 0),
          attempts: nextAttempts,
          output_log: outputText,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,lab_id' }
      );
    } else if (activeLesson?.id) {
      await supabase.from('lab_submissions').upsert(
        {
          user_id: user.id,
          course_id: courseId,
          lesson_id: activeLesson.id,
          code,
          passed: passed || labPassed,
          attempts: nextAttempts,
          output_log: outputText,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,lesson_id' }
      );
    }

    if (passed && !labPassed) {
      await supabase.from('user_activity_logs').insert([
        {
          user_id: user.id,
          activity_type: 'lab_pass',
          course_id: courseId,
          lesson_id: activeLesson?.id || null,
          xp_earned: standaloneLab?.xp_reward ?? 20,
        },
      ]);
    }
  };

  const handleTerminalCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = terminalCmd.trim();
    if (!raw) return;
    setTerminalCmd('');
    const parts = raw.split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (cmd === 'clear') {
      setLogs([]);
      return;
    }
    if (cmd === 'help') {
      setLogs((prev) => [
        ...prev,
        { text: `$ ${raw}`, tone: 'muted' },
        { text: 'Commands: ls, cat <file>, grep <term>, whoami, clear', tone: 'ok' },
      ]);
      return;
    }
    if (cmd === 'whoami') {
      setLogs((prev) => [
        ...prev,
        { text: `$ ${raw}`, tone: 'muted' },
        { text: 'analyst@pccharm-seclab', tone: 'ok' },
      ]);
      return;
    }
    if (cmd === 'ls') {
      setLogs((prev) => [
        ...prev,
        { text: `$ ${raw}`, tone: 'muted' },
        { text: files.map((f) => f.path).join('   '), tone: 'ok' },
      ]);
      return;
    }
    if (cmd === 'cat') {
      const target = parts[1];
      const matchFile = target ? files.find((f) => f.path === target) : files[activeFileIdx];
      if (!matchFile) {
        setLogs((prev) => [
          ...prev,
          { text: `$ ${raw}`, tone: 'muted' },
          { text: `cat: ${target}: No such file or directory`, tone: 'err' },
        ]);
        return;
      }
      const body = matchFile.path === files[activeFileIdx]?.path ? code : matchFile.content;
      setLogs((prev) => [
        ...prev,
        { text: `$ ${raw}`, tone: 'muted' },
        ...body.split('\n').map((line) => ({ text: line, tone: 'ok' as const })),
      ]);
      return;
    }
    if (cmd === 'grep') {
      const args = parts.slice(1);
      const lastArg = args[args.length - 1];
      const targetFile =
        args.length > 1 ? files.find((f) => f.path === lastArg) : undefined;
      if (targetFile) args.pop();
      const sourceText = targetFile
        ? targetFile.path === files[activeFileIdx]?.path
          ? code
          : targetFile.content
        : code;
      const term = args.join(' ').replace(/^['"]|['"]$/g, '').toLowerCase();
      const matches = sourceText
        .split('\n')
        .filter((l) => l.toLowerCase().includes(term));
      setLogs((prev) => [
        ...prev,
        { text: `$ ${raw}`, tone: 'muted' },
        ...(matches.length > 0
          ? matches.map((m) => ({ text: m, tone: 'ok' as const }))
          : [{ text: '(no matches)', tone: 'muted' as const }]),
      ]);
      return;
    }

    setLogs((prev) => [
      ...prev,
      { text: `$ ${raw}`, tone: 'muted' },
      { text: `bash: ${cmd}: command not found (try "help")`, tone: 'err' },
    ]);
  };

  const handleRun = async () => {
    setRunning(true);
    setSqlTable(null);

    try {
      if (preset.mode === 'web') {
        setRenderedHtml(code);
        let checks: { text: string; tone: 'ok' | 'err' }[];
        let passed = false;
        let score = 0;

        if (preset.isStandalone && preset.checks.length > 0) {
          const evalRes = evaluateLabChecks(preset.checks, { code });
          passed = evalRes.passed;
          score = evalRes.score;
          checks = evalRes.results.map((r) => ({
            text: `${r.passed ? '✓' : '✗'} ${r.label}: ${r.message}`,
            tone: r.passed ? 'ok' : 'err',
          }));
        } else {
          const lower = code.toLowerCase();
          const tokens =
            preset.validationTokens.length > 0
              ? preset.validationTokens
              : ['<!doctype html>', '<h1', '<main'];
          checks = tokens.map((tok) =>
            lower.includes(tok.toLowerCase())
              ? { text: `✓ Matched ${tok}`, tone: 'ok' as const }
              : { text: `✗ Missing expected ${tok}`, tone: 'err' as const }
          );
          passed = checks.every((c) => c.tone === 'ok');
          score = passed ? 100 : 0;
        }
        setLogs(checks);
        setView('preview');
        await persistSubmission(passed, checks.map((c) => c.text).join('\n'), score);
        return;
      }

      if (preset.mode === 'js') {
        const result = await runJsInWorker(code);
        const out: { text: string; tone: 'ok' | 'err' | 'muted' }[] = result.logs.map((l) => ({
          text: l,
          tone: 'ok',
        }));
        if (result.error) {
          out.push({ text: `RuntimeError: ${result.error}`, tone: 'err' });
        } else if (out.length === 0) {
          out.push({ text: '✓ Executed in isolated Web Worker (0 errors).', tone: 'ok' });
        }

        let assertionsOk = !result.error;
        let score = assertionsOk ? 100 : 0;
        if (!result.error && preset.isStandalone && preset.checks.length > 0) {
          const evalRes = evaluateLabChecks(preset.checks, {
            code,
            stdout: result.logs.join('\n'),
          });
          assertionsOk = evalRes.passed;
          score = evalRes.score;
          evalRes.results.forEach((r) => {
            out.push({
              text: `${r.passed ? '✓' : '✗'} ${r.label}: ${r.message}`,
              tone: r.passed ? 'ok' : 'err',
            });
          });
        } else if (!result.error && preset.validationTokens.length > 0) {
          const joined = result.logs.join('\n');
          preset.validationTokens.forEach((tok) => {
            if (joined.includes(tok)) {
              out.push({ text: `✓ Assertion passed: "${tok}"`, tone: 'ok' });
            } else {
              assertionsOk = false;
              out.push({ text: `✗ Expected output containing "${tok}"`, tone: 'err' });
            }
          });
        }
        setLogs(out);
        await persistSubmission(assertionsOk, out.map((o) => o.text).join('\n'), score);
        return;
      }

      if (preset.mode === 'python') {
        setLogs([{ text: 'Booting Python 3.12 WASM runtime...', tone: 'muted' }]);
        const py = await getPyodideRuntime();
        const stdout: string[] = [];
        const stderr: string[] = [];
        py.setStdout({ batched: (msg) => stdout.push(msg) });
        py.setStderr({ batched: (msg) => stderr.push(msg) });
        await py.runPythonAsync(code);

        const out: { text: string; tone: 'ok' | 'err' | 'muted' }[] = [
          ...stdout.map((line) => ({ text: line, tone: 'ok' as const })),
          ...stderr.map((line) => ({ text: line, tone: 'err' as const })),
        ];
        if (out.length === 0) {
          out.push({ text: '✓ Python executed cleanly (0 errors).', tone: 'ok' });
        }

        const joined = stdout.join('\n');
        let passed = stderr.length === 0;
        let score = passed ? 100 : 0;
        if (passed && preset.isStandalone && preset.checks.length > 0) {
          const evalRes = evaluateLabChecks(preset.checks, { code, stdout: joined });
          passed = evalRes.passed;
          score = evalRes.score;
          evalRes.results.forEach((r) => {
            out.push({
              text: `${r.passed ? '✓' : '✗'} ${r.label}: ${r.message}`,
              tone: r.passed ? 'ok' : 'err',
            });
          });
        } else {
          preset.validationTokens.forEach((tok) => {
            if (joined.includes(tok) || code.includes(tok)) {
              out.push({ text: `✓ Verified: ${tok}`, tone: 'ok' });
            } else {
              passed = false;
              out.push({ text: `✗ Missing expected output/token: ${tok}`, tone: 'err' });
            }
          });
        }
        setLogs(out);
        await persistSubmission(passed, out.map((o) => o.text).join('\n'), score);
        return;
      }

      if (preset.mode === 'sql') {
        setLogs([{ text: 'Booting PostgreSQL WASM (PGlite)...', tone: 'muted' }]);
        const { PGlite } = await import('@electric-sql/pglite');
        const db = new PGlite();
        try {
          const defaultSeed = `
            CREATE TABLE IF NOT EXISTS courses (id TEXT PRIMARY KEY, title TEXT, level TEXT, is_visible BOOLEAN);
            INSERT INTO courses VALUES
              ('html', 'HTML5 Foundations', 'Beginner', true),
              ('sql', 'PostgreSQL Mastery', 'Intermediate', true),
              ('pentest', 'Penetration Testing', 'Expert', true)
            ON CONFLICT DO NOTHING;
          `;
          await db.exec(preset.seedSql || defaultSeed);
          const res = await db.query<Record<string, unknown>>(code);
          const cols = res.fields.map((f) => f.name);
          setSqlTable({ columns: cols, rows: res.rows });
          const out: { text: string; tone: 'ok' | 'err' | 'muted' }[] = [
            { text: `✓ Query returned ${res.rows.length} row(s).`, tone: 'ok' },
          ];
          let passed = true;
          let score = 100;
          if (preset.isStandalone && preset.checks.length > 0) {
            const evalRes = evaluateLabChecks(preset.checks, {
              code,
              sqlColumns: cols,
              sqlRowCount: res.rows.length,
            });
            passed = evalRes.passed;
            score = evalRes.score;
            evalRes.results.forEach((r) => {
              out.push({
                text: `${r.passed ? '✓' : '✗'} ${r.label}: ${r.message}`,
                tone: r.passed ? 'ok' : 'err',
              });
            });
          }
          setLogs(out);
          await persistSubmission(passed, out.map((o) => o.text).join('\n'), score);
        } finally {
          await db.close().catch(() => {});
        }
        return;
      }

      // CTF Mode: use server-side RPC for standalone labs so flags are never exposed
      if (standaloneLab?.id) {
        const res = await verifyLabFlag(standaloneLab.id, flagInput, courseId, activeLesson?.id);
        setLogs([{ text: `${res.passed ? '✓' : '✗'} ${res.message}`, tone: res.passed ? 'ok' : 'err' }]);
        if (res.passed) {
          setLabPassed(true);
          if (onLabPassed) onLabPassed(standaloneLab.id);
        }
        return;
      }

      if (!preset.expectedFlag?.trim()) {
        const msg = 'No expected flag is configured for this lab yet. Contact an instructor.';
        setLogs([{ text: msg, tone: 'err' }]);
        return;
      }
      const ok = flagInput.trim() === preset.expectedFlag.trim();
      const msg = ok
        ? '✓ Flag verified! SecLab challenge solved (+20 XP).'
        : '✗ Incorrect flag. Inspect the log using terminal commands.';
      setLogs([{ text: msg, tone: ok ? 'ok' : 'err' }]);
      await persistSubmission(ok, msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLogs([{ text: `Error: ${msg}`, tone: 'err' }]);
      await persistSubmission(false, msg);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#080D1A]">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#0E1422] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-cyan-400" />
          <span className="font-mono text-xs font-semibold text-white">{preset.filename}</span>
          {labPassed && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
              PASSED
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {preset.mode === 'web' && (
            <div className="mr-1 inline-flex rounded-lg border border-slate-700 bg-[#070A12] p-0.5">
              <button
                type="button"
                onClick={() => setView('code')}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                  view === 'code' ? 'bg-slate-700 text-white' : 'text-slate-400'
                }`}
              >
                <Code className="h-3 w-3" /> Code
              </button>
              <button
                type="button"
                onClick={() => setView('preview')}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
                  view === 'preview' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                }`}
              >
                <Eye className="h-3 w-3" /> Preview
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setFiles(preset.files);
              setActiveFileIdx(0);
              setCode(preset.starterCode);
              setRenderedHtml(preset.starterCode);
              setSqlTable(null);
              setFlagInput('');
              setTerminalCmd('');
              setShowHint(false);
              setLogs([
                { text: `Ready: ${preset.filename} (${preset.mode.toUpperCase()} sandbox)`, tone: 'muted' },
              ]);
            }}
            title="Reset code"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={running}
            onClick={handleRun}
            className="inline-flex items-center gap-1 rounded-lg bg-[#FF7E5F] px-3 py-1 text-xs font-semibold text-[#070A12] hover:brightness-110 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Running...' : preset.mode === 'ctf' ? 'Verify' : 'Run'}
          </button>
        </div>
      </div>

      <div className="border-b border-slate-800/80 bg-[#0B1020] px-4 py-2 text-xs text-slate-400">
        {preset.instructions}
      </div>

      {files.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b border-slate-800 bg-[#070A12] px-3 py-1.5">
          {files.map((f, idx) => (
            <button
              key={f.path}
              type="button"
              onClick={() => {
                const updated = [...files];
                updated[activeFileIdx] = { ...updated[activeFileIdx], content: code };
                setFiles(updated);
                setActiveFileIdx(idx);
                setCode(updated[idx].content);
              }}
              className={`shrink-0 rounded px-2.5 py-1 font-mono text-[11px] ${
                idx === activeFileIdx
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {f.path}
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-hidden">
        {preset.mode === 'web' && view === 'preview' ? (
          <iframe
            title="Sandbox Live Preview"
            sandbox="allow-scripts"
            srcDoc={renderedHtml}
            className="h-full w-full border-0 bg-[#0B1120]"
          />
        ) : (
          <textarea
            aria-label="Sandbox code editor"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="h-full w-full resize-none bg-[#060911] p-4 font-mono text-xs leading-relaxed text-slate-200 outline-none"
          />
        )}
      </div>

      {preset.mode === 'ctf' && (
        <div className="space-y-2 border-t border-slate-800 bg-[#0B1020] p-3 text-xs">
          <form onSubmit={handleTerminalCommand} className="flex gap-2">
            <input
              type="text"
              value={terminalCmd}
              onChange={(e) => setTerminalCmd(e.target.value)}
              placeholder="Terminal: ls, cat audit.log, grep Failed, help"
              className="flex-1 rounded-lg border border-slate-700 bg-[#050810] px-3 py-1.5 font-mono text-xs text-cyan-200 outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="rounded-lg border border-slate-700 px-3 py-1 text-slate-300 hover:text-white"
            >
              Exec
            </button>
          </form>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Flag className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-amber-400" />
              <input
                type="text"
                value={flagInput}
                onChange={(e) => setFlagInput(e.target.value)}
                placeholder="Enter flag e.g. PCC{...}"
                className="w-full rounded-lg border border-slate-700 bg-[#070A12] py-1.5 pr-3 pl-8 font-mono text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>
            {preset.hint && (
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300 hover:text-white"
              >
                Hint
              </button>
            )}
          </div>
          {showHint && preset.hint && (
            <p className="text-[11px] text-amber-300">Hint: {preset.hint}</p>
          )}
        </div>
      )}

      {/* SQL Live Result Table */}
      {sqlTable && sqlTable.columns.length > 0 && (
        <div className="max-h-36 overflow-auto border-t border-slate-800 bg-[#070A12]">
          <table className="w-full text-left font-mono text-[11px]">
            <thead className="border-b border-slate-800 bg-[#0E1422] text-cyan-300">
              <tr>
                {sqlTable.columns.map((col) => (
                  <th key={col} className="px-3 py-1.5">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-slate-200">
              {sqlTable.rows.map((r, rIdx) => (
                <tr key={rIdx}>
                  {sqlTable.columns.map((col) => (
                    <td key={col} className="px-3 py-1">
                      {String(r[col] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="max-h-36 overflow-y-auto border-t border-slate-800 bg-[#050810] p-3 font-mono text-xs">
        <div className="mb-1 flex items-center gap-1.5 text-[10px] tracking-wider text-slate-500 uppercase">
          <CheckCircle2 className="h-3 w-3 text-cyan-400" /> Output
        </div>
        <div className="space-y-1">
          {logs.map((line, i) => (
            <div
              key={`${line.text}-${i}`}
              className={
                line.tone === 'ok'
                  ? 'text-emerald-400'
                  : line.tone === 'err'
                  ? 'text-red-400'
                  : 'text-slate-400'
              }
            >
              {line.text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
