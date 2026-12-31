// The garden of poems, behind the parapet of the square and under the same sky. The gate opens on a gravel path; along it
// every poem stands in the place it speaks of: roses and a lady for Dante, a pine wood in the rain for D'Annunzio, a field
// of sand for Petrarca. L'infinito is at the end, in front of a hedge with nothing but the night behind it.
import * as THREE from "./three.min.js";
import { seeded, hash, canvasTexture, glow } from "./textures.js";

const W = 13; // from hedge to hedge
const WALK = 3.1; // how far from the middle one can walk
const BAY = 9.5; // the length of path that belongs to a poem
const SIDE = 4.7; // how far from the middle the poems stand

const SERIF = "'IM Fell', Georgia, serif";
const HAND = "'Homemade Apple', cursive";

// How each poem is written, and on what: size in metres, columns of stanzas, colours.
const PAGES = {
  roses: { w: 2.5, h: 2.75, font: SERIF, paper: "#e6d8b6", ink: "#33200f", mark: "#9a1c1c" },
  pines: { w: 5.2, h: 3, font: SERIF, paper: "#0f1f1b", ink: "#d9e6d8", mark: "#e0c04a", columns: 4 },
  sand: { w: 2.5, h: 2.6, font: SERIF, paper: "#b8a88c", ink: "#352a1e", mark: "#6e2a1c" },
  hill: { w: 4, h: 2.9, font: HAND, paper: "#0b1230", ink: "#f1ecdc", mark: "#e4d9b8" },
};

function write(item, page, coarse) {
  const ppm = coarse ? 260 : page.columns ? 390 : 340;
  const rand = seeded(hash(item.text));
  return canvasTexture(Math.round(page.w * ppm), Math.round(page.h * ppm), (g, w, h) => {
    g.fillStyle = page.paper;
    g.fillRect(0, 0, w, h);
    GROUND[item.place](g, w, h, rand);

    const margin = Math.min(w, h) * 0.085;
    const stanzas = item.text.split(/\n\s*\n/).map((s) => s.split("\n"));
    const columns = page.columns ? stanzas : [stanzas.flatMap((s, i) => (i ? ["", ...s] : s))];
    const rows = Math.max(...columns.map((c) => c.length)) + 0.5;
    const title = h * (page.columns ? 0.055 : 0.062);
    const top = margin + title * 2;
    const step = (h - top - margin - (page.columns ? 0 : title * 1.3)) / rows;
    const colW = (w - margin * 2) / columns.length;
    const leading = page.font === HAND ? 1.75 : 1.3;
    let size = step / leading;
    g.font = `400 ${size}px ${page.font}`;
    const widest = Math.max(...columns.flat().map((l) => g.measureText(l).width));
    size *= Math.min(1, (colW * 0.95) / widest);
    page.size = size / ppm;

    g.textBaseline = "middle";
    g.fillStyle = page.mark;
    g.font = `400 ${title}px ${SERIF}`;
    const name = item.title.length > 24 ? "" : item.title;
    g.fillText(name, margin, margin + title * 0.6);
    g.textAlign = "right";
    g.font = `400 ${title * 0.62}px ${HAND}`;
    if (page.columns) g.fillText(item.author, w - margin, margin + title * 0.7);
    else g.fillText(item.author, w - margin, h - margin * 0.95);
    g.textAlign = "left";

    g.fillStyle = page.ink;
    g.font = `400 ${size}px ${page.font}`;
    const lift = name ? 0 : title * 1.1;
    columns.forEach((lines, c) =>
      lines.forEach((line, i) => {
        const x = margin + c * colW;
        const y = top - lift + (i + 0.5) * step;
        if (item.place === "sand") {
          // Cut into the stone: the lower edge catches the light.
          g.fillStyle = "rgba(255,246,222,.55)";
          g.fillText(line, x + size * 0.035, y + size * 0.05);
          g.fillStyle = page.ink;
        }
        g.fillText(line, x, y);
      })
    );
    if (item.place === "roses") {
      // A red initial, as in a manuscript.
      g.fillStyle = page.mark;
      g.fillText(columns[0][0][0], margin, top - lift + 0.5 * step);
    }
  });
}

const GROUND = {
  // Parchment with a frame of gold and thorns.
  roses(g, w, h, r) {
    for (let i = 0; i < 70; i++) {
      const [x, y, s] = [r() * w, r() * h, 20 + r() * 150];
      const c = g.createRadialGradient(x, y, 0, x, y, s);
      c.addColorStop(0, i % 2 ? "rgba(120,80,30,.10)" : "rgba(255,250,230,.16)");
      c.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = c;
      g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    g.strokeStyle = "#b08a2e";
    g.lineWidth = w * 0.006;
    g.strokeRect(w * 0.03, w * 0.03, w * 0.94, h - w * 0.06);
    g.lineWidth = w * 0.002;
    g.strokeRect(w * 0.042, w * 0.042, w * 0.916, h - w * 0.084);
    // A branch down the right side, in ink.
    const x = (t) => w * (0.89 + Math.sin(t * 9) * 0.022);
    g.strokeStyle = "rgba(70,84,40,.8)";
    g.lineWidth = w * 0.005;
    g.beginPath();
    for (let t = 0; t <= 1; t += 0.02) g.lineTo(x(t), h * (0.08 + t * 0.78));
    g.stroke();
    for (let i = 0; i < 26; i++) {
      const t = (i + 0.5) / 26;
      const s = i % 2 ? 1 : -1;
      g.save();
      g.translate(x(t), h * (0.08 + t * 0.78));
      g.rotate(s * 0.9);
      g.fillStyle = i % 5 === 2 ? "#9a1c1c" : "rgba(70,84,40,.75)";
      g.beginPath();
      if (i % 5 === 2) g.arc(s * w * 0.02, 0, w * 0.013, 0, 7);
      else g.ellipse(s * w * 0.018, 0, w * 0.016, w * 0.006, 0, 0, 7);
      g.fill();
      g.restore();
    }
  },
  // Dark glass with the rain running down it.
  pines(g, w, h, r) {
    for (let i = 0; i < 26; i++) {
      // Trunks, far away in the mist.
      const x = r() * w;
      const c = g.createLinearGradient(0, 0, 0, h);
      c.addColorStop(0, "rgba(90,130,110,.16)");
      c.addColorStop(1, "rgba(20,40,34,0)");
      g.fillStyle = c;
      g.fillRect(x, 0, 6 + r() * 34, h);
    }
    for (let i = 0; i < 420; i++) {
      const x = r() * w;
      const y = r() * h;
      const len = 14 + r() * r() * 240;
      const c = g.createLinearGradient(0, y, 0, y + len);
      c.addColorStop(0, "rgba(200,230,220,0)");
      c.addColorStop(1, `rgba(200,230,220,${0.05 + r() * 0.13})`);
      g.fillStyle = c;
      g.fillRect(x, y, 1.4, len);
    }
  },
  // Sandstone, worn by the wind.
  sand(g, w, h, r) {
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = r() > 0.5 ? "rgba(255,245,220,.10)" : "rgba(70,45,20,.09)";
      g.fillRect(r() * w, r() * h, 20 + r() * 160, 1 + r() * 2.5);
    }
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = r() > 0.5 ? "rgba(255,250,235,.25)" : "rgba(60,40,20,.25)";
      g.fillRect(r() * w, r() * h, 1.6, 1.6);
    }
  },
  // The sea of the last line, or the sky: there is no telling where one ends.
  hill(g, w, h, r) {
    const c = g.createLinearGradient(0, 0, 0, h);
    c.addColorStop(0, "#070b1e");
    c.addColorStop(0.72, "#1b2c60");
    c.addColorStop(0.76, "#101b42");
    c.addColorStop(1, "#060918");
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,250,230,${0.08 + r() ** 3 * 0.5})`;
      const s = 0.8 + r() * 1.6;
      g.fillRect(r() * w, r() * h * 0.72, s, s);
    }
    for (let i = 0; i < 160; i++) {
      const y = h * (0.75 + r() * 0.25);
      g.fillStyle = `rgba(170,190,240,${0.03 + r() * 0.09})`;
      g.fillRect(r() * w, y, 30 + r() * 260, 1 + r() * 2);
    }
  },
};

export function buildGarden({ scene, items, coarse, reduced }) {
  // The visit goes down the path, and the hill is always the last stop. The previous and next buttons follow it.
  const visit = [...items.filter((p) => p.place !== "hill"), ...items.filter((p) => p.place === "hill")];
  visit.forEach((p, i) => (items[i] = p));
  const along = visit.filter((p) => p.place !== "hill");
  const L = 3 + along.length * BAY + 7;
  const front = L / 2;
  const back = -front;
  const bayZ = (i) => front - 3 - (i + 0.5) * BAY;
  const rand = seeded(1819);

  const add = (geo, mat, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const plane = (w, h) => new THREE.PlaneGeometry(w, h);
  const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
  const glare = (map, extra) => new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...extra });
  const lamp = (color, intensity, distance, x, y, z) => {
    const l = new THREE.PointLight(color, intensity, distance, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
  };
  // Many of the same thing in one draw: list of [x, y, z, sx, sy, sz, color, turn].
  const m4 = new THREE.Matrix4();
  const tint = new THREE.Color();
  const many = (geo, mat, list) => {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, y, z, sx, sy, sz, color, turn = 0], i) => {
      mesh.setMatrixAt(i, m4.makeRotationY(turn).multiply(new THREE.Matrix4().makeScale(sx, sy, sz)).setPosition(x, y, z));
      mesh.setColorAt(i, tint.set(color));
    });
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };

  // Ground ---------------------------------------------------------------------------------------------------------------
  const pathX = (z) => Math.sin((z - front) * 0.42) * 0.55;
  const M = coarse ? 48 : 72;
  const lawn = canvasTexture(W * M, Math.round(L * M), (g, w, h) => {
    const X = (x) => (x + W / 2) * M;
    const Z = (z) => (z - back) * M;
    g.fillStyle = "#1c2f20";
    g.fillRect(0, 0, w, h);
    const speck = (n, colors, x0, x1, z0, z1, tall) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = colors[Math.floor(rand() * colors.length)];
        g.fillRect(X(x0 + rand() * (x1 - x0)), Z(z0 + rand() * (z1 - z0)), 1 + rand() * 1.5, 1 + rand() * tall);
      }
    };
    speck(16000, ["#24402a", "#16271a", "#2d4c30", "#1a3020"], -W / 2, W / 2, back, front, 5);
    along.forEach((poem, i) => {
      const z = bayZ(i);
      if (poem.place === "pines") {
        // Needles, and puddles between them.
        g.fillStyle = "rgba(44,34,24,.85)";
        g.fillRect(0, Z(z - BAY / 2), w, BAY * M);
        speck(9000, ["#4a3522", "#5d4229", "#33261a", "#6b4d2e"], -W / 2, W / 2, z - BAY / 2, z + BAY / 2, 7);
      } else if (poem.place === "sand") {
        g.fillStyle = "#a08d6c";
        g.fillRect(0, Z(z - BAY / 2), w, BAY * M);
        for (let k = 0; k < 90; k++) {
          // Ripples left by the wind.
          g.strokeStyle = k % 2 ? "rgba(70,50,30,.22)" : "rgba(255,240,210,.16)";
          g.lineWidth = 2 + rand() * 3;
          g.beginPath();
          const y = Z(z - BAY / 2 + (k / 90) * BAY);
          for (let x = 0; x <= w; x += 12) g.lineTo(x, y + Math.sin(x * 0.011 + k * 0.35) * 11 + Math.sin(x * 0.031 + k * 0.9) * 5);
          g.stroke();
        }
      }
    });
    // Gravel, pale enough to follow at night. There is none in the field, only the steps of someone who was here alone.
    for (let z = back + 3; z < front; z += 0.02) {
      const i = Math.floor((front - 3 - z) / BAY);
      if (z < front - 3 && along[i]?.place === "sand") continue;
      const half = 0.85 + Math.sin(z * 3.1) * 0.05;
      g.fillStyle = "#77705f";
      g.fillRect(X(pathX(z) - half), Z(z), half * 2 * M, 0.03 * M);
    }
    for (let i = 0; i < 9000; i++) {
      const z = back + 3 + rand() * (L - 3);
      if (z < front - 3 && along[Math.floor((front - 3 - z) / BAY)]?.place === "sand") continue;
      g.fillStyle = ["#9a927e", "#5d5748", "#b5ac96", "#6d6656"][Math.floor(rand() * 4)];
      g.fillRect(X(pathX(z) + (rand() - 0.5) * 1.75), Z(z), 2, 2);
    }
    along.forEach((poem, i) => {
      if (poem.place !== "sand") return;
      let k = 0;
      for (let z = bayZ(i) + BAY / 2; z > bayZ(i) - BAY / 2; z -= 0.42, k++) {
        const x = pathX(z) + Math.sin(z * 0.9) * 0.9;
        g.save();
        g.translate(X(x + (k % 2 ? 0.12 : -0.12)), Z(z));
        g.rotate(Math.sin(z * 0.9) * 0.3);
        for (const [dy, a, b] of [
          [-0.05, 0.05, 0.085],
          [0.09, 0.038, 0.045],
        ]) {
          g.fillStyle = "rgba(48,34,20,.6)";
          g.beginPath();
          g.ellipse(0, dy * M, a * M, b * M, 0, 0, 7);
          g.fill();
        }
        g.restore();
      }
    });
  });
  const floor = add(plane(W, L), std("#ffffff", { map: lawn, roughness: 0.95 }), 0, 0.004, 0);
  floor.rotation.x = -Math.PI / 2;

  // Hedges ---------------------------------------------------------------------------------------------------------------
  // Trimmed once, and grown since. Low towards the square, which keeps its view, and at the end, for the sake of the poem.
  const GREEN = ["#1d3a24", "#244a2b", "#18311f", "#2b5531"];
  const green = () => GREEN[Math.floor(rand() * GREEN.length)];
  const hedgeMat = std("#17301d", { roughness: 1 });
  const tufts = [];
  const hedge = (x0, z0, x1, z1, h) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const across = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    add(box(across ? len : 0.6, h, across ? 0.6 : len), hedgeMat, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    const n = Math.round(len / 0.42);
    for (let i = 0; i <= n; i++)
      for (let y = 0.25; y < h + 0.2; y += 0.55) {
        const t = i / n;
        const s = 0.3 + rand() * 0.12;
        const j = () => (rand() - 0.5) * 0.24;
        tufts.push([x0 + (x1 - x0) * t + j(), Math.min(y + j(), h), z0 + (z1 - z0) * t + j(), across ? s : s * 1.25, s, across ? s * 1.25 : s, green(), rand() * 6]);
      }
  };
  hedge(-W / 2, back + 0.3, -W / 2, front - 0.3, 2.1);
  hedge(W / 2, back + 0.3, W / 2, front - 0.3, 2.1);
  hedge(-W / 2, front - 0.35, -1.75, front - 0.35, 1.05);
  hedge(1.75, front - 0.35, W / 2, front - 0.35, 1.05);
  hedge(-W / 2, back + 0.3, W / 2, back + 0.3, 1.35);
  many(new THREE.IcosahedronGeometry(1, 1), std("#ffffff", { roughness: 1 }), tufts);

  // Lanterns along the path ----------------------------------------------------------------------------------------------
  const iron = std("#14161a", { roughness: 0.45, metalness: 0.5 });
  const flame = new THREE.MeshBasicMaterial({ color: "#ffd9a0" });
  const halo = new THREE.SpriteMaterial({ map: glow("rgba(255,184,100,.55)"), blending: THREE.AdditiveBlending, depthWrite: false });
  const pool = glare(glow("rgba(255,170,85,.26)"));
  const lantern = (x, z) => {
    add(new THREE.CylinderGeometry(0.025, 0.035, 0.7, 8), iron, x, 0.35, z);
    add(new THREE.CylinderGeometry(0.08, 0.06, 0.2, 6), flame, x, 0.8, z);
    add(new THREE.CylinderGeometry(0.015, 0.12, 0.09, 6), iron, x, 0.94, z);
    const s = new THREE.Sprite(halo);
    s.position.set(x, 0.8, z);
    s.scale.setScalar(1.3);
    scene.add(s);
    const p = add(plane(3.4, 3.4), pool, x, 0.016, z);
    p.rotation.x = -Math.PI / 2;
    lamp("#ffb468", 7, 7, x, 1, z);
  };
  for (let i = 0; i < along.length; i++) {
    const z = front - 4.4 - i * BAY;
    lantern(pathX(z) + (i % 2 ? 1.25 : -1.25), z);
  }

  // Poems ----------------------------------------------------------------------------------------------------------------
  const spot = glare(glow("rgba(255,236,205,.2)"));
  const stone = std("#8f8674", { roughness: 0.85 });
  const wood = std("#3a2a1c");
  const updates = [];

  const meshes = visit.map((poem, i) => {
    const last = poem.place === "hill";
    const page = { ...PAGES[poem.place] };
    const side = i % 2 ? 1 : -1;
    const [x, z, turn] = last ? [0, back + 1.9, 0] : [side * SIDE, bayZ(i), (-side * Math.PI) / 2];
    const y = page.h / 2 + (last ? 0.75 : 0.55);
    const stand = new THREE.Group();
    stand.position.set(x, 0, z);
    stand.rotation.y = turn;
    scene.add(stand);
    const map = write(poem, page, coarse);
    poem.frame = { w: page.w + 0.15, h: page.h + 0.15, font: page.size };
    if (!last) add(plane(page.w + 2.6, page.h + 2.4), spot, 0, y, -0.12, stand);
    ({ roses, pines, sand, hill: horizon })[poem.place]({ poem, page, stand, x, y, z, side });
    // The page itself, straight in the garden so that the town can hold it.
    const at = new THREE.Vector3(0, y, 0.1).applyMatrix4(m4.makeRotationY(turn)).add(new THREE.Vector3(x, 0, z));
    const mesh = add(plane(page.w, page.h), new THREE.MeshBasicMaterial({ map, toneMapped: false }), at.x, at.y, at.z);
    mesh.rotation.y = turn;
    return mesh;
  });

  // Fireflies, wherever it does not rain.
  const flies = coarse ? 40 : 80;
  const flyAt = new THREE.BufferAttribute(new Float32Array(flies * 3), 3);
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute("position", flyAt);
  const dry = Array.from({ length: along.length + 1 }, (_, i) => i).filter((i) => along[i]?.place !== "pines");
  const flySeeds = Array.from({ length: flies }, (_, i) => [(rand() - 0.5) * (W - 2), 0.4 + rand() * 1.4, bayZ(dry[i % dry.length]) + (rand() - 0.5) * (BAY - 2), rand() * 9]);
  const flyMat = new THREE.PointsMaterial({ map: glow("rgba(214,255,130,.9)"), size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const swarm = new THREE.Points(flyGeo, flyMat);
  swarm.frustumCulled = false;
  scene.add(swarm);
  const stepFlies = (t) => {
    flySeeds.forEach(([x, y, z, s], i) => {
      const off = Math.sin(t * 0.9 + s * 5) < -0.2; // they go out, and light up elsewhere
      flyAt.setXYZ(i, x + Math.sin(t * 0.3 + s) * 0.7, off ? -5 : y + Math.sin(t * 0.7 + s * 2) * 0.25, Math.max(back + 0.8, z + Math.cos(t * 0.23 + s) * 0.7));
    });
    flyAt.needsUpdate = true;
  };
  stepFlies(3);
  updates.push(stepFlies);

  // The worlds of the poems. In a stand, z points to the path.
  function roses({ stand, page, y, x, z, side }) {
    // Two columns, an arch of roses over them, and roses all around.
    const marble = std("#cfc5b2", { roughness: 0.6 });
    add(box(page.w + 0.16, page.h + 0.16, 0.12), wood, 0, y, 0.02, stand);
    const blooms = [];
    const leaves = [];
    const to = (lx, ly, lz) => [x - side * lz, ly, z + side * lx]; // from the stand to the garden
    const rose = (lx, ly, lz) => {
      const color = ["#a3162a", "#c7304a", "#e9d8d0", "#7d1020"][Math.floor(rand() * 4)];
      const s = 0.06 + rand() * 0.05;
      blooms.push([...to(lx, ly, lz), s, s * 0.85, s, color, rand() * 6]);
      for (let k = 0; k < 3; k++) {
        const q = 0.07 + rand() * 0.07;
        leaves.push([...to(lx + (rand() - 0.5) * 0.28, ly + (rand() - 0.5) * 0.28, lz + (rand() - 0.5) * 0.2 - 0.04), q, q * 0.6, q, green(), rand() * 6]);
      }
    };
    const half = page.w / 2 + 0.4;
    const tall = 3.1;
    for (const s of [-1, 1]) {
      add(box(0.42, 0.2, 0.42), marble, s * half, 0.1, 0, stand);
      add(new THREE.CylinderGeometry(0.11, 0.14, tall - 0.3, 16), marble, s * half, tall / 2, 0, stand);
      add(box(0.36, 0.14, 0.36), marble, s * half, tall - 0.05, 0, stand);
      for (let i = 0; i < 26; i++) rose(s * half + Math.sin(i * 0.8) * 0.16, 0.2 + (i / 26) * tall, Math.cos(i * 0.8) * 0.16);
      for (let i = 0; i < 34; i++) rose(s * (half + 0.35 + rand() * 1.5), 0.15 + rand() * 0.75, (rand() - 0.4) * 1.1);
    }
    for (let i = 0; i <= 54; i++) {
      const a = (i / 54) * Math.PI;
      rose(Math.cos(a) * half + (rand() - 0.5) * 0.15, tall + Math.sin(a) * 0.75 + (rand() - 0.5) * 0.15, (rand() - 0.5) * 0.25);
    }
    const petal = new THREE.IcosahedronGeometry(1, 1);
    many(petal, std("#ffffff", { roughness: 0.7 }), blooms);
    many(petal, std("#ffffff", { roughness: 1 }), leaves);
    lamp("#ffdcae", 9, 7, x - side * 1.6, 2.8, z);

    // She comes down from the sky, stays as long as a greeting, and is gone.
    const veil = canvasTexture(256, 512, (g) => {
      const body = g.createLinearGradient(0, 40, 0, 512);
      body.addColorStop(0, "rgba(255,250,236,.95)");
      body.addColorStop(0.55, "rgba(246,226,206,.6)");
      body.addColorStop(1, "rgba(230,190,190,0)");
      g.fillStyle = body;
      // Several thin veils, one over the other.
      for (let i = 0; i < 7; i++) {
        const sway = (i - 3) * 9;
        g.globalAlpha = 0.12;
        g.beginPath();
        g.moveTo(128, 34);
        g.bezierCurveTo(172, 40, 160, 112, 156, 132);
        g.bezierCurveTo(196, 160, 178, 250, 176 + sway * 0.4, 300);
        g.bezierCurveTo(190 + sway, 400, 214 + sway, 460, 206 + sway, 512);
        g.lineTo(50 + sway, 512);
        g.bezierCurveTo(56 + sway, 440, 84 + sway * 0.6, 390, 84, 300);
        g.bezierCurveTo(78, 250, 62, 160, 100, 132);
        g.bezierCurveTo(96, 112, 84, 40, 128, 34);
        g.fill();
      }
      g.globalAlpha = 0.5;
      g.fillStyle = "rgba(120,80,60,.5)";
      g.beginPath();
      g.ellipse(128, 86, 19, 27, 0, 0, 7);
      g.fill();
    });
    const lady = new THREE.Sprite(new THREE.SpriteMaterial({ map: veil, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    lady.scale.set(0.95, 1.9, 1);
    scene.add(lady);
    const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow("rgba(255,226,190,.35)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    aura.scale.setScalar(3.4);
    scene.add(aura);
    const stepLady = (t) => {
      const k = (t % 26) / 26;
      const come = Math.min(1, k / 0.25);
      const go = Math.max(0, (k - 0.75) / 0.25);
      const walk = Math.min(1, Math.max(0, (k - 0.2) / 0.6));
      lady.position.set(x - side * (0.9 + walk * 0.5), 0.98 + (1 - come) ** 2 * 2.6, z + side * (2.3 + walk * 1.1));
      lady.material.opacity = Math.min(come, 1 - go);
      aura.position.copy(lady.position);
      aura.material.opacity = lady.material.opacity;
    };
    stepLady(10);
    updates.push(stepLady);
  }

  function pines({ stand, page, y, x, z, side }) {
    add(box(page.w + 0.14, page.h + 0.14, 0.08), iron, 0, y, 0.03, stand);
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.05, 0.06, y + page.h / 2, 8), iron, s * (page.w / 2 + 0.1), (y + page.h / 2) / 2, 0, stand);
    // Umbrella pines: long leaning trunks, and the crown only at the top.
    const crowns = [];
    const bark = std("#5a3d2a", { roughness: 1 });
    const trees = [
      [-5.6, 3.9], [-5.7, -3.8], [5.4, 3.2], [5.7, 0.3], [5.2, -3.5], [-3.9, 4.4], [3.9, -4.3], [4.1, 1.9]
    ]; // prettier-ignore
    for (const [tx, tz] of trees) {
      const h = 5.6 + rand() * 1.9;
      const [bx, bz] = [side < 0 ? tx : -tx, z + tz];
      const lean = (rand() - 0.5) * 1.6;
      const top = new THREE.Vector3(bx + lean, h, bz + (rand() - 0.5) * 1.2);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(bx, -0.1, bz), new THREE.Vector3(bx - lean * 0.3, h * 0.5, bz), top);
      add(new THREE.TubeGeometry(curve, 10, 0.15 + rand() * 0.05, 8), bark, 0, 0, 0);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * 6.3 + rand();
        const r = k ? 0.7 + rand() * 0.9 : 0;
        const s = 0.8 + rand() * 0.5;
        crowns.push([top.x + Math.cos(a) * r, top.y + 0.1 + (k ? 0 : 0.35) + rand() * 0.3, top.z + Math.sin(a) * r, s * 1.15, s * 0.42, s * 1.15, ["#16301f", "#1d3d27", "#234a2c"][k % 3], a]);
      }
    }
    many(new THREE.IcosahedronGeometry(1, 2), std("#ffffff", { roughness: 1 }), crowns);
    // Broom in flower, "fulgenti", between myrtles and junipers.
    const bushes = [];
    const flowers = [];
    for (let i = 0; i < 26; i++) {
      const s = rand() > 0.5 ? 1 : -1;
      const bx = s * (WALK + 0.7 + rand() * 2.2);
      const bz = z + (rand() - 0.5) * (BAY - 0.8);
      // Not in front of the poem.
      if (s === side && Math.abs(bz - z) < page.w / 2 + 0.4) continue;
      const r = 0.25 + rand() * 0.3;
      bushes.push([bx, r * 0.8, bz, r, r * 1.1, r, green(), rand() * 6]);
      if (i % 3) for (let k = 0; k < 16; k++) flowers.push([bx + (rand() - 0.5) * r * 2, r * (0.9 + rand() * 1.1), bz + (rand() - 0.5) * r * 2, 0.028, 0.034, 0.028, "#ffd42e", 0]);
    }
    many(new THREE.IcosahedronGeometry(1, 1), std("#ffffff", { roughness: 0.8 }), bushes);
    many(new THREE.IcosahedronGeometry(1, 0), std("#ffffff", { emissive: "#8a6a00", emissiveIntensity: 0.7 }), flowers);
    // Puddles.
    const water = std("#24354f", { roughness: 0.08, metalness: 0.55, transparent: true, opacity: 0.75 });
    const rings = [];
    for (const [px, pz, r] of [
      [-1.9, 2.6, 0.75],
      [1.8, 0.4, 0.9],
      [-1.6, -2.9, 0.8],
      [2.1, -3.3, 0.55],
    ]) {
      const p = add(new THREE.CylinderGeometry(r, r, 0.008, 28), water, px, 0.012, z + pz);
      p.scale.z = 0.7;
      for (let k = 0; k < 2; k++) {
        const ring = add(new THREE.TorusGeometry(1, 0.03, 4, 24), glare(null, { color: "#9fb8d8", opacity: 0.4 }), px + (k ? 0.2 : -0.15), 0.022, z + pz + (k ? 0.12 : -0.1));
        ring.rotation.x = Math.PI / 2;
        rings.push({ ring, r: r * 0.5, at: rand() });
      }
    }
    lamp("#a9c4ff", 7, 9, x - side * 2.4, 4.2, z);
    // Rain, heard on every leaf.
    const drops = coarse ? 420 : 1000;
    const at = new THREE.BufferAttribute(new Float32Array(drops * 3), 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", at);
    const seeds = Array.from({ length: drops }, () => [(rand() - 0.5) * (W - 0.8), rand(), z + (rand() - 0.5) * BAY, 0.8 + rand() * 0.4]);
    const streak = canvasTexture(32, 128, (g, w, h) => {
      const c = g.createLinearGradient(0, 0, 0, h);
      c.addColorStop(0, "rgba(200,220,255,0)");
      c.addColorStop(1, "rgba(220,235,255,.9)");
      g.fillStyle = c;
      g.fillRect(w / 2 - 1, 0, 2, h);
    });
    const rain = new THREE.Points(geo, new THREE.PointsMaterial({ map: streak, size: 0.26, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    rain.frustumCulled = false;
    scene.add(rain);
    const stepRain = (t) => {
      seeds.forEach(([rx, a, rz, speed], i) => at.setXYZ(i, rx, 6.4 * (1 - ((a + t * speed * 1.15) % 1)), rz));
      at.needsUpdate = true;
      for (const o of rings) {
        const k = (o.at + t * 0.8) % 1;
        o.ring.scale.set(o.r * k + 0.01, o.r * k * 0.8 + 0.01, 1);
        o.ring.material.opacity = 0.4 * (1 - k);
      }
    };
    stepRain(0.4);
    updates.push(stepRain);
  }

  function sand({ stand, page, y, x, z, side }) {
    // A stone that has always been there, and one bare tree.
    add(box(page.w + 0.3, page.h + 0.75, 0.34), stone, 0, (page.h + 0.75) / 2 + 0.05, -0.09, stand);
    add(box(page.w + 0.75, 0.28, 0.75), stone, 0, 0.1, 0, stand);
    const bare = std("#2b211a", { roughness: 1 });
    const grow = (from, dir, len, r, depth) => {
      const to = from.clone().addScaledVector(dir, len);
      const mid = from.clone().add(to).multiplyScalar(0.5);
      mid.x += (rand() - 0.5) * len * 0.3;
      mid.z += (rand() - 0.5) * len * 0.3;
      add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 5, r, 6), bare, 0, 0, 0);
      if (!depth) return;
      for (let i = 0; i < (depth > 2 ? 2 : 3); i++) {
        const next = dir.clone();
        next.x += (rand() - 0.5) * 1.5;
        next.z += (rand() - 0.5) * 1.5;
        next.y = Math.max(0.12, next.y + (rand() - 0.6) * 0.5);
        grow(to, next.normalize(), len * (0.62 + rand() * 0.16), r * 0.62, depth - 1);
      }
    };
    grow(new THREE.Vector3(-side * 4.6, -0.05, z - 1), new THREE.Vector3(side * 0.18, 1, 0.1).normalize(), 1.35, 0.11, coarse ? 3 : 4);
    const rocks = [];
    for (let i = 0; i < 16; i++) {
      const s = rand() > 0.5 ? 1 : -1;
      const r = 0.08 + rand() * 0.22;
      rocks.push([s * (WALK + 0.6 + rand() * 2), r * 0.3, z + (rand() - 0.5) * (BAY - 1), r * 1.4, r, r, ["#8b7d64", "#75684f", "#9b8d72"][i % 3], rand() * 6]);
    }
    many(new THREE.IcosahedronGeometry(1, 0), std("#ffffff", { roughness: 1 }), rocks);
    lamp("#ffe0b0", 8, 7, x - side * 2, 2.9, z);
  }

  function horizon({ stand, page, y, z }) {
    // Nothing but the page, the hedge and what is behind them.
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.035, 0.045, y + page.h / 2, 8), iron, s * (page.w / 2 + 0.03), (y + page.h / 2) / 2, 0, stand);
    add(plane(page.w + 0.05, page.h + 0.05), std("#0a0e1c", { side: THREE.DoubleSide }), 0, y, 0.05, stand);
    const slat = std("#5a3a22");
    const seat = z + 4.4;
    for (const dx of [-0.15, 0, 0.15]) add(box(0.12, 0.04, 1.6), slat, -2.7 + dx, 0.45, seat);
    for (const dz of [-0.65, 0.65]) add(box(0.42, 0.45, 0.05), iron, -2.7, 0.22, seat + dz);
    const grass = [];
    for (let i = 0; i < 260; i++) {
      const gx = (rand() - 0.5) * (W - 1.4);
      const gz = z - 1 + rand() * 6;
      if (Math.abs(gx - pathX(gz)) < 1.1 && gz > z + 0.8) continue;
      grass.push([gx, 0.12, gz, 0.02, 0.14 + rand() * 0.12, 0.02, green(), rand() * 6]);
    }
    many(new THREE.CylinderGeometry(0, 1, 2, 4), std("#ffffff", { roughness: 1 }), grass);
    lamp("#b9c8ff", 8, 8, 0, 3.4, z + 2.2);
  }

  return {
    fixed: true,
    open: true, // to the sky, and to the eyes of whoever is in the square
    reach: SIDE + WALK - 0.4,
    meshes,
    front,
    halfWidth: W / 2,
    start: { position: new THREE.Vector3(0, 0, front - 1.3), yaw: 0, pitch: 0.02 },
    constrain(p) {
      p.x = Math.max(-WALK, Math.min(WALK, p.x));
      p.z = Math.max(back + 3.2, Math.min(front - 0.6, p.z));
      return p;
    },
    route: () => [],
    highlight(mesh, amount) {
      mesh.material.color.setScalar(1 + amount * 0.25);
    },
    update(t) {
      if (reduced) return;
      for (const step of updates) step(t);
    },
  };
}
