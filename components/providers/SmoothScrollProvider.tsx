"use client";

import React, { useEffect, useState } from "react";
import { ReactLenis, useLenis } from "lenis/react";
import "lenis/dist/lenis.css";

interface SmoothScrollProviderProps {
  children: React.ReactNode;
}

/**
 * Global Lenis Smooth Scrolling Provider
 *
 * Configuration:
 * - lerp: 0.1 (smooth linear interpolation)
 * - smoothWheel: true (smooth mouse wheel navigation)
 * - wheelMultiplier: 1 (natural wheel speed)
 * - touchMultiplier: 1 (preserves natural mobile touch scrolling)
 * - syncTouch: false (keeps native mobile touch feel without hijacking)
 * - anchors: { offset: -68 } (smooth anchor scroll accounting for sticky header)
 * - autoRaf: true (Lenis internal RAF loop management)
 * - prefers-reduced-motion: disables wheel smoothing if user requested reduced motion
 */
export function SmoothScrollProvider({ children }: SmoothScrollProviderProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mediaQuery.matches);

    const handleMotionChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
    };

    mediaQuery.addEventListener("change", handleMotionChange);
    return () => mediaQuery.removeEventListener("change", handleMotionChange);
  }, []);

  return (
    <ReactLenis
      root
      options={{
        lerp: 0.1,
        smoothWheel: !reducedMotion,
        wheelMultiplier: 1,
        touchMultiplier: 1,
        syncTouch: false,
        anchors: {
          offset: -68,
        },
        autoRaf: true,
      }}
    >
      {children}
    </ReactLenis>
  );
}

export { useLenis };
