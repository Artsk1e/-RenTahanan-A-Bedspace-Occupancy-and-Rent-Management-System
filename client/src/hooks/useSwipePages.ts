import { useRef, useState } from 'react';

interface SwipeHandlers {
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchEnd: (e: React.TouchEvent) => void;
}

/** Horizontal swipe detection for paging: swipe left = next, swipe right = prev. */
export function useSwipePages(onNext: () => void, onPrev: () => void) {
  const startX = useRef(0);
  const startY = useRef(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');

  const onTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const dx = e.changedTouches[0].clientX - startX.current;
    const dy = e.changedTouches[0].clientY - startY.current;
    // Horizontal intent only: ignore short or mostly-vertical drags.
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) {
      setDirection('next');
      onNext();
    } else {
      setDirection('prev');
      onPrev();
    }
  };

  // `handlers` is spread onto the paged container; `direction` drives the
  // slide-in animation (pair with key={page} so the animation replays per page).
  return {
    handlers: { onTouchStart, onTouchEnd } as SwipeHandlers,
    direction,
  };
}
