"use client";

import { useEffect, useState } from "react";
import type { BjorkTone } from "./palette";

export function useBjorkTone(explicit?: BjorkTone): BjorkTone {
  const [detected, setDetected] = useState<BjorkTone>("light");

  useEffect(() => {
    if (explicit) return;

    const resolve = () => {
      const attr = document.documentElement.getAttribute("data-theme");
      if (attr === "dark" || attr === "light") {
        setDetected(attr);
        return;
      }
      const prefersDark = window.matchMedia(
        "(prefers-color-scheme: dark)"
      ).matches;
      setDetected(prefersDark ? "dark" : "light");
    };

    resolve();

    const mo = new MutationObserver(resolve);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", resolve);

    return () => {
      mo.disconnect();
      mq.removeEventListener("change", resolve);
    };
  }, [explicit]);

  return explicit ?? detected;
}
