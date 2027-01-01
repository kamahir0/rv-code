import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './styles/tokens.css';
import './styles/workbench.css';
import './styles/diff.css';
import type {
  AuthServerConfig,
  AuthSession,
  DiffMode,
  EditorPreferences,
  GitHubRepoSummary,
  PendingDraftComment,
  PrDetail,
  PrQueue,
  PrSummary,
  ReviewEvent,
} from './types/github';
import { classifyFile } from './lib/aiRiskAnalyzer';
import type { FileAnalysis } from './types/github';
import { DEMO_FULL_FILES, DEMO_PRS, DEMO_USER } from './lib/demoData';
import {
  createIssueComment,
  getCurrentUser,
  getFileContentAtRef,
  getPullRequestDetail,
  listRepoPullRequests,
  listUserRepos,
  searchPullRequests,
  submitPullRequestReview,
} from './lib/githubApi';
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
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [prListLoading, setPrListLoading] = useState(false);
  const [prListError, setPrListError] = useState<string | null>(null);

  const [activePr, setActivePr] = useState<PrDetail | null>(null);
  const [prLoading, setPrLoading] = useState(false);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [cachedPrCount, setCachedPrCount] = useState(() => listCachedPrKeys().length);

  const [overviewOpen, setOverviewOpen] = useState(true);
  const [openTabs, setOpenTabs] = useState<string[]>([]);
  const [activeEditorTab, setActiveEditorTab] = useState<string>(OVERVIEW_TAB);
  const [viewedFiles, setViewedFiles] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<PendingDraftComment[]>([]);
  const [selectedExtensions, setSelectedExtensions] = useState<string[]>([]);

  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickOpenOpen, setQuickOpenOpen] = useState(false);
  const [themePickerInstant, setThemePickerInstant] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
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
  const fullFileCacheRef = useRef<Map<string, string>>(new Map());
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
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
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
      const scope = viewedScopeKey(pr.owner, pr.repo, pr.number, pr.headSha);
      setViewedFiles(loadViewedFiles(scope));
      setDrafts(loadDraftComments(prBaseKey(pr.owner, pr.repo, pr.number)));
      setOverviewOpen(true);
      setOpenTabs(pr.files[0] ? [pr.files[0].filename] : []);
      setActiveEditorTab(OVERVIEW_TAB);
      setSelectedExtensions([]);
      setSidebarTab('files');
      setCurrentHunkIndex(-1);
      if (isDrawer) setSidebarOpen(false);
    },
    [isDrawer],
  );

  const loadPrByRef = useCallback(
    async (owner: string, repo: string, number: number) => {
      if (session?.mode === 'demo') {
        const match = DEMO_PRS.find(
          (p) => p.owner === owner && p.repo === repo && p.number === number,
        );
        if (match) {
          await openPrDetail(match);
        }
        return;
      }

      if (!session?.token) return;
      const cacheKey = prBaseKey(owner, repo, number);
      setPrLoading(true);
      setPrListError(null);
      try {
        const detail = await getPullRequestDetail(session.token, owner, repo, number);
        saveCachedPr(detail);
        setCachedPrCount(listCachedPrKeys().length);
        await openPrDetail(detail);
      } catch (err) {
        const cached = loadCachedPr(cacheKey);
        if (cached) {
          setIsOffline(true);
          await openPrDetail(cached);
          showToast('オフラインのためキャッシュから表示しています');
        } else {
          const msg = err instanceof Error ? err.message : 'PR の読み込みに失敗しました。';
          setPrListError(msg);
          showToast(msg);
        }
      } finally {
        setPrLoading(false);
      }
    },
    [openPrDetail, session, showToast],
  );

  const refreshPrList = useCallback(async () => {
    if (!session) return;
    if (session.mode === 'demo') {
      setPrs(DEMO_PRS.map(demoToSummary));
      setPrListError(null);
      return;
    }
    if (!session.token) return;
    setPrListLoading(true);
    setPrListError(null);
    try {
      if (selectedRepo) {
        const list = await listRepoPullRequests(session.token, selectedRepo.owner, selectedRepo.repo);
        setPrs(list);
      } else if (queue === 'repo') {
        const repoList = await listUserRepos(session.token);
        setRepos(repoList);
      } else {
        const list = await searchPullRequests(session.token, session.user.login, queue);
        setPrs(list);
      }
    } catch (err) {
      setPrListError(err instanceof Error ? err.message : 'PR 一覧の取得に失敗しました。');
    } finally {
      setPrListLoading(false);
    }
  }, [queue, selectedRepo, session]);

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
    setRepos([]);
    setOverviewOpen(true);
    setOpenTabs([]);
    setActiveEditorTab(OVERVIEW_TAB);
    setViewedFiles([]);
    setDrafts([]);
    setSelectedExtensions([]);
    setInlineDraftTexts({});
    fullFileCacheRef.current.clear();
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

  // 変更ファイル一覧と QuickOpen 用の分類結果（生成物・テストのみ使用）。
  const analyses = useMemo(() => {
    const map = new Map<string, FileAnalysis>();
    for (const file of activePr?.files ?? []) {
      const category = classifyFile(file.filename, file.patch);
      map.set(file.filename, {
        filename: file.filename,
        category,
        risks: [],
        isNoise: category === 'generated',
      });
    }
    return map;
  }, [activePr?.files]);

  const viewedSet = useMemo(() => new Set(viewedFiles), [viewedFiles]);

  const activeFile = useMemo(
    () =>
      activePr && activeEditorTab !== OVERVIEW_TAB
        ? activePr.files.find((f) => f.filename === activeEditorTab) ?? null
        : null,
    [activeEditorTab, activePr],
  );

  const activeFileIdx = useMemo(
    () =>
      activePr && activeFile
        ? activePr.files.findIndex((f) => f.filename === activeFile.filename)
        : -1,
    [activeFile, activePr],
  );

  // Reset hunk position whenever the active editor tab or PR changes.
  useEffect(() => {
    setCurrentHunkIndex(-1);
  }, [activeEditorTab, activePr?.owner, activePr?.repo, activePr?.number]);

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
      setOpenTabs((prev) => (prev.includes(filename) ? prev : [...prev, filename]));
      setActiveEditorTab(filename);
      setCurrentHunkIndex(-1);
      if (isDrawer) setSidebarOpen(false);
    },
    [isDrawer],
  );

  const handleSelectTab = useCallback((tab: string) => {
    if (tab === OVERVIEW_TAB) setOverviewOpen(true);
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
      setOpenTabs((prev) => {
        const idx = prev.indexOf(tab);
        const next = prev.filter((t) => t !== tab);
        if (activeEditorTab === tab) {
          const fallback = next[idx] ?? next[idx - 1] ?? (overviewOpen ? OVERVIEW_TAB : '');
          setActiveEditorTab(fallback);
        }
        return next;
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
    },
    [activePr],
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
    },
    [activePr],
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
    const total = activePr.files.length;
    // Advance to the next unreviewed file, or the immediately following file
    for (let offset = 1; offset < total; offset++) {
      const candidate = activePr.files[(activeFileIdx + offset) % total];
      if (!viewedSet.has(candidate.filename) && candidate.filename !== activeFile.filename) {
        handleSelectFile(candidate.filename);
        return;
      }
    }
    if (activeFileIdx < total - 1) {
      handleSelectFile(activePr.files[activeFileIdx + 1].filename);
    } else {
      showToast('全ファイルの確認が完了しました');
    }
  }, [activeFile, activeFileIdx, activePr, handleSelectFile, setFileViewed, showToast, viewedSet]);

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
        setActivePr({
          ...activePr,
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
  const activePrHeadSha = activePr?.headSha ?? null;
  const activePrBaseSha = activePr?.baseSha ?? null;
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

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && !themePickerOpen && !settingsOpen && !reviewModalOpen) {
        if (activePr) {
          e.preventDefault();
          setQuickOpenOpen((prev) => !prev);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && !themePickerOpen && !settingsOpen && !reviewModalOpen && !quickOpenOpen) {
        e.preventDefault();
        if (session) setSidebarOpen((prev) => !prev);
        return;
      }

      if (!inEditable && ((e.ctrlKey || e.metaKey) || e.altKey) && (e.key.toLowerCase() === 'w' || e.code === 'KeyW') && !themePickerOpen && !settingsOpen && !reviewModalOpen && !quickOpenOpen) {
        if (activePr) {
          e.preventDefault();
          handleCloseActiveTab();
        }
        return;
      }

      if (!inEditable && e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !themePickerOpen && !settingsOpen && !reviewModalOpen && !quickOpenOpen) {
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
        else if (reviewModalOpen) setReviewModalOpen(false);
        else if (isDrawer && sidebarOpen) setSidebarOpen(false);
        return;
      }

      if (inEditable || e.ctrlKey || e.metaKey || e.altKey) return;
      if (reviewModalOpen || settingsOpen || quickOpenOpen) return;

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
    isDrawer,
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
      activePr.files.some(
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
            fileCount={activePr?.files.length ?? 0}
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
                onCloseDrawer={() => setSidebarOpen(false)}
              />
            )}
            {sidebarTab === 'files' && (
              <FileTreeSidebar
                key={activePrKey ?? 'no-pr'}
                hasActivePr={Boolean(activePr)}
                files={activePr?.files ?? []}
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
          {prLoading && (
            <div className="dc-top-progress" role="status" aria-label="PR を読み込み中" />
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
                activeTab={activeEditorTab}
                files={activePr.files}
                viewedSet={viewedSet}
                isPhone={isPhone}
                isViewingDiff={isViewingDiff}
                isSingleSideFile={isSingleSideFile}
                isBinary={Boolean(activeFile?.isBinary)}
                canExpandContext={canExpandCurrentFile}
                diffMode={diffMode}
                fullFileDiff={preferences.fullFileDiff ?? true}
                wordWrap={effectiveWordWrap}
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
                onToggleWordWrap={() =>
                  updatePreferences({
                    ...preferences,
                    wordWrap: !effectiveWordWrap,
                    wordWrapCustomized: true,
                  })
                }
                onToggleIgnoreWhitespace={() =>
                  updatePreferences({
                    ...preferences,
                    ignoreWhitespace: !preferences.ignoreWhitespace,
                  })
                }
              />

              <div className="dc-editor-content">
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
                canNextFile={Boolean(activePr && activeFileIdx < activePr.files.length - 1)}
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
                    handleSelectFile(activePr.files[activeFileIdx - 1].filename);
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
          fileCount={activePr?.files.length ?? 0}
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
          open={quickOpenOpen && !themePickerOpen && !settingsOpen && !reviewModalOpen}
          files={activePr.files}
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
          key={activePrKey ?? 'none'}
          open={reviewModalOpen}
          prLabel={`${activePr.owner}/${activePr.repo}#${activePr.number}`}
          drafts={drafts}
          isDemo={Boolean(activePr.isDemo)}
          onClose={() => setReviewModalOpen(false)}
          onDeleteDraft={handleDeleteDraft}
          onSubmit={handleSubmitReview}
        />
      )}

      {toast && (
        <div className="dc-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
