"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Avatar, EmptyState, MovementArrow, PointsBadge, SkeletonRows } from "@/components/ui";
import { cn } from "@/lib/ui";

const MEDALS = ["🥇", "🥈", "🥉"];

export default function LeaderboardPage() {
  const players = useQuery(api.players.list);
  const meta = useQuery(api.meta.get);

  const loading = players === undefined || meta === undefined;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl tracking-wide">Leaderboard</h1>
          <p className="text-sm text-white/50">
            {meta?.drawLocked
              ? "Live standings — updates the moment a result lands."
              : "The league table, ready for kick-off."}
          </p>
        </div>
        {meta?.goldenBootTeamId ? (
          <span className="chip border-gold/40 bg-gold/10 text-gold">👟 Golden Boot</span>
        ) : null}
      </div>

      {loading ? (
        <SkeletonRows rows={6} />
      ) : players.length === 0 ? (
        <EmptyState icon="🧑‍🤝‍🧑" title="No players yet">
          An admin can add office members on the{" "}
          <Link href="/admin" className="text-lime underline">
            Admin
          </Link>{" "}
          page to get started.
        </EmptyState>
      ) : !meta.drawLocked ? (
        <DrawPending count={players.length} names={players.map((p) => p.name)} />
      ) : (
        <>
          <BuzzTeaser />
          <Leaderboard players={players} />
        </>
      )}
    </div>
  );
}

function DrawPending({ count, names }: { count: number; names: string[] }) {
  return (
    <div className="space-y-4">
      <div className="card relative overflow-hidden p-6 text-center">
        <div className="text-4xl">🎲</div>
        <h2 className="mt-2 font-display text-2xl">The draw awaits</h2>
        <p className="mx-auto mt-1 max-w-xs text-sm text-white/60">
          {count} {count === 1 ? "player is" : "players are"} ready. Once an admin
          runs the draw, teams are dealt and the points start counting.
        </p>
        <Link
          href="/draw"
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-lime px-5 py-2.5 font-semibold text-pitch-900 shadow-glow transition active:scale-95"
        >
          Go to the Draw →
        </Link>
      </div>
      <div className="card p-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/40">
          On the team sheet
        </h3>
        <div className="flex flex-wrap gap-2">
          {names.map((n) => (
            <span key={n} className="chip">
              {n}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function BuzzTeaser() {
  return (
    <Link
      href="/buzz"
      className="card flex items-center justify-between gap-2 px-4 py-2.5 transition active:scale-[0.99]"
    >
      <span className="text-sm">
        <span aria-hidden>🔮</span> <span className="font-semibold">Buzz</span>{" "}
        <span className="text-white/50">— what&apos;s at stake &amp; the draw verdict</span>
      </span>
      <span className="text-lime">→</span>
    </Link>
  );
}

type Row = FunctionReturnType<typeof api.players.list>[number];

function Leaderboard({ players }: { players: Row[] }) {
  const maxRank = players.reduce((m, p) => Math.max(m, p.rank), 0);
  // Last place only exists once the table has separated. While everyone is tied
  // for the top (maxRank === 1, e.g. before any results land), nobody is last —
  // so don't hand the whole league a wooden spoon.
  const showSpoon = players.length > 1 && maxRank > 1;

  return (
    <ol className="space-y-2">
      {players.map((p) => {
        const isLeader = p.rank === 1;
        const isPodium = p.rank <= 3;
        const isSpoon = showSpoon && p.rank === maxRank;
        return (
          <li key={p._id}>
            <Link
              href={`/players/${p._id}`}
              className={cn(
                "card relative flex items-center gap-3 p-3 transition active:scale-[0.99]",
                isLeader && "ring-1 ring-gold/50",
                isSpoon && "ring-1 ring-spoon/40",
              )}
              style={
                isLeader
                  ? { background: "linear-gradient(100deg, rgba(255,210,74,0.14), rgba(18,26,46,0.7) 55%)" }
                  : undefined
              }
            >
              <div className="flex w-9 shrink-0 flex-col items-center">
                <span
                  className={cn(
                    "font-display text-xl leading-none tabular",
                    isLeader ? "text-gold" : "text-white/80",
                  )}
                >
                  {p.rank}
                </span>
                <MovementArrow previousRank={p.previousRank} rank={p.rank} />
              </div>

              <Avatar name={p.name} avatar={p.avatar} />

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  {isPodium ? <span aria-hidden>{MEDALS[p.rank - 1]}</span> : null}
                  <span className="truncate font-semibold">{p.name}</span>
                  {p.hasGoldenBoot ? <span title="Golden Boot bonus">👟</span> : null}
                </div>
                <div className="flex items-center gap-2 text-xs text-white/50">
                  <span>
                    {p.teamCount} {p.teamCount === 1 ? "team" : "teams"}
                  </span>
                  {isSpoon ? (
                    <span className="font-semibold text-spoon">🥄 Wooden spoon</span>
                  ) : null}
                </div>
              </div>

              <PointsBadge
                points={p.totalPoints}
                className={cn("text-2xl", isLeader ? "text-gold" : "text-lime")}
              />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
