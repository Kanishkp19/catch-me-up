import * as THREE from "three";
import { clay, clamp, mesh } from "./util.js";
import { box } from "./props.js";

const [W, H, PX_W, PX_H] = [2.56, 1.6, 1600, 1000];
const SPACE = 1280; // The captures are measured in a space 1280 wide.

function drawCursor(c, x, y, press) {
  if (press > 0) {
    c.beginPath();
    c.arc(x, y, 20 + 60 * press, 0, Math.PI * 2);
    c.strokeStyle = `rgba(255,138,31,${1 - press})`;
    c.lineWidth = 9;
    c.stroke();
  }
  c.beginPath();
  [[0, 0], [0, 58], [14, 46], [24, 70], [35, 65], [25, 42], [43, 41]].forEach(([a, b], i) => (i ? c.lineTo(x + a, y + b) : c.moveTo(x + a, y + b)));
  c.closePath();
  c.fillStyle = "#1d1a22";
  c.strokeStyle = "#ffffff";
  c.lineWidth = 6;
  c.stroke();
  c.fill();
}

/** Makes a floating screen that shows real pictures of the app. */
export function makeScreen(world, images) {
  const root = new THREE.Group();
  world.add(root);
  mesh(box(W + 0.12, H + 0.12, 0.07, 0.07), "#26303f", root, [0, 0, -0.045]);
  mesh(box(0.5, 0.035, 0.05, 0.015), clay("#ffb547"), root, [0, -H / 2 - 0.07, -0.02]);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [PX_W, PX_H];
  const c = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, toneMapped: false })));
  return {
    root,
    /**
     * Draws one moment of the app.
     * @param {string} name picture to show
     * @param {number[]} crop left, top and width of the part to show
     * @param {object} extra marked boxes and the mouse pointer
     */
    draw(name, [x, y, w], { boxes = [], cursor = null } = {}) {
      const image = images[name];
      const real = image.naturalWidth / (name === "steps" ? 800 : SPACE);
      const zoom = PX_W / w;
      c.fillStyle = "#ffffff";
      c.fillRect(0, 0, PX_W, PX_H);
      c.imageSmoothingQuality = "high";
      c.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight, -x * zoom, -y * zoom, (image.naturalWidth / real) * zoom, (image.naturalHeight / real) * zoom);
      boxes.forEach(([bx, by, bw, bh, k]) => {
        if (k <= 0) return;
        c.fillStyle = `rgba(255,181,71,${0.2 * clamp(k)})`;
        c.strokeStyle = `rgba(255,122,26,${clamp(k)})`;
        c.lineWidth = 7;
        c.beginPath();
        c.roundRect((bx - x) * zoom, (by - y) * zoom, bw * zoom * clamp(k), bh * zoom, 16);
        c.fill();
        c.stroke();
      });
      if (cursor) drawCursor(c, (cursor[0] - x) * zoom, (cursor[1] - y) * zoom, cursor[2] ?? 0);
      map.needsUpdate = true;
    },
  };
}
