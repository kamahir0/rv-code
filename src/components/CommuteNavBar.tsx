import { IconArrowLeft, IconCheck, IconChevronDown, IconChevronUp } from './Icons';

interface CommuteNavBarProps {
  visible: boolean;
  canPrevFile: boolean;
  canNextFile: boolean;
  hasOtherUnviewed: boolean;
  isCurrentViewed: boolean;
  hunkCount: number;
  onPrevHunk: () => void;
  onNextHunk: () => void;
  onPrevFile: () => void;
  onViewedAndNext: () => void;
}

export function CommuteNavBar({
  visible,
  canPrevFile,
  canNextFile,
  hasOtherUnviewed,
  isCurrentViewed,
  hunkCount,
  onPrevHunk,
  onNextHunk,
  onPrevFile,
  onViewedAndNext,
}: CommuteNavBarProps) {
  if (!visible) return null;

  const canAdvance = canNextFile || hasOtherUnviewed;
  const primaryLabel = isCurrentViewed
    ? hasOtherUnviewed
      ? '未確認へ'
      : canNextFile
        ? '次のファイル'
        : '確認済み'
    : canAdvance
      ? 'Viewed & Next'
      : 'Mark Viewed';

  return (
    <div className="dc-commute-bar" role="toolbar" aria-label="移動中レビュー操作">
      <div className="dc-commute-group">
        <button
          type="button"
          className="dc-commute-btn"
          onClick={onPrevHunk}
          disabled={hunkCount === 0}
          aria-label="前のハンクへ"
          title="前のハンク (k)"
        >
          <IconChevronUp size={16} />
          <span className="dc-hide-phone">前ハンク</span>
        </button>
        <button
          type="button"
          className="dc-commute-btn"
          onClick={onNextHunk}
          disabled={hunkCount === 0}
          aria-label="次のハンクへ"
          title="次のハンク (j)"
        >
          <IconChevronDown size={16} />
          <span className="dc-hide-phone">次ハンク</span>
        </button>
      </div>
      <div className="dc-commute-group">
        <button
          type="button"
          className="dc-commute-btn"
          onClick={onPrevFile}
          disabled={!canPrevFile}
          aria-label="前のファイルへ"
          title="前のファイル"
        >
          <IconArrowLeft size={16} />
          <span className="dc-hide-phone">前ファイル</span>
        </button>
        <button
          type="button"
          className="dc-commute-btn is-primary"
          onClick={onViewedAndNext}
          aria-label={canAdvance ? '確認済みにして次のファイルへ' : '確認済みにする'}
          title="Viewed & Next (v)"
        >
          <IconCheck size={15} />
          <span>{primaryLabel}</span>
        </button>
      </div>
    </div>
  );
}
