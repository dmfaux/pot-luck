"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Avatar, Spinner } from "@/components/ui";
import { EmojiPicker } from "@/components/EmojiPicker";
import { usePlayer } from "@/components/usePlayer";
import { cn, errorMessage } from "@/lib/ui";

type Row = FunctionReturnType<typeof api.players.list>[number];

/**
 * The pre-draw home screen: sign up (no password) until the draw is made.
 * Signing up stores your nickname in this browser so we can greet you and,
 * after the draw, mark your row on the leaderboard.
 */
export function JoinLeague({ players }: { players: Row[] }) {
  const { nick, playerId, ready, save, clear } = usePlayer();
  const signUp = useMutation(api.players.signUp);

  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Are we really on the team sheet? Trust the roster, not just localStorage —
  // an admin may have removed us, or this could be a stale id.
  const me = players.find((p) => p._id === playerId) ?? null;

  // Forget a stale signup so the form comes back instead of a false "you're in".
  useEffect(() => {
    if (ready && nick && !me) clear();
  }, [ready, nick, me, clear]);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setBusy(true);
    try {
      const id = await signUp({ name, avatar: emoji ?? undefined });
      save(name.trim(), id);
      setName("");
      setEmoji(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const count = players.length;

  return (
    <div className="space-y-4">
      {ready && me ? (
        <div className="card relative overflow-hidden p-6 text-center">
          <div className="text-4xl">🎉</div>
          <h2 className="mt-2 font-display text-2xl">You&apos;re on the team sheet</h2>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-lime/30 bg-lime/10 px-3 py-1.5">
            <Avatar name={me.name} avatar={me.avatar} size={28} />
            <span className="font-semibold text-lime">{me.name}</span>
          </div>
          <p className="mx-auto mt-3 max-w-xs text-sm text-white/60">
            Sit tight — once an admin runs the draw, teams are dealt and the
            points start counting.
          </p>
          <button
            onClick={clear}
            className="mt-3 text-xs text-white/40 underline underline-offset-2 active:scale-95"
          >
            Not you? Sign up again
          </button>
        </div>
      ) : (
        <form onSubmit={join} className="card relative overflow-hidden p-6">
          {/* A lime wash bleeding down from the top edge — the floodlit glow. */}
          <div
            className="pointer-events-none absolute inset-x-0 -top-px h-24 opacity-60"
            style={{
              background:
                "radial-gradient(60% 100% at 50% 0%, rgba(200,255,60,0.12), transparent 70%)",
            }}
            aria-hidden
          />

          <div className="relative text-center">
            <div
              className={cn(
                "mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-pitch-500 to-pitch-700 text-3xl leading-none ring-1 transition",
                emoji ? "shadow-glow ring-lime/50" : "ring-white/10",
              )}
            >
              <span aria-hidden>{emoji ?? "🎲"}</span>
            </div>
            <h2 className="mt-3 font-display text-2xl tracking-wide">Join the league</h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-white/60">
              No password, no fuss — add your name and a badge to claim your
              spot before the draw is made.
            </p>
          </div>

          <div className="relative mt-5 space-y-4 text-left">
            <div>
              <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.28em] text-white/40">
                Pick your badge
              </label>
              <EmojiPicker value={emoji} onChange={setEmoji} />
            </div>

            <div>
              <label
                htmlFor="join-name"
                className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.28em] text-white/40"
              >
                Your name
              </label>
              <input
                id="join-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={24}
                autoComplete="name"
                className="h-12 w-full rounded-xl border border-white/15 bg-pitch-800 px-4 outline-none transition focus:border-lime focus:ring-2 focus:ring-lime/20"
              />
            </div>

            {error ? <p className="text-sm text-spoon">{error}</p> : null}

            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-lime font-display text-lg tracking-wide text-pitch-900 shadow-glow transition active:scale-[0.98] disabled:opacity-40"
            >
              {busy ? (
                <Spinner className="border-pitch-900/40 border-t-pitch-900" />
              ) : (
                "Join the league →"
              )}
            </button>
          </div>
        </form>
      )}

      <div className="card p-4">
        <h3 className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-white/40">
          <span>On the team sheet</span>
          <span>{count} {count === 1 ? "player" : "players"}</span>
        </h3>
        {count === 0 ? (
          <p className="text-sm text-white/40">
            Nobody yet — be the first to join above.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {players.map((p) => (
              <span
                key={p._id}
                className={
                  p._id === playerId
                    ? "chip border-lime/40 bg-lime/10 text-lime"
                    : "chip"
                }
              >
                {p.avatar ? <span className="mr-1">{p.avatar}</span> : null}
                {p.name}
                {p._id === playerId ? " · you" : ""}
              </span>
            ))}
          </div>
        )}
      </div>

      {count > 0 ? (
        <Link
          href="/draw"
          className="card flex items-center justify-between gap-2 px-4 py-3 transition active:scale-[0.99]"
        >
          <span className="text-sm">
            <span aria-hidden>🎬</span>{" "}
            <span className="font-semibold">The draw awaits</span>{" "}
            <span className="text-white/50">— teams get dealt live</span>
          </span>
          <span className="text-lime">→</span>
        </Link>
      ) : null}
    </div>
  );
}
