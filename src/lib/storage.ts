import type {
  AuthSession,
  EditorPreferences,
  PendingDraftComment,
  PrDetail,
} from '../types/github';
import type { ThemeCatalogItem } from '../types/theme';
import { DEFAULT_LIGHT_THEME_ID, DEFAULT_THEME_ID } from './themeCatalog';

const KEYS = {
  themeId: 'diffcode.themeId',
  lastDarkThemeId: 'diffcode.lastDarkThemeId',
  lastLightThemeId: 'diffcode.lastLightThemeId',
  customThemes: 'diffcode.customThemes',
  preferences: 'diffcode.preferences',
  session: 'diffcode.authSession',
  viewed: 'diffcode.viewed',
  drafts: 'diffcode.drafts',
  prCache: 'diffcode.prCache',
} as const;

export const DEFAULT_SIDEBAR_WIDTH = 284;
export const MIN_SIDEBAR_WIDTH = 200;
export const MAX_SIDEBAR_WIDTH = 520;

export function clampSidebarWidth(value: unknown): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : DEFAULT_SIDEBAR_WIDTH;
  // 200〜520px に収めて極端な幅での画面破綻を防ぐ。
  // 経緯: polish-vscode-workbench-ux / テスト: resizes resets and persists sidebar width
  return Math.round(Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, num)));
}

export const DEFAULT_PREFERENCES: EditorPreferences = {
  fontSize: 13,
  lineHeight: 1.55,
  wordWrap: false,
  wordWrapCustomized: false,
  fullFileDiff: true,
  ignoreWhitespace: false,
  tabSize: 2,
  diffModeOverride: null,
  fileTreeView: 'tree',
  hideGenerated: false,
  sidebarWidth: DEFAULT_SIDEBAR_WIDTH,
  wrapTabs: false,
};

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

function readJson<T>(key: string, fallback: T): T {
  const raw = safeGet(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadThemeId(): string {
  return safeGet(KEYS.themeId) || DEFAULT_THEME_ID;
}

export function saveThemeId(id: string): void {
  safeSet(KEYS.themeId, id);
}

export function loadThemePair(): { darkId: string; lightId: string } {
  return {
    darkId: safeGet(KEYS.lastDarkThemeId) || DEFAULT_THEME_ID,
    lightId: safeGet(KEYS.lastLightThemeId) || DEFAULT_LIGHT_THEME_ID,
  };
}

export function saveLastDarkThemeId(id: string): void {
  safeSet(KEYS.lastDarkThemeId, id);
}

export function saveLastLightThemeId(id: string): void {
  safeSet(KEYS.lastLightThemeId, id);
}

export function loadCustomThemes(): ThemeCatalogItem[] {
  return readJson<ThemeCatalogItem[]>(KEYS.customThemes, []);
}

export function saveCustomThemes(themes: ThemeCatalogItem[]): void {
  safeSet(KEYS.customThemes, JSON.stringify(themes));
}

export function loadPreferences(): EditorPreferences {
  const stored = readJson<Partial<EditorPreferences>>(KEYS.preferences, {});
  const wordWrapCustomized =
    typeof stored.wordWrapCustomized === 'boolean'
      ? stored.wordWrapCustomized
      : stored.wordWrap === true;
  return {
    ...DEFAULT_PREFERENCES,
    ...stored,
    wordWrapCustomized,
    sidebarWidth: clampSidebarWidth(stored.sidebarWidth),
  };
}

export function savePreferences(prefs: EditorPreferences): void {
  safeSet(KEYS.preferences, JSON.stringify(prefs));
}

export function loadAuthSession(): AuthSession | null {
  return readJson<AuthSession | null>(KEYS.session, null);
}

export function saveAuthSession(session: AuthSession): void {
  safeSet(KEYS.session, JSON.stringify(session));
}

export function clearAuthSession(): void {
  safeRemove(KEYS.session);
}

/**
 * Viewed 状態は `${owner}/${repo}#${number}@${headSha}` でスコープ化する。
 * 新しいコミットが push された時に古い確認済み状態が誤って残るのを防ぐため。
 * 経緯: initial-pr-reviewer-app / テスト: scopes viewed state strictly by head sha
 */
export function viewedScopeKey(owner: string, repo: string, number: number, headSha: string): string {
  return `${owner}/${repo}#${number}@${headSha}`;
}

export function loadViewedFiles(scopeKey: string): string[] {
  const map = readJson<Record<string, string[]>>(KEYS.viewed, {});
  return map[scopeKey] ?? [];
}

export function saveViewedFiles(scopeKey: string, filenames: string[]): void {
  const map = readJson<Record<string, string[]>>(KEYS.viewed, {});
  map[scopeKey] = filenames;
  safeSet(KEYS.viewed, JSON.stringify(map));
}

export function prBaseKey(owner: string, repo: string, number: number): string {
  return `${owner}/${repo}#${number}`;
}

export function loadDraftComments(prKey: string): PendingDraftComment[] {
  const map = readJson<Record<string, PendingDraftComment[]>>(KEYS.drafts, {});
  return map[prKey] ?? [];
}

export function saveDraftComments(prKey: string, drafts: PendingDraftComment[]): void {
  const map = readJson<Record<string, PendingDraftComment[]>>(KEYS.drafts, {});
  if (drafts.length === 0) {
    delete map[prKey];
  } else {
    map[prKey] = drafts;
  }
  safeSet(KEYS.drafts, JSON.stringify(map));
}

const MAX_CACHED_PRS = 15;

export function saveCachedPr(pr: PrDetail): void {
  if (pr.isDemo) return;
  const cache = readJson<Record<string, PrDetail>>(KEYS.prCache, {});
  const key = prBaseKey(pr.owner, pr.repo, pr.number);
  cache[key] = { ...pr, cachedAt: new Date().toISOString() };

  // Keep only the most recently cached PRs to avoid localStorage quota issues
  const entries = Object.entries(cache).sort((a, b) =>
    (b[1].cachedAt ?? '').localeCompare(a[1].cachedAt ?? ''),
  );
  const trimmed = Object.fromEntries(entries.slice(0, MAX_CACHED_PRS));
  safeSet(KEYS.prCache, JSON.stringify(trimmed));
}

export function loadCachedPr(key: string): PrDetail | null {
  const cache = readJson<Record<string, PrDetail>>(KEYS.prCache, {});
  return cache[key] ?? null;
}

export function listCachedPrKeys(): string[] {
  const cache = readJson<Record<string, PrDetail>>(KEYS.prCache, {});
  return Object.keys(cache);
}

export function clearCachedPrs(): void {
  safeRemove(KEYS.prCache);
}

/**
 * ログアウト時に認証トークンと非公開 PR キャッシュをまとめて消去する。
 * 経緯: initial-pr-reviewer-app / テスト: clears session and cached prs on logout
 */
export function performLogoutCleanup(): void {
  clearAuthSession();
  clearCachedPrs();
}
