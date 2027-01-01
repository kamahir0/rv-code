import { bundledThemes, type BundledTheme } from 'shiki';
import type { ThemeBaseType, ThemeCatalogItem, VscodeThemeJson } from '../types/theme';
import { inferBaseType } from './workbenchColors';

export const DEFAULT_THEME_ID = 'dark-plus';
export const DEFAULT_LIGHT_THEME_ID = 'light-plus';

interface BuiltinMeta {
  id: string;
  name: string;
  baseType: ThemeBaseType;
  swatches: [string, string, string, string, string];
  source: 'shiki' | 'local';
}

// All 17 official VS Code built-in themes plus Visual Studio 2019 Dark (Dark+ first as the default).
const VSCODE_BUILTIN_LIST: BuiltinMeta[] = [
  { id: 'dark-plus', name: 'Dark+', baseType: 'dark', swatches: ['#1e1e1e', '#252526', '#007acc', '#569cd6', '#ce9178'], source: 'shiki' },
  { id: 'dark-modern', name: 'Dark Modern', baseType: 'dark', swatches: ['#1f1f1f', '#181818', '#0078d4', '#569cd6', '#dcdcaa'], source: 'local' },
  { id: 'vs-2019-dark', name: 'Visual Studio 2019 Dark', baseType: 'dark', swatches: ['#1e1e1e', '#252526', '#007acc', '#d8a0df', '#d69d85'], source: 'local' },
  { id: 'light-plus', name: 'Light+', baseType: 'light', swatches: ['#ffffff', '#f3f3f3', '#007acc', '#0000ff', '#a31515'], source: 'shiki' },
  { id: 'light-modern', name: 'Light Modern', baseType: 'light', swatches: ['#ffffff', '#f8f8f8', '#005fb8', '#0000ff', '#008000'], source: 'local' },
  { id: 'dark-vs', name: 'Dark (Visual Studio)', baseType: 'dark', swatches: ['#1e1e1e', '#252526', '#007acc', '#569cd6', '#6a9955'], source: 'local' },
  { id: 'light-vs', name: 'Light (Visual Studio)', baseType: 'light', swatches: ['#ffffff', '#f3f3f3', '#007acc', '#0000ff', '#008000'], source: 'local' },
  { id: 'hc-black', name: 'Dark High Contrast', baseType: 'hc-dark', swatches: ['#000000', '#000000', '#6fc3df', '#569cd6', '#ce9178'], source: 'local' },
  { id: 'hc-light', name: 'Light High Contrast', baseType: 'hc-light', swatches: ['#ffffff', '#ffffff', '#0f4a85', '#0000ff', '#a31515'], source: 'local' },
  { id: 'abyss', name: 'Abyss', baseType: 'dark', swatches: ['#000c18', '#060621', '#225588', '#6688cc', '#22aa44'], source: 'local' },
  { id: 'kimbie-dark', name: 'Kimbie Dark', baseType: 'dark', swatches: ['#221a0f', '#362712', '#d3af86', '#98676a', '#889b4a'], source: 'local' },
  { id: 'monokai', name: 'Monokai', baseType: 'dark', swatches: ['#272822', '#1e1f1c', '#75715e', '#f92672', '#a6e22e'], source: 'shiki' },
  { id: 'monokai-dimmed', name: 'Monokai Dimmed', baseType: 'dark', swatches: ['#1e1e1e', '#272727', '#676867', '#9872a2', '#9aa83a'], source: 'local' },
  { id: 'quiet-light', name: 'Quiet Light', baseType: 'light', swatches: ['#f5f5f5', '#f2f2f2', '#705697', '#4b69c6', '#448c27'], source: 'local' },
  { id: 'red', name: 'Red', baseType: 'dark', swatches: ['#390000', '#330000', '#970000', '#f12727', '#fec758'], source: 'shiki' },
  { id: 'solarized-dark', name: 'Solarized Dark', baseType: 'dark', swatches: ['#002b36', '#073642', '#268bd2', '#859900', '#b58900'], source: 'shiki' },
  { id: 'solarized-light', name: 'Solarized Light', baseType: 'light', swatches: ['#fdf6e3', '#eee8d5', '#268bd2', '#859900', '#d33682'], source: 'shiki' },
  { id: 'tomorrow-night-blue', name: 'Tomorrow Night Blue', baseType: 'dark', swatches: ['#002451', '#001c40', '#7285b7', '#bbdaff', '#d1f1a9'], source: 'local' },
];

const BUILTIN_IDS = new Set(VSCODE_BUILTIN_LIST.map((t) => t.id));

const LOCAL_THEME_LOADERS: Record<string, () => Promise<{ default: VscodeThemeJson }>> = {
  'dark-modern': () => import('../themes/builtin/dark-modern.json') as Promise<{ default: VscodeThemeJson }>,
  'vs-2019-dark': () => import('../themes/builtin/vs-2019-dark.json') as Promise<{ default: VscodeThemeJson }>,
  'light-modern': () => import('../themes/builtin/light-modern.json') as Promise<{ default: VscodeThemeJson }>,
  'dark-vs': () => import('../themes/builtin/dark-vs.json') as Promise<{ default: VscodeThemeJson }>,
  'light-vs': () => import('../themes/builtin/light-vs.json') as Promise<{ default: VscodeThemeJson }>,
  'hc-black': () => import('../themes/builtin/hc-black.json') as Promise<{ default: VscodeThemeJson }>,
  'hc-light': () => import('../themes/builtin/hc-light.json') as Promise<{ default: VscodeThemeJson }>,
  abyss: () => import('../themes/builtin/abyss.json') as Promise<{ default: VscodeThemeJson }>,
  'kimbie-dark': () => import('../themes/builtin/kimbie-dark.json') as Promise<{ default: VscodeThemeJson }>,
  'monokai-dimmed': () => import('../themes/builtin/monokai-dimmed.json') as Promise<{ default: VscodeThemeJson }>,
  'quiet-light': () => import('../themes/builtin/quiet-light.json') as Promise<{ default: VscodeThemeJson }>,
  'tomorrow-night-blue': () => import('../themes/builtin/tomorrow-night-blue.json') as Promise<{ default: VscodeThemeJson }>,
};

const KNOWN_LIGHT_SHIKI = new Set([
  'ayu-light',
  'catppuccin-latte',
  'everforest-light',
  'github-light',
  'github-light-default',
  'github-light-high-contrast',
  'gruvbox-light-hard',
  'gruvbox-light-medium',
  'gruvbox-light-soft',
  'horizon-bright',
  'kanagawa-lotus',
  'material-theme-lighter',
  'min-light',
  'night-owl-light',
  'one-light',
  'rose-pine-dawn',
  'slack-ochin',
  'snazzy-light',
  'vitesse-light',
]);

const KNOWN_SWATCHES: Record<string, [string, string, string, string, string]> = {
  'one-dark-pro': ['#282c34', '#21252b', '#528bff', '#c678dd', '#98c379'],
  'tokyo-night': ['#1a1b26', '#16161e', '#7aa2f7', '#bb9af7', '#9ece6a'],
  'github-dark': ['#24292e', '#1f2428', '#0366d6', '#f97583', '#9ecbff'],
  'github-dark-default': ['#0d1117', '#010409', '#58a6ff', '#ff7b72', '#a5d6ff'],
  'github-dark-dimmed': ['#22272e', '#1c2128', '#539bf5', '#f47067', '#96d0ff'],
  'github-dark-high-contrast': ['#0a0c10', '#010409', '#71b7ff', '#ff9492', '#addcff'],
  'github-light': ['#ffffff', '#f6f8fa', '#0366d6', '#d73a49', '#032f62'],
  'github-light-default': ['#ffffff', '#f6f8fa', '#0969da', '#cf222e', '#0a3069'],
  'github-light-high-contrast': ['#ffffff', '#ffffff', '#0349b4', '#a0111f', '#0a3069'],
  dracula: ['#282a36', '#21222c', '#bd93f9', '#ff79c6', '#50fa7b'],
  'dracula-soft': ['#282a36', '#21222c', '#9580ff', '#ff80bf', '#8aff80'],
  nord: ['#2e3440', '#242933', '#88c0d0', '#81a1c1', '#a3be8c'],
  'catppuccin-mocha': ['#1e1e2e', '#181825', '#89b4fa', '#cba6f7', '#a6e3a1'],
  'catppuccin-macchiato': ['#24273a', '#1e2030', '#8aadf4', '#c6a0f6', '#a6da95'],
  'catppuccin-frappe': ['#303446', '#292c3c', '#8caaee', '#ca9ee6', '#a6d189'],
  'catppuccin-latte': ['#eff1f5', '#e6e9ef', '#1e66f5', '#8839ef', '#40a02b'],
  'night-owl': ['#011627', '#01111d', '#82aaff', '#c792ea', '#ecc48d'],
  'night-owl-light': ['#fbfbfb', '#f0f0f0', '#4876d6', '#994cc3', '#c96765'],
  'ayu-dark': ['#0b0e14', '#0d1017', '#e6b450', '#ff8f40', '#aad94c'],
  'ayu-mirage': ['#1f2430', '#171b24', '#ffcc66', '#ffad66', '#d5ff80'],
  'ayu-light': ['#fcfcfc', '#f3f4f5', '#ff9940', '#fa8d3e', '#86b300'],
  'gruvbox-dark-hard': ['#1d2021', '#282828', '#83a598', '#fb4934', '#b8bb26'],
  'gruvbox-dark-medium': ['#282828', '#1d2021', '#83a598', '#fb4934', '#b8bb26'],
  'gruvbox-dark-soft': ['#32302f', '#282828', '#83a598', '#fb4934', '#b8bb26'],
  'gruvbox-light-hard': ['#f9f5d7', '#f2e5bc', '#076678', '#9d0006', '#79740e'],
  'gruvbox-light-medium': ['#fbf1c7', '#ebdbb2', '#076678', '#9d0006', '#79740e'],
  'gruvbox-light-soft': ['#f2e5bc', '#ebdbb2', '#076678', '#9d0006', '#79740e'],
  'kanagawa-wave': ['#1f1f28', '#16161d', '#7e9cd8', '#957fb8', '#98bb6c'],
  'kanagawa-dragon': ['#181616', '#0d0c0c', '#8ba4b0', '#c4746e', '#8a9a7b'],
  'kanagawa-lotus': ['#f2ecbc', '#e5ddb0', '#4d699b', '#624c83', '#6f894e'],
  'rose-pine': ['#191724', '#1f1d2e', '#c4a7e7', '#eb6f92', '#9ccfd8'],
  'rose-pine-moon': ['#232136', '#2a273f', '#c4a7e7', '#eb6f92', '#9ccfd8'],
  'rose-pine-dawn': ['#faf4ed', '#f2e9e1', '#907aa9', '#b4637a', '#56949f'],
  'everforest-dark': ['#2d353b', '#272e33', '#a7c080', '#e67e80', '#dbbc7f'],
  'everforest-light': ['#fdf6e3', '#f4f0d9', '#8da101', '#f85552', '#dfa000'],
  'vitesse-dark': ['#121212', '#181818', '#4d9375', '#cb7676', '#c98a7d'],
  'vitesse-black': ['#000000', '#0a0a0a', '#4d9375', '#cb7676', '#c98a7d'],
  'vitesse-light': ['#ffffff', '#f7f7f7', '#1e754f', '#ab5959', '#b56959'],
  'one-light': ['#fafafa', '#eaeaeb', '#4078f2', '#a626a4', '#50a14f'],
  'synthwave-84': ['#262335', '#241b2f', '#ff7edb', '#fede5d', '#36f9f6'],
  poimandres: ['#1b1e28', '#171922', '#5de4c7', '#add7ff', '#d0679d'],
  vesper: ['#101010', '#161616', '#ffc799', '#99ffe4', '#a0a0a0'],
  'min-dark': ['#1f1f1f', '#1a1a1a', '#f97583', '#b392f0', '#9db1c5'],
  'min-light': ['#ffffff', '#f5f5f5', '#d32f2f', '#6f42c1', '#22863a'],
};

function formatThemeName(id: string): string {
  return id
    .split('-')
    .map((part) => {
      if (part === 'hc') return 'HC';
      if (part === 'vs') return 'VS';
      if (part === 'github') return 'GitHub';
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(' ');
}

function buildCatalog(): ThemeCatalogItem[] {
  const builtins: ThemeCatalogItem[] = VSCODE_BUILTIN_LIST.map((t) => ({
    id: t.id,
    name: t.name,
    category: 'builtin',
    baseType: t.baseType,
    swatches: t.swatches,
  }));

  const shikiIds = Object.keys(bundledThemes)
    .filter((id) => !BUILTIN_IDS.has(id))
    .sort((a, b) => a.localeCompare(b));

  const marketplace: ThemeCatalogItem[] = shikiIds.map((id) => {
    const isHc = id.includes('high-contrast');
    const isLight = KNOWN_LIGHT_SHIKI.has(id) || id.includes('-light');
    const baseType: ThemeBaseType = isHc
      ? isLight
        ? 'hc-light'
        : 'hc-dark'
      : isLight
        ? 'light'
        : 'dark';
    return {
      id,
      name: formatThemeName(id),
      category: 'marketplace',
      baseType,
      swatches:
        KNOWN_SWATCHES[id] ??
        (isLight
          ? ['#fafafa', '#f0f0f0', '#007acc', '#7c3aed', '#16a34a']
          : ['#1f2430', '#181c24', '#61afef', '#c678dd', '#98c379']),
    };
  });

  return [...builtins, ...marketplace];
}

export const BUILTIN_AND_MARKETPLACE_THEMES: ThemeCatalogItem[] = buildCatalog();

export function getAllThemes(customThemes: ThemeCatalogItem[] = []): ThemeCatalogItem[] {
  return [...BUILTIN_AND_MARKETPLACE_THEMES, ...customThemes];
}

const themeJsonCache = new Map<string, VscodeThemeJson>();

export async function loadThemeJson(item: ThemeCatalogItem): Promise<VscodeThemeJson> {
  if (item.category === 'custom' && item.customJson) {
    return item.customJson;
  }
  const cached = themeJsonCache.get(item.id);
  if (cached) return cached;

  let loaded: VscodeThemeJson;
  if (LOCAL_THEME_LOADERS[item.id]) {
    const mod = await LOCAL_THEME_LOADERS[item.id]();
    loaded = mod.default;
  } else if (item.id in bundledThemes) {
    const mod = await bundledThemes[item.id as BundledTheme]();
    const raw = (mod.default ?? mod) as VscodeThemeJson;
    loaded = { ...raw, name: item.id };
  } else {
    throw new Error(`Theme not found: ${item.id}`);
  }

  themeJsonCache.set(item.id, loaded);
  return loaded;
}

/**
 * JSONC（行コメント・ブロックコメント・末尾カンマ）を安全に除去する。
 * 文字列値の中の //（https:// などの URL）を壊さないよう、文字列内をスキップする。
 * 経緯: initial-pr-reviewer-app / テスト: parses custom jsonc theme while preserving urls
 */
export function stripJsoncComments(text: string): string {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    if (ch === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
      continue;
    }

    if (ch === '/' && next === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i++;
      continue;
    }

    out += ch;
  }

  return out.replace(/,\s*([}\]])/g, '$1');
}

export function parseCustomVscodeThemeJson(rawText: string): ThemeCatalogItem {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('テーマ JSON が空です。');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsoncComments(trimmed));
  } catch (err) {
    throw new Error(
      `JSON の解析に失敗しました: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('テーマ JSON はオブジェクト形式である必要があります。');
  }

  const obj = parsed as Partial<VscodeThemeJson>;
  const hasColors = obj.colors && typeof obj.colors === 'object' && Object.keys(obj.colors).length > 0;
  const hasTokens = Array.isArray(obj.tokenColors) && obj.tokenColors.length > 0;
  if (!hasColors && !hasTokens) {
    throw new Error('colors または tokenColors の定義が見つかりません。');
  }

  const displayName =
    (typeof obj.displayName === 'string' && obj.displayName.trim()) ||
    (typeof obj.name === 'string' && obj.name.trim()) ||
    'Custom Theme';

  const slug = displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'custom';
  const id = `custom-${slug}`;
  const baseType = inferBaseType(obj);
  const bg = obj.colors?.['editor.background'] ?? (baseType === 'light' ? '#ffffff' : '#1e1e1e');
  const sb = obj.colors?.['sideBar.background'] ?? (baseType === 'light' ? '#f3f3f3' : '#252526');
  const accent =
    obj.colors?.['statusBar.background'] ??
    obj.colors?.['activityBarBadge.background'] ??
    obj.colors?.['focusBorder'] ??
    '#007acc';
  const fg1 = obj.tokenColors?.[0]?.settings?.foreground ?? obj.colors?.['editor.foreground'] ?? '#569cd6';
  const fg2 = obj.tokenColors?.[1]?.settings?.foreground ?? '#ce9178';

  const customJson: VscodeThemeJson = {
    ...obj,
    name: id,
    displayName,
    type: baseType === 'light' || baseType === 'hc-light' ? 'light' : 'dark',
    colors: obj.colors ?? {},
    tokenColors: obj.tokenColors ?? [],
  };

  return {
    id,
    name: displayName,
    category: 'custom',
    baseType,
    swatches: [bg, sb, accent, fg1, fg2],
    customJson,
  };
}
