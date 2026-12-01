"use client";

import React from "react";
import { BRANDS } from "@/data/data";

export default function BrandMarquee() {
  const toCareerAsset = (path: string) =>
    path.startsWith("/careers") ? path : `/careers${path.startsWith("/") ? path : `/${path}`}`;

  return (
    <section className="alioth-page-nav brands-section" aria-labelledby="brands-h">
      <div className="wrap">
        <p className="kicker" id="brands-h">
          Brands our team has made things for
        </p>
      </div>

      <div className="page-title gapissue">
        <div className="js-marquee-wrapper">
          <div className="js-marquee">
            {BRANDS.map((b, idx) => {
              const darkLogo = b.logo.replace("/images/brands/", "/images/brands/dark/");
              return (
                <div key={`brand-${idx}`} className="a-client">
                  <a
                    href="#."
                    className="a1"
                    onClick={(e) => e.preventDefault()}
                    title={b.name}
                  >
                    <img
                      alt={b.name}
                      src={toCareerAsset(b.logo)}
                      className="brand-logo light-mode-logo"
                      loading="eager"
                      decoding="async"
                    />
                    <img
                      alt={b.name}
                      src={toCareerAsset(darkLogo)}
                      className="brand-logo dark-mode-logo"
                      aria-hidden="true"
                      loading="eager"
                      decoding="async"
                    />
                  </a>
                </div>
              );
            })}
          </div>

          <div className="js-marquee" aria-hidden="true">
            {BRANDS.map((b, idx) => {
              const darkLogo = b.logo.replace("/images/brands/", "/images/brands/dark/");
              return (
                <div key={`brand-dup-${idx}`} className="a-client">
                  <a
                    href="#."
                    className="a1"
                    tabIndex={-1}
                    onClick={(e) => e.preventDefault()}
                  >
                    <img
                      alt=""
                      src={toCareerAsset(b.logo)}
                      className="brand-logo light-mode-logo"
                      loading="eager"
                      decoding="async"
                    />
                    <img
                      alt=""
                      src={toCareerAsset(darkLogo)}
                      className="brand-logo dark-mode-logo"
                      aria-hidden="true"
                      loading="eager"
                      decoding="async"
                    />
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
