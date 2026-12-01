"use client";

import React, { useEffect, useRef, useState } from "react";

export const CustomCursor: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Only enable on desktop/fine-pointer devices
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!finePointer || prefersReducedMotion) {
      return;
    }

    setEnabled(true);
    document.body.classList.add("has-custom-cursor");

    let mouseX = -100;
    let mouseY = -100;
    let dotX = -100;
    let dotY = -100;
    let ringX = -100;
    let ringY = -100;
    let currentScale = 1;
    let currentDotScale = 1;
    let isVisible = false;
    let isOverInput = false;
    let isMouseDown = false;
    let isInteractive = false;
    let prevShow: boolean | null = null;
    let prevInteractive: boolean | null = null;
    let lastTarget: EventTarget | null = null;
    let rafId = 0;
    let lastTime = 0;

    const wake = () => {
      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(animate);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isVisible) {
        dotX = ringX = e.clientX;
        dotY = ringY = e.clientY;
        isVisible = true;
      }
      mouseX = e.clientX;
      mouseY = e.clientY;

      if (e.target !== lastTarget) {
        lastTarget = e.target;
        const target = e.target as HTMLElement | null;
        if (target && typeof target.closest === "function") {
          isInteractive = !!target.closest(
            'a, button, [role="button"], .btn, .chip, .rolerow, .link, .qopt, select, summary, [data-interactive]'
          );
          isOverInput = !!target.closest('input, textarea, [contenteditable="true"]');
        } else {
          isInteractive = false;
          isOverInput = false;
        }
      }

      wake();
    };

    const onPointerDown = () => {
      isMouseDown = true;
      wake();
    };

    const onPointerUp = () => {
      isMouseDown = false;
      wake();
    };

    const onMouseLeave = () => {
      isVisible = false;
      wake();
    };

    const onMouseEnter = () => {
      isVisible = true;
      wake();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    document.documentElement.addEventListener("mouseleave", onMouseLeave);
    document.documentElement.addEventListener("mouseenter", onMouseEnter);

    const animate = (now: number) => {
      rafId = 0;
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;

      // Frame-rate independent exponential smoothing:
      // Dot snaps almost immediately; ring trails smoothly without feeling sluggish.
      const dotFactor = 1 - Math.exp(-42 * dt);
      const ringFactor = 1 - Math.exp(-16 * dt);
      const scaleFactor = 1 - Math.exp(-18 * dt);

      dotX += (mouseX - dotX) * dotFactor;
      dotY += (mouseY - dotY) * dotFactor;
      ringX += (mouseX - ringX) * ringFactor;
      ringY += (mouseY - ringY) * ringFactor;

      const targetScale = isMouseDown ? 0.85 : isInteractive ? 1.35 : 1;
      currentScale += (targetScale - currentScale) * scaleFactor;

      const dotTargetScale = isMouseDown ? 0.75 : isInteractive ? 1.2 : 1;
      currentDotScale += (dotTargetScale - currentDotScale) * scaleFactor;

      const show = isVisible && !isOverInput;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${(dotX - 2).toFixed(2)}px, ${(dotY - 2).toFixed(2)}px, 0) scale(${currentDotScale.toFixed(3)})`;
        if (prevShow !== show) {
          dotRef.current.style.opacity = show ? "1" : "0";
        }
      }

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${(ringX - 18).toFixed(2)}px, ${(ringY - 18).toFixed(2)}px, 0) scale(${currentScale.toFixed(3)})`;
        if (prevShow !== show || prevInteractive !== isInteractive) {
          ringRef.current.style.opacity = show ? (isInteractive ? "0.85" : "0.55") : "0";
        }
        if (prevInteractive !== isInteractive) {
          ringRef.current.classList.toggle("hovered", isInteractive);
        }
      }

      prevShow = show;
      prevInteractive = isInteractive;

      const settled =
        Math.abs(mouseX - dotX) < 0.05 &&
        Math.abs(mouseY - dotY) < 0.05 &&
        Math.abs(mouseX - ringX) < 0.05 &&
        Math.abs(mouseY - ringY) < 0.05 &&
        Math.abs(targetScale - currentScale) < 0.002 &&
        Math.abs(dotTargetScale - currentDotScale) < 0.002;

      if (isVisible && !settled) {
        rafId = requestAnimationFrame(animate);
      }
    };

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.body.classList.remove("has-custom-cursor");
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      document.documentElement.removeEventListener("mouseleave", onMouseLeave);
      document.documentElement.removeEventListener("mouseenter", onMouseEnter);
    };
  }, []);

  if (!enabled) return null;

  return (
    <>
      <div
        ref={ringRef}
        className="custom-cursor-ring"
        aria-hidden="true"
      />
      <div
        ref={dotRef}
        className="custom-cursor-dot"
        aria-hidden="true"
      />
    </>
  );
};

export default CustomCursor;
