"use client";

import { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { Avatar, GroupBadge } from "@/components/ui";
import { groupColor } from "@/lib/ui";

type DrawData = FunctionReturnType<typeof api.draw.get>;
type Assignment = DrawData["assignments"][number];

/**
 * Animated reveal of the draw. Player cards fade in, then each team "deals"
 * into place one-by-one (ordered by pot), giving a satisfying cascade.
 * Bump `playKey` to replay the animation.
 */
export function DrawReveal({
  assignments,
  playKey = 0,
}: {
  assignments: Assignment[];
  playKey?: number;
}) {
  const byPlayer = useMemo(() => {
    const map = new Map<string, { player: Assignment["player"]; teams: Assignment[] }>();
    for (const a of assignments) {
      if (!map.has(a.player._id)) map.set(a.player._id, { player: a.player, teams: [] });
      map.get(a.player._id)!.teams.push(a);
    }
    for (const v of map.values()) {
      v.teams.sort((x, y) => x.pot - y.pot || x.order - y.order);
    }
    return [...map.values()].sort((a, b) => a.player.name.localeCompare(b.player.name));
  }, [assignments]);

  return (
    <div key={playKey} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {byPlayer.map(({ player, teams }, i) => (
        <motion.div
          key={player._id}
          className="card p-3"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.06, duration: 0.35, ease: "easeOut" }}
        >
          <div className="mb-2 flex items-center gap-2">
            <Avatar name={player.name} avatar={player.avatar} size={32} />
            <span className="truncate font-semibold">{player.name}</span>
            <span className="ml-auto text-xs text-white/40">
              {teams.length} {teams.length === 1 ? "team" : "teams"}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {teams.map((a) => (
              <motion.div
                key={a._id}
                initial={{ opacity: 0, scale: 0.4, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{
                  // Deal each team in global draw order for the cascade.
                  delay: 0.3 + a.order * 0.045,
                  type: "spring",
                  stiffness: 420,
                  damping: 24,
                }}
              >
                <Link
                  href={`/teams/${a.team._id}`}
                  className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-sm transition active:scale-95"
                  style={{
                    borderColor: `${groupColor(a.team.group)}55`,
                    backgroundColor: `${groupColor(a.team.group)}14`,
                  }}
                  title={`${a.team.name} · Group ${a.team.group} · Pot ${a.team.pot}`}
                >
                  <span className="text-base leading-none">{a.team.flag}</span>
                  <span className="font-medium">{a.team.code}</span>
                  <GroupBadge group={a.team.group} className="h-4 w-4 text-[9px]" />
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.div>
      ))}
    </div>
  );
}
