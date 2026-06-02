"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A plain-language "how it works" explainer for the Buzz page, shown in a modal.
 *
 * Built on the native <dialog> element via showModal(), so we get a focus trap,
 * Esc-to-close, top-layer stacking and the inert backdrop for free. React state
 * drives open/close; the dialog's own `close`/`cancel` events keep them in sync.
 */

// The pot → strength ramp, mirrored from the Buzz page so the legend matches.
const POT_RAMP: Record<number, string> = {
  1: "#FFD24A",
  2: "#C8FF3C",
  3: "#38BDF8",
  4: "#94a3b8",
};
const POT_STRENGTH: Record<number, number> = { 1: 4, 2: 3, 3: 2, 4: 1 };

function PotChip({ pot }: { pot: number }) {
  const color = POT_RAMP[pot];
  return (
    <span
      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] tabular"
      style={{ backgroundColor: `${color}22`, color }}
    >
      <span className="font-display leading-none">Pot {pot}</span>
      <span className="font-semibold leading-none">·{POT_STRENGTH[pot]}</span>
    </span>
  );
}

export function BuzzHelp() {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="chip shrink-0 border-lime/30 bg-lime/10 text-lime transition-transform active:scale-95"
        aria-haspopup="dialog"
      >
        <span aria-hidden>ℹ️</span> How it works
      </button>

      <dialog
        ref={ref}
        aria-labelledby="buzz-help-title"
        onClose={() => setOpen(false)}
        onCancel={() => setOpen(false)}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-black/55 backdrop:backdrop-blur-sm"
      >
        {/* Full-screen flex layer: a click on the empty area (not the card) closes. */}
        <div
          className="flex min-h-full items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="card animate-fade-up max-h-[85dvh] w-full max-w-sm overflow-y-auto p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 id="buzz-help-title" className="font-display text-2xl tracking-wide">
                <span aria-hidden>🔮</span> How Buzz works
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="-mr-1 -mt-1 rounded-full px-2 py-1 text-lg leading-none text-white/45 transition-colors hover:bg-white/5 hover:text-white/80"
              >
                ✕
              </button>
            </div>

            <p className="mt-1 text-sm text-white/60">
              Buzz is the fun lens on your league — bragging rights from the draw,
              and the drama riding on every game still to play.
            </p>

            {/* ── The draw verdict ─────────────────────────────────────────── */}
            <section className="mt-5 space-y-2 text-sm leading-relaxed text-white/75">
              <h3 className="font-display text-lg tracking-wide text-white">
                <span aria-hidden>🏅</span> The draw verdict
              </h3>
              <p>
                The moment the draw is done, we rate the <strong>hand</strong> each
                player was dealt — before a ball is kicked.
              </p>
              <p>
                Every team comes from one of four <strong>pots</strong>. Pot&nbsp;1
                holds the favourites (hosts &amp; top seeds); Pot&nbsp;4 holds the
                long shots. Each team is worth:
              </p>
              <div className="flex flex-wrap gap-1.5 py-0.5">
                {[1, 2, 3, 4].map((p) => (
                  <PotChip key={p} pot={p} />
                ))}
              </div>
              <p>
                Add those up and you get your{" "}
                <strong className="text-lime">Power Index</strong> (the “pwr”
                number). Higher means a stronger draw. The top hand is crowned{" "}
                <span aria-hidden>👑</span> <strong className="text-gold">Heavyweight</strong>;
                the bottom is the plucky{" "}
                <strong className="text-spoon">Underdog</strong>.
              </p>
              <p className="text-xs text-white/40">
                Just for fun — the draw rates your hand, but the matches decide the
                league.
              </p>
            </section>

            {/* ── What's at stake ──────────────────────────────────────────── */}
            <section className="mt-5 space-y-2 text-sm leading-relaxed text-white/75">
              <h3 className="font-display text-lg tracking-wide text-white">
                <span aria-hidden>🔮</span> What&apos;s at stake
              </h3>
              <p>
                Once results start landing, every fixture still to play shows what
                it could do to the table.
              </p>
              <p>
                For each game we play out every outcome — a win for either side, or
                a draw — and show who would{" "}
                <strong className="text-lime">climb ▲</strong> and who would{" "}
                <strong className="text-spoon">slip ▼</strong>, like{" "}
                <span className="whitespace-nowrap rounded bg-white/5 px-1.5 py-0.5 text-xs tabular">
                  3rd→2nd <span className="font-semibold text-lime">▲1</span>
                </span>
                . The fixtures that shake things up most are listed first.
              </p>
              <p className="text-xs text-white/40">
                We use a simple 1–0 win or 0–0 draw to keep it clear — real
                scorelines just pile goal bonuses on top, so it&apos;s the least
                that could happen.
              </p>
            </section>

            <p className="mt-5 border-t border-white/10 pt-3 text-center text-xs text-white/40">
              Nothing here changes your score — it all runs on the same rules as
              the live table.
            </p>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-4 w-full rounded-xl bg-lime py-2.5 font-display tracking-wide text-pitch-900 transition-transform active:scale-[0.98]"
            >
              Got it
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
