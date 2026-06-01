# 🍀 Pot Luck — World Cup 2026 Office League

A friendly office sweepstake **and** live league for the **2026 FIFA World Cup**
(USA · Canada · Mexico, 11 June – 19 July 2026). An admin adds players, runs a
one-time random **draw** that deals all 48 teams out fairly, and enters results
as the tournament unfolds. Everyone else gets a live, read-only leaderboard that
updates in real time — no refresh, no accounts.

Built with **Next.js (App Router) + TypeScript + Tailwind CSS** on the front end
and **Convex** for all data, server logic, and real-time subscriptions. Designed
mobile-first — most people will open it on their phone.

---

## ✨ Features

- **Live leaderboard** — players ranked by total points, with movement arrows,
  podium medals, a 🥄 wooden spoon for last place, and a 👟 Golden Boot badge.
- **The Draw** — a one-time, animated random draw that splits the 48 teams into
  their four seeding pots and deals them out so every player gets an equal share
  from each pot (remainder spread fairly at random). Works for **1–48 players**.
  Locks when done; admins can reset/redraw.
- **Group stage** — enter score lines; tables (with goal difference and
  tie-breakers) compute automatically.
- **Knockout stage** — admins add fixtures round-by-round and record who
  advances. A winner can be set even on a level score (penalty shoot-outs).
- **Detail views** — tap a player to see their teams and a points breakdown; tap
  a team to see its fixtures, group table, knockout run, and owner.
- **Admin mode** — a single shared password (checked server-side in Convex)
  gates every create/edit action. Everyone else is read-only.
- **Extras** — Golden Boot bonus and the wooden spoon (see *Scoring*).

---

## ✅ Prerequisites

- **Node.js 18.18+** (Node 20/22+ recommended).
- A **Convex** account — free tier is fine. (<https://convex.dev>)
- The Convex CLI is run via `npx`, so there's nothing global to install.

---

## 🚀 Local setup

### 1. Install dependencies

```bash
npm install
```

### 2. Start Convex (in its own terminal)

```bash
npx convex dev
```

The first run logs you in and creates a dev deployment. It writes
`NEXT_PUBLIC_CONVEX_URL` (and `CONVEX_DEPLOYMENT`) into `.env.local`, then keeps
running to push your `convex/` functions and stream live updates. **Leave it
running** while you develop.

### 3. Seed the 48 teams (one-off)

In a third terminal (with `convex dev` still running):

```bash
npm run seed
```

This loads the 48 teams from [`data/teams.ts`](data/teams.ts) and creates the 72
group-stage fixtures (6 per group). It's safe to run again — it updates existing
teams in place and won't wipe scores you've already entered.

### 4. Set the admin password

The password is stored as an environment variable **on the Convex deployment**
(never in the browser) and checked server-side:

```bash
npx convex env set ADMIN_PASSWORD "choose-a-good-password"
```

### 5. Start the app

```bash
npm run dev
```

Open <http://localhost:3000>. Until `NEXT_PUBLIC_CONVEX_URL` is set you'll see a
short setup screen; once Convex is connected the app loads.

> **TL;DR** — three terminals: `npx convex dev`, `npm run seed` (once),
> `npm run dev`.

### First steps in the app

1. Open **Admin** (⚙️), enter your password to unlock admin mode.
2. Add your office members.
3. Open **Draw** (🎲) and hit **Run the Draw** — watch the reveal.
4. As matches are played, enter scores on **Groups** and build the **Knockout**
   bracket. The leaderboard updates live for everyone.

---

## 🧮 Scoring

All scoring rules live in **one file**: [`lib/scoring.ts`](lib/scoring.ts). Edit
the clearly-marked `CONSTANTS` block to change anything — the whole app
(leaderboard, breakdowns, team pages) follows automatically.

**Group stage** (per owned team, per match)

| Outcome | Points |
| ------- | ------ |
| Win     | 3      |
| Draw    | 1      |
| Loss    | 0      |
| Each goal the team scores | +1 |

**Knockout progression** (per owned team, for the **furthest** round reached —
these do *not* stack):

| Reached         | Points |
| --------------- | ------ |
| Round of 32     | +3     |
| Round of 16     | +5     |
| Quarter-final   | +8     |
| Semi-final      | +12    |
| Final           | +18    |
| Win it all 🏆   | +30    |

A team "reaches" a round simply by being placed into one of that round's
fixtures — which is exactly the admin confirming it advanced. The champion is
whoever is set as the **winner of the Final**.

**Golden Boot** — an admin can award a one-off bonus (default **+10**) to the
owner of the top scorer's country, at the end of the tournament (Admin page).

A player's total is the sum of points across every team they own. The pure
scoring functions are covered by a quick test suite:

```bash
npm run test:logic
```

---

## ⚽ Editing the teams — `data/teams.ts`

[`data/teams.ts`](data/teams.ts) is the single, trivially-editable source of
truth for the 48 teams. Each entry has a `name`, 3-letter `code`, `flag` emoji,
`group` (`A`–`L`) and seeding `pot` (1–4):

```ts
{ slug: "mex", name: "Mexico", code: "MEX", flag: "🇲🇽", group: "A", pot: 1 },
```

- Edit names, flags, codes, groups or pots freely, then re-run `npm run seed`.
- **Keep `slug` values stable** — they're the key that matches an entry to its
  database row, so changing a slug after a draw would orphan that team. (Editing
  any other field is fine.)
- A dev-time check warns in the console if you don't end up with 48 teams, 12
  groups of 4, and 4 pots of 12.

The shipped data is the **official Final Draw of 5 December 2025** (Kennedy
Center, Washington D.C.), with the four play-off paths resolved in March 2026.
See *Assumptions* below.

---

## ☁️ Deploying to Vercel + Convex production

1. **Push to GitHub** and import the repo into Vercel (framework auto-detects as
   Next.js).

2. **Create the Convex production deployment** and get its URL/keys:

   ```bash
   npx convex deploy
   ```

   This pushes your functions to **production** and prints the production URL.
   (In CI/Vercel you can instead set a `CONVEX_DEPLOY_KEY` and use
   `npx convex deploy` as the build step — see the Convex docs.)

3. **Set environment variables in Vercel** (Project → Settings → Environment
   Variables):

   | Variable | Value |
   | -------- | ----- |
   | `NEXT_PUBLIC_CONVEX_URL` | your **production** Convex URL (e.g. `https://<name>.convex.cloud`) |

   A common, robust setup is to make the Vercel **Build Command**:

   ```bash
   npx convex deploy --cmd 'npm run build'
   ```

   With a `CONVEX_DEPLOY_KEY` set in Vercel, this deploys your Convex functions
   and builds the site together, and injects `NEXT_PUBLIC_CONVEX_URL` for the
   build automatically.

4. **Set the production admin password and seed teams** against production:

   ```bash
   npx convex env set ADMIN_PASSWORD "your-prod-password" --prod
   npx convex run seed:seedTeams --prod
   ```

5. Deploy. Visit your Vercel URL — done.

---

## 🗂️ Project structure

```
data/teams.ts        # the 48 teams (edit me)
lib/scoring.ts       # all scoring rules (edit me)
lib/draw.ts          # the fair draw algorithm (pure & tested)
lib/ui.ts            # group colours + small UI helpers
convex/
  schema.ts          # database tables
  seed.ts            # seedTeams mutation
  players.ts         # leaderboard, add/remove, player detail
  teams.ts           # team list + detail
  draw.ts            # run / reset / read the draw
  results.ts         # group + knockout results, golden boot
  meta.ts, admin.ts  # global state + admin password check
  helpers.ts         # assertAdmin + recomputeStandings (shared)
app/                 # Next.js App Router pages (mobile-first)
components/          # UI building blocks, draw reveal, admin context
scripts/verify-logic.ts  # `npm run test:logic`
```

---

## 🔧 How the draw works

For each pot, the teams are shuffled and dealt round-robin to players ordered by
how many teams they already hold (fewest first, ties broken at random). That
guarantees:

- within each pot, any two players' shares differ by at most one; and
- the leftover teams go to whoever is behind, so **total** counts also differ by
  at most one.

With 12 players everyone gets exactly one team per pot (4 total). With other
counts the remainder is spread fairly. See [`lib/draw.ts`](lib/draw.ts).

---

## 📝 Assumptions & notes

- **Draw data**: groups/pots reflect the official December 2025 Final Draw with
  the UEFA play-off winners (Czechia, Bosnia & Herzegovina, Türkiye, Sweden) and
  inter-confederation play-off winners (Iraq, DR Congo) filled in. If any detail
  differs from the official source, just fix `data/teams.ts` and re-seed.
- **Admin model**: deliberately simple per the brief — one shared password, no
  per-user accounts. The browser keeps the password (in `localStorage`) and
  sends it with each admin action, where Convex re-checks it server-side against
  `ADMIN_PASSWORD`. Use HTTPS (Vercel does) and treat the password as shared.
- **Roster is frozen after the draw**: to keep team ownership consistent, adding
  or removing players is blocked once the draw is locked. Reset the draw (Admin
  → Draw) to change the roster, then redraw.
- **Knockout bracket is admin-driven**: rather than auto-computing qualifiers and
  the best-third-place matrix, the admin records each round's fixtures and
  winners. This matches the brief and keeps the source of truth in one place.
- **Group table tie-breakers**: points → goal difference → goals for. (The full
  official FIFA tie-break chain — head-to-head, fair-play, drawing of lots — is
  not modelled; standings are for show, and knockout qualifiers are confirmed by
  the admin anyway.)
- **Live movement** arrows compare each player's rank to their rank before the
  most recent result.
```
