import { describe, it, expect } from 'vitest';
import { parseUnifiedDiff } from '../../utils/unifiedDiffParser';

describe('parseUnifiedDiff', () => {
  it('parses added, removed, and context lines across multiple files', () => {
    const raw = [
      'diff --git a/src/a.ts b/src/a.ts',
      '--- a/src/a.ts',
      '+++ b/src/a.ts',
      '@@ -1,2 +1,2 @@',
      ' const x = 1;',
      '-const y = 2;',
      '+const y = 3;',
      'diff --git a/src/b.ts b/src/b.ts',
      '--- a/src/b.ts',
      '+++ b/src/b.ts',
      '@@ -1,1 +1,1 @@',
      '+export const ok = true;',
    ].join('\n');

    const res = parseUnifiedDiff(raw);
    expect(res.error).toBeUndefined();
    expect(res.diffs).toHaveLength(2);
    expect(res.diffs[0].filename).toBe('src/a.ts');
    expect(res.diffs[0].stats).toEqual({ additions: 1, deletions: 1 });
    expect(res.diffs[1].filename).toBe('src/b.ts');
    expect(res.diffs[1].stats).toEqual({ additions: 1, deletions: 0 });
  });

  it('returns validation error for empty or invalid diff input', () => {
    expect(parseUnifiedDiff('   ').error).toBeTruthy();
    expect(parseUnifiedDiff('hello world without diff markers').error).toBeTruthy();
  });
});
