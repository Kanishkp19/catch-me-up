import * as THREE from "three";

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

/** Goes smoothly from 0 to 1 between times a and b. */
export function ramp(t, a, b) {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
}

/** Pops from 0 to 1 with a small overshoot, starting at time a. */
export function pop(t, a, length = 0.45) {
  const k = clamp((t - a) / length) - 1;
  return t <= a ? 0 : 1 + 2.4 * k * k * k + 1.4 * k * k;
}

/** Rises to 1 and falls back to 0 between a and b. */
export const bump = (t, a, b) => Math.sin(Math.PI * clamp((t - a) / (b - a)));

/** Gives the same "random" number every time for the same input. */
export function seeded(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

const kept = new Map();

/** A soft, toy-like material. The same colour is only made once. */
export function clay(color, roughness = 0.62, extra = null) {
  const key = `${color}|${roughness}`;
  if (!extra && kept.has(key)) return kept.get(key);
  const material = new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  if (!extra) kept.set(key, material);
  return material;
}

/** Makes a mesh that casts and receives shadows. */
export function mesh(geometry, material, parent, position = [0, 0, 0], scale = null) {
  const made = new THREE.Mesh(geometry, typeof material === "string" ? clay(material) : material);
  made.position.set(...position);
  if (scale) made.scale.set(...scale);
  made.castShadow = made.receiveShadow = true;
  parent?.add(made);
  return made;
}

export const ball = (r) => new THREE.SphereGeometry(r, 36, 26);

/** Draws on a canvas and returns it as a texture. */
export function painted(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Writes text on a clear plane that stands in the scene. */
export function sign(lines, height, options = {}) {
  const { color = "#ffffff", size = 150, weight = 800, align = "center" } = options;
  const gap = size * 1.12;
  const measure = document.createElement("canvas").getContext("2d");
  measure.font = `${weight} ${size}px Nunito, sans-serif`;
  const w = Math.ceil(Math.max(...lines.map((l) => measure.measureText(l).width)) + 40);
  const h = Math.ceil(gap * lines.length + size * 0.25);
  const map = painted(w, h, (c) => {
    c.font = measure.font;
    c.fillStyle = color;
    c.textAlign = align;
    lines.forEach((l, i) => c.fillText(l, align === "center" ? w / 2 : 20, gap * i + size * 0.95));
  });
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry((height * w) / h, height), material);
  return plane;
}
