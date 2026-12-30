// The quotes: a long brick wall at dusk, every quote sprayed, stencilled, rolled or written on it.
// The wall stands on z = 0 and faces +z. Sizes are in metres; each quote finds its own size and place from its length.
import * as THREE from "./three.min.js";
import { seeded, hash, canvasTexture, glow } from "./textures.js";

const WALL_H = 6.3;
const LOW = 0.3; // the painted band
const HIGH = 5.95;
const PAD = 0.24; // room around the letters for overspray and drips
const TILE = 2.4; // the brick texture repeats at this size
const COURSE = 0.1;
const BRICK = 0.3;
const FAR_Z = 13;
const PAINT_GLOW = 0.7;

// Styles -------------------------------------------------------------------------------------------------------------

const INK = "#17131c";
const BURNERS = [
  { fill: ["#fff36b", "#ff8a1f", "#ff2e63"], side: "#3a0f5c", halo: "#ffffff", cloud: "#22b8cf" },
  { fill: ["#c9fff4", "#27c4e8", "#2b4bd8"], side: "#12103a", halo: "#ffe45c", cloud: "#ff4f9a" },
  { fill: ["#f6ffb0", "#5fe07a", "#0c9a78"], side: "#0d2b2b", halo: "#ffffff", cloud: "#8b4be0" },
  { fill: ["#ffe3f3", "#ff6bb5", "#8f3bea"], side: "#240c4a", halo: "#a6fff0", cloud: "#ffb21f" },
];
const SPRAY = ["#ffffff", "#ffe14a", "#7df0ff", "#ff8cc6", "#b6ff6e", "#ffb057"];
const PATCHES = [
  { bg: "#d9d3c4", ink: "#1b1a22", name: "#c4204a" },
  { bg: "#23303f", ink: "#f4f1e6", name: "#ffcf3f" },
  { bg: "#8fb7b0", ink: "#14212b", name: "#7a1f52" },
  { bg: "#e9c46a", ink: "#25160c", name: "#1b4b8f" },
  { bg: "#3b2145", ink: "#fbe9ff", name: "#6ff0d8" },
  { bg: "#c98f86", ink: "#1f1013", name: "#fff3d6" },
];

const STYLES = {
  burner: { font: "Bangers", leading: 1.16, caps: true },
  brush: { font: "Knewave", leading: 1.16 },
  tag: { font: "'Sedgwick Ave Display'", leading: 1.22, caps: true },
  stencil: { font: "'Stardos Stencil'", leading: 1.14, weight: 700 },
  marker: { font: "'Permanent Marker'", leading: 1.24 },
  hand: { font: "'Gochi Hand'", leading: 1.16 },
};

// Flags don't render as letters on every system, and nobody sprays them anyway.
const plainName = (s) => s.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F]/gu, "").trim();

function wrap(g, text, max) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (line && g.measureText(next).width > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return [...lines, line];
}

function measure(items) {
  const g = document.createElement("canvas").getContext("2d");
  const turn = {};
  const next = (key, list) => list[(turn[key] = (turn[key] ?? -1) + 1) % list.length];
  // Shortest first, so that neighbours in length differ in style.
  return [...items]
    .sort((a, b) => a.text.length - b.text.length)
    .map((item) => {
      const n = item.text.length;
      const kind =
        n < 100
          ? next("s", ["burner", "brush", "burner"])
          : n < 270
            ? next("m", ["tag", "brush", "stencil", "marker"])
            : next("l", ["hand", "marker"]);
      const style = STYLES[kind];
      const font = Math.min(1.05, Math.max(0.1, (n < 100 ? 4.4 : 3.5) / Math.sqrt(n)));
      const text = style.caps ? item.text.toLocaleUpperCase(item.lang) : item.text;
      g.font = `${style.weight || 400} 100px ${style.font}`;
      const full = (g.measureText(text).width / 100) * font;
      const lines = wrap(g, text, (Math.sqrt(full * font * style.leading * (n < 100 ? 3.2 : 2.6)) / font) * 100);
      const nameSize = Math.min(0.32, Math.max(0.16, font * 0.7));
      const inner = Math.max(...lines.map((l) => (g.measureText(l).width / 100) * font));
      const tilt = (((hash(item.text) % 100) / 100 - 0.5) * (n < 270 ? 7 : 3) * Math.PI) / 180;
      const bodyH = lines.length * font * style.leading;
      const innerH = bodyH + nameSize * 1.5;
      const w = inner * Math.cos(tilt) + innerH * Math.abs(Math.sin(tilt)) + PAD * 2;
      const h = innerH * Math.cos(tilt) + inner * Math.abs(Math.sin(tilt)) + PAD * 2;
      return { item, kind, style, font, lines, nameSize, inner, innerH, bodyH, tilt, w, h, n };
    });
}

// The shortest shout first, with the long ones spread between the short ones. Each goes in the first gap from the left that takes it.
function arrange(blocks, rand) {
  const short = blocks.filter((b) => b.n < 150);
  const long = blocks.filter((b) => b.n >= 150).sort((a, b) => hash(a.item.text) - hash(b.item.text));
  const order = [];
  const every = long.length / Math.max(1, short.length);
  for (let i = 0, due = 0; short.length || long.length; i++) {
    if (short.length) order.push(short.shift());
    for (due += every; due >= 1 && long.length; due--) order.push(long.shift());
    if (!short.length) order.push(...long.splice(0));
  }
  const step = 0.05;
  const rows = Math.round((HIGH - LOW) / step);
  const edge = new Array(rows).fill(1.2);
  while (order.length) {
    // The next few compete for the gap, which keeps the wall full.
    let best = null;
    order.slice(0, 4).forEach((b, turn) => {
      const tall = Math.min(rows, Math.ceil(b.h / step));
      for (let r = 0; r + tall <= rows; r++) {
        const x = Math.max(...edge.slice(r, r + tall));
        // Small writing prefers eye level.
        const y = LOW + (r + tall / 2) * step;
        const wasted = edge.slice(r, r + tall).reduce((sum, e) => sum + x - e, 0) / tall;
        const cost = x + wasted + turn * 0.4 + (b.font < 0.2 ? Math.abs(y - 1.9) * 0.2 : 0) + Math.min(r, rows - tall - r) * step * 0.3;
        if (!best || cost < best.cost) best = { cost, x, r, b, tall };
      }
    });
    const { b, r, tall } = best;
    order.splice(order.indexOf(b), 1);
    b.x = best.x + rand() * 0.25;
    b.y = LOW + r * step;
    for (let i = r; i < r + tall; i++) edge[i] = b.x + b.w + 0.12;
  }
  return Math.max(...edge) + 1.2;
}

// Paint --------------------------------------------------------------------------------------------------------------

function mist(g, x, y, r, color, amount, rand) {
  g.save();
  g.fillStyle = color;
  for (let i = 0; i < amount; i++) {
    const a = rand() * 6.3;
    const d = Math.pow(rand(), 0.6) * r;
    g.globalAlpha = 0.25 + rand() * 0.5;
    g.beginPath();
    g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.5 + rand() * rand() * r * 0.035, 0, 7);
    g.fill();
  }
  g.restore();
}

function drip(g, x, y, len, width, color) {
  g.save();
  g.strokeStyle = g.fillStyle = color;
  g.lineCap = "round";
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y + len);
  g.stroke();
  g.beginPath();
  g.ellipse(x, y + len, width * 0.72, width * 1.05, 0, 0, 7);
  g.fill();
  g.restore();
}

// Paint that dried over the joints: they show through a little, in line with the bricks of the wall.
function showBricks(g, b, ppm, strength) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = `rgba(0,0,0,${strength})`;
  const top = b.y + b.h;
  const thick = Math.max(1, 0.011 * ppm);
  for (let c = Math.floor(b.y / COURSE); c * COURSE < top; c++) {
    g.fillRect(0, (top - c * COURSE) * ppm - thick / 2, b.w * ppm, thick);
    const shift = c % 2 ? BRICK / 2 : 0;
    for (let x = Math.floor(b.x / BRICK) * BRICK - BRICK + shift; x < b.x + b.w; x += BRICK)
      g.fillRect((x - b.x) * ppm - thick / 2, (top - (c + 1) * COURSE) * ppm, thick, COURSE * ppm);
  }
  g.restore();
}

function patch(g, x, y, w, h, color, rand, ppm) {
  g.save();
  g.fillStyle = color;
  g.globalAlpha = 0.93;
  g.beginPath();
  const edge = 0.05 * ppm;
  const go = (px, py) => g.lineTo(px + (rand() - 0.5) * edge, py + (rand() - 0.5) * edge);
  // Roller strokes: the ends of the rows don't line up.
  const rows = Math.max(3, Math.round(h / (0.22 * ppm)));
  for (let i = 0; i <= rows; i++) {
    const px = x + w - rand() * 0.09 * ppm;
    go(px, y + (h * i) / rows);
    if (i < rows) go(px, y + (h * (i + 1)) / rows);
  }
  for (let i = rows; i >= 0; i--) {
    const px = x + rand() * 0.09 * ppm;
    go(px, y + (h * i) / rows);
    if (i > 0) go(px, y + (h * (i - 1)) / rows);
  }
  g.closePath();
  g.fill();
  g.clip();
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.05;
    g.fillStyle = rand() > 0.5 ? "#fff" : "#000";
    g.fillRect(x + rand() * w * 0.8, y + rand() * h, w * (0.2 + rand() * 0.5), 0.05 * ppm + rand() * 0.14 * ppm);
  }
  g.restore();
}

function paintQuote(b, index, ppm) {
  const rand = seeded(hash(b.item.text));
  const tex = canvasTexture(Math.ceil(b.w * ppm), Math.ceil(b.h * ppm), (g, W, H) => {
    const { kind, style, lines } = b;
    const f = b.font * ppm;
    const step = f * style.leading;
    const iw = b.inner * ppm;
    const ih = b.innerH * ppm;
    const spray = SPRAY[index % SPRAY.length];
    const surface = PATCHES[index % PATCHES.length];
    const onPatch = kind === "marker" || kind === "hand" || kind === "stencil";
    g.translate(W / 2, H / 2);
    g.rotate(b.tilt);
    g.translate(-iw / 2, -ih / 2);
    g.textBaseline = "alphabetic";
    g.lineJoin = "round";
    const font = `${style.weight || 400} ${f}px ${style.font}`;
    const centered = kind === "burner" || kind === "stencil";
    const base = (i) => step * i + f * 0.92;
    const left = (l) => (centered ? (iw - g.measureText(l).width) / 2 : 0);
    let nameColor = spray;

    if (onPatch) {
      patch(g, -0.17 * ppm, -0.15 * ppm, iw + 0.34 * ppm, ih + 0.26 * ppm, surface.bg, rand, ppm);
      nameColor = surface.name;
    }

    if (kind === "burner") {
      const c = BURNERS[index % BURNERS.length];
      nameColor = c.halo;
      // Letters bounce and overlap; the layers go down one after the other, as in a real piece.
      g.font = font;
      const glyphs = [];
      lines.forEach((line, i) => {
        const x0 = left(line);
        [...line].forEach((ch, k, all) => {
          if (ch === " ") return;
          const x = x0 + g.measureText(all.slice(0, k).join("")).width;
          const cw = g.measureText(ch).width;
          glyphs.push({ ch, cw, x: x + cw / 2, y: base(i) - f * 0.36, r: (rand() - 0.5) * 0.16, s: 1.04 + rand() * 0.12 });
        });
      });
      const each = (dx, dy, draw) => {
        for (const p of glyphs) {
          g.save();
          g.translate(p.x + dx, p.y + dy);
          g.rotate(p.r);
          g.scale(p.s, p.s);
          draw(p, -p.cw / 2, f * 0.36);
          g.restore();
        }
      };
      g.fillStyle = c.cloud;
      g.globalAlpha = 0.88;
      for (const p of glyphs) {
        g.beginPath();
        g.arc(p.x + (rand() - 0.5) * f * 0.3, p.y + (rand() - 0.5) * f * 0.25, f * (0.52 + rand() * 0.12), 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      const stroke = (color, width, dx = 0, dy = 0) => {
        g.strokeStyle = color;
        g.lineWidth = f * width;
        each(dx, dy, (p, x, y) => g.strokeText(p.ch, x, y));
      };
      stroke(c.halo, 0.27, f * 0.03, f * 0.04);
      for (let k = 7; k >= 0; k--) stroke(c.side, 0.15, (k * f * 0.075) / 7, (k * f * 0.09) / 7);
      const grad = g.createLinearGradient(0, -f * 0.42, 0, f * 0.36);
      c.fill.forEach((color, i) => grad.addColorStop(i / 2, color));
      each(0, 0, (p, x, y) => {
        g.fillStyle = grad;
        g.fillText(p.ch, x, y);
        g.globalAlpha = 0.75;
        g.fillStyle = "#fff";
        g.beginPath();
        g.ellipse(x + p.cw * 0.34, -f * 0.27, f * 0.045, f * 0.025, -0.5, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      });
      for (let i = 0; i < 4; i++) {
        const p = glyphs[Math.floor(rand() * glyphs.length)];
        drip(g, p.x, p.y + f * 0.44, f * (0.1 + rand() * 0.22), f * 0.035, c.side);
      }
      // Stars where the light catches it.
      g.fillStyle = "#fff";
      for (const p of [glyphs[0], glyphs[glyphs.length - 1]]) {
        const r = f * 0.2;
        const x = p.x - p.cw * 0.3;
        const y = p.y - f * 0.34;
        g.beginPath();
        for (let k = 0; k < 8; k++) {
          const q = k % 2 ? r * 0.16 : r;
          g.lineTo(x + Math.cos((k * Math.PI) / 4) * q, y + Math.sin((k * Math.PI) / 4) * q);
        }
        g.fill();
      }
    } else {
      g.font = font;
      const color = onPatch ? surface.ink : spray;
      const sprayed = kind === "tag" || kind === "brush";
      if (sprayed) {
        // Dark first, so that it reads on brick.
        g.strokeStyle = INK;
        g.lineWidth = f * (kind === "tag" ? 0.2 : 0.26);
        lines.forEach((l, i) => g.strokeText(l, left(l) + f * 0.04, base(i) + f * 0.05));
        g.save();
        g.shadowColor = color;
        g.shadowBlur = f * 0.05;
        g.fillStyle = color;
        lines.forEach((l, i) => g.fillText(l, left(l), base(i)));
        g.restore();
      }
      g.fillStyle = color;
      if (kind === "tag") {
        g.strokeStyle = color;
        g.lineWidth = f * 0.008;
      }
      lines.forEach((l, i) => {
        g.fillText(l, left(l), base(i));
        if (kind === "tag") g.strokeText(l, left(l), base(i));
      });
      if (kind !== "hand") {
        // Runs start from letters that touch the line in the middle.
        const spots = [];
        lines.forEach((l, i) =>
          [...l].forEach((ch, k) => {
            if (/[bcdeiostuzBCDEILOSTUZ]/.test(ch)) spots.push([left(l) + g.measureText(l.slice(0, k)).width + g.measureText(ch).width / 2, base(i)]);
          })
        );
        const count = kind === "marker" ? 3 : 7;
        for (let i = 0; i < count && spots.length; i++) {
          const [x, y] = spots[Math.floor(rand() * spots.length)];
          drip(g, x, y - f * 0.06, f * (0.2 + rand() * 0.5), f * 0.045, color);
        }
      }
      if (kind === "stencil") for (let i = 0; i < 5; i++) mist(g, rand() * iw, rand() * ih, 0.35 * ppm, color, 90, rand);
      if (sprayed) for (let i = 0; i < 6; i++) mist(g, rand() * iw, rand() * b.bodyH * ppm, f, color, 40, rand);
    }

    // Signed like a tag, with an underline.
    const s = b.nameSize * ppm;
    g.font = `400 ${s}px 'Sedgwick Ave Display'`;
    const name = "— " + plainName(b.item.title);
    const nw = Math.min(g.measureText(name).width, iw);
    const ny = ih - s * 0.42;
    const nx = iw - nw;
    if (!onPatch) {
      g.strokeStyle = INK;
      g.lineWidth = s * 0.26;
      g.strokeText(name, nx, ny, iw);
    }
    g.fillStyle = g.strokeStyle = nameColor;
    g.fillText(name, nx, ny, iw);
    g.lineWidth = s * 0.07;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(nx + s * 0.9, ny + s * 0.24);
    g.quadraticCurveTo(nx + nw * 0.6, ny + s * 0.12, iw, ny + s * 0.26);
    g.stroke();

    showBricks(g, b, ppm, b.font < 0.2 ? 0.12 : 0.26);
  });
  return tex;
}

// Doodles for the gaps between the quotes.
const DOODLES = [
  // crown
  (g, s) => {
    g.beginPath();
    for (const [x, y] of [
      [-1, 0.6],
      [-1, -0.5],
      [-0.45, 0.1],
      [0, -0.8],
      [0.45, 0.1],
      [1, -0.5],
      [1, 0.6],
    ])
      g.lineTo(x * s, y * s);
    g.closePath();
    g.stroke();
  },
  // heart
  (g, s) => {
    g.beginPath();
    g.moveTo(0, s * 0.8);
    g.bezierCurveTo(-s * 1.6, -s * 0.2, -s * 0.7, -s * 1.2, 0, -s * 0.35);
    g.bezierCurveTo(s * 0.7, -s * 1.2, s * 1.6, -s * 0.2, 0, s * 0.8);
    g.stroke();
  },
  // star
  (g, s) => {
    g.beginPath();
    for (let i = 0; i < 6; i++) g.lineTo(Math.sin(i * 2.513) * s, -Math.cos(i * 2.513) * s);
    g.stroke();
  },
  // arrow
  (g, s) => {
    g.beginPath();
    g.moveTo(-s, s * 0.5);
    g.quadraticCurveTo(-s * 0.2, -s * 0.9, s * 0.8, 0);
    g.moveTo(s * 0.75, -s * 0.6);
    g.lineTo(s * 0.85, s * 0.05);
    g.lineTo(s * 0.2, s * 0.12);
    g.stroke();
  },
  // eye
  (g, s) => {
    g.beginPath();
    g.moveTo(-s, 0);
    g.quadraticCurveTo(0, -s * 1.1, s, 0);
    g.quadraticCurveTo(0, s * 1.1, -s, 0);
    g.stroke();
    g.beginPath();
    g.arc(0, 0, s * 0.28, 0, 7);
    g.fill();
  },
  // spiral
  (g, s) => {
    g.beginPath();
    for (let a = 0; a < 15; a += 0.25) g.lineTo((Math.cos(a) * a * s) / 15, (Math.sin(a) * a * s) / 15);
    g.stroke();
  },
];

function paintDoodles(blocks, x0, w, ppm, rand) {
  return canvasTexture(Math.ceil(w * ppm), Math.ceil(WALL_H * ppm), (g, W, H) => {
    // Old jobs the council painted over.
    for (let i = 0; i < 5; i++) {
      g.save();
      g.globalAlpha = 0.5;
      patch(
        g,
        rand() * W * 0.85,
        H * (0.3 + rand() * 0.5),
        (0.8 + rand() * 1.8) * ppm,
        (0.5 + rand() * 0.9) * ppm,
        ["#6a5f63", "#75676a", "#5a5662"][i % 3],
        rand,
        ppm
      );
      g.restore();
    }
    g.lineCap = g.lineJoin = "round";
    let made = 0;
    for (let i = 0; i < 400 && made < 11; i++) {
      const s = 0.13 + rand() * 0.2;
      const x = x0 + 0.5 + rand() * (w - 1);
      const y = 0.5 + rand() * (WALL_H - 1.1);
      const m = s * 1.05;
      if (blocks.some((b) => x + m > b.x && x - m < b.x + b.w && y + m > b.y && y - m < b.y + b.h)) continue;
      made++;
      const color = SPRAY[Math.floor(rand() * SPRAY.length)];
      const px = (x - x0) * ppm;
      const py = H - y * ppm;
      g.save();
      g.translate(px, py);
      g.rotate((rand() - 0.5) * 0.6);
      g.fillStyle = g.strokeStyle = color;
      g.shadowColor = color;
      g.shadowBlur = 0.04 * ppm;
      g.lineWidth = 0.035 * ppm;
      DOODLES[Math.floor(rand() * DOODLES.length)](g, s * ppm);
      g.restore();
      mist(g, px, py, s * 1.5 * ppm, color, 50, rand);
      if (rand() > 0.4) drip(g, px, py + s * 0.7 * ppm, (0.1 + rand() * 0.3) * ppm, 0.018 * ppm, color);
    }
    showBricks(g, { x: x0, y: 0, w, h: WALL_H }, ppm, 0.4);
  });
}

// The street ---------------------------------------------------------------------------------------------------------

export function buildWall({ scene, items, coarse, reduced }) {
  const rand = seeded(1977);
  const blocks = measure(items);
  const length = arrange(blocks, rand);
  // The previous and next buttons follow the wall.
  blocks.sort((a, b) => a.x + a.w / 2 - (b.x + b.w / 2));
  blocks.forEach((b, i) => (items[i] = b.item));

  const X0 = -5;
  const X1 = length + 5;
  const span = X1 - X0;
  const mid = (X0 + X1) / 2;

  const add = (geo, mat, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const plane = (w, h) => new THREE.PlaneGeometry(w, h);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });

  const sky = canvasTexture(2048, 1024, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#0d1034");
    grad.addColorStop(0.28, "#2c2463");
    grad.addColorStop(0.42, "#8a3f7c");
    grad.addColorStop(0.49, "#f0805a");
    grad.addColorStop(0.52, "#ffc27a");
    grad.addColorStop(1, "#1a1428");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const y = Math.pow(rand(), 1.4) * h * 0.36;
      g.fillStyle = `rgba(255,250,235,${(0.25 + rand() * 0.6) * (1 - y / (h * 0.4))})`;
      g.fillRect(rand() * w, y, 1.6, 1.6);
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(255,${140 + rand() * 60},${130 + rand() * 50},.10)`;
      g.beginPath();
      g.ellipse(rand() * w, h * (0.36 + rand() * 0.12), 90 + rand() * 230, 3 + rand() * 9, 0, 0, 7);
      g.fill();
    }
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = sky;

  // Bricks, and their relief, which the paint shares.
  const bricks = (relief) => {
    const r = seeded(5);
    return canvasTexture(
      1024,
      1024,
      (g, w) => {
        const u = w / TILE;
        g.fillStyle = relief ? "#000" : "#4a3d44";
        g.fillRect(0, 0, w, w);
        for (let c = 0; c < TILE / COURSE; c++)
          for (let k = -1; k < TILE / BRICK; k++) {
            const x = (k * BRICK + (c % 2 ? BRICK / 2 : 0)) * u;
            // The brick that runs over the edge comes back on the other side.
            const tone = seeded(c * 31 + ((k + 8) % 8))();
            g.fillStyle = relief ? `hsl(0 0% ${78 + tone * 22}%)` : `hsl(${348 + tone * 16} ${20 + tone * 12}% ${30 + ((tone * 7) % 1) * 9}%)`;
            g.fillRect(x + 2.5, w - (c + 1) * COURSE * u + 2.5, BRICK * u - 5, COURSE * u - 5);
          }
        for (let i = 0; i < 9000; i++) {
          g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.10)";
          g.fillRect(r() * w, r() * w, 2, 2);
        }
      },
      { repeat: [1, 1], srgb: !relief }
    );
  };
  const brickMap = bricks(false);
  const reliefMap = bricks(true);
  // Bricks are laid from the world origin, wherever the surface that shows them starts.
  const aligned = (tex, x, y, w, h) => {
    const t = tex.clone();
    t.repeat.set(w / TILE, h / TILE);
    t.offset.set(x / TILE, y / TILE);
    t.needsUpdate = true;
    return t;
  };
  add(
    plane(span, WALL_H),
    new THREE.MeshStandardMaterial({
      map: aligned(brickMap, X0, 0, span, WALL_H),
      bumpMap: aligned(reliefMap, X0, 0, span, WALL_H),
      bumpScale: 2.5,
      roughness: 0.9,
    }),
    mid,
    WALL_H / 2,
    0
  );
  add(box(span, 0.14, 0.5), std("#8a7f86"), mid, WALL_H + 0.07, -0.12);

  // Paint: doodles first, then the quotes over them.
  const paint = (map, x, y, w, h, z, order) => {
    const mesh = add(
      plane(w, h),
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap: map,
        emissive: "#ffffff",
        emissiveIntensity: PAINT_GLOW,
        bumpMap: aligned(reliefMap, x, y, w, h),
        bumpScale: 1.2,
        roughness: 0.55,
        transparent: true,
        depthWrite: false,
      }),
      x + w / 2,
      y + h / 2,
      z
    );
    mesh.renderOrder = order;
    return mesh;
  };
  const chunk = 10;
  for (let x = X0; x < X1; x += chunk)
    paint(paintDoodles(blocks, x, Math.min(chunk, X1 - x), coarse ? 90 : 130, rand), x, 0, Math.min(chunk, X1 - x), WALL_H, 0.004, 1);
  const meshes = blocks.map((b, i) => {
    // Sharp enough for the letters, no sharper.
    const ppm = Math.min(coarse ? 260 : 400, Math.max(coarse ? 150 : 220, 42 / b.font));
    b.item.frame = { w: b.w, h: b.h, font: b.font };
    return paint(paintQuote(b, i, ppm), b.x, b.y, b.w, b.h, 0.008, 2);
  });

  // Lamps along the top. Their light is one shaded layer over wall and paint, cheaper than real lights.
  const bay = 7;
  const bays = Math.round(span / bay);
  const bayW = span / bays;
  const shade = canvasTexture(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#cbc1da";
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "lighten";
      const grad = g.createRadialGradient(w / 2, h * 0.02, 0, w / 2, h * 0.3, w * 0.62);
      grad.addColorStop(0, "#fffaf0");
      grad.addColorStop(0.45, "#fdebd2");
      grad.addColorStop(1, "#cbc1da");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "multiply";
      const dirt = g.createLinearGradient(0, h * 0.9, 0, h);
      dirt.addColorStop(0, "#fff");
      dirt.addColorStop(1, "#6b6272");
      g.fillStyle = dirt;
      g.fillRect(0, 0, w, h);
    },
    { repeat: [bays, 1] }
  );
  add(
    plane(span, WALL_H),
    new THREE.MeshBasicMaterial({
      map: shade,
      blending: THREE.MultiplyBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    mid,
    WALL_H / 2,
    0.012
  ).renderOrder = 3;
  const metal = std("#20242c", { roughness: 0.4, side: THREE.DoubleSide });
  const bulb = new THREE.MeshBasicMaterial({ color: "#fff0c8" });
  const halo = new THREE.SpriteMaterial({ map: glow("rgba(255,214,140,.55)"), blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < bays; i++) {
    const x = X0 + (i + 0.5) * bayW;
    add(box(0.05, 0.05, 0.8), metal, x, WALL_H + 0.42, 0.3);
    add(box(0.05, 0.4, 0.05), metal, x, WALL_H + 0.24, -0.08);
    add(new THREE.CylinderGeometry(0.06, 0.3, 0.24, 20, 1, true), metal, x, WALL_H + 0.3, 0.68);
    add(new THREE.SphereGeometry(0.1, 12, 8), bulb, x, WALL_H + 0.22, 0.68);
    const s = new THREE.Sprite(halo);
    s.position.set(x, WALL_H + 0.2, 0.72);
    s.scale.setScalar(1.7);
    scene.add(s);
  }

  // Pavement, kerb, road.
  const pavement = canvasTexture(
    1024,
    512,
    (g, w, h) => {
      g.fillStyle = "#77707c";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.09)";
        g.fillRect(rand() * w, rand() * h, 2, 2);
      }
      g.strokeStyle = "rgba(20,16,28,.6)";
      g.lineWidth = 4;
      for (let x = 0; x <= w; x += w / 4) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(0, h / 2);
      g.lineTo(w, h / 2);
      g.stroke();
      for (let i = 0; i < 26; i++) {
        g.fillStyle = SPRAY[i % SPRAY.length];
        g.globalAlpha = 0.65;
        g.beginPath();
        g.arc(20 + rand() * (w - 40), rand() * h * 0.5, 1.5 + rand() * 7, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    },
    { repeat: [span / 5.2, 1] }
  );
  add(plane(span, 2.6), std("#ffffff", { map: pavement, roughness: 0.95 }), mid, 0, 1.3).rotation.x = -Math.PI / 2;
  add(box(span, 0.13, 0.16), std("#9a929c"), mid, -0.062, 2.66);
  const asphalt = canvasTexture(
    1024,
    1024,
    (g, w, h) => {
      g.fillStyle = "#2f2d39";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 22000; i++) {
        g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.15)";
        g.fillRect(rand() * w, rand() * h, 2, 2);
      }
      g.fillStyle = "rgba(235,225,205,.72)";
      g.fillRect(w * 0.12, h * 0.485, w * 0.42, h * 0.022);
    },
    { repeat: [span / 7, 1] }
  );
  add(plane(span, 7.4), std("#ffffff", { map: asphalt, roughness: 0.85 }), mid, -0.12, 6.4).rotation.x = -Math.PI / 2;
  add(plane(span, 3), std("#5d5766"), mid, -0.02, 11.6).rotation.x = -Math.PI / 2;
  const pool = new THREE.MeshBasicMaterial({
    map: glow("rgba(255,205,140,.42)"),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < bays; i++) add(plane(6, 5), pool, X0 + (i + 0.5) * bayW, 0.012, 1.7).rotation.x = -Math.PI / 2;

  // The city: rooftops over the wall, houses across the road and at both ends.
  const houses = (w, h, m, base) =>
    canvasTexture(w, h, (g) => {
      for (let x = 0; x < w;) {
        const bw = (3 + rand() * 4) * m;
        const bh = h * (base + rand() * (1 - base));
        g.fillStyle = `hsl(${250 + rand() * 40} 28% ${9 + rand() * 6}%)`;
        g.fillRect(x, h - bh, bw + 1, bh);
        if (rand() > 0.5) g.fillRect(x + bw * 0.6, h - bh - 1.2 * m, 0.12 * m, 1.3 * m);
        for (let y = h - bh + 0.8 * m; y < h - m; y += 1.7 * m)
          for (let k = x + 0.6 * m; k < x + bw - m; k += 1.4 * m) {
            const lit = rand();
            g.fillStyle = lit > 0.62 ? (lit > 0.92 ? "#9fd8ff" : "#ffc56b") : "rgba(0,0,0,.35)";
            g.fillRect(k, y, 0.65 * m, 0.95 * m);
          }
        x += bw;
      }
    });
  const flat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide });
  const cityW = span + 50;
  add(plane(cityW, 15), flat(houses(4096, 600, 40, 0.55)), mid, 5.5, -16);
  add(plane(span, 9), flat(houses(4096, 720, 60, 0.6)), mid, 4.4, FAR_Z);
  for (const x of [X0, X1]) add(plane(FAR_Z, 8), flat(houses(1024, 640, 75, 0.75)), x, 3.9, FAR_Z / 2).rotation.y = Math.PI / 2;

  // Left behind by whoever painted this --------------------------------------------------------------------------------
  const cans = [];
  for (let i = 0; i < Math.round(length / 1.6); i++) cans.push([rand() * length, 0.2 + rand() * 0.35, SPRAY[i % SPRAY.length], rand() > 0.72]);
  const canGeo = new THREE.CylinderGeometry(0.034, 0.034, 0.17, 14);
  const capGeo = new THREE.CylinderGeometry(0.017, 0.025, 0.045, 12);
  for (const [x, z, color, fallen] of cans) {
    const can = new THREE.Group();
    can.position.set(x, fallen ? 0.034 : 0.085, z);
    can.rotation.set(fallen ? Math.PI / 2 : 0, 0, fallen ? rand() * 6 : 0);
    scene.add(can);
    add(canGeo, std(color, { roughness: 0.3, metalness: 0.2 }), 0, 0, 0, can);
    add(capGeo, std("#f3f3f3"), 0, 0.107, 0, can);
  }
  const crate = (x, z, turn, color) => {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = turn;
    scene.add(c);
    const m = std(color);
    for (const y of [0.05, 0.16, 0.27]) {
      for (const s of [-1, 1]) {
        add(box(0.4, 0.07, 0.02), m, 0, y, s * 0.17, c);
        add(box(0.02, 0.07, 0.34), m, s * 0.19, y, 0, c);
      }
    }
    for (const a of [-1, 1]) for (const s of [-1, 1]) add(box(0.04, 0.31, 0.04), m, a * 0.18, 0.155, s * 0.15, c);
  };
  crate(-0.6, 0.5, 0.3, "#2b6fd6");
  crate(-1.15, 0.45, -0.2, "#d6432b");
  crate(length + 0.7, 0.5, 0.5, "#e0a21f");

  // The radio on the crate.
  const radio = new THREE.Group();
  radio.position.set(-1.15, 0.5, 0.45);
  radio.rotation.y = 0.35;
  scene.add(radio);
  add(box(0.62, 0.3, 0.16), std("#262a33", { roughness: 0.4 }), 0, 0, 0, radio);
  add(box(0.5, 0.03, 0.03), std("#c8ccd4", { roughness: 0.3 }), 0, 0.23, 0, radio);
  for (const x of [-0.25, 0.25]) add(box(0.03, 0.1, 0.03), std("#c8ccd4", { roughness: 0.3 }), x, 0.18, 0, radio);
  const cones = [-0.19, 0.19].map((x) => {
    const cone = add(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 24), std("#aeb4c0", { roughness: 0.4 }), x, -0.02, 0.085, radio);
    cone.rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), std("#15171d"), 0, 0.002, 0, cone);
    return cone;
  });
  add(box(0.13, 0.09, 0.01), std("#ffb057", { emissive: "#ff8a2b", emissiveIntensity: 0.5 }), 0, 0, 0.082, radio);

  // A cat on the wall, watching.
  const cat = new THREE.Group();
  cat.position.set(Math.min(9, length / 2), WALL_H + 0.14, 0);
  scene.add(cat);
  const fur = std("#15121b", { roughness: 1 });
  const body = add(new THREE.SphereGeometry(0.17, 20, 16), fur, 0, 0.2, 0, cat);
  body.scale.set(0.85, 1.25, 0.9);
  const head = new THREE.Group();
  head.position.set(0, 0.48, 0.06);
  cat.add(head);
  add(new THREE.SphereGeometry(0.115, 20, 16), fur, 0, 0, 0, head);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0, 0.045, 0.1, 4), fur, s * 0.065, 0.11, 0, head);
    add(new THREE.SphereGeometry(0.02, 8, 8), new THREE.MeshBasicMaterial({ color: "#d8ff5a" }), s * 0.045, 0.015, 0.1, head);
  }
  const tail = new THREE.Group();
  tail.position.set(0.1, 0.06, 0.12);
  cat.add(tail);
  add(
    new THREE.TubeGeometry(
      new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(0.05, -0.2, 0.14), new THREE.Vector3(0.12, -0.46, 0.12)),
      12,
      0.024,
      8
    ),
    fur,
    0,
    0,
    0,
    tail
  );

  scene.add(new THREE.HemisphereLight("#ffe9dc", "#5a4a78", 2.1));
  const lamp = new THREE.DirectionalLight("#fff0d8", 1.9);
  lamp.position.set(mid - 3, 14, 9);
  lamp.target.position.set(mid, 0, 0);
  scene.add(lamp, lamp.target);

  // Walking ------------------------------------------------------------------------------------------------------------
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const face = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  return {
    fixed: true,
    meshes,
    exposure: 1,
    start: { position: new THREE.Vector3(2.4, 0, 8.4), yaw: -0.42, pitch: 0.14 },
    constrain(p) {
      p.x = Math.max(0.2, Math.min(length - 0.2, p.x));
      p.z = Math.max(1.3, Math.min(10.5, p.z));
      return p;
    },
    route: () => [],
    // A click on bare wall walks along to that spot.
    pointAt(ray, from) {
      const onGround = ray.intersectPlane(ground, new THREE.Vector3());
      if (onGround && onGround.z > 0) return onGround;
      const onWall = ray.intersectPlane(face, new THREE.Vector3());
      return onWall && onWall.setZ(from.z);
    },
    highlight(mesh, amount) {
      mesh.material.emissiveIntensity = PAINT_GLOW + amount * 0.35;
    },
    update(t) {
      if (reduced) return;
      tail.rotation.z = Math.sin(t * 1.3) * 0.35;
      head.rotation.y = Math.sin(t * 0.37) * 0.7;
      const beat = 1 + Math.pow(Math.max(0, Math.sin(t * 9.4)), 6) * 0.07;
      for (const c of cones) c.scale.set(beat, 1, beat);
    },
  };
}
