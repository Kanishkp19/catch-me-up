import * as THREE from "three";
import { ball, clay, clamp, mesh, seeded } from "./util.js";
import { makeLimb } from "./limbs.js";

const HIP = 0.56;
const REST = {
  y: 0, lean: 0, twist: 0, tilt: 0, head: [0, 0, 0], mouth: 0, smile: 0.6, brow: 0, blink: 0, look: [0, 0],
  hr: [-0.3, 0.02, 0.06], hl: [0.3, 0.02, 0.06], fr: [-0.11, 0, 0], fl: [0.11, 0, 0],
};

/** A cap of hair that leaves the forehead free. */
function cap(head, m, tilt = 0.5, size = 0.322) {
  const hair = clay(m.color.getHex(), 0.76, { side: THREE.DoubleSide });
  const top = mesh(new THREE.SphereGeometry(size, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.53), hair, head, [0, 0.005, -0.012], [1, 1.04, 1]);
  top.rotation.x = -tilt;
}

const HAIR = {
  bun(head, m) {
    cap(head, m, 0.62);
    mesh(ball(0.13), m, head, [0, 0.39, -0.1]);
    [-1, 1].forEach((s) => mesh(ball(0.1), m, head, [s * 0.275, -0.06, 0.0], [0.5, 1.6, 1]));
    mesh(ball(0.15), m, head, [-0.1, 0.225, 0.17], [1.3, 0.6, 0.72]).rotation.z = 0.42;
    mesh(ball(0.12), m, head, [0.13, 0.22, 0.17], [1.15, 0.6, 0.72]).rotation.z = -0.55;
  },
  short(head, m) {
    cap(head, m, 0.72, 0.318);
    [-0.17, -0.06, 0.06, 0.16].forEach((x, i) => {
      mesh(ball(0.1), m, head, [x, 0.285 - Math.abs(x) * 0.35, 0.12], [0.85, 0.72, 1]).rotation.z = 0.35 - i * 0.2;
    });
    [-1, 1].forEach((s) => (mesh(ball(0.05), m, head, [s * 0.042, -0.072, 0.282], [1.15, 0.42, 0.5]).rotation.z = s * -0.25));
  },
  curls(head, m) {
    cap(head, m, 0.8, 0.308);
    for (let i = 0; i < 110; i++) {
      const up = 0.1 + 0.9 * seeded(i + 1);
      const around = seeded(i + 60) * Math.PI * 2;
      const flat = Math.sqrt(1 - up * up);
      const z = Math.cos(around) * flat;
      if (z > 0.35 && up < 0.6) continue;
      mesh(ball(0.07 + 0.02 * seeded(i + 9)), m, head, [Math.sin(around) * flat * 0.31, up * 0.32, z * 0.31 - 0.02]);
    }
  },
  braid(head, m) {
    cap(head, m, 0.58);
    [0, 1, 2, 3, 4].forEach((i) => mesh(ball(0.085 - i * 0.008), m, head, [0.285 - i * 0.008, -0.05 - i * 0.11, -0.02 + i * 0.045]));
    mesh(ball(0.17), m, head, [-0.05, 0.235, 0.14], [1.3, 0.52, 0.8]).rotation.z = 0.22;
    mesh(ball(0.12), m, head, [0.17, 0.19, 0.13], [0.9, 0.6, 0.8]).rotation.z = -0.7;
  },
};

function makeFace(head, o) {
  const dark = clay(0x1d1a22, 0.18);
  const eyes = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * 0.108, 0.02, 0.268);
    head.add(eye);
    mesh(ball(0.04), dark, eye, [0, 0, 0], [0.92, 1.35, 0.5]);
    mesh(ball(0.013), new THREE.MeshBasicMaterial({ color: 0xffffff }), eye, [0.013, 0.02, 0.02]);
    return eye;
  });
  const brows = [-1, 1].map((s) => mesh(new THREE.CapsuleGeometry(0.012, 0.06, 6, 10), clay(o.hair), head, [s * 0.112, 0.115, 0.272]));
  mesh(ball(0.03), clay(o.skin), head, [0, -0.035, 0.298]);
  [-1, 1].forEach((s) => mesh(ball(0.045), clay(0xf08a7a, 0.9, { transparent: true, opacity: 0.38 }), head, [s * 0.178, -0.065, 0.222], [1, 0.7, 0.3]).castShadow = false);
  [-1, 1].forEach((s) => mesh(ball(0.05), clay(o.skin), head, [s * 0.298, -0.01, 0], [0.5, 1, 0.8]));
  const line = mesh(new THREE.TorusGeometry(0.052, 0.0095, 8, 24, Math.PI), dark, head, [0, -0.1, 0.277]);
  const open = mesh(ball(0.055), clay(0x5a1420, 0.5), head, [0, -0.135, 0.258]);
  return { eyes, brows, line, open };
}

function setFace(face, p) {
  face.eyes.forEach((eye, i) => {
    eye.scale.y = Math.max(0.08, 1 - p.blink);
    eye.position.x = (i ? 1 : -1) * 0.108 + p.look[0] * 0.02;
    eye.position.y = 0.02 + p.look[1] * 0.02;
  });
  face.brows.forEach((brow, i) => {
    brow.position.y = 0.115 + Math.abs(p.brow) * 0.018 + (p.brow > 0 ? p.brow * 0.02 : 0);
    brow.rotation.z = Math.PI / 2 + (i ? -1 : 1) * (p.brow < 0 ? p.brow * 0.45 : 0.12);
  });
  const talking = p.mouth > 0.12;
  face.line.visible = !talking;
  face.line.scale.y = -p.smile * 0.75;
  face.line.position.y = -0.122 + p.smile * 0.014;
  face.open.visible = talking;
  face.open.scale.set(0.75 + 0.3 * p.smile, 0.18 + 0.62 * p.mouth, 0.45);
}

/** Makes a toy-like person. Call set() with a pose in every frame. */
export function makePerson(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const neck = new THREE.Group();
  root.add(body);
  body.add(neck);
  neck.position.y = 0.52;
  neck.add(head);
  head.position.y = 0.32;
  const outline = [[0, -0.11], [0.15, -0.1], [0.195, -0.03], [0.19, 0.14], [0.188, 0.32], [0.165, 0.43], [0.1, 0.505], [0, 0.52]];
  const curve = new THREE.SplineCurve(outline.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y));
  mesh(new THREE.LatheGeometry(curve, 40), clay(o.top), body, [0, 0, 0], [1, 1, 0.8]);
  mesh(ball(0.17), clay(o.legs), body, [0, -0.05, 0], [1.08, 0.7, 0.88]);
  mesh(new THREE.TorusGeometry(0.085, 0.032, 12, 28), clay(o.collar ?? o.top), body, [0, 0.5, 0.005]).rotation.x = Math.PI / 2;
  mesh(ball(0.3), clay(o.skin), head, [0, 0, 0], [1, 1.02, 0.97]);
  HAIR[o.style](head, clay(o.hair, 0.75));
  const face = makeFace(head, o);
  if (o.glasses) {
    [-1, 1].forEach((s) => mesh(new THREE.TorusGeometry(0.078, 0.011, 10, 32), clay(0x26303f, 0.3), head, [s * 0.108, 0.018, 0.293]));
    mesh(new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), clay(0x26303f, 0.3), head, [0, 0.03, 0.305]).rotation.z = Math.PI / 2;
  }
  const arm = { a: 0.235, b: 0.225, thick: 0.058, color: o.top, lower: o.sleeve ?? o.top, end: o.skin };
  const leg = { a: 0.28, b: 0.27, thick: 0.074, color: o.legs, lower: o.shin ?? o.legs, end: o.shoes ?? 0xffffff, foot: true };
  const [right, left] = [makeLimb(body, arm), makeLimb(body, arm)];
  const [legR, legL] = [makeLimb(root, leg), makeLimb(root, leg)];
  return {
    root, head, body, handR: right.end, handL: left.end,
    set(pose) {
      const p = { ...REST, ...pose };
      const hip = HIP + p.y;
      body.position.y = hip;
      body.rotation.set(p.lean, p.twist, p.tilt);
      neck.rotation.set(-p.head[1] - p.lean * 0.6, p.head[0], p.head[2]);
      right.reach([-0.185, 0.4, 0], p.hr, [-0.7, -0.6, -0.5]);
      left.reach([0.185, 0.4, 0], p.hl, [0.7, -0.6, -0.5]);
      legR.reach([-0.095, hip - 0.04, 0], [p.fr[0], p.fr[1] + 0.1, p.fr[2]], [-0.1, 0.1, 1]);
      legL.reach([0.095, hip - 0.04, 0], [p.fl[0], p.fl[1] + 0.1, p.fl[2]], [0.1, 0.1, 1]);
      setFace(face, { ...p, blink: clamp(p.blink) });
    },
  };
}
