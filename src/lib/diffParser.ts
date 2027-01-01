import type {
  DiffHunk,
  DiffLine,
  InlineWordSegment,
  OverviewMarker,
  SplitDiffRow,
  UnifiedDiffRow,
} from '../types/github';

export const MAX_FULL_FILE_LINES = 3500;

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
  _hunkIndex: number,
  options?: { ignoreWhitespace?: boolean },
): SplitDiffRow[] {
  const ignoreWhitespace = options?.ignoreWhitespace ?? false;
  const rows: SplitDiffRow[] = [];
  const usedKeys = new Map<string, number>();
  const nextKey = (base: string): string => {
    const count = usedKeys.get(base) ?? 0;
    usedKeys.set(base, count + 1);
    return count === 0 ? base : `${base}#${count}`;
  };
  const lines = hunk.lines;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.kind === 'context') {
      rows.push({
        key: nextKey(`s-ctx-${line.oldLine ?? 'x'}-${line.newLine ?? 'x'}`),
        isModifiedPair: false,
        hunkAnchorIndex: line.hunkAnchorIndex,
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
      const anchor = d?.hunkAnchorIndex ?? a?.hunkAnchorIndex;

      if (d && a) {
        if (ignoreWhitespace && shouldSkipWhitespaceChange(d.content, a.content)) {
          rows.push({
            key: nextKey(`s-ws-${d.oldLine ?? 'x'}-${a.newLine ?? 'x'}`),
            isModifiedPair: false,
            hunkAnchorIndex: anchor,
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
          key: nextKey(`s-mod-${d.oldLine ?? 'x'}-${a.newLine ?? 'x'}`),
          isModifiedPair: true,
          hunkAnchorIndex: anchor,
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
          key: nextKey(`s-del-${d.oldLine ?? 'x'}`),
          isModifiedPair: false,
          hunkAnchorIndex: anchor,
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
          key: nextKey(`s-add-${a.newLine ?? 'x'}`),
          isModifiedPair: false,
          hunkAnchorIndex: anchor,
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
  _hunkIndex: number,
  options?: { ignoreWhitespace?: boolean },
): UnifiedDiffRow[] {
  const ignoreWhitespace = options?.ignoreWhitespace ?? false;
  const rows: UnifiedDiffRow[] = [];
  const usedKeys = new Map<string, number>();
  const nextKey = (base: string): string => {
    const count = usedKeys.get(base) ?? 0;
    usedKeys.set(base, count + 1);
    return count === 0 ? base : `${base}#${count}`;
  };
  const lines = hunk.lines;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.kind === 'context') {
      rows.push({
        key: nextKey(`u-ctx-${line.oldLine ?? 'x'}-${line.newLine ?? 'x'}`),
        kind: 'context',
        content: line.content,
        oldLine: line.oldLine,
        newLine: line.newLine,
        sourceIndex: line.newIndex ?? line.oldIndex ?? null,
        noNewline: line.noNewline,
        hunkAnchorIndex: line.hunkAnchorIndex,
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
        key: nextKey(`u-del-${d.oldLine ?? 'x'}`),
        kind: 'del',
        content: d.content,
        oldLine: d.oldLine,
        newLine: null,
        sourceIndex: d.oldIndex ?? null,
        segments: delSegments[idx],
        noNewline: d.noNewline,
        hunkAnchorIndex: d.hunkAnchorIndex,
      });
    });

    adds.forEach((a, idx) => {
      if (skipped.has(idx)) {
        rows.push({
          key: nextKey(`u-ws-${dels[idx].oldLine ?? 'x'}-${a.newLine ?? 'x'}`),
          kind: 'context',
          content: a.content,
          oldLine: dels[idx].oldLine,
          newLine: a.newLine,
          sourceIndex: a.newIndex ?? null,
          hunkAnchorIndex: dels[idx].hunkAnchorIndex ?? a.hunkAnchorIndex,
        });
        return;
      }
      rows.push({
        key: nextKey(`u-add-${a.newLine ?? 'x'}`),
        kind: 'add',
        content: a.content,
        oldLine: null,
        newLine: a.newLine,
        sourceIndex: a.newIndex ?? null,
        segments: addSegments[idx],
        noNewline: a.noNewline,
        hunkAnchorIndex: a.hunkAnchorIndex,
      });
    });
  }

  return rows;
}

/**
 * GitHub パッチのハンク群と head ファイル全文を結合し、VS Code 標準に近い
 * ファイル全体の差分ハンク（正確な旧/新行番号・Shiki 連続インデックス・ハンク位置アンカー付き）を再構成する。
 * 経緯: vscode-full-diff-and-tree / テスト: reconstructs full file diff preserving patch hunks and line numbers
 */
export function buildFullFileHunk(
  hunks: DiffHunk[],
  headContent: string | null | undefined,
): DiffHunk | null {
  if (!headContent || hunks.length === 0) return null;

  const normalized = headContent.replace(/\r\n/g, '\n');
  const headLines = normalized.split('\n');
  if (headLines.length > 1 && headLines[headLines.length - 1] === '') {
    headLines.pop();
  }
  if (headLines.length === 0 || headLines.length > MAX_FULL_FILE_LINES) return null;

  const sortedHunks = [...hunks].sort((a, b) => a.newStart - b.newStart);
  let maxParsedNewLine = 0;
  for (const hunk of sortedHunks) {
    for (const line of hunk.lines) {
      if (line.newLine !== null && line.newLine > maxParsedNewLine) {
        maxParsedNewLine = line.newLine;
      }
    }
  }
  if (maxParsedNewLine > headLines.length) {
    return null;
  }

  const lines: DiffLine[] = [];
  let cursorNew = 1;
  let delta = 0; // oldLine = newLine - delta
  let oldIndex = 0;
  let newIndex = 0;

  const pushUnchangedUntil = (exclusiveNewEnd: number) => {
    const limit = Math.min(exclusiveNewEnd, headLines.length + 1);
    while (cursorNew < limit) {
      const content = headLines[cursorNew - 1] ?? '';
      lines.push({
        kind: 'context',
        content,
        oldLine: cursorNew - delta,
        newLine: cursorNew,
        oldIndex: oldIndex++,
        newIndex: newIndex++,
      });
      cursorNew++;
    }
  };

  sortedHunks.forEach((hunk, hunkIdx) => {
    // Pure deletion hunks (newLines === 0) anchor newStart on the unchanged line before the deletion.
    const targetStart =
      hunk.newLines === 0 ? (hunk.newStart === 0 ? 1 : hunk.newStart + 1) : Math.max(1, hunk.newStart);
    if (targetStart > cursorNew) {
      pushUnchangedUntil(targetStart);
    }

    const anchorPos = hunk.lines.findIndex((l) => l.kind !== 'context');
    const chosenAnchor = anchorPos >= 0 ? anchorPos : 0;

    hunk.lines.forEach((line, lineIdx) => {
      const hunkAnchorIndex = lineIdx === chosenAnchor ? hunkIdx : undefined;
      if (line.kind === 'add') {
        lines.push({
          kind: 'add',
          content: line.content,
          oldLine: null,
          newLine: line.newLine,
          noNewline: line.noNewline,
          newIndex: newIndex++,
          hunkAnchorIndex,
        });
        if (line.newLine !== null && line.newLine >= cursorNew) {
          cursorNew = line.newLine + 1;
        }
      } else if (line.kind === 'del') {
        lines.push({
          kind: 'del',
          content: line.content,
          oldLine: line.oldLine,
          newLine: null,
          noNewline: line.noNewline,
          oldIndex: oldIndex++,
          hunkAnchorIndex,
        });
      } else {
        lines.push({
          kind: 'context',
          content: line.content,
          oldLine: line.oldLine,
          newLine: line.newLine,
          noNewline: line.noNewline,
          oldIndex: oldIndex++,
          newIndex: newIndex++,
          hunkAnchorIndex,
        });
        if (line.newLine !== null && line.newLine >= cursorNew) {
          cursorNew = line.newLine + 1;
        }
      }
    });

    // Recompute old/new offset from actual hunk counts (handles zero-context add/delete hunks).
    const nextOldLine = hunk.oldLines === 0 ? hunk.oldStart + 1 : hunk.oldStart + hunk.oldLines;
    delta = cursorNew - nextOldLine;
  });

  pushUnchangedUntil(headLines.length + 1);

  return {
    header: `@@ -1,${Math.max(0, oldIndex)} +1,${Math.max(0, newIndex)} @@`,
    oldStart: 1,
    oldLines: oldIndex,
    newStart: 1,
    newLines: newIndex,
    contextLabel: 'full-file',
    lines,
  };
}

export function computeOverviewMarkers(
  rows: Array<{ kind: 'context' | 'add' | 'del' | 'mod'; hasComment?: boolean }>,
): OverviewMarker[] {
  const total = rows.length;
  if (total === 0) return [];

  const markers: OverviewMarker[] = [];
  const pushSpan = (start: number, end: number, kind: OverviewMarker['kind']) => {
    const topPct = (start / total) * 100;
    const rawHeight = ((end - start + 1) / total) * 100;
    markers.push({
      topPct,
      heightPct: Math.max(0.9, Math.min(100 - topPct, rawHeight)),
      kind,
    });
  };

  let spanStart = -1;
  let spanKind: 'add' | 'del' | 'mod' | null = null;
  for (let i = 0; i < total; i++) {
    const row = rows[i];
    if (row.hasComment) {
      pushSpan(i, i, 'comment');
    }
    const changeKind = row.kind === 'context' ? null : row.kind;
    if (changeKind === spanKind) continue;
    if (spanKind !== null && spanStart >= 0) {
      pushSpan(spanStart, i - 1, spanKind);
    }
    spanKind = changeKind;
    spanStart = changeKind !== null ? i : -1;
  }
  if (spanKind !== null && spanStart >= 0) {
    pushSpan(spanStart, total - 1, spanKind);
  }

  return markers;
}
