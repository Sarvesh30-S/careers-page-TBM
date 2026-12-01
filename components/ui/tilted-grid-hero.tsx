"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/* ── the curved row ──────────────────────────────────────────────
 * Scroll Tilted Grid turned on its side, with the tilt drawn as a curve.
 * One row of images streams from right to left around the inside of a
 * cylinder. The centre faces you flat, the ends bend toward you so each
 * end image curves along its length, and the ends fade into the page.
 * ─────────────────────────────────────────────────────────────── */

// 16 facets per tile keeps the curve smooth while keeping GPU compositor layers light.
const SLICES = 16;

// Camera distance from the screen, as a multiple of the cylinder's radius.
const CAMERA = 1.6;

function arc(bend: number) {
  return (CAMERA - 1 + Math.cos(bend)) / (2 * CAMERA * Math.sin(bend));
}

// A tile is never wider than this share of the hero, so a phone still
// shows its neighbours instead of one tile edge to edge.
const MAX_WIDTH = 55;

function measure(
  width: number,
  height: number,
  tile: number,
  aspect: number,
  gap: number,
  bend: number,
) {
  const h = Math.min(
    (tile / 100) * height,
    ((MAX_WIDTH / 100) * width) / aspect,
  );
  const radius = width * arc(bend);
  if (!(h > 0) || !(radius > 0))
    return { columns: 2, sweep: 0, unit: 0, limit: 0 };
  const deg = (rad: number) => (rad * 180) / Math.PI;
  const unit = deg(h / radius);
  const pitch = (aspect + gap / 100) * unit;
  const limit = deg(bend) + (aspect * unit) / 2;
  const columns = Math.min(60, Math.max(2, Math.ceil((2 * limit) / pitch)));
  const round = (n: number) => +n.toFixed(4);
  const sweep = round((columns * pitch) / 2);
  return {
    columns,
    sweep,
    unit: round(unit),
    limit: round(Math.min(sweep, limit)),
  };
}

export type TiltedGridImage = {
  src: string;
  alt?: string;
  objectPosition?: string;
};

export type TiltedGridHeroProps = {
  images: TiltedGridImage[];
  speed?: number;
  tileHeight?: number;
  aspectRatio?: number;
  gap?: number;
  axis?: number;
  curve?: number;
  fade?: number;
  children?: React.ReactNode;
  className?: string;
};

export function TiltedGridHero({
  images,
  speed = 4,
  tileHeight = 26,
  aspectRatio = 16 / 9,
  gap = 6,
  axis = 56,
  curve = 80,
  fade = 12,
  children,
  className,
  ...props
}: React.ComponentProps<"div"> & TiltedGridHeroProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const rootCls = `tgh-r-${id}`;
  const orbit = `tgh-o-${id}`;
  const tile = `tgh-t-${id}`;
  const bend = (Math.min(85, Math.max(5, curve)) * Math.PI) / 180;

  const [layout, setLayout] = React.useState<ReturnType<typeof measure> | null>(
    null,
  );
  const [shown, setShown] = React.useState<Record<number, number>>({});

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const next = measure(width, height, tileHeight, aspectRatio, gap, bend);
      setLayout((prev) =>
        prev?.columns === next.columns &&
        prev.sweep === next.sweep &&
        prev.unit === next.unit
          ? prev
          : next,
      );
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [tileHeight, aspectRatio, gap, bend]);

  // Fetch and decode every image up front so wrapping tiles never flash.
  React.useEffect(() => {
    for (const { src } of images) {
      const im = new Image();
      im.src = src;
      im.decode?.().catch(() => {});
    }
  }, [images]);

  const { columns, sweep, unit } =
    layout ?? measure(1200, 560, tileHeight, aspectRatio, gap, bend);

  const u = (n: number) =>
    `calc(${+n.toFixed(4)} * min(${tileHeight}cqh, ${+(
      MAX_WIDTH / aspectRatio
    ).toFixed(4)}cqw))`;

  const r = 100 * arc(bend);
  const radius = `${+r.toFixed(3)}cqw`;
  const turn = (deg: number) =>
    `translateZ(${radius}) rotateY(${+deg.toFixed(4)}deg) translateZ(-${radius})`;

  const share = aspectRatio / SLICES;
  // Where slice k sits on the arc relative to its tile's centre, in degrees.
  const offset = (k: number) => (aspectRatio / 2 - (k + 0.5) * share) * unit;

  // Visibility is keyframed per slice, not per tile. A tile spans a wide
  // arc (over 100° on a phone), so while its inner end is still on screen
  // its outer end swings round toward, and behind, the camera, where the
  // browser projects it as a huge smeared sliver across the frame. Each
  // slice is hidden the moment its inner edge passes the frame's edge
  // (`bend`), which is always off-screen, so nothing near the camera is
  // ever drawn. Opacity is deliberately never animated: opacity < 1 forces
  // a preserve-3d tile flat, making the curve snap flat and back.
  const edge = (bend * 180) / Math.PI + (share * unit) / 2;
  const span = 2 * sweep || 1;
  const pct = (n: number) => +Math.min(100, Math.max(0, n)).toFixed(4);
  const sliceCss = Array.from({ length: SLICES }, (_, k) => {
    const o = offset(k);
    const on = pct(((sweep - o - edge) / span) * 100);
    const off = pct(((sweep - o + edge) / span) * 100);
    return (
      `@keyframes ${orbit}-s${k}{` +
      `0%,${on}%,${off}%,100%{visibility:hidden}` +
      `${pct(on + 0.001)}%,${pct(off - 0.001)}%{visibility:visible}}`
    );
  }).join("");

  const css =
    `.${rootCls}{position:relative;overflow:hidden}` +
    `.${rootCls} .tgh-band{position:absolute;inset:0;transition:opacity .5s ease}` +
    `.${rootCls} .${tile}{position:absolute;will-change:transform}` +
    `.${rootCls} .tgh-slice{position:absolute;top:0;overflow:hidden;background:transparent}` +
    `.${rootCls} .tgh-slice-l{border-top-left-radius:8px;border-bottom-left-radius:8px}` +
    `.${rootCls} .tgh-slice-r{border-top-right-radius:8px;border-bottom-right-radius:8px}` +
    `.${rootCls} .tgh-slice img{position:absolute;top:0;max-width:none;object-fit:cover}` +
    `@keyframes ${orbit}{` +
    `from{transform:${turn(-sweep)}}to{transform:${turn(sweep)}}}` +
    sliceCss +
    `@media(prefers-reduced-motion:reduce){.${tile},.${rootCls} .tgh-slice{animation-play-state:paused}}`;

  const duration = columns * speed;
  const mask =
    fade > 0
      ? `linear-gradient(90deg,transparent,#000 ${fade}%,#000 ${100 - fade}%,transparent)`
      : undefined;

  return (
    <div
      ref={ref}
      className={cn(rootCls, "relative overflow-hidden", className)}
      {...props}
      style={{ containerType: "size", ...props.style }}
    >
      <style>{css}</style>

      <div
        aria-hidden
        className="tgh-band absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: layout ? 1 : 0,
          perspective: `${+(r * CAMERA).toFixed(3)}cqw`,
          perspectiveOrigin: `50% ${axis}%`,
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      >
        {Array.from({ length: columns }, (_, t) => {
          const first = columns - 1 - t;
          const img = images[(shown[t] ?? first) % Math.max(images.length, 1)];

          return (
            <div
              key={`${columns}-${sweep}-${t}`}
              className={cn(tile, "absolute")}
              style={{
                left: `calc(50% - ${u(aspectRatio / 2)})`,
                top: `calc(${axis}% - ${u(0.5)})`,
                width: u(aspectRatio),
                height: u(1),
                transformStyle: "preserve-3d",
                animation: `${orbit} ${duration}s linear ${-t * speed}s infinite`,
              }}
              onAnimationIteration={(e) => {
                const lap = Math.round(e.elapsedTime / duration);
                setShown((prev) => {
                  const next = lap * columns + first;
                  return prev[t] === next ? prev : { ...prev, [t]: next };
                });
              }}
            >
              {Array.from({ length: SLICES }, (_, k) => {
                const isFirst = k === 0;
                const isLast = k === SLICES - 1;
                const extraLeft = isFirst ? 0 : 2;
                const extraRight = isLast ? 0 : 2;
                return (
                  <div
                    key={k}
                    className={cn(
                      "tgh-slice absolute top-0 overflow-hidden bg-muted",
                      isFirst && "tgh-slice-l rounded-l-lg",
                      isLast && "tgh-slice-r rounded-r-lg",
                    )}
                    style={{
                      left: extraLeft
                        ? `calc(${u((aspectRatio - share) / 2)} - ${extraLeft}px)`
                        : u((aspectRatio - share) / 2),
                      width:
                        extraLeft + extraRight > 0
                          ? `calc(${u(share)} + ${extraLeft + extraRight}px)`
                          : u(share),
                      height: u(1),
                      transform: turn(offset(k)),
                      // Same timing as the tile's orbit, so it stays in step.
                      animation: `${orbit}-s${k} ${duration}s linear ${-t * speed}s infinite`,
                    }}
                  >
                    {img ? (
                      <img
                        src={img.src}
                        alt={isFirst ? (img.alt ?? "") : ""}
                        draggable={false}
                        loading="eager"
                        decoding="sync"
                        className="absolute top-0 max-w-none object-cover"
                        style={{
                          left: extraLeft
                            ? `calc(${u(-k * share)} + ${extraLeft}px)`
                            : u(-k * share),
                          width: `calc(${u(aspectRatio)} + ${extraLeft + extraRight + 1}px)`,
                          height: u(1),
                          objectPosition: img.objectPosition ?? "center",
                        }}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {children}
    </div>
  );
}

export default TiltedGridHero;
