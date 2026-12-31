import { useEffect, useState } from 'react';
import type { LayoutMode } from '../types/github';

export function computeLayoutMode(width: number): LayoutMode {
  if (width >= 1024) return 'desktop';
  if (width >= 700) return 'tablet-portrait';
  return 'phone';
}

export function useViewport(): { width: number; layoutMode: LayoutMode } {
  const [width, setWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280,
  );

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return { width, layoutMode: computeLayoutMode(width) };
}
