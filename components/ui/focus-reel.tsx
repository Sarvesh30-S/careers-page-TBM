"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/* ── Focus Reel ──────────────────────────────────────────────────
 * Prints scattered along a table, drifting slowly left. Every photo keeps
 * its own aspect ratio (nothing is ever cropped) and is laid out at its
 * full size; prints away from the centre are scaled *down*, so the one in
 * focus is shown 1:1 and never upscaled.
 *
 * As a print reaches the centre it straightens, lifts to full size and
 * colour, and its frame number lights up. Hover eases the reel to a stop
 * and brings the hovered print forward. Page scroll nudges the drift,
 * drag / swipe scrubs with inertia, click (or the arrows) glides a print
 * to the centre. One rAF loop writes transforms + opacity only, and only
 * while the reel is on screen.
 * ─────────────────────────────────────────────────────────────── */

export type ReelPhoto = {
  src: string;
  srcSet?: string;
  alt: string;
  label?: string;
  /** Intrinsic pixel size; sets the aspect ratio before the file loads. */
  width: number;
  height: number;
};

export type FocusReelProps = {
  photos: ReelPhoto[];
  /** Drift speed in px per second. @default 26 */
  speed?: number;
  /** Rendered at the left of the control bar. */
  children?: React.ReactNode;
  className?: string;
  ariaLabel?: string;
};

// Scatter for prints out of focus: degrees of tilt and px of drop.
const TILT = [-2.4, 1.7, -1.2, 2.6, -1.9, 1.1, -2.8, 1.5, -0.9, 2.2, -1.6, 2.9, -1.3];
const DROP = [10, -6, 4, -10, 8, -3, 12, -8, 2, -12, 6, -4, 9];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mod = (a: number, n: number) => ((a % n) + n) % n;
const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

type Glide = { from: number; to: number; t0: number; dur: number };
type Drag = {
  id: number;
  x0: number;
  pos0: number;
  lastX: number;
  lastT: number;
  v: number;
  moved: boolean;
};

export function FocusReel({
  photos,
  speed = 26,
  children,
  className,
  ariaLabel = "Team photos",
}: FocusReelProps) {
  const n = photos.length;
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const cardRefs = React.useRef<(HTMLElement | null)[]>([]);

  const [copies, setCopies] = React.useState(1);
  const [ready, setReady] = React.useState(false);
  const [near, setNear] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);

  // Everything the frame loop touches lives here, outside React.
  const s = React.useRef({
    pos: 0,
    vel: 0,
    boost: 0,
    hovering: false,
    hover: -1,
    drag: null as Drag | null,
    glide: null as Glide | null,
    W: 0,
    S: 0,
    lead: 0,
    offsets: [] as number[],
    widths: [] as number[],
    lift: [] as number[],
    activeJ: 0,
    placed: false,
    reduced: false,
    visible: false,
  }).current;

  const speedRef = React.useRef(speed);
  speedRef.current = speed;

  /* ── layout ─────────────────────────────────────────────────── */
  const measure = React.useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || !n) return;
    const W = vp.clientWidth;
    const cards = cardRefs.current.slice(0, n * copies);
    if (cards.some((c) => !c)) return;
    // offsetWidth ignores transforms, so this is each print's true size.
    const widths = cards.map((c) => c!.offsetWidth);
    const gap = parseFloat(getComputedStyle(vp).getPropertyValue("--freel-gap")) || 28;
    const single = widths.slice(0, n).reduce((a, w) => a + w + gap, 0);
    const maxW = Math.max(...widths);
    // The loop must be longer than the frame plus a print either side, so a
    // print only ever wraps while it's out of sight.
    const need = Math.max(1, Math.ceil((W + 2 * (maxW + gap)) / single));
    if (need !== copies) {
      setCopies(need);
      return;
    }
    let acc = 0;
    s.offsets = widths.map((w) => {
      const o = acc;
      acc += w + gap;
      return o;
    });
    s.widths = widths;
    s.S = acc;
    s.lead = maxW + gap;
    s.W = W;
    if (s.lift.length !== widths.length) s.lift = widths.map(() => 0);
    if (!s.placed) {
      // Start with the first photo centred.
      s.pos = widths[0] / 2 - W / 2;
      s.placed = true;
    }
    setReady(true);
  }, [n, copies, s]);

  React.useLayoutEffect(() => {
    measure();
  }, [measure]);

  React.useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(vp);
    return () => ro.disconnect();
  }, [measure]);

  /* ── frame ──────────────────────────────────────────────────── */
  const render = React.useCallback(
    (dt: number) => {
      const { W, S, lead, offsets, widths, lift } = s;
      if (!S) return;
      const c = W / 2;
      const k = 1 - Math.exp(-dt * 9);
      let best = 0;
      let bestD = Infinity;
      for (let j = 0; j < widths.length; j++) {
        const el = cardRefs.current[j];
        if (!el) continue;
        const w = widths[j];
        const x = mod(offsets[j] - s.pos + lead, S) - lead;
        const d = Math.abs(x + w / 2 - c);
        if (d < bestD) {
          bestD = d;
          best = j;
        }
        // 1 at the centre, 0 by the time a print is a half-frame away.
        const geo = 1 - smooth(0.06, 1, d / Math.max(c, 1));
        lift[j] += ((s.hover === j ? 1 : 0) - lift[j]) * k;
        const f = Math.max(geo, lift[j]);
        const i = j % n;
        const off = 1 - f;
        const tilt = TILT[i % TILT.length] * off;
        const drop = DROP[i % DROP.length] * off;
        const scale = 0.82 + 0.18 * f;
        el.style.transform = `translate3d(${x.toFixed(2)}px,${drop.toFixed(2)}px,0) rotate(${tilt.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
        el.style.opacity = (0.4 + 0.6 * f).toFixed(3);
        el.style.setProperty("--f", f.toFixed(3));
      }
      if (best !== s.activeJ) {
        s.activeJ = best;
        setActive(best % n);
      }
    },
    [n, s],
  );

  React.useEffect(() => {
    if (!ready) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (s.glide) {
        const g = s.glide;
        const t = clamp((now - g.t0) / g.dur, 0, 1);
        s.pos = g.from + (g.to - g.from) * easeInOut(t);
        if (t >= 1) {
          s.glide = null;
          s.vel = 0; // eases back up to drift speed from rest
        }
      } else if (!s.drag) {
        const base = s.reduced ? 0 : speedRef.current;
        const target = s.hovering ? 0 : base + s.boost;
        const rate = s.hovering ? 4 : 1.4;
        s.vel += (target - s.vel) * (1 - Math.exp(-dt * rate));
        s.pos += s.vel * dt;
      }
      s.boost *= Math.exp(-dt * 2.2);
      render(dt);
      raf = s.visible ? requestAnimationFrame(tick) : 0;
    };
    const start = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    render(0);

    const vp = viewportRef.current!;
    const io = new IntersectionObserver(
      ([e]) => {
        s.visible = e.isIntersecting;
        if (s.visible) start();
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(vp);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      raf = 0;
    };
  }, [ready, render, s]);

  // Load the files once the reel is getting close, all at once, so a print
  // never arrives blank as it drifts in.
  React.useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "900px 0px" },
    );
    io.observe(vp);
    return () => io.disconnect();
  }, []);

  // Reduced motion: no drift, no scroll coupling. Drag and arrows still work.
  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => (s.reduced = mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, [s]);

  // Page scroll gives the drift a gentle push (or a gentle pull back).
  React.useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (!s.visible || s.reduced || s.drag || s.glide) return;
      s.boost = clamp(s.boost + dy * 1.1, -160, 240);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [s]);

  /* ── interaction ────────────────────────────────────────────── */
  const glideTo = React.useCallback(
    (j: number) => {
      if (!s.S) return;
      const p = s.offsets[j] + s.widths[j] / 2 - s.W / 2;
      const delta = mod(p - s.pos + s.S / 2, s.S) - s.S / 2;
      s.glide = {
        from: s.pos,
        to: s.pos + delta,
        t0: performance.now(),
        dur: s.reduced ? 260 : clamp(420 + Math.abs(delta) * 0.45, 520, 1100),
      };
      s.boost = 0;
    },
    [s],
  );

  const step = (dir: 1 | -1) => {
    const total = s.widths.length;
    if (!total) return;
    glideTo(mod(s.activeJ + dir, total));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    s.glide = null;
    s.drag = {
      id: e.pointerId,
      x0: e.clientX,
      pos0: s.pos,
      lastX: e.clientX,
      lastT: performance.now(),
      v: 0,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = s.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      viewportRef.current?.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    if (!d.moved) return;
    const now = performance.now();
    const dtm = Math.max(1, now - d.lastT);
    const v = (-(e.clientX - d.lastX) / dtm) * 1000;
    d.v = d.v * 0.7 + v * 0.3;
    d.lastX = e.clientX;
    d.lastT = now;
    s.pos = d.pos0 - dx;
  };

  const endDrag = (e: React.PointerEvent, cancelled = false) => {
    const d = s.drag;
    if (!d || d.id !== e.pointerId) return;
    s.drag = null;
    setDragging(false);
    if (d.moved) {
      // Stale velocity if the pointer paused before letting go.
      const idle = performance.now() - d.lastT > 90;
      s.vel = idle ? 0 : clamp(d.v, -2200, 2200);
      return;
    }
    if (cancelled) return;
    const card = (e.target as HTMLElement).closest<HTMLElement>("[data-j]");
    if (card) glideTo(Number(card.dataset.j));
  };

  const onPointerOver = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const card = (e.target as HTMLElement).closest<HTMLElement>("[data-j]");
    s.hover = card ? Number(card.dataset.j) : -1;
  };

  const total = n * copies;
  const pad = String(n).length < 2 ? 2 : String(n).length;
  const num = (i: number) => String(i + 1).padStart(pad, "0");

  return (
    <div className={`freel${className ? ` ${className}` : ""}`}>
      <div
        ref={viewportRef}
        className={`freel-viewport${dragging ? " is-dragging" : ""}`}
        role="group"
        aria-roledescription="carousel"
        aria-label={ariaLabel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endDrag(e)}
        onPointerCancel={(e) => endDrag(e, true)}
        onPointerOver={onPointerOver}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") s.hovering = true;
        }}
        onPointerLeave={() => {
          s.hovering = false;
          s.hover = -1;
        }}
      >
        <div className={`freel-track${ready ? " is-ready" : ""}`}>
          {Array.from({ length: total }, (_, j) => {
            const i = j % n;
            const p = photos[i];
            const clone = j >= n;
            return (
              <figure
                key={j}
                ref={(el) => {
                  cardRefs.current[j] = el;
                }}
                data-j={j}
                className="freel-card"
                aria-hidden={clone || undefined}
              >
                <div className="freel-print">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={near ? p.src : undefined}
                    srcSet={near ? p.srcSet : undefined}
                    sizes={p.srcSet ? "(max-width: 700px) 90vw, 640px" : undefined}
                    alt={clone ? "" : p.alt}
                    width={p.width}
                    height={p.height}
                    style={{
                      aspectRatio: `${p.width} / ${p.height}`,
                      // Full reel height, unless that would make a wide photo
                      // wider than the frame allows; then it gets shorter
                      // instead, so it is always seen whole.
                      height: `min(calc(var(--freel-h) - 14px), calc((var(--freel-maxw) - 14px) * ${+(p.height / p.width).toFixed(5)}))`,
                    }}
                    decoding="async"
                    draggable={false}
                  />
                </div>
                <figcaption className="freel-cap">
                  <span className="freel-num">{num(i)}</span>
                  {p.label ? <span className="freel-label">{p.label}</span> : null}
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>

      <div className="freel-bar">
        <div className="freel-meta">{children}</div>
        <div className="freel-nav">
          <span className="freel-count" aria-live="off">
            <b>{num(active)}</b> / {num(n - 1)}
          </span>
          <button
            type="button"
            className="freel-btn"
            aria-label="Previous photo"
            onClick={() => step(-1)}
          >
            <ChevronLeft size={18} strokeWidth={2} aria-hidden />
          </button>
          <button
            type="button"
            className="freel-btn"
            aria-label="Next photo"
            onClick={() => step(1)}
          >
            <ChevronRight size={18} strokeWidth={2} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

export default FocusReel;
