"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { StrokeDrawType } from "@/components/ui/stroke-draw-type";

const LINE1 = "Curiosity gets you hired.";
const LINE2 = "Courage gets you heard.";

interface HeroProps {
  isReady?: boolean;
  onTypingComplete?: () => void;
}

export default function Hero({ onTypingComplete }: HeroProps) {
  const hasFinishedRef = useRef(false);

  useEffect(() => {
    // If reduced motion is preferred or hash is #dashboard, complete immediately
    if (
      typeof window !== "undefined" &&
      (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        window.location.hash === "#dashboard")
    ) {
      hasFinishedRef.current = true;
      onTypingComplete?.();
      return;
    }

    // Scroll to top on initial page load so animation is fully visible
    if (typeof window !== "undefined" && window.location.hash !== "#dashboard") {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }

    const completeReveal = () => {
      if (hasFinishedRef.current) return;
      hasFinishedRef.current = true;
      onTypingComplete?.();
    };

    // Reveal the rest of the page as the stroke draw & liquid fill settle
    const readyTimer = setTimeout(completeReveal, 2100);

    // Allow user to click anywhere or press any key to skip intro lock immediately
    window.addEventListener("click", completeReveal, { once: true });
    window.addEventListener("keydown", completeReveal, { once: true });

    return () => {
      clearTimeout(readyTimer);
      window.removeEventListener("click", completeReveal);
      window.removeEventListener("keydown", completeReveal);
    };
  }, [onTypingComplete]);

  return (
    <section className="hero wrap" id="top">
      <h1
        className="kin"
        aria-label={`${LINE1} ${LINE2}`}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 0,
          marginLeft: "-0.085em",
        }}
      >
        <StrokeDrawType
          text={LINE1}
          trigger="mount"
          duration={1.05}
          stagger={0.042}
          delay={0.08}
          strokeWidth={1.6}
          fontSize={96}
          fontWeight={600}
          fontFamily="var(--display)"
          letterSpacing={-0.035}
          color="var(--ink)"
          fillColor="var(--ink)"
          accentColor="var(--accent)"
          glow={false}
          drainOnHover
          hollowAccentOnHover
        />
        <span style={{ display: "block", marginTop: "-0.24em" }}>
          <StrokeDrawType
            text={LINE2}
            trigger="mount"
            duration={1.05}
            stagger={0.042}
            delay={0.75}
            strokeWidth={1.6}
            fontSize={96}
            fontWeight={600}
            fontFamily="var(--display)"
            letterSpacing={-0.035}
            color="var(--ink)"
            fillColor="var(--ink)"
            accentColor="var(--accent)"
            glow={false}
            drainOnHover
            hollowAccentOnHover
          />
        </span>
      </h1>

      <div className="row">
        <p className="lede">
          TBM is a team in Lower Parel, Mumbai where a sharp question beats a loud opinion, and
          whoever is closest to the problem gets to fix it. Bring the questions. Say the hard thing.
          Then get it done.
        </p>

        <div className="ctas">
          <Link className="btn primary" href="#roles">
            <span className="btn-text">View openings</span>
            <span className="arr" aria-hidden="true">→</span>
          </Link>
          <Link className="btn ghost" href="#think">
            See how we think
          </Link>
        </div>
      </div>

      <div className="scroll-cue" aria-hidden="true">
        <i></i>Scroll. We&apos;ll wait.
      </div>
    </section>
  );
}
