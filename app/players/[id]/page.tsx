"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Avatar, EmptyState, GroupBadge, PointsBadge, Skeleton } from "@/components/ui";
import { groupColor, ordinal } from "@/lib/ui";

export default function PlayerPage() {
  const params = useParams<{ id: string }>();
  const data = useQuery(api.players.detail, { playerId: params.id as Id<"players"> });

  if (data === undefined) return <Skeleton className="h-64 w-full" />;
  if (data === null)
    return <EmptyState icon="🤷" title="Player not found">They may have been removed.</EmptyState>;

  const { player, teams, totals } = data;

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm text-white/50 hover:text-white">
        ← Leaderboard
      </Link>

      <div className="card flex items-center gap-3 p-4">
        <Avatar name={player.name} avatar={player.avatar} size={56} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-2xl tracking-wide">{player.name}</h1>
          <p className="text-sm text-white/50">
            {player.rank ? `${ordinal(player.rank)} place` : "Unranked"} ·{" "}
            {teams.length} {teams.length === 1 ? "team" : "teams"}
          </p>
        </div>
        <PointsBadge points={totals.total} className="text-3xl text-lime" />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Group" value={totals.groupPoints} />
        <StatTile label="Knockout" value={totals.knockoutPoints} />
        <StatTile label="Golden Boot" value={totals.goldenBootPoints} icon="👟" />
      </div>

      {teams.length === 0 ? (
        <EmptyState icon="🎲" title="No teams yet">
          This player will get their teams once the draw has been run.
        </EmptyState>
      ) : (
        <div className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white/40">
            Teams &amp; points
          </h2>
          {teams.map(({ team, score }) => (
            <Link
              key={team._id}
              href={`/teams/${team._id}`}
              className="card relative flex items-center gap-3 overflow-hidden p-3 active:scale-[0.99]"
              style={{ boxShadow: `inset 3px 0 0 ${groupColor(team.group)}` }}
            >
              <span className="text-2xl">{team.flag}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-semibold">{team.name}</span>
                  <GroupBadge group={team.group} className="h-4 w-4 text-[9px]" />
                </div>
                <div className="flex flex-wrap gap-x-2 text-xs text-white/50">
                  <span>
                    Group {score.groupPoints} pts ({score.groupStats.won}W-
                    {score.groupStats.drawn}D-{score.groupStats.lost}L,{" "}
                    {score.groupStats.goalsFor} GF)
                  </span>
                  {score.knockout.points > 0 ? (
                    <span className="text-white/70">
                      · {score.knockout.label} +{score.knockout.points}
                    </span>
                  ) : null}
                  {score.goldenBootPoints > 0 ? (
                    <span className="text-gold">· 👟 +{score.goldenBootPoints}</span>
                  ) : null}
                </div>
              </div>
              <PointsBadge points={score.total} className="text-xl text-white/90" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function StatTile({ label, value, icon }: { label: string; value: number; icon?: string }) {
  return (
    <div className="card p-3 text-center">
      <div className="font-display text-2xl text-lime tabular">{value}</div>
      <div className="text-[11px] text-white/50">
        {icon ? `${icon} ` : ""}
        {label}
      </div>
    </div>
  );
}
