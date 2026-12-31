import { createHighlighter, bundledLanguages, type BundledLanguage, type Highlighter } from 'shiki';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import type { HighlightToken, ThemeCatalogItem } from '../types/theme';
import { DEFAULT_THEME_ID, loadThemeJson } from './themeCatalog';

const PRELOAD_LANGS: BundledLanguage[] = ['typescript', 'tsx', 'javascript', 'python', 'rust', 'json'];

let highlighterPromise: Promise<Highlighter> | null = null;
const loadedThemes = new Set<string>();
const loadedLangs = new Set<string>();
const tokenCache = new Map<string, HighlightToken[][]>();
const MAX_CACHE_ENTRIES = 200;
const MAX_LINE_CHARS = 2000;

async function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = (async () => {
      try {
        return await createHighlighter({
          themes: [DEFAULT_THEME_ID],
          langs: PRELOAD_LANGS,
        });
      } catch {
        // Fallback for environments lacking Blob.prototype.stream() (e.g. jsdom / older WebViews)
        return await createHighlighter({
          themes: [DEFAULT_THEME_ID],
          langs: PRELOAD_LANGS,
          engine: createJavaScriptRegexEngine(),
        });
      }
    })().then((hl) => {
      loadedThemes.add(DEFAULT_THEME_ID);
      for (const lang of PRELOAD_LANGS) loadedLangs.add(lang);
      return hl;
    });
  }
  return highlighterPromise;
}

function quickHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${text.length}:${(h >>> 0).toString(16)}`;
}

async function ensureThemeLoaded(hl: Highlighter, theme: ThemeCatalogItem): Promise<string> {
  if (loadedThemes.has(theme.id) && theme.category !== 'custom') return theme.id;
  if (theme.category === 'custom' && loadedThemes.has(theme.id)) {
    return theme.id;
  }
  const themeJson = await loadThemeJson(theme);
  await hl.loadTheme(themeJson as Parameters<Highlighter['loadTheme']>[0]);
  loadedThemes.add(theme.id);
  return theme.id;
}

async function ensureLangLoaded(hl: Highlighter, lang: string): Promise<string> {
  if (lang === 'text' || lang === 'plain' || lang === 'plaintext') return 'text';
  if (loadedLangs.has(lang)) return lang;
  if (!(lang in bundledLanguages)) return 'text';
  try {
    await hl.loadLanguage(lang as BundledLanguage);
    loadedLangs.add(lang);
    return lang;
  } catch {
    return 'text';
  }
}

export async function highlightCodeLines(
  code: string,
  lang: string,
  theme: ThemeCatalogItem,
): Promise<HighlightToken[][]> {
  const lines = code.split('\n');
  if (!code) return [[]];

  const plainFallback = () => lines.map((line) => [{ content: line }]);
  if (lang === 'text' || lang === 'plaintext') return plainFallback();

  // Guard minified/extremely wide lines against blocking the main thread
  if (lines.some((l) => l.length > MAX_LINE_CHARS)) {
    return plainFallback();
  }

  const cacheKey = `${theme.id}|${lang}|${quickHash(code)}`;
  const cached = tokenCache.get(cacheKey);
  if (cached) return cached;

  try {
    const hl = await getHighlighter();
    const themeName = await ensureThemeLoaded(hl, theme);
    const resolvedLang = await ensureLangLoaded(hl, lang);
    if (resolvedLang === 'text') return plainFallback();

    const result = hl.codeToTokens(code, {
      lang: resolvedLang as BundledLanguage,
      theme: themeName,
    });

    const output: HighlightToken[][] = result.tokens.map((lineTokens) =>
      lineTokens.map((t) => ({
        content: t.content,
        color: t.color,
        fontStyle: t.fontStyle,
      })),
    );

    if (tokenCache.size >= MAX_CACHE_ENTRIES) {
      const firstKey = tokenCache.keys().next().value;
      if (firstKey) tokenCache.delete(firstKey);
    }
    tokenCache.set(cacheKey, output);
    return output;
  } catch {
    return plainFallback();
  }
}

export function invalidateThemeCache(themeId: string): void {
  loadedThemes.delete(themeId);
  const prefix = `${themeId}|`;
  for (const key of [...tokenCache.keys()]) {
    if (key.startsWith(prefix)) tokenCache.delete(key);
  }
}
