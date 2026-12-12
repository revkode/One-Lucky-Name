import { useEffect, useRef, useState } from "react";

function getClampedDpr() {
  if (typeof window === "undefined") return 1;
  return Math.min(window.devicePixelRatio || 1, 2);
}

export function useContainerWidth(
  defaultWidth = 860,
  minWidth = 320,
  maxWidth = 960,
  locked = false
) {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(defaultWidth);
  const [dpr, setDpr] = useState(getClampedDpr);

  useEffect(() => {
    if (locked) return;
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const update = () => {
      const measured = Math.round(el.clientWidth);
      if (measured > 0) {
        setWidth(Math.min(Math.max(measured, minWidth), maxWidth));
      }
      setDpr(getClampedDpr());
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);

    return () => observer.disconnect();
  }, [minWidth, maxWidth, locked]);

  return { containerRef, width, dpr };
}
