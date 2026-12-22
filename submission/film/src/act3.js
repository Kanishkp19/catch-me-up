import * as THREE from "three";
import { bump, clamp, lerp, mesh, mix3, pop, ramp, sign } from "./util.js";
import { box } from "./props.js";
import { BOTH, HELPER, NEAR, glide, panel } from "./act2.js";
import { BEN, DESK, SIT, blend, floating, poses, typing, walking, wave } from "./poses.js";
import { smallNote } from "./over.js";

function morning(d, hour) {
  d.use("office");
  d.sets.office.light(d.lights, 1);
  d.sets.office.clock.show(hour);
}

export const leo = {
  iris: true,
  build(d) {
    const map = d.makeGroup(d.world);
    ["#fff3d6", "#ffe7b5", "#fff3d6"].forEach((color, i) => (mesh(box(0.2, 0.36, 0.01, 0.004), color, map, [(i - 1) * 0.195, 0, i === 1 ? 0.02 : 0]).rotation.y = (i - 1) * 0.3));
    const marks = [-0.35, 0, 0.35].map((x, i) => {
      const mark = sign(["?"], 0.3, { color: "#e4572e" });
      mark.userData.at = [x, i === 1 ? 0.22 : 0.08];
      d.world.add(mark);
      return mark;
    });
    return { map, marks, hide: () => [map, ...marks].forEach((x) => (x.visible = false)) };
  },
  play(d, t, { lines, end, made }) {
    morning(d, 9.05);
    const x = lerp(3.3, 1.35, ramp(t, 0, 1.5));
    const still = ramp(t, 1.3, 1.7);
    const reading = { hr: [-0.24, 0.3, 0.34], hl: [0.24, 0.3, 0.34], brow: 0.8, smile: -0.3, head: [0.3 * Math.sin(t * 2.2), 0, 0.08] };
    const glad = { hr: [-0.24, 0.2, 0.34], hl: [0.24, 0.2, 0.34], brow: 1, smile: 1, head: [-0.55, 0.1, 0], look: [-0.8, 0.3] };
    d.act("leo", [x, 0, 1.2, lerp(-1.4, -0.15, still)], poses(t, [[0, blend(walking(t), reading, still)], [lines[1] - 0.2, glad]]));
    made.map.visible = true;
    made.map.position.set(x + 0.02 - 0.2 * (1 - still), lerp(0.88, 0.8, ramp(t, lines[1], lines[1] + 0.4)), 1.2 + 0.45);
    made.map.rotation.set(-0.35, lerp(-1.4, -0.15, still), 0);
    made.marks.forEach((mark, i) => {
      const k = pop(t, lines[0] + 2 + i * 0.2) * (1 - ramp(t, lines[1] - 0.4, lines[1]));
      mark.visible = k > 0.01;
      mark.scale.setScalar(Math.max(0.001, k));
      mark.position.set(x + mark.userData.at[0], 1.95 + mark.userData.at[1] + 0.03 * Math.sin(t * 5 + i), 1.2);
    });
    const fly = ramp(t, lines[1] - 0.6, lines[1] + 0.1);
    d.act("lumi", floating(t, [...mix3([-3.4, 3.4, 0.4], [0.45, 1.5, 1.25], fly), 0.5]), { hr: [-0.45, 0.2 + 0.06 * Math.sin(t * 12), 0.1], sway: 0.4 * (1 - fly) });
    d.act("ben", BEN, typing(t));
    d.film(t, [[0, [1.0, 1.7, 6.6], [0.7, 1.2, 0]], [2.2, [1.15, 1.55, 4.9], [1.05, 1.25, 0.8]], [end, [0.95, 1.55, 4.6], [0.9, 1.3, 0.9]]]);
  },
};

export const course = {
  iris: true,
  play(d, t, { lines }) {
    d.use("kitchen");
    const { jars, drawer } = d.sets.kitchen;
    const [pantry, till, screen] = [lines[0] + 1.9, lines[0] + 3.6, lines[1] - 0.25];
    jars.forEach((jar, i) => (jar.scale.y = 1 + 0.22 * bump(t, pantry + i * 0.05, pantry + 0.4 + i * 0.05)));
    drawer.position.z = 0.05 + 0.36 * ramp(t, till + 0.2, till + 0.45);
    const at = mix3(mix3([-0.4, 1.72, 0.1], [-0.42, 1.65, -0.1], ramp(t, pantry - 0.5, pantry)), [0.95, 2.0, -0.1], ramp(t, till - 0.5, till));
    const left = ramp(t, pantry - 0.3, pantry) * (1 - ramp(t, till - 0.5, till));
    const right = ramp(t, till - 0.2, till + 0.1);
    d.act("lumi", floating(t, [...at, 0]), { chef: pop(t, 0.05), hr: [lerp(-0.4, -0.46, left), lerp(-0.1, 0.05, left), 0.1], hl: [lerp(0.4, 0.46, right), lerp(-0.1, 0, right), 0.1] });
    d.act("leo", [lerp(0.5, 0, ramp(t, screen - 0.3, screen + 0.2)), 0, 0.75, 0], poses(t, [[0, { hr: [-0.12, 0.25, 0.3], hl: [0.12, 0.25, 0.3], head: [-0.2, 0.2, 0], look: [0, 1] }], [pantry, { head: [-0.6, 0.1, 0], look: [-1, 0], hr: [-0.12, 0.25, 0.3], hl: [0.12, 0.25, 0.3] }], [till, { head: [0.6, 0.1, 0], look: [1, 0], hr: [-0.12, 0.25, 0.3], hl: [0.12, 0.25, 0.3] }], [lines[1] - 0.1, { hr: [-0.36, 0.7, 0.2], hl: [0.36, 0.7, 0.2], smile: 1, brow: 1, y: 0.02 }, 0.25]]));
    panel(d, t, screen, [1.95, 1.4, 1.3]);
    d.screen.draw("kitchen", [400, 235, 720], { boxes: [[414, 268, 668, 222, ramp(t, screen + 0.5, screen + 0.9)]] });
    d.film(t, [[0, [0.15, 1.7, 5.4], [0.15, 1.2, -0.2]], [pantry - 0.4, [0.05, 1.65, 4.9], [0.05, 1.25, -0.3]], [pantry + 0.2, [-0.7, 1.6, 4.2], [-0.75, 1.3, -0.5]], [till - 0.4, [-0.7, 1.6, 4.2], [-0.75, 1.3, -0.5]], [till + 0.2, [0.95, 1.6, 4.2], [1.0, 1.3, -0.5]], [screen, [0.95, 1.6, 4.2], [1.0, 1.3, -0.5]], [screen + 0.6, [1.35, 1.5, 5.3], [1.35, 1.25, 0.6]], [7.9, [1.5, 1.45, 4.8], [1.5, 1.32, 0.9]]]);
  },
};

const LISTEN = { ...SIT, smile: 0.9, brow: 0.4, look: [0.9, 0], head: [0.45, 0, 0] };

export const task = {
  iris: true,
  play(d, t, { lines, end }) {
    morning(d, 9.6);
    const l = lines[0];
    const [guide, files, first] = [l + 4.0, l + 5.3, l + 6.9];
    panel(d, t, 0.1);
    if (t < guide - 0.35) d.screen.draw("task1", glide(t, [[0, [20, 50, 860]], [l + 1.9, [20, 180, 860]]]), { boxes: [[36, 104, 510, 42, ramp(t, l + 0.9, l + 1.2) * (1 - ramp(t, l + 1.8, l + 2.1))], [36, 344, 766, 372, ramp(t, l + 2.6, l + 3)]] });
    else d.screen.draw("steps", glide(t, [[0, [40, 300, 720]], [files - 0.5, [40, 640, 720]], [first - 0.5, [40, 768, 720]]]), { boxes: [[84, 470, 672, 126, ramp(t, guide, guide + 0.3) * (1 - ramp(t, files - 0.4, files - 0.1))], [84, 866, 672, 232, ramp(t, files + 0.2, files + 0.5) * (1 - ramp(t, first - 0.4, first - 0.1))], [84, 1136, 672, 82, ramp(t, first + 0.1, first + 0.4)]] });
    d.act("lumi", floating(t, HELPER), { size: 0.62, hl: [0.44, 0.2, 0.12] });
    d.act("leo", DESK, { ...typing(t), ...LISTEN });
    d.act("ben", BEN, typing(t));
    d.film(t, [[0, [1.4, 1.55, 6.3], [1.4, 1.22, 0.3]], [l + 1.0, ...BOTH], [l + 1.9, ...NEAR], [end, [2.13, 1.42, 4.42], [2.13, 1.33, 1]]]);
  },
};

export const rovo = {
  play(d, t, { end }) {
    morning(d, 9.8);
    panel(d, 99);
    d.screen.draw("rovo2", glide(t, [[0, [128, 0, 1152]], [0.3, [745, 40, 535]]]), { boxes: [[868, 238, 392, 86, ramp(t, 1.3, 1.6)]] });
    d.act("lumi", floating(t, HELPER), { size: 0.62, hl: [0.44, 0.2, 0.12] });
    d.act("leo", DESK, { ...typing(t, 1.3), smile: 1, look: [0.9, 0], head: [0.4, 0, 0] });
    d.act("ben", BEN, typing(t));
    d.film(t, [[0, [1.9, 1.48, 5.2], [1.9, 1.3, 0.6]], [1.4, ...NEAR], [end, ...NEAR]]);
  },
};

const HEAVY = 8229;

export const how = {
  iris: true,
  build(d) {
    const { place, body, trays } = d.sets.machine;
    const board = d.makeBoard(body, 0.92, 0.42);
    board.group.position.set(0.05, 1.42, 0.56);
    const big = d.makeBoard(place, 2.6, 0.95);
    big.group.position.set(0.6, 2.75, -0.7);
    trays.forEach((tray, i) => {
      const label = d.makeBoard(tray, 0.68, 0.17);
      label.group.position.set(0, 0.44, 0.35);
      label.write(["7 to explain", "4 routine"][i]);
    });
    const curve = new THREE.CatmullRomCurve3([[2.72, 1.24, 0.56], [2.55, 0.98, 0.95], [1.7, 0.92, 1.05], [0.95, 0.8, 0.5]].map((p) => new THREE.Vector3(...p)));
    const thread = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.014, 8), new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false }));
    place.add(thread);
    const card = d.makeBoard(place, 0.72, 0.5, { back: "#fffdf7", color: "#26303f", small: "#e4572e" });
    card.group.position.set(2.78, 1.5, 0.5);
    card.write("Why?", "in simple words");
    return { board, big, thread, card };
  },
  play(d, t, { lines, end, made }) {
    d.use("machine");
    const { sheets, rollers, gears, lamp, body } = d.sets.machine;
    const [count, explain, link, heavy] = [lines[0] + 1.6, lines[0] + 5.2, lines[0] + 11.4, lines[1]];
    const pull = t > heavy ? 3.2 : 1;
    rollers.forEach((roller) => (roller.rotation.y = -t * 4 * pull));
    gears.forEach((gear, i) => (gear.rotation.z = (i ? -1.35 : 1) * t * 2 * pull));
    lamp.material.emissiveIntensity = 0.6 + 0.8 * Math.max(0, Math.sin(t * 7));
    body.position.y = 0.012 * Math.abs(Math.sin(t * 9 * pull));
    let counted = 0;
    sheets.forEach((sheet, i) => {
      const enter = count - 0.4 + i * 0.27;
      const out = enter + 0.5;
      if (t >= enter) counted = i + 1;
      const routine = [2, 5, 8, 10].includes(i);
      const inTray = routine ? i / 3 : i / 2;
      const stop = [routine ? 1.9 : 0.95, 0.56 + inTray * 0.03, 0.35];
      const k = clamp((t - out) / 0.7);
      sheet.visible = t < enter || t > out;
      if (t < enter) sheet.position.set(-1.15 - (enter - t) * 1.65, 1.12, 0);
      else sheet.position.set(lerp(0.25, stop[0], k), lerp(1.15, stop[1], k * k) + 0.5 * Math.sin(Math.PI * k), lerp(0, stop[2], k));
      sheet.rotation.set(t < enter ? 0 : -Math.PI / 2 * k, t < enter ? 0.5 : 0, 0);
    });
    if (t > heavy) d.papers.slice(0, 14).forEach((paper, i) => {
      paper.visible = true;
      paper.scale.setScalar(1);
      paper.position.set(-7.2 + ((t * 5 + i * 0.44) % 6.16), 1.12, 0);
      paper.rotation.set(0, 0.5, 0);
    });
    const heap = Math.round(HEAVY * ramp(t, heavy + 0.4, heavy + 3)).toLocaleString("en-US");
    made.board.write(t < heavy + 0.4 ? `${counted} / 11` : heap);
    made.big.group.scale.setScalar(Math.max(0.001, pop(t, heavy + 0.9)));
    made.big.write(heap, "commits, every one accounted for");
    made.card.group.scale.setScalar(Math.max(0.001, pop(t, explain + 0.6) * (1 - ramp(t, heavy, heavy + 0.4))));
    made.thread.visible = t > link && t < heavy;
    made.thread.geometry.setDrawRange(0, Math.floor(90 * ramp(t, link, link + 0.9)) * 48);
    const come = ramp(t, explain - 0.6, explain + 0.2);
    d.act("lumi", floating(t, [...mix3([4.6, 2.3, 0.6], [2.05, 1.62, 0.45], come), 0.1]), { hl: [0.44, 0.02 + 0.05 * Math.sin(t * 9) * (t < link ? 1 : 0), 0.14], hr: [-0.4, t > link ? -0.28 : -0.1, 0.12] });
    d.film(t, [[0, [-1.6, 1.8, 6.2], [-1.5, 1.05, 0]], [count + 1.4, [-0.6, 1.7, 5.4], [-0.5, 1.05, 0]], [explain - 0.7, [0.1, 1.7, 5.3], [0.2, 1.05, 0]], [explain + 0.4, [1.75, 1.6, 4.5], [1.7, 1.08, 0.3]], [heavy - 0.2, [1.8, 1.55, 4.2], [1.75, 1.08, 0.3]], [heavy + 0.9, [0.1, 1.95, 7.4], [0.05, 1.6, 0]], [end, [0.05, 1.95, 7.0], [0.05, 1.62, 0]]]);
  },
  note(c, t, lines) {
    smallNote(c, "Our own test on a real open-source project", ramp(t, lines[1] + 1, lines[1] + 1.5));
  },
};

export const home = {
  iris: true,
  play(d, t, { lines, end }) {
    morning(d, 17 + t / 60);
    d.sets.office.light(d.lights, 1, 0.9);
    const go = ramp(t, 0.9, 3.4);
    d.act("maya", [lerp(1.2, 3.9, go), 0, 0.9, lerp(0.3, 1.45, ramp(t, 0.7, 1.1))], blend({ hr: wave(t), smile: 1, head: [-0.4, 0, 0] }, { ...walking(t), smile: 1 }, ramp(t, 0.7, 1.1)));
    d.act("ben", BEN, poses(t, [[0, { ...SIT, hr: wave(t), smile: 1, look: [1, 0], head: [0.4, 0, 0] }], [lines[1] - 0.3, { ...SIT, smile: 0.3, brow: 0.9, hr: [-0.3, 0.6, 0.28], look: [0.9, 0.4], head: [0.4, 0.1, 0] }], [lines[2] + 0.3, { ...SIT, smile: 1, brow: 1, hr: [-0.38, 0.8, 0.12], hl: [0.38, 0.8, 0.12] }]]));
    const fly = ramp(t, lines[1] - 0.2, lines[1] + 0.8);
    d.act("lumi", floating(t, [...mix3([0.4, 1.6, 0.6], [-1.45, 1.5, 0.15], fly), lerp(0.3, -0.45, fly)]), { hr: [-0.45, 0.2 + 0.06 * Math.sin(t * 11), 0.1], hl: [0.42, 0.05, 0.1] });
    d.film(t, [[0, [0.7, 1.75, 6.4], [0.5, 1.2, 0]], [lines[1] - 0.3, [0.5, 1.75, 6.2], [0.4, 1.2, 0]], [lines[1] + 0.6, [-1.75, 1.5, 3.3], [-1.95, 1.28, -0.3]], [end, [-1.75, 1.48, 3.0], [-1.95, 1.3, -0.3]]]);
  },
};

export const end = {
  iris: true,
  build(d) {
    const { place } = d.sets.beach;
    const title = sign(["Catch Me Up"], 0.78, { color: "#ffffff", size: 260 });
    title.position.set(0, 2.62, 0.2);
    const line = sign(["Understand the code, not just the commits."], 0.19, { color: "#123a54" });
    line.position.set(0, 2.14, 0.25);
    place.add(title, line);
    return { title, line, hide: () => [title, line].forEach((x) => (x.visible = false)) };
  },
  play(d, t, { made }) {
    d.use("beach");
    d.sets.beach.move(d.time, false);
    [made.title, made.line].forEach((x, i) => {
      x.visible = true;
      x.scale.setScalar(Math.max(0.001, pop(t, 0.7 + i * 0.6, 0.6)));
    });
    const hop = (n) => 0.05 * Math.max(0, Math.sin(t * 5 + n));
    const cheer = (n) => ({ hr: [-0.4 + 0.08 * Math.sin(t * 9 + n), 0.78, 0.12], smile: 1, y: hop(n) - 0.01, brow: 0.5 });
    [["ben", -1.6, 0.25], ["asha", -0.75, 0.1], ["maya", 0.85, -0.1], ["leo", 1.7, -0.25]].forEach(([name, x, turn], i) => d.act(name, [x, 0, 1.35, turn], cheer(i * 1.4)));
    d.act("lumi", floating(t, [0.05, 1.35, 1.5]), { hr: [-0.42, 0.2 + 0.08 * Math.sin(t * 10), 0.1], hl: [0.42, 0.2 - 0.08 * Math.sin(t * 10), 0.1], sway: 0.3 * Math.sin(t * 5) });
    d.film(t, [[0, [0, 1.6, 7.8], [0, 1.45, 0]], [6.2, [0, 1.6, 7.0], [0, 1.5, 0]]]);
  },
  note(c, t) {
    smallNote(c, "Characters are made up. Voices are computer-made.", ramp(t, 2.2, 2.8));
  },
};
