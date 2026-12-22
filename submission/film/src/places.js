import * as THREE from "three";
import { ball, clay, mesh, painted, seeded } from "./util.js";
import { box, makePaper, makePlant } from "./props.js";

const cyl = (a, b, h, n = 32) => new THREE.CylinderGeometry(a, b, h, n);

function ground(place, color, wall) {
  mesh(new THREE.CircleGeometry(16, 60), clay(color, 0.95), place, [0, 0, 0]).rotation.x = -Math.PI / 2;
  if (!wall) return;
  const back = mesh(cyl(9, 9, 12, 60), clay(wall, 1, { side: THREE.BackSide }), place, [0, 5, 0]);
  back.castShadow = false;
}

function makePalm(place, at, lean) {
  const palm = new THREE.Group();
  palm.position.set(...at);
  place.add(palm);
  const bend = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map((i) => new THREE.Vector3(lean * i * i * 0.056, i * 0.78, 0)));
  mesh(new THREE.TubeGeometry(bend, 40, 0.095, 16), "#b98457", palm);
  for (let i = 1; i < 12; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.095, 0.014, 8, 24), "#94633c", palm, bend.getPoint(i / 12).toArray());
    ring.rotation.x = Math.PI / 2;
  }
  const top = new THREE.Group();
  top.position.set(lean * 0.9, 3.1, 0);
  palm.add(top);
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.Group();
    leaf.rotation.order = "YXZ";
    leaf.rotation.set(1.25 + 0.35 * seeded(i), (i / 9) * Math.PI * 2, 0);
    top.add(leaf);
    mesh(ball(0.2), i % 2 ? "#3f9f63" : "#57b978", leaf, [0, 0.7, 0], [0.85, 4, 0.18]);
  }
  [-0.12, 0.1].forEach((x) => mesh(ball(0.11), "#7a4a2a", top, [x, -0.1, 0.12]));
  return top;
}

export function makeBeach(world) {
  const place = new THREE.Group();
  world.add(place);
  ground(place, "#f7d9a0");
  const sky = painted(16, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    [[0, "#4fb7ea"], [0.5, "#a9e2f5"], [0.62, "#fff0cf"], [1, "#ffe6b8"]].forEach(([at, color]) => g.addColorStop(at, color));
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 512);
  });
  mesh(new THREE.PlaneGeometry(50, 20), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }), place, [0, 3, -13]).castShadow = false;
  const sea = [0, 1, 2, 3].map((i) => mesh(box(40, 0.14, 2.6, 0.06), ["#7fd8d8", "#4cc3cf", "#2fa9c4", "#1f8fb5"][i], place, [0, 0.02 + i * 0.05, -3.4 - i * 2.2]));
  const foam = mesh(box(40, 0.08, 0.3, 0.04), "#ffffff", place, [0, 0.07, -2.1]);
  const sun = mesh(ball(0.8), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false }), place, [3.6, 5.1, -12]);
  sun.castShadow = false;
  const top = makePalm(place, [-2.5, 0, -1], 1);
  const seat = new THREE.Group();
  place.add(seat);
  mesh(cyl(0.03, 0.03, 2.3), "#fffaf0", seat, [1.35, 1.1, -0.6]).rotation.z = 0.12;
  for (let i = 0; i < 8; i++) mesh(new THREE.ConeGeometry(1.15, 0.5, 4, 1, true, (i * Math.PI) / 4, Math.PI / 4), clay(i % 2 ? 0xfffaf0 : 0xe4572e, 0.8, { side: THREE.DoubleSide }), seat, [1.22, 2.3, -0.6]);
  mesh(box(0.62, 0.1, 1.25, 0.05), "#ffffff", seat, [0.3, 0.38, 0.25]);
  mesh(box(0.62, 0.9, 0.1, 0.05), "#ffffff", seat, [0.3, 0.78, -0.4]).rotation.x = -0.4;
  [[0.06, -0.2], [0.54, -0.2], [0.06, 0.75], [0.54, 0.75]].forEach(([x, z]) => mesh(cyl(0.025, 0.025, 0.36), "#d9a36c", seat, [x, 0.18, z]));
  mesh(ball(0.2), "#e63946", place, [-1.1, 0.2, 0.9]);
  mesh(new THREE.TorusGeometry(0.2, 0.03, 10, 30), "#ffffff", place, [-1.1, 0.2, 0.9]).rotation.x = 0.7;
  return {
    place,
    /** Moves the sea and the palm. The chair is put away for the last scene. */
    move(t, chair = true) {
      seat.visible = chair;
      sun.position.x = chair ? 3.6 : 6.6;
      top.parent.position.x = chair ? -2.5 : -3.7;
      sea.forEach((wave, i) => {
        wave.position.y = 0.02 + i * 0.05 + 0.05 * Math.sin(t * 1.5 + i);
        wave.position.z = -3.4 - i * 2.2 + 0.18 * Math.sin(t * 1.1 + i);
      });
      foam.position.z = -2.0 + 0.22 * Math.sin(t * 1.1);
      top.rotation.z = 0.05 * Math.sin(t * 1.6);
    },
  };
}

/** A plain round stage for the numbers. */
export function makeStage(world) {
  const place = new THREE.Group();
  world.add(place);
  ground(place, "#3a4a78", "#2b3860");
  const spots = Array.from({ length: 10 }, (_, i) => {
    const at = [((i % 5) - 2) * 0.86 + (i > 4 ? 0.2 : -0.2), 0, i > 4 ? -0.95 : 0.1];
    mesh(cyl(0.34, 0.38, 0.1), i > 4 ? "#5a6da8" : "#6d81bf", place, [at[0], 0.05, at[2]]);
    return at;
  });
  return { place, spots };
}

export function makeKitchen(world) {
  const place = new THREE.Group();
  world.add(place);
  ground(place, "#e9c9a5", "#bfe3d8");
  mesh(box(5.2, 0.9, 0.7, 0.05), "#fffaf0", place, [0.2, 0.45, -0.8]);
  mesh(box(5.4, 0.08, 0.84, 0.03), "#d9a36c", place, [0.2, 0.93, -0.8]);
  const pantry = new THREE.Group();
  pantry.position.set(-1.45, 0.97, -1);
  place.add(pantry);
  [0.02, 0.5, 0.98].forEach((y) => mesh(box(1.5, 0.05, 0.4), "#b97f4d", pantry, [0, y, 0]));
  [-0.75, 0.75].forEach((x) => mesh(box(0.05, 1.05, 0.4), "#b97f4d", pantry, [x, 0.5, 0]));
  const jars = Array.from({ length: 10 }, (_, i) => {
    const jar = new THREE.Group();
    jar.position.set(-0.56 + (i % 5) * 0.28, i > 4 ? 0.53 : 0.05, 0.02);
    pantry.add(jar);
    mesh(cyl(0.1, 0.1, 0.24), ["#e4572e", "#f2c14e", "#2f8f83", "#7b4fb5", "#f4a259"][(i * 3) % 5], jar, [0, 0.12, 0]);
    mesh(cyl(0.085, 0.085, 0.05), "#fffaf0", jar, [0, 0.265, 0]);
    return jar;
  });
  const till = new THREE.Group();
  till.position.set(1.7, 0.97, -0.75);
  place.add(till);
  mesh(box(0.8, 0.34, 0.55, 0.04), "#e4572e", till, [0, 0.17, 0]);
  mesh(box(0.72, 0.4, 0.2, 0.04), "#f2c14e", till, [0, 0.52, -0.12]).rotation.x = -0.25;
  const drawer = mesh(box(0.68, 0.14, 0.5, 0.03), "#fffaf0", till, [0, 0.12, 0.05]);
  for (let i = 0; i < 9; i++) mesh(ball(0.035), "#ffffff", till, [-0.18 + (i % 3) * 0.18, 0.44 + Math.floor(i / 3) * 0.1, 0.02 - Math.floor(i / 3) * 0.025]);
  makePlant(place, [0.35, 0.97, -0.95], 0.8);
  return { place, jars, drawer };
}

/** The machine that counts and sorts every change. */
export function makeMachine(world) {
  const place = new THREE.Group();
  world.add(place);
  ground(place, "#e8c9ae", "#cfe0f2");
  mesh(box(8, 0.12, 0.7, 0.05), "#33415c", place, [-3.2, 0.85, 0]);
  const rollers = Array.from({ length: 13 }, (_, i) => {
    const roller = mesh(cyl(0.06, 0.06, 0.74, 12), "#9fb0cc", place, [-6.3 + i * 0.44, 0.74, 0]);
    roller.rotation.x = Math.PI / 2;
    return roller;
  });
  [-3.4, -1.7].forEach((x) => mesh(box(0.1, 0.8, 0.5), "#5c6b8a", place, [x, 0.4, 0]));
  const body = new THREE.Group();
  body.position.set(-0.45, 0, 0);
  place.add(body);
  mesh(box(1.35, 1.75, 1.05, 0.14), "#2f8f83", body, [0, 0.95, 0]);
  mesh(box(1.45, 0.14, 1.15, 0.06), "#256f66", body, [0, 0.1, 0]);
  mesh(box(0.1, 0.62, 0.62, 0.04), "#1d2b38", body, [-0.66, 1.15, 0]);
  mesh(cyl(0.05, 0.05, 0.32), "#33415c", body, [0.3, 1.95, 0]);
  const lamp = mesh(ball(0.1), clay(0xffb547, 0.4, { emissive: 0xff8a1f, emissiveIntensity: 1 }), body, [0.3, 2.15, 0]);
  const gears = [[-0.27, 0.58, 0.2, "#f2c14e"], [0.12, 0.5, 0.15, "#e4572e"]].map(([x, y, r, color]) => {
    const gear = new THREE.Group();
    gear.position.set(x, y, 0.56);
    body.add(gear);
    mesh(cyl(r, r, 0.06), color, gear).rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) mesh(box(0.07, 0.07, 0.06), color, gear, [Math.cos((i * Math.PI) / 4) * r * 1.08, Math.sin((i * Math.PI) / 4) * r * 1.08, 0]);
    return gear;
  });
  const trays = [["#f2c14e", 0.95], ["#9fb0cc", 1.9]].map(([color, x]) => {
    const tray = new THREE.Group();
    tray.position.set(x, 0, 0.35);
    place.add(tray);
    mesh(box(0.72, 0.07, 0.6), color, tray, [0, 0.5, 0]);
    [-0.35, 0.35].forEach((q) => mesh(box(0.05, 0.3, 0.6), color, tray, [q, 0.62, 0]));
    mesh(cyl(0.05, 0.12, 0.5), "#5c6b8a", tray, [0, 0.25, 0]);
    return tray;
  });
  const sheets = Array.from({ length: 11 }, (_, i) => makePaper(place, i, 1.05));
  return { place, rollers, body, lamp, gears, trays, sheets };
}
