import { describe, expect, test } from 'vitest';
import {
  buildSplitRows,
  buildUnifiedRows,
  computeInlineWordDiff,
  extractSideSources,
  parseUnifiedPatch,
} from '../src/lib/diffParser';

describe('diffParser', () => {
  test('parses hunks with exact line numbers and context', () => {
    const patch = [
      '@@ -10,4 +10,5 @@ function demo()',
      ' const a = 1;',
      '-const b = 2;',
      '+const b = 20;',
      '+const c = 30;',
      ' return a + b;',
    ].join('\n');

    const hunks = parseUnifiedPatch(patch);
    expect(hunks).toHaveLength(1);
    expect(hunks[0].contextLabel).toBe('function demo()');
    expect(hunks[0].oldStart).toBe(10);
    expect(hunks[0].newStart).toBe(10);
    expect(hunks[0].lines).toEqual([
      expect.objectContaining({ kind: 'context', oldLine: 10, newLine: 10 }),
      expect.objectContaining({ kind: 'del', oldLine: 11, newLine: null, content: 'const b = 2;' }),
      expect.objectContaining({ kind: 'add', oldLine: null, newLine: 11, content: 'const b = 20;' }),
      expect.objectContaining({ kind: 'add', oldLine: null, newLine: 12, content: 'const c = 30;' }),
      expect.objectContaining({ kind: 'context', oldLine: 12, newLine: 13 }),
    ]);
  });

  test('aligns side by side rows with spacers for unmatched lines', () => {
    const patch = [
      '@@ -1,3 +1,5 @@',
      ' line1',
      '-oldValue = 1;',
      '+newValue = 1;',
      '+extraLineA = 2;',
      '+extraLineB = 3;',
      ' line3',
    ].join('\n');

    const hunks = parseUnifiedPatch(patch);
    const rows = buildSplitRows(hunks[0], 0);
    expect(rows).toHaveLength(5);
    expect(rows[1].isModifiedPair).toBe(true);
    expect(rows[1].left.lineNumber).toBe(2);
    expect(rows[1].right.lineNumber).toBe(2);
    expect(rows[1].left.segments?.some((s) => s.changed && s.text.includes('oldValue'))).toBe(true);
    expect(rows[1].right.segments?.some((s) => s.changed && s.text.includes('newValue'))).toBe(true);

    // Unmatched additions must use spacer on the left side
    expect(rows[2].left.kind).toBe('spacer');
    expect(rows[2].right.kind).toBe('add');
    expect(rows[2].right.lineNumber).toBe(3);
    expect(rows[3].left.kind).toBe('spacer');
    expect(rows[3].right.kind).toBe('add');
    expect(rows[3].right.lineNumber).toBe(4);
    expect(rows[4].left.lineNumber).toBe(3);
    expect(rows[4].right.lineNumber).toBe(5);
  });

  test('handles empty and binary patches without throwing', () => {
    expect(parseUnifiedPatch('')).toEqual([]);
    expect(parseUnifiedPatch(undefined)).toEqual([]);
    expect(parseUnifiedPatch('Binary files a/img.png and b/img.png differ')).toEqual([]);
  });

  test('builds unified rows and ignores whitespace changes when requested', () => {
    const patch = [
      '@@ -1,2 +1,2 @@',
      '-const x=1;',
      '+const x = 1;',
    ].join('\n');
    const hunks = parseUnifiedPatch(patch);
    const normal = buildUnifiedRows(hunks[0], 0, { ignoreWhitespace: false });
    expect(normal.map((r) => r.kind)).toEqual(['del', 'add']);

    const ignored = buildUnifiedRows(hunks[0], 0, { ignoreWhitespace: true });
    expect(ignored.map((r) => r.kind)).toEqual(['context']);
  });

  test('extracts continuous side sources and computes word diffs', () => {
    const patch = [
      '@@ -1,2 +1,2 @@',
      ' /* start',
      '- * old end */',
      '+ * new end */',
    ].join('\n');
    const hunks = parseUnifiedPatch(patch);
    const sources = extractSideSources(hunks);
    expect(sources.oldSource).toBe('/* start\n * old end */');
    expect(sources.newSource).toBe('/* start\n * new end */');

    const word = computeInlineWordDiff(' * old end */', ' * new end */');
    expect(word.oldSegments.some((s) => s.changed && s.text === 'old')).toBe(true);
    expect(word.newSegments.some((s) => s.changed && s.text === 'new')).toBe(true);
  });
});
