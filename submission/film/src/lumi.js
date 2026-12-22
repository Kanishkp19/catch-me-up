import * as THREE from "three";
import { ball, clay, mesh, painted } from "./util.js";
import { makeLimb } from "./limbs.js";

function lanternShape() {
  const points = [];
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI;
    const ribs = 1 + 0.022 * Math.cos(a * 16);
    points.push(new THREE.Vector2(Math.sin(a) ** 0.8 * 0.3 * ribs, -Math.cos(a) * 0.27));
  }
  return new THREE.LatheGeometry(points, 56);
}

const halo = () =>
  painted(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, "rgba(255,214,130,.5)");
    g.addColorStop(0.35, "rgba(255,180,80,.16)");
    g.addColorStop(1, "rgba(255,160,60,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });

function makeFace(root) {
  const dark = clay(0x3a1a12, 0.2);
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.1, 0.03, 0.277);
    root.add(eye);
    mesh(ball(0.036), dark, eye, [0, 0, 0], [0.95, 1.4, 0.5]);
    mesh(ball(0.013), new THREE.MeshBasicMaterial({ color: 0xffffff }), eye, [0.012, 0.02, 0.02]);
    return eye;
  });
  [-1, 1].forEach((s) => (mesh(ball(0.036), clay(0xff6a4a, 0.9, { transparent: true, opacity: 0.55 }), root, [s * 0.172, -0.035, 0.238], [1, 0.65, 0.3]).castShadow = false));
  const line = mesh(new THREE.TorusGeometry(0.045, 0.009, 8, 24, Math.PI), dark, root, [0, -0.025, 0.295], [1, -0.8, 1]);
  const open = mesh(ball(0.05), clay(0x7a1f16, 0.5), root, [0, -0.06, 0.275]);
  return { eyes, line, open };
}

function makeHat(root) {
  const hat = new THREE.Group();
  root.add(hat);
  hat.position.y = 0.33;
  mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.12, 28), "#ffffff", hat, [0, 0.05, 0]);
  [[0, 0.17, 0], [-0.09, 0.14, 0.03], [0.09, 0.14, 0.03], [0, 0.14, 0.09], [0, 0.14, -0.08]].forEach((at) => mesh(ball(0.095), "#ffffff", hat, at));
  return hat;
}

/** Makes Lumi, the paper lantern who explains things. */
export function makeLumi() {
  const root = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ color: 0xffa42e, roughness: 0.7, emissive: 0xff8a1f, emissiveIntensity: 0.55 });
  const body = mesh(lanternShape(), paper, root);
  body.receiveShadow = false;
  const trim = clay(0xb3261e, 0.45);
  [0.268, -0.268].forEach((y) => mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 32), trim, root, [0, y, 0]));
  const ring = mesh(new THREE.TorusGeometry(0.05, 0.011, 10, 24), trim, root, [0, 0.335, 0]);
  const tassel = new THREE.Group();
  root.add(tassel);
  tassel.position.y = -0.29;
  mesh(ball(0.032), trim, tassel, [0, -0.03, 0]);
  mesh(new THREE.ConeGeometry(0.045, 0.16, 18), trim, tassel, [0, -0.12, 0]);
  const face = makeFace(root);
  const hat = makeHat(root);
  const light = new THREE.PointLight(0xffb45a, 0, 7, 1.6);
  light.position.z = 0.55;
  root.add(light);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  glow.position.z = -0.32;
  root.add(glow);
  const arm = { a: 0.11, b: 0.11, thick: 0.026, color: 0xb3261e, end: 0xffcf7a };
  const [right, left] = [makeLimb(root, arm), makeLimb(root, arm)];
  return {
    root,
    set({ glow: power = 1, mouth = 0, blink = 0, look = [0, 0], hr = [-0.4, -0.16, 0.08], hl = [0.4, -0.16, 0.08], chef = 0, sway = 0 }) {
      paper.emissiveIntensity = 0.03 + 0.34 * power;
      light.intensity = 1.7 * power;
      glow.scale.setScalar(1.55 * Math.max(0.001, power));
      face.eyes.forEach((eye, i) => {
        eye.scale.y = Math.max(0.08, 1 - blink);
        eye.position.x = (i ? 1 : -1) * 0.1 + look[0] * 0.02;
        eye.position.y = 0.03 + look[1] * 0.02;
      });
      face.line.visible = mouth <= 0.12;
      face.open.visible = mouth > 0.12;
      face.open.scale.set(1, 0.2 + 0.62 * mouth, 0.5);
      hat.visible = chef > 0.01;
      hat.scale.setScalar(Math.max(0.01, chef));
      ring.visible = chef < 0.5;
      tassel.rotation.z = sway;
      right.reach([-0.27, -0.03, 0.05], hr, [-0.2, -1, 0]);
      left.reach([0.27, -0.03, 0.05], hl, [0.2, -1, 0]);
    },
  };
}
