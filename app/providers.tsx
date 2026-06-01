"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import { AdminProvider } from "@/components/AdminContext";

// `npx convex dev` writes NEXT_PUBLIC_CONVEX_URL into .env.local. Until then we
// don't build a client at all (a bogus URL would throw); instead we show a
// friendly setup screen. Once the URL exists, the real app mounts.
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

export function Providers({ children }: { children: React.ReactNode }) {
  if (!convex) return <SetupScreen />;
  return (
    <ConvexProvider client={convex}>
      <AdminProvider>{children}</AdminProvider>
    </ConvexProvider>
  );
}

function SetupScreen() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-screen-sm flex-col items-center justify-center gap-4 px-6 py-12 text-center">
      <div className="text-6xl">🍀</div>
      <h1 className="font-display text-4xl tracking-wide">POT LUCK</h1>
      <p className="text-white/60">
        Almost there — connect your Convex backend to finish setup.
      </p>
      <ol className="card w-full space-y-2 p-4 text-left text-sm text-white/80">
        <li>
          1. Run <Code>npx convex dev</Code> — this writes{" "}
          <Code>NEXT_PUBLIC_CONVEX_URL</Code>.
        </li>
        <li>
          2. Seed the 48 teams: <Code>npm run seed</Code>.
        </li>
        <li>
          3. Set the admin password:{" "}
          <Code>npx convex env set ADMIN_PASSWORD &quot;…&quot;</Code>.
        </li>
        <li>
          4. Restart <Code>npm run dev</Code> and refresh.
        </li>
      </ol>
      <p className="text-xs text-white/40">See the README for full instructions.</p>
    </main>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-black/40 px-1 text-lime">{children}</code>;
}
