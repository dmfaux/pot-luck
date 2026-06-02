"use client";

import { useCallback, useEffect, useState } from "react";
import type { Id } from "@/convex/_generated/dataModel";

const NICK_KEY = "potluck_player_nick";
const ID_KEY = "potluck_player_id";

export interface PlayerSession {
  /** The nickname this browser signed up with, or null if it hasn't. */
  nick: string | null;
  /** The Convex player id we created at signup, used to recognise "you". */
  playerId: Id<"players"> | null;
  /** True once we've read any saved signup from localStorage. */
  ready: boolean;
  save: (nick: string, playerId: Id<"players">) => void;
  clear: () => void;
}

/**
 * Tracks this browser's signed-up identity in localStorage. There's no auth —
 * the nickname you pick is who you are, and the id lets the leaderboard mark
 * your row. Mirrors AdminContext's `ready` flag to avoid hydration flicker.
 */
export function usePlayer(): PlayerSession {
  const [nick, setNick] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<Id<"players"> | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setNick(localStorage.getItem(NICK_KEY));
      setPlayerId(localStorage.getItem(ID_KEY) as Id<"players"> | null);
    } catch {
      /* storage unavailable — stay anonymous */
    }
    setReady(true);
  }, []);

  const save = useCallback((newNick: string, id: Id<"players">) => {
    setNick(newNick);
    setPlayerId(id);
    localStorage.setItem(NICK_KEY, newNick);
    localStorage.setItem(ID_KEY, id);
  }, []);

  const clear = useCallback(() => {
    setNick(null);
    setPlayerId(null);
    localStorage.removeItem(NICK_KEY);
    localStorage.removeItem(ID_KEY);
  }, []);

  return { nick, playerId, ready, save, clear };
}
