import { Fragment, useMemo, useState } from 'react';
import { marked, type Token, type Tokens } from 'marked';

interface MarkdownViewProps {
  content: string;
  compact?: boolean;
}

/**
 * Markdown 内のリンク・画像 URL を安全なプロトコルのみに制限する。
 * javascript: / data: 等による XSS を防ぐ。
 * 経緯: vscode-full-diff-and-tree / テスト: renders gfm tables checklists code blocks and sanitizes unsafe links
 */
export function sanitizeMarkdownUrl(
  raw: string | undefined,
  options?: { allowMailto?: boolean },
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('#')) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) {
    return trimmed;
  }
  const allowMailto = options?.allowMailto ?? true;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      (allowMailto && parsed.protocol === 'mailto:')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function CodeBlock({ lang, text }: { lang?: string; text: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API may be unavailable in non-secure test environments
    }
  }

  return (
    <div className="dc-md-codeblock">
      <div className="dc-md-codeblock-head">
        <span>{lang || 'text'}</span>
        <button type="button" className="dc-md-copy-btn" onClick={() => void handleCopy()}>
          {copied ? 'コピー済み' : 'コピー'}
        </button>
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  );
}

function renderInlineTokens(tokens: Token[] | undefined, keyPrefix: string): React.ReactNode[] {
  if (!tokens) return [];
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text': {
        const t = token as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) {
          return <Fragment key={key}>{renderInlineTokens(t.tokens, key)}</Fragment>;
        }
        return <Fragment key={key}>{t.text}</Fragment>;
      }
      case 'strong':
        return (
          <strong key={key}>
            {renderInlineTokens((token as Tokens.Strong).tokens, key)}
          </strong>
        );
      case 'em':
        return <em key={key}>{renderInlineTokens((token as Tokens.Em).tokens, key)}</em>;
      case 'del':
        return <del key={key}>{renderInlineTokens((token as Tokens.Del).tokens, key)}</del>;
      case 'codespan':
        return (
          <code key={key} className="dc-inline-code">
            {(token as Tokens.Codespan).text}
          </code>
        );
      case 'br':
        return <br key={key} />;
      case 'link': {
        const l = token as Tokens.Link;
        const safeHref = sanitizeMarkdownUrl(l.href);
        const children = renderInlineTokens(l.tokens, key);
        if (!safeHref) return <Fragment key={key}>{children}</Fragment>;
        const isAnchor = safeHref.startsWith('#');
        return (
          <a
            key={key}
            href={safeHref}
            className="dc-md-link"
            target={isAnchor ? undefined : '_blank'}
            rel={isAnchor ? undefined : 'noopener noreferrer'}
          >
            {children}
          </a>
        );
      }
      case 'image': {
        const img = token as Tokens.Image;
        const safeSrc = sanitizeMarkdownUrl(img.href, { allowMailto: false });
        if (!safeSrc) return <Fragment key={key}>{img.text}</Fragment>;
        return (
          <img
            key={key}
            src={safeSrc}
            alt={img.text}
            loading="lazy"
            className="dc-md-img"
          />
        );
      }
      case 'checkbox':
        return null;
      case 'html':
        return <Fragment key={key}>{(token as Tokens.HTML).raw}</Fragment>;
      case 'escape':
        return <Fragment key={key}>{(token as Tokens.Escape).text}</Fragment>;
      default:
        return <Fragment key={key}>{token.raw}</Fragment>;
    }
  });
}

function renderBlockTokens(tokens: Token[], keyPrefix: string): React.ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'space':
      case 'checkbox':
      case 'def':
        return null;
      case 'heading': {
        const h = token as Tokens.Heading;
        const level = Math.min(6, Math.max(1, h.depth));
        const Tag = `h${level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        return (
          <Tag key={key} className={`dc-md-h dc-md-h${level}`}>
            {renderInlineTokens(h.tokens, key)}
          </Tag>
        );
      }
      case 'paragraph':
        return (
          <p key={key} className="dc-md-p">
            {renderInlineTokens((token as Tokens.Paragraph).tokens, key)}
          </p>
        );
      case 'text': {
        const t = token as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) {
          return <Fragment key={key}>{renderInlineTokens(t.tokens, key)}</Fragment>;
        }
        return <Fragment key={key}>{t.text}</Fragment>;
      }
      case 'code': {
        const c = token as Tokens.Code;
        return <CodeBlock key={key} lang={c.lang} text={c.text} />;
      }
      case 'blockquote':
        return (
          <blockquote key={key} className="dc-md-quote">
            {renderBlockTokens((token as Tokens.Blockquote).tokens, key)}
          </blockquote>
        );
      case 'hr':
        return <hr key={key} className="dc-md-hr" />;
      case 'list': {
        const list = token as Tokens.List;
        const Tag = list.ordered ? 'ol' : 'ul';
        const hasTask = list.items.some((item) => item.task);
        const startAttr =
          list.ordered && typeof list.start === 'number' && list.start !== 1
            ? list.start
            : undefined;
        return (
          <Tag
            key={key}
            start={startAttr}
            className={`dc-md-list ${hasTask ? 'is-task-list' : ''}`}
          >
            {list.items.map((item, i) => {
              const itemKey = `${key}-li-${i}`;
              if (item.task) {
                return (
                  <li key={itemKey} className="dc-md-task-item">
                    <input
                      type="checkbox"
                      checked={Boolean(item.checked)}
                      readOnly
                      disabled
                      aria-label={item.checked ? '完了' : '未完了'}
                    />
                    <span className={item.checked ? 'is-checked' : undefined}>
                      {renderBlockTokens(item.tokens, itemKey)}
                    </span>
                  </li>
                );
              }
              return <li key={itemKey}>{renderBlockTokens(item.tokens, itemKey)}</li>;
            })}
          </Tag>
        );
      }
      case 'table': {
        const tbl = token as Tokens.Table;
        return (
          <div key={key} className="dc-md-table-wrap">
            <table className="dc-md-table">
              <thead>
                <tr>
                  {tbl.header.map((cell, ci) => (
                    <th
                      key={`${key}-th-${ci}`}
                      style={{ textAlign: tbl.align[ci] ?? 'left' }}
                    >
                      {renderInlineTokens(cell.tokens, `${key}-th-${ci}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tbl.rows.map((row, ri) => (
                  <tr key={`${key}-tr-${ri}`}>
                    {row.map((cell, ci) => (
                      <td
                        key={`${key}-td-${ri}-${ci}`}
                        style={{ textAlign: tbl.align[ci] ?? 'left' }}
                      >
                        {renderInlineTokens(cell.tokens, `${key}-td-${ri}-${ci}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      case 'html':
        return (
          <pre key={key} className="dc-md-raw-html">
            {(token as Tokens.HTML).raw}
          </pre>
        );
      default:
        return (
          <p key={key} className="dc-md-p">
            {token.raw}
          </p>
        );
    }
  });
}

export function MarkdownView({ content, compact = false }: MarkdownViewProps) {
  const tokens = useMemo(
    () => marked.lexer(content ?? '', { gfm: true, breaks: true }),
    [content],
  );
  if (!content.trim()) return null;
  return <div className={`dc-md ${compact ? 'is-compact' : ''}`}>{renderBlockTokens(tokens, 'md')}</div>;
}
