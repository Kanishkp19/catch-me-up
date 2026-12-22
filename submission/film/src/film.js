import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import timing from "./timing.json";
import { makeCast, makeExtra } from "./cast.js";
import { makeOffice } from "./office.js";
import { makeBeach, makeKitchen, makeMachine, makeStage } from "./places.js";
import { makeScreen } from "./screen.js";
import { makeBoard, makeClock, makeLens, makePaper } from "./props.js";
import { clamp, lerp, mix3 } from "./util.js";
import { SCENES } from "./story.js";
import { drawOver } from "./over.js";

const FPS = 30;

function makeStageLights(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(1920, 1080, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const world = new THREE.Scene();
  world.background = new THREE.Color(0xf3e3cf);
  world.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const sun = new THREE.DirectionalLight(0xffeed2, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -3, far: 20 });
  Object.assign(sun.shadow, { radius: 6, bias: -0.0004, normalBias: 0.02 });
  world.add(sun);
  return { renderer, world, lights: { sun, around: (v) => (world.environmentIntensity = v) } };
}

/** How open somebody's mouth is right now. */
function mouthAt(who, time) {
  for (const scene of timing.scenes) {
    for (const line of scene.lines) {
      if (line.who === who && time >= line.s && time < line.e) {
        const at = (time - line.s) * FPS;
        const i = Math.floor(at);
        return lerp(line.amp[i] ?? 0, line.amp[i + 1] ?? 0, at - i);
      }
    }
  }
  return 0;
}

function blinkAt(seed, time) {
  const beat = 3.1 + seed * 0.37;
  const k = (time + seed * 1.7) % beat;
  return k < 0.16 ? Math.sin((Math.PI * k) / 0.16) : 0;
}

function makeDirector(images) {
  const { renderer, world, lights } = makeStageLights(document.getElementById("film"));
  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.05, 80);
  const cast = makeCast(world);
  const sets = { office: makeOffice(world), beach: makeBeach(world), stage: makeStage(world), kitchen: makeKitchen(world), machine: makeMachine(world) };
  const screen = makeScreen(world, images);
  const papers = Array.from({ length: 90 }, (_, i) => makePaper(world, i, 1));
  const names = Object.keys(cast);
  const makeGroup = (parent) => parent.add(new THREE.Group()).children.at(-1);
  const d = { makeGroup, makeBoard, makeExtra, makeClock, makeLens, world, cast, sets, screen, papers, lights, camera, time: 0 };
  /** Shows one place and hides everything else. */
  d.use = (name) => {
    Object.entries(sets).forEach(([key, set]) => ((set.room ?? set.place).visible = key === name));
    names.forEach((key) => (cast[key].root.visible = false));
    papers.forEach((paper) => (paper.visible = false));
    screen.root.visible = false;
    sets.office.mug.group.position.set(0.62, 0.77, 0.62);
    sets.office.mug.warm(0, 0);
    sets.office.maya.shine.intensity = 0;
    if (name !== "office") {
      lights.sun.color.set(0xffeed2);
      lights.sun.intensity = 2.5;
      lights.sun.position.set(3.4, 5, 4);
      lights.around(0.5);
    }
  };
  /** Places somebody and gives them a pose, with blinking and speech added. */
  d.act = (name, [x, y, z, turn = 0], pose = {}) => {
    const who = cast[name];
    const seed = names.indexOf(name) + 1;
    who.root.visible = true;
    who.root.position.set(x, y, z);
    who.root.rotation.set(0, turn, 0);
    who.root.scale.setScalar(pose.size ?? 1);
    const mouth = mouthAt(name, d.time);
    const breath = Math.sin(d.time * 2.1 + seed) * 0.006;
    const head = pose.head ?? [0, 0, 0];
    const nod = mouth * 0.06;
    who.set({ blink: blinkAt(seed, d.time), ...pose, mouth: Math.max(mouth, pose.mouth ?? 0), y: (pose.y ?? 0) + breath, head: [head[0], head[1] + nod, head[2] + 0.03 * Math.sin(d.time * 1.3 + seed * 2)] });
  };
  /** Moves the camera through a list of [time, position, target, zoom]. */
  d.film = (t, shots) => {
    let i = 0;
    while (i < shots.length - 1 && t >= shots[i + 1][0]) i++;
    const [a, b] = [shots[i], shots[i + 1] ?? shots[i]];
    const raw = b === a || b[4] === "cut" ? 0 : clamp((t - a[0]) / (b[0] - a[0]));
    const k = raw * raw * (3 - 2 * raw);
    const sway = (n) => 0.012 * Math.sin(d.time * 0.7 + n * 2.1);
    const at = mix3(a[1], b[1], k);
    const to = mix3(a[2], b[2], k);
    camera.fov = lerp(a[3] ?? 32, b[3] ?? 32, k);
    camera.position.set(at[0] + sway(1), at[1] + sway(2), at[2]);
    camera.lookAt(to[0] + sway(3) * 0.4, to[1] + sway(4) * 0.4, to[2]);
    camera.updateProjectionMatrix();
  };
  d.render = () => renderer.render(world, camera);
  return d;
}

async function start() {
  const images = Object.fromEntries([...document.querySelectorAll("img[data-shot]")].map((image) => [image.dataset.shot, image]));
  await Promise.all([...Object.values(images).map((image) => image.decode()), document.fonts.load("800 40px Nunito"), document.fonts.load("700 40px Nunito")]);
  const d = makeDirector(images);
  const made = Object.fromEntries(timing.scenes.map(({ id }) => [id, SCENES[id].build?.(d)]));
  const over = document.getElementById("over").getContext("2d");
  const show = (time) => {
    const scene = timing.scenes.findLast((s) => time >= s.at) ?? timing.scenes[0];
    d.time = time;
    const lines = scene.lines.map((l) => l.s - scene.at);
    timing.scenes.forEach(({ id }) => made[id]?.hide?.());
    SCENES[scene.id].play(d, time - scene.at, { lines, end: scene.end - scene.at, made: made[scene.id] });
    d.render();
    drawOver(over, time, timing, SCENES);
  };
  const clock = { time: 0 };
  const line = gsap.timeline({ paused: true });
  line.to(clock, { time: timing.length, duration: timing.length, ease: "none", onUpdate: () => show(clock.time) });
  show(0);
  window.__timelines = window.__timelines || {};
  window.__timelines.main = line;
}

start();
