"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAdmin } from "@/components/AdminContext";
import { Avatar, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/ui";

export default function AdminPage() {
  const { isAdmin, ready, logout } = useAdmin();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl tracking-wide">Admin</h1>
        {isAdmin ? (
          <button
            onClick={logout}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium active:scale-95"
          >
            Log out
          </button>
        ) : null}
      </div>

      {!ready ? (
        <Spinner />
      ) : !isAdmin ? (
        <LoginForm />
      ) : (
        <div className="space-y-5">
          <p className="rounded-xl border border-lime/30 bg-lime/10 px-3 py-2 text-sm text-lime">
            ✓ You&apos;re in admin mode. Editing is enabled across the app.
          </p>
          <PlayersManager />
          <DrawControl />
          <GoldenBootControl />
        </div>
      )}
    </div>
  );
}

function LoginForm() {
  const { login } = useAdmin();
  const configured = useQuery(api.admin.isConfigured);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const ok = await login(pw);
      if (!ok) {
        setError(
          configured === false
            ? "No admin password is set on the server yet. See the README (npx convex env set ADMIN_PASSWORD …)."
            : "Incorrect password.",
        );
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <div>
        <h2 className="font-display text-xl">Admin login</h2>
        <p className="text-sm text-white/50">
          Enter the shared admin password to manage players, the draw, and results.
          Everyone else sees a read-only view.
        </p>
      </div>
      <input
        type="password"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        placeholder="Admin password"
        className="w-full rounded-lg border border-white/15 bg-pitch-800 px-3 py-2 outline-none focus:border-lime"
        autoFocus
      />
      {error ? <p className="text-sm text-spoon">{error}</p> : null}
      <button
        type="submit"
        disabled={busy || !pw}
        className="w-full rounded-lg bg-lime py-2.5 font-semibold text-pitch-900 active:scale-95 disabled:opacity-50"
      >
        {busy ? <Spinner className="border-pitch-900/40 border-t-pitch-900" /> : "Unlock admin"}
      </button>
    </form>
  );
}

function PlayersManager() {
  const { password } = useAdmin();
  const players = useQuery(api.players.list);
  const meta = useQuery(api.meta.get);
  const addPlayer = useMutation(api.players.add);
  const removePlayer = useMutation(api.players.remove);

  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locked = meta?.drawLocked ?? false;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!password || !name.trim()) return;
    setError(null);
    setBusy(true);
    try {
      await addPlayer({ name, avatar: emoji || undefined, password });
      setName("");
      setEmoji("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: Id<"players">, who: string) {
    if (!password) return;
    if (!window.confirm(`Remove ${who}?`)) return;
    setError(null);
    try {
      await removePlayer({ playerId: id, password });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl tracking-wide">Players</h2>

      {locked ? (
        <p className="rounded-lg border border-gold/30 bg-gold/10 px-3 py-2 text-xs text-gold">
          The draw is locked, so the roster is frozen. Reset the draw below to add
          or remove players.
        </p>
      ) : (
        <form onSubmit={add} className="card flex items-center gap-2 p-3">
          <input
            value={emoji}
            onChange={(e) => setEmoji(e.target.value.slice(0, 2))}
            placeholder="🙂"
            className="h-10 w-12 rounded-lg border border-white/15 bg-pitch-800 text-center text-lg outline-none focus:border-lime"
            aria-label="Avatar emoji (optional)"
          />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Player name"
            className="h-10 flex-1 rounded-lg border border-white/15 bg-pitch-800 px-3 outline-none focus:border-lime"
          />
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="h-10 rounded-lg bg-lime px-4 font-semibold text-pitch-900 active:scale-95 disabled:opacity-50"
          >
            {busy ? <Spinner className="border-pitch-900/40 border-t-pitch-900" /> : "Add"}
          </button>
        </form>
      )}

      {error ? <p className="text-sm text-spoon">{error}</p> : null}

      {players === undefined ? (
        <Spinner />
      ) : players.length === 0 ? (
        <p className="text-sm text-white/40">No players yet — add your office above.</p>
      ) : (
        <ul className="space-y-1.5">
          {players.map((p) => (
            <li key={p._id} className="card flex items-center gap-3 p-2.5">
              <Avatar name={p.name} avatar={p.avatar} size={32} />
              <span className="flex-1 font-medium">{p.name}</span>
              <span className="text-xs text-white/40">{p.teamCount} teams</span>
              {!locked ? (
                <button
                  onClick={() => remove(p._id, p.name)}
                  className="rounded-md border border-spoon/30 px-2 py-1 text-xs text-spoon active:scale-95"
                >
                  Remove
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DrawControl() {
  const meta = useQuery(api.meta.get);
  return (
    <section className="space-y-2">
      <h2 className="font-display text-xl tracking-wide">The Draw</h2>
      <Link
        href="/draw"
        className="card flex items-center justify-between p-3 active:scale-[0.99]"
      >
        <div>
          <div className="font-medium">
            {meta?.drawLocked ? "Draw is locked 🔒" : "Draw not run yet"}
          </div>
          <div className="text-xs text-white/50">
            {meta?.drawLocked
              ? "Open to replay the reveal or reset/redraw."
              : "Open to deal teams to players."}
          </div>
        </div>
        <span className="text-lime">Manage →</span>
      </Link>
    </section>
  );
}

function GoldenBootControl() {
  const { password } = useAdmin();
  const teams = useQuery(api.teams.list);
  const meta = useQuery(api.meta.get);
  const award = useMutation(api.results.awardGoldenBoot);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const current = meta?.goldenBootTeamId ?? "";

  async function choose(value: string) {
    if (!password) return;
    setError(null);
    setBusy(true);
    try {
      await award({ teamId: (value || null) as Id<"teams"> | null, password });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-2">
      <h2 className="font-display text-xl tracking-wide">Golden Boot 👟</h2>
      <p className="text-sm text-white/50">
        Award the bonus to the owner of the top scorer&apos;s country (set this at
        the end of the tournament).
      </p>
      <div className="card flex items-center gap-2 p-3">
        <select
          value={current}
          disabled={busy || teams === undefined}
          onChange={(e) => choose(e.target.value)}
          className="h-10 flex-1 rounded-lg border border-white/15 bg-pitch-800 px-2 outline-none focus:border-lime"
        >
          <option value="">No award</option>
          {(teams ?? []).map((t) => (
            <option key={t._id} value={t._id}>
              {t.flag} {t.name}
              {t.owner ? ` — ${t.owner.name}` : " (unowned)"}
            </option>
          ))}
        </select>
        {busy ? <Spinner /> : null}
      </div>
      {error ? <p className="text-sm text-spoon">{error}</p> : null}
    </section>
  );
}
