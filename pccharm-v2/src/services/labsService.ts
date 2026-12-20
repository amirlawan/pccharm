import { supabase } from '../lib/supabase';
import type {
  LabCheck,
  LabCheckResult,
  LabEngine,
  LabFile,
  LessonLabLink,
  StandaloneLab,
} from '../types/database';

export interface LabEvaluationContext {
  code: string;
  stdout?: string;
  sqlColumns?: string[];
  sqlRowCount?: number;
  flagVerified?: boolean;
}

/**
 * Pure evaluator for typed lab checks (excluding server-side CTF verification,
 * which passes its boolean result via `ctx.flagVerified`).
 */
export function evaluateLabChecks(
  checks: LabCheck[],
  ctx: LabEvaluationContext
): { passed: boolean; score: number; results: LabCheckResult[] } {
  if (!checks || checks.length === 0) {
    return { passed: true, score: 100, results: [] };
  }

  const stdout = ctx.stdout ?? '';
  const code = ctx.code ?? '';

  const results: LabCheckResult[] = checks.map((check) => {
    switch (check.kind) {
      case 'code_contains': {
        const hay = check.caseSensitive ? code : code.toLowerCase();
        const needle = check.caseSensitive ? check.value : check.value.toLowerCase();
        const ok = hay.includes(needle);
        return {
          id: check.id,
          label: check.label,
          passed: ok,
          message: ok ? `Found "${check.value}"` : `Expected code to contain "${check.value}"`,
        };
      }
      case 'code_regex': {
        try {
          const re = new RegExp(check.pattern, check.flags ?? '');
          const ok = re.test(code);
          return {
            id: check.id,
            label: check.label,
            passed: ok,
            message: ok ? `Matched /${check.pattern}/` : `Code did not match /${check.pattern}/`,
          };
        } catch {
          return {
            id: check.id,
            label: check.label,
            passed: false,
            message: `Invalid regex pattern: ${check.pattern}`,
          };
        }
      }
      case 'stdout_equals': {
        const ok = stdout.trim() === check.expected.trim();
        return {
          id: check.id,
          label: check.label,
          passed: ok,
          message: ok
            ? `Output matched "${check.expected}"`
            : `Expected output "${check.expected}", got "${stdout.trim()}"`,
        };
      }
      case 'stdout_contains': {
        const ok = stdout.includes(check.expected);
        return {
          id: check.id,
          label: check.label,
          passed: ok,
          message: ok
            ? `Output contained "${check.expected}"`
            : `Expected output to contain "${check.expected}"`,
        };
      }
      case 'sql_row_count': {
        const actual = ctx.sqlRowCount ?? -1;
        const ok = actual === check.expected;
        return {
          id: check.id,
          label: check.label,
          passed: ok,
          message: ok
            ? `Returned ${actual} row(s)`
            : `Expected ${check.expected} row(s), got ${actual < 0 ? 'none' : actual}`,
        };
      }
      case 'sql_matches_columns': {
        const actual = (ctx.sqlColumns ?? []).map((c) => c.toLowerCase());
        const missing = check.columns.filter((c) => !actual.includes(c.toLowerCase()));
        const ok = missing.length === 0;
        return {
          id: check.id,
          label: check.label,
          passed: ok,
          message: ok
            ? `Matched columns: ${check.columns.join(', ')}`
            : `Missing columns: ${missing.join(', ')}`,
        };
      }
      case 'ctf_flag': {
        const ok = Boolean(ctx.flagVerified);
        return {
          id: check.id,
          label: check.label,
          passed: ok,
          message: ok ? 'Flag verified' : 'Incorrect or unverified flag',
        };
      }
    }
  });

  const passedCount = results.filter((r) => r.passed).length;
  const score = Math.round((passedCount / results.length) * 100);
  return {
    passed: passedCount === results.length,
    score,
    results,
  };
}

export function isMissingTableError(err: { message?: string; code?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    /does not exist|schema cache|could not find the table/i.test(err.message || '')
  );
}

export async function fetchAllLabs(): Promise<{ data: StandaloneLab[]; error: string | null; missingTable: boolean }> {
  const { data, error } = await supabase
    .from('labs')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    return { data: [], error: error.message, missingTable: isMissingTableError(error) };
  }
  return { data: (data as StandaloneLab[]) || [], error: null, missingTable: false };
}

export async function fetchLessonLabs(lessonId: string): Promise<{ data: LessonLabLink[]; missingTable: boolean }> {
  const { data, error } = await supabase
    .from('lesson_labs')
    .select('lesson_id, lab_id, order_index, is_required, lab:labs(*)')
    .eq('lesson_id', lessonId)
    .order('order_index', { ascending: true });

  if (error) {
    return { data: [], missingTable: isMissingTableError(error) };
  }

  const normalized: LessonLabLink[] = ((data as unknown[]) || []).map((row) => {
    const r = row as LessonLabLink & { lab?: StandaloneLab | StandaloneLab[] | null };
    const labObj = Array.isArray(r.lab) ? r.lab[0] || null : r.lab || null;
    return {
      lesson_id: r.lesson_id,
      lab_id: r.lab_id,
      order_index: r.order_index,
      is_required: r.is_required,
      lab: labObj,
    };
  });
  return { data: normalized, missingTable: false };
}

export async function saveStandaloneLab(
  lab: Partial<StandaloneLab>,
  secretFlag?: string
): Promise<{ data: StandaloneLab | null; error: string | null }> {
  const slug =
    (lab.slug || lab.title || 'lab')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `lab-${Date.now()}`;

  const payload = {
    slug,
    title: (lab.title || '').trim(),
    engine: (lab.engine || 'web') as LabEngine,
    difficulty: lab.difficulty || 'beginner',
    xp_reward: Number(lab.xp_reward ?? 20),
    instructions_md: lab.instructions_md || '',
    files: (lab.files || []) as LabFile[],
    setup_script: lab.setup_script || null,
    checks: (lab.checks || []) as LabCheck[],
    hints: lab.hints || [],
    status: lab.status || 'draft',
    updated_at: new Date().toISOString(),
  };

  const res = lab.id
    ? await supabase.from('labs').update(payload).eq('id', lab.id).select('*').single()
    : await supabase.from('labs').insert([payload]).select('*').single();

  if (res.error) {
    return { data: null, error: res.error.message };
  }

  const saved = res.data as StandaloneLab;

  // Store CTF flag exclusively in private lab_secrets table
  if (saved.engine === 'ctf' && typeof secretFlag === 'string' && secretFlag.trim() !== '') {
    const { error: secErr } = await supabase.from('lab_secrets').upsert(
      {
        lab_id: saved.id,
        expected_flag: secretFlag.trim(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'lab_id' }
    );
    if (secErr) {
      return { data: saved, error: `Lab saved, but could not save flag secret: ${secErr.message}` };
    }
  }

  return { data: saved, error: null };
}

export async function fetchLabSecretFlag(labId: string): Promise<string> {
  const { data } = await supabase
    .from('lab_secrets')
    .select('expected_flag')
    .eq('lab_id', labId)
    .maybeSingle();
  return (data?.expected_flag as string) || '';
}

export async function deleteStandaloneLab(labId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('labs').delete().eq('id', labId);
  return { error: error ? error.message : null };
}

export async function attachLabToLesson(
  lessonId: string,
  labId: string,
  orderIndex: number,
  isRequired = false
): Promise<{ error: string | null }> {
  const { error } = await supabase.from('lesson_labs').upsert(
    {
      lesson_id: lessonId,
      lab_id: labId,
      order_index: orderIndex,
      is_required: isRequired,
    },
    { onConflict: 'lesson_id,lab_id' }
  );
  return { error: error ? error.message : null };
}

export async function detachLabFromLesson(
  lessonId: string,
  labId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('lesson_labs')
    .delete()
    .eq('lesson_id', lessonId)
    .eq('lab_id', labId);
  return { error: error ? error.message : null };
}

export async function verifyLabFlag(
  labId: string,
  answer: string,
  courseId?: string,
  lessonId?: string
): Promise<{ configured: boolean; passed: boolean; message: string; xp_earned?: number }> {
  const { data, error } = await supabase.rpc('verify_lab_flag', {
    p_lab_id: labId,
    p_answer: answer,
    p_course_id: courseId || null,
    p_lesson_id: lessonId || null,
  });

  if (error || !data) {
    return {
      configured: false,
      passed: false,
      message: error?.message || 'Flag verification service unavailable.',
    };
  }
  return data as { configured: boolean; passed: boolean; message: string; xp_earned?: number };
}

export async function getPassedLabIds(userId: string, labIds: string[]): Promise<string[]> {
  if (!userId || labIds.length === 0) return [];
  const { data, error } = await supabase
    .from('lab_submissions')
    .select('lab_id')
    .eq('user_id', userId)
    .eq('passed', true)
    .in('lab_id', labIds);

  if (error || !data) return [];
  return Array.from(
    new Set(
      (data as { lab_id: string | null }[])
        .map((r) => r.lab_id)
        .filter((id): id is string => Boolean(id))
    )
  );
}
