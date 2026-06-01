"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Avatar, EmptyState, GroupBadge, PointsBadge, Skeleton } from "@/components/ui";
import { cn, groupColor, POT_LABELS } from "@/lib/ui";

export default function TeamPage() {
  const params = useParams<{ id: string }>();
  const data = useQuery(api.teams.detail, { teamId: params.id as Id<"teams"> });

  if (data === undefined) return <Skeleton className="h-64 w-full" />;
  if (data === null)
    return <EmptyState icon="🤷" title="Team not found">Check the team list on the Groups page.</EmptyState>;

  const { team, owner, table, groupMatches, knockoutMatches, score, isGoldenBoot } = data;
  const color = groupColor(team.group);

  return (
    <div className="space-y-4">
      <Link href="/groups" className="text-sm text-white/50 hover:text-white">
        ← Groups
      </Link>

      <div className="card relative overflow-hidden p-4" style={{ boxShadow: `inset 4px 0 0 ${color}` }}>
        <div className="flex items-center gap-3">
          <span className="text-5xl">{team.flag}</span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-2xl tracking-wide">{team.name}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-white/50">
              <GroupBadge group={team.group} className="h-5 w-5 text-[10px]" />
              <span>Group {team.group}</span>
              <span>· {POT_LABELS[team.pot]}</span>
              <span>· {team.code}</span>
              {isGoldenBoot ? <span className="text-gold">· 👟 Golden Boot</span> : null}
            </div>
          </div>
          <PointsBadge points={score.total} className="text-3xl text-lime" />
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-sm">
          <span className="text-white/50">Owner</span>
          {owner ? (
            <Link href={`/players/${owner._id}`} className="flex items-center gap-2 font-medium">
              <Avatar name={owner.name} avatar={owner.avatar} size={24} />
              {owner.name}
            </Link>
          ) : (
            <span className="text-white/40">Not drawn yet</span>
          )}
        </div>
      </div>

      {/* points breakdown */}
      <div className="grid grid-cols-3 gap-2">
        <div className="card p-3 text-center">
          <div className="font-display text-2xl text-lime tabular">{score.groupPoints}</div>
          <div className="text-[11px] text-white/50">Group pts</div>
        </div>
        <div className="card p-3 text-center">
          <div className="font-display text-2xl text-lime tabular">{score.knockoutPoints}</div>
          <div className="text-[11px] text-white/50">{score.knockout.label}</div>
        </div>
        <div className="card p-3 text-center">
          <div className="font-display text-2xl text-lime tabular">{score.goldenBootPoints}</div>
          <div className="text-[11px] text-white/50">👟 Boot</div>
        </div>
      </div>

      {/* group table */}
      <section className="card overflow-hidden">
        <div className="px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/40">
          Group {team.group} table
        </div>
        <table className="w-full text-sm">
          <tbody>
            {table.map((row) => {
              const isThis = row.team._id === team._id;
              return (
                <tr
                  key={row.teamId}
                  className={cn("border-t border-white/5", isThis && "bg-white/5")}
                >
                  <td className="py-1.5 pl-3 text-white/40 tabular">{row.rank}</td>
                  <td className="py-1.5">
                    <Link href={`/teams/${row.teamId}`} className="flex items-center gap-1.5">
                      <span>{row.team.flag}</span>
                      <span className={cn(isThis ? "font-bold" : "font-medium")}>{row.team.code}</span>
                    </Link>
                  </td>
                  <td className="text-center text-white/60 tabular">{row.played}</td>
                  <td className="text-center text-white/60 tabular">
                    {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                  </td>
                  <td className="pr-3 text-center font-display tabular">{row.tablePoints}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* group fixtures */}
      <section className="card p-3">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/40">
          Group fixtures
        </h2>
        <div className="space-y-1.5">
          {groupMatches.map((m) => {
            const result =
              m.played && m.goalsFor !== null && m.goalsAgainst !== null
                ? m.goalsFor > m.goalsAgainst
                  ? "W"
                  : m.goalsFor === m.goalsAgainst
                    ? "D"
                    : "L"
                : null;
            return (
              <div key={m._id} className="flex items-center gap-2 text-sm">
                <span className="text-white/40">vs</span>
                <Link href={`/teams/${m.opponent._id}`} className="flex flex-1 items-center gap-1.5">
                  <span>{m.opponent.flag}</span>
                  <span className="font-medium">{m.opponent.code}</span>
                </Link>
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-display tabular">
                  {m.played ? `${m.goalsFor} – ${m.goalsAgainst}` : "—"}
                </span>
                {result ? (
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold",
                      result === "W" && "bg-lime/20 text-lime",
                      result === "D" && "bg-white/10 text-white/60",
                      result === "L" && "bg-spoon/20 text-spoon",
                    )}
                  >
                    {result}
                  </span>
                ) : (
                  <span className="w-5" />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* knockout appearances */}
      {knockoutMatches.length > 0 ? (
        <section className="card p-3">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/40">
            Knockout run
          </h2>
          <div className="space-y-1.5">
            {knockoutMatches.map((m) => (
              <div key={m._id} className="flex items-center gap-2 text-sm">
                <span className="w-24 shrink-0 text-xs text-white/40">{m.roundLabel}</span>
                <span className="flex-1">
                  {m.opponent ? (
                    <Link href={`/teams/${m.opponent._id}`} className="flex items-center gap-1.5">
                      <span>{m.opponent.flag}</span>
                      <span className="font-medium">{m.opponent.code}</span>
                    </Link>
                  ) : (
                    <span className="text-white/30">TBD</span>
                  )}
                </span>
                {m.played && m.goalsFor !== null ? (
                  <span className="rounded-md bg-white/10 px-2 py-0.5 font-display tabular">
                    {m.goalsFor} – {m.goalsAgainst}
                  </span>
                ) : null}
                {m.won ? <span className="text-lime">✓</span> : <span className="w-3" />}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
