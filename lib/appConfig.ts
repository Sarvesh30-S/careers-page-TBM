export type AppMode = "public" | "dashboard" | "both";

const rawMode = (process.env.NEXT_PUBLIC_APP_MODE || "both").toLowerCase().trim();

export const APP_MODE: AppMode =
  rawMode === "public" || rawMode === "dashboard" ? rawMode : "both";

const rawBasePath =
  process.env.NEXT_PUBLIC_BASE_PATH !== undefined
    ? process.env.NEXT_PUBLIC_BASE_PATH.trim()
    : "/careers";

export const BASE_PATH =
  rawBasePath === "/" ? "" : rawBasePath.replace(/\/+$/, "");

/** Prefix an internal route or asset path with the configured Next.js basePath. */
export function withBasePath(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (!BASE_PATH) return normalized;
  if (normalized === BASE_PATH || normalized.startsWith(`${BASE_PATH}/`)) {
    return normalized;
  }
  return `${BASE_PATH}${normalized}`;
}

export const PUBLIC_CAREERS_URL =
  process.env.NEXT_PUBLIC_PUBLIC_CAREERS_URL || "https://theboredmonkey.com/careers";
