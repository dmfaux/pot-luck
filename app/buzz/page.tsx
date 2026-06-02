"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Avatar, EmptyState, GroupBadge, PointsBadge, SkeletonRows } from "@/components/ui";
import { BuzzHelp } from "@/components/BuzzHelp";
import { cn, ordinal } from "@/lib/ui";

type PowerData = NonNullable<FunctionReturnType<typeof api.insights.powerRankings>>;
type PowerRow = PowerData["rows"][number];
type StakesData = FunctionReturnType<typeof api.insights.stakes>;
type StakeCard = StakesData["matches"][number];
type Owner = StakeCard["ownerA"];
type MoverView = StakeCard["scenarios"][number]["movers"][number];

export default function BuzzPage() {
  const meta = useQuery(api.meta.get);
  const power = useQuery(api.insights.powerRankings);
  const stakes = useQuery(api.insights.stakes);

  const loading = meta === undefined || power === undefined || stakes === undefined;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl tracking-wide">Buzz</h1>
          <p className="text-sm text-white/50">
            The draw verdict and what&apos;s riding on every fixture.
          </p>
        </div>
        <BuzzHelp />
      </div>

      {loading ? (
        <SkeletonRows rows={5} />
      ) : !meta?.drawLocked ? (
        <EmptyState icon="🔮" title="Buzz wakes up after the draw">
          Once an admin runs the{" "}
          <Link href="/draw" className="text-lime underline">
            Draw
          </Link>
          , you&apos;ll see who landed the strongest hand — and what every match
          could do to the table.
        </EmptyState>
      ) : !stakes.started ? (
        <>
          {power ? <PowerRankings data={power} /> : null}
          <div className="card p-5 text-center">
            <div className="text-3xl">🔮</div>
            <h2 className="mt-1 font-display text-xl">What&apos;s at stake</h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-white/60">
              The moment the first result lands, every fixture lights up here
              with who stands to climb — and who could slide.
            </p>
          </div>
        </>
      ) : (
        <>
          <Stakes data={stakes} />
          {power ? <PowerVerdict data={power} /> : null}
        </>
      )}
    </div>
  );
}

// ─────────────────────────── Power rankings ───────────────────────────────

function SectionHeading({ icon, title, sub }: { icon: string; title: string; sub?: string }) {
  return (
    <div>
      <h2 className="font-display text-xl tracking-wide">
        <span aria-hidden>{icon}</span> {title}
      </h2>
      {sub ? <p className="text-xs text-white/45">{sub}</p> : null}
    </div>
  );
}

function PotPips({ counts, teamCount }: { counts: Record<number, number>; teamCount: number }) {
  const ramp: Record<number, string> = { 1: "#FFD24A", 2: "#C8FF3C", 3: "#38BDF8", 4: "#94a3b8" };
  return (
    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/50">
      <span className="tabular">
        {teamCount} {teamCount === 1 ? "team" : "teams"}
      </span>
      <span className="text-white/20">·</span>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4].map((pot) => {
          const c = counts[pot] ?? 0;
          return (
            <span
              key={pot}
              className={cn(
                "inline-flex items-center gap-0.5 rounded px-1 py-0.5 tabular",
                c === 0 && "opacity-30",
              )}
              style={{ backgroundColor: `${ramp[pot]}22`, color: ramp[pot] }}
              title={`${c} from Pot ${pot}`}
            >
              <span className="font-display text-[10px] leading-none">{pot}</span>
              <span className="font-semibold leading-none">{c}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function PowerRowItem({ row, isTop, isBottom }: { row: PowerRow; isTop: boolean; isBottom: boolean }) {
  return (
    <li
      className={cn(
        "card flex items-center gap-3 p-3",
        isTop && "ring-1 ring-gold/50",
        isBottom && "ring-1 ring-spoon/30",
      )}
      style={
        isTop
          ? { background: "linear-gradient(100deg, rgba(255,210,74,0.12), rgba(18,26,46,0.7) 55%)" }
          : undefined
      }
    >
      <span className={cn("w-6 text-center font-display text-xl tabular", isTop ? "text-gold" : "text-white/70")}>
        {row.rank}
      </span>
      <Avatar name={row.name} avatar={row.avatar} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {isTop ? <span aria-hidden>👑</span> : null}
          <span className="truncate font-semibold">{row.name}</span>
          {isBottom ? <span className="text-xs text-spoon/80">underdog</span> : null}
        </div>
        <PotPips counts={row.potCounts} teamCount={row.teamCount} />
      </div>
      <PointsBadge
        points={row.index}
        suffix="pwr"
        className={cn("text-2xl", isTop ? "text-gold" : "text-lime")}
      />
    </li>
  );
}

function PowerRankings({ data, hideHeading }: { data: PowerData; hideHeading?: boolean }) {
  const { rows, highlights } = data;
  const nameById = new Map(rows.map((r) => [r.playerId, r.name]));
  const maxRank = rows.reduce((m, r) => Math.max(m, r.rank), 0);
  // Only crown a leader / tag an underdog when hands actually differ. If every
  // hand ties (e.g. an even split), nobody is the top or the bottom of the pile.
  const hasSpread = maxRank > 1;

  return (
    <section className="space-y-3">
      {hideHeading ? null : (
        <SectionHeading
          icon="🏅"
          title="The draw verdict"
          sub="Hands rated by the pots they were dealt — Pot 1 is gold, Pot 4 is grit."
        />
      )}

      {highlights.heavyweightId || highlights.underdogId ? (
        <div className="flex flex-wrap gap-2">
          {highlights.heavyweightId ? (
            <span className="chip border-gold/40 bg-gold/10 text-gold">
              🔥 Heavyweight · {nameById.get(highlights.heavyweightId) ?? ""}
            </span>
          ) : null}
          {highlights.underdogId ? (
            <span className="chip border-spoon/40 bg-spoon/10 text-spoon">
              🐶 Underdog army · {nameById.get(highlights.underdogId) ?? ""}
            </span>
          ) : null}
        </div>
      ) : null}

      <ol className="space-y-2">
        {rows.map((r) => (
          <PowerRowItem
            key={r.playerId}
            row={r}
            isTop={hasSpread && r.rank === 1}
            isBottom={hasSpread && r.rank === maxRank}
          />
        ))}
      </ol>

      <p className="text-center text-[11px] text-white/35">
        Just for fun — the draw rates the hand, the matches decide the league.
      </p>
    </section>
  );
}

/** Once the tournament is live, the verdict tucks away behind a tap. */
function PowerVerdict({ data }: { data: PowerData }) {
  return (
    <details className="card overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between p-4">
        <span className="font-display text-lg tracking-wide">
          <span aria-hidden>🏅</span> The draw verdict
        </span>
        <span className="text-xs text-white/40">how the hands rated ▾</span>
      </summary>
      <div className="border-t border-white/10 p-3">
        <PowerRankings data={data} hideHeading />
      </div>
    </details>
  );
}

// ───────────────────────────── What-if stakes ─────────────────────────────

function MoverChip({ mv }: { mv: MoverView }) {
  const up = mv.toRank < mv.fromRank;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {mv.toRank === 1 ? <span aria-hidden>👑</span> : null}
      <span className="font-medium text-white/85">{mv.name}</span>
      <span className="tabular text-white/40">
        {ordinal(mv.fromRank)}→{ordinal(mv.toRank)}
      </span>
      <span className={cn("font-semibold", up ? "text-lime" : "text-spoon")}>
        {up ? "▲" : "▼"}
        {Math.abs(mv.toRank - mv.fromRank)}
      </span>
    </span>
  );
}

function ScenarioRow({ label, movers, accent }: { label: string; movers: MoverView[]; accent?: boolean }) {
  return (
    <div className="flex items-start gap-2 border-t border-white/5 py-1.5 first:border-t-0">
      <span className={cn("w-[5.5rem] shrink-0 text-xs font-semibold", accent ? "text-gold" : "text-white/75")}>
        {label}
      </span>
      <div className="min-w-0 flex-1 text-xs">
        {movers.length === 0 ? (
          <span className="text-white/35">table holds</span>
        ) : (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {movers.map((mv) => (
              <MoverChip key={mv.playerId} mv={mv} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TeamSide({ team, owner, align = "left" }: { team: StakeCard["teamA"]; owner: Owner; align?: "left" | "right" }) {
  return (
    <div className={cn("flex min-w-0 flex-1 items-center gap-2", align === "right" && "flex-row-reverse")}>
      <span className="text-xl">{team.flag}</span>
      <div className={cn("min-w-0", align === "right" && "text-right")}>
        <div className="truncate text-sm font-semibold">{team.code}</div>
        {owner ? (
          <div className="truncate text-[11px] text-white/45">{owner.name}</div>
        ) : (
          <div className="text-[11px] text-white/25">unowned</div>
        )}
      </div>
    </div>
  );
}

function StakeCardView({ card }: { card: StakeCard }) {
  const labelFor = (key: string) => {
    if (card.kind === "final") {
      return `${(key === "A" ? card.teamA : card.teamB).code} 🏆`;
    }
    if (key === "A") return `${card.teamA.code} win`;
    if (key === "B") return `${card.teamB.code} win`;
    return "Draw";
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2.5">
        {card.kind === "final" ? (
          <span className="chip border-gold/40 bg-gold/10 text-gold">Final</span>
        ) : (
          <GroupBadge group={card.group ?? ""} />
        )}
        <TeamSide team={card.teamA} owner={card.ownerA} />
        <span className="px-1 text-xs text-white/30">vs</span>
        <TeamSide team={card.teamB} owner={card.ownerB} align="right" />
      </div>
      <div className="border-t border-white/10 px-3 py-1">
        {card.scenarios.map((s) => (
          <ScenarioRow
            key={s.key}
            label={labelFor(s.key)}
            movers={s.movers}
            accent={card.kind === "final"}
          />
        ))}
      </div>
    </div>
  );
}

function Stakes({ data }: { data: StakesData }) {
  return (
    <section className="space-y-3">
      <SectionHeading
        icon="🔮"
        title="What's at stake"
        sub="Still-to-play fixtures that could shake the table — biggest movers first."
      />

      {data.matches.length === 0 ? (
        <div className="card p-4 text-center text-sm text-white/60">
          The table&apos;s settled for now — no upcoming fixture changes the
          order. A few more results and the drama returns.
        </div>
      ) : (
        <div className="space-y-2">
          {data.matches.map((m) => (
            <StakeCardView key={m.matchId} card={m} />
          ))}
        </div>
      )}

      {data.hiddenCount > 0 ? (
        <p className="text-center text-[11px] text-white/35">
          +{data.hiddenCount} more fixtures with smaller swings.
        </p>
      ) : null}
      <p className="text-center text-[11px] text-white/35">
        Projections assume a 1–0 win or 0–0 draw; real scorelines add goal
        bonuses on top.
      </p>
    </section>
  );
}
