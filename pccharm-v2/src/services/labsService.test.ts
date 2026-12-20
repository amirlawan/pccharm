import { describe, expect, it } from 'vitest';
import { evaluateLabChecks } from './labsService';

describe('evaluateLabChecks', () => {
  it('evaluates code_contains and code_regex checks accurately', () => {
    const res = evaluateLabChecks(
      [
        { id: 'c1', label: 'Has main', kind: 'code_contains', value: '<main' },
        { id: 'c2', label: 'Has h1 tag', kind: 'code_regex', pattern: '<h1[^>]*>.*</h1>', flags: 'i' },
      ],
      { code: '<main><h1>Hello</h1></main>' }
    );
    expect(res.passed).toBe(true);
    expect(res.score).toBe(100);
    expect(res.results.every((r) => r.passed)).toBe(true);
  });

  it('evaluates stdout checks and reports partial score', () => {
    const res = evaluateLabChecks(
      [
        { id: 'c1', label: 'Contains Total', kind: 'stdout_contains', expected: 'Total: 75' },
        { id: 'c2', label: 'Exact output', kind: 'stdout_equals', expected: '75' },
      ],
      { code: '', stdout: 'Total: 75' }
    );
    expect(res.passed).toBe(false);
    expect(res.score).toBe(50);
  });

  it('evaluates sql row count and column checks', () => {
    const res = evaluateLabChecks(
      [
        { id: 's1', label: '3 rows', kind: 'sql_row_count', expected: 3 },
        { id: 's2', label: 'Columns match', kind: 'sql_matches_columns', columns: ['id', 'title'] },
      ],
      { code: 'SELECT id, title FROM courses;', sqlColumns: ['id', 'title', 'level'], sqlRowCount: 3 }
    );
    expect(res.passed).toBe(true);
    expect(res.score).toBe(100);
  });

  it('respects server-verified ctf_flag boolean', () => {
    expect(
      evaluateLabChecks([{ id: 'f1', label: 'Valid flag', kind: 'ctf_flag' }], {
        code: '',
        flagVerified: false,
      }).passed
    ).toBe(false);

    expect(
      evaluateLabChecks([{ id: 'f1', label: 'Valid flag', kind: 'ctf_flag' }], {
        code: '',
        flagVerified: true,
      }).passed
    ).toBe(true);
  });
});
