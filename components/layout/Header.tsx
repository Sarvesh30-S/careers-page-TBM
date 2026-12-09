"use client";

import React from "react";
import Link from "next/link";
import { TextReveal } from "@/components/ui/cascade-text";
import { withBasePath } from "@/lib/appConfig";

const NAV_ITEMS = [
  { href: "#top", label: "Careers" },
  { href: "#life", label: "TBM Tribe" },
  { href: "#think", label: "How we think" },
  { href: "#values", label: "Our core values" },
  { href: "#roles", label: "Open roles", className: "nav-roles" },
  { href: "#contact", label: "Contact us" },
];

export default function Header() {
  return (
    <header className="nav">
      <div className="wrap">
        <a href="https://theboredmonkey.com/#" aria-label="TheBoredMonkey home">
          {/* Authentic dual-theme logo elements */}
          <img
            className="logo logo-light"
            src={withBasePath("/assets/logo-light.png")}
            alt="TheBoredMonkey"
            width={137}
            height={24}
          />
          <img
            className="logo logo-dark"
            src={withBasePath("/assets/logo-dark.png")}
            alt="TheBoredMonkey"
            width={137}
            height={24}
          />
        </a>

        <nav aria-label="Main">
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.href} className={item.className}>
                <TextReveal
                  as={Link}
                  href={item.href}
                  text={item.label}
                  fontSize="15px"
                  color="var(--muted)"
                  hoverColor="var(--ink)"
                  staggerDelay={20}
                  duration={220}
                  style={{ padding: "2px 0", lineHeight: 1.2 }}
                />
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
