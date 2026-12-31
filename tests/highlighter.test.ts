// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { extractSideSources, parseUnifiedPatch } from '../src/lib/diffParser';
import { highlightCodeLines } from '../src/lib/highlighter';
import { BUILTIN_AND_MARKETPLACE_THEMES } from '../src/lib/themeCatalog';

describe('highlighter', () => {
  test('preserves multiline syntax state across diff lines', async () => {
    const darkPlus = BUILTIN_AND_MARKETPLACE_THEMES.find((t) => t.id === 'dark-plus')!;
    const darkModern = BUILTIN_AND_MARKETPLACE_THEMES.find((t) => t.id === 'dark-modern')!;
    const patch = [
      '@@ -1,3 +1,4 @@',
      ' /* block comment start',
      '-   old middle line',
      '+   new middle line still comment',
      '    end of comment */',
      '+export const answer: number = 42;',
    ].join('\n');

    const hunks = parseUnifiedPatch(patch);
    const { newSource } = extractSideSources(hunks);
    const tsTokens = await highlightCodeLines(newSource, 'typescript', darkPlus);
    expect(tsTokens).toHaveLength(4);
    // Line 1 and Line 2 must both preserve VS Code Dark+ comment green (#6A9955)
    expect(tsTokens[0][0].color?.toLowerCase()).toBe('#6a9955');
    expect(tsTokens[1][0].color?.toLowerCase()).toBe('#6a9955');

    const pyTokens = await highlightCodeLines(
      'def greet(name: str) -> str:\n    return f"hi {name}"',
      'python',
      darkModern,
    );
    expect(pyTokens).toHaveLength(2);
    expect(pyTokens[0].some((t) => t.color)).toBe(true);

    const rsTokens = await highlightCodeLines(
      'pub fn add(a: i32, b: i32) -> i32 { a + b }',
      'rust',
      darkPlus,
    );
    expect(rsTokens[0].some((t) => t.color)).toBe(true);
  });

  test('falls back cleanly for unknown languages', async () => {
    const darkPlus = BUILTIN_AND_MARKETPLACE_THEMES.find((t) => t.id === 'dark-plus')!;
    const tokens = await highlightCodeLines(
      'hello unknown\nline two',
      'definitely-unknown-lang',
      darkPlus,
    );
    expect(tokens).toEqual([[{ content: 'hello unknown' }], [{ content: 'line two' }]]);
  });
});
