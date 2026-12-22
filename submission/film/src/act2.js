import * as THREE from "three";
import { bump, clamp, lerp, mix3, pop, ramp, seeded } from "./util.js";
import { DESK, SIT, floating, poses, typing } from "./poses.js";
import { rain } from "./act1.js";

const PANEL = [2.5, 1.38, 1];
export const HELPER = [1.02, 0.8, 1.36, 0.25];
export const NEAR = [[2.11, 1.42, 4.5], [2.11, 1.32, 1]];
export const BOTH = [[1.72, 1.5, 5.75], [1.72, 1.27, 0.4]];

/** Puts the floating app screen in place. */
export function panel(d, t, from = 0, at = PANEL) {
  const k = pop(t, from, 0.6);
  d.screen.root.visible = k > 0.01;
  d.screen.root.scale.setScalar(Math.max(0.001, k));
  d.screen.root.position.set(at[0], at[1] + 0.015 * Math.sin(d.time * 1.6), at[2]);
  d.screen.root.rotation.set(0, -0.1 + 0.02 * Math.sin(d.time * 0.9), 0);
}

/** Moves the visible part of the app from one place to the next. */
export const glide = (t, list) => list.slice(1).reduce((now, [at, crop]) => mix3(now, crop, ramp(t, at, at + 0.8)), list[0][1]);

function night(d, hour = 20.6) {
  d.use("office");
  d.sets.office.light(d.lights, 0);
  d.sets.office.clock.show(hour);
}

export const spark = {
  build(d) {
    const dots = Array.from({ length: 26 }, () => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }));
      d.world.add(dot);
      return dot;
    });
    return { dots, hide: () => dots.forEach((dot) => (dot.visible = false)) };
  },
  play(d, t, { lines, made }) {
    night(d);
    rain(d, 99, 0, 1);
    const birth = lines[1] - 0.45;
    const up = ramp(t, birth, birth + 0.7);
    d.sets.office.maya.shine.intensity = 0.3 + 2 * bump(t, birth - 0.5, birth + 1);
    const glow = lerp(0.2, 1, up);
    const spot = [lerp(0.2, 1.02, up), lerp(0.95, 1.5, up) + 0.35 * bump(t, birth, birth + 0.9), lerp(0.55, 0.85, up), -0.35];
    const aside = ramp(t, lines[2] - 0.5, lines[2] + 0.2);
    if (t > birth) d.act("lumi", floating(t, [...mix3(spot.slice(0, 3), [-0.55, 1.65, 0.9], aside), lerp(-0.35, 0.4, aside)]), { size: Math.max(0.05, pop(t, birth, 0.6)), glow, hr: [-0.45, 0.18 + 0.05 * Math.sin(t * 12), 0.1], sway: 0.2 * Math.sin(t * 4) });
    made.dots.forEach((dot, i) => {
      const k = clamp((t - birth) / (0.7 + 0.7 * seeded(i)));
      const turn = seeded(i + 3) * Math.PI * 2;
      const far = (0.3 + 0.9 * seeded(i + 20)) * Math.sqrt(k);
      dot.visible = k > 0 && k < 1;
      dot.position.set(0.55 + Math.cos(turn) * far, 1.25 + Math.sin(turn) * far - 0.3 * k * k, 0.8);
      dot.scale.setScalar(1.4 * (1 - k) + 0.1);
    });
    d.act("maya", DESK, poses(t, [
      [0, { ...SIT, hr: [-0.13, 0.5, 0.33], hl: [0.13, 0.5, 0.33], smile: -0.9, brow: 0.6, lean: 0.1, head: [0, -0.1, 0.12] }],
      [birth, { ...SIT, hr: [-0.36, 0.55, 0.3], hl: [0.36, 0.55, 0.3], smile: 0.9, brow: 1, look: [0.9, 0.3], head: [0.45, 0.05, 0], lean: -0.08 }, 0.25],
      [lines[2], { ...SIT, smile: 1, brow: 0.4, look: [1, 0], head: [0.5, 0, 0] }],
    ]));
    panel(d, t, lines[2] + 0.1);
    d.screen.draw("start", glide(t, [[0, [0, 0, 1152]], [lines[2] + 1.9, [0, 0, 940]]]), { boxes: [[92, 6, 90, 48, ramp(t, lines[2] + 2, lines[2] + 2.4)]] });
    d.film(t, [
      [0, [0.3, 1.5, 3.6], [0.2, 1.2, 0]], [birth, [0.45, 1.45, 3.2], [0.3, 1.2, 0]], [birth + 0.6, [0.65, 1.5, 3.7], [0.55, 1.28, 0.3]],
      [lines[2] - 0.2, [0.65, 1.5, 3.7], [0.55, 1.28, 0.3]], [lines[2] + 0.7, ...BOTH], [9.1, [1.85, 1.48, 5.3], [1.85, 1.3, 0.5]],
    ]);
  },
};

function swirl(d, t, from, goal) {
  rain(d, 99, 0, 1);
  d.papers.slice(0, 78).forEach((paper, i) => {
    const k = ramp(t, from + (i % 26) * 0.045, from + (i % 26) * 0.045 + 0.95);
    if (k <= 0) return;
    const turn = k * 5 + i;
    const wide = Math.sin(Math.PI * k) * (0.45 + 0.35 * seeded(i));
    paper.position.set(lerp(paper.position.x, goal[0], k) + Math.cos(turn) * wide, lerp(paper.position.y, goal[1], k) + 0.3 * wide, lerp(paper.position.z, goal[2], k) + Math.sin(turn) * wide);
    paper.rotation.x += k * 6;
    paper.rotation.y += k * 5;
    paper.scale.setScalar(Math.max(0.001, 1 - k * 0.98));
    paper.visible = k < 1;
  });
}

const ASK = (t, l) => {
  if (t < l[0] + 0.7) return ["start", [70, 100, 860], { cursor: [lerp(760, 635, ramp(t, 0, l[0] + 0.5)), lerp(520, 364, ramp(t, 0, l[0] + 0.5)), ramp(t, l[0] + 0.5, l[0] + 0.7)] }];
  if (t < l[1]) return [t < l[0] + 1.1 ? "away1" : "away2", [70, 222, 790], { boxes: [[98, 540, 716, 88, ramp(t, l[0] + 1.1, l[0] + 1.5)]] }];
  const picked = l[1] + 1.25;
  if (t < picked) return ["tone1", [80, 215, 760], { cursor: [lerp(560, 360, ramp(t, l[1], picked - 0.15)), lerp(600, 362, ramp(t, l[1], picked - 0.15)), ramp(t, picked - 0.15, picked)] }];
  if (t < l[2]) return ["tone2", [80, 215, 760], { boxes: [[274, 334, 172, 44, ramp(t, picked, picked + 0.3)]], cursor: [lerp(360, 195, ramp(t, picked + 0.4, l[2] - 0.2)), lerp(362, 466, ramp(t, picked + 0.4, l[2] - 0.2)), ramp(t, l[2] - 0.2, l[2])] }];
  return [t < l[2] + 0.9 ? "prog1" : "prog2", [60, 110, 900], {}];
};

export const ask = {
  play(d, t, { lines, end }) {
    night(d, 20.62);
    const goal = [-0.55, 1.75, 0.9];
    const hop = ramp(t, lines[2] - 0.5, lines[2]);
    const spot = mix3(HELPER.slice(0, 3), goal, hop);
    swirl(d, t, lines[2] + 0.1, goal);
    panel(d, 99);
    d.screen.draw(...ASK(t, lines));
    d.act("lumi", floating(t, [...spot, lerp(0.25, 0.5, hop)]), { size: 0.62 + 0.38 * hop + 0.12 * bump(t, lines[2], end), hl: [0.45, lerp(0.18, 0.25, hop), 0.12], hr: [-0.42, lerp(-0.16, 0.25, hop), 0.1], sway: 0.3 * Math.sin(t * 5) * hop, glow: 1 + 0.35 * hop });
    d.act("maya", DESK, poses(t, [[0, { ...typing(t), smile: 0.6, look: [0.7, 0], head: [0.4, 0, 0] }], [lines[1], { ...SIT, smile: 1, hr: [-0.34, 0.5, 0.32], look: [0.8, 0], head: [0.35, 0, 0.08] }], [lines[2], { ...SIT, smile: 0.9, brow: 1, look: [-0.8, 0.8], head: [-0.4, 0.25, 0] }]]));
    d.film(t, [[0, ...NEAR], [lines[1] - 0.3, ...NEAR], [lines[1] + 0.2, [2.0, 1.45, 4.9], [2.0, 1.3, 0.8]], [lines[2] - 0.4, [2.0, 1.45, 4.9], [2.0, 1.3, 0.8]], [lines[2] + 0.4, [1.05, 1.7, 6.3], [0.95, 1.3, 0.3]], [end, [1.0, 1.65, 6.0], [0.9, 1.32, 0.3]]]);
  },
};

export const story = {
  build(d) {
    const watch = d.makeBoard(d.world, 1.5, 0.75);
    return { watch, hide: () => (watch.group.visible = false) };
  },
  play(d, t, { lines, end, made }) {
    night(d, 20.63);
    const l = lines[1];
    const gone = 1 - ramp(t, l - 0.4, l - 0.05);
    made.watch.group.visible = gone > 0.01;
    made.watch.group.position.set(1.4, 1.75, 0.6);
    made.watch.group.scale.setScalar(Math.max(0.001, pop(t, 0, 0.3) * gone));
    made.watch.write(`${Math.round(20 * ramp(t, 0.1, 1.35))} seconds`, "measured in our test run");
    panel(d, t, l - 0.3);
    const [eleven, seven, four] = [l + 1.1, l + 3.1, l + 4.6];
    d.screen.draw("story", glide(t, [[0, [60, 60, 1160]], [eleven - 0.5, [800, 222, 500]]]), {
      boxes: [[926, 252, 256, 58, ramp(t, eleven, eleven + 0.3)], [926, 346, 256, 58, ramp(t, seven, seven + 0.3)], [926, 474, 256, 58, ramp(t, four, four + 0.3)]],
    });
    d.act("lumi", floating(t, t < l - 0.3 ? [-0.55, 1.6, 0.9, 0.4] : HELPER), { size: 0.62, hl: [0.44, 0.2 + 0.05 * Math.sin(t * 6), 0.12] });
    d.act("maya", DESK, { ...SIT, smile: 1, brow: 0.5, look: [0.9, 0], head: [0.45, 0.03, 0.04] });
    d.film(t, [[0, [0.6, 1.6, 4.7], [0.5, 1.35, 0.5]], [l - 0.4, [0.65, 1.6, 4.5], [0.55, 1.35, 0.5]], [l + 0.5, ...BOTH], [eleven + 0.2, ...NEAR], [end, [2.13, 1.42, 4.42], [2.13, 1.33, 1]]]);
  },
};

export const why = {
  play(d, t, { lines, end }) {
    night(d, 20.66);
    const l = lines[1];
    const [reason, asha, source] = [l + 0.4, l + 3.6, l + 6.3];
    panel(d, t, l - 0.35);
    d.screen.draw("story", glide(t, [[0, [80, 625, 1000]], [reason, [80, 880, 900]], [source - 0.6, [80, 965, 900]]]), {
      boxes: [[128, 1000, 836, 66, ramp(t, reason + 0.6, reason + 1) * (1 - ramp(t, source - 0.5, source - 0.2))], [128, 1212, 590, 42, ramp(t, source, source + 0.3)]],
    });
    d.act("lumi", floating(t, HELPER), { size: 0.62 * Math.max(0.01, ramp(t, l - 0.5, l - 0.1)), hl: [0.44, 0.22, 0.12] });
    d.act("maya", DESK, poses(t, [[0, { ...SIT, brow: -0.4, smile: 0.1, hr: [-0.1, 0.5, 0.26], look: [0.4, 0.4], head: [0.2, 0.08, 0.12] }], [l, { ...SIT, smile: 0.5, brow: 0.7, look: [0.9, 0], head: [0.45, 0, 0] }]]));
    const enter = ramp(t, asha - 0.2, asha + 0.7);
    if (enter > 0) d.act("asha", [-1.05, 0, 0.75, lerp(1.2, 0.45, enter)], { hr: [-0.42 + 0.08 * Math.sin(t * 11), 0.75, 0.12], smile: 1, size: Math.max(0.01, pop(t, asha - 0.2, 0.5)) });
    const wide = [[1.2, 1.5, 6.7], [1.17, 1.22, 0.4]];
    d.film(t, [[0, [0.35, 1.45, 2.9], [0.2, 1.28, 0]], [l - 0.4, [0.4, 1.45, 2.75], [0.22, 1.28, 0]], [l + 0.3, ...NEAR], [asha - 0.3, ...NEAR], [asha + 0.4, ...wide], [source - 0.8, ...wide], [source - 0.1, ...NEAR], [end, ...NEAR]]);
  },
};

export const honest = {
  play(d, t, { lines, end }) {
    night(d, 20.7);
    const l = lines[1];
    panel(d, t, l - 0.4);
    d.screen.draw("noreason", glide(t, [[0, [70, 150, 900]], [l, [100, 325, 660]]]), { boxes: [[128, 461, 588, 42, ramp(t, l + 0.4, l + 0.8)]] });
    const shrug = ramp(t, l + 0.7, l + 1.1);
    d.act("lumi", floating(t, HELPER), { size: 0.62 * Math.max(0.01, ramp(t, l - 0.5, l - 0.1)), hr: [-0.42, lerp(-0.16, 0.14, shrug), 0.14], hl: [0.42, lerp(0.2, 0.14, shrug), 0.14], sway: 0.15 * Math.sin(t * 4) });
    d.act("maya", DESK, poses(t, [[0, { ...SIT, brow: 0.8, smile: 0.2, hl: [0.34, 0.52, 0.3], look: [0.5, 0.2], head: [0.25, 0, -0.1] }], [l + 1.4, { ...SIT, smile: 1, look: [0.9, 0], head: [0.4, 0, 0.05] }]]));
    d.film(t, [[0, [0.15, 1.42, 2.8], [0.2, 1.28, 0]], [l - 0.3, [0.2, 1.42, 2.7], [0.22, 1.28, 0]], [l + 0.4, ...NEAR], [l + 1.8, ...NEAR], [end, ...BOTH]]);
  },
};

export const coffee = {
  build(d) {
    const board = d.makeBoard(d.world, 1.75, 0.8);
    return { board, hide: () => (board.group.visible = false) };
  },
  play(d, t, { end, made }) {
    night(d, 20.78);
    const { mug, maya } = d.sets.office;
    mug.warm(d.time);
    const lift = ramp(t, 2.9, 3.6) * (1 - ramp(t, 5.2, 5.8));
    d.act("maya", DESK, { ...SIT, smile: 1, blink: lift > 0.9 ? 1 : 0, hr: [-0.2, 0.22, 0.32], hl: [lerp(0.13, 0.24, lift), lerp(0.27, 0.5, lift), lerp(0.42, 0.34, lift)], head: [0.1, 0.05 * lift, 0.06] });
    d.cast.maya.root.updateMatrixWorld(true);
    const hand = d.cast.maya.handL.getWorldPosition(new THREE.Vector3());
    mug.group.position.set(lerp(0.62, hand.x - 0.2 - 0.03, lift), lerp(0.77, hand.y - 0.03, lift), lerp(0.62, hand.z + 0.07, lift));
    maya.shine.intensity = 0.3;
    d.act("lumi", floating(t, [-0.75, 1.55, 0.55, 0.35]), { hr: [-0.42, 0.1, 0.1], hl: [0.42, 0.1 + 0.1 * Math.sin(t * 7), 0.1] });
    made.board.group.visible = t > 0.5;
    made.board.group.position.set(1.45, 1.75, 0.2);
    made.board.group.rotation.y = -0.15;
    made.board.group.scale.setScalar(Math.max(0.001, pop(t, 0.5)));
    made.board.write("5 minutes", "to read two weeks of changes");
    d.film(t, [[0, [0.6, 1.6, 5.1], [0.55, 1.3, 0.2]], [end, [0.55, 1.5, 4.3], [0.6, 1.32, 0.2]]]);
  },
};
