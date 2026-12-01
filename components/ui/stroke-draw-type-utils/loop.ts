"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

export function useVisibleLoop(
  ref: RefObject<HTMLElement | null>,
  frame: (dt: number) => boolean,
  options: { enabled: boolean }
) {
  const { enabled } = options;
  const rafRef = useRef<number>(0);
  const visibleRef = useRef<boolean>(true);
  const lastRef = useRef<number>(0);
  const frameRef = useRef(frame);
  frameRef.current = frame;

  const tick = useCallback((now: number) => {
    rafRef.current = 0;
    if (!visibleRef.current) return;
    const dt = lastRef.current
      ? Math.min(0.05, Math.max(0, (now - lastRef.current) / 1000))
      : 1 / 60;
    lastRef.current = now;
    const keepGoing = frameRef.current(dt);
    if (keepGoing && visibleRef.current) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      lastRef.current = 0;
    }
  }, []);

  const wake = useCallback(() => {
    if (!enabled || !visibleRef.current || rafRef.current) return;
    lastRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tick);
  }, [enabled, tick]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          wake();
        } else if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = 0;
          lastRef.current = 0;
        }
      },
      { threshold: 0.01 }
    );
    io.observe(el);

    return () => {
      io.disconnect();
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [ref, enabled, wake]);

  return { wake };
}
