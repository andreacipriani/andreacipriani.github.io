// The books: a reading room at night. The favorites stand face-out in lit niches; the other spines are only decoration.
import * as THREE from "./three.min.js";
import { seeded, hash, canvasTexture, fitText, wood, glow, loadCover } from "./textures.js";

const HALF = 3; // half the width of the aisle, up to the shelf fronts
const DEPTH = 0.42;
const BAY = 2.5;
const GALLERY = 3.05;
const TOP = 5.7;
const ITEM_H = 0.46;
const CLOTH = ["#6d2222", "#1f3b57", "#254a37", "#5a4420", "#3e2a4d", "#7a3b1d", "#22494d", "#4b1f33"];

function drawCover(item, color) {
  return canvasTexture(340, 512, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    const shade = g.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, "rgba(0,0,0,.45)");
    shade.addColorStop(0.07, "rgba(255,255,255,.1)");
    shade.addColorStop(0.12, "rgba(0,0,0,0)");
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = "#e3c27a";
    g.lineWidth = 3;
    g.strokeRect(34, 26, w - 60, h - 52);
    g.lineWidth = 1;
    g.strokeRect(42, 34, w - 76, h - 68);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const cx = w / 2 + 4;
    const t = fitText(g, item.title, "700 $px 'Roboto Slab', Georgia, serif", w - 110, 230, 46, 18);
    t.lines.forEach((l, i) => g.fillText(l, cx, 200 + (i - (t.lines.length - 1) / 2) * t.step));
    g.fillRect(cx - 24, 345, 48, 2);
    const a = fitText(g, item.subtitle, "400 $px 'Roboto Slab', Georgia, serif", w - 110, 70, 24, 14);
    a.lines.forEach((l, i) => g.fillText(l, cx, 395 + i * a.step));
  });
}

function drawSpine(item, color) {
  return canvasTexture(64, 512, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#e3c27a";
    for (const y of [24, 32, h - 34, h - 26]) g.fillRect(0, y, w, 3);
    g.translate(w / 2, h / 2);
    g.rotate(Math.PI / 2);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const t = fitText(g, item.title, "700 $px 'Roboto Slab', Georgia, serif", h - 100, 52, 30, 12, 1.05);
    t.lines.forEach((l, i) => g.fillText(l, 0, (i - (t.lines.length - 1) / 2) * t.step));
  });
}

// `door` ({ x, w, h }) is the opening in the entrance wall, with the piazza on the other side.
export function buildLibrary({ scene, items, reduced, coarse, door }) {
  const rand = seeded(7);
  // One area on each wall: the first on the left as you come in, the second on the right.
  const names = [...new Set(items.map((item) => item.area))].slice(0, 2);
  const walls = [-1, 1].map((side, k) => ({ side, name: names[k], items: items.filter((item) => names.indexOf(item.area) === k) }));
  const bays = Math.max(3, ...walls.map((w) => Math.ceil(w.items.length / 2)));
  const lit = (side, bay) => bay >= 0 && bay < Math.ceil(walls[side < 0 ? 0 : 1].items.length / 2);
  const length = bays * BAY;
  const zStart = length / 2; // the entrance; the window is at -zStart - 3
  const zFar = -zStart - 3.4;
  const zNear = zStart + 2.2;
  const hall = zNear - zFar;
  const zMid = (zNear + zFar) / 2;

  scene.background = new THREE.Color("#0d0805");
  scene.fog = new THREE.Fog("#140c07", 9, 34);

  const add = (geo, mat, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  const darkWood = new THREE.MeshStandardMaterial({ map: wood("#4a2a17", "#7a4a28", 3), roughness: 0.55 });
  const deepWood = new THREE.MeshStandardMaterial({ map: wood("#2b170c", "#4a2a17", 5), roughness: 0.75 });
  const brass = new THREE.MeshStandardMaterial({ color: "#c79a4b", metalness: 0.55, roughness: 0.32, emissive: "#3a2408" });

  // Shell --------------------------------------------------------------------------------------------------------------
  const parquet = canvasTexture(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#3a2112";
      g.fillRect(0, 0, w, h);
      const tones = ["#6b4122", "#5d381d", "#774a28", "#543119"];
      const u = 32;
      for (let y = -4; y < 20; y++)
        for (let x = -8; x < 20; x++) {
          // Herringbone: a horizontal and a vertical 4x1 plank per step.
          if ((((x - y) % 8) + 8) % 8 === 0) {
            for (const [dx, dy, pw, ph] of [
              [0, 0, 4, 1],
              [4, 0, 1, 4],
            ]) {
              g.fillStyle = tones[Math.floor(rand() * 4)];
              g.fillRect((x + dx) * u + 1, (y + dy) * u + 1, pw * u - 2, ph * u - 2);
            }
          }
        }
    },
    { repeat: [3, Math.round(hall / 2.2)] }
  );
  const floor = add(new THREE.PlaneGeometry(2 * HALF + 0.2, hall), new THREE.MeshStandardMaterial({ map: parquet, roughness: 0.42 }), 0, 0, zMid);
  floor.rotation.x = -Math.PI / 2;

  const rug = canvasTexture(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = "#6e1a1c";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#1d2742";
      g.fillRect(0, 0, 34, h);
      g.fillRect(w - 34, 0, 34, h);
      g.fillStyle = "#c79a4b";
      for (const x of [6, 28, w - 32, w - 10]) g.fillRect(x, 0, 3, h);
      for (let y = 0; y < h; y += 32) {
        for (const x of [18, w - 18]) {
          g.save();
          g.translate(x, y + 16);
          g.rotate(Math.PI / 4);
          g.fillRect(-4, -4, 8, 8);
          g.restore();
        }
      }
      const diamond = (r, c) => {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(128, 128 - r);
        g.lineTo(128 + r * 0.62, 128);
        g.lineTo(128, 128 + r);
        g.lineTo(128 - r * 0.62, 128);
        g.fill();
      };
      diamond(112, "#c79a4b");
      diamond(104, "#1d2742");
      diamond(70, "#a3512c");
      diamond(60, "#6e1a1c");
      diamond(24, "#c79a4b");
    },
    { repeat: [1, Math.round((length + 1) / 1.9)] }
  );
  const rugMesh = add(new THREE.PlaneGeometry(1.9, length + 1), new THREE.MeshStandardMaterial({ map: rug, roughness: 0.95 }), 0, 0.012, 0);
  rugMesh.rotation.x = -Math.PI / 2;

  const vault = add(
    new THREE.CylinderGeometry(HALF + DEPTH, HALF + DEPTH, hall, 28, 1, true, Math.PI / 2, Math.PI),
    new THREE.MeshStandardMaterial({ color: "#5a3a22", roughness: 0.9, side: THREE.BackSide }),
    0,
    TOP,
    zMid
  );
  vault.rotation.x = -Math.PI / 2;
  vault.scale.set(1, 1, 0.55);
  const rib = new THREE.TorusGeometry(HALF + DEPTH - 0.06, 0.09, 6, 28, Math.PI);
  for (let i = 0; i <= bays; i++) add(rib, darkWood, 0, TOP, zStart - i * BAY).scale.y = 0.55;
  for (const x of [-1, 1]) add(box(0.35, 0.22, hall), darkWood, x * (HALF + 0.1), TOP, zMid);

  // Shelves ------------------------------------------------------------------------------------------------------------
  const rows = [
    { y: 0.14, h: 0.4 },
    { y: 0.6, h: 0.4 },
    { y: 1.06, h: 0.8, niche: true },
    { y: 1.92, h: 0.42 },
    { y: 2.4, h: 0.42 },
    { y: GALLERY + 0.14, h: 0.42 },
    { y: GALLERY + 0.62, h: 0.42 },
    { y: GALLERY + 1.1, h: 0.42 },
    { y: GALLERY + 1.58, h: 0.42 },
    { y: GALLERY + 2.06, h: 0.42 },
  ];
  const spines = [];
  const palette = ["#5b2320", "#23374d", "#2c4a36", "#6a4a24", "#3a2b45", "#7b5a37", "#402016", "#8a7350", "#1f2a2a", "#6e2f2a"];
  const wallLen = hall;
  for (const side of [-1, 1]) {
    const x = side * (HALF + DEPTH / 2);
    add(box(0.05, TOP, wallLen), deepWood, side * (HALF + DEPTH), TOP / 2, zMid);
    for (const r of rows) add(box(DEPTH, 0.045, wallLen), darkWood, x, r.y - 0.022, zMid);
    add(box(DEPTH + 0.06, 0.12, wallLen), darkWood, x, 0.06, zMid);
    add(box(DEPTH + 0.08, 0.16, wallLen), darkWood, x, GALLERY - 0.08, zMid);

    // The gallery above, with its railing.
    add(box(0.62, 0.09, wallLen), darkWood, side * (HALF - 0.28), GALLERY - 0.04, zMid);
    add(box(0.05, 0.05, wallLen), brass, side * (HALF - 0.55), GALLERY + 0.92, zMid);
    add(box(0.03, 0.03, wallLen), brass, side * (HALF - 0.55), GALLERY + 0.12, zMid);

    const spans = Math.floor(wallLen / BAY);
    const z0 = zStart + (Math.ceil((zNear - zStart) / BAY) - 0) * BAY;
    for (let i = 0; i <= spans + 2; i++) {
      const z = z0 - i * BAY;
      if (z <= zNear && z >= zFar) add(box(DEPTH + 0.1, TOP, 0.13), darkWood, side * (HALF + DEPTH / 2 - 0.03), TOP / 2, z);
      const a = Math.min(z - 0.08, zNear);
      const b = Math.max(z - BAY + 0.08, zFar);
      if (a - b < 0.3) continue;
      const showcase = lit(side, Math.round((zStart - z) / BAY));
      for (const r of rows) {
        if (r.niche && showcase) continue;
        const tall = r.niche ? 0.5 : r.h;
        let c = a - 0.01;
        while (c > b + 0.05) {
          // A gap now and then, so that the shelves look used.
          if (rand() < 0.03) c -= 0.05 + rand() * 0.18;
          const w = 0.035 + rand() * 0.05;
          if (c - w < b) break;
          const h = tall * (0.62 + rand() * 0.28);
          spines.push({
            x: side * (HALF + 0.05 + 0.13 + rand() * 0.03),
            y: r.y + h / 2,
            z: c - w / 2,
            w,
            h,
            c: palette[Math.floor(rand() * palette.length)],
          });
          c -= w + 0.002;
        }
      }
    }
  }

  const spineTex = canvasTexture(32, 256, (g, w, h) => {
    g.fillStyle = "#cfcac2";
    g.fillRect(0, 0, w, h);
    const round = g.createLinearGradient(0, 0, w, 0);
    round.addColorStop(0, "rgba(0,0,0,.55)");
    round.addColorStop(0.45, "rgba(255,255,255,.25)");
    round.addColorStop(1, "rgba(0,0,0,.55)");
    g.fillStyle = "#fff3cf";
    for (const y of [22, 30, 74, 182, 222, 230]) g.fillRect(0, y, w, 3);
    g.fillRect(8, 90, 16, 60);
    g.fillStyle = round;
    g.fillRect(0, 0, w, h);
  });
  const filler = new THREE.InstancedMesh(box(1, 1, 1), new THREE.MeshStandardMaterial({ map: spineTex, roughness: 0.75 }), spines.length);
  const m4 = new THREE.Matrix4();
  const tint = new THREE.Color();
  spines.forEach((s, i) => {
    m4.makeScale(0.26, s.h, s.w).setPosition(s.x, s.y, s.z);
    filler.setMatrixAt(i, m4);
    filler.setColorAt(i, tint.set(s.c).offsetHSL(0, 0, (rand() - 0.5) * 0.08));
  });
  scene.add(filler);

  const postCount = Math.floor(wallLen / 0.24);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.84, 6), brass, postCount * 2);
  for (let i = 0; i < postCount * 2; i++) {
    m4.makeTranslation((i % 2 ? 1 : -1) * (HALF - 0.55), GALLERY + 0.49, zNear - Math.floor(i / 2) * 0.24);
    posts.setMatrixAt(i, m4);
  }
  scene.add(posts);

  // The favorites --------------------------------------------------------------------------------------------------------
  // The best of each area are nearest to the entrance.
  const warmBack = new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 128, (g, w, h) => {
      g.fillStyle = "#2a160a";
      g.fillRect(0, 0, w, h);
      for (const x of [w * 0.29, w * 0.71]) {
        const grad = g.createRadialGradient(x, 0, 4, x, 26, 100);
        grad.addColorStop(0, "#ffd28a");
        grad.addColorStop(0.35, "rgba(214,134,58,.75)");
        grad.addColorStop(1, "rgba(80,40,14,0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      }
    }),
  });
  const lampMat = new THREE.MeshBasicMaterial({ color: "#ffe2ac" });
  for (const side of [-1, 1])
    for (let b = 0; lit(side, b); b++) {
      const z = zStart - (b + 0.5) * BAY;
      const back = add(new THREE.PlaneGeometry(BAY - 0.14, 0.8), warmBack, side * (HALF + DEPTH - 0.04), 1.46, z);
      back.rotation.y = -side * (Math.PI / 2);
      for (const o of [-0.52, 0.52]) {
        add(box(0.07, 0.03, 0.34), brass, side * (HALF + 0.12), 1.84, z + o);
        add(box(0.05, 0.012, 0.3), lampMat, side * (HALF + 0.12), 1.822, z + o);
        add(box(0.16, 0.03, 0.36), brass, side * (HALF + 0.17), 1.075, z + o);
      }
    }

  const pageMat = new THREE.MeshStandardMaterial({
    map: canvasTexture(64, 64, (g) => {
      g.fillStyle = "#e9dcc0";
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = "rgba(110,80,40,.25)";
      for (let i = 0; i < 64; i += 3) g.fillRect(i, 0, 1, 64);
    }),
    roughness: 0.95,
  });

  const meshes = items.map((item) => {
    const wall = walls.find((w) => w.items.includes(item));
    const { side } = wall;
    const at = wall.items.indexOf(item);
    const bay = Math.floor(at / 2);
    const z = zStart - (bay + 0.5) * BAY + ((at % 2 === 1) === bay > 0 ? -0.52 : 0.52); // in the first bay, the far spot is the one in view
    const color = CLOTH[hash(item.title) % CLOTH.length];
    const cover = drawCover(item, color);
    const shiny = (map) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.32, roughness: 0.6 });
    const front = shiny(cover);
    const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    const thick = 0.045 + (hash(item.title + "t") % 100) / 2600;
    const mesh = new THREE.Mesh(box(0.31, ITEM_H, thick), [pageMat, shiny(drawSpine(item, color)), pageMat, pageMat, front, cloth]);
    mesh.position.set(side * (HALF + 0.16), 1.09 + ITEM_H / 2, z);
    mesh.rotation.set(0, -side * (Math.PI / 2), 0);
    mesh.rotateX(-0.12);
    scene.add(mesh);
    loadCover(item.covers, (tex, aspect) => {
      front.map = front.emissiveMap = tex;
      front.needsUpdate = true;
      mesh.scale.x = Math.min(0.4, Math.max(0.24, ITEM_H * aspect)) / 0.31;
      item.coverInScene = true;
    });
    return mesh;
  });

  // The name of each area, on a board hung under the gallery: near the entrance, and again further down.
  for (const { side, name } of walls) {
    if (!name) continue;
    const text = canvasTexture(768, 176, (g, w, h) => {
      g.fillStyle = "#24130a";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = g.fillStyle = "#e8c67c";
      g.lineWidth = 5;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.textAlign = "center";
      g.textBaseline = "middle";
      const t = fitText(g, name.toUpperCase(), "700 $px 'Roboto Slab', Georgia, serif", w - 90, h - 50, 88, 24);
      g.fillText(t.lines[0], w / 2, h / 2 + 6);
    });
    const face = new THREE.MeshStandardMaterial({ map: text, emissiveMap: text, emissive: "#ffffff", emissiveIntensity: 0.65, roughness: 0.5 });
    for (const z of [zStart - BAY, zStart - Math.ceil(bays * 0.6) * BAY]) {
      const x = side * 2.12;
      add(box(1.5, 0.345, 0.05), [darkWood, darkWood, darkWood, darkWood, face, face], x, 2.56, z);
      for (const e of [-0.6, 0.6]) add(box(0.012, 0.24, 0.012), brass, x + e, 2.85, z);
    }
  }

  // The window and the desk ------------------------------------------------------------------------------------------------
  // There is a real sky above: the end walls follow the arch of the roof.
  const top = new THREE.Shape();
  top.absarc(0, 0, HALF + DEPTH, 0, Math.PI, false);
  for (const [z, turn] of [
    [zFar + 0.05, 0],
    [zNear - 0.05, Math.PI],
  ]) {
    const end = add(new THREE.ShapeGeometry(top, 28), deepWood, 0, TOP, z);
    end.scale.y = 0.55;
    end.rotation.y = turn;
  }
  add(box(2 * HALF + 1, TOP, 0.1), deepWood, 0, TOP / 2, zFar);
  const jamb = HALF + 0.5 - door.w / 2;
  for (const s of [-1, 1]) add(box(jamb, TOP, 0.1), deepWood, s * (door.w / 2 + jamb / 2), TOP / 2, zNear);
  add(box(door.w, TOP - door.h, 0.1), deepWood, 0, (TOP + door.h) / 2, zNear);
  const sky = canvasTexture(512, 768, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#0c1838");
    grad.addColorStop(0.6, "#2d4c86");
    grad.addColorStop(1, "#7f93bd");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const r = seeded(21);
    for (let i = 0; i < 150; i++) {
      g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`;
      g.fillRect(r() * w, r() * h * 0.65, 1.5 + r() * 1.5, 1.5 + r() * 1.5);
    }
    const halo = g.createRadialGradient(350, 200, 30, 350, 200, 190);
    halo.addColorStop(0, "rgba(255,250,225,.75)");
    halo.addColorStop(1, "rgba(255,250,225,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fffbe8";
    g.beginPath();
    g.arc(350, 200, 40, 0, 7);
    g.fill();
    // Hills with a few cypresses.
    g.fillStyle = "#16233f";
    g.beginPath();
    g.moveTo(0, h);
    g.lineTo(0, 610);
    g.bezierCurveTo(140, 540, 250, 650, 512, 570);
    g.lineTo(512, h);
    g.fill();
    for (const [x, y, s] of [
      [70, 590, 70],
      [100, 592, 92],
      [128, 596, 62],
      [430, 596, 84],
    ]) {
      g.beginPath();
      g.ellipse(x, y - s * 0.4, s * 0.11, s * 0.62, 0, 0, 7);
      g.fill();
    }
  });
  const winW = 2.9;
  const winBase = 1.25;
  const winSide = 2.4;
  const arch = new THREE.Shape();
  arch.moveTo(-winW / 2, 0);
  arch.lineTo(winW / 2, 0);
  arch.lineTo(winW / 2, winSide);
  arch.absarc(0, winSide, winW / 2, 0, Math.PI, false);
  arch.lineTo(-winW / 2, 0);
  const archGeo = new THREE.ShapeGeometry(arch, 24);
  const uv = archGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / winW + 0.5, uv.getY(i) / (winSide + winW / 2));
  add(archGeo, new THREE.MeshBasicMaterial({ map: sky, fog: false }), 0, winBase, zFar + 0.07);
  const zw = zFar + 0.1;
  add(new THREE.TorusGeometry(winW / 2 + 0.05, 0.1, 8, 32, Math.PI), darkWood, 0, winBase + winSide, zw);
  for (const x of [-winW / 2 - 0.05, winW / 2 + 0.05]) add(box(0.2, winSide, 0.16), darkWood, x, winBase + winSide / 2, zw);
  add(box(winW + 0.5, 0.12, 0.3), darkWood, 0, winBase, zw);
  for (const x of [-winW / 6, winW / 6]) add(box(0.05, winSide + 1.35, 0.05), deepWood, x, winBase + (winSide + 1.35) / 2, zw);
  for (const y of [0.8, 1.6, 2.4]) add(box(winW, 0.05, 0.05), deepWood, 0, winBase + y, zw);

  const desk = new THREE.Group();
  desk.position.set(0, 0, zFar + 1.35);
  scene.add(desk);
  add(box(2.1, 0.07, 0.95), darkWood, 0, 0.78, 0, desk);
  for (const x of [-0.8, 0.8]) add(box(0.42, 0.74, 0.8), darkWood, x, 0.38, 0, desk);
  add(box(1.3, 0.012, 0.6), new THREE.MeshStandardMaterial({ color: "#1d4030", roughness: 0.8 }), 0, 0.82, 0.05, desk);
  add(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 20), brass, -0.7, 0.83, -0.1, desk);
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8), brass, -0.7, 1, -0.1, desk);
  const shade = add(
    new THREE.CylinderGeometry(0.1, 0.1, 0.42, 20, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: "#1f7a4d", emissive: "#1f7a4d", emissiveIntensity: 0.9, side: THREE.DoubleSide }),
    -0.7,
    1.17,
    -0.1,
    desk
  );
  shade.rotation.set(0, 0, Math.PI / 2);
  const globe = add(
    new THREE.SphereGeometry(0.2, 28, 20),
    new THREE.MeshStandardMaterial({
      map: canvasTexture(256, 128, (g, w, h) => {
        g.fillStyle = "#6f8f93";
        g.fillRect(0, 0, w, h);
        const r = seeded(4);
        g.fillStyle = "#c9ab6c";
        for (let i = 0; i < 26; i++) {
          g.beginPath();
          g.ellipse(r() * w, 20 + r() * 88, 6 + r() * 22, 4 + r() * 13, r() * 3, 0, 7);
          g.fill();
        }
      }),
      roughness: 0.6,
    }),
    0.72,
    1.12,
    -0.12,
    desk
  );
  add(new THREE.TorusGeometry(0.225, 0.01, 6, 32), brass, 0.72, 1.12, -0.12, desk).rotation.y = 0.5;
  add(new THREE.CylinderGeometry(0.02, 0.11, 0.12, 16), brass, 0.72, 0.86, -0.12, desk);
  const pages = new THREE.MeshStandardMaterial({
    map: canvasTexture(128, 160, (g, w, h) => {
      g.fillStyle = "#f0e6cd";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(50,35,20,.6)";
      for (let y = 22; y < 140; y += 9) g.fillRect(16, y, 70 + ((y * 7) % 27), 3);
    }),
  });
  for (const x of [-1, 1]) add(box(0.21, 0.025, 0.3), pages, x * 0.104, 0.845, 0.1, desk).rotation.z = x * 0.1;

  // Ladders against the uprights, clear of the books.
  for (const [side, at] of [
    [-1, 1],
    [1, Math.max(2, bays - 2)],
  ]) {
    const ladder = new THREE.Group();
    ladder.position.set(side * (HALF - 0.32), 0, zStart - at * BAY);
    ladder.rotation.z = -side * 0.1;
    for (const z of [-0.19, 0.19]) add(box(0.05, 2.95, 0.04), darkWood, 0, 1.47, z, ladder);
    for (let y = 0.3; y < 2.9; y += 0.32) add(box(0.04, 0.03, 0.36), darkWood, 0, y, 0, ladder);
    scene.add(ladder);
  }

  // Light --------------------------------------------------------------------------------------------------------------
  scene.add(new THREE.HemisphereLight("#ffdcae", "#3a2010", 0.75));
  const halo = new THREE.SpriteMaterial({ map: glow("rgba(255,190,100,.6)"), blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const bulb = new THREE.MeshBasicMaterial({ color: "#ffe6b8" });
  const lamps = Math.min(4, Math.max(2, Math.round(length / 5)));
  for (let i = 0; i < lamps; i++) {
    const z = zStart - ((i + 0.5) / lamps) * length;
    add(new THREE.CylinderGeometry(0.012, 0.012, 3.4, 6), brass, 0, 5.75, z);
    add(new THREE.TorusGeometry(0.5, 0.02, 8, 40), brass, 0, 4.1, z).rotation.x = Math.PI / 2;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      add(new THREE.SphereGeometry(0.075, 14, 10), bulb, Math.cos(a) * 0.5, 4.18, z + Math.sin(a) * 0.5);
    }
    const s = new THREE.Sprite(halo);
    s.position.set(0, 4.15, z);
    s.scale.setScalar(2.6);
    scene.add(s);
    const light = new THREE.PointLight("#ffbf78", 26, 13, 1.7);
    light.position.set(0, 3.9, z);
    scene.add(light);
  }
  const moon = new THREE.PointLight("#7fa2ff", 16, 9, 1.6);
  moon.position.set(0, 3, zFar + 1);
  scene.add(moon);
  const deskLight = new THREE.PointLight("#ffd9a0", 2.2, 3.5, 1.8);
  deskLight.position.set(-0.6, 1.25, zFar + 1.6);
  scene.add(deskLight);

  // Dust in the lamplight.
  let dust = null;
  if (!reduced) {
    const count = coarse ? 160 : 360;
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) p.set([(rand() - 0.5) * 5, rand() * 4.5, zMid + (rand() - 0.5) * hall], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    dust = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: glow("rgba(255,220,170,1)"),
        size: 0.022,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    scene.add(dust);
  }

  return {
    meshes,
    front: zNear,
    halfWidth: HALF + DEPTH,
    itemHeight: ITEM_H,
    exposure: 1.15,
    start: { position: new THREE.Vector3(0, 0, zStart + 1.6), yaw: 0 },
    // Where to stand to look at each area, and the one you are looking at.
    areas: walls.map(({ side }) => ({ x: side * -0.9, z: zStart + 0.1, yaw: side * -0.85, pitch: -0.03 })),
    areaAt: (p, yaw) => (Math.sin(yaw) > 0.3 ? 0 : Math.sin(yaw) < -0.3 ? 1 : -1),
    constrain(p) {
      p.x = Math.max(-HALF + 0.75, Math.min(HALF - 0.75, p.x));
      p.z = Math.max(zFar + 2.3, Math.min(zNear - 0.5, p.z));
      return p;
    },
    route: () => [],
    update(t, dt) {
      if (reduced) return;
      globe.rotation.y += dt * 0.15;
      dust.position.y = Math.sin(t * 0.12) * 0.25;
      dust.position.x = Math.sin(t * 0.07) * 0.3;
    },
  };
}
