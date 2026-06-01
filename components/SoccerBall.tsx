"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A draggable, kickable soccer ball that floats over the whole app.
 *
 * It's a toy: grab it and fling it, or poke it to kick it away, and it
 * tumbles around the screen with gravity, wall bounces, rolling spin and a
 * little squash-on-impact. Everything runs off a single requestAnimationFrame
 * loop writing straight to the DOM via refs (no per-frame React renders), and
 * the loop sleeps once the ball settles so it costs nothing at rest.
 *
 * Pointer Events unify mouse, touch and pen, so the same drag/flick code works
 * everywhere; `touch-action: none` on the ball keeps a drag from scrolling the
 * page. The ball lives in the root layout, so it persists across navigations.
 */

// --- Geometry: the classic black-and-white panel pattern, computed once. ----
// A central pentagon with five more around the rim, joined by short radial
// seams. Coordinates are in a 0–100 viewBox (the SVG circle fills it).
const DARK = "#15191f";
function pentagonPoints(cx: number, cy: number, r: number, rotDeg: number) {
  const pts: string[] = [];
  for (let i = 0; i < 5; i++) {
    const a = ((rotDeg + i * 72) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}
const CENTER_PENTAGON = pentagonPoints(50, 50, 15, -90);
const RIM = Array.from({ length: 5 }, (_, k) => {
  const dir = -90 + k * 72; // radial direction of this rim panel (top first)
  const a = (dir * Math.PI) / 180;
  const d = 44; // out at the silhouette so the panel is clipped by the rim
  const cx = 50 + d * Math.cos(a);
  const cy = 50 + d * Math.sin(a);
  return {
    points: pentagonPoints(cx, cy, 14, dir), // a vertex points outward (clipped)
    seam: {
      x1: 50 + 15 * Math.cos(a), // central pentagon vertex
      y1: 50 + 15 * Math.sin(a),
      x2: 50 + 31 * Math.cos(a), // reaches toward the rim panel
      y2: 50 + 31 * Math.sin(a),
    },
  };
});

// --- Physics tuning (pixels & seconds). -------------------------------------
const R = 27; // ball radius
const GRAVITY = 2600;
const RESTITUTION = 0.74; // energy kept per bounce
const FLOOR_FRICTION = 0.82; // horizontal speed kept on a floor bounce
const ROLL_FRICTION = 1.3; // continuous slow-down while rolling on the floor
const AIR_DRAG = 0.16; // gentle linear damping in flight
const FLOOR_STOP = 70; // downward speed below which a floor contact just stops
const MAX_SPEED = 3200; // clamp flings so nothing teleports
const KICK = 1300; // impulse from a poke/tap
const SLEEP_VX = 6; // settle thresholds
const SLEEP_VY = 40;

// Layout insets so the ball rests neatly above the bottom nav, not behind it.
const INSET = { top: 8, right: 4, bottom: 64, left: 4 };

type Sample = { t: number; x: number; y: number };

export function SoccerBall() {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  // All live state lives in a ref so the rAF loop never triggers a render.
  const s = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    bounds: { l: 0, t: 0, r: 0, b: 0 },
    squash: 0,
    squashAxis: "y" as "x" | "y",
    dragging: false,
    grabX: 0,
    grabY: 0,
    downX: 0,
    downY: 0,
    downT: 0,
    samples: [] as Sample[],
    running: false,
    last: 0,
    raf: 0,
    reduceMotion: false,
  });

  useEffect(() => {
    const st = s.current;

    const measure = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      st.bounds = {
        l: INSET.left,
        t: INSET.top,
        r: w - INSET.right,
        b: h - INSET.bottom,
      };
    };

    const clampInBounds = () => {
      const { l, t, r, b } = st.bounds;
      st.x = Math.min(Math.max(st.x, l + R), r - R);
      st.y = Math.min(Math.max(st.y, t + R), b - R);
    };

    const render = () => {
      const outer = outerRef.current;
      const inner = innerRef.current;
      const shadow = shadowRef.current;
      if (!outer || !inner || !shadow) return;

      let sx = 1;
      let sy = 1;
      if (st.squash > 0.01) {
        const sq = st.squash;
        if (st.squashAxis === "y") {
          sy = 1 - sq * 0.5;
          sx = 1 + sq * 0.32;
        } else {
          sx = 1 - sq * 0.5;
          sy = 1 + sq * 0.32;
        }
      }
      outer.style.transform = `translate(${st.x}px, ${st.y}px) translate(-50%, -50%) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
      inner.style.transform = `rotate(${st.angle}rad)`;

      // Contact shadow on the floor: fades and shrinks as the ball lifts off.
      const floorY = st.bounds.b;
      const height = Math.max(0, floorY - R - st.y);
      const lift = Math.min(height / 520, 1);
      const scale = 1 - lift * 0.55;
      shadow.style.transform = `translate(${st.x}px, ${floorY}px) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      shadow.style.opacity = `${(0.4 * (1 - lift * 0.8)).toFixed(3)}`;
    };

    const bump = (axis: "x" | "y", speed: number) => {
      if (st.reduceMotion) return;
      const amt = Math.min(Math.abs(speed) / 2600, 1) * 0.55;
      if (amt > st.squash) {
        st.squash = amt;
        st.squashAxis = axis;
      }
    };

    const step = (now: number) => {
      const dt = Math.min(Math.max((now - st.last) / 1000, 0), 1 / 30);
      st.last = now;

      if (!st.dragging) {
        st.vy += GRAVITY * dt;
        const drag = 1 - AIR_DRAG * dt;
        st.vx *= drag;
        st.vy *= drag;
        st.x += st.vx * dt;
        st.y += st.vy * dt;

        const { l, t, r, b } = st.bounds;
        if (st.x - R < l) {
          st.x = l + R;
          st.vx = Math.abs(st.vx) * RESTITUTION;
          bump("x", st.vx);
        } else if (st.x + R > r) {
          st.x = r - R;
          st.vx = -Math.abs(st.vx) * RESTITUTION;
          bump("x", st.vx);
        }
        if (st.y - R < t) {
          st.y = t + R;
          st.vy = Math.abs(st.vy) * RESTITUTION;
          bump("y", st.vy);
        }

        let onFloor = false;
        if (st.y + R > b) {
          st.y = b - R;
          if (st.vy > FLOOR_STOP) {
            bump("y", st.vy);
            st.vy = -st.vy * RESTITUTION;
            st.vx *= FLOOR_FRICTION;
          } else {
            st.vy = 0;
            onFloor = true;
          }
        }
        if (onFloor) st.vx *= Math.max(0, 1 - ROLL_FRICTION * dt);

        // Rolling: spin in proportion to horizontal travel.
        st.angle += (st.vx / R) * dt;

        // Settle → stop the loop entirely until the next interaction.
        if (onFloor && Math.abs(st.vx) < SLEEP_VX && Math.abs(st.vy) < SLEEP_VY) {
          st.vx = 0;
          st.squash = 0;
          render();
          st.running = false;
          return;
        }
      }

      st.squash *= 0.82;
      render();
      st.raf = requestAnimationFrame(step);
    };

    const wake = () => {
      if (st.running) return;
      st.running = true;
      st.last = performance.now();
      st.raf = requestAnimationFrame(step);
    };

    // --- Pointer interaction (mouse / touch / pen via Pointer Events). ------
    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      try {
        outerRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Some synthetic/edge pointers can't be captured — drag still works.
      }
      st.dragging = true;
      st.grabX = e.clientX - st.x;
      st.grabY = e.clientY - st.y;
      st.downX = e.clientX;
      st.downY = e.clientY;
      st.downT = e.timeStamp;
      st.vx = 0;
      st.vy = 0;
      st.samples = [{ t: e.timeStamp, x: e.clientX, y: e.clientY }];
      wake();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!st.dragging) return;
      const { l, t, r, b } = st.bounds;
      const nx = Math.min(Math.max(e.clientX - st.grabX, l + R), r - R);
      const ny = Math.min(Math.max(e.clientY - st.grabY, t + R), b - R);
      st.angle += (nx - st.x) / R; // spin while we drag it along
      st.x = nx;
      st.y = ny;
      st.samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
      // Keep only the most recent ~120ms for a clean release velocity.
      while (st.samples.length > 2 && e.timeStamp - st.samples[0].t > 120) {
        st.samples.shift();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!st.dragging) return;
      st.dragging = false;
      try {
        outerRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // Capture may already be gone (e.g. on pointercancel) — ignore.
      }

      const moved = Math.hypot(e.clientX - st.downX, e.clientY - st.downY);
      const dur = e.timeStamp - st.downT;

      if (moved < 6 && dur < 250) {
        // A poke: kick the ball away from the finger, with a little lift.
        let dx = st.x - e.clientX;
        let dy = st.y - e.clientY;
        const len = Math.hypot(dx, dy) || 1;
        if (len < 4) {
          dx = 0;
          dy = -1;
        }
        st.vx = (dx / len) * KICK;
        st.vy = (dy / len) * KICK - 260;
      } else {
        // A fling: inherit the pointer's recent velocity.
        const first = st.samples[0];
        const last = st.samples[st.samples.length - 1];
        const span = (last.t - first.t) / 1000;
        if (span > 0.008) {
          st.vx = (last.x - first.x) / span;
          st.vy = (last.y - first.y) / span;
        }
      }

      const sp = Math.hypot(st.vx, st.vy);
      if (sp > MAX_SPEED) {
        st.vx *= MAX_SPEED / sp;
        st.vy *= MAX_SPEED / sp;
      }
      wake();
    };

    const onResize = () => {
      measure();
      clampInBounds();
      wake();
    };

    // --- Boot: rest on the floor, centred. ----------------------------------
    st.reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    measure();
    st.x = (st.bounds.l + st.bounds.r) / 2;
    st.y = st.bounds.b - R;
    render();
    setMounted(true);

    const el = outerRef.current;
    el?.addEventListener("pointerdown", onPointerDown);
    el?.addEventListener("pointermove", onPointerMove);
    el?.addEventListener("pointerup", onPointerUp);
    el?.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(st.raf);
      el?.removeEventListener("pointerdown", onPointerDown);
      el?.removeEventListener("pointermove", onPointerMove);
      el?.removeEventListener("pointerup", onPointerUp);
      el?.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const size = R * 2;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-40 overflow-hidden transition-opacity duration-500 ${
        mounted ? "opacity-100" : "opacity-0"
      }`}
      aria-hidden="true"
    >
      {/* Floor contact shadow (tracks the ball, fades with height). */}
      <div
        ref={shadowRef}
        className="absolute left-0 top-0 rounded-[50%]"
        style={{
          width: size * 0.92,
          height: size * 0.34,
          background:
            "radial-gradient(closest-side, rgba(0,0,0,0.5), rgba(0,0,0,0) 100%)",
          filter: "blur(2px)",
          willChange: "transform, opacity",
        }}
      />

      {/* The ball: outer = position + squash, inner = rolling spin. */}
      <div
        ref={outerRef}
        className="absolute left-0 top-0 cursor-grab touch-none select-none active:cursor-grabbing"
        style={{ width: size, height: size, willChange: "transform", pointerEvents: "auto" }}
        title="Kick me!"
      >
        <div ref={innerRef} className="absolute inset-0" style={{ willChange: "transform" }}>
          <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
            <defs>
              <clipPath id="pl-ball-clip">
                <circle cx="50" cy="50" r="50" />
              </clipPath>
            </defs>
            <circle cx="50" cy="50" r="50" fill="#f3f5f9" />
            <g clipPath="url(#pl-ball-clip)">
              {RIM.map((p, i) => (
                <line
                  key={`s${i}`}
                  x1={p.seam.x1}
                  y1={p.seam.y1}
                  x2={p.seam.x2}
                  y2={p.seam.y2}
                  stroke={DARK}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              ))}
              <polygon points={CENTER_PENTAGON} fill={DARK} />
              {RIM.map((p, i) => (
                <polygon key={`p${i}`} points={p.points} fill={DARK} />
              ))}
            </g>
          </svg>
        </div>

        {/* Fixed-light gloss overlay: stays put while the pattern spins. */}
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              "radial-gradient(circle at 34% 30%, rgba(255,255,255,0.55), rgba(255,255,255,0) 42%), radial-gradient(circle at 70% 74%, rgba(8,12,22,0.42), rgba(8,12,22,0) 62%)",
            boxShadow:
              "inset 0 -6px 14px rgba(0,0,0,0.30), inset 0 5px 10px rgba(255,255,255,0.22), 0 10px 22px -8px rgba(0,0,0,0.55)",
          }}
        />
      </div>
    </div>
  );
}
