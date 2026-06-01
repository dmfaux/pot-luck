"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/AdminContext";
import { EmptyState, SkeletonRows, Spinner } from "@/components/ui";
import { cn, errorMessage, groupColor } from "@/lib/ui";

type GroupsData = FunctionReturnType<typeof api.results.groups>;
type Group = GroupsData[number];
type Match = Group["matches"][number];
type Team = Match["teamA"];

const GROUP_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"];

export default function GroupsPage() {
  const groups = useQuery(api.results.groups);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl tracking-wide">Groups</h1>
        <p className="text-sm text-white/50">
          Tables update automatically as results are entered.
        </p>
      </div>

      {/* quick jump */}
      <div className="sticky top-[3.25rem] z-10 -mx-4 overflow-x-auto bg-pitch-900/60 px-4 py-2 backdrop-blur">
        <div className="flex gap-1.5">
          {GROUP_LETTERS.map((g) => (
            <a
              key={g}
              href={`#group-${g}`}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-display text-sm"
              style={{ backgroundColor: `${groupColor(g)}22`, color: groupColor(g) }}
            >
              {g}
            </a>
          ))}
        </div>
      </div>

      {groups === undefined ? (
        <SkeletonRows rows={4} />
      ) : groups.length === 0 ? (
        <EmptyState icon="🌱" title="No groups yet">
          Seed the teams with <code className="rounded bg-black/30 px-1">npm run seed</code>.
        </EmptyState>
      ) : (
        groups.map((group) => <GroupCard key={group.group} group={group} />)
      )}
    </div>
  );
}

function GroupCard({ group }: { group: Group }) {
  const color = groupColor(group.group);
  return (
    <section id={`group-${group.group}`} className="card scroll-mt-28 overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2" style={{ backgroundColor: `${color}1a` }}>
        <span
          className="flex h-7 w-7 items-center justify-center rounded-md font-display"
          style={{ backgroundColor: `${color}33`, color }}
        >
          {group.group}
        </span>
        <h2 className="font-display text-lg tracking-wide">Group {group.group}</h2>
      </div>

      {/* Standings table */}
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[10px] uppercase tracking-wider text-white/40">
            <th className="py-1 pl-3 text-left font-medium">#</th>
            <th className="py-1 text-left font-medium">Team</th>
            <th className="w-6 text-center font-medium">P</th>
            <th className="w-6 text-center font-medium">W</th>
            <th className="w-6 text-center font-medium">D</th>
            <th className="w-6 text-center font-medium">L</th>
            <th className="w-8 text-center font-medium">GD</th>
            <th className="w-8 pr-3 text-center font-medium">Pts</th>
          </tr>
        </thead>
        <tbody>
          {group.table.map((row) => (
            <tr
              key={row.teamId}
              className="border-t border-white/5"
              style={
                row.rank <= 2
                  ? { boxShadow: `inset 3px 0 0 ${color}` }
                  : row.rank === 3
                    ? { boxShadow: `inset 3px 0 0 ${color}55` }
                    : undefined
              }
            >
              <td className="py-1.5 pl-3 text-white/40 tabular">{row.rank}</td>
              <td className="py-1.5">
                <Link href={`/teams/${row.teamId}`} className="flex items-center gap-1.5">
                  <span className="text-base">{row.team.flag}</span>
                  <span className="font-medium">{row.team.code}</span>
                </Link>
              </td>
              <td className="text-center text-white/60 tabular">{row.played}</td>
              <td className="text-center text-white/60 tabular">{row.won}</td>
              <td className="text-center text-white/60 tabular">{row.drawn}</td>
              <td className="text-center text-white/60 tabular">{row.lost}</td>
              <td className="text-center text-white/60 tabular">
                {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
              </td>
              <td className="pr-3 text-center font-display tabular">{row.tablePoints}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Fixtures */}
      <div className="border-t border-white/10 p-3">
        <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-white/40">
          Fixtures
        </h3>
        <div className="space-y-1.5">
          {group.matches.map((m) => (
            <FixtureRow key={m._id} match={m} />
          ))}
        </div>
      </div>
    </section>
  );
}

function TeamTag({ team, align = "left" }: { team: Team; align?: "left" | "right" }) {
  return (
    <Link
      href={`/teams/${team._id}`}
      className={cn(
        "flex min-w-0 items-center gap-1.5",
        align === "right" && "flex-row-reverse",
      )}
    >
      <span className="text-base">{team.flag}</span>
      <span className="truncate text-sm font-medium">{team.code}</span>
    </Link>
  );
}

function FixtureRow({ match }: { match: Match }) {
  const { isAdmin, password } = useAdmin();
  const setScore = useMutation(api.results.setGroupScore);
  const clearScore = useMutation(api.results.clearGroupScore);

  const [a, setA] = useState(match.scoreA ?? "");
  const [b, setB] = useState(match.scoreB ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!password) return;
    const sa = Number(a);
    const sb = Number(b);
    if (a === "" || b === "" || Number.isNaN(sa) || Number.isNaN(sb)) {
      setError("Enter both scores.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await setScore({ matchId: match._id, scoreA: sa, scoreB: sb, password });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    if (!password) return;
    setBusy(true);
    try {
      await clearScore({ matchId: match._id, password });
      setA("");
      setB("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <TeamTag team={match.teamA} />
        </div>
        <span
          className={cn(
            "min-w-[3.25rem] rounded-md px-2 py-0.5 text-center font-display tabular",
            match.played ? "bg-white/10" : "text-white/30",
          )}
        >
          {match.played ? `${match.scoreA} – ${match.scoreB}` : "vs"}
        </span>
        <div className="flex flex-1 justify-end">
          <TeamTag team={match.teamB} align="right" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <div className="flex-1">
          <TeamTag team={match.teamA} />
        </div>
        <input
          inputMode="numeric"
          value={a}
          onChange={(e) => setA(e.target.value.replace(/[^0-9]/g, ""))}
          className="h-8 w-9 rounded-md border border-white/15 bg-pitch-800 text-center font-display tabular outline-none focus:border-lime"
          aria-label={`${match.teamA.name} goals`}
        />
        <span className="text-white/30">–</span>
        <input
          inputMode="numeric"
          value={b}
          onChange={(e) => setB(e.target.value.replace(/[^0-9]/g, ""))}
          className="h-8 w-9 rounded-md border border-white/15 bg-pitch-800 text-center font-display tabular outline-none focus:border-lime"
          aria-label={`${match.teamB.name} goals`}
        />
        <div className="flex flex-1 items-center justify-end gap-1">
          <span className="truncate text-sm font-medium">{match.teamB.code}</span>
          <span className="text-base">{match.teamB.flag}</span>
        </div>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <button
          onClick={save}
          disabled={busy}
          className="rounded-md bg-lime/90 px-3 py-1 text-xs font-semibold text-pitch-900 active:scale-95 disabled:opacity-50"
        >
          {busy ? <Spinner className="h-3 w-3 border-pitch-900/40 border-t-pitch-900" /> : "Save"}
        </button>
        {match.played ? (
          <button
            onClick={clear}
            disabled={busy}
            className="rounded-md border border-white/15 px-2 py-1 text-xs text-white/60 active:scale-95"
          >
            Clear
          </button>
        ) : null}
        {error ? <span className="text-xs text-spoon">{error}</span> : null}
      </div>
    </div>
  );
}
