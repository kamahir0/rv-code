import { describe, expect, test } from 'vitest';
import {
  BUILTIN_AND_MARKETPLACE_THEMES,
  DEFAULT_THEME_ID,
  loadThemeJson,
  parseCustomVscodeThemeJson,
  stripJsoncComments,
} from '../src/lib/themeCatalog';
import { resolveWorkbenchCssVars } from '../src/lib/workbenchColors';

describe('themeCatalog and workbenchColors', () => {
  test('includes all vscode builtin and shiki themes with dark plus default', () => {
    expect(DEFAULT_THEME_ID).toBe('dark-plus');
    expect(BUILTIN_AND_MARKETPLACE_THEMES[0].id).toBe('dark-plus');
    const builtins = BUILTIN_AND_MARKETPLACE_THEMES.filter((t) => t.category === 'builtin');
    expect(builtins.length).toBe(18);
    const slackOchin = BUILTIN_AND_MARKETPLACE_THEMES.find((t) => t.id === 'slack-ochin')!;
    expect(slackOchin.baseType).toBe('light');
    expect(BUILTIN_AND_MARKETPLACE_THEMES.length).toBe(77);
    for (const required of ['dark-plus', 'dark-modern', 'vs-2019-dark', 'light-plus', 'light-modern', 'hc-black', 'tokyo-night', 'one-dark-pro']) {
      expect(BUILTIN_AND_MARKETPLACE_THEMES.some((t) => t.id === required)).toBe(true);
    }
  });

  test('provides visual studio 2019 dark token palette', async () => {
    const vs2019 = BUILTIN_AND_MARKETPLACE_THEMES.find((t) => t.id === 'vs-2019-dark')!;
    expect(vs2019.name).toBe('Visual Studio 2019 Dark');
    const json = await loadThemeJson(vs2019);
    expect(json.colors?.['editor.foreground']?.toUpperCase()).toBe('#DCDCDC');
    const colors = new Set((json.tokenColors ?? []).map((t) => t.settings?.foreground?.toUpperCase()));
    for (const hex of ['#DCDCDC', '#D8A0DF', '#4EC9B0', '#86C691', '#B8D7A3', '#DCDCAA', '#D69D85', '#57A64A']) {
      expect(colors.has(hex)).toBe(true);
    }
  });

  test('resolves authentic dark plus workbench chrome colors', async () => {
    const darkPlus = BUILTIN_AND_MARKETPLACE_THEMES.find((t) => t.id === 'dark-plus')!;
    const json = await loadThemeJson(darkPlus);
    const vars = resolveWorkbenchCssVars(json, 'dark');
    expect(vars['--vsc-editor-bg'].toLowerCase()).toBe('#1e1e1e');
    expect(vars['--vsc-sidebar-bg'].toLowerCase()).toBe('#252526');
    expect(vars['--vsc-activitybar-bg'].toLowerCase()).toBe('#333333');
    expect(vars['--vsc-statusbar-bg'].toLowerCase()).toBe('#007acc');
  });

  test('resolves light plus and derived surfaces for external themes', async () => {
    const lightPlus = BUILTIN_AND_MARKETPLACE_THEMES.find((t) => t.id === 'light-plus')!;
    const lightJson = await loadThemeJson(lightPlus);
    const lightVars = resolveWorkbenchCssVars(lightJson, 'light');
    expect(lightVars['--vsc-editor-bg'].toLowerCase()).toBe('#ffffff');
    expect(lightVars['--vsc-sidebar-bg'].toLowerCase()).toBe('#f3f3f3');

    const minimalExternal = resolveWorkbenchCssVars(
      {
        name: 'custom-midnight',
        type: 'dark',
        colors: { 'editor.background': '#101420', 'editor.foreground': '#dce4f7' },
        tokenColors: [],
      },
      'dark',
    );
    expect(minimalExternal['--vsc-editor-bg']).toBe('#101420');
    expect(minimalExternal['--vsc-sidebar-bg']).not.toBe('#252526');
    expect(minimalExternal['--vsc-activitybar-bg']).not.toBe('#333333');

    const quietLightVars = resolveWorkbenchCssVars(
      {
        name: 'quiet-light',
        type: 'light',
        colors: { 'quickInputList.focusBackground': '#cadeb9' },
        tokenColors: [],
      },
      'light',
    );
    expect(quietLightVars['--vsc-quick-focus-fg'].toLowerCase()).toBe('#1e1e1e');
  });

  test('parses custom jsonc theme while preserving urls', () => {
    const raw = `{
      // line comment
      "name": "My Night Theme",
      "type": "dark",
      /* block comment */
      "homepage": "https://example.com/theme",
      "colors": {
        "editor.background": "#12151f",
        "editor.foreground": "#e0e6f0",
      },
      "tokenColors": [],
    }`;
    const cleaned = stripJsoncComments(raw);
    expect(cleaned).toContain('https://example.com/theme');
    const item = parseCustomVscodeThemeJson(raw);
    expect(item.category).toBe('custom');
    expect(item.name).toBe('My Night Theme');
    expect(item.swatches[0]).toBe('#12151f');
  });

  test('rejects invalid custom theme json', () => {
    expect(() => parseCustomVscodeThemeJson('{ broken json')).toThrow(/JSON/);
    expect(() => parseCustomVscodeThemeJson('{ "name": "Empty" }')).toThrow(/colors/);
    expect(() => parseCustomVscodeThemeJson('   ')).toThrow(/空/);
  });
});
