import type {
  DiffHunk,
  DiffLine,
  InlineWordSegment,
  SplitDiffRow,
  UnifiedDiffRow,
} from '../types/github';

const HUNK_HEADER_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/;

export function parseUnifiedPatch(patch?: string | null): DiffHunk[] {
  if (!patch || !patch.trim()) return [];
  const normalized = patch.replace(/\r\n/g, '\n').replace(/\n$/, '');
  const rawLines = normalized.split('\n');
  const hunks: DiffHunk[] = [];
  let current: DiffHunk | null = null;
  let oldLine = 0;
  let newLine = 0;
  let oldIndex = 0;
  let newIndex = 0;

  for (const raw of rawLines) {
    const headerMatch = HUNK_HEADER_RE.exec(raw);
    if (headerMatch) {
      oldLine = Number(headerMatch[1]);
      const oldLines = headerMatch[2] === undefined ? 1 : Number(headerMatch[2]);
      newLine = Number(headerMatch[3]);
      const newLines = headerMatch[4] === undefined ? 1 : Number(headerMatch[4]);
      current = {
        header: raw,
        oldStart: oldLine,
        oldLines,
        newStart: newLine,
        newLines,
        contextLabel: headerMatch[5].trim(),
        lines: [],
      };
      hunks.push(current);
      continue;
    }

    if (!current) continue;

    if (raw.startsWith('\\ No newline at end of file')) {
      const prev = current.lines[current.lines.length - 1];
      if (prev) prev.noNewline = true;
      continue;
    }

    const prefix = raw[0];
    const content = raw.slice(1);

    if (prefix === '+') {
      current.lines.push({
        kind: 'add',
        content,
        oldLine: null,
        newLine: newLine++,
        newIndex: newIndex++,
      });
    } else if (prefix === '-') {
      current.lines.push({
        kind: 'del',
        content,
        oldLine: oldLine++,
        newLine: null,
        oldIndex: oldIndex++,
      });
    } else if (prefix === ' ' || raw === '') {
      current.lines.push({
        kind: 'context',
        content: prefix === ' ' ? content : '',
        oldLine: oldLine++,
        newLine: newLine++,
        oldIndex: oldIndex++,
        newIndex: newIndex++,
      });
    }
  }

  return hunks;
}

/**
 * 差分を行単位ではなく旧側/新側の連続テキストに再構成する。
 * 複数行コメントや文字列リテラルのシンタックス状態を Shiki に維持させるため。
 * 経緯: initial-pr-reviewer-app / テスト: preserves multiline syntax state across diff lines
 */
export function extractSideSources(hunks: DiffHunk[]): {
  oldSource: string;
  newSource: string;
} {
  const oldLines: string[] = [];
  const newLines: string[] = [];

  for (const hunk of hunks) {
    for (const line of hunk.lines) {
      if (line.oldIndex !== undefined) oldLines[line.oldIndex] = line.content;
      if (line.newIndex !== undefined) newLines[line.newIndex] = line.content;
    }
  }

  return {
    oldSource: oldLines.join('\n'),
    newSource: newLines.join('\n'),
  };
}

function tokenizeWords(line: string): string[] {
  return line.match(/[A-Za-z0-9_$]+|\s+|[^\sA-Za-z0-9_$]/g) ?? [];
}

function mergeSegments(segments: InlineWordSegment[]): InlineWordSegment[] {
  const merged: InlineWordSegment[] = [];
  for (const seg of segments) {
    if (!seg.text) continue;
    const prev = merged[merged.length - 1];
    if (prev && prev.changed === seg.changed) {
      prev.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

export function computeInlineWordDiff(
  oldText: string,
  newText: string,
): { oldSegments: InlineWordSegment[]; newSegments: InlineWordSegment[] } {
  if (oldText === newText) {
    return {
      oldSegments: oldText ? [{ text: oldText, changed: false }] : [],
      newSegments: newText ? [{ text: newText, changed: false }] : [],
    };
  }

  const a = tokenizeWords(oldText);
  const b = tokenizeWords(newText);

  // Guard very long lines against quadratic LCS memory usage
  if (a.length * b.length > 40000) {
    return {
      oldSegments: oldText ? [{ text: oldText, changed: true }] : [],
      newSegments: newText ? [{ text: newText, changed: true }] : [],
    };
  }

  // Trim shared prefix/suffix for faster, cleaner highlights
  let prefix = 0;
  while (prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }

  const midA = a.slice(prefix, a.length - suffix);
  const midB = b.slice(prefix, b.length - suffix);
  const m = midA.length;
  const n = midB.length;

  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] =
        midA[i] === midB[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const oldMid: InlineWordSegment[] = [];
  const newMid: InlineWordSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (midA[i] === midB[j]) {
      oldMid.push({ text: midA[i], changed: false });
      newMid.push({ text: midB[j], changed: false });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      oldMid.push({ text: midA[i], changed: true });
      i++;
    } else {
      newMid.push({ text: midB[j], changed: true });
      j++;
    }
  }
  while (i < m) oldMid.push({ text: midA[i++], changed: true });
  while (j < n) newMid.push({ text: midB[j++], changed: true });

  const prefixText = a.slice(0, prefix).join('');
  const suffixText = suffix > 0 ? a.slice(a.length - suffix).join('') : '';

  return {
    oldSegments: mergeSegments([
      { text: prefixText, changed: false },
      ...oldMid,
      { text: suffixText, changed: false },
    ]),
    newSegments: mergeSegments([
      { text: prefixText, changed: false },
      ...newMid,
      { text: suffixText, changed: false },
    ]),
  };
}

function shouldSkipWhitespaceChange(oldText: string, newText: string): boolean {
  return oldText.replace(/\s+/g, '') === newText.replace(/\s+/g, '');
}

/**
 * 連続した削除/追加ブロックを 1 対 1 でペアリングし、余りを spacer 行で揃える。
 * 左右の行番号と対応関係が崩れるのを防ぐ。
 * 経緯: initial-pr-reviewer-app / テスト: aligns side by side rows with spacers for unmatched lines
 */
export function buildSplitRows(
  hunk: DiffHunk,
  hunkIndex: number,
  options?: { ignoreWhitespace?: boolean },
): SplitDiffRow[] {
  const ignoreWhitespace = options?.ignoreWhitespace ?? false;
  const rows: SplitDiffRow[] = [];
  const lines = hunk.lines;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.kind === 'context') {
      rows.push({
        key: `h${hunkIndex}-ctx-${i}`,
        isModifiedPair: false,
        left: {
          kind: 'context',
          content: line.content,
          lineNumber: line.oldLine,
          sourceIndex: line.oldIndex ?? null,
          noNewline: line.noNewline,
        },
        right: {
          kind: 'context',
          content: line.content,
          lineNumber: line.newLine,
          sourceIndex: line.newIndex ?? null,
          noNewline: line.noNewline,
        },
      });
      i++;
      continue;
    }

    const dels: DiffLine[] = [];
    const adds: DiffLine[] = [];
    while (i < lines.length && lines[i].kind === 'del') dels.push(lines[i++]);
    while (i < lines.length && lines[i].kind === 'add') adds.push(lines[i++]);

    const count = Math.max(dels.length, adds.length);
    for (let k = 0; k < count; k++) {
      const d = dels[k];
      const a = adds[k];

      if (d && a) {
        if (ignoreWhitespace && shouldSkipWhitespaceChange(d.content, a.content)) {
          rows.push({
            key: `h${hunkIndex}-ws-${i}-${k}`,
            isModifiedPair: false,
            left: {
              kind: 'context',
              content: d.content,
              lineNumber: d.oldLine,
              sourceIndex: d.oldIndex ?? null,
            },
            right: {
              kind: 'context',
              content: a.content,
              lineNumber: a.newLine,
              sourceIndex: a.newIndex ?? null,
            },
          });
          continue;
        }
        const wordDiff = computeInlineWordDiff(d.content, a.content);
        rows.push({
          key: `h${hunkIndex}-mod-${i}-${k}`,
          isModifiedPair: true,
          left: {
            kind: 'del',
            content: d.content,
            lineNumber: d.oldLine,
            sourceIndex: d.oldIndex ?? null,
            segments: wordDiff.oldSegments,
            noNewline: d.noNewline,
          },
          right: {
            kind: 'add',
            content: a.content,
            lineNumber: a.newLine,
            sourceIndex: a.newIndex ?? null,
            segments: wordDiff.newSegments,
            noNewline: a.noNewline,
          },
        });
      } else if (d) {
        rows.push({
          key: `h${hunkIndex}-del-${i}-${k}`,
          isModifiedPair: false,
          left: {
            kind: 'del',
            content: d.content,
            lineNumber: d.oldLine,
            sourceIndex: d.oldIndex ?? null,
            noNewline: d.noNewline,
          },
          right: {
            kind: 'spacer',
            content: '',
            lineNumber: null,
            sourceIndex: null,
          },
        });
      } else if (a) {
        rows.push({
          key: `h${hunkIndex}-add-${i}-${k}`,
          isModifiedPair: false,
          left: {
            kind: 'spacer',
            content: '',
            lineNumber: null,
            sourceIndex: null,
          },
          right: {
            kind: 'add',
            content: a.content,
            lineNumber: a.newLine,
            sourceIndex: a.newIndex ?? null,
            noNewline: a.noNewline,
          },
        });
      }
    }
  }

  return rows;
}

export function buildUnifiedRows(
  hunk: DiffHunk,
  hunkIndex: number,
  options?: { ignoreWhitespace?: boolean },
): UnifiedDiffRow[] {
  const ignoreWhitespace = options?.ignoreWhitespace ?? false;
  const rows: UnifiedDiffRow[] = [];
  const lines = hunk.lines;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.kind === 'context') {
      rows.push({
        key: `u-h${hunkIndex}-ctx-${i}`,
        kind: 'context',
        content: line.content,
        oldLine: line.oldLine,
        newLine: line.newLine,
        sourceIndex: line.newIndex ?? line.oldIndex ?? null,
        noNewline: line.noNewline,
      });
      i++;
      continue;
    }

    const dels: DiffLine[] = [];
    const adds: DiffLine[] = [];
    while (i < lines.length && lines[i].kind === 'del') dels.push(lines[i++]);
    while (i < lines.length && lines[i].kind === 'add') adds.push(lines[i++]);

    const pairs = Math.min(dels.length, adds.length);
    const delSegments: Array<InlineWordSegment[] | undefined> = new Array(dels.length);
    const addSegments: Array<InlineWordSegment[] | undefined> = new Array(adds.length);
    const skipped = new Set<number>();

    for (let k = 0; k < pairs; k++) {
      if (ignoreWhitespace && shouldSkipWhitespaceChange(dels[k].content, adds[k].content)) {
        skipped.add(k);
        continue;
      }
      const diff = computeInlineWordDiff(dels[k].content, adds[k].content);
      delSegments[k] = diff.oldSegments;
      addSegments[k] = diff.newSegments;
    }

    dels.forEach((d, idx) => {
      if (skipped.has(idx)) return;
      rows.push({
        key: `u-h${hunkIndex}-del-${i}-${idx}`,
        kind: 'del',
        content: d.content,
        oldLine: d.oldLine,
        newLine: null,
        sourceIndex: d.oldIndex ?? null,
        segments: delSegments[idx],
        noNewline: d.noNewline,
      });
    });

    adds.forEach((a, idx) => {
      if (skipped.has(idx)) {
        rows.push({
          key: `u-h${hunkIndex}-ws-${i}-${idx}`,
          kind: 'context',
          content: a.content,
          oldLine: dels[idx].oldLine,
          newLine: a.newLine,
          sourceIndex: a.newIndex ?? null,
        });
        return;
      }
      rows.push({
        key: `u-h${hunkIndex}-add-${i}-${idx}`,
        kind: 'add',
        content: a.content,
        oldLine: null,
        newLine: a.newLine,
        sourceIndex: a.newIndex ?? null,
        segments: addSegments[idx],
        noNewline: a.noNewline,
      });
    });
  }

  return rows;
}
