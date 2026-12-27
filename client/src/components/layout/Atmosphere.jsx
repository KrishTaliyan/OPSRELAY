import { useEffect } from 'react';

/**
 * The moving lights behind the glass, and the light that follows the pointer across a card. Both
 * are drawn by styles/index.css; this only reports where the pointer is.
 */
export function Atmosphere() {
  useEffect(() => {
    const onMove = (event) => {
      if (event.pointerType !== 'mouse') return;
      const card = event.target.closest?.('.card');
      if (!card) return;
      const { left, top, width, height } = card.getBoundingClientRect();
      const x = event.clientX - left;
      const y = event.clientY - top;
      card.style.setProperty('--light-x', `${x}px`);
      card.style.setProperty('--light-y', `${y}px`);
      card.style.setProperty('--tilt-x', `${(0.5 - y / height) * 10}deg`);
      card.style.setProperty('--tilt-y', `${(x / width - 0.5) * 10}deg`);
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => document.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <div className="aurora" aria-hidden>
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}
