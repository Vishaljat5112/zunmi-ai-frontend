export interface DiffLine {
  type: 'add' | 'remove' | 'context';
  oldLineNumber?: number;
  newLineNumber?: number;
  oldLine?: number;
  newLine?: number;
  content: string;
}

export interface ParsedGitDiff {
  id: string;
  title: string;
  filename: string;
  description?: string;
  stats: { additions: number; deletions: number };
  aiReview?: {
    verdict: string;
    securityScore: string;
    performanceGain: string;
    summary: string;
    points: string[];
  };
  lines: DiffLine[];
}

export const MAX_DIFF_BYTES = 512 * 1024; // 512 KB

export function parseUnifiedDiff(rawText: string): { diffs: ParsedGitDiff[]; error?: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { diffs: [], error: 'Please paste a unified Git diff or upload a .diff/.patch/.txt file.' };
  }
  if (new Blob([rawText]).size > MAX_DIFF_BYTES) {
    return { diffs: [], error: 'Diff input exceeds the 512 KB size limit.' };
  }

  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const diffs: ParsedGitDiff[] = [];
  let current: ParsedGitDiff | null = null;
  let oldLine = 0;
  let newLine = 0;

  const pushCurrent = () => {
    if (current && current.lines.length > 0) {
      diffs.push(current);
    }
  };

  for (const line of lines) {
    if (line.startsWith('diff --git ')) {
      pushCurrent();
      const parts = line.split(' ');
      const bPath = parts[3] ? parts[3].replace(/^b\//, '') : 'unknown-file';
      current = {
        id: `diff-${diffs.length + 1}`,
        title: bPath,
        filename: bPath,
        stats: { additions: 0, deletions: 0 },
        lines: [],
      };
      oldLine = 0;
      newLine = 0;
      continue;
    }

    if (line.startsWith('--- ') || line.startsWith('+++ ')) {
      if (line.startsWith('+++ ')) {
        const file = line.slice(4).replace(/^b\//, '').trim();
        if (!current) {
          current = {
            id: `diff-${diffs.length + 1}`,
            title: file || 'pasted-diff',
            filename: file || 'pasted-diff',
            stats: { additions: 0, deletions: 0 },
            lines: [],
          };
        } else if (file && file !== '/dev/null') {
          current.filename = file;
          current.title = file;
        }
      }
      continue;
    }

    if (line.startsWith('@@ ')) {
      const match = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (match) {
        oldLine = parseInt(match[1], 10);
        newLine = parseInt(match[2], 10);
      }
      if (!current) {
        current = {
          id: `diff-${diffs.length + 1}`,
          title: 'pasted-diff',
          filename: 'pasted-diff',
          stats: { additions: 0, deletions: 0 },
          lines: [],
        };
      }
      current.lines.push({ type: 'context', content: line });
      continue;
    }

    if (line.startsWith('index ') || line.startsWith('new file mode') || line.startsWith('deleted file mode')) {
      continue;
    }

    if (line.startsWith('+')) {
      if (!current) {
        current = {
          id: `diff-${diffs.length + 1}`,
          title: 'pasted-diff',
          filename: 'pasted-diff',
          stats: { additions: 0, deletions: 0 },
          lines: [],
        };
      }
      current.stats.additions += 1;
      current.lines.push({ type: 'add', newLineNumber: newLine++, content: line.slice(1) });
    } else if (line.startsWith('-')) {
      if (!current) {
        current = {
          id: `diff-${diffs.length + 1}`,
          title: 'pasted-diff',
          filename: 'pasted-diff',
          stats: { additions: 0, deletions: 0 },
          lines: [],
        };
      }
      current.stats.deletions += 1;
      current.lines.push({ type: 'remove', oldLineNumber: oldLine++, content: line.slice(1) });
    } else if (current && (line.startsWith(' ') || line === '')) {
      if (line === '' && current.lines.length === 0) continue;
      current.lines.push({
        type: 'context',
        oldLineNumber: oldLine++,
        newLineNumber: newLine++,
        content: line.startsWith(' ') ? line.slice(1) : line,
      });
    }
  }

  pushCurrent();

  const hasChanges = diffs.some((d) => d.stats.additions > 0 || d.stats.deletions > 0);
  if (diffs.length === 0 || !hasChanges) {
    return {
      diffs: [],
      error: 'No valid unified diff changes (+/-) were found in the provided input.',
    };
  }

  return { diffs };
}
