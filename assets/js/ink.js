// The brush paintings: <canvas class="ink" data-ink="sea">. They are drawn with the colours of the theme, stroke by stroke
// while you look, and are the same at every visit. To add one, write a generator in PAINTINGS and use its name, for a note as
// "ink: name" at the top of its file.

const BUDGET = 7; // milliseconds of painting in a frame
const still = matchMedia("(prefers-reduced-motion: reduce)");

function painter(canvas) {
  const { width: W, height: H } = canvas.getBoundingClientRect();
  if (!W || !H) return null;
  const density = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * density);
  canvas.height = Math.round(H * density);
  const g = canvas.getContext("2d");
  g.scale(density, density);
  const colours = getComputedStyle(canvas);
  const ink = colours.getPropertyValue("--ink").trim();
  const red = colours.getPropertyValue("--red").trim();
  const paper = colours.getPropertyValue("--paper").trim();

  let seed = 11 + 7919 * Number(canvas.dataset.seed || 4);
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const table = Array.from({ length: 4096 }, random);
  const noise = (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return table[i & 4095] * (1 - u) + table[(i + 1) & 4095] * u;
  };

  // One loaded brush: many bristles along a path, running dry on the way. path(t) gives [x, y, width] for t from 0 to 1.
  function* brush(path, width, { load = 1, dry = 0.5, length = W, step = 4, colour = ink } = {}) {
    const n = Math.ceil(width * 1.1);
    const shift = random() * 900;
    const bristles = Array.from({ length: n }, (_, i) => {
      const o = i / n - 0.5;
      const edge = 1 - Math.pow(Math.abs(o) * 2, 5);
      return {
        o,
        i,
        edge,
        wet: noise(shift + i * 0.13) * 0.6 + random() * 0.4,
        seed: random() * 3000,
        from: random() * 0.03 * (1 - edge * 0.6),
        to: 1 - random() * 0.1 * (1.3 - edge),
        line: 0.7 + random() * 1.6,
        last: null,
      };
    });
    for (let x = 0; x <= length; x += step) {
      const t = x / length;
      const [px, py, scale = 1] = path(t);
      g.strokeStyle = colour;
      for (const b of bristles) {
        if (t < b.from || t > b.to) continue;
        const qx = px + (noise(b.seed + x * 0.01) - 0.5) * 2;
        const qy = py + b.o * width * scale + (noise(b.seed + x * 0.02) - 0.5) * 2.5;
        const wet = b.wet + 0.55 * noise(shift + t * 9 + b.i * 0.05) - dry * (0.25 + t * 0.95);
        if (b.last && wet > 0.18) {
          g.globalAlpha = Math.max(0, Math.min(1, load * (0.35 + wet) * b.edge));
          g.lineWidth = b.line;
          g.beginPath();
          g.moveTo(b.last[0], b.last[1]);
          g.lineTo(qx, qy);
          g.stroke();
        }
        b.last = [qx, qy];
      }
      yield;
    }
    g.globalAlpha = 1;
  }

  const dot = (x, y, r, colour = red) => {
    g.globalAlpha = 1;
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };

  function splatter(x, y, n, spread, colour) {
    for (let i = 0; i < n; i++) {
      const a = random() * 6.3;
      const r = spread * random() * random();
      g.globalAlpha = 0.5 + random() * 0.5;
      g.fillStyle = colour;
      g.beginPath();
      g.ellipse(x + Math.cos(a) * r * 2, y + Math.sin(a) * r * 0.6, 0.5 + random() ** 2 * 3, 0.5 + random() ** 2 * 2, a, 0, 6.3);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  return { W, H, g, ink, red, paper, random, noise, brush, dot, splatter, data: canvas.dataset, canvas };
}

const PAINTINGS = {
  // A swimmer far out.
  *sea({ W, H, random, noise, brush, dot }) {
    const small = W < 700;
    const strokes = 12;
    const widest = Math.min(small ? 84 : 135, H * 0.3);
    const bottom = H - widest * 0.62;
    for (let i = 0; i < strokes; i++) {
      const t = i / (strokes - 1);
      const y = 22 + (bottom - 22) * Math.pow(t, 1.4);
      const width = 13 + t * (widest - 13);
      const phase = random() * 99;
      const shift = (random() - 0.5) * W * 0.35 * (1 - t * 0.6);
      const back = i % 2;
      const path = (u) => [
        (back ? 1 - u : u) * W * 1.15 - W * 0.075 + shift,
        y + Math.sin(u * 5 + phase) * (3 + t * 18) + (noise(phase + u * 5) - 0.5) * (4 + t * 30),
        0.75 + 0.5 * noise(phase + u * 4),
      ];
      yield* brush(path, width, { load: 0.22 + t * 0.85, dry: 0.72 - t * 0.35, length: W * 1.15, step: 5 });
      if (i === 4) dot(W * (small ? 0.74 : 0.69), 22 + (bottom - 22) * 0.13, small ? 8 : 12);
    }
    dot(W * (small ? 0.74 : 0.69), 22 + (bottom - 22) * 0.13, small ? 8 : 12);
  },

  // Achilles, quick and red, and the tortoise he does not reach.
  *tortoise({ W, H, g, red, brush, splatter }) {
    const s = Math.min(W / 440, H / 330);
    g.translate((W - 440 * s) / 2, (H - 330 * s) / 2);
    g.scale(s, s);
    const x = 40;
    const y = 200;
    for (let r = 0; r < 4; r++) {
      const shell = (u) => {
        const a = Math.PI * (1 - u);
        return [x + 150 + Math.cos(a) * (150 - r * 38), y - Math.sin(a) * (128 - r * 33), 0.55 + 0.45 * Math.sin(Math.PI * u)];
      };
      yield* brush(shell, 46, { dry: 0.3, length: 480 - r * 110, step: 3 });
    }
    yield* brush((u) => [x - 22 + u * 350, y + 14 + Math.sin(u * 6) * 3], 20, { dry: 0.35, length: 350 });
    yield* brush((u) => [x + 300 + u * 84, y + 2 - Math.sin(u * 2.1) * 46, 0.7 + u * 0.75], 40, { dry: 0, length: 110, step: 2 });
    for (const leg of [34, 222]) yield* brush((u) => [x + leg + u * 44, y + 40 + u * 3], 38, { dry: 0.1, length: 44, step: 2 });
    yield* brush((u) => [4 + u * 392, y + 106 - Math.sin(u * 2.6) * 14, 1 - u * 0.55], 13, { dry: 0.55, length: 392, step: 3, colour: red });
    splatter(404, y + 98, 20, 24, red);
  },

  // The tree of abstraction, with a red fruit for each project.
  *tree({ W, H, g, ink, random, dot, data }) {
    const s = Math.min(W / 660, H / 740);
    g.translate((W - 660 * s) / 2, H - 740 * s);
    g.scale(s, s);
    const tips = [];
    let branches = [{ x: 335, y: 745, a: -1.6, l: 152, w: 40 }];
    for (let level = 7; level >= 0; level--) {
      const next = [];
      for (const { x, y, a, l, w } of branches) {
        const x2 = x + Math.cos(a) * l;
        const y2 = y + Math.sin(a) * l;
        const bend = (random() - 0.5) * l * 0.35;
        const n = Math.ceil(w * 1.6) + 1;
        g.strokeStyle = ink;
        for (let i = 0; i < n; i++) {
          const o = (i / n - 0.5) * w;
          const ox = -Math.sin(a) * o;
          const oy = Math.cos(a) * o;
          g.globalAlpha = 0.45 + random() * 0.5;
          g.lineWidth = 0.6 + random() * 1.7;
          g.beginPath();
          g.moveTo(x + ox, y + oy);
          g.quadraticCurveTo((x + x2) / 2 + bend + ox, (y + y2) / 2 + bend * 0.4 + oy, x2 + ox * 0.66, y2 + oy * 0.66);
          g.stroke();
        }
        const children = level > 4 ? 2 : 2 + (random() > 0.6);
        for (let i = 0; i < children; i++)
          next.push({
            x: x2,
            y: y2,
            a: a + (i - (children - 1) / 2) * (0.62 + random() * 0.35) + (random() - 0.5) * 0.25,
            l: l * (0.7 + random() * 0.14),
            w: w * 0.64,
          });
        if (!level) tips.push([x2, y2]);
        yield;
      }
      branches = next;
      for (let i = 0; i < 6; i++) yield "pause";
    }
    const reachable = tips.filter(([x, y]) => x > 14 && x < 646 && y > 14).sort((a, b) => a[0] - b[0]);
    const count = Number(data.count) || 7;
    for (let i = 0; i < count; i++) {
      const [x, y] = reachable[Math.floor((reachable.length * (i + 0.4)) / (count + 0.4))];
      dot(x, y + 5, 7 + random() * 4);
      yield "pause";
    }
  },

  // What is written in pen on the text next to the canvas: each <em data-note="note"> is underlined, and its note goes next
  // to it with an arrow, wherever it covers nothing else. It follows the words wherever they wrap. A button is not underlined.
  *notes({ W, H, g, red, random, noise, canvas }) {
    const sheet = canvas.getBoundingClientRect();
    const boxes = (from) => [...from.getClientRects()].map((r) => ({ x: r.left - sheet.left, y: r.top - sheet.top, w: r.width, h: r.height }));
    g.lineCap = "round";

    function* pen(path, length) {
      const seed = random() * 900;
      const at = (t) => {
        const [x, y] = path(t);
        return [x + (noise(seed + t * length * 0.03) - 0.5) * 2, y + (noise(seed + 99 + t * length * 0.03) - 0.5) * 2.4];
      };
      g.strokeStyle = red;
      const n = Math.ceil(length / 3);
      for (let i = 0; i < n; i++) {
        const press = noise(seed + i * 0.12);
        g.globalAlpha = 0.55 + 0.35 * press;
        g.lineWidth = 0.65 + 0.5 * press;
        g.beginPath();
        g.moveTo(...at(i / n));
        g.lineTo(...at((i + 1) / n));
        g.stroke();
        if (i % 5 === 4) yield "pause";
      }
      g.globalAlpha = 1;
    }

    function* arrow([x0, y0], [cx, cy], [x1, y1]) {
      const curve = (t) => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1];
      yield* pen(curve, Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy));
      const angle = Math.atan2(y1 - cy, x1 - cx);
      for (const side of [-1, 1]) {
        const a = angle + Math.PI + side * 0.5;
        yield* pen((t) => [x1 + Math.cos(a) * 7 * t, y1 + Math.sin(a) * 7 * t], 7);
      }
    }

    g.font = `${Math.min(20.5, W * 0.06)}px "Nothing You Could Do", cursive`;
    const text = [...canvas.parentElement.querySelectorAll("p")].flatMap((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return boxes(range);
    });
    const marks = [...canvas.parentElement.querySelectorAll("[data-note]")].map((words) => {
      const note = words.dataset.note;
      const wide = g.measureText(note).width;
      // One box a line: a link inside the words splits theirs.
      const lines = boxes(words).reduce((all, box) => {
        const line = all.at(-1);
        if (line && Math.abs(line.y - box.y) < 4) line.w = box.x + box.w - line.x;
        else all.push(box);
        return all;
      }, []);
      // The places for the note, the best first: where it starts, and the start, the bend and the tip of its arrow.
      const places = [lines.at(-1), lines[0]].flatMap(({ x, y, w, h }) => {
        const [middle, end, bottom] = [x + w / 2, x + w, y + h];
        const place = (at, ...arrow) => ({ at, arrow, box: { x: at[0] - 4, y: at[1] - 18, w: wide + 8, h: 26 } });
        const centred = Math.max(8, Math.min(middle - wide / 2, W - wide - 8));
        return [
          place([end + 40, y + h * 0.72], [end + 34, y + h * 0.55], [end + 22, y + h * 0.35], [end + 10, y + h * 0.5]),
          place([middle + 34, y - 19], [middle + 27, y - 24], [middle - 4, y - 27], [middle, y + 1]),
          place([middle - 30 - wide, y - 19], [middle - 24, y - 24], [middle + 4, y - 27], [middle, y + 1]),
          place([centred, y - 30], [middle + 5, y - 20], [middle + 6, y - 10], [middle, y + 1]),
          place([centred, y - 39], [middle + 5, y - 30], [middle + 6, y - 10], [middle, y + 1]),
          place([middle + 34, bottom + 34], [middle + 27, bottom + 28], [middle - 2, bottom + 30], [middle, bottom + 5]),
          place([centred, bottom + 46], [middle + 5, bottom + 26], [middle + 6, bottom + 16], [middle, bottom + 5]),
          place([middle - 30 - wide, bottom + 34], [middle - 24, bottom + 28], [middle + 2, bottom + 30], [middle, bottom + 5]),
        ];
      });
      return { note, lines, places, plain: words.matches(".button") };
    });

    const shared = (a, b) =>
      Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    const along = ({ arrow: [[x0, y0], , [x1, y1]] }) => ({
      x: Math.min(x0, x1) - 3,
      y: Math.min(y0, y1) - 3,
      w: Math.abs(x1 - x0) + 6,
      h: Math.abs(y1 - y0),
    });
    const airy = ({ x, y, w, h }) => ({ x: x - 16, y, w: w + 32, h });
    const cost = (place, i) => {
      const { x, y, w, h } = place.box;
      const outside = w * h - shared(place.box, { x: 4, y: 0, w: W - 8, h: H });
      return (
        i * 4 +
        outside * 9 +
        text.reduce((sum, line) => sum + shared(place.box, line), 0) +
        text.reduce((sum, line) => sum + (shared(along(place), { ...line, y: line.y + 8, h: line.h - 16 }) ? 300 : 0), 0)
      );
    };
    // Every combination of places: there are few notes. One that would cover the text wherever it goes is left out.
    let best = { total: Infinity };
    const choose = (chosen, total) => {
      if (total >= best.total) return;
      if (chosen.length === marks.length) return void (best = { total, chosen });
      marks[chosen.length].places.forEach((place, i) => {
        const clash = chosen
          .filter(Boolean)
          .reduce((sum, c) => sum + shared(airy(c.box), place.box) + shared(airy(along(c)), place.box) + shared(airy(c.box), along(place)), 0);
        choose([...chosen, place], total + cost(place, i) + clash * 9);
      });
      choose([...chosen, null], total + 500);
    };
    choose([], 0);

    for (const [i, { note, lines, plain }] of marks.entries()) {
      for (const { x, y, w, h } of plain ? [] : lines) yield* pen((t) => [x + t * w, y + h * 0.98 - Math.sin(t * 3) * 1.5], w);
      if (!best.chosen[i]) continue;
      const { at, arrow: points } = best.chosen[i];
      g.save();
      g.translate(...at);
      g.rotate(i % 2 ? -0.02 : -0.05);
      g.fillStyle = red;
      g.fillText(note, 0, 0);
      g.restore();
      yield "pause";
      yield* arrow(...points);
    }
  },

  // A brace in red pen, as tall as its canvas.
  *brace({ W, H, g, red, random, noise }) {
    const bend = Math.min(W * 0.9, H * 0.12);
    const lean = (random() - 0.5) * 3;
    const x = (y) => {
      const end = Math.max(0, 1 - Math.min(y, H - y) / bend);
      const middle = Math.max(0, 1 - Math.abs(y - H * 0.48) / bend);
      return W * (0.46 - 0.38 * end ** 2.2 + 0.44 * middle ** 2.2) + lean * (y / H - 0.5) + (noise(y * 0.02) - 0.5) * 2.5;
    };
    const hairs = Array.from({ length: 2 }, (_, i) => ({ o: (i - 0.5) * 0.35, seed: random() * 900 }));
    g.strokeStyle = red;
    g.lineCap = "round";
    for (let y = 2; y < H - 3; y += 3) {
      const press = 0.55 + 0.9 * noise(40 + y * 0.018);
      for (const { o, seed } of hairs) {
        g.globalAlpha = 0.35 + 0.6 * noise(seed + y * 0.05);
        g.lineWidth = 0.35 + 0.45 * press;
        g.beginPath();
        g.moveTo(x(y) + o * press, y);
        g.lineTo(x(y + 3) + o * press, y + 3);
        g.stroke();
      }
      if (y % 4 < 2) yield "pause";
    }
    g.globalAlpha = 1;
  },

  // The world: thin lines for the land, and black ink for the countries in the list of the page. ink.js puts the shapes in
  // canvas.shapes before it starts.
  *map({ W, H, g, ink, red, paper, random, noise, brush, dot, data, canvas }) {
    const { width, countries } = canvas.shapes;
    const s = W / width;
    const scaled = (path) => {
      const shape = new Path2D();
      shape.addPath(new Path2D(path), new DOMMatrix([s, 0, 0, s, 0, 0]));
      return shape;
    };
    const visits = data.visited.split("|").map((name) => countries.find((country) => country.name === name));
    const visited = new Set(visits.map(({ name }) => name));

    // The land that is left is painted on a small sheet apart, to look up where the thin lines go.
    const sheet = new OffscreenCanvas(Math.ceil(W), Math.ceil(H)).getContext("2d", { willReadFrequently: true });
    for (const { name, path } of countries) if (!visited.has(name)) sheet.fill(scaled(path));
    const { data: pixels, width: wide } = sheet.getImageData(0, 0, sheet.canvas.width, sheet.canvas.height);
    const land = (x, y) => pixels[(Math.round(y) * wide + Math.round(x)) * 4 + 3] > 90;

    g.strokeStyle = ink;
    const gap = Math.max(2.1, W / 560);
    for (let y = 1, row = 0; y < H - 1; y += gap, row++) {
      const seed = random() * 3000;
      const wave = (x) => y + (noise(x * 0.012 + row * 0.11) - 0.5) * gap * 2.4;
      for (let x = 1; x < W - 3; x += 2) {
        if (!land(x, Math.max(0, Math.min(H - 1, wave(x))))) continue;
        const press = noise(seed + x * 0.03);
        g.globalAlpha = 0.16 + 0.42 * press;
        g.lineWidth = 0.5 + 0.55 * press;
        g.beginPath();
        g.moveTo(x, wave(x));
        g.lineTo(x + 2.2, wave(x + 2.2));
        g.stroke();
      }
      yield;
    }
    g.globalAlpha = 1;

    const small = Math.max(1.3, Math.min(2.8, W / 300));
    for (const { path, at } of visits) {
      const shape = scaled(path);
      // Its edges, from the corners of its rings: each ring is a start and the steps from there.
      const box = [W, H, 0, 0];
      const border = new Path2D();
      for (const ring of path.split("M").slice(1)) {
        const [x0, y0, ...steps] = ring.match(/-?\d+/g).map(Number);
        const [xs, ys] = [[x0], [y0]];
        for (let i = 0; i < steps.length; i += 2) {
          xs.push(xs.at(-1) + steps[i]);
          ys.push(ys.at(-1) + steps[i + 1]);
        }
        const edges = [Math.min(...xs) * s, Math.min(...ys) * s, Math.max(...xs) * s, Math.max(...ys) * s];
        box.forEach((edge, i) => (box[i] = i < 2 ? Math.min(edge, edges[i]) : Math.max(edge, edges[i])));
        if (Math.max(edges[2] - edges[0], edges[3] - edges[1]) > 14) border.addPath(scaled(`M${ring}`));
      }
      const [left, top, right, bottom] = box;
      if (right - left < 5 && bottom - top < 5) {
        // A tiny place is a dot, with paper around it so that it shows on a painted neighbour too.
        dot(at[0] * s, at[1] * s, small * 1.5, paper);
        dot(at[0] * s, at[1] * s, small, ink);
        yield "pause";
        continue;
      }
      g.save();
      g.clip(shape);
      g.globalAlpha = 0.5;
      g.fillStyle = ink;
      g.fill(shape);
      const thick = Math.max(7, W / 95);
      const length = (right - left) * 1.3 + 8;
      for (let y = top; y < bottom + thick * 0.4; y += thick * 0.62) {
        const phase = random() * 9;
        const stroke = (u) => [left - length * 0.12 + u * length, y + Math.sin(u * 4 + phase) * thick * 0.16];
        yield* brush(stroke, thick, { load: 1.1, dry: 0.3, length, step: 3 });
      }
      // A thread of paper, so that neighbours do not run into each other. It would eat the small islands.
      g.globalAlpha = 1;
      g.strokeStyle = paper;
      g.lineWidth = Math.min(1.2, W / 900);
      g.stroke(border);
      g.restore();
      yield "pause";
    }

    // The words in pen, with an arrow to their country.
    g.font = `${Math.max(15, Math.min(20.5, W / 62))}px "Nothing You Could Do", cursive`;
    const point = ([x, y]) => [(x / 100) * W, (y / 100) * H];
    const write = (text, x, y, half) => {
      g.fillStyle = red;
      g.save();
      g.translate(x, y);
      g.rotate(-0.05);
      g.strokeStyle = paper;
      g.lineWidth = 7;
      g.lineJoin = "round";
      g.strokeText(text, -half, 6);
      g.fillText(text, -half, 6);
      g.restore();
    };
    for (const { note, note_at, note_to } of JSON.parse(data.notes) || []) {
      const [x, y] = point(note_at);
      const [tx, ty] = point(note_to);
      const half = g.measureText(note).width / 2;
      const side = Math.sign(tx - x);
      write(note, x, y, half);
      g.strokeStyle = red;
      g.lineCap = "round";
      g.lineWidth = 1.1;
      const edge = x + side * (half + 7);
      const bend = [tx - side * 4, y - 2];
      const angle = Math.atan2(ty - bend[1], tx - bend[0]) + Math.PI;
      g.beginPath();
      g.moveTo(edge, y);
      g.quadraticCurveTo(...bend, tx, ty);
      for (const turn of [-0.5, 0.5]) {
        g.moveTo(tx, ty);
        g.lineTo(tx + Math.cos(angle + turn) * 7, ty + Math.sin(angle + turn) * 7);
      }
      g.stroke();
      yield "pause";
    }

    // The favorite places: a pin that leans towards its name, and a thread to the name. On a small map there is room for the
    // pins only, and the page writes the names under it.
    const head = Math.max(3.2, Math.min(5, W / 240));
    const pins = JSON.parse(data.pins).map(({ name, pin, label_at }) => {
      const [x, y] = point(pin);
      const [lx, ly] = point(label_at);
      const side = Math.sign(lx - x);
      return { name, x, y, lx, ly, side, hx: x + side * head * 0.9, hy: y - head * 2.9 };
    });
    for (const { name, lx, ly, side, hx, hy } of W < 760 ? [] : pins) {
      const half = g.measureText(name).width / 2;
      g.beginPath();
      g.moveTo(hx, hy);
      g.quadraticCurveTo(hx + (lx - side * half - hx) * 0.5, ly, lx - side * (half + 6), ly);
      for (const [colour, line] of [
        [paper, 3.5],
        [red, 1],
      ]) {
        g.strokeStyle = colour;
        g.lineWidth = line;
        g.stroke();
      }
      write(name, lx, ly, half);
      yield "pause";
    }
    for (const { x, y, hx, hy } of pins) {
      for (const [colour, line] of [
        [paper, 4],
        [red, 1.5],
      ]) {
        g.strokeStyle = colour;
        g.lineWidth = line;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(hx, hy);
        g.stroke();
        dot(hx, hy, head + (colour === paper ? 1.3 : 0), colour);
      }
      dot(hx - head * 0.3, hy - head * 0.3, head * 0.24, paper);
      yield "pause";
    }
  },

  // One stroke, as wide as its canvas.
  *stroke({ W, H, ink, red, random, brush, splatter, data }) {
    const colour = "mark" in data ? red : ink;
    const width = Math.min(48, H * 0.66);
    const phase = random() * 6;
    const length = W - 14;
    yield* brush((u) => [2 + u * length, H / 2 + Math.sin(u * 4 + phase) * 4], width, { dry: 0.42, length, step: 3, colour });
    splatter(W - 12, H / 2, 6, 10, colour);
  },
};

const running = new Map();

function paint(canvas, animate = !still.matches) {
  cancelAnimationFrame(running.get(canvas));
  const tools = painter(canvas);
  const painting = PAINTINGS[canvas.dataset.ink] ?? PAINTINGS.stroke;
  if (!tools) return;
  const strokes = painting(tools);
  if (!animate) {
    while (!strokes.next().done);
    return;
  }
  const frame = () => {
    const end = performance.now() + BUDGET;
    let step;
    do step = strokes.next();
    while (!step.done && step.value !== "pause" && performance.now() < end);
    if (!step.done) running.set(canvas, requestAnimationFrame(frame));
  };
  frame();
}

const canvases = [...document.querySelectorAll("canvas.ink")];
const widths = new Map();
// On a phone the height of the sea moves with the address bar, so only the pen, which follows the text, looks at it.
const inPen = (canvas) => ["brace", "notes"].includes(canvas.dataset.ink);
const size = (canvas) => canvas.clientWidth + (inPen(canvas) ? canvas.clientHeight / 1e4 : 0);

const seen = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    seen.unobserve(target);
    widths.set(target, size(target));
    paint(target);
  }
});
for (const canvas of canvases) if (!inPen(canvas) && !canvas.dataset.shapes) seen.observe(canvas);
// The pen waits for the fonts, which move the words.
Promise.allSettled([document.fonts.load('22px "Nothing You Could Do"'), document.fonts.ready]).then(() => {
  for (const canvas of canvases) if (inPen(canvas)) seen.observe(canvas);
  for (const canvas of canvases) {
    if (!canvas.dataset.shapes) continue;
    fetch(canvas.dataset.shapes)
      .then((answer) => answer.json())
      .then((shapes) => {
        canvas.shapes = shapes;
        seen.observe(canvas);
      });
  }
});

let waiting;
addEventListener("resize", () => {
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    for (const [canvas, width] of widths) {
      if (size(canvas) === width) continue;
      widths.set(canvas, size(canvas));
      paint(canvas, false);
    }
  }, 150);
});

new MutationObserver(() => {
  for (const canvas of widths.keys()) paint(canvas, false);
}).observe(document.documentElement, { attributeFilter: ["data-theme"] });
