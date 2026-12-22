import { bump, clamp, lerp, mesh, pop, ramp, seeded, sign } from "./util.js";
import { box, makeMug } from "./props.js";
import { BEN, DESK, SIT, blend, poses, typing, walking, wave } from "./poses.js";
import { smallNote } from "./over.js";

const HEAP = Array.from({ length: 78 }, (_, i) => {
  const around = seeded(i + 5) * Math.PI * 2;
  const far = 0.62 + 0.75 * seeded(i + 41);
  const level = (i / 78) * 0.62 * (1.25 - far * 0.6);
  return { x: 0.25 + Math.cos(around) * far * 1.25, y: 0.03 + level, z: 0.62 + Math.sin(around) * far * 0.62, turn: seeded(i + 80) * 6, tip: (seeded(i + 9) - 0.5) * 0.5 };
});

/** Papers fall and build a heap around the desk. */
export function rain(d, t, from, length, count = 78) {
  HEAP.slice(0, count).forEach((spot, i) => {
    const start = from + (i / count) * length;
    const k = clamp((t - start) / 0.95);
    const paper = d.papers[i];
    paper.visible = t >= start;
    paper.scale.setScalar(1);
    const drop = (1 - k * k) * 3.4;
    const loose = 1 - k;
    paper.position.set(spot.x + 0.35 * loose * Math.sin(i + t * 4), spot.y + drop, spot.z + 0.2 * loose * Math.cos(i * 2 + t * 3));
    paper.rotation.set(-Math.PI / 2 + spot.tip + loose * 2.5 * Math.sin(i + t * 3), loose * 2 * Math.cos(i + t * 2), spot.turn);
  });
}

function makeCase(parent) {
  const handle = mesh(box(0.42, 0.58, 0.2, 0.05), "#f2c14e", parent, [0, 0.37, 0]);
  mesh(box(0.44, 0.05, 0.21, 0.02), "#e0a526", handle, [0, 0.1, 0]);
  mesh(box(0.03, 0.4, 0.03, 0.01), "#5c6378", handle, [-0.1, 0.42, 0]);
  mesh(box(0.03, 0.4, 0.03, 0.01), "#5c6378", handle, [0.1, 0.42, 0]);
  mesh(box(0.24, 0.04, 0.04, 0.015), "#33415c", handle, [0, 0.62, 0]);
  return handle;
}

export const beach = {
  build(d) {
    const glass = makeMug(d.world, [0, 0, 0], "#ff8fa3");
    mesh(box(0.012, 0.16, 0.012, 0.005), "#ffffff", glass.group, [0.02, 0.16, 0]).rotation.z = -0.3;
    return { glass, hide: () => (glass.group.visible = false) };
  },
  play(d, t, { made }) {
    d.use("beach");
    d.sets.beach.move(d.time);
    const sip = bump(t, 1.6, 3.0);
    const hand = [-0.3, lerp(0.3, 0.6, sip), lerp(0.36, 0.33, sip)];
    d.act("maya", [0.3, 0, 0.02, -0.1], { ...SIT, lean: -0.3, y: -0.05, hr: hand, hl: [0.24, 0.16, 0.36], fr: [-0.09, 0.32, 0.5], fl: [0.13, 0.3, 0.5], smile: 1, blink: t > 3.4 ? 1 : 0, head: [0.12 * Math.sin(t), 0.1, 0.05] });
    made.glass.group.visible = true;
    d.cast.maya.root.updateMatrixWorld(true);
    d.cast.maya.handR.getWorldPosition(made.glass.group.position);
    made.glass.group.position.y += 0.01;
    made.glass.group.position.z += 0.06;
    d.film(t, [[0, [-1.6, 2.2, 7.6], [0, 1.5, -1]], [5.4, [0.1, 1.35, 4.0], [0.25, 1.0, -0.2]]]);
  },
};

export const arrive = {
  iris: true,
  build(d) {
    const bag = makeCase(d.world);
    return { bag, hide: () => (bag.visible = false) };
  },
  play(d, t, { lines, made }) {
    d.use("office");
    d.sets.office.light(d.lights, 1);
    d.sets.office.clock.show(9 + t / 60);
    const x = lerp(3.6, 1.75, ramp(t, 0, 1.9));
    const still = ramp(t, 1.6, 2.1);
    const turn = lerp(-1.5, -1.0, still);
    d.act("maya", [x, 0, 0.75, turn], blend({ ...walking(t), smile: 1 }, { hr: t > lines[2] - 0.5 ? [-0.3, 0.02, 0.06] : wave(t), smile: t > lines[2] + 0.4 ? -0.1 : 1, brow: t > lines[2] ? 1 : 0.3 }, still));
    made.bag.visible = true;
    made.bag.position.set(x + 0.42, 0.37, 0.95);
    made.bag.rotation.set(0, -0.5, 0.12 * (1 - still));
    const heard = ramp(t, lines[1], lines[1] + 0.4);
    d.act("ben", BEN, blend(typing(t, 1.2), { ...SIT, hr: [-0.42, 0.42, 0.25], hl: [0.42, 0.42, 0.25], brow: 1, smile: -0.7, look: [1, 0], head: [0.55, 0, 0] }, heard));
    d.film(t, [
      [0, [0.6, 1.8, 6.4], [0.3, 1.2, 0]], [lines[1] + 0.9, [0.9, 1.6, 5.6], [0.4, 1.15, 0]],
      [lines[2] - 0.35, [-1.7, 1.45, 2.4], [-2.42, 1.3, -0.5], 34, "cut"], [6.8, [-1.85, 1.42, 1.95], [-2.45, 1.32, -0.5], 32],
    ]);
  },
};

export const pile = {
  play(d, t, { lines }) {
    d.use("office");
    d.sets.office.light(d.lights, 1);
    d.sets.office.clock.show(9.3 + t / 40);
    rain(d, t, 0.5, 3.6);
    const ask = ramp(t, lines[1] - 0.3, lines[1]);
    d.act("maya", DESK, poses(t, [
      [0, { ...typing(t), smile: 0.8 }], [0.9, { ...SIT, brow: 1, smile: -0.3, look: [0, 1], head: [0, 0.35, 0], hr: [-0.3, 0.75, 0.2], hl: [0.3, 0.75, 0.2] }],
      [lines[1] - 0.3, { ...SIT, brow: -0.5, smile: -0.8, hr: [-0.4, 0.42, 0.36], hl: [0.36, 0.34, 0.3], look: [-0.4, -0.3], head: [-0.15, -0.05, 0.1] }],
    ]));
    const held = d.papers[80];
    held.visible = ask > 0.05;
    held.position.set(-0.28, 1.12, 0.5);
    held.rotation.set(-0.15, 0.35, 0.12);
    d.act("ben", BEN, { ...typing(t, 1.3), look: [0.5, 0] });
    d.film(t, [[0, [0.9, 1.9, 5.6], [0.2, 1.2, 0]], [lines[1] - 0.4, [0.2, 1.75, 4.6], [0.2, 1.05, 0.2]], [lines[1] + 0.4, [0.5, 1.5, 2.9], [0.2, 1.22, 0.1]], [7, [0.45, 1.48, 2.7], [0.2, 1.24, 0.1]]]);
  },
};

export const dig = {
  play(d, t, { end }) {
    d.use("office");
    const k = ramp(t, 0.1, end - 0.9);
    const hour = lerp(9.5, 20.5, k);
    d.sets.office.light(d.lights, 1 - ramp(hour, 18, 20), bump(hour, 15.5, 20.2));
    d.sets.office.clock.show(hour);
    rain(d, 99, 0, 1);
    const busy = Math.sin(t * 9);
    d.act("maya", DESK, poses(t, [
      [0, { ...typing(t, 1.6), brow: -0.5, smile: -0.4, head: [0.3 * busy, 0, 0.1 * busy], look: [busy, 0] }],
      [3.2, { ...SIT, hr: [-0.12, 0.42, 0.36], hl: [0.2, 0.3, 0.42], smile: -0.6, brow: 0.4, head: [-0.55, 0, 0.1], look: [-1, 0] }],
      [4.6, { ...SIT, hr: [-0.13, 0.5, 0.33], hl: [0.13, 0.5, 0.33], smile: -1, brow: 0.5, blink: 0.55, lean: 0.12, head: [0, -0.15, 0.12] }, 0.6],
    ]));
    const leave = ramp(t, 3.6, 5.2);
    if (leave > 0) d.act("ben", [lerp(-2.2, -4.9, leave), 0, 0.9, -1.4], walking(t));
    else d.act("ben", BEN, { ...typing(t, 1.6), look: [0.6 * busy, 0] });
    d.film(t, [[0, [-0.9, 2.05, 2.2], [-0.5, 1.8, -2.3], 40], [1.6, [-0.7, 1.9, 3.6], [-0.3, 1.5, -1], 36], [end, [0.0, 1.75, 5.2], [-0.2, 1.2, 0]]]);
  },
};



export const stats = {
  iris: true,
  build(d) {
    const { place: floor, spots } = d.sets.stage;
    const place = d.makeGroup(floor);
    const crowd = spots.map((at, i) => {
      const one = d.makeExtra(i);
      one.root.position.set(at[0], 0.1, at[2]);
      place.add(one.root);
      return one;
    });
    const put = (text, height, at, o) => {
      const made = sign(text, height, { color: "#ffffff", ...o });
      made.position.set(...at);
      place.add(made);
      return made;
    };
    const lens = spots.map(() => {
      const glass = d.makeLens();
      place.add(glass);
      return glass;
    });
    return {
      hide: () => (place.visible = false), show: () => (place.visible = true),
      crowd, lens, half: put(["10+ hours"], 0.62, [0, 2.95, -1.4], { color: "#ffb547" }), halfB: put(["lost every week, by half of developers"], 0.23, [0, 2.5, -1.4]),
      six: put(["30+ minutes"], 0.62, [0, 2.95, -1.4], { color: "#ffb547" }), sixB: put(["a day searching, for 6 in 10"], 0.23, [0, 2.5, -1.4]),
      clocks: spots.map((at) => {
        const clock = d.makeClock(place, [at[0], 1.85, at[2]]);
        return clock;
      }),
    };
  },
  play(d, t, { lines, made }) {
    d.use("stage");
    made.show();
    const [first, second] = [lines[0] + 1.3, lines[1] - 0.15];
    d.sets.stage.spots.forEach((at, i) => {
      const seed = i * 1.3;
      const losing = i % 2 === 0 ? pop(t, first + i * 0.09) * (1 - ramp(t, second - 0.4, second)) : 0;
      const looking = [0, 1, 2, 4, 6, 8].includes(i) ? pop(t, second + 0.2 + i * 0.07) : 0;
      const calm = { hr: [-0.3, 0.02, 0.06], smile: 0.6, head: [0.1 * Math.sin(t + seed), 0, 0] };
      const sad = { hr: [-0.13, 0.62, 0.2], hl: [0.13, 0.62, 0.2], smile: -1, brow: 0.7, lean: 0.12, head: [0, -0.2, 0.08 * Math.sin(t * 3 + seed)] };
      const search = { hr: [-0.12 + 0.1 * Math.sin(t * 2.5 + seed), 0.6, 0.36], smile: 0, brow: -0.6, lean: 0.1, head: [0.25 * Math.sin(t * 2.5 + seed), 0, 0] };
      const blink = Math.sin(t * 1.9 + i * 2.4) > 0.985 ? 1 : 0;
      made.crowd[i].set({ ...blend(blend(calm, sad, clamp(losing)), search, clamp(looking)), y: 0.006 * Math.sin(t * 2 + seed), blink });
      made.clocks[i].group.scale.setScalar(Math.max(0.001, losing * 0.62));
      made.clocks[i].group.position.y = 1.86 + 0.03 * Math.sin(t * 3 + seed);
      made.clocks[i].show(t * 2.2 + i);
      made.lens[i].visible = looking > 0.02;
      made.lens[i].position.set(at[0] - 0.13 + 0.1 * Math.sin(t * 2.5 + seed), 1.38, at[2] + 0.44);
      made.lens[i].scale.setScalar(Math.max(0.001, looking));
    });
    const away = 1 - ramp(t, second - 0.35, second);
    made.half.scale.setScalar(Math.max(0.001, pop(t, lines[0] + 2.7) * away));
    made.halfB.scale.setScalar(Math.max(0.001, pop(t, lines[0] + 3.3) * away));
    made.six.scale.setScalar(Math.max(0.001, pop(t, second + 1.0)));
    made.sixB.scale.setScalar(Math.max(0.001, pop(t, second + 1.8)));
    d.film(t, [[0, [-1.4, 1.5, 4.6], [-0.7, 1.2, 0]], [3.2, [0, 1.8, 7.0], [0, 1.6, -0.4]], [second, [0.5, 1.8, 6.8], [0, 1.6, -0.4]], [15.4, [-0.5, 1.75, 6.5], [0, 1.6, -0.4]]]);
  },
  note(c, t, lines) {
    smallNote(c, "Source: Atlassian, State of Developer Experience 2025", ramp(t, lines[0] + 2, lines[0] + 2.5) * (1 - ramp(t, lines[1] - 0.5, lines[1])));
    smallNote(c, "Source: Stack Overflow Developer Survey 2024", ramp(t, lines[1] + 0.3, lines[1] + 0.8));
  },
};
