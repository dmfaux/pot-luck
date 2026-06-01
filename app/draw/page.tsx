"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAdmin } from "@/components/AdminContext";
import { DrawReveal } from "@/components/DrawReveal";
import { DrawCeremony } from "@/components/DrawCeremony";
import { EmptyState, Skeleton, Spinner } from "@/components/ui";
import { errorMessage, groupColor, POT_LABELS } from "@/lib/ui";

export default function DrawPage() {
  const draw = useQuery(api.draw.get);
  const teams = useQuery(api.teams.list);
  const { isAdmin, password } = useAdmin();
  const runDraw = useMutation(api.draw.run);
  const resetDraw = useMutation(api.draw.reset);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ceremonyOpen, setCeremonyOpen] = useState(false);

  async function handleRun() {
    if (!password) return;
    setError(null);
    setBusy(true);
    try {
      await runDraw({ password });
      // Raise the curtain the instant the draw lands.
      setCeremonyOpen(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    if (!password) return;
    if (!window.confirm("Reset the draw? This clears every team assignment.")) return;
    setError(null);
    setBusy(true);
    try {
      await resetDraw({ password });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl tracking-wide">The Draw</h1>
        <p className="text-sm text-white/50">
          48 teams, four pots, dealt fairly to every player.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-spoon/40 bg-spoon/10 px-3 py-2 text-sm text-spoon">
          {error}
        </div>
      ) : null}

      {draw === undefined ? (
        <Skeleton className="h-48 w-full" />
      ) : draw.locked ? (
        <>
          <SealedBanner
            count={draw.assignments.length}
            playerCount={draw.playerCount}
            completedAt={draw.completedAt}
            isAdmin={isAdmin}
            busy={busy}
            onReplay={() => setCeremonyOpen(true)}
            onReset={handleReset}
          />
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-white/40">
              The team sheet
            </h3>
            <DrawReveal assignments={draw.assignments} />
          </div>
        </>
      ) : (
        <PreDraw
          playerCount={draw.playerCount}
          teamCount={draw.teamCount}
          teams={teams ?? []}
          isAdmin={isAdmin}
          busy={busy}
          onRun={handleRun}
        />
      )}

      {draw?.locked ? (
        <DrawCeremony
          assignments={draw.assignments}
          open={ceremonyOpen}
          onClose={() => setCeremonyOpen(false)}
        />
      ) : null}
    </div>
  );
}

function SealedBanner({
  count,
  playerCount,
  completedAt,
  isAdmin,
  busy,
  onReplay,
  onReset,
}: {
  count: number;
  playerCount: number;
  completedAt: number | null;
  isAdmin: boolean;
  busy: boolean;
  onReplay: () => void;
  onReset: () => void;
}) {
  return (
    <div
      className="card relative overflow-hidden p-4"
      style={{
        background:
          "linear-gradient(110deg, rgba(255,210,74,0.16), rgba(18,26,46,0.7) 52%)",
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.32em] text-gold/80">
            Official · sealed
          </div>
          <h2 className="font-display text-2xl tracking-wide">🏆 The draw is in</h2>
          <p className="text-xs text-white/50">
            {count} teams dealt to {playerCount}{" "}
            {playerCount === 1 ? "manager" : "managers"}
            {completedAt
              ? ` · ${new Date(completedAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                })}`
              : ""}
          </p>
        </div>
        <button
          onClick={onReplay}
          className="rounded-full bg-gold px-4 py-2 text-sm font-semibold text-pitch-900 shadow-[0_0_22px_-6px_rgba(255,210,74,0.8)] transition active:scale-95"
        >
          ▶ Replay the ceremony
        </button>
        {isAdmin ? (
          <button
            onClick={onReset}
            disabled={busy}
            className="rounded-full border border-spoon/40 bg-spoon/10 px-4 py-2 text-sm font-medium text-spoon transition active:scale-95 disabled:opacity-50"
          >
            {busy ? <Spinner /> : "Reset draw"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

type TeamRow = { _id: string; name: string; code: string; flag: string; group: string; pot: number };

function PreDraw({
  playerCount,
  teamCount,
  teams,
  isAdmin,
  busy,
  onRun,
}: {
  playerCount: number;
  teamCount: number;
  teams: TeamRow[];
  isAdmin: boolean;
  busy: boolean;
  onRun: () => void;
}) {
  if (teamCount === 0) {
    return (
      <EmptyState icon="🌱" title="Teams not seeded yet">
        Run <code className="rounded bg-black/30 px-1">npm run seed</code> to load
        the 48 World Cup teams, then come back.
      </EmptyState>
    );
  }

  const ready = playerCount > 0;

  return (
    <div className="space-y-4">
      {/* The marquee: a stage waiting for the lights to come up. */}
      <div className="card stage relative overflow-hidden p-7 text-center">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ boxShadow: "inset 0 0 120px 30px rgba(0,0,0,0.6)" }}
          aria-hidden
        />
        <div className="relative">
          <div className="text-5xl" style={{ filter: "drop-shadow(0 0 24px rgba(255,210,74,0.5))" }}>
            🏆
          </div>
          <div className="mt-3 text-[10px] font-semibold uppercase tracking-[0.42em] text-white/40">
            Tonight on the big stage
          </div>
          <h2 className="marquee-gold mt-1 font-display text-[clamp(2.4rem,12vw,3.5rem)] leading-[0.92] tracking-wide">
            THE FINAL DRAW
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm text-white/60">
            {ready
              ? `${teamCount} nations, four pots, dealt live to ${playerCount} ${
                  playerCount === 1 ? "manager" : "managers"
                } — each one revealed on stage. This locks the result.`
              : "Add managers first — an admin can do this on the Admin page — then the ceremony can begin."}
          </p>
          {isAdmin ? (
            <button
              onClick={onRun}
              disabled={busy || !ready}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-lime px-7 py-3.5 font-display text-lg tracking-wide text-pitch-900 shadow-glow transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? (
                <Spinner className="border-pitch-900/40 border-t-pitch-900" />
              ) : (
                "🎬 BEGIN THE DRAW"
              )}
            </button>
          ) : (
            <p className="mt-5 text-sm text-white/40">
              The ceremony awaits an admin.{" "}
              <Link href="/admin" className="text-lime underline">
                Admin login
              </Link>
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-widest text-white/40">
          The four pots
        </h3>
        {[1, 2, 3, 4].map((pot) => (
          <div key={pot} className="card p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-white/50">
              <span aria-hidden>🥣</span>
              {POT_LABELS[pot]}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {teams
                .filter((t) => t.pot === pot)
                .map((t) => (
                  <span
                    key={t._id}
                    className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs"
                    style={{ backgroundColor: `${groupColor(t.group)}14` }}
                    title={`${t.name} · Group ${t.group}`}
                  >
                    <span className="text-sm">{t.flag}</span>
                    {t.code}
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
