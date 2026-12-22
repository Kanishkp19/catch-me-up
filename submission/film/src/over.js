import { clamp, ramp } from "./util.js";

const COLORS = { maya: "#ff9a70", ben: "#6fd6c8", leo: "#ffd766", lumi: "#ffc061", narrator: "#ffffff" };
const MOST_LETTERS = 62;

/** Cuts one sentence into parts of about the same length. */
function halve(sentence) {
  const count = Math.ceil(sentence.length / MOST_LETTERS);
  const parts = [""];
  sentence.split(" ").forEach((word) => {
    const long = parts.at(-1).length + word.length / 2 > sentence.length / count;
    if (long && parts.length < count) parts.push(word);
    else parts[parts.length - 1] = `${parts.at(-1)} ${word}`.trim();
  });
  return parts;
}

/** Cuts a spoken line into short captions, each with its own time. */
function cut(line) {
  const parts = line.text.match(/[^.!?]+[.!?]+/g).map((s) => s.trim()).reduce((all, s) => {
    const last = all.at(-1);
    if (last && last.length + s.length < MOST_LETTERS) all[all.length - 1] = `${last} ${s}`;
    else all.push(s);
    return all;
  }, []).flatMap(halve);
  const total = parts.join("").length;
  let done = 0;
  return parts.map((text) => {
    const s = line.s + ((line.e - line.s) * done) / total;
    done += text.length;
    return { text, who: line.who, s, e: line.s + ((line.e - line.s) * done) / total + 0.12 };
  });
}

let captions = null;

function drawCaption(c, time, timing) {
  captions ??= timing.scenes.flatMap((s) => s.lines.flatMap(cut));
  const now = captions.findLast((q) => time >= q.s && time < q.e);
  if (!now) return;
  const name = now.who === "narrator" ? "" : `${now.who[0].toUpperCase()}${now.who.slice(1)}  `;
  c.font = "700 40px Nunito";
  const text = c.measureText(now.text).width;
  const lead = c.measureText(name).width;
  const x = 960 - (text + lead) / 2;
  c.fillStyle = "rgba(20,22,38,.8)";
  c.beginPath();
  c.roundRect(x - 34, 972, text + lead + 68, 68, 34);
  c.fill();
  c.fillStyle = COLORS[now.who];
  c.fillText(name, x, 1019);
  c.fillStyle = "#ffffff";
  c.fillText(now.text, x + lead, 1019);
}

/** Closes and opens a round hole between places, like in old cartoons. */
function drawIris(c, time, timing, scenes) {
  timing.scenes.forEach((scene, i) => {
    const next = scenes[scene.id].iris;
    if (!next || !i) return;
    const k = time < scene.at ? ramp(time, scene.at - 0.42, scene.at) : 1 - ramp(time, scene.at, scene.at + 0.5);
    if (k <= 0 || time < scene.at - 0.42) return;
    c.fillStyle = "#1c2140";
    c.beginPath();
    c.rect(0, 0, 1920, 1080);
    c.arc(960, 520, Math.max(0, 1130 * (1 - k)), 0, Math.PI * 2, true);
    c.fill();
  });
}

/** Draws captions, small notes and the changes between places. */
export function drawOver(c, time, timing, scenes) {
  c.clearRect(0, 0, 1920, 1080);
  const scene = timing.scenes.findLast((s) => time >= s.at) ?? timing.scenes[0];
  scenes[scene.id].note?.(c, time - scene.at, scene.lines.map((l) => l.s - scene.at));
  drawIris(c, time, timing, scenes);
  drawCaption(c, time, timing);
  const out = ramp(time, timing.length - 0.7, timing.length);
  const first = 1 - ramp(time, 0, 0.5);
  if (out + first > 0) {
    c.fillStyle = `rgba(16,18,36,${clamp(out + first)})`;
    c.fillRect(0, 0, 1920, 1080);
  }
}

/** Writes a small note, such as where a number comes from. */
export function smallNote(c, text, k, y = 66) {
  if (k <= 0) return;
  c.save();
  c.globalAlpha = clamp(k);
  c.font = "700 27px Nunito";
  const w = c.measureText(text).width;
  c.fillStyle = "rgba(20,22,38,.62)";
  c.beginPath();
  c.roundRect(1880 - w - 44, y - 38, w + 44, 54, 27);
  c.fill();
  c.fillStyle = "#ffffff";
  c.fillText(text, 1880 - w - 22, y);
  c.restore();
}

