import { useEffect, useState } from 'react';

interface ViewportMetrics {
  /** Initial viewport height locked per orientation (never shrinks when soft keyboard opens). */
  initialHeight: number;
  /** Live visual viewport height above the soft keyboard. */
  viewportHeight: number;
  /** Estimated soft keyboard height in px (0 when closed). */
  keyboardHeight: number;
}

function readLiveHeight(): number {
  if (typeof window === 'undefined') return 800;
  return Math.round(window.visualViewport?.height ?? window.innerHeight);
}

function readLiveWidth(): number {
  if (typeof window === 'undefined') return 390;
  return Math.round(window.visualViewport?.width ?? window.innerWidth);
}

/**
 * Tracks both the stable initial height (for rock-solid modal top offsets that never jump
 * when the keyboard opens under adjustResize) and live keyboard height (for scroll padding).
 */
export function useViewportMetrics(): ViewportMetrics {
  const [metrics, setMetrics] = useState<ViewportMetrics>(() => {
    const h = readLiveHeight();
    return { initialHeight: h, viewportHeight: h, keyboardHeight: 0 };
  });

  useEffect(() => {
    let lastWidth = readLiveWidth();
    let baseHeight = readLiveHeight();

    const update = () => {
      const liveW = readLiveWidth();
      const liveH = readLiveHeight();

      // Re-baseline only on genuine orientation/window-width change or when viewport grows
      if (Math.abs(liveW - lastWidth) > 40) {
        lastWidth = liveW;
        baseHeight = liveH;
      } else if (liveH > baseHeight) {
        baseHeight = liveH;
      }

      const rawKeyboard = Math.max(0, baseHeight - liveH);
      const keyboardHeight = rawKeyboard > 90 ? rawKeyboard : 0;

      setMetrics({
        initialHeight: baseHeight,
        viewportHeight: liveH,
        keyboardHeight,
      });
    };

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', update);
    }
    window.addEventListener('resize', update);
    return () => {
      if (vv) {
        vv.removeEventListener('resize', update);
      }
      window.removeEventListener('resize', update);
    };
  }, []);

  return metrics;
}

/** Prevents the underlying main page from scrolling while a modal or full-screen sheet is open. */
export function useLockBodyScroll(): void {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);
}
