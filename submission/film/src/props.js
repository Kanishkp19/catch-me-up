import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ball, clay, mesh, painted, seeded } from "./util.js";

export const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const group = (parent, at = [0, 0, 0], turn = 0) => {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = turn;
  parent?.add(g);
  return g;
};

/** A desk with a laptop and a chair. The person sits on the -z side and looks to +z. */
export function makeDesk(parent, at, turn, color) {
  const g = group(parent, at, turn);
  mesh(box(1.7, 0.06, 0.78, 0.03), "#d9a36c", g, [0, 0.74, 0.62]);
  [-0.76, 0.76].forEach((x) => [0.3, 0.94].forEach((z) => mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.72, 14), "#f7efe2", g, [x, 0.36, z])));
  mesh(box(0.5, 0.09, 0.48, 0.045), color, g, [0, 0.4, -0.02]);
  mesh(box(0.48, 0.5, 0.08, 0.04), color, g, [0, 0.76, -0.31]).rotation.x = -0.12;
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 14), "#5c6378", g, [0, 0.2, -0.02]);
  mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.04, 24), "#5c6378", g, [0, 0.03, -0.02]);
  const laptop = group(g, [0, 0.77, 0.52]);
  mesh(box(0.5, 0.022, 0.33, 0.01), "#cfd6e4", laptop, [0, 0.012, 0]);
  const lid = group(laptop, [0, 0.02, 0.165]);
  lid.rotation.x = 0.28;
  mesh(box(0.5, 0.34, 0.016, 0.008), "#dfe5f0", lid, [0, 0.17, 0]);
  mesh(ball(0.025), "#f4a259", lid, [0, 0.18, 0.006], [1, 1, 0.3]);
  const shine = new THREE.PointLight(0x9cc4ff, 0, 1.8, 1.6);
  shine.position.set(0, 0.25, -0.16);
  laptop.add(shine);
  return { group: g, laptop, shine };
}

export function makeMug(parent, at, color = "#f7efe2") {
  const g = group(parent, at);
  mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.11, 24), color, g, [0, 0.055, 0]);
  mesh(new THREE.TorusGeometry(0.032, 0.01, 10, 20), color, g, [0.062, 0.058, 0]);
  mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.006, 20), "#4a2c1d", g, [0, 0.109, 0]);
  const steam = [0, 1, 2].map((i) => {
    const puff = mesh(ball(0.022), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }), g);
    puff.castShadow = false;
    puff.userData.i = i;
    return puff;
  });
  return {
    group: g,
    /** Moves the steam. */
    warm(t, on = 1) {
      steam.forEach((puff, i) => {
        const k = (t * 0.55 + i / 3) % 1;
        puff.position.set(Math.sin(t * 2 + i * 2) * 0.018, 0.13 + k * 0.22, 0);
        puff.scale.setScalar(0.7 + k * 1.3);
        puff.material.opacity = on * 0.34 * Math.sin(Math.PI * k);
        puff.visible = on > 0;
      });
    },
  };
}

export function makePlant(parent, at, size = 1) {
  const g = group(parent, at);
  g.scale.setScalar(size);
  mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 26), "#e07a5f", g, [0, 0.13, 0]);
  for (let i = 0; i < 11; i++) {
    const stem = group(g, [0, 0.25, 0], (i / 11) * Math.PI * 2);
    stem.rotation.order = "YXZ";
    stem.rotation.x = 0.25 + 0.6 * seeded(i + 3);
    mesh(ball(0.1), i % 2 ? "#3f8f5f" : "#5bb075", stem, [0, 0.28 + 0.1 * seeded(i), 0], [0.62, 2.6, 0.2]);
  }
  return g;
}

export function makeClock(parent, at) {
  const g = group(parent, at);
  mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 44), "#33415c", g).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.075, 44), "#fffaf0", g, [0, 0, 0.004]).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) mesh(ball(i % 3 ? 0.012 : 0.02), "#33415c", g, [Math.sin((i * Math.PI) / 6) * 0.245, Math.cos((i * Math.PI) / 6) * 0.245, 0.045]);
  const hand = (length, width, color, z) => {
    const h = group(g, [0, 0, z]);
    mesh(box(width, length, 0.012, 0.005), color, h, [0, length / 2 - 0.02, 0]);
    return h;
  };
  const [hour, minute] = [hand(0.15, 0.03, "#33415c", 0.05), hand(0.22, 0.02, "#e4572e", 0.064)];
  return {
    group: g,
    /** Shows a time given in hours, such as 9.5. */
    show(hours) {
      hour.rotation.z = (-hours / 12) * Math.PI * 2;
      minute.rotation.z = -hours * Math.PI * 2;
    },
  };
}

const COMMITS = [
  "Never charge a customer twice", "Try one-click checkout", "Store prices as whole pennies", "bump ruff to 0.12.1",
  "Lower the free delivery limit", "Log customers out", "put imports in one order", "Take the stock first",
  "Remove one-click checkout", "fix typo in README", "explain where refunds happen",
];
const faces = new Map();

function paperFace(i) {
  if (!faces.has(i)) {
    faces.set(i, painted(400, 512, (c, w, h) => {
      c.fillStyle = "#fffdf7";
      c.fillRect(0, 0, w, h);
      c.fillStyle = ["#e4572e", "#2f8f83", "#7b4fb5"][i % 3];
      c.fillRect(34, 40, 120, 20);
      c.fillStyle = "#26303f";
      c.font = "700 46px Nunito, sans-serif";
      let [line, y] = ["", 122];
      COMMITS[i].split(" ").forEach((word) => {
        if (c.measureText(line + word).width > 330) {
          c.fillText(line, 34, y);
          [line, y] = ["", y + 54];
        }
        line += `${word} `;
      });
      c.fillText(line, 34, y);
      c.fillStyle = "#cdd3df";
      for (let q = y + 50; q < h - 40; q += 36) c.fillRect(34, q, 330 - ((q * 7) % 110), 13);
    }));
  }
  return faces.get(i);
}

/** A sheet of paper with one change from the sample project on it. */
export function makePaper(parent, i, size = 1) {
  const white = clay("#fffdf7");
  const front = new THREE.MeshStandardMaterial({ map: paperFace(i % COMMITS.length), roughness: 0.8 });
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.3 * size, 0.384 * size, 0.008), [white, white, white, white, front, white]);
  sheet.castShadow = sheet.receiveShadow = true;
  parent?.add(sheet);
  return sheet;
}

/** A magnifying glass. */
export function makeLens(parent) {
  const g = group(parent);
  mesh(new THREE.TorusGeometry(0.13, 0.02, 12, 36), "#f2c14e", g);
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.32, roughness: 0.1 });
  mesh(new THREE.CircleGeometry(0.125, 32), glass, g).castShadow = false;
  mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.2, 14), "#b3261e", g, [0, -0.24, 0]);
  return g;
}

/** A display whose words can change. */
export function makeBoard(parent, w, h, { back = "#1d2b38", color = "#ffb547", small: smallColor = "#ffffff" } = {}) {
  const g = group(parent);
  mesh(box(w + 0.08, h + 0.08, 0.06, 0.05), "#33415c", g, [0, 0, -0.035]);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.round(w * 700), Math.round(h * 700)];
  const c = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false })));
  return {
    group: g,
    /** Shows a big line and a small line. */
    write(big, small = "") {
      c.fillStyle = back;
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.textAlign = "center";
      const fit = (weight, size, text) => {
        c.font = `${weight} ${size}px Nunito`;
        const room = (canvas.width * 0.88) / Math.max(1, c.measureText(text).width);
        c.font = `${weight} ${size * Math.min(1, room)}px Nunito`;
      };
      c.fillStyle = color;
      fit(800, canvas.height * (small ? 0.52 : 0.7), big);
      c.fillText(big, canvas.width / 2, canvas.height * (small ? 0.55 : 0.75));
      c.fillStyle = smallColor;
      fit(700, canvas.height * 0.2, small);
      c.fillText(small, canvas.width / 2, canvas.height * 0.86);
      map.needsUpdate = true;
    },
  };
}
