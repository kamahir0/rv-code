import { useRef, useState } from 'react';
import type { OverviewMarker } from '../types/github';

interface OverviewRulerProps {
  markers: OverviewMarker[];
  onSeekRatio: (ratio: number) => void;
}

export function OverviewRuler({ markers, onSeekRatio }: OverviewRulerProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const [ratio, setRatio] = useState(0);

  function applyRatio(next: number) {
    const clamped = Math.max(0, Math.min(1, next));
    setRatio(clamped);
    onSeekRatio(clamped);
  }

  function seekFromClientY(clientY: number) {
    const el = railRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return;
    applyRatio((clientY - rect.top) / rect.height);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        applyRatio(ratio + 0.05);
        break;
      case 'ArrowUp':
        e.preventDefault();
        applyRatio(ratio - 0.05);
        break;
      case 'PageDown':
        e.preventDefault();
        applyRatio(ratio + 0.2);
        break;
      case 'PageUp':
        e.preventDefault();
        applyRatio(ratio - 0.2);
        break;
      case 'Home':
        e.preventDefault();
        applyRatio(0);
        break;
      case 'End':
        e.preventDefault();
        applyRatio(1);
        break;
      default:
        break;
    }
  }

  return (
    <div
      ref={railRef}
      className="dc-overview-ruler"
      role="slider"
      tabIndex={0}
      aria-label="差分マップ（クリックで位置移動）"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
      title="クリックまたはドラッグで差分位置へ移動"
      onKeyDown={handleKeyDown}
      onPointerDown={(e) => {
        draggingRef.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        seekFromClientY(e.clientY);
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
        seekFromClientY(e.clientY);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
    >
      {markers.map((m, idx) => (
        <span
          key={`${m.kind}-${idx}`}
          className={`dc-ruler-mark is-${m.kind}`}
          style={{ top: `${m.topPct}%`, height: `${m.heightPct}%` }}
        />
      ))}
    </div>
  );
}
