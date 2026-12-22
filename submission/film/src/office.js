import * as THREE from "three";
import { clay, lerp, mesh, painted, ramp } from "./util.js";
import { box, makeClock, makeDesk, makeMug, makePlant } from "./props.js";

const floorBoards = () => {
  const map = painted(1024, 1024, (c) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = ["#dba877", "#d39e6b", "#e0b083", "#d6a371"][i % 4];
      c.fillRect(0, i * 128, 1024, 128);
      c.fillStyle = "rgba(90,50,20,.28)";
      c.fillRect(0, i * 128, 1024, 3);
      c.fillRect((i * 391) % 1024, i * 128, 3, 128);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(5, 5);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.55 });
};

function makeWindow(room) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [512, 320];
  const c = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  mesh(new THREE.PlaneGeometry(3.3, 1.75), new THREE.MeshBasicMaterial({ map, toneMapped: false }), room, [1.5, 1.95, -2.36]).castShadow = false;
  [[1.5, 2.85, 3.5, 0.1], [1.5, 1.05, 3.6, 0.12], [-0.2, 1.95, 0.1, 1.8], [3.2, 1.95, 0.1, 1.8], [1.5, 1.95, 0.06, 1.8]].forEach(([x, y, w, h]) => mesh(box(w, h, 0.12), "#fffaf0", room, [x, y, -2.32]));
  return (day, dusk) => {
    const g = c.createLinearGradient(0, 0, 0, 320);
    const mix = (a, b, e) => `rgb(${[0, 1, 2].map((i) => Math.round(lerp(lerp(a[i], b[i], day), e[i], dusk)))})`;
    g.addColorStop(0, mix([14, 20, 52], [120, 196, 242], [104, 82, 160]));
    g.addColorStop(1, mix([40, 48, 96], [222, 242, 250], [255, 164, 92]));
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 320);
    c.fillStyle = `rgba(255,250,225,${1 - day})`;
    for (let i = 0; i < 26; i++) c.fillRect((i * 97) % 512, (i * 53) % 170, 2.5, 2.5);
    [80, 130, 100, 165, 120, 90, 150, 110].forEach((h, i) => {
      c.fillStyle = mix([24, 28, 62], [148, 184, 206], [92, 70, 120]);
      c.fillRect(i * 66 - 6, 320 - h, 60, h);
      c.fillStyle = `rgba(255,214,120,${0.9 * (1 - day)})`;
      for (let q = 0; q < 6; q++) if ((i * 3 + q * 5) % 4 < 2) c.fillRect(i * 66 + 4 + (q % 3) * 17, 336 - h + Math.floor(q / 3) * 30, 9, 13);
    });
    map.needsUpdate = true;
  };
}

function makeShelf(room) {
  mesh(box(1.5, 0.06, 0.3), "#b97f4d", room, [-2.7, 1.75, -2.22]);
  ["#e4572e", "#f2c14e", "#2f8f83", "#274060", "#f4a259", "#7b4fb5", "#e9d8b6"].forEach((color, i) => {
    const h = 0.3 + (i % 3) * 0.05;
    mesh(box(0.09, h, 0.2, 0.012), color, room, [-3.28 + i * 0.105, 1.78 + h / 2, -2.2]).rotation.z = i === 6 ? -0.2 : 0;
  });
  makePlant(room, [-2.2, 1.78, -2.2], 0.6);
}

/** The office, with daylight that can change. */
export function makeOffice(world) {
  const room = new THREE.Group();
  world.add(room);
  mesh(new THREE.PlaneGeometry(26, 16), floorBoards(), room, [0, 0, 2]).rotation.x = -Math.PI / 2;
  const wall = clay(0xf3dcc0, 0.95, {});
  mesh(new THREE.PlaneGeometry(26, 8), wall, room, [0, 4, -2.4]);
  mesh(box(26, 0.16, 0.05), "#fffaf0", room, [0, 0.08, -2.36]);
  const sky = makeWindow(room);
  makeShelf(room);
  const clock = makeClock(room, [-0.95, 2.35, -2.34]);
  makePlant(room, [3.75, 0, -1.8], 1.7);
  makePlant(room, [-4.1, 0, -1.7], 1.4);
  const rug = mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.02, 60), "#e8b9a0", room, [0.2, 0.011, 0.55], [1.25, 1, 0.8]);
  rug.castShadow = false;
  const maya = makeDesk(room, [0.2, 0, 0], 0, "#e76f51");
  const ben = makeDesk(room, [-2.5, 0, -0.55], 0.32, "#4a7c94");
  const lamp = new THREE.Group();
  maya.group.add(lamp);
  lamp.position.set(-0.68, 0.77, 0.45);
  mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.025, 24), "#33415c", lamp);
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 10), "#33415c", lamp, [0, 0.2, 0]);
  mesh(new THREE.ConeGeometry(0.12, 0.15, 28, 1, true), clay(0xf2c14e, 0.5, { side: THREE.DoubleSide }), lamp, [0.03, 0.42, 0]).rotation.z = 0.25;
  const bulb = new THREE.PointLight(0xffc46b, 0, 3.4, 1.7);
  bulb.position.set(0.06, 0.32, 0.03);
  lamp.add(bulb);
  const mug = makeMug(maya.group, [0.62, 0.77, 0.62], "#2f8f83");
  return {
    room, clock, maya, ben, mug,
    /** Sets the light. day: 0 night to 1 day, dusk: 0 to 1. */
    light(lights, day, dusk = 0) {
      sky(day, dusk);
      lights.sun.color.setRGB(1, lerp(lerp(0.62, 0.93, day), 0.6, dusk), lerp(lerp(1, 0.82, day), 0.36, dusk));
      if (day < 0.5) lights.sun.color.lerp(new THREE.Color(0.42, 0.5, 1), 1 - ramp(day, 0, 0.5));
      lights.sun.intensity = lerp(0.32, 2.5, day) * lerp(1, 0.8, dusk);
      lights.sun.position.set(lerp(3.4, 4.6, dusk), lerp(5, 3, dusk), 4);
      lights.around(lerp(0.1, 0.5, day) * lerp(1, 0.72, dusk));
      bulb.intensity = 2.2 * (1 - day);
    },
  };
}

