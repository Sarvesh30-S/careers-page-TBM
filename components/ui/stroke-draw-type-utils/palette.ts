export type BjorkTone = "light" | "dark";

export const BJORK_PALETTE: Record<
  BjorkTone,
  {
    text: string;
    accentInk: string;
  }
> = {
  light: {
    text: "#050608",
    accentInk: "#F8A733",
  },
  dark: {
    text: "#EEEAE3",
    accentInk: "#F8A733",
  },
};
