"use client";

import React, { useMemo } from "react";
import { GALLERY } from "@/data/data";
import WorkWallHero, { WallWork } from "@/components/ui/work-wall-hero";

export default function CulturePhoto() {
  const works: WallWork[] = useMemo(() => {
    const photos = GALLERY.filter((g) => Boolean(g.src)).map((g) => ({
      src: g.src.startsWith("/careers")
        ? g.src
        : `/careers/${g.src.replace(/^\//, "")}`,
      // Each card takes the photo's own aspect ratio, so nothing is cropped.
      w: g.width ?? 4,
      h: g.height ?? 3,
      title: g.alt,
    }));
    // Two laps round the cylinder, so on very wide screens the loop's seam
    // always falls out of sight.
    return [...photos, ...photos];
  }, []);

  return (
    <section
      id="life"
      aria-labelledby="life-k"
      style={{ width: "100%", marginBottom: "-72px" }}
    >
      <div className="wrap">
        <div className="caption" style={{ marginTop: 0, marginBottom: 8 }}>
          <span id="life-k">Life at TBM</span>
        </div>
      </div>

      <WorkWallHero
        variant="wall"
        works={works}
        background="transparent"
        drift={5.5}
        height="clamp(370px, 48svh, 450px)"
        wallLabel="Team photos from life at The Brand Monk. Drag to spin."
      />
    </section>
  );
}
