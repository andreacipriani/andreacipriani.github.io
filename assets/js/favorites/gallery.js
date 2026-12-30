// The quotes: an exhibition in a dark hall. Every quote is a painting in ink, ash and bone, under its own spotlight.
// The hall runs along z, with the entrance at +z. Free-standing walls divide it into bays. Sizes are in metres.
import * as THREE from "./three.min.js";
import { seeded, hash, canvasTexture, fitText, glow } from "./textures.js";

const W = 14;
const H = 4.8;
const BAY = 7;
const THICK = 0.36;
const HANG = 2.08; // height of the middle of a painting
const BONE = "#d9d1c1";
const INK = "#121012";

// Paintings ------------------------------------------------------------------------------------------------------------

const GROUNDS = {
  bone: { bg: "#cbc2b1", ink: INK, mark: "#8d8475", red: "#7e211d" },
  black: { bg: "#111012", ink: BONE, mark: "#3d3a3a", red: "#61161a" },
  ash: { bg: "#46433f", ink: "#efe8da", mark: "#262423", red: "#2a0d0e" },
  blood: { bg: "#3f0d11", ink: "#e9dfcf", mark: "#190608", red: "#190608" },
};
const ORDER = ["black", "bone", "black", "ash", "bone", "black", "blood", "bone", "ash"];

const HANDS = {
  rock: { font: "'Rock Salt'", leading: 1.75 },
  brush: { font: "'Caveat Brush'", leading: 1.08 },
  script: { font: "'Homemade Apple'", leading: 1.75 },
  type: { font: "'Special Elite'", leading: 1.32 },
  print: { font: "'IM Fell'", leading: 1.16, centered: true },
  note: { font: "'Covered By Your Grace'", leading: 1.12 },
};

// A dry brush: many bristles follow the path, each running out of paint on its own. path(t) gives [x, y].
function dryStroke(g, path, width, rand, bristles = 46, steps = 44) {
  g.save();
  g.lineCap = "round";
  const alpha = g.globalAlpha;
  for (let b = 0; b < bristles; b++) {
    const side = (b / (bristles - 1) - 0.5) * width;
    const from = rand() * 0.05;
    const to = 1 - Math.pow(rand(), 2) * 0.5;
    g.globalAlpha = alpha * (0.35 + rand() * 0.65);
    g.lineWidth = (width / bristles) * (0.7 + rand() * 1.7);
    g.beginPath();
    let down = false;
    for (let i = 0; i < steps; i++) {
      const t = from + ((to - from) * i) / (steps - 1);
      const [x, y] = path(t);
      const [x2, y2] = path(t + 0.01);
      const len = Math.hypot(x2 - x, y2 - y) || 1;
      const px = x - ((y2 - y) / len) * side;
      const py = y + ((x2 - x) / len) * side;
      if (down && rand() < 0.04 + t * 0.1) down = false;
      else {
        if (down) g.lineTo(px, py);
        else g.moveTo(px, py);
        down = true;
      }
    }
    g.stroke();
  }
  g.restore();
}

function splatter(g, x, y, reach, count, rand) {
  for (let i = 0; i < count; i++) {
    const a = rand() * 6.3;
    const d = reach * Math.pow(rand(), 0.7);
    g.beginPath();
    g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, reach * 0.028 * rand() * rand() + 0.7, reach * 0.022 * rand() * rand() + 0.7, a, 0, 7);
    g.fill();
  }
}

const MOTIFS = [
  // enso
  (g, w, h, r) => {
    const R = Math.min(w, h) * 0.36;
    const a0 = r() * 6;
    dryStroke(g, (t) => [w / 2 + Math.cos(a0 + t * 6) * R, h * 0.47 + Math.sin(a0 + t * 6) * R * 0.96], R * 0.34, r, 64, 70);
  },
  // eclipse
  (g, w, h, r) => {
    const R = Math.min(w, h) * 0.31;
    const x = w * (0.4 + r() * 0.25);
    const y = h * 0.42;
    const halo = g.createRadialGradient(x, y, R * 0.9, x, y, R * 1.7);
    halo.addColorStop(0, g.fillStyle);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = halo;
    g.globalAlpha *= 0.6;
    g.fillRect(0, 0, w, h);
    g.globalAlpha /= 0.6;
    g.fillStyle = g.strokeStyle;
    g.beginPath();
    g.arc(x, y, R, 0, 7);
    g.fill();
  },
  // tree
  (g, w, h, r) => {
    const branch = (x, y, a, len, thick, depth) => {
      const bend = a + (r() - 0.5) * 0.5;
      const x2 = x + Math.cos(bend) * len;
      const y2 = y + Math.sin(bend) * len;
      g.lineWidth = thick;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5, x2, y2);
      g.stroke();
      if (!depth) return;
      const n = r() > 0.75 ? 3 : 2;
      for (let i = 0; i < n; i++) branch(x2, y2, bend + (i - (n - 1) / 2) * (0.5 + r() * 0.45), len * (0.68 + r() * 0.16), thick * 0.66, depth - 1);
    };
    g.lineCap = "round";
    branch(w * (r() > 0.5 ? 0.84 : 0.16), h * 1.02, -Math.PI / 2, h * 0.25, h * 0.04, 7);
  },
  // two fields and a horizon
  (g, w, h, r) => {
    const y = h * (0.52 + r() * 0.16);
    for (const [top, size, a] of [
      [h * 0.06, y - h * 0.09, 0.55],
      [y + h * 0.03, h * 0.91 - y, 1],
    ]) {
      const alpha = g.globalAlpha;
      g.globalAlpha = alpha * a;
      for (let i = 0; i < 9; i++) {
        const cy = top + (size * (i + 0.5)) / 9;
        dryStroke(g, (t) => [w * (0.05 + t * 0.93), cy + Math.sin(t * 5 + i) * h * 0.005], size / 7, r, 26, 18);
      }
      g.globalAlpha = alpha;
    }
  },
  // rain
  (g, w, h, r) => {
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      g.lineWidth = w * (0.001 + r() * r() * 0.009);
      g.beginPath();
      g.moveTo(x, -5);
      g.lineTo(x + (r() - 0.5) * w * 0.006, h * (0.12 + r() * 0.9));
      g.stroke();
    }
    dryStroke(g, (t) => [w * t, h * 0.05], h * 0.13, r, 40, 30);
  },
  // folded ink
  (g, w, h, r) => {
    for (let i = 0; i < 46; i++) {
      const x = Math.pow(r(), 1.3) * w * 0.36;
      const y = h * (0.12 + r() * 0.68);
      const s = Math.min(w, h) * (0.012 + r() * r() * 0.12);
      const a = r() * 3;
      for (const m of [-1, 1]) {
        g.beginPath();
        g.ellipse(w / 2 + m * x, y, s, s * (0.5 + r() * 0.1), m * a, 0, 7);
        g.fill();
      }
    }
  },
  // loops, written but not legible
  (g, w, h, r) => {
    g.lineWidth = w * 0.006;
    g.globalAlpha *= 0.55;
    for (let row = 0; row < 4; row++) {
      const y = h * (0.2 + row * 0.2);
      const s = h * (0.07 + r() * 0.05);
      g.beginPath();
      for (let t = 0; t < 60; t += 0.2)
        g.lineTo(w * 0.04 + (t / 60) * w * 0.92 + Math.cos(t) * s, y + Math.sin(t) * s * (0.7 + Math.sin(t * 0.13) * 0.4));
      g.stroke();
    }
  },
  // a thin figure, walking away
  (g, w, h, r) => {
    const x = w * (r() > 0.5 ? 0.83 : 0.17);
    const line = (x1, y1, x2, y2, t) => dryStroke(g, (k) => [x + (x1 + (x2 - x1) * k) * h, h * (y1 + (y2 - y1) * k)], h * t, r, 16, 14);
    line(0, 0.27, 0.005, 0.58, 0.05);
    line(0.005, 0.56, -0.05, 0.96, 0.03);
    line(0.005, 0.56, 0.055, 0.96, 0.03);
    line(0, 0.31, -0.05, 0.57, 0.018);
    line(0, 0.31, 0.045, 0.58, 0.018);
    g.beginPath();
    g.ellipse(x, h * 0.215, h * 0.022, h * 0.038, 0.1, 0, 7);
    g.fill();
    dryStroke(g, (t) => [w * t, h * 0.965], h * 0.02, r, 14, 20);
  },
];

// Flags don't render as letters on every system, and don't belong on a signature.
const plainName = (s) => s.replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F]/gu, "").trim();

function paint(work, index, coarse) {
  const { item, w, h, n } = work;
  const rand = seeded(hash(item.text));
  const ppm = coarse ? (n > 600 ? 270 : 210) : n > 600 ? 400 : 310;
  const ground = GROUNDS[work.ground];
  return canvasTexture(Math.round(w * ppm), Math.round(h * ppm), (g, W, H) => {
    g.fillStyle = ground.bg;
    g.fillRect(0, 0, W, H);
    // The ground is brushed on, and uneven.
    for (let i = 0; i < 12; i++) {
      g.strokeStyle = i % 2 ? "#000" : "#fff";
      g.globalAlpha = i % 2 ? 0.07 : 0.028;
      const y = rand() * H;
      const tilt = (rand() - 0.5) * H * 0.3;
      dryStroke(g, (t) => [W * (t * 1.1 - 0.05), y + tilt * t], H * (0.1 + rand() * 0.2), rand, 30, 14);
    }
    const accent = work.entrance || index % 5 === 3;
    g.fillStyle = g.strokeStyle = accent ? ground.red : ground.mark;
    // Long texts need a quieter picture behind them.
    g.globalAlpha = n > 400 ? 0.4 : n > 170 ? 0.6 : 0.85;
    g.save();
    MOTIFS[work.motif](g, W, H, rand);
    g.restore();
    splatter(g, rand() * W, rand() * H, Math.min(W, H) * 0.5, 60, rand);
    g.globalAlpha = 1;

    const { font, leading, centered } = HANDS[work.hand];
    const margin = Math.min(W, H) * 0.1;
    const nameSize = Math.min(W, H) * 0.052;
    const boxW = W - margin * 2;
    const boxH = H - margin * 2 - nameSize * 2.6;
    const fit = fitText(g, item.text, `400 $px ${font}`, boxW, boxH, Math.round(0.42 * ppm), 14, leading);
    work.font = fit.size / ppm;
    g.font = `400 ${fit.size}px ${font}`;
    g.textBaseline = "middle";
    g.fillStyle = ground.ink;
    const top = margin + (boxH - fit.lines.length * fit.step) / 2;
    fit.lines.forEach((line, i) => {
      const x = centered ? (W - g.measureText(line).width) / 2 : margin;
      const y = top + (i + 0.5) * fit.step;
      // A second, thinner coat that doesn't quite meet the first.
      g.globalAlpha = 0.3;
      g.fillText(line, x + fit.size * 0.018, y + fit.size * 0.022);
      g.globalAlpha = 0.96;
      g.fillText(line, x, y);
    });
    g.globalAlpha = 0.85;
    g.font = `400 ${nameSize}px 'Homemade Apple'`;
    g.textAlign = "right";
    g.fillText(plainName(item.title), W - margin, H - margin - nameSize * 0.3);
    if (n < 170) {
      g.globalAlpha = 0.7;
      splatter(g, margin + rand() * boxW, H * (0.2 + rand() * 0.6), fit.size * 1.6, 26, rand);
    }

    // The weave, then the light of the lamp above.
    g.globalAlpha = 1;
    g.fillStyle = "rgba(0,0,0,.05)";
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.4);
    g.fillStyle = "rgba(255,255,255,.016)";
    for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1.4, H);
    const light = g.createRadialGradient(W / 2, H * 0.1, 0, W / 2, H * 0.35, Math.hypot(W, H) * 0.66);
    light.addColorStop(0, "#fffaf0");
    light.addColorStop(0.5, "#ddd4c8");
    light.addColorStop(1, "#77706c");
    g.globalCompositeOperation = "multiply";
    g.fillStyle = light;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
  });
}

// Short and long take turns; nothing hangs next to its twin.
function curate(items) {
  const works = items.map((item) => ({ item, n: item.text.length }));
  const take = (test) => works.splice(Math.max(0, works.findIndex(test)), 1)[0];
  const byLength = (a, b) => a.n - b.n || hash(a.item.text) - hash(b.item.text);
  const entrance = take((w) => w.item.place === "entrance");
  const end = works.length ? take((w) => w.item.place === "end") : null;
  works.sort(byLength);
  const half = Math.ceil(works.length / 2);
  const short = works.slice(0, half).sort((a, b) => hash(a.item.text) - hash(b.item.text));
  const long = works.slice(half).sort((a, b) => hash(a.item.text) - hash(b.item.text));
  const middle = short.flatMap((w, i) => (long[i] ? [w, long[i]] : [w]));
  return { entrance, end, middle };
}

const turns = {};
const next = (key, list) => list[(turns[key] = (turns[key] ?? -1) + 1) % list.length];

function design(work, i, big) {
  const { n } = work;
  const size = n < 110 ? "short" : n < 330 ? "mid" : "long";
  work.hand = next(
    size,
    { short: ["rock", "brush", "print", "rock"], mid: ["script", "type", "rock", "print", "note"], long: ["type", "note", "print"] }[size]
  );
  [work.w, work.h] = big
    ? [4.3, 2.75]
    : next(
        "size" + size,
        {
          short: [
            [2.8, 2],
            [2.2, 2.8],
            [2.5, 2.5],
          ],
          mid: [
            [2.9, 2.3],
            [2.4, 2.9],
          ],
          long: [
            [2.95, 2.75],
            [2.7, 2.95],
          ],
        }[size]
      );
  work.ground = ORDER[i % ORDER.length];
  work.motif = i % MOTIFS.length;
}

// The hall --------------------------------------------------------------------------------------------------------------

// With a `door` ({ x, w, h }) the entrance wall has an opening: the piazza at /world/ is on the other side.
export function buildGallery({ scene, items, coarse, reduced, door }) {
  const { entrance, end, middle } = curate(items);
  // Four paintings on the side walls of a bay, up to two on each side of a free-standing wall.
  let slabs = 1;
  while (4 * (slabs + 1) + 4 * slabs - 2 < middle.length) slabs++;
  const bays = slabs + 1;
  const L = bays * BAY;
  const zTop = L / 2;
  const bayZ = (b) => zTop - (b + 0.5) * BAY;
  const slabZ = (s) => zTop - (s + 1) * BAY;
  const slabX = (s) => (s % 2 ? 1.75 : -1.75);
  const slabW = 7.2;

  // Places in the order of a visit: down the hall in a zigzag, bay after bay.
  const places = [];
  const free = 4 * bays + 4 * slabs - 2 - middle.length;
  let skip = free;
  places.push({ x: slabX(0), z: slabZ(0) + THICK / 2, turn: 0, entrance: true });
  for (let b = 0; b < bays; b++) {
    const near = b % 2 ? 1 : -1;
    const side = (s, dz) => places.push({ x: (s * W) / 2, z: bayZ(b) + dz, turn: (-s * Math.PI) / 2 });
    // The back of the wall you just walked around, unless there are fewer paintings than places.
    if (b > 0) {
      const one = skip > 0;
      if (one) skip--;
      for (const dx of one ? [0] : [1.75, -1.75]) places.push({ x: slabX(b - 1) + dx, z: slabZ(b - 1) - THICK / 2, turn: Math.PI });
    }
    side(near, 1.65);
    side(near, -1.65);
    if (b < slabs) {
      if (b > 0) {
        const one = skip > 0;
        if (one) skip--;
        for (const dx of one ? [0] : [-1.75, 1.75]) places.push({ x: slabX(b) + dx, z: slabZ(b) + THICK / 2, turn: 0 });
      }
    } else places.push({ x: 0, z: -zTop, turn: 0, end: true });
    side(-near, -1.65);
    side(-near, 1.65);
  }
  const works = [];
  for (const place of places) {
    const work = place.entrance ? entrance : place.end ? end : middle.shift();
    if (!work) continue;
    design(work, works.length, place.entrance || place.end);
    if (place.entrance) Object.assign(work, { ground: "bone", hand: "rock", motif: 0 });
    if (place.end) Object.assign(work, { ground: "black", hand: "script", motif: 1 });
    works.push(Object.assign(work, place));
  }
  // The previous and next buttons follow the visit.
  works.forEach((w, i) => (items[i] = w.item));
  items.length = works.length;

  scene.background = new THREE.Color("#050506");
  scene.fog = new THREE.Fog("#050506", 9, 34);
  // Nothing here needs real lights: the light is painted in. What stands in the hall is also reflected in the floor.
  const mirror = new THREE.Group();
  mirror.scale.y = -1;
  scene.add(mirror);
  const add = (geo, mat, x, y, z, turn = 0, reflect = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = turn;
    scene.add(m);
    if (reflect) mirror.add(m.clone());
    return m;
  };
  const plane = (w, h) => new THREE.PlaneGeometry(w, h);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const flat = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });
  const rand = seeded(1888);

  const plaster = (base, spread, w, h, repeat) =>
    canvasTexture(
      w,
      h,
      (g) => {
        g.fillStyle = base;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 90; i++) {
          const x = rand() * w;
          const y = rand() * h;
          const r = 30 + rand() * 170;
          // Drawn around the edges too, so that the tiles meet.
          for (const ox of [-w, 0, w])
            for (const oy of [-h, 0, h]) {
              if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
              const c = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
              c.addColorStop(0, i % 2 ? `rgba(255,250,240,${spread})` : `rgba(0,0,0,${spread * 5})`);
              c.addColorStop(1, "rgba(0,0,0,0)");
              g.fillStyle = c;
              g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
            }
        }
        for (let i = 0; i < 5000; i++) {
          g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,.025)" : "rgba(0,0,0,.12)";
          g.fillRect(rand() * w, rand() * h, 1.5, 1.5);
        }
      },
      { repeat }
    );
  const wallTex = plaster("#242223", 0.035, 512, 512, [1, 1]);
  const wallMat = (w) => {
    const t = wallTex.clone();
    t.repeat.set(w / H, 1);
    t.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map: t });
  };
  const occluders = [
    add(plane(L, H), wallMat(L), -W / 2, H / 2, 0, Math.PI / 2),
    add(plane(L, H), wallMat(L), W / 2, H / 2, 0, -Math.PI / 2),
    add(plane(W, H), wallMat(W), 0, H / 2, -zTop),
  ];
  if (door) {
    const left = W / 2 + door.x - door.w / 2;
    const right = W / 2 - door.x - door.w / 2;
    occluders.push(
      add(plane(left, H), wallMat(left), (left - W) / 2, H / 2, zTop, Math.PI),
      add(plane(right, H), wallMat(right), (W - right) / 2, H / 2, zTop, Math.PI),
      add(plane(door.w, H - door.h), wallMat(door.w), door.x, (H + door.h) / 2, zTop, Math.PI)
    );
  } else occluders.push(add(plane(W, H), wallMat(W), 0, H / 2, zTop, Math.PI));
  const slabTall = 3.95;
  const edge = flat("#111011");
  for (let s = 0; s < slabs; s++) {
    const face = wallMat(slabW);
    occluders.push(add(box(slabW, slabTall, THICK), [edge, edge, edge, edge, face, face], slabX(s), slabTall / 2, slabZ(s)));
  }
  add(plane(W, L), flat("#060607"), 0, H, 0, 0, false).rotation.x = Math.PI / 2;

  // Polished concrete.
  const floor = add(
    plane(W, L),
    new THREE.MeshBasicMaterial({ map: plaster("#1a191a", 0.03, 1024, 1024, [W / 7, L / 7]), transparent: true, opacity: 0.8 }),
    0,
    0,
    0,
    0,
    false
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 2;

  // Hanging --------------------------------------------------------------------------------------------------------------
  const beam = canvasTexture(256, 256, (g, w, h) => {
    // An arc of light on the wall, brightest just under the lamp.
    const c = g.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.52, w * 0.5);
    c.addColorStop(0, "rgba(255,240,216,.62)");
    c.addColorStop(0.55, "rgba(255,232,204,.27)");
    c.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
  });
  const glare = (map, extra) =>
    new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...extra });
  const beamMat = glare(beam);
  const spillMat = glare(glow("rgba(255,236,208,.26)"));
  const black = flat("#070707");
  const lens = flat("#fff3da", { fog: false });
  const lampGeo = new THREE.CylinderGeometry(0.055, 0.07, 0.24, 14);
  const lensGeo = new THREE.SphereGeometry(0.045, 10, 8);

  const meshes = works.map((work, i) => {
    const { x, z, turn, w, h, item } = work;
    const nx = Math.sin(turn);
    const nz = Math.cos(turn);
    const at = (out, along = 0) => [x + nx * out + nz * along, z + nz * out - nx * along];
    const put = (geo, mat, out, y, along, reflect) => {
      const [px, pz] = at(out, along);
      return add(geo, mat, px, y, pz, turn, reflect);
    };
    const map = paint(work, i, coarse);
    item.frame = { w: w + 0.1, h: h + 0.1, font: work.font };
    const light = put(plane(w + 2.1, 4.3), beamMat, 0.01, 2.2, 0);
    light.renderOrder = 1;
    put(box(w + 0.07, h + 0.07, 0.07), black, 0.045, HANG, 0);
    const mesh = put(plane(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false }), 0.085, HANG, 0);
    // The label beside it.
    const card = canvasTexture(192, 128, (g, cw, ch) => {
      g.fillStyle = "#b9b2a4";
      g.fillRect(0, 0, cw, ch);
      g.fillStyle = INK;
      g.textBaseline = "top";
      const t = fitText(g, plainName(item.title), "400 $px 'Special Elite'", cw - 28, 62, 26, 12, 1.15);
      t.lines.forEach((l, k) => g.fillText(l, 14, 16 + k * t.step));
      g.font = "400 17px 'Special Elite'";
      g.fillText(`${i + 1} / ${works.length}`, 14, ch - 30);
    });
    put(plane(0.21, 0.14), new THREE.MeshBasicMaterial({ map: card }), 0.012, 1.25, w / 2 + 0.2);
    // Its lamp, and the light it spills on the floor.
    const lamp = put(lampGeo, black, 1.35, H - 0.42, 0, false);
    lamp.rotation.set(-0.5, turn, 0, "YXZ");
    put(box(0.02, 0.32, 0.02), black, 1.4, H - 0.16, 0, false);
    put(lensGeo, lens, 1.29, H - 0.54, 0);
    const spill = put(plane(w + 1.8, 2.6), spillMat, 1.1, 0.006, 0, false);
    spill.rotation.set(-Math.PI / 2, 0, turn);
    spill.renderOrder = 3;
    return mesh;
  });

  // Benches in the middle of every other bay.
  const wood = flat("#1c1613");
  const leather = flat("#0d0c0d");
  const benches = [];
  for (let b = 1; b < bays; b += 2) {
    const bx = b % 4 === 1 ? 2.2 : -2.2;
    benches.push([bx, bayZ(b)]);
    add(box(1.9, 0.09, 0.5), leather, bx, 0.43, bayZ(b));
    for (const s of [-0.75, 0.75]) add(box(0.07, 0.39, 0.44), wood, bx + s, 0.195, bayZ(b));
  }

  // The cat found its way in.
  const cat = new THREE.Group();
  const [catX, catZ] = benches[0] || [2, 0];
  cat.position.set(catX - 0.5, 0.475, catZ);
  cat.rotation.y = 0.35;
  scene.add(cat);
  const fur = flat("#1a1719");
  const part = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  part(new THREE.SphereGeometry(0.13, 18, 14), fur, 0, 0.15, 0, cat).scale.set(0.85, 1.25, 0.95);
  const head = new THREE.Group();
  head.position.set(0, 0.37, 0.05);
  cat.add(head);
  part(new THREE.SphereGeometry(0.088, 18, 14), fur, 0, 0, 0, head);
  for (const s of [-1, 1]) {
    part(new THREE.CylinderGeometry(0, 0.034, 0.08, 4), fur, s * 0.05, 0.085, 0, head);
    part(new THREE.SphereGeometry(0.014, 8, 8), flat("#d9c56a"), s * 0.034, 0.012, 0.078, head);
  }

  // A mobile that never quite stops, over the first bay.
  const mobile = new THREE.Group();
  mobile.position.set(3.1, H - 0.1, bayZ(0) - 1.2);
  scene.add(mobile);
  const wire = flat("#4a4643");
  const leaf = new THREE.SphereGeometry(1, 20, 12);
  const arms = [];
  let parent = mobile;
  const leaves = ["#050505", "#5e1417", "#c9c0b0", "#050505"];
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.position.set(i ? 0.62 - i * 0.1 : 0, i ? -0.3 : -0.35, 0);
    parent.add(arm);
    const span = 1.35 - i * 0.24;
    part(box(0.008, 0.35, 0.008), wire, 0, 0.16, 0, arm);
    part(box(span, 0.012, 0.012), wire, 0, 0, 0, arm);
    part(leaf, flat(leaves[i]), -span / 2, -0.02, 0, arm).scale.set(0.2 - i * 0.03, 0.14 - i * 0.02, 0.008);
    arms.push(arm);
    parent = arm;
  }
  part(leaf, flat("#c9c0b0"), 0.32, -0.02, 0, parent).scale.set(0.09, 0.09, 0.008);

  // Walking --------------------------------------------------------------------------------------------------------------
  const GAP = 0.5;
  const blocks = [];
  for (let s = 0; s < slabs; s++) blocks.push({ x: slabX(s), z: slabZ(s), hx: slabW / 2 + GAP, hz: THICK / 2 + GAP });
  for (const [x, z] of benches) blocks.push({ x, z, hx: 0.95 + 0.35, hz: 0.25 + 0.35 });
  const inside = (b, x, z, slack = 0) => Math.abs(x - b.x) < b.hx - slack && Math.abs(z - b.z) < b.hz - slack;
  // Whether the straight way from p to q runs into the block: clips the segment against it.
  const crosses = (b, p, q) => {
    let t0 = 0;
    let t1 = 1;
    for (const [from, to, c, half] of [
      [p.x, q.x, b.x, b.hx - 0.02],
      [p.z, q.z, b.z, b.hz - 0.02],
    ]) {
      const d = to - from;
      if (Math.abs(d) < 1e-6) {
        if (Math.abs(from - c) >= half) return false;
        continue;
      }
      const a = (c - half - from) / d;
      const e = (c + half - from) / d;
      t0 = Math.max(t0, Math.min(a, e));
      t1 = Math.min(t1, Math.max(a, e));
    }
    return t0 < t1;
  };
  const corners = blocks.flatMap((b) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.Vector3(b.x + sx * b.hx, 1.62, b.z + sz * b.hz))));

  return {
    fixed: true,
    reach: BAY - THICK - 0.6,
    meshes,
    occluders,
    front: zTop,
    halfWidth: W / 2,
    exposure: 1.15,
    start: { position: new THREE.Vector3(1.9, 0, zTop - 0.7), yaw: 0.3, pitch: 0.03 },
    constrain(p) {
      p.x = Math.max(-W / 2 + 0.7, Math.min(W / 2 - 0.7, p.x));
      p.z = Math.max(-zTop + 0.7, Math.min(zTop - 0.6, p.z));
      for (const b of blocks) {
        if (!inside(b, p.x, p.z)) continue;
        const dx = b.hx - Math.abs(p.x - b.x);
        const dz = b.hz - Math.abs(p.z - b.z);
        if (dz < dx) p.z = b.z + (p.z < b.z ? -1 : 1) * b.hz;
        else p.x = b.x + (p.x < b.x ? -1 : 1) * b.hx;
      }
      return p;
    },
    // The shortest way around the free-standing walls, from corner to corner.
    route(a, b) {
      const nodes = [a, b, ...corners];
      const best = nodes.map(() => Infinity);
      const via = nodes.map(() => -1);
      const open = new Set(nodes.keys());
      best[0] = 0;
      while (open.size) {
        let i = -1;
        for (const k of open) if (i < 0 || best[k] < best[i]) i = k;
        open.delete(i);
        if (i === 1 || best[i] === Infinity) break;
        for (const k of open) {
          const d = best[i] + Math.hypot(nodes[i].x - nodes[k].x, nodes[i].z - nodes[k].z);
          if (d >= best[k] || blocks.some((block) => crosses(block, nodes[i], nodes[k]))) continue;
          best[k] = d;
          via[k] = i;
        }
      }
      const points = [];
      for (let k = via[1]; k > 0; k = via[k]) points.unshift(nodes[k].clone());
      return points;
    },
    highlight(mesh, amount) {
      mesh.material.color.setScalar(1 + amount * 0.3);
    },
    update(t) {
      if (reduced) return;
      arms.forEach((arm, i) => (arm.rotation.y = Math.sin(t * (0.11 + i * 0.05) + i * 2) * 1.6));
      head.rotation.y = Math.sin(t * 0.37) * 0.8;
    },
  };
}
