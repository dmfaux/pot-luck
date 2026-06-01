"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/AdminContext";
import { EmptyState, Skeleton, Spinner } from "@/components/ui";
import { cn, errorMessage, groupColor } from "@/lib/ui";

type KnockoutData = FunctionReturnType<typeof api.results.knockout>;
type Round = KnockoutData["rounds"][number];
type Match = Round["matches"][number];
type PickerTeam = KnockoutData["teams"][number];

export default function KnockoutPage() {
  const data = useQuery(api.results.knockout);
  const { isAdmin, password } = useAdmin();
  const addMatch = useMutation(api.results.addKnockoutMatch);
  const [error, setError] = useState<string | null>(null);
  const [addingRound, setAddingRound] = useState<string | null>(null);

  async function add(round: string) {
    if (!password) return;
    setError(null);
    setAddingRound(round);
    try {
      await addMatch({ round, password });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setAddingRound(null);
    }
  }

  if (data === undefined) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-3xl tracking-wide">Knockout</h1>
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const totalMatches = data.rounds.reduce((n, r) => n + r.matches.length, 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl tracking-wide">Knockout</h1>
        <p className="text-sm text-white/50">
          {isAdmin
            ? "Add the fixtures for each round and record who advances."
            : "The road to the final."}
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-spoon/40 bg-spoon/10 px-3 py-2 text-sm text-spoon">
          {error}
        </div>
      ) : null}

      {!isAdmin && totalMatches === 0 ? (
        <EmptyState icon="🏟️" title="The knockouts await">
          Once the group stage wraps up, an admin will add the Round of 32 here.
        </EmptyState>
      ) : (
        data.rounds.map((round) => {
          if (!isAdmin && round.matches.length === 0) return null;
          return (
            <section key={round.round} className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl tracking-wide">{round.label}</h2>
                {isAdmin ? (
                  <button
                    onClick={() => add(round.round)}
                    disabled={addingRound === round.round}
                    className="rounded-full border border-lime/40 bg-lime/10 px-3 py-1 text-xs font-semibold text-lime active:scale-95"
                  >
                    {addingRound === round.round ? <Spinner className="h-3 w-3" /> : "+ Fixture"}
                  </button>
                ) : null}
              </div>
              {round.matches.length === 0 ? (
                <p className="text-xs text-white/30">No fixtures yet.</p>
              ) : (
                round.matches.map((m) =>
                  isAdmin ? (
                    <KnockoutMatchEditor key={m._id} match={m} teams={data.teams} password={password!} />
                  ) : (
                    <KnockoutMatchView key={m._id} match={m} />
                  ),
                )
              )}
            </section>
          );
        })
      )}
    </div>
  );
}

function teamLabel(t: PickerTeam) {
  return `${t.flag} ${t.name} (${t.group})`;
}

function KnockoutMatchView({ match }: { match: Match }) {
  const aWon = match.winnerId && match.teamA && match.winnerId === match.teamA._id;
  const bWon = match.winnerId && match.teamB && match.winnerId === match.teamB._id;
  const hasScore = match.scoreA !== null && match.scoreB !== null;
  return (
    <div className="card p-3">
      {match.label ? <div className="mb-1 text-[11px] text-white/40">{match.label}</div> : null}
      <div className="flex items-center gap-2">
        <TeamSide team={match.teamA} won={!!aWon} align="left" />
        <div className="shrink-0 text-center">
          <div className="min-w-[3.5rem] rounded-md bg-white/10 px-2 py-0.5 font-display tabular">
            {hasScore ? `${match.scoreA} – ${match.scoreB}` : "vs"}
          </div>
          {match.winnerId && hasScore && match.scoreA === match.scoreB ? (
            <div className="text-[9px] text-white/40">pens</div>
          ) : null}
        </div>
        <TeamSide team={match.teamB} won={!!bWon} align="right" />
      </div>
    </div>
  );
}

function TeamSide({
  team,
  won,
  align,
}: {
  team: Match["teamA"];
  won: boolean;
  align: "left" | "right";
}) {
  if (!team) {
    return (
      <div className={cn("flex-1 text-sm text-white/30", align === "right" ? "text-right" : "")}>
        TBD
      </div>
    );
  }
  return (
    <Link
      href={`/teams/${team._id}`}
      className={cn(
        "flex min-w-0 flex-1 items-center gap-1.5",
        align === "right" && "flex-row-reverse text-right",
      )}
    >
      <span className="text-lg">{team.flag}</span>
      <span className={cn("truncate text-sm", won ? "font-bold text-lime" : "font-medium")}>
        {team.name}
        {won ? " ✓" : ""}
      </span>
    </Link>
  );
}

function KnockoutMatchEditor({
  match,
  teams,
  password,
}: {
  match: Match;
  teams: PickerTeam[];
  password: string;
}) {
  const update = useMutation(api.results.updateKnockoutMatch);
  const remove = useMutation(api.results.deleteKnockoutMatch);

  const [teamAId, setTeamAId] = useState<string>(match.teamA?._id ?? "");
  const [teamBId, setTeamBId] = useState<string>(match.teamB?._id ?? "");
  const [scoreA, setScoreA] = useState<string>(match.scoreA?.toString() ?? "");
  const [scoreB, setScoreB] = useState<string>(match.scoreB?.toString() ?? "");
  const [winner, setWinner] = useState<string>(match.winnerId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    setBusy(true);
    const sa = scoreA === "" ? null : Number(scoreA);
    const sb = scoreB === "" ? null : Number(scoreB);
    // Keep the winner valid if a team was changed.
    const validWinner = winner === teamAId || winner === teamBId ? winner : "";
    if (validWinner !== winner) setWinner(validWinner);
    try {
      await update({
        matchId: match._id,
        teamAId: (teamAId || null) as Id<"teams"> | null,
        teamBId: (teamBId || null) as Id<"teams"> | null,
        scoreA: sa,
        scoreB: sb,
        winnerId: (validWinner || null) as Id<"teams"> | null,
        played: sa !== null && sb !== null,
        password,
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function del() {
    if (!window.confirm("Delete this fixture?")) return;
    setBusy(true);
    try {
      await remove({ matchId: match._id, password });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  const selectCls =
    "w-full rounded-md border border-white/15 bg-pitch-800 px-2 py-1.5 text-sm outline-none focus:border-lime";

  return (
    <div className="card space-y-2 p-3">
      <TeamSelect value={teamAId} onChange={setTeamAId} teams={teams} className={selectCls} label="Home team" />
      <div className="flex items-center justify-center gap-2">
        <input
          inputMode="numeric"
          value={scoreA}
          onChange={(e) => setScoreA(e.target.value.replace(/[^0-9]/g, ""))}
          placeholder="–"
          className="h-9 w-12 rounded-md border border-white/15 bg-pitch-800 text-center font-display tabular outline-none focus:border-lime"
          aria-label="Home score"
        />
        <span className="text-white/30">–</span>
        <input
          inputMode="numeric"
          value={scoreB}
          onChange={(e) => setScoreB(e.target.value.replace(/[^0-9]/g, ""))}
          placeholder="–"
          className="h-9 w-12 rounded-md border border-white/15 bg-pitch-800 text-center font-display tabular outline-none focus:border-lime"
          aria-label="Away score"
        />
      </div>
      <TeamSelect value={teamBId} onChange={setTeamBId} teams={teams} className={selectCls} label="Away team" />

      {/* Winner (advances) — allowed even when the score is level. */}
      <div className="flex items-center gap-1 rounded-lg bg-black/20 p-1 text-xs">
        <span className="px-1.5 text-white/40">Advances:</span>
        <WinnerButton active={winner === ""} onClick={() => setWinner("")}>
          —
        </WinnerButton>
        <WinnerButton active={!!teamAId && winner === teamAId} disabled={!teamAId} onClick={() => setWinner(teamAId)}>
          {teamForId(teams, teamAId)?.code ?? "Home"}
        </WinnerButton>
        <WinnerButton active={!!teamBId && winner === teamBId} disabled={!teamBId} onClick={() => setWinner(teamBId)}>
          {teamForId(teams, teamBId)?.code ?? "Away"}
        </WinnerButton>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={save}
          disabled={busy}
          className="rounded-md bg-lime/90 px-3 py-1.5 text-xs font-semibold text-pitch-900 active:scale-95 disabled:opacity-50"
        >
          {busy ? <Spinner className="h-3 w-3 border-pitch-900/40 border-t-pitch-900" /> : "Save fixture"}
        </button>
        <button
          onClick={del}
          disabled={busy}
          className="rounded-md border border-spoon/40 px-2 py-1.5 text-xs text-spoon active:scale-95"
        >
          Delete
        </button>
        {error ? <span className="text-xs text-spoon">{error}</span> : null}
      </div>
    </div>
  );
}

function teamForId(teams: PickerTeam[], id: string) {
  return teams.find((t) => t._id === id);
}

function WinnerButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "rounded-md px-2 py-1 font-medium transition",
        active ? "bg-lime text-pitch-900" : "text-white/70 hover:bg-white/5",
        disabled && "cursor-not-allowed opacity-30",
      )}
    >
      {children}
    </button>
  );
}

function TeamSelect({
  value,
  onChange,
  teams,
  className,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  teams: PickerTeam[];
  className: string;
  label: string;
}) {
  // Group options by group letter for easy scanning.
  const groups = [...new Set(teams.map((t) => t.group))];
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className}
      aria-label={label}
      style={{ borderColor: value ? `${groupColor(teamForId(teams, value)?.group ?? "")}66` : undefined }}
    >
      <option value="">{label} — choose…</option>
      {groups.map((g) => (
        <optgroup key={g} label={`Group ${g}`}>
          {teams
            .filter((t) => t.group === g)
            .map((t) => (
              <option key={t._id} value={t._id}>
                {teamLabel(t)}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}
