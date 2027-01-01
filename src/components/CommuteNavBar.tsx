import { IconArrowLeft, IconCheck, IconChevronDown, IconChevronUp } from './Icons';

interface CommuteNavBarProps {
  visible: boolean;
  canPrevFile: boolean;
  canNextFile: boolean;
  hasOtherUnviewed: boolean;
  isCurrentViewed: boolean;
  canPrevHunk: boolean;
  canNextHunk: boolean;
  hunkPositionLabel: string | null;
  onPrevHunk: () => void;
  onNextHunk: () => void;
  onPrevFile: () => void;
  onViewedAndNext: () => void;
  onOpenReviewModal: () => void;
}

export function CommuteNavBar({
  visible,
  canPrevFile,
  canNextFile,
  hasOtherUnviewed,
  isCurrentViewed,
  canPrevHunk,
  canNextHunk,
  hunkPositionLabel,
  onPrevHunk,
  onNextHunk,
  onPrevFile,
  onViewedAndNext,
  onOpenReviewModal,
}: CommuteNavBarProps) {
  if (!visible) return null;

  const canAdvance = canNextFile || hasOtherUnviewed;
  const allDoneHere = isCurrentViewed && !canAdvance;
  const primaryLabel = allDoneHere
    ? 'レビュー送信へ'
    : isCurrentViewed
      ? hasOtherUnviewed
        ? '未確認へ'
        : '次のファイル'
      : canAdvance
        ? '確認して次へ'
        : '確認済みにする';

  const primaryAriaLabel = allDoneHere
    ? 'レビュー送信へ'
    : canAdvance
      ? '確認済みにして次のファイルへ'
      : '確認済みにする';

  return (
    <div className="dc-commute-bar" role="toolbar" aria-label="移動中レビュー操作">
      <div className="dc-commute-group">
        <button
          type="button"
          className="dc-commute-btn"
          onClick={onPrevHunk}
          disabled={!canPrevHunk}
          aria-label="前のハンクへ"
          title="前のハンク (k)"
        >
          <IconChevronUp size={16} />
          <span className="dc-hide-phone">前ハンク</span>
        </button>
        {hunkPositionLabel && (
          <span className="dc-commute-pos tabular-nums" aria-label="ハンク位置">
            {hunkPositionLabel}
          </span>
        )}
        <button
          type="button"
          className="dc-commute-btn"
          onClick={onNextHunk}
          disabled={!canNextHunk}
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
          onClick={allDoneHere ? onOpenReviewModal : onViewedAndNext}
          aria-label={primaryAriaLabel}
          title={allDoneHere ? 'レビューを送信' : '確認して次へ (v)'}
        >
          <IconCheck size={15} />
          <span>{primaryLabel}</span>
        </button>
      </div>
    </div>
  );
}
