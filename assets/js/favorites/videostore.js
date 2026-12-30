// The movies: a rental store on a Friday night in the nineties. The favorites face out; the spine-out tapes are decoration.
import * as THREE from "./three.min.js";
import { seeded, hash, canvasTexture, fitText, glow, loadCover } from "./textures.js";

const W = 9.6;
const H = 3.3;
const PITCH = 1.15; // distance between two displayed movies
const ITEM_H = 0.46;
const ITEM_W = 0.31;
const BLUE = "#123c9c";
const YELLOW = "#ffc91f";
const DISPLAY = "'Arial Black', 'Archivo Black', Impact, Roboto, sans-serif";
const POSTER = ["#8c1d2b", "#17456e", "#1d5b4a", "#5a2a6e", "#a3541a", "#222833", "#7a1f52", "#2e4a1e"];

function drawPoster(item) {
  return canvasTexture(340, 504, (g, w, h) => {
    const color = POSTER[hash(item.title) % POSTER.length];
    const grad = g.createLinearGradient(0, 0, w * 0.4, h);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "#0b0b12");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const r = seeded(hash(item.title));
    g.globalAlpha = 0.22;
    g.fillStyle = "#fff";
    const cx = 80 + r() * 180;
    const cy = 100 + r() * 100;
    for (let i = 0; i < 9; i++) {
      const a = r() * 7;
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, 500, a, a + 0.12);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = "#fff";
    g.textBaseline = "alphabetic";
    const t = fitText(g, item.title.toUpperCase(), `900 $px ${DISPLAY}`, w - 48, 220, 54, 18, 1.02);
    t.lines.forEach((l, i) => g.fillText(l, 24, h - 56 - (t.lines.length - 1 - i) * t.step));
    g.fillStyle = YELLOW;
    g.fillRect(24, h - 36, 60, 6);
  });
}

function drawSpine(item) {
  return canvasTexture(80, 504, (g, w, h) => {
    g.fillStyle = "#0d0f18";
    g.fillRect(0, 0, w, h);
    g.fillStyle = POSTER[hash(item.title) % POSTER.length];
    g.fillRect(0, 0, w, 64);
    g.fillStyle = YELLOW;
    g.fillRect(0, h - 60, w, 60);
    g.fillStyle = "#0d0f18";
    g.font = `900 24px ${DISPLAY}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("VHS", w / 2, h - 29);
    g.fillStyle = "#fff";
    g.translate(w / 2, h / 2);
    g.rotate(Math.PI / 2);
    const t = fitText(g, item.title.toUpperCase(), `900 $px ${DISPLAY}`, h - 150, 64, 34, 12, 1.05);
    t.lines.forEach((l, i) => g.fillText(l, 0, (i - (t.lines.length - 1) / 2) * t.step));
  });
}

function drawBack(item) {
  return canvasTexture(340, 504, (g, w, h) => {
    g.fillStyle = "#0d0f18";
    g.fillRect(0, 0, w, h);
    g.fillStyle = YELLOW;
    g.fillRect(0, 0, w, 12);
    g.save();
    g.translate(w / 2, 230);
    g.rotate(-0.12);
    g.fillRect(-130, -70, 260, 140);
    g.fillStyle = "#0d0f18";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `900 38px ${DISPLAY}`;
    g.fillText("BE KIND", 0, -24);
    g.fillText("REWIND", 0, 24);
    g.restore();
    g.fillStyle = "#fff";
    g.fillRect(220, h - 90, 96, 62);
    g.fillStyle = "#000";
    const r = seeded(hash(item.title));
    for (let x = 226; x < 308; x += 2 + r() * 4) g.fillRect(x, h - 84, 1 + r() * 2.5, 50);
  });
}

const sign = (text, bg, fg, w = 1024, h = 192, size = 110) =>
  canvasTexture(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const t = fitText(g, text, `italic 900 $px ${DISPLAY}`, w - 60, h - 30, size, 20);
    t.lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + 6 + (i - (t.lines.length - 1) / 2) * t.step));
  });

// With a `door` the shop window is left out: the piazza at /world/ has its own, with a real street behind it.
export function buildVideoStore({ scene, items, reduced, door }) {
  const rand = seeded(1994);
  // Four faces with two rows each: left wall, the two sides of the middle shelf, right wall.
  const perFace = Math.ceil(items.length / 4);
  const cols = Math.max(4, Math.ceil(perFace / 2));
  const run = cols * PITCH;
  const zRun0 = run / 2;
  const zNear = zRun0 + 4.3;
  const zFar = -zRun0 - 2.6;
  const depth = zNear - zFar;
  const zMid = (zNear + zFar) / 2;
  const wallX = W / 2;
  const gx = 0.48; // half depth of the middle shelf

  scene.background = new THREE.Color("#0a1026");
  const add = (geo, mat, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
  const basic = (map) => new THREE.MeshBasicMaterial({ map });

  // Shell --------------------------------------------------------------------------------------------------------------
  const carpet = canvasTexture(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#14235c";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.14)";
        g.fillRect(rand() * w, rand() * h, 2, 2);
      }
      const colors = ["#e8388a", "#19b5c9", YELLOW, "#7b4be0", "#ff7a2f"];
      g.lineWidth = 7;
      g.lineCap = "round";
      for (let i = 0; i < 30; i++) {
        const x = 45 + rand() * (w - 90);
        const y = 45 + rand() * (h - 90);
        g.save();
        g.translate(x, y);
        g.rotate(rand() * 7);
        g.strokeStyle = g.fillStyle = colors[i % colors.length];
        g.beginPath();
        if (i % 3 === 0) {
          g.moveTo(-26, 0);
          g.bezierCurveTo(-13, -26, 0, 26, 13, 0);
          g.quadraticCurveTo(20, -14, 28, 0);
          g.stroke();
        } else if (i % 3 === 1) {
          g.moveTo(0, -14);
          g.lineTo(14, 11);
          g.lineTo(-14, 11);
          g.fill();
        } else {
          g.arc(0, 0, 9, 0, 7);
          g.stroke();
        }
        g.restore();
      }
    },
    { repeat: [W / 2.4, depth / 2.4] }
  );
  add(new THREE.PlaneGeometry(W, depth), new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95 }), 0, 0, zMid).rotation.x = -Math.PI / 2;

  const tiles = canvasTexture(
    256,
    256,
    (g) => {
      g.fillStyle = "#cfd3da";
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = "rgba(60,70,90,.22)";
        g.fillRect(rand() * 256, rand() * 256, 2, 2);
      }
      g.strokeStyle = "#8d94a3";
      g.lineWidth = 6;
      g.strokeRect(0, 0, 256, 256);
    },
    { repeat: [W / 1.2, depth / 1.2] }
  );
  add(new THREE.PlaneGeometry(W, depth), new THREE.MeshStandardMaterial({ map: tiles, roughness: 1 }), 0, H, zMid).rotation.x = Math.PI / 2;

  const wallTex = canvasTexture(16, 512, (g, w, h) => {
    g.fillStyle = "#1a47b0";
    g.fillRect(0, 0, w, h);
    g.fillStyle = YELLOW;
    g.fillRect(0, 62, w, 34);
    g.fillStyle = "#fff";
    g.fillRect(0, 100, w, 5);
    g.fillStyle = "#0c2a70";
    g.fillRect(0, h - 26, w, 26);
  });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85 });
  add(new THREE.PlaneGeometry(depth, H), wallMat, -wallX, H / 2, zMid).rotation.y = Math.PI / 2;
  add(new THREE.PlaneGeometry(depth, H), wallMat, wallX, H / 2, zMid).rotation.y = -Math.PI / 2;
  add(new THREE.PlaneGeometry(W, H), wallMat, 0, H / 2, zFar);

  const tube = new THREE.MeshBasicMaterial({ color: "#f4f8ff" });
  const lampRows = Math.round(depth / 2.4);
  for (let i = 0; i < lampRows; i++)
    for (const x of [-2.6, 2.6]) add(box(1.2, 0.03, 0.55), tube, x, H - 0.01, zNear - ((i + 0.5) / lampRows) * depth);

  // Shelves ------------------------------------------------------------------------------------------------------------
  const white = std("#e4e7ee", { roughness: 0.5 });
  const edge = std(YELLOW, { roughness: 0.5, emissive: YELLOW, emissiveIntensity: 0.12 });
  const back = std("#1b2f78");
  const occluders = [];
  const tapes = [];
  const tapeColors = ["#16181f", "#1d2233", "#7d1c28", "#143a6b", "#e6e2d6", "#24513f", "#c98a1b", "#4b2a63", "#101114", "#b23a2a"];

  // x: shelf front, dir: where it faces, rows: heights with the favorites first.
  function face(x, dir, rows, lower) {
    const inner = x - dir * 0.34;
    for (const y of [...rows, ...lower]) {
      add(box(0.36, 0.03, run + 0.1), white, x - dir * 0.17, y - 0.015, 0);
      add(box(0.02, 0.06, run + 0.1), edge, x + dir * 0.012, y - 0.015, 0);
    }
    const fill = (y, from, to) => {
      let z = from;
      while (z - 0.05 > to) {
        if (rand() < 0.05) z -= rand() * 0.12;
        const w = 0.046 + rand() * 0.012;
        if (z - w < to) break;
        tapes.push({ x: inner + dir * 0.18, y: y + 0.17, z: z - w / 2, w, c: tapeColors[Math.floor(rand() * tapeColors.length)] });
        z -= w + 0.003;
      }
    };
    for (const y of lower) fill(y, zRun0, -zRun0);
    for (const y of rows)
      for (let c = 0; c < cols; c++) {
        const z = zRun0 - (c + 0.5) * PITCH;
        fill(y, z + PITCH / 2, z + 0.21);
        fill(y, z - 0.21, z - PITCH / 2);
      }
  }

  const wallRows = [1.62, 1.04];
  const midRows = [1.22, 0.68];
  const wallFront = wallX - 0.42;
  for (const s of [-1, 1]) {
    add(box(0.05, 2.25, run + 0.12), back, s * (wallX - 0.05), 1.125, 0);
    for (const z of [-zRun0 - 0.07, zRun0 + 0.07]) add(box(0.46, 2.25, 0.05), white, s * (wallX - 0.23), 1.125, z);
    face(s * wallFront, -s, wallRows, [0.12, 0.56]);
    add(box(0.42, 0.12, run + 0.1), back, s * (wallX - 0.21), 0.05, 0);
    face(s * gx, s, midRows, [0.14]);
  }
  occluders.push(add(box(0.12, 1.75, run + 0.1), back, 0, 0.875, 0));
  for (const z of [-zRun0 - 0.07, zRun0 + 0.07]) occluders.push(add(box(2 * gx + 0.1, 1.78, 0.05), white, 0, 0.89, z));
  const endcap = basic(
    canvasTexture(384, 640, (g, w, h) => {
      g.fillStyle = "#0f2f86";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = YELLOW;
      g.lineWidth = 12;
      g.strokeRect(18, 18, w - 36, h - 36);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = YELLOW;
      g.font = `italic 900 170px ${DISPLAY}`;
      g.fillText(items.length, w / 2, 190);
      g.font = `900 46px ${DISPLAY}`;
      g.fillText("FAVORITES", w / 2, 320);
      g.fillStyle = "#fff";
      g.font = `900 34px ${DISPLAY}`;
      g.fillText("NO LATE FEES", w / 2, 520);
    })
  );
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(0.96, 1.6), endcap, 0, 0.93, s * (zRun0 + 0.1)).rotation.y = s > 0 ? 0 : Math.PI;
  add(box(2 * gx + 0.1, 0.12, run + 0.1), back, 0, 0.06, 0);
  add(box(0.3, 0.04, run + 0.1), edge, 0, 1.77, 0);

  const tapeTex = canvasTexture(32, 256, (g, w, h) => {
    g.fillStyle = "#d8d8d8";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff";
    g.fillRect(4, 40, 24, 110);
    g.fillStyle = "rgba(0,0,0,.45)";
    g.fillRect(12, 52, 8, 86);
    g.fillRect(0, 200, w, 6);
  });
  const filler = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshStandardMaterial({ map: tapeTex, roughness: 0.5 }), tapes.length);
  const m4 = new THREE.Matrix4();
  const tint = new THREE.Color();
  tapes.forEach((t, i) => {
    m4.makeScale(0.2, 0.34, t.w).setPosition(t.x, t.y, t.z);
    filler.setMatrixAt(i, m4);
    filler.setColorAt(i, tint.set(t.c));
  });
  scene.add(filler);

  // The favorites --------------------------------------------------------------------------------------------------------
  const faces = [
    { x: -wallFront - 0.06, dir: 1, rows: wallRows },
    { x: -gx, dir: -1, rows: midRows },
    { x: gx, dir: 1, rows: midRows },
    { x: wallFront + 0.06, dir: -1, rows: wallRows },
  ];
  const plastic = std("#0d0f18", { roughness: 0.35 });
  const meshes = items.map((item, i) => {
    // The best ones are nearest to the entrance: eight per column, two on each face, crossing the store and back.
    const col = Math.floor(i / 8);
    const n = i % 8;
    const across = Math.floor(n / 2);
    const f = faces[col % 2 ? 3 - across : across];
    const lit = (map) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.38, roughness: 0.4 });
    const front = lit(drawPoster(item));
    const mesh = new THREE.Mesh(box(ITEM_W, ITEM_H, 0.075), [plastic, lit(drawSpine(item)), plastic, plastic, front, lit(drawBack(item))]);
    mesh.position.set(f.x - f.dir * 0.03, f.rows[n % 2] + ITEM_H / 2 + 0.004, zRun0 - (col + 0.5) * PITCH);
    mesh.rotation.y = f.dir * (Math.PI / 2);
    mesh.rotateX(-0.07);
    scene.add(mesh);
    loadCover(item.covers, (tex) => {
      front.map = front.emissiveMap = tex;
      front.needsUpdate = true;
      item.coverInScene = true;
    });
    return mesh;
  });

  // Signs --------------------------------------------------------------------------------------------------------------
  const hang = (text, bg, fg, x, y, z, w = 2.2) => {
    const mat = basic(sign(text, bg, fg));
    const plain = std(bg);
    add(box(w, w * 0.1875, 0.05), [plain, plain, plain, plain, mat, mat], x, y, z);
    for (const o of [-0.4, 0.4]) add(new THREE.CylinderGeometry(0.006, 0.006, H - y, 4), white, x + o * w, (H + y) / 2, z);
  };
  hang("FAVORITES", YELLOW, "#0f2f86", -2.6, 2.68, zRun0 - 0.7);
  hang("TOP RATED FIRST", "#0f2f86", YELLOW, 2.6, 2.68, zRun0 - 0.7);
  hang("BE KIND, REWIND", "#c4204a", "#ffffff", -2.6, 2.68, -zRun0 + 0.6);
  hang("NEW TO YOU", YELLOW, "#0f2f86", 2.6, 2.68, -zRun0 + 0.6);

  // The neon at the back.
  const neon = canvasTexture(1024, 320, (g, w, h) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    const line = (text, y, size, color, font) => {
      g.font = `${font.replace("$", size)}`;
      g.shadowColor = color;
      g.strokeStyle = color;
      g.lineWidth = 7;
      g.shadowBlur = 36;
      g.strokeText(text, w / 2, y);
      g.shadowBlur = 12;
      g.strokeStyle = "#fff";
      g.lineWidth = 2.5;
      g.strokeText(text, w / 2, y);
    };
    line("ANDREA'S", 90, 104, "#ff3d8b", "italic 900 $px Roboto, Arial, sans-serif");
    line("VIDEO", 222, 150, "#35d6ff", "italic 900 $px Roboto, Arial, sans-serif");
  });
  add(box(4.5, 1.45, 0.06), std("#0b1020"), 0, 2.3, zFar + 0.04);
  const neonMat = new THREE.MeshBasicMaterial({ map: neon, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  add(new THREE.PlaneGeometry(4.4, 1.375), neonMat, 0, 2.3, zFar + 0.09);

  // The counter, with the television that is always on.
  const counterZ = zFar + 1.15;
  add(box(4.2, 1, 0.6), std(BLUE), 0, 0.5, counterZ);
  add(box(4.35, 0.06, 0.74), white, 0, 1.03, counterZ);
  add(box(4.22, 0.14, 0.62), edge, 0, 0.78, counterZ);
  add(new THREE.PlaneGeometry(1.1, 0.21), basic(sign("RETURNS", "#0b1020", "#ffffff")), -1.2, 0.5, counterZ + 0.305);
  add(box(0.7, 0.05, 0.02), std("#05070d"), -1.2, 0.33, counterZ + 0.302);

  const tvCanvas = document.createElement("canvas");
  tvCanvas.width = 256;
  tvCanvas.height = 192;
  const tv = tvCanvas.getContext("2d");
  const tvTex = new THREE.CanvasTexture(tvCanvas);
  tvTex.colorSpace = THREE.SRGBColorSpace;
  const drawTv = (t) => {
    const item = items[Math.floor(t / 4) % items.length];
    if (!reduced && t % 4 < 0.35) {
      for (let y = 0; y < 192; y += 4)
        for (let x = 0; x < 256; x += 4) {
          const v = Math.floor(Math.random() * 255);
          tv.fillStyle = `rgb(${v},${v},${v})`;
          tv.fillRect(x, y, 4, 4);
        }
    } else {
      tv.fillStyle = "#1226c4";
      tv.fillRect(0, 0, 256, 192);
      tv.fillStyle = "#fff";
      tv.textAlign = "left";
      tv.textBaseline = "alphabetic";
      tv.font = "700 20px monospace";
      tv.fillText("PLAY ▶", 18, 34);
      const f = fitText(tv, item.title.toUpperCase(), "700 $px monospace", 220, 90, 26, 12);
      f.lines.forEach((l, i) => tv.fillText(l, 18, 84 + i * f.step));
      tv.font = "700 16px monospace";
      const s = Math.floor(t);
      tv.fillText(`SP 0:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`, 18, 172);
      tv.fillStyle = "rgba(0,0,0,.16)";
      for (let y = 0; y < 192; y += 4) tv.fillRect(0, y, 256, 1.5);
    }
    tvTex.needsUpdate = true;
  };
  drawTv(1);
  const set = new THREE.Group();
  set.position.set(1.25, 1.06, counterZ - 0.02);
  set.rotation.y = -0.2;
  scene.add(set);
  add(box(0.86, 0.68, 0.5), std("#1a1b20", { roughness: 0.45 }), 0, 0.34, -0.05, set);
  add(new THREE.PlaneGeometry(0.68, 0.51), basic(tvTex), 0, 0.37, 0.203, set);
  add(box(0.6, 0.09, 0.4), std("#23252c"), 0, 0.73, -0.03, set);

  const register = new THREE.Group();
  register.position.set(-1.25, 1.06, counterZ);
  scene.add(register);
  add(box(0.44, 0.14, 0.4), std("#d9d4c5"), 0, 0.07, 0, register);
  add(box(0.4, 0.2, 0.18), std("#cfc9b8"), 0, 0.22, -0.08, register).rotation.x = -0.3;
  add(box(0.24, 0.07, 0.02), new THREE.MeshBasicMaterial({ color: "#46ff9a" }), 0, 0.27, 0.035, register).rotation.x = -0.3;

  // Popcorn by the entrance.
  const cart = new THREE.Group();
  cart.position.set(wallX - 0.75, 0, zRun0 + 1.9);
  cart.rotation.y = -Math.PI / 2;
  scene.add(cart);
  const red = std("#c4204a", { roughness: 0.45 });
  add(box(0.8, 0.85, 0.6), red, 0, 0.43, 0, cart);
  add(box(0.84, 0.05, 0.64), edge, 0, 0.87, 0, cart);
  add(box(0.84, 0.14, 0.64), red, 0, 1.67, 0, cart);
  add(new THREE.PlaneGeometry(0.8, 0.15), basic(sign("POPCORN", "#c4204a", "#fff3c9")), 0, 1.67, 0.325, cart);
  for (const x of [-0.38, 0.38]) for (const z of [-0.28, 0.28]) add(box(0.03, 0.75, 0.03), edge, x, 1.25, z, cart);
  add(
    box(0.76, 0.7, 0.56),
    new THREE.MeshStandardMaterial({ color: "#fff4d0", transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false }),
    0,
    1.25,
    0,
    cart
  );
  const corn = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.035, 0),
    std("#ffe9a8", { emissive: "#c98f2a", emissiveIntensity: 0.35 }),
    260
  );
  for (let i = 0; i < 260; i++) {
    const x = (rand() - 0.5) * 0.68;
    const z = (rand() - 0.5) * 0.48;
    corn.setMatrixAt(i, m4.makeTranslation(x, 0.92 + rand() * 0.3 * (1.1 - Math.abs(x) * 1.6), z));
  }
  cart.add(corn);

  // A gumball machine on the other side.
  const gum = new THREE.Group();
  gum.position.set(-wallX + 0.7, 0, zRun0 + 1.9);
  scene.add(gum);
  add(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 20), red, 0, 0.03, 0, gum);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 12), white, 0, 0.4, 0, gum);
  add(new THREE.CylinderGeometry(0.13, 0.2, 0.28, 20), red, 0, 0.88, 0, gum);
  add(
    new THREE.SphereGeometry(0.23, 24, 18),
    new THREE.MeshStandardMaterial({ color: "#dff1ff", transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false }),
    0,
    1.2,
    0,
    gum
  );
  add(new THREE.SphereGeometry(0.1, 16, 8, 0, 7, 0, 1.4), red, 0, 1.36, 0, gum);
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.25 }), 130);
  const gumColors = ["#ff3d6e", "#ffd21f", "#35d6ff", "#58d66b", "#ffffff", "#ff8a2b"];
  for (let i = 0; i < 130; i++) {
    const a = rand() * 7;
    const y = -0.18 + rand() * 0.22;
    const r = Math.sqrt(rand() * Math.max(0, 0.19 * 0.19 - y * y));
    balls.setMatrixAt(i, m4.makeTranslation(Math.cos(a) * r, 1.2 + y, Math.sin(a) * r));
    balls.setColorAt(i, tint.set(gumColors[i % 6]));
  }
  gum.add(balls);

  // Behind you: the shop window and the street.
  const street = canvasTexture(1024, 352, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#0a0d26");
    grad.addColorStop(0.65, "#2a1b4a");
    grad.addColorStop(1, "#12131d");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 90 + rand() * 40) {
      const bh = 90 + rand() * 130;
      g.fillStyle = "#0b0c18";
      g.fillRect(x, 240 - bh, 84, bh);
      for (let y = 250 - bh; y < 225; y += 20)
        for (let k = 0; k < 4; k++) {
          if (rand() > 0.55) {
            g.fillStyle = rand() > 0.3 ? "#ffcf7a" : "#8fb8ff";
            g.fillRect(x + 8 + k * 19, y, 9, 11);
          }
        }
    }
    g.fillStyle = "#15161f";
    g.fillRect(0, 240, w, h);
    for (let i = 0; i < 26; i++) {
      const x = rand() * w;
      const y = 232 + rand() * 30;
      const c = g.createRadialGradient(x, y, 0, x, y, 22);
      c.addColorStop(0, i % 2 ? "rgba(255,70,60,.9)" : "rgba(255,240,200,.9)");
      c.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = c;
      g.fillRect(x - 22, y - 22, 44, 44);
    }
  });
  if (!door) {
    add(new THREE.PlaneGeometry(W, H), basic(street), 0, H / 2, zNear).rotation.y = Math.PI;
    for (let i = 0; i <= 6; i++) add(box(0.08, H, 0.1), white, -wallX + (i / 6) * W, H / 2, zNear - 0.04);
    for (const y of [0.04, 2.5]) add(box(W, 0.1, 0.12), white, 0, y, zNear - 0.05);
  }

  // Light --------------------------------------------------------------------------------------------------------------
  scene.add(new THREE.HemisphereLight("#eef3ff", "#33407c", 1.7));
  for (const [x, z] of [
    [-2.5, zRun0 * 0.55],
    [2.5, zRun0 * 0.55],
    [-2.5, -zRun0 * 0.55],
    [2.5, -zRun0 * 0.55],
  ]) {
    const l = new THREE.PointLight("#f3f7ff", 11, 9, 1.6);
    l.position.set(x, 2.95, z);
    scene.add(l);
  }
  const pink = new THREE.PointLight("#ff4f9a", 9, 6, 1.7);
  pink.position.set(-1.2, 2.2, zFar + 0.7);
  const cyan = new THREE.PointLight("#35d6ff", 9, 6, 1.7);
  cyan.position.set(1.2, 2.2, zFar + 0.7);
  scene.add(pink, cyan);
  const popGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glow("rgba(255,190,90,.55)"), blending: THREE.AdditiveBlending, depthWrite: false })
  );
  popGlow.position.set(wallX - 0.85, 1.25, zRun0 + 1.9);
  popGlow.scale.setScalar(1.7);
  scene.add(popGlow);

  // Walking ------------------------------------------------------------------------------------------------------------
  const gapX = gx + 0.5;
  const gapZ = zRun0 + 0.55;
  let tvTick = 0;
  return {
    meshes,
    occluders,
    front: zNear,
    halfWidth: wallX,
    itemHeight: ITEM_H,
    exposure: 0.95,
    start: { position: new THREE.Vector3(1.55, 0, zRun0 + 3.1), yaw: 0.32 },
    constrain(p) {
      p.x = Math.max(-wallX + 1, Math.min(wallX - 1, p.x));
      p.z = Math.max(counterZ + 0.85, Math.min(zNear - 0.6, p.z));
      if (Math.abs(p.x) < gapX && Math.abs(p.z) < gapZ) {
        if (gapZ - Math.abs(p.z) < gapX - Math.abs(p.x)) p.z = Math.sign(p.z) * gapZ;
        else p.x = (p.x < 0 ? -1 : 1) * gapX;
      }
      return p;
    },
    // Around the middle shelf, by the closer end, when it stands in the way.
    route(a, b) {
      let blocked = false;
      for (let i = 1; i < 20; i++) {
        const k = i / 20;
        if (Math.abs(a.x + (b.x - a.x) * k) < gapX - 0.05 && Math.abs(a.z + (b.z - a.z) * k) < gapZ - 0.05) blocked = true;
      }
      if (!blocked) return [];
      const end = a.z + b.z >= 0 ? gapZ : -gapZ;
      const points = [];
      if (Math.abs(a.z) < gapZ) points.push(new THREE.Vector3(a.x, a.y, end));
      if (Math.abs(b.z) < gapZ) points.push(new THREE.Vector3(b.x, a.y, end));
      return points;
    },
    update(t) {
      if (reduced) return;
      if (t - tvTick > 0.08) {
        tvTick = t;
        drawTv(t);
      }
      const buzz = Math.sin(t * 0.7) > 0.985 && Math.sin(t * 60) > 0 ? 0.45 : 1;
      neonMat.opacity = buzz;
      pink.intensity = 9 * buzz;
    },
  };
}
