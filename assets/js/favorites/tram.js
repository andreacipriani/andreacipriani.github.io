// The old Milano tram, a "Ventotto" from 1928: it waits in the square and at the stop of each city, and the ride is in one.
// It is 9 metres long, runs towards +x and has its doors on the right (+z).
import * as THREE from "./three.min.js";
import { Batch } from "./batch.js";
import { canvasTexture, fitText, glow, seeded, wood } from "./textures.js";

const L = 9;
const HALF = 1.15;
const FLOOR = 0.62;
const SILL = 1.55;
const TOP = 2.5;
const ROOF = 2.86;
const OCHRE = "#e0a020";
const CREAM = "#f0e3c0";
const DARK = "#1b1c20";
const WOOD = "#9a5f2e";

export const TRAM = { length: L, doorX: 3.3, floor: FLOOR };

let shared;
function materials() {
  if (shared) return shared;
  shared = {
    paint: new THREE.MeshStandardMaterial({ roughness: 0.42 }),
    timber: new THREE.MeshStandardMaterial({ map: wood("#c9966a", "#5c3014", 4), roughness: 0.55 }),
    lamp: new THREE.MeshBasicMaterial({ toneMapped: false }),
    glass: new THREE.MeshStandardMaterial({ color: "#a9c4e8", transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }),
    halo: new THREE.SpriteMaterial({ map: glow("rgba(255,214,150,.5)"), blending: THREE.AdditiveBlending, depthWrite: false }),
  };
  return shared;
}

function board(text, w, h) {
  const map = canvasTexture(w, h, (g) => {
    g.fillStyle = "#10110f";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff0c2";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const t = fitText(g, text.toUpperCase(), "700 $px 'Roboto Slab', Georgia, serif", w - 24, h, Math.round(h * 0.72), 12);
    g.fillText(t.lines[0], w / 2, h / 2 + h * 0.04);
  });
  return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.8 });
}

// Returns { group, lights, pick }; `pick` is what to click on to get in.
export function buildTram({ sign, aboard = false }) {
  const mats = materials();
  const group = new THREE.Group();
  const paint = new Batch();
  const timber = new Batch();
  const lamp = new Batch();
  const glass = new Batch();

  // The outline from above, clockwise from the back; each edge is a panel with a window over it.
  const end = L / 2;
  const cut = end - 0.55;
  const bays = 6;
  const bay = (2 * cut) / bays;
  const outline = [[-end, 0.6], ...Array.from({ length: bays + 1 }, (_, i) => [-cut + i * bay, HALF]), [end, 0.6], [end, -0.6]];
  for (let i = bays; i >= 0; i--) outline.push([-cut + i * bay, -HALF]);
  outline.push([-end, -0.6]);
  const doorEdge = bays; // the last bay on the right

  outline.forEach(([x0, z0], i) => {
    const [x1, z1] = outline[(i + 1) % outline.length];
    const w = Math.hypot(x1 - x0, z1 - z0);
    const ry = Math.atan2(-(z1 - z0), x1 - x0);
    const at = (batch, height, depth, tint, y, off = 0) => {
      const n = [Math.sin(ry) * off, Math.cos(ry) * off];
      batch.box(w, height, depth, tint, (x0 + x1) / 2 + n[0], y, (z0 + z1) / 2 + n[1], { ry });
    };
    paint.box(0.09, TOP - FLOOR + 0.3, 0.09, CREAM, x0, (TOP + FLOOR + 0.3) / 2, z0, { ry });
    if (i === doorEdge) {
      // Folded open, with a step.
      paint.box(w, 0.05, 0.4, DARK, (x0 + x1) / 2, 0.34, HALF + 0.12);
      for (const s of [-1, 1]) paint.box(0.05, 1.8, 0.32, OCHRE, (x0 + x1) / 2 + s * (w / 2 - 0.08), FLOOR + 0.95, HALF - 0.15);
      lamp.box(w - 0.3, 0.03, 0.05, "#ffe2a8", (x0 + x1) / 2, TOP - 0.04, HALF - 0.1);
    } else {
      at(paint, SILL - FLOOR + 0.16, 0.05, OCHRE, (SILL + FLOOR - 0.16) / 2, 0.03);
      at(timber, SILL - FLOOR, 0.04, "#ffffff", (SILL + FLOOR) / 2, -0.03);
      at(paint, 0.05, 0.12, CREAM, SILL, 0);
      at(paint, 0.05, 0.075, "#8a3b1c", 1.02, 0.03);
      at(glass, TOP - SILL, 0.01, "#ffffff", (TOP + SILL) / 2);
      at(paint, 0.05, 0.07, CREAM, 2.18);
    }
    at(paint, ROOF - TOP, 0.07, CREAM, (ROOF + TOP) / 2, 0.02);
    at(timber, ROOF - TOP, 0.04, "#ffffff", (ROOF + TOP) / 2, -0.05);
  });

  // Floor, ceiling and roof, with the raised lantern along the middle.
  timber.box(2 * cut, 0.06, 2 * HALF - 0.05, "#8a7460", 0, FLOOR - 0.03, 0);
  for (const s of [-1, 1]) {
    timber.box(0.55, 0.06, 1.55, "#8a7460", s * (cut + 0.27), FLOOR - 0.03, 0);
    paint.box(0.62, 0.07, 1.7, "#b9b4a6", s * (cut + 0.25), ROOF + 0.02, 0);
  }
  paint.box(2 * cut + 0.1, 0.06, 2 * HALF - 0.04, "#efe4c8", 0, ROOF - 0.02, 0);
  paint.box(2 * cut + 0.16, 0.07, 2 * HALF + 0.16, "#b9b4a6", 0, ROOF + 0.045, 0);
  paint.box(2 * cut - 0.7, 0.26, 1.15, "#d8cba4", 0, ROOF + 0.2, 0);
  paint.box(2 * cut - 0.5, 0.05, 1.4, "#a8a498", 0, ROOF + 0.35, 0);
  // The pantograph.
  for (const s of [-1, 1]) {
    paint.box(1.05, 0.04, 0.04, DARK, s * 0.42, ROOF + 0.72, s * 0.3, { rz: 0.75 });
    paint.box(1.05, 0.04, 0.04, DARK, s * 0.42, ROOF + 0.72, -s * 0.3, { rz: -0.75 });
  }
  paint.box(0.08, 0.05, 1.5, DARK, 0, ROOF + 1.12, 0);

  // Underneath.
  paint.box(2 * cut, 0.2, 1.7, DARK, 0, 0.42, 0);
  for (const x of [-2.9, -1.7, 1.7, 2.9])
    for (const z of [-0.72, 0.72]) paint.add(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 18), "#3a3b40", x, 0.28, z, { rx: Math.PI / 2 });
  for (const s of [-1, 1]) paint.box(0.18, 0.16, 1.3, "#7c2418", s * (end + 0.08), 0.5, 0);
  // Headlights.
  for (const s of [-1, 1]) {
    paint.add(new THREE.CylinderGeometry(0.17, 0.15, 0.12, 20), "#caa75a", s * (end + 0.07), 1.12, 0, { rz: (-s * Math.PI) / 2 });
    lamp.add(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 20), s > 0 ? "#fff3cf" : "#c22a1c", s * (end + 0.135), 1.12, 0, { rz: Math.PI / 2 });
  }

  // Benches of slats along both sides, straps, and frosted lamps.
  for (const s of [-1, 1]) {
    const from = -cut + 0.1;
    const to = s > 0 ? cut - bay - 0.15 : cut - 0.5;
    const w = to - from;
    const x = (from + to) / 2;
    for (let k = 0; k < 4; k++) timber.box(w, 0.035, 0.085, "#ffffff", x, FLOOR + 0.45, s * (HALF - 0.14 - k * 0.1));
    for (let k = 0; k < 3; k++) timber.box(w, 0.09, 0.03, "#ffffff", x, FLOOR + 0.58 + k * 0.12, s * (HALF - 0.085 + k * 0.008));
    timber.box(w, 0.42, 0.04, WOOD, x, FLOOR + 0.21, s * (HALF - 0.42));
    for (const e of [from, to]) paint.add(new THREE.CylinderGeometry(0.018, 0.018, TOP - FLOOR + 0.3, 8), "#d6ab52", e, (TOP + FLOOR + 0.3) / 2, s * (HALF - 0.5));
    paint.add(new THREE.CylinderGeometry(0.016, 0.016, w, 8), "#d6ab52", x, 2.42, s * 0.55, { rz: Math.PI / 2 });
    for (let k = 1; k < 9; k++) {
      const sx = from + (w * k) / 9;
      paint.box(0.02, 0.22, 0.004, "#5a3018", sx, 2.31, s * 0.55);
      paint.add(new THREE.TorusGeometry(0.06, 0.011, 6, 14), CREAM, sx, 2.15, s * 0.55, { ry: Math.PI / 2 });
    }
  }
  // The driver's stand.
  paint.box(0.3, 1.0, 0.34, "#2c3a34", end - 0.35, FLOOR + 0.5, -0.25);
  paint.add(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 20), "#d6ab52", end - 0.35, FLOOR + 1.03, -0.25);
  paint.box(0.26, 0.03, 0.03, "#d6ab52", end - 0.42, FLOOR + 1.08, -0.25, { ry: 0.6 });
  for (const x of [-2.7, -0.9, 0.9, 2.7]) {
    paint.add(new THREE.CylinderGeometry(0.075, 0.1, 0.07, 14), "#d6ab52", x, ROOF - 0.08, 0);
    lamp.add(new THREE.SphereGeometry(0.095, 14, 10), "#ffe7b8", x, ROOF - 0.17, 0);
    const s = new THREE.Sprite(mats.halo);
    s.position.set(x, ROOF - 0.17, 0);
    s.scale.setScalar(aboard ? 0.6 : 1.1);
    group.add(s);
  }

  paint.mesh(mats.paint, group);
  timber.mesh(mats.timber, group);
  lamp.mesh(mats.lamp, group);
  glass.mesh(mats.glass, group);

  const plate = (mat, w, h, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    group.add(m);
  };
  const where = board(sign, 512, 96);
  plate(where, 1.1, 0.21, end + 0.065, ROOF - 0.18, 0, Math.PI / 2);
  plate(where, 1.5, 0.28, -0.3, ROOF - 0.18, HALF + 0.066, 0);
  const number = board("1", 96, 96);
  plate(number, 0.3, 0.3, end + 0.061, 1.42, 0, Math.PI / 2);

  const lights = [-1.8, 1.8].map((x) => {
    const l = new THREE.PointLight("#ffd193", aboard ? 5 : 7, 5.5, 1.6);
    l.position.set(x, 2.35, 0);
    group.add(l);
    return l;
  });
  const pick = new THREE.Mesh(new THREE.BoxGeometry(L + 0.2, 3.1, 2 * HALF + 0.2));
  pick.position.y = 1.6;
  pick.visible = false;
  group.add(pick);
  return { group, lights, pick };
}

// The ride: the inside of the tram, with the lights of the city going by.
export function buildCabin({ reduced }) {
  const group = new THREE.Group();
  const { group: tram, lights } = buildTram({ sign: "Piazza", aboard: true });
  group.add(tram);
  const rand = seeded(28);
  const passing = [];
  const SPAN = 90;
  for (let i = 0; i < 150; i++) {
    const s = i % 2 ? 1 : -1;
    const lampPost = i % 10 < 2;
    passing.push({
      x: rand() * SPAN,
      y: lampPost ? 3.1 : 0.7 + Math.floor(rand() * 4) * 1.7,
      z: s * (lampPost ? 3 : 5.5 + rand() * 1.5),
      w: lampPost ? 0.26 : 0.75 + rand() * 0.5,
      h: lampPost ? 0.26 : 1.15,
      color: lampPost ? "#fff0cc" : ["#e89a3c", "#c46a24", "#f0b860", "#5a7fc4", "#a8385c", "#2f8a7e"][Math.floor(Math.pow(rand(), 1.6) * 6)],
    });
  }
  // A lit window: brighter at the top, with bars and a curtain.
  const pane = canvasTexture(96, 128, (g, w, h) => {
    const c = g.createLinearGradient(0, 0, 0, h);
    c.addColorStop(0, "#ffffff");
    c.addColorStop(1, "#6a5a50");
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(40,16,8,.4)";
    g.fillRect(0, 0, 22, h);
    g.fillRect(w - 22, 0, 22, h);
    g.fillStyle = "#0b0d18";
    g.fillRect(w / 2 - 3, 0, 6, h);
    g.fillRect(0, h * 0.36, w, 5);
    g.strokeStyle = "#0b0d18";
    g.lineWidth = 10;
    g.strokeRect(0, 0, w, h);
  });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.02), new THREE.MeshBasicMaterial({ map: pane }), passing.length);
  mesh.frustumCulled = false;
  const tint = new THREE.Color();
  passing.forEach((p, i) => mesh.setColorAt(i, tint.set(p.color)));
  group.add(mesh);
  // Dark houses behind the windows.
  const walls = new Batch();
  for (const s of [-1, 1]) walls.plane(SPAN, 14, "#0b1022", 0, 5, s * 7.4, { ry: s > 0 ? Math.PI : 0 });
  walls.plane(SPAN, 15, "#090b14", 0, 0, 0, { rx: -Math.PI / 2 });
  walls.mesh(new THREE.MeshBasicMaterial(), group);

  const m = new THREE.Matrix4();
  let gone = 0;
  const place = (stretch) => {
    passing.forEach((p, i) => {
      const x = ((((p.x - gone) % SPAN) + SPAN) % SPAN) - SPAN / 2;
      mesh.setMatrixAt(i, m.makeScale(p.w * stretch, p.h, 1).setPosition(x, p.y, p.z));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place(1);
  return {
    group,
    lights,
    seat: { x: -2.9, y: FLOOR + 1.42, z: 0.12, yaw: -Math.PI / 2 - 0.06, pitch: -0.03 },
    // How fast it goes, in metres per second.
    update(speed, dt) {
      if (reduced || !speed) return;
      gone += speed * dt;
      place(1 + speed * 0.05);
    },
  };
}
