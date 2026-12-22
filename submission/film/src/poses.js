import { lerp, mix3, ramp } from "./util.js";

export const SIT = { y: -0.05, hr: [-0.13, 0.27, 0.42], hl: [0.13, 0.27, 0.42], fr: [-0.11, 0, 0.28], fl: [0.11, 0, 0.28] };
export const DESK = [0.2, 0, -0.02];
export const BEN = [-2.5, 0, -0.55, 0.32];

/** Hands that type on a laptop. */
export function typing(t, speed = 1) {
  const tap = (n) => 0.018 * Math.max(0, Math.sin(t * 17 * speed + n));
  return { ...SIT, hr: [-0.12, 0.27 + tap(0), 0.42], hl: [0.12, 0.27 + tap(2), 0.42] };
}

/** One moment of a walk. */
export function walking(t, speed = 7.5) {
  const a = t * speed;
  const foot = (n) => [0, 0.09 * Math.max(0, Math.cos(a + n)), 0.2 * Math.sin(a + n)];
  const [r, l] = [foot(0), foot(Math.PI)];
  return {
    y: 0.018 * Math.cos(a * 2), lean: 0.06, twist: 0.08 * Math.sin(a),
    fr: [-0.1, r[1], r[2]], fl: [0.1, l[1], l[2]],
    hr: [-0.27, 0.04, -0.2 * Math.sin(a)], hl: [0.27, 0.04, 0.2 * Math.sin(a)],
  };
}

/** A hand waving in the air. */
export const wave = (t) => [-0.42 + 0.09 * Math.sin(t * 11), 0.78, 0.12];

/** Goes from one pose to another. */
export function blend(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const rest = { y: 0, lean: 0, twist: 0, tilt: 0, smile: 0.6, brow: 0, head: [0, 0, 0], look: [0, 0], hr: [-0.3, 0.02, 0.06], hl: [0.3, 0.02, 0.06], fr: [-0.11, 0, 0], fl: [0.11, 0, 0] };
  return Object.fromEntries(
    [...new Set([...Object.keys(a), ...Object.keys(b)])].map((key) => {
      const [p, q] = [a[key] ?? rest[key], b[key] ?? rest[key]];
      return [key, Array.isArray(p) ? mix3(p, q, k) : lerp(p, q, k)];
    }),
  );
}

/** Goes through poses in order: [time, pose, how long the change takes]. */
export function poses(t, list) {
  return list.slice(1).reduce((now, [at, pose, length = 0.35]) => blend(now, pose, ramp(t, at, at + length)), list[0][1]);
}

/** Lumi floats up and down. */
export const floating = (t, [x, y, z, turn = 0]) => [x + 0.02 * Math.sin(t * 1.3), y + 0.045 * Math.sin(t * 2.2), z, turn];
