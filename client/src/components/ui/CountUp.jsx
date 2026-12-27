import { useEffect, useRef, useState } from 'react';

const DURATION = 700;

/** A figure that counts to its value when it appears or changes. */
export function CountUp({ value }) {
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);

  useEffect(() => {
    const from = shownRef.current;
    const isStill = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let start;
    let frame = requestAnimationFrame(function step(time) {
      start ??= time;
      const progress = isStill ? 1 : Math.min(1, (time - start) / DURATION);
      shownRef.current = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
      setShown(shownRef.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      <span aria-hidden className="tabular-nums">
        {shown}
      </span>
      {/* Screen readers get the figure once, not every step. */}
      <span className="sr-only">{value}</span>
    </>
  );
}
