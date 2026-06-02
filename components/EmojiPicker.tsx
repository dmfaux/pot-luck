"use client";

import { cn } from "@/lib/ui";

/**
 * A curated set of fun avatar "badges". They're tapped from a grid rather than
 * typed, which keeps the signup tidy on mobile and stops anyone fielding a wall
 * of text where an emoji should be. Thirty fills a neat 6-wide, 5-tall block.
 */
export const AVATAR_EMOJI = [
  "⚽", "🏆", "🔥", "⚡", "🚀", "👑",
  "🦁", "🐯", "🦊", "🐺", "🦅", "🐉",
  "🦈", "🐙", "🦄", "🐸", "🦖", "🤖",
  "👽", "👾", "🎯", "🎲", "💎", "🌟",
  "🍀", "🎸", "😎", "🤠", "🥷", "🌈",
];

/** Tap-to-pick badge grid. Tapping the active badge again clears it. */
export function EmojiPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (emoji: string | null) => void;
}) {
  return (
    <div className="grid grid-cols-6 gap-1.5">
      {AVATAR_EMOJI.map((emoji) => {
        const active = emoji === value;
        return (
          <button
            key={emoji}
            type="button"
            aria-pressed={active}
            aria-label={`Pick ${emoji} as your badge`}
            onClick={() => onChange(active ? null : emoji)}
            className={cn(
              "flex aspect-square items-center justify-center rounded-xl border text-xl leading-none transition active:scale-90",
              active
                ? "scale-105 border-lime/60 bg-lime/15 shadow-glow"
                : "border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.08]",
            )}
          >
            <span aria-hidden>{emoji}</span>
          </button>
        );
      })}
    </div>
  );
}
