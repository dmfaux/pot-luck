"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Avatar } from "@/components/ui";
import { cn, groupColor } from "@/lib/ui";

type DrawData = FunctionReturnType<typeof api.draw.get>;
type Assignment = DrawData["assignments"][number];

/** The ceremony unfolds as a short, scripted sequence of these beats. */
type Beat =
  | { kind: "intro" }
  | { kind: "pot"; pot: number; teamsInPot: number }
  | { kind: "reveal"; a: Assignment; indexInPot: number; teamsInPot: number }
  | { kind: "finale" };

const ROMAN: Record<number, string> = { 1: "I", 2: "II", 3: "III", 4: "IV" };

// Beat durations (ms). Each reveal lingers long enough to actually read who
// drew which nation — the manager banner lands early and then holds. (Skippable.)
const HOLD = { intro: 2900, pot: 1700, reveal: 2200 } as const;

// Confetti / mote palette — the group rainbow plus the house gold & lime.
const PALETTE = [
  "#FFD24A", "#C8FF3C", "#F43F5E", "#FB923C", "#FBBF24", "#4ADE80",
  "#22D3EE", "#38BDF8", "#818CF8", "#A78BFA", "#E879F9", "#2DD4BF",
];

/**
 * THE DRAW, as an occasion. A full-screen broadcast-gala takeover that deals
 * the 48 nations out pot by pot — each one rising from the bowl as a glossy
 * draw ball, revealing its flag, and flying to the manager who drew it —
 * before a confetti finale unveils the full team sheet. Skippable throughout.
 *
 * Open/close is controlled by the parent; the sequence restarts each time
 * `open` flips true, so the same component powers both the live draw and replays.
 */
export function DrawCeremony({
  assignments,
  open,
  onClose,
}: {
  assignments: Assignment[];
  open: boolean;
  onClose: () => void;
}) {
  const { timeline, finaleIndex, playerCount } = useMemo(() => {
    const sorted = [...assignments].sort((a, b) => a.order - b.order);
    const beats: Beat[] = [{ kind: "intro" }];
    for (const pot of [1, 2, 3, 4]) {
      const inPot = sorted.filter((a) => a.pot === pot);
      if (inPot.length === 0) continue;
      beats.push({ kind: "pot", pot, teamsInPot: inPot.length });
      inPot.forEach((a, i) =>
        beats.push({ kind: "reveal", a, indexInPot: i, teamsInPot: inPot.length }),
      );
    }
    beats.push({ kind: "finale" });
    return {
      timeline: beats,
      finaleIndex: beats.length - 1,
      playerCount: new Set(sorted.map((a) => a.player._id)).size,
    };
  }, [assignments]);

  const [step, setStep] = useState(0);

  // Restart the show whenever it (re)opens.
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  // Drive the sequence forward on a timer; the finale waits for the user.
  useEffect(() => {
    if (!open) return;
    const beat = timeline[step];
    if (!beat || beat.kind === "finale") return;
    const ms = HOLD[beat.kind];
    const id = window.setTimeout(
      () => setStep((s) => Math.min(s + 1, finaleIndex)),
      ms,
    );
    return () => window.clearTimeout(id);
  }, [open, step, timeline, finaleIndex]);

  // Lock the page behind the curtain + let Escape bail out.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const beat = timeline[step] ?? { kind: "finale" as const };
  const atFinale = beat.kind === "finale";
  const currentPot =
    beat.kind === "pot" ? beat.pot : beat.kind === "reveal" ? beat.a.pot : null;

  // ── Live board state: every manager, with the teams dealt to them *so far*.
  // The reveal currently on stage is the most recent one counted, so the board
  // fills in lock-step with the ceremony.
  const sorted = useMemo(
    () => [...assignments].sort((a, b) => a.order - b.order),
    [assignments],
  );
  const allManagers = useMemo(() => groupByPlayer(assignments), [assignments]);
  const dealtCount = useMemo(() => {
    let n = 0;
    for (let i = 0; i <= step && i < timeline.length; i++) {
      if (timeline[i].kind === "reveal") n++;
    }
    return n;
  }, [step, timeline]);
  const dealtIds = useMemo(
    () => new Set(sorted.slice(0, dealtCount).map((a) => a._id)),
    [sorted, dealtCount],
  );
  const boardManagers = useMemo(
    () =>
      allManagers.map((m) => ({
        player: m.player,
        teams: m.teams.filter((t) => dealtIds.has(t._id)),
      })),
    [allManagers, dealtIds],
  );
  const activePlayerId = beat.kind === "reveal" ? beat.a.player._id : null;
  const activeChipId = beat.kind === "reveal" ? beat.a._id : null;
  const activeColor = beat.kind === "reveal" ? groupColor(beat.a.team.group) : undefined;
  const showBoard = beat.kind === "pot" || beat.kind === "reveal";

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="stage fixed inset-0 z-[60] overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          role="dialog"
          aria-modal="true"
          aria-label="The Draw ceremony"
        >
          {/* ── House lights & atmosphere ───────────────────────────── */}
          <div className="spotlight spotlight--left" aria-hidden />
          <div className="spotlight spotlight--right" aria-hidden />
          <Motes />
          {atFinale ? <Confetti /> : null}
          <div
            className="pointer-events-none absolute inset-0"
            style={{ boxShadow: "inset 0 0 220px 60px rgba(0,0,0,0.75)" }}
            aria-hidden
          />

          {/* ── Top rail: act marker + progress + skip ──────────────── */}
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div className="min-h-[1.5rem] text-[11px] font-semibold uppercase tracking-[0.28em] text-white/45">
              {atFinale ? "Full time" : currentPot ? `Pot ${ROMAN[currentPot]}` : "On air"}
            </div>
            {beat.kind === "reveal" ? (
              <PotProgress filled={beat.indexInPot + 1} total={beat.teamsInPot} pot={beat.a.pot} />
            ) : (
              <div className="flex-1" />
            )}
            <button
              onClick={atFinale ? onClose : () => setStep(finaleIndex)}
              className="shrink-0 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-white/80 backdrop-blur-sm transition hover:bg-white/10 active:scale-95"
            >
              {atFinale ? "Close ✕" : "Skip ⏭"}
            </button>
          </div>

          {/* ── Centre stage: hero reveal on top, the live board below ──── */}
          <div className="relative z-[5] flex h-full flex-col px-4 pb-3 pt-14">
            <div
              className={cn(
                "flex items-center justify-center",
                showBoard ? "min-h-0 flex-[1.05]" : "flex-1",
              )}
            >
              <AnimatePresence mode="wait">
                {beat.kind === "intro" ? (
                  <IntroAct key="intro" playerCount={playerCount} />
                ) : beat.kind === "pot" ? (
                  <PotAct key={`pot-${beat.pot}`} pot={beat.pot} count={beat.teamsInPot} />
                ) : beat.kind === "reveal" ? (
                  <RevealAct key={`reveal-${step}`} a={beat.a} />
                ) : (
                  <FinaleAct key="finale" assignments={assignments} onClose={onClose} />
                )}
              </AnimatePresence>
            </div>

            {showBoard ? (
              <LiveBoard
                players={boardManagers}
                activePlayerId={activePlayerId}
                activeChipId={activeChipId}
                activeColor={activeColor}
                dealtCount={dealtCount}
                total={sorted.length}
              />
            ) : null}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/* ── Acts ──────────────────────────────────────────────────────────────── */

function IntroAct({ playerCount }: { playerCount: number }) {
  return (
    <motion.div
      className="flex flex-col items-center text-center"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      <motion.div
        className="text-6xl"
        initial={{ y: -16, rotate: -12, opacity: 0 }}
        animate={{ y: 0, rotate: 0, opacity: 1 }}
        transition={{ delay: 0.1, type: "spring", stiffness: 200, damping: 12 }}
        style={{ filter: "drop-shadow(0 0 28px rgba(255,210,74,0.55))" }}
      >
        🏆
      </motion.div>
      <div className="mt-4 text-[11px] font-semibold uppercase tracking-[0.42em] text-white/40">
        Ladies &amp; gentlemen
      </div>
      <h2 className="marquee-gold mt-2 font-display text-[clamp(2.6rem,13vw,4.5rem)] leading-[0.92] tracking-wide">
        THE FINAL
        <br />
        DRAW
      </h2>
      <motion.p
        className="mt-4 max-w-xs text-sm text-white/55"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.55 }}
      >
        48 nations · {playerCount} {playerCount === 1 ? "manager" : "managers"} · one shot at glory.
      </motion.p>
      <motion.div
        className="mt-6 flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-lime/80"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0.4, 1] }}
        transition={{ delay: 0.9, duration: 1.6, repeat: Infinity }}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-lime" /> Pot one is up first
      </motion.div>
    </motion.div>
  );
}

function PotAct({ pot, count }: { pot: number; count: number }) {
  return (
    <motion.div
      className="flex flex-col items-center text-center"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -24 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      <motion.div
        className="text-5xl"
        initial={{ scale: 0.4, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 14 }}
        style={{ filter: "drop-shadow(0 8px 24px rgba(255,210,74,0.35))" }}
      >
        🥣
      </motion.div>
      <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.4em] text-white/40">
        The bowl opens
      </div>
      <div className="marquee-gold font-display text-[clamp(3.5rem,22vw,7rem)] leading-none tracking-wide">
        POT {ROMAN[pot]}
      </div>
      <div className="mt-2 text-sm text-white/50">
        {count} {count === 1 ? "nation awaits its manager" : "nations await their managers"}
      </div>
    </motion.div>
  );
}

function RevealAct({ a }: { a: Assignment }) {
  const color = groupColor(a.team.group);
  return (
    <motion.div
      className="flex flex-col items-center"
      initial={{ opacity: 0, y: 130, scale: 0.5, rotate: -35 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
      exit={{ opacity: 0, y: -80, scale: 0.6, transition: { duration: 0.26 } }}
      transition={{ type: "spring", stiffness: 220, damping: 18 }}
    >
      <DrawBall team={a.team} />

      <motion.div
        className="mt-4 text-center"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.16 }}
      >
        <div className="font-display text-[clamp(1.6rem,7vw,2.4rem)] leading-none tracking-wide">
          {a.team.name}
        </div>
        <div className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.32em] text-white/40">
          Group {a.team.group} · Pot {a.team.pot}
        </div>
      </motion.div>

      <motion.div
        className="mt-4 flex items-center gap-2.5 rounded-full border px-4 py-1.5 backdrop-blur-sm"
        initial={{ opacity: 0, scale: 0.8, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ delay: 0.32, type: "spring", stiffness: 300, damping: 17 }}
        style={{ borderColor: `${color}66`, backgroundColor: `${color}1f` }}
      >
        <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-white/45">
          Drawn to
        </span>
        <Avatar name={a.player.name} avatar={a.player.avatar} size={24} />
        <span className="font-display text-base tracking-wide">{a.player.name}</span>
      </motion.div>
    </motion.div>
  );
}

/**
 * The tote board: every manager listed, their flags landing in real time as the
 * draw unfolds. The manager currently receiving lights up in their team's colour
 * and is scrolled into view, the new flag pops in — so the suspense compounds as
 * the board fills toward the finale.
 */
function LiveBoard({
  players,
  activePlayerId,
  activeChipId,
  activeColor,
  dealtCount,
  total,
}: {
  players: { player: Assignment["player"]; teams: Assignment[] }[];
  activePlayerId: string | null;
  activeChipId: string | null;
  activeColor?: string;
  dealtCount: number;
  total: number;
}) {
  const activeRef = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    if (activePlayerId) {
      activeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activePlayerId, activeChipId]);

  return (
    <motion.div
      className="mt-3 flex min-h-0 flex-1 flex-col"
      initial={{ opacity: 0, y: 22 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
    >
      <div className="mb-1.5 flex items-center justify-between px-0.5">
        <span className="text-[10px] font-semibold uppercase tracking-[0.3em] text-white/40">
          The managers
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35 tabular">
          {dealtCount} / {total} drawn
        </span>
      </div>
      <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
        {players.map((m) => {
          const active = m.player._id === activePlayerId;
          return (
            <li key={m.player._id} ref={active ? activeRef : undefined}>
              <div
                className="flex items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-colors duration-300"
                style={{
                  borderColor: active ? `${activeColor}aa` : "rgba(255,255,255,0.08)",
                  backgroundColor: active ? `${activeColor}1f` : "rgba(255,255,255,0.03)",
                  boxShadow: active ? `0 0 24px -8px ${activeColor}` : "none",
                }}
              >
                <Avatar name={m.player.name} avatar={m.player.avatar} size={24} />
                <span className="w-[4.5rem] shrink-0 truncate text-sm font-semibold">
                  {m.player.name}
                </span>
                <div className="flex flex-1 flex-wrap items-center gap-1">
                  {m.teams.map((a) => {
                    const isNew = a._id === activeChipId;
                    const tc = groupColor(a.team.group);
                    return (
                      <motion.span
                        key={a._id}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 520, damping: 20 }}
                        className="grid h-6 w-6 place-items-center rounded-md text-sm leading-none"
                        style={{
                          backgroundColor: `${tc}1f`,
                          boxShadow: isNew ? `0 0 0 1.5px ${tc}, 0 0 12px -2px ${tc}` : "none",
                        }}
                        title={`${a.team.name} · Group ${a.team.group}`}
                      >
                        {a.team.flag}
                      </motion.span>
                    );
                  })}
                  {m.teams.length === 0 ? (
                    <span className="text-[10px] italic tracking-wide text-white/25">
                      awaiting…
                    </span>
                  ) : null}
                </div>
                <span className="shrink-0 font-display text-sm tabular text-white/55">
                  {m.teams.length}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </motion.div>
  );
}

function FinaleAct({
  assignments,
  onClose,
}: {
  assignments: Assignment[];
  onClose: () => void;
}) {
  const byPlayer = useMemo(() => groupByPlayer(assignments), [assignments]);

  return (
    <motion.div
      className="flex h-full w-full flex-col items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <div className="shrink-0 pt-2 text-center">
        <motion.div
          className="text-[11px] font-semibold uppercase tracking-[0.42em] text-white/40"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          And that is the draw
        </motion.div>
        <motion.h2
          className="marquee-gold mt-1 font-display text-[clamp(2.2rem,10vw,3.6rem)] leading-none tracking-wide"
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 220, damping: 14 }}
        >
          THE DRAW IS SEALED
        </motion.h2>
      </div>

      <div className="mt-5 w-full max-w-md flex-1 overflow-y-auto pb-28">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {byPlayer.map(({ player, teams }, i) => (
            <motion.div
              key={player._id}
              className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 backdrop-blur-sm"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 + i * 0.05, duration: 0.35, ease: "easeOut" }}
            >
              <div className="mb-2 flex items-center gap-2">
                <Avatar name={player.name} avatar={player.avatar} size={28} />
                <span className="truncate font-semibold">{player.name}</span>
                <span className="ml-auto text-xs text-white/40">
                  {teams.length} {teams.length === 1 ? "team" : "teams"}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {teams.map((a) => (
                  <span
                    key={a._id}
                    className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-sm"
                    style={{
                      borderColor: `${groupColor(a.team.group)}55`,
                      backgroundColor: `${groupColor(a.team.group)}14`,
                    }}
                  >
                    <span className="text-base leading-none">{a.team.flag}</span>
                    <span className="font-medium">{a.team.code}</span>
                  </span>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Curtain-call button bar. */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-[#05070e] via-[#05070e]/85 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8">
        <button
          onClick={onClose}
          className="inline-flex items-center gap-2 rounded-full bg-gold px-7 py-3 font-display text-lg tracking-wide text-pitch-900 shadow-[0_0_30px_-4px_rgba(255,210,74,0.7)] transition active:scale-95"
        >
          Take the stage →
        </button>
      </div>
    </motion.div>
  );
}

/* ── Props ─────────────────────────────────────────────────────────────── */

/** The hero of the show: a glossy lottery-style ball cradling a nation's flag. */
function DrawBall({ team }: { team: Assignment["team"] }) {
  const c = groupColor(team.group);
  return (
    <div
      className="relative"
      style={{ filter: `drop-shadow(0 22px 46px ${c}66)` }}
    >
      <div
        className="relative grid h-36 w-36 place-items-center rounded-full"
        style={{
          background: `radial-gradient(125% 125% at 32% 26%, rgba(255,255,255,0.28), ${c}40 32%, #0a0e1a 74%)`,
          boxShadow: `inset 0 -16px 36px rgba(0,0,0,0.65), inset 0 10px 24px ${c}55, 0 0 70px ${c}55`,
        }}
      >
        {/* Specular highlight + sweeping glint as it settles. */}
        <span className="absolute left-7 top-6 h-8 w-10 -rotate-12 rounded-full bg-white/45 blur-md" aria-hidden />
        <span className="ball-glint" aria-hidden />
        {/* The "number window" — here, the flag. */}
        <div
          className="relative grid h-24 w-24 place-items-center rounded-full bg-pitch-900/85 ring-1 ring-white/15"
          style={{ boxShadow: `inset 0 0 22px ${c}33` }}
        >
          <span className="text-[3.1rem] leading-none drop-shadow-lg">{team.flag}</span>
        </div>
        <span
          className="absolute -bottom-1 rounded-full bg-pitch-900/90 px-2.5 py-0.5 font-display text-sm tracking-widest ring-1 ring-white/15"
          style={{ color: c }}
        >
          {team.code}
        </span>
      </div>
    </div>
  );
}

/** Per-pot ball counter shown on the top rail during reveals. */
function PotProgress({ filled, total, pot }: { filled: number; total: number; pot: number }) {
  const c = groupColor(String.fromCharCode(64 + pot)); // tint dots with a pot hue
  return (
    <div className="flex flex-1 items-center justify-center gap-1.5" aria-hidden>
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className="h-1.5 rounded-full transition-all duration-300"
          style={{
            width: i < filled ? 14 : 6,
            backgroundColor: i < filled ? c : "rgba(255,255,255,0.18)",
            boxShadow: i === filled - 1 ? `0 0 8px ${c}` : "none",
          }}
        />
      ))}
    </div>
  );
}

function Motes() {
  // Generated after mount so the randomised positions never differ between the
  // server and client render (SSR-safe; avoids a hydration mismatch).
  const [motes, setMotes] = useState<
    { left: number; size: number; dur: number; delay: number }[]
  >([]);
  useEffect(() => {
    setMotes(
      Array.from({ length: 18 }).map(() => ({
        left: Math.random() * 100,
        size: 2 + Math.random() * 4,
        dur: 9 + Math.random() * 9,
        delay: Math.random() * 9,
      })),
    );
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {motes.map((m, i) => (
        <span
          key={i}
          className="mote"
          style={{
            left: `${m.left}%`,
            width: m.size,
            height: m.size,
            animationDuration: `${m.dur}s`,
            animationDelay: `${m.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

function Confetti() {
  // Same SSR-safe pattern as Motes — random values are only created client-side.
  const [pieces, setPieces] = useState<
    { left: number; delay: number; dur: number; w: number; h: number; color: string }[]
  >([]);
  useEffect(() => {
    setPieces(
      Array.from({ length: 90 }).map((_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.8,
        dur: 2.6 + Math.random() * 2,
        w: 5 + Math.random() * 6,
        h: 9 + Math.random() * 8,
        color: PALETTE[i % PALETTE.length],
      })),
    );
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${p.left}%`,
            width: p.w,
            height: p.h,
            backgroundColor: p.color,
            animationDuration: `${p.dur}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ── helpers ───────────────────────────────────────────────────────────── */

function groupByPlayer(assignments: Assignment[]) {
  const map = new Map<string, { player: Assignment["player"]; teams: Assignment[] }>();
  for (const a of assignments) {
    if (!map.has(a.player._id)) map.set(a.player._id, { player: a.player, teams: [] });
    map.get(a.player._id)!.teams.push(a);
  }
  for (const v of map.values()) {
    v.teams.sort((x, y) => x.pot - y.pot || x.order - y.order);
  }
  return [...map.values()].sort((a, b) => a.player.name.localeCompare(b.player.name));
}
