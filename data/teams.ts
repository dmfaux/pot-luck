/**
 * ============================================================================
 *  data/teams.ts — the 48 teams of the 2026 FIFA World Cup
 * ============================================================================
 *
 *  This is the single source of truth for the tournament's teams. Edit it
 *  freely: add, remove, rename, fix a flag, or correct a group, then re-run
 *  the seed (`npm run seed`, or it runs automatically the first time you start
 *  `npx convex dev`). The `slug` is the stable key used to match a row in this
 *  file to its database record, so KEEP SLUGS STABLE if you re-seed after a
 *  draw — change a name or flag freely, but avoid changing a slug.
 *
 *  Source: the official Final Draw held on 5 December 2025 at the John F.
 *  Kennedy Center, Washington D.C., with the four play-off paths resolved in
 *  March 2026 (Czechia, Bosnia & Herzegovina, Türkiye and Sweden via the UEFA
 *  play-offs; Iraq and DR Congo via the inter-confederation play-offs).
 *
 *  Each team has:
 *    - name : display name
 *    - code : 3-letter FIFA country code (shown as a compact badge)
 *    - flag : flag emoji (England & Scotland use their subdivision flags)
 *    - group: one of "A".."L"
 *    - pot  : seeding pot 1–4 used by The Draw
 * ============================================================================
 */

export type GroupId =
  | "A" | "B" | "C" | "D" | "E" | "F"
  | "G" | "H" | "I" | "J" | "K" | "L";

export type Pot = 1 | 2 | 3 | 4;

export interface Team {
  /** Stable unique key (lower-case FIFA code). Used to match seed ↔ database. */
  slug: string;
  name: string;
  code: string;
  flag: string;
  group: GroupId;
  pot: Pot;
}

export const GROUPS: GroupId[] = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L",
];

export const TEAMS: Team[] = [
  // ---------------------------- Group A ----------------------------
  { slug: "mex", name: "Mexico",        code: "MEX", flag: "🇲🇽", group: "A", pot: 1 },
  { slug: "rsa", name: "South Africa",  code: "RSA", flag: "🇿🇦", group: "A", pot: 3 },
  { slug: "kor", name: "South Korea",   code: "KOR", flag: "🇰🇷", group: "A", pot: 2 },
  { slug: "cze", name: "Czechia",       code: "CZE", flag: "🇨🇿", group: "A", pot: 4 },

  // ---------------------------- Group B ----------------------------
  { slug: "can", name: "Canada",                code: "CAN", flag: "🇨🇦", group: "B", pot: 1 },
  { slug: "bih", name: "Bosnia & Herzegovina",  code: "BIH", flag: "🇧🇦", group: "B", pot: 4 },
  { slug: "qat", name: "Qatar",                 code: "QAT", flag: "🇶🇦", group: "B", pot: 3 },
  { slug: "sui", name: "Switzerland",           code: "SUI", flag: "🇨🇭", group: "B", pot: 2 },

  // ---------------------------- Group C ----------------------------
  { slug: "bra", name: "Brazil",    code: "BRA", flag: "🇧🇷", group: "C", pot: 1 },
  { slug: "mar", name: "Morocco",   code: "MAR", flag: "🇲🇦", group: "C", pot: 2 },
  { slug: "hai", name: "Haiti",     code: "HAI", flag: "🇭🇹", group: "C", pot: 4 },
  { slug: "sco", name: "Scotland",  code: "SCO", flag: "🏴󠁧󠁢󠁳󠁣󠁴󠁿", group: "C", pot: 3 },

  // ---------------------------- Group D ----------------------------
  { slug: "usa", name: "United States", code: "USA", flag: "🇺🇸", group: "D", pot: 1 },
  { slug: "par", name: "Paraguay",      code: "PAR", flag: "🇵🇾", group: "D", pot: 3 },
  { slug: "aus", name: "Australia",     code: "AUS", flag: "🇦🇺", group: "D", pot: 2 },
  { slug: "tur", name: "Türkiye",       code: "TUR", flag: "🇹🇷", group: "D", pot: 4 },

  // ---------------------------- Group E ----------------------------
  { slug: "ger", name: "Germany",     code: "GER", flag: "🇩🇪", group: "E", pot: 1 },
  { slug: "cuw", name: "Curaçao",     code: "CUW", flag: "🇨🇼", group: "E", pot: 4 },
  { slug: "civ", name: "Ivory Coast", code: "CIV", flag: "🇨🇮", group: "E", pot: 3 },
  { slug: "ecu", name: "Ecuador",     code: "ECU", flag: "🇪🇨", group: "E", pot: 2 },

  // ---------------------------- Group F ----------------------------
  { slug: "ned", name: "Netherlands", code: "NED", flag: "🇳🇱", group: "F", pot: 1 },
  { slug: "jpn", name: "Japan",       code: "JPN", flag: "🇯🇵", group: "F", pot: 2 },
  { slug: "swe", name: "Sweden",      code: "SWE", flag: "🇸🇪", group: "F", pot: 4 },
  { slug: "tun", name: "Tunisia",     code: "TUN", flag: "🇹🇳", group: "F", pot: 3 },

  // ---------------------------- Group G ----------------------------
  { slug: "bel", name: "Belgium",     code: "BEL", flag: "🇧🇪", group: "G", pot: 1 },
  { slug: "egy", name: "Egypt",       code: "EGY", flag: "🇪🇬", group: "G", pot: 3 },
  { slug: "irn", name: "Iran",        code: "IRN", flag: "🇮🇷", group: "G", pot: 2 },
  { slug: "nzl", name: "New Zealand", code: "NZL", flag: "🇳🇿", group: "G", pot: 4 },

  // ---------------------------- Group H ----------------------------
  { slug: "esp", name: "Spain",        code: "ESP", flag: "🇪🇸", group: "H", pot: 1 },
  { slug: "cpv", name: "Cape Verde",   code: "CPV", flag: "🇨🇻", group: "H", pot: 4 },
  { slug: "ksa", name: "Saudi Arabia", code: "KSA", flag: "🇸🇦", group: "H", pot: 3 },
  { slug: "uru", name: "Uruguay",      code: "URU", flag: "🇺🇾", group: "H", pot: 2 },

  // ---------------------------- Group I ----------------------------
  { slug: "fra", name: "France",  code: "FRA", flag: "🇫🇷", group: "I", pot: 1 },
  { slug: "sen", name: "Senegal", code: "SEN", flag: "🇸🇳", group: "I", pot: 2 },
  { slug: "irq", name: "Iraq",    code: "IRQ", flag: "🇮🇶", group: "I", pot: 4 },
  { slug: "nor", name: "Norway",  code: "NOR", flag: "🇳🇴", group: "I", pot: 3 },

  // ---------------------------- Group J ----------------------------
  { slug: "arg", name: "Argentina", code: "ARG", flag: "🇦🇷", group: "J", pot: 1 },
  { slug: "alg", name: "Algeria",   code: "ALG", flag: "🇩🇿", group: "J", pot: 3 },
  { slug: "aut", name: "Austria",   code: "AUT", flag: "🇦🇹", group: "J", pot: 2 },
  { slug: "jor", name: "Jordan",    code: "JOR", flag: "🇯🇴", group: "J", pot: 4 },

  // ---------------------------- Group K ----------------------------
  { slug: "por", name: "Portugal",   code: "POR", flag: "🇵🇹", group: "K", pot: 1 },
  { slug: "cod", name: "DR Congo",   code: "COD", flag: "🇨🇩", group: "K", pot: 4 },
  { slug: "uzb", name: "Uzbekistan", code: "UZB", flag: "🇺🇿", group: "K", pot: 2 },
  { slug: "col", name: "Colombia",   code: "COL", flag: "🇨🇴", group: "K", pot: 3 },

  // ---------------------------- Group L ----------------------------
  { slug: "eng", name: "England",  code: "ENG", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", group: "L", pot: 1 },
  { slug: "cro", name: "Croatia",  code: "CRO", flag: "🇭🇷", group: "L", pot: 2 },
  { slug: "gha", name: "Ghana",    code: "GHA", flag: "🇬🇭", group: "L", pot: 4 },
  { slug: "pan", name: "Panama",   code: "PAN", flag: "🇵🇦", group: "L", pot: 3 },
];

/** Human-friendly labels for each group, handy for headings. */
export const GROUP_LABEL: Record<GroupId, string> = {
  A: "Group A", B: "Group B", C: "Group C", D: "Group D",
  E: "Group E", F: "Group F", G: "Group G", H: "Group H",
  I: "Group I", J: "Group J", K: "Group K", L: "Group L",
};

// --- Sanity checks (run at import time in dev; cheap and catch typos early) ---
if (process.env.NODE_ENV !== "production") {
  if (TEAMS.length !== 48) {
    console.warn(`[teams.ts] Expected 48 teams, found ${TEAMS.length}.`);
  }
  const slugs = new Set(TEAMS.map((t) => t.slug));
  if (slugs.size !== TEAMS.length) {
    console.warn("[teams.ts] Duplicate slug detected — slugs must be unique.");
  }
  for (const g of GROUPS) {
    const n = TEAMS.filter((t) => t.group === g).length;
    if (n !== 4) console.warn(`[teams.ts] Group ${g} has ${n} teams (expected 4).`);
  }
  for (const p of [1, 2, 3, 4] as Pot[]) {
    const n = TEAMS.filter((t) => t.pot === p).length;
    if (n !== 12) console.warn(`[teams.ts] Pot ${p} has ${n} teams (expected 12).`);
  }
}
