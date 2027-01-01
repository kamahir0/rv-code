import { IconDiffLogo } from './Icons';

interface EditorWatermarkProps {
  mode: 'no-pr' | 'no-tabs';
  isPhone: boolean;
  onPrimaryAction: () => void;
  onSecondaryAction?: () => void;
}

const SHORTCUTS = [
  { keys: ['Cmd/Ctrl', 'P'], label: 'ファイルを開く' },
  { keys: ['Alt', 'W'], alt: 'w', label: 'タブを閉じる' },
  { keys: ['['], alt: ']', label: 'タブを切替' },
  { keys: ['t'], label: 'テーマ変更' },
  { keys: ['Cmd/Ctrl', 'B'], label: 'サイドバー開閉' },
];

export function EditorWatermark({
  mode,
  isPhone,
  onPrimaryAction,
  onSecondaryAction,
}: EditorWatermarkProps) {
  return (
    <div className="dc-watermark" role="region" aria-label={mode === 'no-pr' ? 'Pull Request 未選択' : '開いているタブはありません'}>
      <div className="dc-watermark-logo" aria-hidden="true">
        <IconDiffLogo size={isPhone ? 96 : 132} />
      </div>

      {mode === 'no-pr' ? (
        <div className="dc-watermark-copy">
          <h2 className="dc-watermark-title">Pull Request を選択してください</h2>
          <p className="dc-watermark-desc">
            {isPhone
              ? '下部の「PR」タブから一覧を選ぶか、URL / '
              : 'サイドバーの Pull Requests から一覧を選ぶか、URL / '}
            <code>owner/repo#番号</code> で開けます。
          </p>
        </div>
      ) : (
        <div className="dc-watermark-copy">
          <h2 className="dc-watermark-title">開いているタブがありません</h2>
          <p className="dc-watermark-desc">
            {isPhone ? (
              '下の「ファイル」タブから変更ファイルを選ぶか、「Overview を開く」で戻れます。'
            ) : (
              <>
                左の変更ファイルを選ぶか、<code>Cmd/Ctrl+P</code> でファイルをすぐ開けます。
              </>
            )}
          </p>
        </div>
      )}

      {!isPhone && (
        <dl className="dc-watermark-shortcuts" aria-label="主なキーボードショートカット">
          {SHORTCUTS.map((item) => (
            <div key={item.label} className="dc-watermark-shortcut-row">
              <dt>{item.label}</dt>
              <dd>
                {item.keys.map((k, idx) => (
                  <span key={`${k}-${idx}`}>
                    {idx > 0 && <span className="dc-kbd-sep">+</span>}
                    <kbd className="dc-kbd">{k}</kbd>
                  </span>
                ))}
                {item.alt && (
                  <>
                    <span className="dc-kbd-sep">/</span>
                    <kbd className="dc-kbd">{item.alt}</kbd>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="dc-watermark-actions">
        <button type="button" className="dc-btn-primary" onClick={onPrimaryAction}>
          {mode === 'no-pr' ? 'PR 一覧を開く' : 'Overview を開く'}
        </button>
        {mode === 'no-tabs' && onSecondaryAction && (
          <button type="button" className="dc-btn-secondary" onClick={onSecondaryAction}>
            ファイルを開く
          </button>
        )}
      </div>
    </div>
  );
}
