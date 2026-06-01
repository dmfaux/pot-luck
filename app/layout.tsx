import type { Metadata, Viewport } from "next";
import { Anton, Manrope } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { SiteHeader } from "@/components/SiteHeader";
import { BottomNav } from "@/components/BottomNav";
import { SoccerBall } from "@/components/SoccerBall";

// Distinctive type: a bold condensed "scoreboard" display face + a clean,
// friendly body face. (Deliberately not Inter/Roboto/system.)
const display = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});
const body = Manrope({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Pot Luck — World Cup 2026 Office League",
  description:
    "A friendly office sweepstake and live league for the 2026 FIFA World Cup.",
};

export const viewport: Viewport = {
  themeColor: "#0a0e1a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="font-sans antialiased">
        <Providers>
          <div className="relative z-10 mx-auto flex min-h-dvh max-w-screen-sm flex-col">
            <SiteHeader />
            <main className="flex-1 px-4 pb-28 pt-4">{children}</main>
            <BottomNav />
            <SoccerBall />
          </div>
        </Providers>
      </body>
    </html>
  );
}
