import type { Metadata, Viewport } from "next";
import { Outfit, Inter } from "next/font/google";
import { CustomCursor } from "@/components/ui/CustomCursor";
import { SmoothScrollProvider } from "@/components/providers/SmoothScrollProvider";
import { APP_MODE, withBasePath } from "@/lib/appConfig";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-outfit",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Careers at TBM",
  description:
    "Curiosity gets you hired. Careers at TheBoredMonkey, Lower Parel, Mumbai.",
  formatDetection: {
    telephone: false,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Careers at TBM",
  },
  icons: {
    icon: [
      { url: withBasePath("/theboredmonkey-tbm-badge.png"), type: "image/png" },
      { url: withBasePath("/icon.png"), type: "image/png" },
    ],
    shortcut: withBasePath("/theboredmonkey-tbm-badge.png"),
    apple: withBasePath("/theboredmonkey-tbm-badge.png"),
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
  try {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
    var appMode = ${JSON.stringify(APP_MODE)};
    if (appMode === 'dashboard') {
      document.documentElement.classList.add('is-dash');
    } else if (appMode === 'both' && window.location.hash === '#dashboard') {
      document.documentElement.classList.add('is-dash');
    } else if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo(0, 0);
  } catch(e){}

  try {
    var t = new URLSearchParams(window.location.search).get('theme');
    if (t) document.documentElement.setAttribute('data-theme', t);
  } catch(e){}

  function checkMetrics() {
    try {
      var doc = document.documentElement;
      var sw = doc.scrollWidth;
      var cw = doc.clientWidth;
      var vw = window.innerWidth;
      doc.setAttribute('data-scroll-width', String(sw));
      doc.setAttribute('data-client-width', String(cw));
      doc.setAttribute('data-overflow', String(sw > cw));

      var all = document.querySelectorAll('*');
      var overflowing = [];
      for (var i = 0; i < all.length; i++) {
        var r = all[i].getBoundingClientRect();
        if (r.right > vw + 0.5) {
          overflowing.push(all[i].tagName.toLowerCase() + (all[i].className ? '.' + String(all[i].className).replace(/\\s+/g, '.') : '') + ' (right: ' + Math.round(r.right) + ' > ' + vw + ')');
        }
      }
      doc.setAttribute('data-overflowing-elements', overflowing.slice(0, 5).join('; ') || 'none');
    } catch(e){}
  }
  window.addEventListener('resize', checkMetrics);
  window.addEventListener('DOMContentLoaded', checkMetrics);
  window.addEventListener('load', checkMetrics);
})();`,
          }}
        />
      </head>
      <body>
        <SmoothScrollProvider>
          <CustomCursor />
          {children}
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
