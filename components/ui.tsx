"use client";

import { cn, groupColor, movement } from "@/lib/ui";

/** Round emoji/initial avatar for a player. */
export function Avatar({
  name,
  avatar,
  size = 40,
}: {
  name: string;
  avatar?: string | null;
  size?: number;
}) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pitch-500 to-pitch-700 ring-1 ring-white/10"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {avatar ? (
        <span role="img" aria-hidden>
          {avatar}
        </span>
      ) : (
        <span className="font-display tracking-wide text-white/80">
          {initials || "?"}
        </span>
      )}
    </span>
  );
}

/** Coloured circle + group letter. */
export function GroupBadge({ group, className }: { group: string; className?: string }) {
  const color = groupColor(group);
  return (
    <span
      className={cn(
        "inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-display",
        className,
      )}
      style={{ backgroundColor: `${color}22`, color, boxShadow: `inset 0 0 0 1px ${color}55` }}
    >
      {group}
    </span>
  );
}

/** A thin left accent bar in a group's colour. */
export function GroupBar({ group }: { group: string }) {
  return (
    <span
      className="absolute inset-y-0 left-0 w-1.5 rounded-l-2xl"
      style={{ backgroundColor: groupColor(group) }}
      aria-hidden
    />
  );
}

/** ▲/▼/— rank movement indicator. */
export function MovementArrow({
  previousRank,
  rank,
}: {
  previousRank: number;
  rank: number;
}) {
  const m = movement(previousRank, rank);
  if (m.dir === "same") {
    return <span className="text-xs text-white/30" aria-label="no change">–</span>;
  }
  const up = m.dir === "up";
  return (
    <span
      className={cn("inline-flex items-center text-xs font-semibold", up ? "text-lime" : "text-spoon")}
      aria-label={up ? `up ${m.by}` : `down ${m.by}`}
    >
      {up ? "▲" : "▼"}
      {m.by}
    </span>
  );
}

/** A points value rendered as a scoreboard-style pill. */
export function PointsBadge({
  points,
  className,
  suffix = "pts",
}: {
  points: number;
  className?: string;
  suffix?: string;
}) {
  return (
    <span className={cn("font-display tabular leading-none", className)}>
      {points}
      <span className="ml-1 align-baseline text-[0.6em] font-sans font-medium text-white/50">
        {suffix}
      </span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl bg-white/5",
        "after:absolute after:inset-0 after:-translate-x-full after:animate-[shimmer_1.4s_infinite] after:bg-gradient-to-r after:from-transparent after:via-white/10 after:to-transparent",
        className,
      )}
    />
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white",
        className,
      )}
      role="status"
      aria-label="loading"
    />
  );
}

export function EmptyState({
  icon = "⚽️",
  title,
  children,
}: {
  icon?: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
      <div className="text-4xl">{icon}</div>
      <h3 className="font-display text-xl">{title}</h3>
      {children ? <p className="max-w-xs text-sm text-white/60">{children}</p> : null}
    </div>
  );
}
