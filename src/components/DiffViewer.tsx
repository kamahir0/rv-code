import { Fragment, useEffect, useMemo, useState } from 'react';
import type {
  DiffMode,
  FileAnalysis,
  InlineWordSegment,
  PendingDraftComment,
  PrFile,
  ReviewComment,
} from '../types/github';
import type { HighlightToken, ThemeCatalogItem } from '../types/theme';
import {
  buildSplitRows,
  buildUnifiedRows,
  extractSideSources,
  parseUnifiedPatch,
} from '../lib/diffParser';
import { highlightCodeLines } from '../lib/highlighter';
import { detectLanguage, languageDisplayLabel } from '../lib/langMap';
import { InlineCommentThread } from './InlineCommentThread';
import { IconCheck, IconWarning, IconWrap } from './Icons';

interface DiffViewerProps {
  file: PrFile;
  analysis?: FileAnalysis;
  theme: ThemeCatalogItem;
  diffMode: DiffMode;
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

  // If there are intra-line word diff segments, overlay changed spans accurately
  // while preserving syntax colors per character range.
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

      // Group adjacent chars sharing identical color+fontStyle inside segment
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
  onToggleWordWrap,
  onToggleIgnoreWhitespace,
  onAddDraft,
  onDeleteDraft,
  onHunkCountChange,
}: DiffViewerProps) {
  const lang = useMemo(() => detectLanguage(file.filename), [file.filename]);
  const hunks = useMemo(() => parseUnifiedPatch(file.patch), [file.patch]);
  const sideSources = useMemo(() => extractSideSources(hunks), [hunks]);

  const [oldTokens, setOldTokens] = useState<HighlightToken[][]>([]);
  const [newTokens, setNewTokens] = useState<HighlightToken[][]>([]);
  const [composerAt, setComposerAt] = useState<{ line: number; side: 'LEFT' | 'RIGHT' } | null>(
    null,
  );
  const [expandedContext, setExpandedContext] = useState<Record<number, string[]>>({});
  const [expandingIdx, setExpandingIdx] = useState<number | null>(null);
  const [expandError, setExpandError] = useState<string | null>(null);
  const [fullFileLines, setFullFileLines] = useState<string[] | null>(null);

  function composerDraftKey(line: number, side: 'LEFT' | 'RIGHT'): string {
    return `${draftScopeKey}:${file.filename}:${side}:${line}`;
  }

  function toggleComposer(line: number, side: 'LEFT' | 'RIGHT') {
    setComposerAt((prev) =>
      prev && prev.line === line && prev.side === side ? null : { line, side },
    );
  }

  useEffect(() => {
    onHunkCountChange?.(hunks.length);
  }, [hunks.length, onHunkCountChange]);

  useEffect(() => {
    setComposerAt(null);
    setExpandedContext({});
    setExpandError(null);
    setFullFileLines(null);
  }, [file.filename, file.sha]);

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

  async function handleExpandBefore(hunkIdx: number) {
    const hunk = hunks[hunkIdx];
    if (!hunk || expandingIdx !== null) return;
    setExpandingIdx(hunkIdx);
    setExpandError(null);
    try {
      let lines = fullFileLines;
      if (!lines) {
        const content = await onLoadFullFile();
        if (!content) {
          setExpandError('このファイルの全体ソースを取得できませんでした。');
          return;
        }
        lines = content.replace(/\r\n/g, '\n').split('\n');
        setFullFileLines(lines);
      }
      const prevEnd =
        hunkIdx > 0 ? hunks[hunkIdx - 1].newStart + hunks[hunkIdx - 1].newLines - 1 : 0;
      const startLine = Math.max(prevEnd + 1, 1);
      const endLine = hunk.newStart - 1;
      if (endLine >= startLine) {
        setExpandedContext((prev) => ({
          ...prev,
          [hunkIdx]: lines!.slice(startLine - 1, endLine),
        }));
      }
    } catch (err) {
      setExpandError(err instanceof Error ? err.message : 'コンテキストの展開に失敗しました。');
    } finally {
      setExpandingIdx(null);
    }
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
    <div className="dc-diff-wrapper">
      <div className="dc-diff-header">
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
          <span className="dc-diff-hint dc-hide-compact">行番号タップでコメント</span>
          {analysis?.risks.map((risk) => (
            <span key={risk.kind} className={`dc-risk-pill is-${risk.severity}`} title={risk.detail}>
              <IconWarning size={11} />
              <span>{risk.label}</span>
            </span>
          ))}
        </div>

        <div className="dc-diff-actions">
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

      {expandError && (
        <div className="dc-error-banner" role="alert" style={{ margin: '8px 12px' }}>
          {expandError}
        </div>
      )}

      {file.isBinary ? (
        <div className="dc-diff-notice">
          <strong>バイナリファイル</strong>
          <span>テキスト差分を表示できません。必要に応じて GitHub で確認してください。</span>
        </div>
      ) : hunks.length === 0 ? (
        <div className="dc-diff-notice">
          <strong>
            {file.status === 'renamed' ? '内容変更なしのリネーム' : '表示できる差分パッチがありません'}
          </strong>
          <span>大きなファイルまたは空白のみの差分の可能性があります。</span>
        </div>
      ) : (
        <div className="dc-diff-scroll">
          {hunks.map((hunk, hunkIdx) => {
            const expanded = expandedContext[hunkIdx];
            const prevEnd =
              hunkIdx > 0 ? hunks[hunkIdx - 1].newStart + hunks[hunkIdx - 1].newLines - 1 : 0;
            const gapLines = hunk.newStart - 1 - prevEnd;
            const canExpand = canExpandContext && gapLines > 0 && !expanded;

            return (
              <section key={hunk.header} className="dc-diff-hunk" data-hunk-index={hunkIdx}>
                <div className="dc-hunk-header">
                  <span className="dc-hunk-header-text">{hunk.header}</span>
                  {canExpand && (
                    <button
                      type="button"
                      className="dc-expand-btn"
                      onClick={() => handleExpandBefore(hunkIdx)}
                      disabled={expandingIdx === hunkIdx}
                    >
                      {expandingIdx === hunkIdx ? '読込中...' : `上 ${gapLines} 行を展開`}
                    </button>
                  )}
                </div>

                {expanded && expanded.length > 0 && (
                  <div className="dc-expanded-code">
                    {expanded.map((lineText, idx) => (
                      <div key={idx} className="dc-expanded-line">
                        <span className="dc-expanded-num tabular-nums">{prevEnd + idx + 1}</span>
                        <span>{lineText || '\u00a0'}</span>
                      </div>
                    ))}
                  </div>
                )}

                {diffMode === 'split' ? (
                  <table className="dc-diff-table is-split">
                    <colgroup>
                      <col className="dc-split-col-num" />
                      <col className="dc-split-col-code" />
                      <col className="dc-split-col-num" />
                      <col className="dc-split-col-code" />
                    </colgroup>
                    <tbody>
                      {buildSplitRows(hunk, hunkIdx, { ignoreWhitespace }).map((row) => {
                        const leftTokens =
                          row.left.sourceIndex !== null ? oldTokens[row.left.sourceIndex] : undefined;
                        const rightTokens =
                          row.right.sourceIndex !== null
                            ? newTokens[row.right.sourceIndex]
                            : undefined;

                        return (
                          <Fragment key={row.key}>
                            <tr>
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
                ) : (
                  <table className={`dc-diff-table is-unified ${wordWrap ? '' : 'is-nowrap'}`}>
                    <colgroup>
                      <col className="dc-unified-col-num" />
                      <col className="dc-unified-col-num" />
                      <col className="dc-unified-col-sign" />
                      <col />
                    </colgroup>
                    <tbody>
                      {buildUnifiedRows(hunk, hunkIdx, { ignoreWhitespace }).map((row) => {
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
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
