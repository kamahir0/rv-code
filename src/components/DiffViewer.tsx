import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type {
  DiffHunk,
  DiffMode,
  FileAnalysis,
  InlineWordSegment,
  PendingDraftComment,
  PrFile,
  ReviewComment,
} from '../types/github';
import type { HighlightToken, ThemeCatalogItem } from '../types/theme';
import {
  buildFullFileHunk,
  buildSplitRows,
  buildUnifiedRows,
  computeOverviewMarkers,
  extractSideSources,
  parseUnifiedPatch,
} from '../lib/diffParser';
import { highlightCodeLines } from '../lib/highlighter';
import { detectLanguage, languageDisplayLabel } from '../lib/langMap';
import { InlineCommentThread } from './InlineCommentThread';
import { OverviewRuler } from './OverviewRuler';
import { IconCheck, IconWarning, IconWrap } from './Icons';

interface DiffViewerProps {
  file: PrFile;
  analysis?: FileAnalysis;
  theme: ThemeCatalogItem;
  diffMode: DiffMode;
  fullFileDiff: boolean;
  wordWrap: boolean;
  ignoreWhitespace: boolean;
  viewed: boolean;
  reviewComments: ReviewComment[];
  drafts: PendingDraftComment[];
  draftScopeKey: string;
  draftTexts: Record<string, string>;
  onChangeDraftText: (key: string, value: string) => void;
  onClearDraftText: (key: string) => void;
  jumpTarget: { line: number; side: 'LEFT' | 'RIGHT'; token: number } | null;
  canExpandContext: boolean;
  onLoadFullFile: () => Promise<string>;
  onToggleViewed: () => void;
  onToggleFullFileDiff: () => void;
  onToggleWordWrap: () => void;
  onToggleIgnoreWhitespace: () => void;
  onAddDraft: (line: number, side: 'LEFT' | 'RIGHT', body: string) => void;
  onDeleteDraft: (id: string) => void;
  onHunkCountChange?: (count: number) => void;
}

const FONT_STYLE_ITALIC = 1;
const FONT_STYLE_BOLD = 2;

function renderHighlightedLine(
  content: string,
  tokens: HighlightToken[] | undefined,
  segments: InlineWordSegment[] | undefined,
  wordClass: string,
) {
  if (!content) return '\u00a0';

  if (segments && segments.some((s) => s.changed)) {
    const charColors: Array<{ color?: string; fontStyle?: number }> = [];
    if (tokens) {
      for (const tok of tokens) {
        for (let i = 0; i < tok.content.length; i++) {
          charColors.push({ color: tok.color, fontStyle: tok.fontStyle });
        }
      }
    }

    let offset = 0;
    return segments.map((seg, segIdx) => {
      const segStart = offset;
      offset += seg.text.length;
      if (!tokens || charColors.length === 0) {
        return seg.changed ? (
          <span key={segIdx} className={wordClass}>
            {seg.text}
          </span>
        ) : (
          <Fragment key={segIdx}>{seg.text}</Fragment>
        );
      }

      const runs: Array<{ text: string; color?: string; fontStyle?: number }> = [];
      for (let i = 0; i < seg.text.length; i++) {
        const meta = charColors[segStart + i] ?? {};
        const prev = runs[runs.length - 1];
        if (prev && prev.color === meta.color && prev.fontStyle === meta.fontStyle) {
          prev.text += seg.text[i];
        } else {
          runs.push({ text: seg.text[i], color: meta.color, fontStyle: meta.fontStyle });
        }
      }

      const inner = runs.map((run, rIdx) => (
        <span
          key={rIdx}
          style={{
            color: run.color,
            fontStyle: run.fontStyle && (run.fontStyle & FONT_STYLE_ITALIC) ? 'italic' : undefined,
            fontWeight: run.fontStyle && (run.fontStyle & FONT_STYLE_BOLD) ? 700 : undefined,
          }}
        >
          {run.text}
        </span>
      ));

      return seg.changed ? (
        <span key={segIdx} className={wordClass}>
          {inner}
        </span>
      ) : (
        <Fragment key={segIdx}>{inner}</Fragment>
      );
    });
  }

  if (!tokens || tokens.length === 0) return content;

  return tokens.map((tok, i) => (
    <span
      key={i}
      style={{
        color: tok.color,
        fontStyle: tok.fontStyle && (tok.fontStyle & FONT_STYLE_ITALIC) ? 'italic' : undefined,
        fontWeight: tok.fontStyle && (tok.fontStyle & FONT_STYLE_BOLD) ? 700 : undefined,
      }}
    >
      {tok.content}
    </span>
  ));
}

export function DiffViewer({
  file,
  analysis,
  theme,
  diffMode,
  fullFileDiff,
  wordWrap,
  ignoreWhitespace,
  viewed,
  reviewComments,
  drafts,
  draftScopeKey,
  draftTexts,
  onChangeDraftText,
  onClearDraftText,
  jumpTarget,
  canExpandContext,
  onLoadFullFile,
  onToggleViewed,
  onToggleFullFileDiff,
  onToggleWordWrap,
  onToggleIgnoreWhitespace,
  onAddDraft,
  onDeleteDraft,
  onHunkCountChange,
}: DiffViewerProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const lang = useMemo(() => detectLanguage(file.filename), [file.filename]);
  const patchHunks = useMemo(() => parseUnifiedPatch(file.patch), [file.patch]);

  const [fullFileContent, setFullFileContent] = useState<string | null>(null);
  const [fullFileLoading, setFullFileLoading] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(54);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const [composerAt, setComposerAt] = useState<{ line: number; side: 'LEFT' | 'RIGHT' } | null>(
    null,
  );
  const [oldTokens, setOldTokens] = useState<HighlightToken[][]>([]);
  const [newTokens, setNewTokens] = useState<HighlightToken[][]>([]);

  const isSingleSideFile = file.status === 'added' || file.status === 'removed';
  const effectiveMode: 'split' | 'unified' | 'single' = isSingleSideFile ? 'single' : diffMode;

  useEffect(() => {
    onHunkCountChange?.(patchHunks.length);
  }, [patchHunks.length, onHunkCountChange]);

  useEffect(() => {
    setComposerAt(null);
    setFullFileContent(null);
  }, [file.filename, file.sha]);

  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => setHeaderHeight(Math.round(el.getBoundingClientRect().height));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Automatically load full file content when full-file diff mode is enabled (VS Code parity).
  useEffect(() => {
    if (!fullFileDiff || !canExpandContext || file.isBinary || isSingleSideFile) return;
    let cancelled = false;
    setFullFileLoading(true);

    onLoadFullFile()
      .then((content) => {
        if (!cancelled && content) {
          setFullFileContent(content);
        }
      })
      .catch(() => {
        // Silently fall back to patch-only view if content fetch fails (e.g., offline or large file).
      })
      .finally(() => {
        if (!cancelled) setFullFileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    canExpandContext,
    file.filename,
    file.isBinary,
    file.sha,
    fullFileDiff,
    isSingleSideFile,
    onLoadFullFile,
  ]);

  const fullFileHunk = useMemo<DiffHunk | null>(() => {
    if (!fullFileDiff || !fullFileContent || isSingleSideFile) return null;
    return buildFullFileHunk(patchHunks, fullFileContent);
  }, [fullFileContent, fullFileDiff, isSingleSideFile, patchHunks]);

  const activeHunks = useMemo<DiffHunk[]>(
    () => (fullFileHunk ? [fullFileHunk] : patchHunks),
    [fullFileHunk, patchHunks],
  );
  const isShowingFullFile = Boolean(fullFileHunk);

  const sideSources = useMemo(() => extractSideSources(activeHunks), [activeHunks]);

  useEffect(() => {
    let cancelled = false;
    setOldTokens([]);
    setNewTokens([]);

    Promise.all([
      highlightCodeLines(sideSources.oldSource, lang, theme),
      highlightCodeLines(sideSources.newSource, lang, theme),
    ]).then(([oldT, newT]) => {
      if (cancelled) return;
      setOldTokens(oldT);
      setNewTokens(newT);
    });

    return () => {
      cancelled = true;
    };
  }, [lang, sideSources.newSource, sideSources.oldSource, theme]);

  useEffect(() => {
    if (!jumpTarget) return;
    const selector =
      jumpTarget.side === 'LEFT'
        ? `[data-old-line="${jumpTarget.line}"]`
        : `[data-new-line="${jumpTarget.line}"]`;
    const el = document.querySelector(selector);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const tr = el.closest('tr');
      if (tr) {
        tr.classList.remove('is-jump-flash');
        void tr.getBoundingClientRect();
        tr.classList.add('is-jump-flash');
      }
    }
  }, [jumpTarget]);

  const fileComments = useMemo(
    () => reviewComments.filter((c) => c.path === file.filename),
    [file.filename, reviewComments],
  );
  const fileDrafts = useMemo(
    () => drafts.filter((d) => d.path === file.filename),
    [drafts, file.filename],
  );

  function composerDraftKey(line: number, side: 'LEFT' | 'RIGHT'): string {
    return `${draftScopeKey}:${file.filename}:${side}:${line}`;
  }

  function toggleComposer(line: number, side: 'LEFT' | 'RIGHT') {
    setComposerAt((prev) =>
      prev && prev.line === line && prev.side === side ? null : { line, side },
    );
  }

  const hasCommentAt = (line: number | null, side: 'LEFT' | 'RIGHT') => {
    if (line === null) return false;
    return (
      fileComments.some((c) => c.line === line && c.side === side) ||
      fileDrafts.some((d) => d.line === line && d.side === side)
    );
  };

  const renderedSections = useMemo(() => {
    return activeHunks.map((hunk, hunkIdx) => {
      if (effectiveMode === 'split') {
        const rows = buildSplitRows(hunk, hunkIdx, { ignoreWhitespace });
        return { hunk, hunkIdx, splitRows: rows, unifiedRows: null };
      }
      const rows = buildUnifiedRows(hunk, hunkIdx, { ignoreWhitespace });
      return { hunk, hunkIdx, splitRows: null, unifiedRows: rows };
    });
  }, [activeHunks, effectiveMode, ignoreWhitespace]);

  const overviewMarkers = useMemo(() => {
    const flat: Array<{ kind: 'context' | 'add' | 'del' | 'mod'; hasComment?: boolean }> = [];
    for (const sec of renderedSections) {
      if (sec.splitRows) {
        for (const r of sec.splitRows) {
          const kind =
            r.isModifiedPair
              ? 'mod'
              : r.right.kind === 'add'
                ? 'add'
                : r.left.kind === 'del'
                  ? 'del'
                  : 'context';
          flat.push({
            kind,
            hasComment:
              hasCommentAt(r.left.lineNumber, 'LEFT') || hasCommentAt(r.right.lineNumber, 'RIGHT'),
          });
        }
      } else if (sec.unifiedRows) {
        for (const r of sec.unifiedRows) {
          const side: 'LEFT' | 'RIGHT' = r.kind === 'del' ? 'LEFT' : 'RIGHT';
          const num = r.kind === 'del' ? r.oldLine : r.newLine;
          flat.push({
            kind: r.kind,
            hasComment: hasCommentAt(num, side) || (r.kind === 'context' && hasCommentAt(r.oldLine, 'LEFT')),
          });
        }
      }
    }
    return computeOverviewMarkers(flat);
  }, [fileComments, fileDrafts, renderedSections]);

  function handleSeekRatio(ratio: number) {
    const scrollEl = rootRef.current?.closest('.dc-editor-content');
    if (!scrollEl) return;
    const maxScroll = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
    scrollEl.scrollTo({ top: maxScroll * ratio, behavior: 'auto' });
  }

  function renderThreadIfNeeded(
    line: number | null,
    side: 'LEFT' | 'RIGHT',
    lineCode: string,
    colSpan: number,
  ) {
    if (line === null) return null;
    const existing = fileComments.filter((c) => c.line === line && c.side === side);
    const pending = fileDrafts.filter((d) => d.line === line && d.side === side);
    const composerOpen = composerAt?.line === line && composerAt.side === side;
    if (existing.length === 0 && pending.length === 0 && !composerOpen) return null;

    const key = composerDraftKey(line, side);
    return (
      <tr className="dc-inline-thread-row">
        <td colSpan={colSpan}>
          <InlineCommentThread
            existing={existing}
            drafts={pending}
            lineCode={lineCode}
            composerOpen={composerOpen}
            draftText={draftTexts[key] ?? ''}
            onChangeDraftText={(next) => onChangeDraftText(key, next)}
            onSaveDraft={(body) => {
              onAddDraft(line, side, body);
              onClearDraftText(key);
              setComposerAt(null);
            }}
            onDeleteDraft={onDeleteDraft}
            onCancelComposer={() => {
              onClearDraftText(key);
              setComposerAt(null);
            }}
          />
        </td>
      </tr>
    );
  }

  return (
    <div
      className="dc-diff-wrapper"
      ref={rootRef}
      style={{ '--dc-diff-header-h': `${headerHeight}px` } as React.CSSProperties}
    >
      <div className="dc-diff-header" ref={headerRef}>
        <div className="dc-diff-file-info">
          <span className="dc-diff-filepath">{file.filename}</span>
          {file.previousFilename && (
            <span style={{ fontSize: 11.5, color: 'var(--vsc-description-fg)' }}>
              ← {file.previousFilename}
            </span>
          )}
          <span className="dc-diff-stats tabular-nums">
            <span className="dc-stat-add">+{file.additions}</span>
            <span className="dc-stat-del">-{file.deletions}</span>
          </span>
          <span className="dc-hide-compact" style={{ fontSize: 11, color: 'var(--vsc-description-fg)' }}>
            {languageDisplayLabel(lang)}
          </span>
          {isSingleSideFile && (
            <span className="dc-risk-pill is-info">
              {file.status === 'added' ? '新規・全幅' : '削除・全幅'}
            </span>
          )}
          {fullFileLoading && (
            <span style={{ fontSize: 11, color: 'var(--vsc-description-fg)' }}>全文読込中...</span>
          )}
          {analysis?.risks.map((risk) => (
            <span key={risk.kind} className={`dc-risk-pill is-${risk.severity}`} title={risk.detail}>
              <IconWarning size={11} />
              <span>{risk.label}</span>
            </span>
          ))}
        </div>

        <div className="dc-diff-actions">
          {!isSingleSideFile && canExpandContext && !file.isBinary && (
            <button
              type="button"
              className={`dc-diff-toggle ${fullFileDiff ? 'is-active' : ''}`}
              onClick={onToggleFullFileDiff}
              aria-pressed={fullFileDiff}
              title="ファイル全体表示 / 差分ハンクのみ表示を切替"
            >
              <span>{fullFileDiff ? '全体表示' : '差分のみ'}</span>
            </button>
          )}
          <button
            type="button"
            className={`dc-diff-toggle ${wordWrap ? 'is-active' : ''}`}
            onClick={onToggleWordWrap}
            aria-pressed={wordWrap}
          >
            <IconWrap size={13} />
            <span>Wrap</span>
          </button>
          <button
            type="button"
            className={`dc-diff-toggle ${ignoreWhitespace ? 'is-active' : ''}`}
            onClick={onToggleIgnoreWhitespace}
            aria-pressed={ignoreWhitespace}
          >
            <span>空白無視</span>
          </button>
          <button
            type="button"
            className={`dc-diff-toggle ${viewed ? 'is-viewed' : ''}`}
            onClick={onToggleViewed}
            aria-pressed={viewed}
          >
            <IconCheck size={13} />
            <span>{viewed ? '確認済み' : '確認済みにする'}</span>
          </button>
        </div>
      </div>

      {file.isBinary ? (
        <div className="dc-diff-notice">
          <strong>バイナリファイル</strong>
          <span>テキスト差分を表示できません。必要に応じて GitHub で確認してください。</span>
        </div>
      ) : activeHunks.length === 0 ? (
        <div className="dc-diff-notice">
          <strong>
            {file.status === 'renamed' ? '内容変更なしのリネーム' : '表示できる差分パッチがありません'}
          </strong>
          <span>大きなファイルまたは空白のみの差分の可能性があります。</span>
        </div>
      ) : (
        <div className="dc-diff-body-wrap">
          <div className="dc-diff-scroll">
            {renderedSections.map(({ hunk, hunkIdx, splitRows, unifiedRows }) => (
              <section
                key={`hunk-${hunkIdx}`}
                className="dc-diff-hunk"
                data-hunk-index={isShowingFullFile ? undefined : hunkIdx}
              >
                {!isShowingFullFile && (
                  <div className="dc-hunk-header">
                    <span className="dc-hunk-header-text">{hunk.header}</span>
                  </div>
                )}

                {effectiveMode === 'split' && splitRows ? (
                  <table className="dc-diff-table is-split">
                    <colgroup>
                      <col className="dc-split-col-num" />
                      <col className="dc-split-col-code" />
                      <col className="dc-split-col-num" />
                      <col className="dc-split-col-code" />
                    </colgroup>
                    <tbody>
                      {splitRows.map((row) => {
                        const leftTokens =
                          row.left.sourceIndex !== null ? oldTokens[row.left.sourceIndex] : undefined;
                        const rightTokens =
                          row.right.sourceIndex !== null
                            ? newTokens[row.right.sourceIndex]
                            : undefined;

                        return (
                          <Fragment key={row.key}>
                            <tr
                              data-hunk-index={
                                isShowingFullFile && row.hunkAnchorIndex !== undefined
                                  ? row.hunkAnchorIndex
                                  : undefined
                              }
                            >
                              <td
                                className={`dc-gutter ${row.left.kind === 'del' ? 'is-del' : ''} ${row.left.kind === 'spacer' ? 'dc-cell-spacer' : ''}`}
                                data-old-line={row.left.lineNumber ?? undefined}
                                onClick={() =>
                                  row.left.lineNumber !== null &&
                                  toggleComposer(row.left.lineNumber, 'LEFT')
                                }
                              >
                                {row.left.lineNumber !== null && (
                                  <>
                                    <button
                                      type="button"
                                      className="dc-gutter-add-btn"
                                      aria-label={`旧行 ${row.left.lineNumber} にコメント`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleComposer(row.left.lineNumber!, 'LEFT');
                                      }}
                                    >
                                      +
                                    </button>
                                    {row.left.lineNumber}
                                  </>
                                )}
                              </td>
                              <td
                                className={`dc-code-cell is-split-left ${wordWrap ? 'is-wrap' : ''} ${
                                  row.left.kind === 'del'
                                    ? 'dc-cell-del'
                                    : row.left.kind === 'spacer'
                                      ? 'dc-cell-spacer'
                                      : ''
                                }`}
                              >
                                {row.left.kind === 'spacer'
                                  ? '\u00a0'
                                  : renderHighlightedLine(
                                      row.left.content,
                                      leftTokens,
                                      row.left.segments,
                                      'dc-word-del',
                                    )}
                                {row.left.noNewline && (
                                  <span className="dc-no-newline">No newline</span>
                                )}
                              </td>

                              <td
                                className={`dc-gutter ${row.right.kind === 'add' ? 'is-add' : ''} ${row.right.kind === 'spacer' ? 'dc-cell-spacer' : ''}`}
                                data-new-line={row.right.lineNumber ?? undefined}
                                onClick={() =>
                                  row.right.lineNumber !== null &&
                                  toggleComposer(row.right.lineNumber, 'RIGHT')
                                }
                              >
                                {row.right.lineNumber !== null && (
                                  <>
                                    <button
                                      type="button"
                                      className="dc-gutter-add-btn"
                                      aria-label={`行 ${row.right.lineNumber} にコメント`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleComposer(row.right.lineNumber!, 'RIGHT');
                                      }}
                                    >
                                      +
                                    </button>
                                    {row.right.lineNumber}
                                  </>
                                )}
                              </td>
                              <td
                                className={`dc-code-cell ${wordWrap ? 'is-wrap' : ''} ${
                                  row.right.kind === 'add'
                                    ? 'dc-cell-add'
                                    : row.right.kind === 'spacer'
                                      ? 'dc-cell-spacer'
                                      : ''
                                }`}
                              >
                                {row.right.kind === 'spacer'
                                  ? '\u00a0'
                                  : renderHighlightedLine(
                                      row.right.content,
                                      rightTokens,
                                      row.right.segments,
                                      'dc-word-add',
                                    )}
                                {row.right.noNewline && (
                                  <span className="dc-no-newline">No newline</span>
                                )}
                              </td>
                            </tr>
                            {renderThreadIfNeeded(
                              row.left.lineNumber,
                              'LEFT',
                              row.left.content,
                              4,
                            )}
                            {renderThreadIfNeeded(
                              row.right.lineNumber,
                              'RIGHT',
                              row.right.content,
                              4,
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                ) : effectiveMode === 'single' && unifiedRows ? (
                  <table className={`dc-diff-table is-single-pane ${wordWrap ? '' : 'is-nowrap'}`}>
                    <colgroup>
                      <col className="dc-unified-col-num" />
                      <col className="dc-unified-col-sign" />
                      <col />
                    </colgroup>
                    <tbody>
                      {unifiedRows.map((row) => {
                        const tokens =
                          row.sourceIndex !== null
                            ? row.kind === 'del'
                              ? oldTokens[row.sourceIndex]
                              : newTokens[row.sourceIndex]
                            : undefined;
                        const side: 'LEFT' | 'RIGHT' = file.status === 'removed' ? 'LEFT' : 'RIGHT';
                        const commentLine = file.status === 'removed' ? row.oldLine : row.newLine;
                        return (
                          <Fragment key={row.key}>
                            <tr
                              className={
                                row.kind === 'add'
                                  ? 'dc-row-add'
                                  : row.kind === 'del'
                                    ? 'dc-row-del'
                                    : undefined
                              }
                            >
                              <td
                                className={`dc-gutter is-unified ${row.kind === 'del' ? 'is-del' : row.kind === 'add' ? 'is-add' : ''}`}
                                data-old-line={side === 'LEFT' ? commentLine ?? undefined : undefined}
                                data-new-line={side === 'RIGHT' ? commentLine ?? undefined : undefined}
                                onClick={() =>
                                  commentLine !== null && toggleComposer(commentLine, side)
                                }
                              >
                                {commentLine !== null && (
                                  <button
                                    type="button"
                                    className="dc-gutter-add-btn"
                                    aria-label={`行 ${commentLine} にコメント`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleComposer(commentLine, side);
                                    }}
                                  >
                                    +
                                  </button>
                                )}
                                {commentLine ?? ''}
                              </td>
                              <td className="dc-sign-cell">
                                {row.kind === 'add' ? '+' : row.kind === 'del' ? '-' : ' '}
                              </td>
                              <td className={`dc-code-cell ${wordWrap ? 'is-wrap' : ''}`}>
                                {renderHighlightedLine(
                                  row.content,
                                  tokens,
                                  row.segments,
                                  row.kind === 'del' ? 'dc-word-del' : 'dc-word-add',
                                )}
                                {row.noNewline && (
                                  <span className="dc-no-newline">No newline</span>
                                )}
                              </td>
                            </tr>
                            {renderThreadIfNeeded(commentLine, side, row.content, 3)}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                ) : unifiedRows ? (
                  <table className={`dc-diff-table is-unified ${wordWrap ? '' : 'is-nowrap'}`}>
                    <colgroup>
                      <col className="dc-unified-col-num" />
                      <col className="dc-unified-col-num" />
                      <col className="dc-unified-col-sign" />
                      <col />
                    </colgroup>
                    <tbody>
                      {unifiedRows.map((row) => {
                        const tokens =
                          row.sourceIndex !== null
                            ? row.kind === 'del'
                              ? oldTokens[row.sourceIndex]
                              : newTokens[row.sourceIndex]
                            : undefined;
                        const side: 'LEFT' | 'RIGHT' = row.kind === 'del' ? 'LEFT' : 'RIGHT';
                        const commentLine = row.kind === 'del' ? row.oldLine : row.newLine;
                        return (
                          <Fragment key={row.key}>
                            <tr
                              className={
                                row.kind === 'add'
                                  ? 'dc-row-add'
                                  : row.kind === 'del'
                                    ? 'dc-row-del'
                                    : undefined
                              }
                              data-hunk-index={
                                isShowingFullFile && row.hunkAnchorIndex !== undefined
                                  ? row.hunkAnchorIndex
                                  : undefined
                              }
                            >
                              <td
                                className={`dc-gutter is-unified ${row.kind === 'del' ? 'is-del' : ''}`}
                                data-old-line={row.oldLine ?? undefined}
                                onClick={() =>
                                  commentLine !== null && toggleComposer(commentLine, side)
                                }
                              >
                                {row.oldLine ?? ''}
                              </td>
                              <td
                                className={`dc-gutter is-unified ${row.kind === 'add' ? 'is-add' : ''}`}
                                data-new-line={row.newLine ?? undefined}
                                onClick={() =>
                                  commentLine !== null && toggleComposer(commentLine, side)
                                }
                              >
                                {commentLine !== null && (
                                  <button
                                    type="button"
                                    className="dc-gutter-add-btn"
                                    aria-label={`行 ${commentLine} にコメント`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleComposer(commentLine, side);
                                    }}
                                  >
                                    +
                                  </button>
                                )}
                                {row.newLine ?? ''}
                              </td>
                              <td className="dc-sign-cell">
                                {row.kind === 'add' ? '+' : row.kind === 'del' ? '-' : ' '}
                              </td>
                              <td className={`dc-code-cell ${wordWrap ? 'is-wrap' : ''}`}>
                                {renderHighlightedLine(
                                  row.content,
                                  tokens,
                                  row.segments,
                                  row.kind === 'del' ? 'dc-word-del' : 'dc-word-add',
                                )}
                                {row.noNewline && (
                                  <span className="dc-no-newline">No newline</span>
                                )}
                              </td>
                            </tr>
                            {row.kind === 'context' &&
                              renderThreadIfNeeded(row.oldLine, 'LEFT', row.content, 4)}
                            {renderThreadIfNeeded(commentLine, side, row.content, 4)}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                ) : null}
              </section>
            ))}
          </div>

          <OverviewRuler markers={overviewMarkers} onSeekRatio={handleSeekRatio} />
        </div>
      )}
    </div>
  );
}
