import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './styles/tokens.css';
import './styles/workbench.css';
import './styles/diff.css';
import type {
  AuthServerConfig,
  AuthSession,
  CommitDetail,
  CommitItem,
  DiffMode,
  EditorPreferences,
  GitHubRepoSummary,
  MergeMethod,
  PendingDraftComment,
  PrDetail,
  PrQueue,
  PrSummary,
  ReviewEvent,
} from './types/github';
import { classifyFile } from './lib/aiRiskAnalyzer';
import type { FileAnalysis } from './types/github';
import { DEMO_COMMIT_DETAILS, DEMO_FULL_FILES, DEMO_PRS, DEMO_USER } from './lib/demoData';
import {
  createIssueComment,
  fetchPullRequestViewedStates,
  getCommitDetail,
  getCurrentUser,
  getFileContentAtRef,
  getPullRequestDetail,
  GitHubApiError,
  listRepoPullRequests,
  listUserRepos,
  mergePullRequest,
  searchPullRequests,
  setPullRequestDraftState,
  setPullRequestFilesViewedOnGitHub,
  submitPullRequestReview,
  updatePullRequestState,
} from './lib/githubApi';
import { resolvePrStack } from './lib/prStack';
import { shouldProbeAuthServer } from './lib/pwaPaths';
import {
  DEFAULT_SIDEBAR_WIDTH,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  clampSidebarWidth,
  clearCachedPrs,
  listCachedPrKeys,
  loadAuthSession,
  loadCachedPr,
  loadDraftComments,
  loadPreferences,
  loadViewedFiles,
  performLogoutCleanup,
  prBaseKey,
  saveAuthSession,
  saveCachedPr,
  saveDraftComments,
  savePreferences,
  saveViewedFiles,
  viewedScopeKey,
} from './lib/storage';
import { useTheme } from './hooks/useTheme';
import { useViewport } from './hooks/useViewport';
import { ActivityBar, type SidebarTab } from './components/ActivityBar';
import { AuthPanel } from './components/AuthPanel';
import { CommentsSidebar } from './components/CommentsSidebar';
import { CommuteNavBar } from './components/CommuteNavBar';
import { DiffViewer } from './components/DiffViewer';
import { EditorTabBar, OVERVIEW_TAB } from './components/EditorTabBar';
import { EditorWatermark } from './components/EditorWatermark';
import { FileTreeSidebar } from './components/FileTreeSidebar';
import { MergePrModal } from './components/MergePrModal';
import { PrListSidebar } from './components/PrListSidebar';
import { PrOverview } from './components/PrOverview';
import { QuickOpenModal } from './components/QuickOpenModal';
import { ReviewSubmitModal } from './components/ReviewSubmitModal';
import { SettingsModal } from './components/SettingsModal';
import { ThemePickerModal } from './components/ThemePickerModal';
import { TitleBar } from './components/TitleBar';

const DEFAULT_SERVER_CONFIG: AuthServerConfig = {
  oauthWebEnabled: false,
  deviceFlowEnabled: false,
  demoEnabled: true,
  oauthClientId: null,
};

function demoToSummary(pr: PrDetail): PrSummary {
  const { body: _b, files: _f, reviewComments: _rc, issueComments: _ic, commits: _c, checkRuns: _cr, ...summary } = pr;
  return summary;
}

export function App() {
  const { layoutMode } = useViewport();
  const isPhone = layoutMode === 'phone';
  const isDrawer = layoutMode !== 'desktop';

  const {
    allThemes,
    activeTheme,
    selectTheme,
    toggleDayNight,
    importCustomTheme,
    removeCustomTheme,
  } = useTheme();

  const [serverConfig, setServerConfig] = useState<AuthServerConfig>(DEFAULT_SERVER_CONFIG);
  const [authConfigReady, setAuthConfigReady] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    return !shouldProbeAuthServer(window.location.hostname);
  });
  const [authCallbackPending, setAuthCallbackPending] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      shouldProbeAuthServer(window.location.hostname) &&
      window.location.search.includes('auth=ok')
    );
  });
  const [session, setSession] = useState<AuthSession | null>(() => loadAuthSession());
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<EditorPreferences>(() => loadPreferences());
  const [sidebarOpen, setSidebarOpen] = useState(() => Boolean(loadAuthSession()) && layoutMode === 'desktop');
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('prs');

  const [queue, setQueue] = useState<PrQueue>('review-requested');
  const [selectedRepo, setSelectedRepo] = useState<{ owner: string; repo: string } | null>(null);
  const [prs, setPrs] = useState<PrSummary[]>([]);
  const [repoPrsByKey, setRepoPrsByKey] = useState<Record<string, PrSummary[]>>({});
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [prListLoading, setPrListLoading] = useState(false);
  const [prListError, setPrListError] = useState<string | null>(null);
  const [prListAuthError, setPrListAuthError] = useState(false);

  const [activePr, setActivePr] = useState<PrDetail | null>(null);
  const [prLoading, setPrLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [cachedPrCount, setCachedPrCount] = useState(() => listCachedPrKeys().length);

  const [overviewOpen, setOverviewOpen] = useState(true);
  const [tabState, setTabState] = useState<{ openTabs: string[]; previewTab: string | null }>({
    openTabs: [],
    previewTab: null,
  });
  const openTabs = tabState.openTabs;
  const previewTab = tabState.previewTab;
  const [activeEditorTab, setActiveEditorTab] = useState<string>(OVERVIEW_TAB);
  const [viewedFiles, setViewedFiles] = useState<string[]>([]);
  const [prNodeEntry, setPrNodeEntry] = useState<{ key: string; id: string } | null>(null);
  const prNodeId =
    activePr && prNodeEntry?.key === prBaseKey(activePr.owner, activePr.repo, activePr.number)
      ? prNodeEntry.id
      : null;
  const [activeCommit, setActiveCommit] = useState<CommitDetail | null>(null);
  const [commitLoading, setCommitLoading] = useState(false);
  const [drafts, setDrafts] = useState<PendingDraftComment[]>([]);
  const [selectedExtensions, setSelectedExtensions] = useState<string[]>([]);

  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickOpenOpen, setQuickOpenOpen] = useState(false);
  const [themePickerInstant, setThemePickerInstant] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() =>
    clampSidebarWidth(loadPreferences().sidebarWidth),
  );
  const sidebarWidthRef = useRef(sidebarWidth);
  useEffect(() => {
    sidebarWidthRef.current = sidebarWidth;
  }, [sidebarWidth]);
  const resizerDragRef = useRef<{ pointerId: number; startX: number; startWidth: number } | null>(null);
  const [jumpTarget, setJumpTarget] = useState<{ line: number; side: 'LEFT' | 'RIGHT'; token: number } | null>(null);
  const [hunkCount, setHunkCount] = useState(0);
  const [currentHunkIndex, setCurrentHunkIndex] = useState(-1);
  const [inlineDraftTexts, setInlineDraftTexts] = useState<Record<string, string>>({});
  const editorContentRef = useRef<HTMLDivElement | null>(null);
  const fullFileCacheRef = useRef<Map<string, string>>(new Map());
  const viewedSyncDisabledOwnersRef = useRef<Set<string>>(new Set());
  const viewedSyncToastOwnersRef = useRef<Set<string>>(new Set());
  const viewedSyncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const oauthRefreshPromiseRef = useRef<Promise<string | null> | null>(null);
  const drawerRef = useRef<HTMLElement | null>(null);
  const swipeRef = useRef<{
    active: boolean;
    axis: 'undecided' | 'x' | 'y';
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    prevX: number;
    prevTime: number;
    pointerId: number;
  } | null>(null);
  const [toast, setToast] = useState<{ message: string; detail?: string } | null>(null);

  const showToast = useCallback((message: string, detail?: string) => {
    setToast({ message, detail });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const ms = toast.detail ? 3600 : 2600;
    const t = window.setTimeout(() => setToast(null), ms);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Apply editor preferences CSS vars
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--dc-code-font-size', `${preferences.fontSize}px`);
    root.style.setProperty('--dc-code-line-height', String(preferences.lineHeight));
    root.style.setProperty('--dc-tab-size', String(preferences.tabSize));
  }, [preferences]);

  // Track online/offline status
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Sync sidebar open default when crossing desktop/drawer breakpoint
  useEffect(() => {
    if (layoutMode !== 'desktop') {
      setSidebarOpen(false);
    }
  }, [layoutMode]);

  // Probe server auth capabilities & OAuth callback session cookie
  useEffect(() => {
    let cancelled = false;
    let timeoutId: number | null = null;
    let controller: AbortController | null = null;
    const canProbeServer =
      typeof window !== 'undefined' && shouldProbeAuthServer(window.location.hostname);
    const online = typeof navigator === 'undefined' || navigator.onLine !== false;

    if (canProbeServer && online) {
      controller = new AbortController();
      timeoutId = window.setTimeout(() => controller?.abort(), 2500);
      fetch('/api/auth/config', { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: AuthServerConfig | null) => {
          if (
            !cancelled &&
            data &&
            typeof data.oauthWebEnabled === 'boolean' &&
            typeof data.deviceFlowEnabled === 'boolean'
          ) {
            setServerConfig(data);
          }
        })
        .catch(() => {
          // Running statically without Node OAuth proxy or timed out
        })
        .finally(() => {
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          if (!cancelled) setAuthConfigReady(true);
        });
    } else {
      setAuthConfigReady(true);
    }

    if (canProbeServer && typeof window !== 'undefined' && window.location.search.includes('auth=ok')) {
      fetch('/api/auth/session')
        .then((res) => (res.ok ? res.json() : null))
        .then(async (data: { authenticated?: boolean; token?: string } | null) => {
          if (cancelled) return;
          if (!data?.authenticated || !data.token) {
            setAuthError('OAuth セッションを取得できませんでした。環境変数設定または再ログインを確認してください。');
            window.history.replaceState({}, '', window.location.pathname);
            return;
          }
          const user = await getCurrentUser(data.token);
          const next: AuthSession = {
            mode: 'oauth',
            token: data.token,
            user,
            createdAt: new Date().toISOString(),
          };
          setSession(next);
          saveAuthSession(next);
          window.history.replaceState({}, '', window.location.pathname);
        })
        .catch(() => {
          if (!cancelled) {
            setAuthError('OAuth セッションの読み込みに失敗しました。もう一度ログインをお試しください。');
          }
        })
        .finally(() => {
          if (!cancelled) setAuthCallbackPending(false);
        });
    } else {
      setAuthCallbackPending(false);
    }

    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      controller?.abort();
    };
  }, []);

  const diffMode: DiffMode = useMemo(() => {
    if (preferences.diffModeOverride) return preferences.diffModeOverride;
    return layoutMode === 'desktop' ? 'split' : 'unified';
  }, [layoutMode, preferences.diffModeOverride]);

  const effectiveWordWrap = preferences.wordWrapCustomized
    ? preferences.wordWrap
    : isPhone || diffMode === 'split';

  const updatePreferences = useCallback((next: EditorPreferences) => {
    setPreferences(next);
    savePreferences(next);
  }, []);

  const handleChangeDiffMode = useCallback(
    (mode: DiffMode) => {
      updatePreferences({ ...preferences, diffModeOverride: mode });
    },
    [preferences, updatePreferences],
  );

  const handleToggleDiffMode = useCallback(() => {
    handleChangeDiffMode(diffMode === 'split' ? 'unified' : 'split');
  }, [diffMode, handleChangeDiffMode]);

  const openPrDetail = useCallback(
    async (pr: PrDetail) => {
      setActivePr(pr);
      setActiveCommit(null);
      setPrNodeEntry(null);
      const scope = viewedScopeKey(pr.owner, pr.repo, pr.number, pr.headSha);
      setViewedFiles(loadViewedFiles(scope));
      setDrafts(loadDraftComments(prBaseKey(pr.owner, pr.repo, pr.number)));
      setOverviewOpen(true);
      // PR を開いた直後に特定 1 ファイルのタブが勝手に開かないよう Overview のみとする。
      // 経緯: seti-icons-clean-tabs / テスト: does not pre-open a file tab when opening a pull request
      setTabState({ openTabs: [], previewTab: null });
      setActiveEditorTab(OVERVIEW_TAB);
      setSelectedExtensions([]);
      setSidebarTab('files');
      setCurrentHunkIndex(-1);
      if (isDrawer) setSidebarOpen(false);
    },
    [isDrawer],
  );

  const refreshOAuthToken = useCallback(
    async (staleToken: string): Promise<string | null> => {
      if (!session || session.mode !== 'oauth') return null;
      if (oauthRefreshPromiseRef.current) return oauthRefreshPromiseRef.current;
      const promise = (async () => {
        try {
          const res = await fetch('/api/auth/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ currentToken: staleToken }),
          });
          if (!res.ok) return null;
          const data = (await res.json()) as { authenticated?: boolean; token?: string };
          if (!data?.authenticated || !data.token) return null;
          const next: AuthSession = {
            ...session,
            token: data.token,
            createdAt: new Date().toISOString(),
          };
          setSession(next);
          saveAuthSession(next);
          setPrListAuthError(false);
          return data.token;
        } catch {
          return null;
        } finally {
          oauthRefreshPromiseRef.current = null;
        }
      })();
      oauthRefreshPromiseRef.current = promise;
      return promise;
    },
    [session],
  );

  const loadPrByRef = useCallback(
    async (owner: string, repo: string, number: number) => {
      if (session?.mode === 'demo') {
        const match = DEMO_PRS.find(
          (p) => p.owner === owner && p.repo === repo && p.number === number,
        );
        if (match) {
          const liveSummary = prs.find(
            (p) => p.owner === owner && p.repo === repo && p.number === number,
          );
          await openPrDetail(
            liveSummary ? { ...match, state: liveSummary.state, draft: liveSummary.draft } : match,
          );
        }
        return;
      }

      if (!session?.token) return;
      const cacheKey = prBaseKey(owner, repo, number);
      setPrLoading(true);
      setPrListError(null);
      setPrListAuthError(false);
      try {
        let detail: PrDetail;
        try {
          detail = await getPullRequestDetail(session.token, owner, repo, number);
        } catch (firstErr) {
          if (
            firstErr instanceof GitHubApiError &&
            firstErr.kind === 'auth' &&
            session.mode === 'oauth'
          ) {
            const refreshedToken = await refreshOAuthToken(session.token);
            if (refreshedToken) {
              detail = await getPullRequestDetail(refreshedToken, owner, repo, number);
            } else {
              throw firstErr;
            }
          } else {
            throw firstErr;
          }
        }
        saveCachedPr(detail);
        setCachedPrCount(listCachedPrKeys().length);
        await openPrDetail(detail);
      } catch (err) {
        const isAuthErr = err instanceof GitHubApiError && err.kind === 'auth';
        const cached = !isAuthErr ? loadCachedPr(cacheKey) : null;
        if (cached) {
          setIsOffline(true);
          await openPrDetail(cached);
          showToast('オフラインのためキャッシュから表示しています');
        } else {
          const msg = err instanceof Error ? err.message : 'PR の読み込みに失敗しました。';
          setPrListError(msg);
          setPrListAuthError(isAuthErr);
          showToast(msg);
        }
      } finally {
        setPrLoading(false);
      }
    },
    [openPrDetail, prs, refreshOAuthToken, session, showToast],
  );

  const refreshPrList = useCallback(async () => {
    if (!session) return;
    if (session.mode === 'demo') {
      setPrs(DEMO_PRS.map(demoToSummary));
      setPrListError(null);
      setPrListAuthError(false);
      return;
    }
    if (!session.token) return;
    setPrListLoading(true);
    setPrListError(null);
    setPrListAuthError(false);
    const fetchWithToken = async (tok: string) => {
      if (selectedRepo) {
        const list = await listRepoPullRequests(tok, selectedRepo.owner, selectedRepo.repo);
        setPrs(list);
      } else if (queue === 'repo') {
        const repoList = await listUserRepos(tok);
        setRepos(repoList);
      } else {
        const list = await searchPullRequests(tok, session.user.login, queue);
        setPrs(list);
      }
    };
    try {
      try {
        await fetchWithToken(session.token);
      } catch (firstErr) {
        if (
          firstErr instanceof GitHubApiError &&
          firstErr.kind === 'auth' &&
          session.mode === 'oauth'
        ) {
          const refreshedToken = await refreshOAuthToken(session.token);
          if (refreshedToken) {
            await fetchWithToken(refreshedToken);
            return;
          }
        }
        throw firstErr;
      }
    } catch (err) {
      setPrListError(err instanceof Error ? err.message : 'PR 一覧の取得に失敗しました。');
      setPrListAuthError(err instanceof GitHubApiError && err.kind === 'auth');
    } finally {
      setPrListLoading(false);
    }
  }, [queue, refreshOAuthToken, selectedRepo, session]);

  // Load PR list automatically when session, queue, or selectedRepo changes
  useEffect(() => {
    if (!session) return;
    void refreshPrList();
  }, [queue, refreshPrList, selectedRepo, session]);

  // On reload in Demo Mode, restore the first sample PR automatically so the workbench is never empty.
  useEffect(() => {
    if (session?.mode === 'demo' && !activePr && DEMO_PRS.length > 0) {
      void openPrDetail(DEMO_PRS[0]);
    }
  }, [activePr, openPrDetail, session?.mode]);

  const handleStartDemo = useCallback(() => {
    const demoSession: AuthSession = {
      mode: 'demo',
      user: DEMO_USER,
      createdAt: new Date().toISOString(),
    };
    setSession(demoSession);
    saveAuthSession(demoSession);
    setAuthError(null);
    setPrs(DEMO_PRS.map(demoToSummary));
    void openPrDetail(DEMO_PRS[0]);
    if (layoutMode === 'desktop') setSidebarOpen(true);
  }, [layoutMode, openPrDetail]);

  const handleLoginWithToken = useCallback(
    async (token: string, mode: 'pat' | 'device' = 'pat') => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const user = await getCurrentUser(token);
        const next: AuthSession = {
          mode,
          token,
          user,
          createdAt: new Date().toISOString(),
        };
        setSession(next);
        saveAuthSession(next);
        setSidebarTab('prs');
        if (layoutMode === 'desktop') setSidebarOpen(true);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'ログインに失敗しました。');
      } finally {
        setAuthLoading(false);
      }
    },
    [layoutMode],
  );

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore if running statically
    }
    setSettingsOpen(false);
    performLogoutCleanup();
    setSession(null);
    setActivePr(null);
    setSelectedRepo(null);
    setPrs([]);
    setRepoPrsByKey({});
    setRepos([]);
    setOverviewOpen(true);
    setTabState({ openTabs: [], previewTab: null });
    setActiveEditorTab(OVERVIEW_TAB);
    setViewedFiles([]);
    setPrNodeEntry(null);
    setActiveCommit(null);
    setDrafts([]);
    setSelectedExtensions([]);
    setInlineDraftTexts({});
    fullFileCacheRef.current.clear();
    viewedSyncDisabledOwnersRef.current.clear();
    viewedSyncToastOwnersRef.current.clear();
    viewedSyncQueueRef.current = Promise.resolve();
    setCachedPrCount(0);
    setSidebarOpen(false);
    showToast('ログアウトしました');
  }, [showToast]);

  const handleChangeQueue = useCallback((nextQueue: PrQueue) => {
    setSelectedRepo(null);
    setQueue(nextQueue);
  }, []);

  const handleSelectRepo = useCallback((owner: string, repo: string) => {
    setSelectedRepo({ owner, repo });
  }, []);

  const notifyViewedSyncFailure = useCallback(
    (owner: string, err: unknown) => {
      console.warn('[RVCode] GitHub Viewed sync failed:', err);
      const msg = err instanceof Error ? err.message : '';
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? (err as { status?: number }).status
          : undefined;
      const kind =
        typeof err === 'object' && err !== null && 'kind' in err
          ? (err as { kind?: string }).kind
          : undefined;

      const isOrgOAuthRestriction = /oauth app access restrictions/i.test(msg);
      const isPermanent =
        isOrgOAuthRestriction ||
        status === 401 ||
        status === 403 ||
        /401|403|not accessible|forbidden|permission/i.test(msg);
      if (isPermanent) {
        viewedSyncDisabledOwnersRef.current.add(owner);
      }

      if (!viewedSyncToastOwnersRef.current.has(owner)) {
        viewedSyncToastOwnersRef.current.add(owner);
        const detail = isOrgOAuthRestriction
          ? `${owner} の OAuth アクセス制限`
          : status === 401
            ? '認証エラー (401)'
            : status === 429 || /rate limit/i.test(msg)
              ? 'レート制限 (429)'
              : status === 403 || /not accessible|forbidden|permission/i.test(msg)
                ? '権限不足 (403)'
                : kind === 'network'
                  ? 'ネットワークエラー'
                  : status
                    ? `HTTP ${status}`
                    : undefined;
        showToast('GitHub Viewed 同期に失敗したためローカルに保存しました', detail);
      }
    },
    [showToast],
  );

  // 実 GitHub PR の Viewed 状態を GraphQL でバックグラウンド同期する（失敗時はローカル維持＋通知）。
  // 経緯: github-pr-sync-commits-actions / テスト: falls back to local viewed state when graphql fails
  useEffect(() => {
    if (!activePr || activePr.isDemo || !session?.token || isOffline) {
      setPrNodeEntry(null);
      return;
    }
    if (viewedSyncDisabledOwnersRef.current.has(activePr.owner)) return;
    let cancelled = false;
    const owner = activePr.owner;
    const scope = viewedScopeKey(
      activePr.owner,
      activePr.repo,
      activePr.number,
      activePr.headSha,
    );
    fetchPullRequestViewedStates(
      session.token,
      activePr.owner,
      activePr.repo,
      activePr.number,
    )
      .then((snapshot) => {
        if (cancelled) return;
        const prKey = prBaseKey(activePr.owner, activePr.repo, activePr.number);
        setPrNodeEntry({ key: prKey, id: snapshot.pullRequestNodeId });
        if (snapshot.reviewDecision !== undefined) {
          setActivePr((prev) =>
            prev &&
            prev.owner === activePr.owner &&
            prev.repo === activePr.repo &&
            prev.number === activePr.number
              ? { ...prev, reviewDecision: snapshot.reviewDecision ?? prev.reviewDecision }
              : prev,
          );
        }
        setViewedFiles((prev) => {
          const merged = [...new Set([...prev, ...snapshot.viewedPaths])];
          saveViewedFiles(scope, merged);
          return merged;
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setPrNodeEntry(null);
        notifyViewedSyncFailure(owner, err);
      });
    return () => {
      cancelled = true;
    };
  }, [activePr?.headSha, activePr?.isDemo, activePr?.number, activePr?.owner, activePr?.repo, isOffline, notifyViewedSyncFailure, session?.token]);

  // Stacked PRs 検出用に同一リポジトリの Open PR 一覧をバックグラウンド取得（失敗時は無視）。
  useEffect(() => {
    if (!activePr || activePr.isDemo || !session?.token || isOffline) return;
    const repoKey = `${activePr.owner}/${activePr.repo}`;
    if (repoPrsByKey[repoKey]) return;
    let cancelled = false;
    listRepoPullRequests(session.token, activePr.owner, activePr.repo)
      .then((list) => {
        if (cancelled) return;
        setRepoPrsByKey((prev) => ({ ...prev, [repoKey]: list }));
      })
      .catch(() => {
        // Offline or rate-limited: stack map degrades gracefully
      });
    return () => {
      cancelled = true;
    };
  }, [activePr?.isDemo, activePr?.owner, activePr?.repo, isOffline, repoPrsByKey, session?.token]);

  const activePrStack = useMemo(() => {
    if (!activePr) return null;
    const repoKey = `${activePr.owner}/${activePr.repo}`;
    const candidates = activePr.isDemo
      ? prs
      : [...(repoPrsByKey[repoKey] ?? []), ...prs];
    return resolvePrStack(activePr, candidates);
  }, [activePr, prs, repoPrsByKey]);

  const currentFiles = activeCommit ? activeCommit.files : activePr?.files ?? [];

  // 変更ファイル一覧と QuickOpen 用の分類結果（生成物・テストのみ使用）。
  const analyses = useMemo(() => {
    const map = new Map<string, FileAnalysis>();
    for (const file of currentFiles) {
      const category = classifyFile(file.filename, file.patch);
      map.set(file.filename, {
        filename: file.filename,
        category,
        risks: [],
        isNoise: category === 'generated',
      });
    }
    return map;
  }, [currentFiles]);

  const viewedSet = useMemo(() => new Set(viewedFiles), [viewedFiles]);

  const activeFile = useMemo(
    () =>
      activePr && activeEditorTab !== OVERVIEW_TAB
        ? currentFiles.find((f) => f.filename === activeEditorTab) ?? null
        : null,
    [activeEditorTab, activePr, currentFiles],
  );

  const activeFileIdx = useMemo(
    () =>
      activePr && activeFile
        ? currentFiles.findIndex((f) => f.filename === activeFile.filename)
        : -1,
    [activeFile, activePr, currentFiles],
  );

  // タブやコミット切替時にハンク位置とスクロール位置を先頭へ戻す。
  useEffect(() => {
    setCurrentHunkIndex(-1);
    if (editorContentRef.current) editorContentRef.current.scrollTop = 0;
  }, [activeCommit?.sha, activeEditorTab, activePr?.owner, activePr?.repo, activePr?.number]);

  const handleChangeInlineDraftText = useCallback((key: string, value: string) => {
    setInlineDraftTexts((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleClearInlineDraftText = useCallback((key: string) => {
    setInlineDraftTexts((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const handleSelectFile = useCallback(
    (filename: string) => {
      // プレビュータブ（斜体）中の別ファイル選択は入替、同ファイル再クリックは固定化する。
      // 経緯: vscode-preview-tab / テスト: supports vscode style preview tab replace and pin
      setTabState((prev) => {
        if (prev.openTabs.includes(filename)) {
          return prev.previewTab === filename
            ? { openTabs: prev.openTabs, previewTab: null }
            : prev;
        }
        if (prev.previewTab && prev.openTabs.includes(prev.previewTab)) {
          return {
            openTabs: prev.openTabs.map((t) => (t === prev.previewTab ? filename : t)),
            previewTab: filename,
          };
        }
        return { openTabs: [...prev.openTabs, filename], previewTab: filename };
      });
      setActiveEditorTab(filename);
      setCurrentHunkIndex(-1);
      if (isDrawer) setSidebarOpen(false);
    },
    [isDrawer],
  );

  const handleSelectTab = useCallback((tab: string) => {
    if (tab === OVERVIEW_TAB) {
      setOverviewOpen(true);
    } else {
      setTabState((prev) =>
        prev.previewTab === tab ? { openTabs: prev.openTabs, previewTab: null } : prev,
      );
    }
    setActiveEditorTab(tab);
  }, []);

  const handleCloseTab = useCallback(
    (tab: string) => {
      if (tab === OVERVIEW_TAB) {
        setOverviewOpen(false);
        if (activeEditorTab === OVERVIEW_TAB) {
          setActiveEditorTab(openTabs[0] ?? '');
        }
        return;
      }
      setTabState((prev) => {
        const idx = prev.openTabs.indexOf(tab);
        const nextTabs = prev.openTabs.filter((t) => t !== tab);
        if (activeEditorTab === tab) {
          const fallback = nextTabs[idx] ?? nextTabs[idx - 1] ?? (overviewOpen ? OVERVIEW_TAB : '');
          setActiveEditorTab(fallback);
        }
        return {
          openTabs: nextTabs,
          previewTab: prev.previewTab === tab ? null : prev.previewTab,
        };
      });
    },
    [activeEditorTab, openTabs, overviewOpen],
  );

  const handleCloseActiveTab = useCallback(() => {
    if (!activePr) return;
    if (!activeEditorTab) return;
    handleCloseTab(activeEditorTab);
  }, [activeEditorTab, activePr, handleCloseTab]);

  const handleCycleTab = useCallback(
    (delta: 1 | -1) => {
      const sequence = [...(overviewOpen ? [OVERVIEW_TAB] : []), ...openTabs];
      if (sequence.length <= 1) return;
      const cur = sequence.indexOf(activeEditorTab);
      const base = cur < 0 ? 0 : cur;
      const next = sequence[(base + delta + sequence.length) % sequence.length];
      setActiveEditorTab(next);
    },
    [activeEditorTab, openTabs, overviewOpen],
  );

  const syncViewedToGitHub = useCallback(
    (filenames: string[], isViewed: boolean) => {
      if (
        !activePr ||
        activePr.isDemo ||
        activeCommit ||
        !session?.token ||
        isOffline ||
        !prNodeId ||
        viewedSyncDisabledOwnersRef.current.has(activePr.owner)
      ) {
        return;
      }
      const owner = activePr.owner;
      const token = session.token;
      const nodeId = prNodeId;
      viewedSyncQueueRef.current = viewedSyncQueueRef.current
        .then(() => {
          if (viewedSyncDisabledOwnersRef.current.has(owner)) return;
          return setPullRequestFilesViewedOnGitHub(token, nodeId, filenames, isViewed);
        })
        .catch((err) => {
          notifyViewedSyncFailure(owner, err);
        });
    },
    [activeCommit, activePr, isOffline, notifyViewedSyncFailure, prNodeId, session?.token],
  );

  const setFileViewed = useCallback(
    (filename: string, isViewed: boolean) => {
      if (!activePr) return;
      const scope = viewedScopeKey(
        activePr.owner,
        activePr.repo,
        activePr.number,
        activePr.headSha,
      );
      setViewedFiles((prev) => {
        const next = isViewed
          ? prev.includes(filename)
            ? prev
            : [...prev, filename]
          : prev.filter((f) => f !== filename);
        saveViewedFiles(scope, next);
        return next;
      });
      syncViewedToGitHub([filename], isViewed);
    },
    [activePr, syncViewedToGitHub],
  );

  const handleSetFilesViewed = useCallback(
    (filenames: string[], isViewed: boolean) => {
      if (!activePr || filenames.length === 0) return;
      const scope = viewedScopeKey(
        activePr.owner,
        activePr.repo,
        activePr.number,
        activePr.headSha,
      );
      setViewedFiles((prev) => {
        const nextSet = new Set(prev);
        for (const f of filenames) {
          if (isViewed) nextSet.add(f);
          else nextSet.delete(f);
        }
        const next = [...nextSet];
        saveViewedFiles(scope, next);
        return next;
      });
      syncViewedToGitHub(filenames, isViewed);
    },
    [activePr, syncViewedToGitHub],
  );

  const handleToggleViewed = useCallback(
    (filename: string) => {
      setFileViewed(filename, !viewedSet.has(filename));
    },
    [setFileViewed, viewedSet],
  );

  const handleViewedAndNext = useCallback(() => {
    if (!activePr || !activeFile) return;
    setFileViewed(activeFile.filename, true);
    const total = currentFiles.length;
    // Advance to the next unreviewed file, or the immediately following file
    for (let offset = 1; offset < total; offset++) {
      const candidate = currentFiles[(activeFileIdx + offset) % total];
      if (!viewedSet.has(candidate.filename) && candidate.filename !== activeFile.filename) {
        handleSelectFile(candidate.filename);
        return;
      }
    }
    if (activeFileIdx < total - 1) {
      handleSelectFile(currentFiles[activeFileIdx + 1].filename);
    } else {
      showToast('全ファイルの確認が完了しました');
    }
  }, [activeFile, activeFileIdx, activePr, currentFiles, handleSelectFile, setFileViewed, showToast, viewedSet]);

  const handleSelectCommit = useCallback(
    async (commit: CommitItem) => {
      if (!activePr) return;
      setCommitLoading(true);
      try {
        let detail: CommitDetail | null = null;
        if (activePr.isDemo) {
          detail = DEMO_COMMIT_DETAILS[commit.sha] ?? {
            sha: commit.sha,
            parentSha: activePr.baseSha,
            message: commit.message,
            authorName: commit.authorName,
            date: commit.date,
            htmlUrl: commit.htmlUrl,
            files: [],
          };
        } else if (session?.token) {
          detail = await getCommitDetail(session.token, activePr.owner, activePr.repo, commit.sha);
        }
        if (!detail) return;
        setActiveCommit(detail);
        setSelectedExtensions([]);
        setOverviewOpen(true);
        if (detail.files[0]) {
          setTabState({ openTabs: [detail.files[0].filename], previewTab: null });
          setActiveEditorTab(detail.files[0].filename);
        } else {
          setTabState({ openTabs: [], previewTab: null });
          setActiveEditorTab(OVERVIEW_TAB);
        }
        setSidebarTab('files');
        if (isDrawer) setSidebarOpen(false);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'コミット差分の取得に失敗しました');
      } finally {
        setCommitLoading(false);
      }
    },
    [activePr, isDrawer, session?.token, showToast],
  );

  const handleExitCommitView = useCallback(() => {
    if (!activePr) return;
    setActiveCommit(null);
    setSelectedExtensions([]);
    setOverviewOpen(true);
    setTabState({ openTabs: [], previewTab: null });
    setActiveEditorTab(OVERVIEW_TAB);
  }, [activePr]);

  const handleMergePr = useCallback(
    async (params: { mergeMethod: MergeMethod; commitTitle?: string }) => {
      if (!activePr || !session) return;
      if (session.mode === 'demo' || activePr.isDemo) {
        setActivePr({ ...activePr, state: 'merged', mergeableState: null });
        setPrs((prev) =>
          prev.map((item) =>
            item.owner === activePr.owner && item.repo === activePr.repo && item.number === activePr.number
              ? { ...item, state: 'merged' }
              : item,
          ),
        );
        showToast(`デモ PR をマージしました（${params.mergeMethod}）`);
        return;
      }
      if (!session.token) return;
      const result = await mergePullRequest(
        session.token,
        activePr.owner,
        activePr.repo,
        activePr.number,
        {
          mergeMethod: params.mergeMethod,
          sha: activePr.headSha,
          commitTitle: params.commitTitle,
        },
      );
      if (!result.merged) {
        throw new Error(result.message || 'マージを完了できませんでした。');
      }
      const targetOwner = activePr.owner;
      const targetRepo = activePr.repo;
      const targetNumber = activePr.number;
      setActivePr((prev) =>
        prev && prev.owner === targetOwner && prev.repo === targetRepo && prev.number === targetNumber
          ? { ...prev, state: 'merged', mergeableState: null }
          : prev,
      );
      setPrs((prev) =>
        prev.map((item) =>
          item.owner === targetOwner && item.repo === targetRepo && item.number === targetNumber
            ? { ...item, state: 'merged' }
            : item,
        ),
      );
      const repoKey = `${targetOwner}/${targetRepo}`;
      setRepoPrsByKey((prev) =>
        prev[repoKey]
          ? {
              ...prev,
              [repoKey]: prev[repoKey].map((item) =>
                item.number === targetNumber ? { ...item, state: 'merged' } : item,
              ),
            }
          : prev,
      );
      showToast(result.message);
      await loadPrByRef(targetOwner, targetRepo, targetNumber);
    },
    [activePr, loadPrByRef, session, showToast],
  );

  const handleUpdatePrState = useCallback(
    async (nextState: 'open' | 'closed') => {
      if (!activePr || !session) return;
      const targetOwner = activePr.owner;
      const targetRepo = activePr.repo;
      const targetNumber = activePr.number;
      const applyState = (resolvedState: 'open' | 'closed') => {
        setActivePr((prev) =>
          prev && prev.owner === targetOwner && prev.repo === targetRepo && prev.number === targetNumber
            ? { ...prev, state: resolvedState }
            : prev,
        );
        setPrs((prev) =>
          prev.map((item) =>
            item.owner === targetOwner && item.repo === targetRepo && item.number === targetNumber
              ? { ...item, state: resolvedState }
              : item,
          ),
        );
        const repoKey = `${targetOwner}/${targetRepo}`;
        setRepoPrsByKey((prev) =>
          prev[repoKey]
            ? {
                ...prev,
                [repoKey]: prev[repoKey].map((item) =>
                  item.number === targetNumber ? { ...item, state: resolvedState } : item,
                ),
              }
            : prev,
        );
      };

      if (session.mode === 'demo' || activePr.isDemo) {
        applyState(nextState);
        showToast(nextState === 'closed' ? 'デモ PR をクローズしました' : 'デモ PR を再オープンしました');
        return;
      }
      if (!session.token) return;
      const result = await updatePullRequestState(
        session.token,
        targetOwner,
        targetRepo,
        targetNumber,
        nextState,
      );
      applyState(result.state);
      showToast(result.state === 'closed' ? 'Pull Request をクローズしました' : 'Pull Request を再オープンしました');
    },
    [activePr, session, showToast],
  );

  const handleToggleDraft = useCallback(
    async (nextDraft: boolean) => {
      if (!activePr || !session) return;
      const targetOwner = activePr.owner;
      const targetRepo = activePr.repo;
      const targetNumber = activePr.number;
      const applyDraft = (resolvedDraft: boolean) => {
        setActivePr((prev) =>
          prev && prev.owner === targetOwner && prev.repo === targetRepo && prev.number === targetNumber
            ? { ...prev, draft: resolvedDraft }
            : prev,
        );
        setPrs((prev) =>
          prev.map((item) =>
            item.owner === targetOwner && item.repo === targetRepo && item.number === targetNumber
              ? { ...item, draft: resolvedDraft }
              : item,
          ),
        );
        const repoKey = `${targetOwner}/${targetRepo}`;
        setRepoPrsByKey((prev) =>
          prev[repoKey]
            ? {
                ...prev,
                [repoKey]: prev[repoKey].map((item) =>
                  item.number === targetNumber ? { ...item, draft: resolvedDraft } : item,
                ),
              }
            : prev,
        );
      };

      if (session.mode === 'demo' || activePr.isDemo) {
        applyDraft(nextDraft);
        showToast(nextDraft ? 'デモ PR を Draft に戻しました' : 'デモ PR をレビュー準備完了にしました');
        return;
      }
      if (!session.token) return;
      const result = await setPullRequestDraftState(session.token, {
        owner: targetOwner,
        repo: targetRepo,
        number: targetNumber,
        pullRequestNodeId: prNodeId ?? undefined,
        draft: nextDraft,
      });
      const targetKey = prBaseKey(targetOwner, targetRepo, targetNumber);
      setPrNodeEntry((prev) =>
        prev && prev.key !== targetKey ? prev : { key: targetKey, id: result.pullRequestNodeId },
      );
      applyDraft(result.draft);
      showToast(result.draft ? 'Pull Request を Draft に戻しました' : 'Pull Request をレビュー準備完了にしました');
    },
    [activePr, prNodeId, session, showToast],
  );

  const handleJumpHunk = useCallback(
    (delta: 1 | -1) => {
      if (hunkCount <= 0) return;
      const base = currentHunkIndex < 0 ? (delta === 1 ? -1 : 1) : currentHunkIndex;
      const next = Math.max(0, Math.min(hunkCount - 1, base + delta));
      setCurrentHunkIndex(next);
      const el = document.querySelector(`[data-hunk-index="${next}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.remove('is-jump-flash');
        void (el as HTMLElement).getBoundingClientRect();
        el.classList.add('is-jump-flash');
      }
    },
    [currentHunkIndex, hunkCount],
  );

  const handleAddDraft = useCallback(
    (line: number, side: 'LEFT' | 'RIGHT', body: string) => {
      if (!activePr || !activeFile) return;
      const key = prBaseKey(activePr.owner, activePr.repo, activePr.number);
      const entry: PendingDraftComment = {
        id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prKey: key,
        path: activeFile.filename,
        line,
        side,
        body,
        createdAt: new Date().toISOString(),
      };
      setDrafts((prev) => {
        const next = [...prev, entry];
        saveDraftComments(key, next);
        return next;
      });
      setTabState((prev) =>
        prev.previewTab === activeFile.filename
          ? { openTabs: prev.openTabs, previewTab: null }
          : prev,
      );
      showToast('コメントを下書きに保存しました');
    },
    [activeFile, activePr, showToast],
  );

  const handleDeleteDraft = useCallback(
    (id: string) => {
      if (!activePr) return;
      const key = prBaseKey(activePr.owner, activePr.repo, activePr.number);
      setDrafts((prev) => {
        const next = prev.filter((d) => d.id !== id);
        saveDraftComments(key, next);
        return next;
      });
    },
    [activePr],
  );

  const handleSubmitReview = useCallback(
    async (event: ReviewEvent, body: string) => {
      if (!activePr || !session) return;
      const key = prBaseKey(activePr.owner, activePr.repo, activePr.number);

      if (session.mode === 'demo') {
        const appendedComments = drafts.map((d, i) => ({
          id: Date.now() + i,
          path: d.path,
          line: d.line,
          side: d.side,
          body: d.body,
          user: session.user,
          createdAt: d.createdAt,
          updatedAt: d.createdAt,
          htmlUrl: activePr.htmlUrl,
        }));
        // デモモードではレビュー送信結果を reviewDecision に即時反映し、Overview ステータス行を切り替える。
        // 経緯: overview-review-box-and-commit-timeline / テスト: shows merge status bar and merges demo pr
        const nextDecision =
          event === 'APPROVE'
            ? 'APPROVED'
            : event === 'REQUEST_CHANGES'
              ? 'CHANGES_REQUESTED'
              : activePr.reviewDecision;
        setActivePr({
          ...activePr,
          reviewDecision: nextDecision,
          reviewComments: [...activePr.reviewComments, ...appendedComments],
          issueComments: body
            ? [
                ...activePr.issueComments,
                {
                  id: Date.now() + 999,
                  body: `[${event}] ${body}`,
                  user: session.user,
                  createdAt: new Date().toISOString(),
                  htmlUrl: activePr.htmlUrl,
                },
              ]
            : activePr.issueComments,
        });
        setDrafts([]);
        saveDraftComments(key, []);
        showToast(`デモレビュー (${event}) を確定しました`);
        return;
      }

      await submitPullRequestReview(
        session.token!,
        activePr.owner,
        activePr.repo,
        activePr.number,
        { event, body, comments: drafts },
      );
      setDrafts([]);
      saveDraftComments(key, []);
      if (event === 'APPROVE' || event === 'REQUEST_CHANGES') {
        const nextDecision = event === 'APPROVE' ? 'APPROVED' : 'CHANGES_REQUESTED';
        setActivePr((prev) => (prev ? { ...prev, reviewDecision: nextDecision } : prev));
      }
      showToast(`レビュー (${event}) を GitHub に送信しました`);
      await loadPrByRef(activePr.owner, activePr.repo, activePr.number);
    },
    [activePr, drafts, loadPrByRef, session, showToast],
  );

  const handleAddIssueComment = useCallback(
    async (body: string) => {
      if (!activePr || !session) return;
      if (session.mode === 'demo') {
        setActivePr({
          ...activePr,
          issueComments: [
            ...activePr.issueComments,
            {
              id: Date.now(),
              body,
              user: session.user,
              createdAt: new Date().toISOString(),
              htmlUrl: activePr.htmlUrl,
            },
          ],
        });
        showToast('コメントを追加しました（デモ）');
        return;
      }
      const created = await createIssueComment(
        session.token!,
        activePr.owner,
        activePr.repo,
        activePr.number,
        body,
      );
      setActivePr({ ...activePr, issueComments: [...activePr.issueComments, created] });
      showToast('コメントを投稿しました');
    },
    [activePr, session, showToast],
  );

  const activePrOwner = activePr?.owner ?? null;
  const activePrRepo = activePr?.repo ?? null;
  const activePrNumber = activePr?.number ?? null;
  const activePrHeadSha = activeCommit?.sha ?? activePr?.headSha ?? null;
  const activePrBaseSha = activeCommit?.parentSha || activePr?.baseSha || null;
  const activePrIsDemo = activePr?.isDemo ?? false;
  const activeFileName = activeFile?.filename ?? null;
  const activeFileStatus = activeFile?.status ?? null;
  const sessionToken = session?.token ?? null;
  const isSingleSideFile = activeFileStatus === 'added' || activeFileStatus === 'removed';

  const handleLoadFullFile = useCallback(async () => {
    if (!activePrOwner || !activePrRepo || activePrNumber === null || !activePrHeadSha || !activePrBaseSha || !activeFileName) {
      return '';
    }
    const refSha = activeFileStatus === 'removed' ? activePrBaseSha : activePrHeadSha;
    const cacheKey = `${activePrOwner}/${activePrRepo}@${refSha}:${activeFileName}`;
    const cached = fullFileCacheRef.current.get(cacheKey);
    if (cached !== undefined) return cached;

    if (activePrIsDemo) {
      const demoKey = `${prBaseKey(activePrOwner, activePrRepo, activePrNumber)}:${activeFileName}`;
      const content = DEMO_FULL_FILES[demoKey] ?? '';
      if (content) fullFileCacheRef.current.set(cacheKey, content);
      return content;
    }
    if (!sessionToken) return '';
    const content = await getFileContentAtRef(
      sessionToken,
      activePrOwner,
      activePrRepo,
      activeFileName,
      refSha,
    );
    fullFileCacheRef.current.set(cacheKey, content);
    return content;
  }, [
    activeFileName,
    activeFileStatus,
    activePrBaseSha,
    activePrHeadSha,
    activePrIsDemo,
    activePrNumber,
    activePrOwner,
    activePrRepo,
    sessionToken,
  ]);

  const handleJumpToCommentLocation = useCallback(
    (path: string, line: number, side: 'LEFT' | 'RIGHT') => {
      handleSelectFile(path);
      setJumpTarget({ line, side, token: Date.now() });
    },
    [handleSelectFile],
  );

  const handleSelectSidebarTab = useCallback(
    (tab: SidebarTab) => {
      if (!session) {
        showToast('先に GitHub へログインするか、デモ PR でお試しください');
        return;
      }
      if (sidebarOpen && sidebarTab === tab) {
        setSidebarOpen(false);
        return;
      }
      setSidebarTab(tab);
      setSidebarOpen(true);
    },
    [session, showToast, sidebarOpen, sidebarTab],
  );

  // Global keyboard shortcuts (disabled while typing inside inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && !themePickerOpen && !settingsOpen && !reviewModalOpen && !mergeModalOpen) {
        if (activePr) {
          e.preventDefault();
          setQuickOpenOpen((prev) => !prev);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && !themePickerOpen && !settingsOpen && !reviewModalOpen && !mergeModalOpen && !quickOpenOpen) {
        e.preventDefault();
        if (session) setSidebarOpen((prev) => !prev);
        return;
      }

      if (!inEditable && ((e.ctrlKey || e.metaKey) || e.altKey) && (e.key.toLowerCase() === 'w' || e.code === 'KeyW') && !themePickerOpen && !settingsOpen && !reviewModalOpen && !mergeModalOpen && !quickOpenOpen) {
        if (activePr) {
          e.preventDefault();
          handleCloseActiveTab();
        }
        return;
      }

      if (!inEditable && e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !themePickerOpen && !settingsOpen && !reviewModalOpen && !mergeModalOpen && !quickOpenOpen) {
        if (activePr) {
          e.preventDefault();
          handleCycleTab(e.key === 'ArrowRight' ? 1 : -1);
        }
        return;
      }

      if (e.key === 'Escape') {
        if (quickOpenOpen) setQuickOpenOpen(false);
        else if (themePickerOpen) setThemePickerOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (mergeModalOpen) setMergeModalOpen(false);
        else if (reviewModalOpen) setReviewModalOpen(false);
        else if (isDrawer && sidebarOpen) setSidebarOpen(false);
        return;
      }

      if (inEditable || e.ctrlKey || e.metaKey || e.altKey) return;
      if (reviewModalOpen || mergeModalOpen || settingsOpen || quickOpenOpen) return;

      if (e.key === 't') {
        e.preventDefault();
        setToast(null);
        setThemePickerInstant(true);
        setThemePickerOpen((prev) => !prev);
      } else if (e.key === 'w' && activePr && !themePickerOpen) {
        e.preventDefault();
        handleCloseActiveTab();
      } else if (e.key === '[' && activePr && !themePickerOpen) {
        e.preventDefault();
        handleCycleTab(-1);
      } else if (e.key === ']' && activePr && !themePickerOpen) {
        e.preventDefault();
        handleCycleTab(1);
      } else if (e.key === 's' && activeFile && !themePickerOpen) {
        e.preventDefault();
        handleToggleDiffMode();
      } else if (e.shiftKey && e.key.toLowerCase() === 'j' && activePrStack?.nextPr && !themePickerOpen) {
        e.preventDefault();
        const target = activePrStack.nextPr;
        void loadPrByRef(target.owner, target.repo, target.number);
      } else if (e.shiftKey && e.key.toLowerCase() === 'k' && activePrStack?.prevPr && !themePickerOpen) {
        e.preventDefault();
        const target = activePrStack.prevPr;
        void loadPrByRef(target.owner, target.repo, target.number);
      } else if (e.key === 'j' && activeFile && !themePickerOpen) {
        e.preventDefault();
        handleJumpHunk(1);
      } else if (e.key === 'k' && activeFile && !themePickerOpen) {
        e.preventDefault();
        handleJumpHunk(-1);
      } else if (e.key === 'v' && activeFile && !themePickerOpen) {
        e.preventDefault();
        handleViewedAndNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeFile,
    activePr,
    handleCloseActiveTab,
    handleCycleTab,
    handleJumpHunk,
    handleToggleDiffMode,
    handleViewedAndNext,
    activePrStack,
    isDrawer,
    loadPrByRef,
    mergeModalOpen,
    quickOpenOpen,
    reviewModalOpen,
    session,
    sidebarOpen,
    settingsOpen,
    themePickerOpen,
  ]);

  const activePrKey = activePr ? prBaseKey(activePr.owner, activePr.repo, activePr.number) : null;
  const hasOtherUnviewed = Boolean(
    activePr &&
      activeFile &&
      currentFiles.some(
        (f) => f.filename !== activeFile.filename && !viewedSet.has(f.filename),
      ),
  );
  const canExpandCurrentFile = Boolean(
    activePr &&
      activeFile &&
      (activePr.isDemo
        ? DEMO_FULL_FILES[
            `${prBaseKey(activePr.owner, activePr.repo, activePr.number)}:${activeFile.filename}`
          ]
        : session?.token),
  );

  const isViewingDiff = Boolean(activePr && activeFile);

  function handleDrawerPointerDown(e: React.PointerEvent<HTMLElement>) {
    if (!isDrawer || e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [role="slider"]')) return;
    if (swipeRef.current?.active) return;
    const now = Date.now();
    swipeRef.current = {
      active: true,
      axis: 'undecided',
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: now,
      prevX: e.clientX,
      prevTime: now,
      pointerId: e.pointerId,
    };
  }

  function handleDrawerPointerMove(e: React.PointerEvent<HTMLElement>) {
    const sw = swipeRef.current;
    if (!sw || !sw.active || sw.pointerId !== e.pointerId || !drawerRef.current) return;
    const dx = e.clientX - sw.startX;
    const dy = e.clientY - sw.startY;
    if (sw.axis === 'undecided') {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      sw.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (sw.axis !== 'x') return;
    sw.prevX = sw.lastX;
    sw.prevTime = sw.lastTime;
    sw.lastX = e.clientX;
    sw.lastTime = Date.now();
    const clamped = Math.min(0, dx);
    drawerRef.current.style.transition = 'none';
    drawerRef.current.style.transform = `translateX(${clamped}px)`;
  }

  function handleDrawerPointerEnd(e: React.PointerEvent<HTMLElement>) {
    const sw = swipeRef.current;
    if (!sw || sw.pointerId !== e.pointerId) return;
    swipeRef.current = null;
    const el = drawerRef.current;
    const dx = e.clientX - sw.startX;
    const dy = e.clientY - sw.startY;
    const dt = Math.max(1, sw.lastTime - sw.prevTime);
    const velocity = (sw.prevX - sw.lastX) / dt;
    if (el) {
      el.style.transition = '';
      el.style.transform = '';
    }
    if (
      sw.axis === 'x' &&
      dx < 0 &&
      Math.abs(dx) > Math.abs(dy) &&
      (dx < -80 || (dx < -24 && velocity > 0.11))
    ) {
      setSidebarOpen(false);
    }
  }

  useEffect(() => {
    return () => {
      document.body.classList.remove('dc-is-resizing');
    };
  }, []);

  const commitSidebarWidth = useCallback(
    (nextWidth: number) => {
      const clamped = clampSidebarWidth(nextWidth);
      setSidebarWidth(clamped);
      updatePreferences({ ...preferences, sidebarWidth: clamped });
    },
    [preferences, updatePreferences],
  );

  function handleResizerPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (isDrawer) return;
    e.preventDefault();
    resizerDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startWidth: sidebarWidthRef.current,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    document.body.classList.add('dc-is-resizing');
  }

  function handleResizerPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = resizerDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const clamped = clampSidebarWidth(drag.startWidth + (e.clientX - drag.startX));
    setSidebarWidth(clamped);
  }

  function handleResizerPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    const drag = resizerDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    resizerDragRef.current = null;
    document.body.classList.remove('dc-is-resizing');
    const delta = e.clientX - drag.startX;
    if (Math.abs(delta) > 0) {
      commitSidebarWidth(drag.startWidth + delta);
    }
  }

  function handleResizerKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      commitSidebarWidth(sidebarWidthRef.current - 16);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      commitSidebarWidth(sidebarWidthRef.current + 16);
    } else if (e.key === 'Home') {
      e.preventDefault();
      commitSidebarWidth(MIN_SIDEBAR_WIDTH);
    } else if (e.key === 'End') {
      e.preventDefault();
      commitSidebarWidth(MAX_SIDEBAR_WIDTH);
    }
  }

  return (
    <div className={`dc-shell is-${layoutMode}`}>
      <TitleBar
        isSignedIn={Boolean(session)}
        activePr={activePr}
        allViewed={Boolean(activePr && activePr.files.length > 0 && activePr.files.every((f) => viewedSet.has(f.filename)))}
        isOffline={isOffline}
        activeThemeName={activeTheme.name}
        draftCount={drafts.length}
        sidebarOpen={sidebarOpen}
        isPhone={isPhone}
        onToggleSidebar={() => {
          if (!session) {
            showToast('先に GitHub へログインするか、デモ PR でお試しください');
            return;
          }
          setSidebarOpen((prev) => !prev);
        }}
        onOpenPrSwitcher={() => {
          setSidebarTab('prs');
          setSidebarOpen(true);
        }}
        onOpenThemePicker={() => {
          setToast(null);
          setThemePickerInstant(false);
          setThemePickerOpen(true);
        }}
        onOpenReviewModal={() => {
          setToast(null);
          setReviewModalOpen(true);
        }}
      />

      <div className="dc-body">
        {session && !isPhone && (
          <ActivityBar
            activeTab={sidebarTab}
            sidebarOpen={sidebarOpen}
            hasActivePr={Boolean(activePr)}
            fileCount={currentFiles.length}
            draftCount={drafts.length}
            isPhone={false}
            onSelectTab={handleSelectSidebarTab}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenThemePicker={() => {
              setThemePickerInstant(false);
              setThemePickerOpen(true);
            }}
          />
        )}

        {sidebarOpen && isDrawer && session && (
          <div
            className="dc-sidebar-backdrop"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {sidebarOpen && session && (
          <aside
            ref={drawerRef}
            className={`dc-sidebar ${isDrawer ? 'is-drawer' : ''}`}
            style={!isDrawer ? { width: sidebarWidth } : undefined}
            aria-label="サイドバー"
            onPointerDown={handleDrawerPointerDown}
            onPointerMove={handleDrawerPointerMove}
            onPointerUp={handleDrawerPointerEnd}
            onPointerCancel={handleDrawerPointerEnd}
          >
            {sidebarTab === 'prs' && (
              <PrListSidebar
                prs={prs}
                repos={repos}
                activePrKey={activePrKey}
                queue={queue}
                selectedRepo={selectedRepo}
                loading={prListLoading}
                error={prListError}
                isDemo={session?.mode === 'demo'}
                isDrawer={isDrawer}
                onChangeQueue={handleChangeQueue}
                onSelectRepo={handleSelectRepo}
                onClearSelectedRepo={() => setSelectedRepo(null)}
                onSelectPr={(owner, repo, number) => void loadPrByRef(owner, repo, number)}
                onRefresh={() => void refreshPrList()}
                onRelogin={
                  prListAuthError
                    ? () => {
                        if (session?.mode === 'oauth' && serverConfig.oauthWebEnabled) {
                          window.location.href = '/api/auth/github/login';
                        } else {
                          void handleLogout();
                        }
                      }
                    : undefined
                }
                onCloseDrawer={() => setSidebarOpen(false)}
              />
            )}
            {sidebarTab === 'files' && (
              <FileTreeSidebar
                key={`${activePrKey ?? 'no-pr'}:${activeCommit?.sha ?? 'pr'}`}
                hasActivePr={Boolean(activePr)}
                files={currentFiles}
                analyses={analyses}
                activeFile={activeFile?.filename ?? null}
                viewedSet={viewedSet}
                viewMode={preferences.fileTreeView}
                hideGenerated={preferences.hideGenerated}
                selectedExtensions={selectedExtensions}
                isDrawer={isDrawer}
                onToggleViewMode={() =>
                  updatePreferences({
                    ...preferences,
                    fileTreeView: preferences.fileTreeView === 'tree' ? 'flat' : 'tree',
                  })
                }
                onToggleHideGenerated={() =>
                  updatePreferences({ ...preferences, hideGenerated: !preferences.hideGenerated })
                }
                onChangeSelectedExtensions={setSelectedExtensions}
                onSelectFile={handleSelectFile}
                onToggleViewed={handleToggleViewed}
                onSetFilesViewed={handleSetFilesViewed}
                onOpenPrList={() => setSidebarTab('prs')}
                onOpenOverview={() => {
                  setOverviewOpen(true);
                  setActiveEditorTab(OVERVIEW_TAB);
                  if (isDrawer) setSidebarOpen(false);
                }}
                onCloseDrawer={() => setSidebarOpen(false)}
              />
            )}
            {sidebarTab === 'comments' && (
              <CommentsSidebar
                hasActivePr={Boolean(activePr)}
                reviewComments={activePr?.reviewComments ?? []}
                drafts={drafts}
                isDrawer={isDrawer}
                onJumpToLocation={handleJumpToCommentLocation}
                onDeleteDraft={handleDeleteDraft}
                onOpenReviewModal={() => setReviewModalOpen(true)}
                onOpenPrList={() => setSidebarTab('prs')}
                onCloseDrawer={() => setSidebarOpen(false)}
              />
            )}
            {!isDrawer && (
              <div
                className="dc-sidebar-resizer"
                role="separator"
                aria-orientation="vertical"
                aria-label="サイドバーの幅を調整"
                aria-valuemin={MIN_SIDEBAR_WIDTH}
                aria-valuemax={MAX_SIDEBAR_WIDTH}
                aria-valuenow={sidebarWidth}
                tabIndex={0}
                title="ドラッグで幅調整 / ダブルクリックでリセット"
                onPointerDown={handleResizerPointerDown}
                onPointerMove={handleResizerPointerMove}
                onPointerUp={handleResizerPointerEnd}
                onPointerCancel={handleResizerPointerEnd}
                onDoubleClick={() => commitSidebarWidth(DEFAULT_SIDEBAR_WIDTH)}
                onKeyDown={handleResizerKeyDown}
              />
            )}
          </aside>
        )}

        <div className="dc-editor-area">
          {(prLoading || commitLoading) && (
            <div
              className="dc-top-progress"
              role="status"
              aria-label={commitLoading ? 'コミット差分を読み込み中' : 'PR を読み込み中'}
            />
          )}
          {!session ? (
            <div className="dc-editor-content">
              <AuthPanel
                serverConfig={serverConfig}
                configLoading={!authConfigReady || authCallbackPending}
                activeThemeName={activeTheme.name}
                themeCount={allThemes.length}
                loading={authLoading}
                error={authError}
                onLoginPat={(token) => handleLoginWithToken(token, 'pat')}
                onDeviceTokenReady={(token) => handleLoginWithToken(token, 'device')}
                onStartDemo={handleStartDemo}
                onOpenThemePicker={() => {
                  setToast(null);
                  setThemePickerInstant(false);
                  setThemePickerOpen(true);
                }}
              />
            </div>
          ) : !activePr ? (
            <div className="dc-editor-content">
              {prLoading ? (
                <div className="dc-empty-state" style={{ paddingTop: 72 }}>
                  <span>Pull Request を読み込み中...</span>
                </div>
              ) : (
                <EditorWatermark
                  mode="no-pr"
                  isPhone={isPhone}
                  onPrimaryAction={() => {
                    setSidebarTab('prs');
                    setSidebarOpen(true);
                  }}
                />
              )}
            </div>
          ) : (
            <>
              <EditorTabBar
                overviewOpen={overviewOpen}
                openTabs={openTabs}
                previewTab={previewTab}
                activeTab={activeEditorTab}
                files={currentFiles}
                viewedSet={viewedSet}
                isPhone={isPhone}
                isViewingDiff={isViewingDiff}
                isSingleSideFile={isSingleSideFile}
                isBinary={Boolean(activeFile?.isBinary)}
                canExpandContext={canExpandCurrentFile}
                diffMode={diffMode}
                fullFileDiff={preferences.fullFileDiff ?? true}
                wrapTabs={Boolean(preferences.wrapTabs)}
                ignoreWhitespace={preferences.ignoreWhitespace}
                onSelectTab={handleSelectTab}
                onCloseTab={handleCloseTab}
                onChangeDiffMode={handleChangeDiffMode}
                onToggleFullFileDiff={() =>
                  updatePreferences({
                    ...preferences,
                    fullFileDiff: !(preferences.fullFileDiff ?? true),
                  })
                }
                onToggleIgnoreWhitespace={() =>
                  updatePreferences({
                    ...preferences,
                    ignoreWhitespace: !preferences.ignoreWhitespace,
                  })
                }
              />

              {activeCommit && (
                <div className="dc-commit-banner" role="region" aria-label="コミット差分表示中">
                  <span className="dc-commit-banner-text">
                    <span>コミット</span>{' '}
                    <code className="tabular-nums">{activeCommit.sha.slice(0, 7)}</code>:{' '}
                    <span>{activeCommit.message}</span>
                  </span>
                  <button
                    type="button"
                    className="dc-btn-secondary dc-commit-return-btn"
                    onClick={handleExitCommitView}
                  >
                    PR 全体に戻る
                  </button>
                </div>
              )}

              <div className="dc-editor-content" ref={editorContentRef}>
                {/* Overview を含む全タブを閉じたときのみ透かしとショートカット案内を出す。 */}
                {/* 経緯: polish-vscode-workbench-ux / テスト: shows watermark and shortcuts when all tabs are closed */}
                {!overviewOpen && openTabs.length === 0 ? (
                  <EditorWatermark
                    mode="no-tabs"
                    isPhone={isPhone}
                    onPrimaryAction={() => {
                      setOverviewOpen(true);
                      setActiveEditorTab(OVERVIEW_TAB);
                    }}
                    onSecondaryAction={() => setQuickOpenOpen(true)}
                  />
                ) : activeEditorTab === OVERVIEW_TAB || !activeFile ? (
                  <PrOverview
                    pr={activePr}
                    activeCommitSha={activeCommit?.sha ?? null}
                    firstFile={currentFiles[0]?.filename ?? null}
                    stackInfo={activePrStack}
                    onSelectPr={(o, r, n) => void loadPrByRef(o, r, n)}
                    onSelectCommit={(commit) => void handleSelectCommit(commit)}
                    onOpenReviewModal={() => {
                      setToast(null);
                      setReviewModalOpen(true);
                    }}
                    onOpenMergeModal={() => {
                      setToast(null);
                      setMergeModalOpen(true);
                    }}
                    onUpdatePrState={handleUpdatePrState}
                    onToggleDraft={handleToggleDraft}
                    onOpenFile={handleSelectFile}
                    onAddIssueComment={handleAddIssueComment}
                  />
                ) : (
                  <DiffViewer
                    file={activeFile}
                    theme={activeTheme}
                    diffMode={diffMode}
                    isPhone={isPhone}
                    fullFileDiff={preferences.fullFileDiff ?? true}
                    wordWrap={effectiveWordWrap}
                    ignoreWhitespace={preferences.ignoreWhitespace}
                    reviewComments={activePr.reviewComments}
                    drafts={drafts}
                    draftScopeKey={viewedScopeKey(activePr.owner, activePr.repo, activePr.number, activePr.headSha)}
                    draftTexts={inlineDraftTexts}
                    onChangeDraftText={handleChangeInlineDraftText}
                    onClearDraftText={handleClearInlineDraftText}
                    jumpTarget={jumpTarget}
                    canExpandContext={canExpandCurrentFile}
                    onLoadFullFile={handleLoadFullFile}
                    onAddDraft={handleAddDraft}
                    onDeleteDraft={handleDeleteDraft}
                    onHunkCountChange={setHunkCount}
                  />
                )}
              </div>

              <CommuteNavBar
                visible={Boolean(activeFile)}
                canPrevFile={activeFileIdx > 0}
                canNextFile={Boolean(activePr && activeFileIdx < currentFiles.length - 1)}
                hasOtherUnviewed={hasOtherUnviewed}
                isCurrentViewed={Boolean(activeFile && viewedSet.has(activeFile.filename))}
                canPrevHunk={hunkCount > 1 && currentHunkIndex > 0}
                canNextHunk={hunkCount > 1 && currentHunkIndex < hunkCount - 1}
                hunkPositionLabel={
                  hunkCount > 1 && currentHunkIndex >= 0
                    ? `${currentHunkIndex + 1}/${hunkCount}`
                    : null
                }
                onPrevHunk={() => handleJumpHunk(-1)}
                onNextHunk={() => handleJumpHunk(1)}
                onPrevFile={() => {
                  if (activePr && activeFileIdx > 0) {
                    handleSelectFile(currentFiles[activeFileIdx - 1].filename);
                  }
                }}
                onViewedAndNext={handleViewedAndNext}
                onOpenReviewModal={() => setReviewModalOpen(true)}
              />
            </>
          )}
        </div>
      </div>

      {session && isPhone && (
        <ActivityBar
          activeTab={sidebarTab}
          sidebarOpen={sidebarOpen}
          hasActivePr={Boolean(activePr)}
          fileCount={currentFiles.length}
          draftCount={drafts.length}
          isPhone={true}
          onSelectTab={handleSelectSidebarTab}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenThemePicker={() => {
            setThemePickerInstant(false);
            setThemePickerOpen(true);
          }}
        />
      )}

      <SettingsModal
        open={settingsOpen && !themePickerOpen}
        session={session}
        oauthClientId={serverConfig.oauthClientId ?? null}
        preferences={preferences}
        effectiveWordWrap={effectiveWordWrap}
        activeThemeName={activeTheme.name}
        cachedPrCount={cachedPrCount}
        onChangePreferences={updatePreferences}
        onOpenThemePicker={() => {
          setThemePickerInstant(false);
          setThemePickerOpen(true);
        }}
        onToggleDayNight={toggleDayNight}
        onClearCache={() => {
          clearCachedPrs();
          setCachedPrCount(0);
          showToast('オフラインキャッシュを削除しました');
        }}
        onLogout={() => void handleLogout()}
        onClose={() => setSettingsOpen(false)}
      />

      <ThemePickerModal
        open={themePickerOpen}
        instant={themePickerInstant}
        themes={allThemes}
        activeThemeId={activeTheme.id}
        onSelectTheme={selectTheme}
        onToggleDayNight={toggleDayNight}
        onImportCustomTheme={importCustomTheme}
        onRemoveCustomTheme={removeCustomTheme}
        onClose={() => setThemePickerOpen(false)}
      />

      {activePr && (
        <QuickOpenModal
          open={quickOpenOpen && !themePickerOpen && !settingsOpen && !reviewModalOpen && !mergeModalOpen}
          files={currentFiles}
          viewedSet={viewedSet}
          onSelectFile={handleSelectFile}
          onOpenOverview={() => {
            setOverviewOpen(true);
            setActiveEditorTab(OVERVIEW_TAB);
          }}
          onClose={() => setQuickOpenOpen(false)}
        />
      )}

      {activePr && (
        <ReviewSubmitModal
          key={`review-${activePrKey ?? 'none'}`}
          open={reviewModalOpen}
          prLabel={`${activePr.owner}/${activePr.repo}#${activePr.number}`}
          drafts={drafts}
          isDemo={Boolean(activePr.isDemo)}
          onClose={() => setReviewModalOpen(false)}
          onDeleteDraft={handleDeleteDraft}
          onSubmit={handleSubmitReview}
        />
      )}

      {activePr && (
        <MergePrModal
          key={`merge-${activePrKey ?? 'none'}`}
          open={mergeModalOpen}
          pr={activePr}
          isDemo={Boolean(activePr.isDemo)}
          onClose={() => setMergeModalOpen(false)}
          onMerge={handleMergePr}
        />
      )}

      {toast && (
        <div className="dc-toast" role="status" aria-live="polite">
          <div>{toast.message}</div>
          {toast.detail && <div className="dc-toast-detail">{toast.detail}</div>}
        </div>
      )}
    </div>
  );
}
