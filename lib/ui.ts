/** Small client-side UI helpers shared across the app. */
import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/**
 * Group colours, mirroring tailwind.config.ts. Kept here as plain hex so we can
 * use them in inline styles (Tailwind's JIT can't see dynamic class names like
 * `bg-group-${g}`, so colouring 12 groups is done with style props instead).
 */
export const GROUP_COLORS: Record<string, string> = {
  A: "#F43F5E", B: "#FB923C", C: "#FBBF24", D: "#A3E635",
  E: "#4ADE80", F: "#2DD4BF", G: "#22D3EE", H: "#38BDF8",
  I: "#60A5FA", J: "#818CF8", K: "#A78BFA", L: "#E879F9",
};

export function groupColor(group: string): string {
  return GROUP_COLORS[group] ?? "#94a3b8";
}

export const POT_LABELS: Record<number, string> = {
  1: "Pot 1", 2: "Pot 2", 3: "Pot 3", 4: "Pot 4",
};

/** 1 → "1st", 2 → "2nd", etc. */
export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Turn a thrown Convex error into a clean, human message for the UI. */
export function errorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);
  const m = raw.match(/Uncaught Error:\s*(.*)/);
  const msg = (m ? m[1] : raw).split("\n")[0].trim();
  return msg || "Something went wrong.";
}

export type Movement = { dir: "up" | "down" | "same"; by: number };

/** Rank movement since the last result. previousRank 0 means "no history yet". */
export function movement(previousRank: number, rank: number): Movement {
  if (!previousRank || previousRank === rank) return { dir: "same", by: 0 };
  return previousRank > rank
    ? { dir: "up", by: previousRank - rank }
    : { dir: "down", by: rank - previousRank };
}
