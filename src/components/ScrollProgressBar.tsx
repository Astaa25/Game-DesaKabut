import React, { useEffect, useState } from 'react';
import type { AtmosphereMood } from './AtmosphereBackground';

interface ScrollProgressBarProps {
  mood: AtmosphereMood;
}

/**
 * Dynamic mood-aware top scroll hairline & scroll-activity tracker.
 * Enhances scrollbar glow while scrolling and disappears cleanly on non-scrolling pages.
 */
export const ScrollProgressBar: React.FC<ScrollProgressBarProps> = ({ mood }) => {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let idleTimer: number | null = null;

    const update = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      if (maxScroll <= 16) {
        setVisible(false);
        setProgress(0);
        return;
      }
      setVisible(true);
      setProgress(Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)));

      doc.classList.add('is-scrolling');
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        doc.classList.remove('is-scrolling');
      }, 650);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      if (idleTimer) window.clearTimeout(idleTimer);
      document.documentElement.classList.remove('is-scrolling');
    };
  }, []);

  if (!visible) return null;

  const barGradient =
    mood === 'blood'
      ? 'linear-gradient(90deg, #5a1d4e, #c2284b, #f0b45a)'
      : mood === 'morning'
        ? 'linear-gradient(90deg, #c25e4b, #f0b45a, #fde68a)'
        : 'linear-gradient(90deg, #5a1d4e, #c2284b, #f0b45a)';

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 inset-x-0 h-[3px] z-40 pointer-events-none bg-[#0b0a1a]/30"
    >
      <div
        className="h-full transition-[width] duration-150 ease-out shadow-[0_0_10px_rgba(240,180,90,0.6)]"
        style={{
          width: `${progress}%`,
          background: barGradient,
        }}
      />
    </div>
  );
};

