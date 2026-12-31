// The square at /world/: a small Italian piazza at night. The library is on the left, the video store on the right and
// the gallery at the far end; a tram comes out of an arch between them, and the open side looks over the hills, with a
// gate to the garden of poems. Sizes are in metres, and the middle is the origin.
import * as THREE from "./three.min.js";
import { buildTram, TRAM } from "./tram.js";
import { seeded, canvasTexture, fitText, glow } from "./textures.js";

const X = 11; // the fronts of the library and of the video store are at -X and X
const NORTH = -11; // the front of the gallery
const SOUTH = 13; // the parapet
export const WALL = 0.5; // how deep the doorways are
const RAILS = -8.2; // where the tram crosses, in front of the gallery
const NOSE = -5.1; // the front of the tram
const DISPLAY = "'Arial Black', 'Archivo Black', Impact, Roboto, sans-serif";
const SERIF = "'Roboto Slab', Georgia, serif";

// Each building has a frame of its own: x along the front, z out into the square.
export const PLACES = {
  library: { label: "Library", door: { w: 2.4, h: 3.7 }, at: [-X, 0], turn: Math.PI / 2 },
  videostore: { label: "Video store", door: { w: 2.2, h: 2.95 }, at: [X, 0], turn: -Math.PI / 2 },
  gallery: { label: "Quotes gallery", door: { w: 2.8, h: 3.9 }, at: [0, NORTH], turn: 0 },
  garden: { label: "Garden of poems", door: { w: 2.6, h: 2.6 }, at: [0, SOUTH], turn: Math.PI },
};

export const SQUARE = {
  minX: -X + 1.3,
  maxX: X - 1.3,
  minZ: NORTH + 1.3,
  maxZ: SOUTH - 0.9,
  fountain: { x: 0, z: 1, r: 2.75 },
  // The corner the tram takes up, where you wait for it and where it leaves you.
  tram: { x: NOSE + 0.65, z: RAILS + 1.7 },
  stop: { x: NOSE - TRAM.length / 2 + TRAM.doorX, z: RAILS + 2.1, yaw: 0 },
  off: { x: NOSE - 0.6, z: RAILS + 2.6, yaw: -2.75, pitch: 0.05 },
  start: { x: 1.5, z: 11.4, yaw: 0.06, pitch: 0.1 },
};

// `scene` is the group the square is in, `backdrop` the scene itself. The sky has a group of its own, as it is also over the
// streets.
export function buildPiazza({ scene, sky: heavens, backdrop, coarse, reduced, counts }) {
  const rand = seeded(1861);
  const portals = [];
  const lights = [];
  const add = (geo, mat, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const plane = (w, h) => new THREE.PlaneGeometry(w, h);
  const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
  const lit = (map, amount, extra) => std("#ffffff", { map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: amount, ...extra });
  const additive = (map, extra) =>
    new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...extra });
  const light = (color, intensity, distance, x, y, z, parent = scene) => {
    const l = new THREE.PointLight(color, intensity, distance, 1.6);
    l.position.set(x, y, z);
    parent.add(l);
    lights.push(l);
    return l;
  };
  const portal = (mesh, place) => {
    mesh.userData.place = place;
    portals.push(mesh);
    return mesh;
  };

  const sides = {};
  for (const [key, { at, turn }] of Object.entries(PLACES)) {
    const side = (sides[key] = new THREE.Group());
    side.position.set(at[0], 0, at[1]);
    side.rotation.y = turn;
    scene.add(side);
    side.updateMatrixWorld(true);
  }

  // Sky ----------------------------------------------------------------------------------------------------------------
  const sky = canvasTexture(1024, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#050a20");
    grad.addColorStop(0.3, "#0c1a42");
    grad.addColorStop(0.44, "#22386f");
    grad.addColorStop(0.5, "#4a5a90");
    grad.addColorStop(0.52, "#0a1228");
    grad.addColorStop(1, "#0a1228");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  backdrop.background = sky;

  const starCount = 1100;
  const stars = new Float32Array(starCount * 3);
  const tones = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = rand() * Math.PI * 2;
    const up = 0.07 + rand() * 0.93;
    const r = Math.sqrt(1 - up * up);
    stars.set([Math.cos(a) * r * 95, up * 95, Math.sin(a) * r * 95], i * 3);
    const b = 0.25 + Math.pow(rand(), 3) * 0.75;
    tones.set([b, b * 0.97, b * (0.85 + rand() * 0.15)], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(stars, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(tones, 3));
  heavens.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        map: glow("rgba(255,255,255,1)"),
        size: coarse ? 5 : 6,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      })
    )
  );

  const moonAt = new THREE.Vector3(-0.3, 0.5, -0.92).normalize().multiplyScalar(90);
  const sprite = (map, size, at, extra) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, ...extra }));
    s.position.copy(at);
    s.scale.setScalar(size);
    heavens.add(s);
    return s;
  };
  sprite(glow("rgba(190,205,255,.5)"), 58, moonAt, { blending: THREE.AdditiveBlending });
  sprite(
    canvasTexture(256, 256, (g) => {
      g.beginPath();
      g.arc(128, 128, 122, 0, 7);
      g.fillStyle = "#fffaea";
      g.fill();
      g.clip();
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(150,150,170,${0.08 + rand() * 0.14})`;
        g.beginPath();
        g.ellipse(40 + rand() * 170, 40 + rand() * 170, 8 + rand() * 34, 6 + rand() * 24, rand() * 3, 0, 7);
        g.fill();
      }
    }),
    8.5,
    moonAt.clone().multiplyScalar(0.99),
    { toneMapped: false }
  );

  // Hills all around, with cypresses and the lights of a town far away.
  const hills = canvasTexture(4096, 512, (g, w, h) => {
    const ridge = (base, tall, color, seed) => {
      const r = seeded(seed);
      const waves = Array.from({ length: 5 }, (_, k) => [(k + 1) * (1 + Math.floor(r() * 2)), r() * 7, tall / (k + 1.4)]);
      const y = (x) => base - waves.reduce((sum, [n, p, a]) => sum + Math.sin((x / w) * Math.PI * 2 * n + p) * a, 0);
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y(x));
      g.lineTo(w, h);
      g.fill();
      return y;
    };
    ridge(230, 44, "#1b2a55", 3);
    const mid = ridge(290, 36, "#121d3f", 8);
    for (let i = 0; i < 170; i++) {
      // Three villages, in the view from the parapet.
      const x = [170, 520, 3780][i % 3] + (rand() + rand() + rand() - 1.5) * 95;
      const y = mid(x) + 4 + rand() * 36;
      g.fillStyle = rand() > 0.3 ? "#ffc978" : "#ffe9c4";
      g.fillRect(x, y, 2.5, 2.5);
    }
    const near = ridge(360, 30, "#0a1228", 5);
    for (let i = 0; i < 70; i++) {
      const x = rand() * w;
      const s = 40 + rand() * 60;
      g.beginPath();
      g.ellipse(x, near(x) - s * 0.35, s * 0.11, s * 0.6, 0, 0, 7);
      g.fill();
    }
  });
  const ring = add(
    new THREE.CylinderGeometry(80, 80, 30, 64, 1, true),
    new THREE.MeshBasicMaterial({ map: hills, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }),
    0,
    2,
    0
  );
  ring.renderOrder = -1;

  // Ground -------------------------------------------------------------------------------------------------------------
  // Sampietrini, laid in fans.
  const cobbles = (relief) => {
    const r = seeded(12);
    return canvasTexture(
      1024,
      1024,
      (g, w) => {
        g.fillStyle = relief ? "#000" : "#15151c";
        g.fillRect(0, 0, w, w);
        const n = 28;
        const s = w / n;
        for (let y = 0; y < n; y++)
          for (let x = -1; x <= n; x++) {
            const wave = Math.abs(((((x + 0.5) / n) * 4) % 2) - 1);
            const cy = (y + 0.5 + wave * 3.2) * s;
            const cx = (x + 0.5 + (y % 2) * 0.5) * s;
            const tone = seeded(y * 97 + ((x + n) % n))();
            for (const oy of [0, -w]) {
              g.save();
              g.translate(cx, cy + oy);
              g.rotate((tone - 0.5) * 0.25);
              const a = s * (0.43 + tone * 0.03);
              g.fillStyle = relief ? `hsl(0 0% ${70 + tone * 30}%)` : `hsl(${225 + tone * 30} ${6 + tone * 7}% ${25 + ((tone * 13) % 1) * 15}%)`;
              g.beginPath();
              g.roundRect(-a, -a, a * 2, a * 2, s * 0.17);
              g.fill();
              g.restore();
            }
          }
        for (let i = 0; i < 7000; i++) {
          g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.14)";
          g.fillRect(r() * w, r() * w, 2, 2);
        }
      },
      { repeat: [7, 7], srgb: !relief }
    );
  };
  // It has rained: the stones shine under the lamps.
  const ground = add(
    plane(2 * X + 1, SOUTH - NORTH + 1),
    std("#ffffff", { map: cobbles(false), bumpMap: cobbles(true), bumpScale: 2.2, roughness: 0.4, metalness: 0.08 }),
    0,
    0,
    (SOUTH + NORTH) / 2
  );
  ground.rotation.x = -Math.PI / 2;
  const stone = std("#b9ae9d", { roughness: 0.7 });
  const paleStone = std("#d8cdb8", { roughness: 0.75 });
  // Travertine strips from door to door, around the fountain.
  const strip = (w, d, x, z) => (add(plane(w, d), std("#8d8478", { roughness: 0.45 }), x, 0.006, z).rotation.x = -Math.PI / 2);
  const F = SQUARE.fountain;
  for (const s of [-1, 1]) {
    strip(X - 2.6, 0.32, s * (X + 2.6) * 0.5, 0 - 1.3);
    strip(X - 2.6, 0.32, s * (X + 2.6) * 0.5, 0 + 1.3);
    strip(0.32, Math.abs(NORTH) - 1.4, s * 1.5, (NORTH - 1.4) / 2);
  }
  add(new THREE.CylinderGeometry(2.75, 2.75, 0.02, 48), std("#8d8478", { roughness: 0.5 }), F.x, 0.004, F.z);

  // Houses -------------------------------------------------------------------------------------------------------------
  const shutters = [];
  const sills = [];
  const PLASTER = ["#c4713f", "#cf9a52", "#b25a45", "#d3b27a", "#a87a5e", "#c98a63"];
  const SHUTTER = ["#1f4a3b", "#274a63", "#4b3a2a", "#2f5a46"];

  // The front of a building, with an opening at the bottom; an arch, if it has one, starts at `spring`.
  function front(w, h, hole, mat, x, parent, z = 0) {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    if (hole) {
      const l = (hole.x || 0) - hole.w / 2;
      const r = l + hole.w;
      shape.lineTo(l, 0);
      if (hole.spring) {
        shape.lineTo(l, hole.spring);
        for (let i = 1; i <= 20; i++) {
          const a = Math.PI - (i / 20) * Math.PI;
          shape.lineTo((l + r) / 2 + (Math.cos(a) * hole.w) / 2, hole.spring + Math.sin(a) * (hole.h - hole.spring));
        }
      } else {
        shape.lineTo(l, hole.h);
        shape.lineTo(r, hole.h);
      }
      shape.lineTo(r, 0);
    }
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, h);
    shape.lineTo(-w / 2, h);
    const geo = new THREE.ShapeGeometry(shape);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h);
    return add(geo, mat, x, 0, z, parent);
  }

  // The thickness of the wall, seen as you walk through it. It starts just behind the front: on the same plane they flicker.
  function doorway(parent, { w, h }, mat, floorMat) {
    for (const s of [-1, 1]) add(box(0.12, h, WALL + 0.02), mat, s * (w / 2 + 0.06), h / 2, -WALL / 2 - 0.04, parent);
    add(box(w + 0.24, 0.12, WALL + 0.02), mat, 0, h + 0.06, -WALL / 2 - 0.04, parent);
    add(box(w, 0.03, WALL + 0.12), floorMat, 0, -0.002, -WALL / 2, parent);
  }

  function houseSkin(w, h, { ground = 3.5, plaster, shop = false }) {
    const M = 56;
    const windows = [];
    const floors = Math.floor((h - ground - 0.5) / 3);
    const cols = Math.max(1, Math.round(w / 2.3));
    for (let f = 0; f < floors; f++)
      for (let c = 0; c < cols; c++)
        windows.push({ x: ((c + 0.5) / cols - 0.5) * w, y: ground + 0.75 + f * 3, lit: rand() > 0.62, shut: rand() > 0.72, tone: rand() });
    const day = canvasTexture(Math.round(w * M), Math.round(h * M), (g, W, H) => {
      g.fillStyle = plaster;
      g.fillRect(0, 0, W, H);
      // Old plaster: stains, patches, damp near the ground.
      for (let i = 0; i < 60; i++) {
        const x = rand() * W;
        const y = rand() * H;
        const r = 20 + rand() * 110;
        const c = g.createRadialGradient(x, y, 0, x, y, r);
        c.addColorStop(0, i % 2 ? "rgba(255,235,200,.13)" : "rgba(50,25,20,.17)");
        c.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = c;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const damp = g.createLinearGradient(0, H - 1.6 * M, 0, H);
      damp.addColorStop(0, "rgba(40,30,30,0)");
      damp.addColorStop(1, "rgba(40,30,30,.55)");
      g.fillStyle = damp;
      g.fillRect(0, H - 1.6 * M, W, 1.6 * M);
      g.fillStyle = "rgba(235,220,190,.5)";
      g.fillRect(0, H - (ground + 0.12) * M, W, 0.12 * M);
      for (const o of windows) {
        const x = W / 2 + o.x * M;
        const y = H - o.y * M;
        g.fillStyle = "rgba(240,228,205,.75)";
        g.fillRect(x - 0.62 * M, y - 1.72 * M, 1.24 * M, 1.8 * M);
        g.fillStyle = "#10131f";
        g.fillRect(x - 0.48 * M, y - 1.6 * M, 0.96 * M, 1.6 * M);
        g.fillStyle = "#cfc4ae";
        g.fillRect(x - 0.025 * M, y - 1.6 * M, 0.05 * M, 1.6 * M);
        g.fillRect(x - 0.48 * M, y - 1.05 * M, 0.96 * M, 0.04 * M);
      }
      if (shop) return;
      // At street level: a wooden door and a closed shop.
      const doorX = W * (0.22 + rand() * 0.12);
      g.fillStyle = "rgba(240,228,205,.7)";
      g.fillRect(doorX - 0.75 * M, H - 2.75 * M, 1.5 * M, 2.75 * M);
      g.fillStyle = "#3a2417";
      g.fillRect(doorX - 0.6 * M, H - 2.6 * M, 1.2 * M, 2.6 * M);
      g.strokeStyle = "rgba(0,0,0,.5)";
      g.lineWidth = 3;
      for (const dx of [-0.5, 0.05]) for (const dy of [2.45, 1.25]) g.strokeRect(doorX + dx * M, H - dy * M, 0.45 * M, 1.05 * M);
      if (w > 4) {
        const sx = W * 0.7;
        g.fillStyle = "#6d6a68";
        g.fillRect(sx - 1.1 * M, H - 2.7 * M, 2.2 * M, 2.7 * M);
        g.fillStyle = "rgba(0,0,0,.3)";
        for (let y = 0; y < 2.7; y += 0.14) g.fillRect(sx - 1.1 * M, H - y * M, 2.2 * M, 0.04 * M);
      }
    });
    const night = canvasTexture(Math.round((w * M) / 2), Math.round((h * M) / 2), (g, W, H) => {
      const m = M / 2;
      g.fillStyle = "#000";
      g.fillRect(0, 0, W, H);
      for (const o of windows) {
        if (!o.lit || o.shut) continue;
        const x = W / 2 + o.x * m;
        const y = H - o.y * m;
        const c = g.createLinearGradient(0, y - 1.6 * m, 0, y);
        c.addColorStop(0, o.tone > 0.8 ? "#9fc4ff" : "#ffc873");
        c.addColorStop(1, o.tone > 0.8 ? "#4a6cb8" : "#c9782c");
        g.fillStyle = c;
        g.fillRect(x - 0.46 * m, y - 1.58 * m, 0.92 * m, 1.56 * m);
        g.fillStyle = "rgba(60,25,5,.6)";
        g.fillRect(x - 0.03 * m, y - 1.6 * m, 0.06 * m, 1.6 * m);
        g.fillRect(x - 0.48 * m, y - 1.05 * m, 0.96 * m, 0.05 * m);
        if (o.tone < 0.4) {
          // Curtains
          g.fillStyle = "rgba(120,60,30,.45)";
          g.fillRect(x - 0.46 * m, y - 1.58 * m, 0.24 * m, 1.56 * m);
          g.fillRect(x + 0.22 * m, y - 1.58 * m, 0.24 * m, 1.56 * m);
        }
      }
    });
    return { windows, mat: std("#ffffff", { map: day, emissiveMap: night, emissive: "#ffffff", emissiveIntensity: 0.95 }) };
  }

  function dress(side, x0, windows) {
    const shade = SHUTTER[Math.floor(rand() * SHUTTER.length)];
    const place = (list, x, y, z, w, h, d, turn, color) => {
      const m = new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeScale(w, h, d));
      m.setPosition(x, y, z);
      list.push({ m: m.premultiply(side.matrixWorld), color });
    };
    for (const o of windows) {
      const x = x0 + o.x;
      place(sills, x, o.y - 0.05, 0.1, 1.34, 0.09, 0.24, 0, "#d9ccb2");
      for (const s of [-1, 1])
        if (o.shut) place(shutters, x + s * 0.245, o.y + 0.8, 0.05, 0.47, 1.6, 0.05, 0, shade);
        else place(shutters, x + s * 0.76, o.y + 0.8, 0.1, 0.47, 1.6, 0.05, s * -0.22 - s * rand() * 0.25, shade);
    }
  }

  const roofMat = std("#6b3626", { roughness: 0.95 });
  const eaves = std("#3a2a22");
  const ROOF = { deep: 4, rise: 1.15 };
  const triangle = new THREE.Shape();
  triangle.moveTo(-ROOF.deep / 2, 0);
  triangle.lineTo(ROOF.deep / 2, 0);
  triangle.lineTo(0, ROOF.rise);
  const gableEnd = new THREE.ShapeGeometry(triangle);
  function house(side, x, w, h, options) {
    const { windows, mat } = houseSkin(w, h, options);
    const mesh = front(w, h, options.hole, mat, x, side);
    // The upper floors have a body behind the front; lower down it would stick into the rooms.
    const wall = std(options.plaster);
    add(box(w - 0.02, h - 5.2, ROOF.deep - 0.02), [wall, wall, wall, wall, wall, wall], x, (h + 5.2) / 2, -ROOF.deep / 2 - 0.01, side);
    add(box(w + 0.1, 0.14, 0.5), eaves, x, h + 0.02, 0.2, side);
    const tilt = Math.atan2(ROOF.rise, ROOF.deep / 2);
    const run = Math.hypot(ROOF.rise, ROOF.deep / 2) + 0.55;
    for (const s of [-1, 1]) {
      const m = add(box(w + 0.12, 0.13, run), roofMat, x, h + ROOF.rise / 2 - 0.06, -ROOF.deep / 2 + s * (ROOF.deep / 4 + 0.2), side);
      m.rotation.x = s * tilt;
      const end = add(gableEnd, wall, x + s * (w / 2 - 0.01), h, -ROOF.deep / 2, side);
      end.rotation.y = (s * Math.PI) / 2;
    }
    dress(side, x, windows);
    return mesh;
  }

  // Left side. Its x runs from the parapet (-13) to the gallery (11).
  const west = sides.library;
  house(west, -9.2, 7.6, 9.4, { plaster: PLASTER[1] });
  // The tram goes through under these two houses.
  const arch = { w: 3.3, h: 4.35, spring: 2.7 };
  house(west, 8.2, 5.6, 10.8, { plaster: PLASTER[2], ground: 4.7, shop: true, hole: arch });
  // Right side, the other way around.
  const east = sides.videostore;
  house(east, 9.3, 7.4, 10.4, { plaster: PLASTER[0] });
  house(east, -8.3, 5.4, 9.2, { plaster: PLASTER[3], ground: 4.7, shop: true, hole: { ...arch, x: 0.1 } });
  const north = sides.gallery;
  house(north, -9.2, 3.6, 11.4, { plaster: PLASTER[4] });
  house(north, 9.2, 3.6, 10.2, { plaster: PLASTER[5] });

  // The tram --------------------------------------------------------------------------------------------------------------
  const vault = std("#5b4a42", { side: THREE.BackSide });
  const quoin = std("#cbbd9f", { roughness: 0.75 });
  for (const s of [-1, 1]) {
    const deep = 9;
    const x = s * (X + deep / 2);
    const tube = add(new THREE.CylinderGeometry(1.66, 1.66, deep, 28, 1, true), vault, x, arch.spring, RAILS);
    tube.rotation.z = Math.PI / 2;
    for (const e of [-1, 1]) add(box(deep, arch.spring, 0.1), std("#5b4a42"), x, arch.spring / 2, RAILS + e * 1.71);
    add(plane(3.6, 4.6), new THREE.MeshBasicMaterial({ color: "#05060c" }), s * (X + deep), 2.2, RAILS).rotation.y = (-s * Math.PI) / 2;
    const bed = add(plane(deep, 3.4), std("#26262c"), x, 0.012, RAILS);
    bed.rotation.x = -Math.PI / 2;
    // Stones around the opening.
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      const m = add(box(0.1, 0.33, 0.4), quoin, s * (X - 0.03), arch.spring + Math.sin(a) * 1.83, RAILS + Math.cos(a) * 1.83);
      m.rotation.x = Math.PI / 2 - a;
    }
    for (const e of [-1, 1]) for (let k = 0; k < 6; k++) add(box(0.1, 0.42, k % 2 ? 0.34 : 0.46), quoin, s * (X - 0.03), 0.23 + k * 0.45, RAILS + e * 1.84);
  }
  light("#ffb468", 9, 8, -X - 1.2, 3.7, RAILS + 1.2);
  light("#ffb468", 9, 8, X + 1.6, 3.6, RAILS);
  const rail = std("#a9aeb6", { roughness: 0.25, metalness: 0.7 });
  for (const s of [-1, 1]) add(box(2 * X + 18, 0.02, 0.07), rail, 0, 0.008, RAILS + s * 0.72);
  add(box(2 * X + 18, 0.015, 0.015), std("#0b0b10"), 0, 4.05, RAILS);

  const tram = buildTram({ sign: "Spots" });
  tram.group.position.set(NOSE - TRAM.length / 2, 0, RAILS);
  scene.add(tram.group);
  portal(tram.pick, "tram");
  lights.push(...tram.lights);

  // Its stop.
  const fermata = canvasTexture(256, 340, (g, w, h) => {
    g.fillStyle = "#f0a01e";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1a130a";
    g.fillRect(0, 0, w, 76);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "700 42px Roboto, Arial, sans-serif";
    g.fillStyle = "#f0a01e";
    g.fillText("FERMATA", w / 2, 41);
    g.fillStyle = "#1a130a";
    g.font = `700 126px ${SERIF}`;
    g.fillText("1", w / 2, 158);
    g.font = "700 34px Roboto, Arial, sans-serif";
    g.fillText("MILANO", w / 2, 256);
    g.fillText("NEW YORK", w / 2, 300);
  });
  const stopMat = lit(fermata, 0.5, { side: THREE.DoubleSide });
  add(new THREE.CylinderGeometry(0.035, 0.045, 2.9, 10), std("#14161a", { roughness: 0.45, metalness: 0.5 }), -4.75, 1.45, RAILS + 2);
  portal(add(plane(0.62, 0.82), stopMat, -4.4, 2.42, RAILS + 2), "tram");

  // The library ----------------------------------------------------------------------------------------------------------
  const LW = 10.8;
  const LH = 7.4;
  const travertine = (dark) =>
    canvasTexture(1024, 700, (g, w, h) => {
      g.fillStyle = dark ? "#000" : "#cdbfa5";
      g.fillRect(0, 0, w, h);
      const m = w / LW;
      if (!dark) {
        for (let i = 0; i < 900; i++) {
          g.fillStyle = rand() > 0.5 ? "rgba(255,250,235,.10)" : "rgba(90,65,40,.10)";
          g.fillRect(rand() * w, rand() * h, 20 + rand() * 120, 1 + rand() * 3);
        }
        g.strokeStyle = "rgba(60,42,28,.4)";
        g.lineWidth = 2;
        const row = 0.55 * m;
        for (let y = h, k = 0; y > 0; y -= row, k++) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(w, y);
          g.stroke();
          for (let x = k % 2 ? 0.7 * m : 0; x < w; x += 1.4 * m) {
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x, y - row);
            g.stroke();
          }
        }
      }
      // A tall arched window on each side, with shelves behind it.
      for (const s of [-1, 1]) {
        const x = w / 2 + s * 3.35 * m;
        const half = 0.72 * m;
        const top = h - 3.4 * m;
        const base = h - 1.15 * m;
        g.save();
        g.beginPath();
        g.moveTo(x - half, base);
        g.lineTo(x - half, top);
        g.arc(x, top, half, Math.PI, 0);
        g.lineTo(x + half, base);
        g.closePath();
        if (!dark) {
          g.lineWidth = 0.22 * m;
          g.strokeStyle = "#efe4cd";
          g.stroke();
        }
        g.clip();
        const c = g.createLinearGradient(0, top - half, 0, base);
        c.addColorStop(0, "#ffd48a");
        c.addColorStop(1, "#b8651f");
        g.fillStyle = c;
        g.fillRect(x - half, top - half, half * 2, base - top + half);
        for (let y = base; y > top - half; y -= 0.42 * m)
          for (let bx = x - half; bx < x + half; bx += 5 + rand() * 6) {
            g.fillStyle = `rgba(${40 + rand() * 60},${18 + rand() * 25},12,.72)`;
            g.fillRect(bx, y - (0.24 + rand() * 0.1) * m, 5, 0.34 * m);
          }
        g.fillStyle = "#2a1a10";
        g.fillRect(x - 3, top - half, 6, 400);
        for (const y of [top, top + 0.75 * m, top + 1.5 * m]) g.fillRect(x - half, y, half * 2, 5);
        g.restore();
      }
    });
  portal(
    front(
      LW,
      LH,
      { w: PLACES.library.door.w, h: PLACES.library.door.h, spring: 2.5 },
      std("#ffffff", { map: travertine(false), emissiveMap: travertine(true), emissive: "#ffffff", emissiveIntensity: 0.75, side: THREE.DoubleSide }),
      0,
      west
    ),
    "library"
  );
  doorway(west, PLACES.library.door, std("#5a3820"), paleStone);
  const shaft = new THREE.CylinderGeometry(0.25, 0.31, 5.0, 20);
  for (const x of [-4.75, -1.95, 1.95, 4.75]) {
    add(box(0.86, 0.32, 0.86), paleStone, x, 0.16, 0.55, west);
    add(new THREE.CylinderGeometry(0.36, 0.38, 0.14, 20), paleStone, x, 0.39, 0.55, west);
    portal(add(shaft, paleStone, x, 2.96, 0.55, west), "library");
    add(new THREE.CylinderGeometry(0.4, 0.27, 0.24, 20), paleStone, x, 5.58, 0.55, west);
    add(box(0.84, 0.16, 0.84), paleStone, x, 5.78, 0.55, west);
  }
  const frieze = canvasTexture(2048, 160, (g, w, h) => {
    g.fillStyle = "#d8cdb8";
    g.fillRect(0, 0, w, h);
    g.font = `700 104px ${SERIF}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const word = [..."BIBLIOTECA"];
    word.forEach((ch, i) => {
      const x = w / 2 + (i - (word.length - 1) / 2) * 128;
      g.fillStyle = "#fff8e6";
      g.fillText(ch, x + 2, h / 2 + 7);
      g.fillStyle = "#4a3726";
      g.fillText(ch, x, h / 2 + 4);
    });
  });
  const friezeMat = lit(frieze, 0.22);
  portal(add(box(LW, 0.84, 1), [paleStone, paleStone, paleStone, paleStone, friezeMat, paleStone], 0, 6.28, 0.5, west), "library");
  add(box(LW + 0.4, 0.16, 1.3), paleStone, 0, 6.78, 0.6, west);
  const gable = new THREE.Shape();
  gable.moveTo(-LW / 2, 0);
  gable.lineTo(LW / 2, 0);
  gable.lineTo(0, 1.75);
  portal(add(new THREE.ShapeGeometry(gable), std("#b8a98e"), 0, 6.86, 0.72, west), "library");
  const slope = Math.atan2(1.75, LW / 2);
  const slopeLen = Math.hypot(1.75, LW / 2) + 0.3;
  for (const s of [-1, 1]) add(box(slopeLen, 0.17, 1.3), paleStone, (s * LW) / 4, 6.86 + 0.95, 0.6, west).rotation.z = -s * slope;
  add(new THREE.TorusGeometry(0.42, 0.06, 8, 28), paleStone, 0, 7.5, 0.74, west);

  // The video store ------------------------------------------------------------------------------------------------------
  const VW = 11.2;
  const glassW = 9.3;
  const glassH = PLACES.videostore.door.h;
  portal(house(east, 0, VW, 11, { plaster: PLASTER[4], ground: 4.7, shop: true, hole: { w: glassW, h: glassH } }), "videostore");
  const frameMat = std("#e6e9f0", { roughness: 0.4 });
  const blue = std("#123c9c", { roughness: 0.5 });
  const doorHalf = PLACES.videostore.door.w / 2;
  for (const s of [-1, 1]) {
    add(box(0.12, glassH, WALL + 0.05), blue, s * (glassW / 2 + 0.05), glassH / 2, -WALL / 2, east);
    const panel = glassW / 2 - doorHalf;
    const cx = s * (doorHalf + panel / 2);
    const glass = std("#a8c8ff", { transparent: true, opacity: 0.09, roughness: 0.05, depthWrite: false });
    add(plane(panel, glassH), glass, cx, glassH / 2, -0.12, east);
    add(box(panel, 0.42, 0.2), blue, cx, 0.21, -0.12, east);
    for (const x of [0, panel / 2, panel]) add(box(0.07, glassH, 0.12), frameMat, s * (doorHalf + x), glassH / 2, -0.12, east);
  }
  add(box(glassW, 0.09, 0.14), frameMat, 0, glassH - 0.04, -0.12, east);
  add(box(glassW, 0.12, WALL), blue, 0, glassH + 0.06, -WALL / 2 - 0.03, east);
  add(box(glassW, 0.03, WALL + 0.12), std("#2a3560"), 0, -0.002, -WALL / 2, east);
  const poster = (text, bg, fg, x, y, tilt) => {
    const map = canvasTexture(256, 340, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = fg;
      g.lineWidth = 8;
      g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = fg;
      g.textAlign = "center";
      g.textBaseline = "middle";
      const t = fitText(g, text, `900 $px ${DISPLAY}`, w - 56, h - 60, 62, 16, 1.1);
      t.lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (t.lines.length - 1) / 2) * t.step));
    });
    add(plane(0.72, 0.95), lit(map, 0.45), x, y, -0.1, east).rotation.z = tilt;
  };
  poster(`${counts.videostore} FAVORITES`, "#ffc91f", "#123c9c", -4.05, 1.25, 0.03);
  poster("OPEN ALL NIGHT", "#c4204a", "#fff3c9", 4.05, 1.25, -0.04);
  // The sign: neon on a dark board, with bulbs running around it.
  const board = std("#0c1026", { roughness: 0.5 });
  portal(add(box(9.7, 1.35, 0.35), board, 0, 3.85, 0.2, east), "videostore");
  const neon = canvasTexture(2048, 272, (g, w, h) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    const write = (text, x, size, color) => {
      g.font = `italic 900 ${size}px Roboto, Arial, sans-serif`;
      g.strokeStyle = g.shadowColor = color;
      g.lineWidth = 9;
      g.shadowBlur = 40;
      g.strokeText(text, x, h / 2 + 8);
      g.shadowBlur = 12;
      g.lineWidth = 3;
      g.strokeStyle = "#fff";
      g.strokeText(text, x, h / 2 + 8);
    };
    write("ANDREA'S", w * 0.3, 186, "#ff3d8b");
    write("VIDEO", w * 0.75, 206, "#35d6ff");
  });
  const neonMat = additive(neon, { fog: false });
  add(plane(9.1, 1.21), neonMat, 0, 3.85, 0.39, east);
  const bulbs = [];
  for (let i = 0; i < 48; i++) bulbs.push([-4.72 + (i / 47) * 9.44, 4.5], [-4.72 + (i / 47) * 9.44, 3.2]);
  bulbs.sort((a, b) => a[1] - b[1] || (a[1] > 4 ? b[0] - a[0] : a[0] - b[0]));
  const m4 = new THREE.Matrix4();
  const marquee = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffffff" }), bulbs.length);
  bulbs.forEach(([x, y], i) => marquee.setMatrixAt(i, m4.makeTranslation(x, y, 0.4)));
  const tint = new THREE.Color();
  const chase = (t) => {
    for (let i = 0; i < bulbs.length; i++) marquee.setColorAt(i, tint.set((i + Math.floor(t * 5)) % 4 ? "#ffcf6a" : "#6a4312"));
    marquee.instanceColor.needsUpdate = true;
  };
  chase(0);
  east.add(marquee);
  const spillPink = light("#ff4f9a", 16, 9, -2.4, 3.2, 1.5, east);
  light("#4ad4ff", 16, 9, 2.6, 3.2, 1.5, east);

  // The gallery ----------------------------------------------------------------------------------------------------------
  const GW = 14.8;
  const GH = 8.6;
  const gDoor = PLACES.gallery.door;
  const concrete = canvasTexture(1480, 860, (g, w, h) => {
    g.fillStyle = "#1d1b1d";
    g.fillRect(0, 0, w, h);
    // Cast against boards.
    for (let y = 0; y < h; y += 22) {
      g.fillStyle = `rgba(${rand() > 0.5 ? "255,250,240" : "0,0,0"},${0.02 + rand() * 0.07})`;
      g.fillRect(0, y, w, 21);
      g.fillStyle = "rgba(0,0,0,.35)";
      g.fillRect(0, y + 21, w, 1.5);
    }
    for (let i = 0; i < 40; i++) {
      const x = rand() * w;
      const len = 60 + rand() * 380;
      const c = g.createLinearGradient(0, 0, 0, len);
      c.addColorStop(0, "rgba(0,0,0,.4)");
      c.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = c;
      g.fillRect(x, 0, 3 + rand() * 18, len);
    }
    // Light from the foot of the wall.
    for (const x of [w * 0.2, w * 0.8]) {
      const c = g.createRadialGradient(x, h, 0, x, h, 560);
      c.addColorStop(0, "rgba(255,226,184,.5)");
      c.addColorStop(0.5, "rgba(255,220,180,.13)");
      c.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
    }
  });
  portal(front(GW, GH, gDoor, lit(concrete, 0.8, { side: THREE.DoubleSide }), 0, north, 0.12), "gallery");
  add(box(GW + 0.1, 0.25, 0.7), std("#121113"), 0, GH + 0.1, 0, north);
  for (const s of [-1, 1]) add(box(0.1, GH, 0.5), std("#161416"), s * (GW / 2), GH / 2, 0, north);
  const black = std("#0b0a0b", { roughness: 0.6 });
  doorway(north, gDoor, black, black);
  for (const s of [-1, 1]) add(box(0.1, gDoor.h + 0.1, 0.3), black, s * (gDoor.w / 2 + 0.05), gDoor.h / 2, 0.06, north);
  add(box(gDoor.w + 0.2, 0.1, 0.3), black, 0, gDoor.h + 0.05, 0.06, north);
  // One quotation mark on each side of the door.
  const mark = (ch) =>
    canvasTexture(512, 512, (g, w, h) => {
      g.font = "400 900px 'IM Fell', Georgia, serif";
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      const b = g.measureText(ch);
      const scale = Math.min(
        440 / (b.actualBoundingBoxLeft + b.actualBoundingBoxRight),
        440 / (b.actualBoundingBoxAscent + b.actualBoundingBoxDescent)
      );
      g.translate(w / 2, h / 2);
      g.scale(scale, scale);
      g.fillStyle = "#e4dbc8";
      g.fillText(ch, (b.actualBoundingBoxLeft - b.actualBoundingBoxRight) / 2, (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
    });
  const sign = (map, w, h, x, y) => {
    const mat = lit(map, 0.75, { transparent: true, depthWrite: false });
    add(plane(w, h), mat, x, y, 0.16, north);
  };
  sign(mark("\u201C"), 2.7, 2.7, -4.3, 4.5);
  sign(mark("\u201D"), 2.7, 2.7, 4.3, 4.5);
  sign(
    canvasTexture(1024, 200, (g, w, h) => {
      g.fillStyle = "#e4dbc8";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const t = fitText(g, "my favourite quotes", "400 $px 'Rock Salt', cursive", w - 40, h * 0.7, 96, 20);
      g.fillText(t.lines[0], w / 2, h / 2);
    }),
    4.7,
    0.92,
    0,
    5.2
  );
  light("#ffe2b8", 14, 9, -4.4, 0.9, 1.7, north);
  light("#ffe2b8", 14, 9, 4.4, 0.9, 1.7, north);

  // Windows are complete: one draw for all shutters, one for all sills.
  for (const list of [shutters, sills]) {
    const mesh = new THREE.InstancedMesh(box(1, 1, 1), std("#ffffff", { roughness: 0.8 }), list.length);
    list.forEach(({ m, color }, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, tint.set(color));
    });
    scene.add(mesh);
  }

  // The fountain ---------------------------------------------------------------------------------------------------------
  const fountain = new THREE.Group();
  fountain.position.set(F.x, 0, F.z);
  scene.add(fountain);
  const tubeSide = (r0, r1, h) => new THREE.CylinderGeometry(r0, r1, h, 40, 1, true);
  add(tubeSide(2.05, 2.15, 0.52), stone, 0, 0.26, 0, fountain);
  add(tubeSide(1.8, 1.8, 0.5), std("#6d675f", { side: THREE.BackSide }), 0, 0.27, 0, fountain);
  const rim = add(new THREE.TorusGeometry(1.93, 0.15, 10, 56), paleStone, 0, 0.52, 0, fountain);
  rim.rotation.x = Math.PI / 2;
  rim.scale.z = 0.6;
  const ripples = canvasTexture(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#0f3548";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        g.strokeStyle = rand() > 0.5 ? "rgba(170,220,240,.16)" : "rgba(0,10,25,.3)";
        g.lineWidth = 1 + rand() * 3;
        g.beginPath();
        g.ellipse(rand() * w, rand() * h, 10 + rand() * 50, 4 + rand() * 14, rand() * 0.6, 0, 7);
        g.stroke();
      }
    },
    { repeat: [2, 2] }
  );
  const water = add(
    new THREE.CylinderGeometry(1.82, 1.82, 0.02, 40),
    std("#ffffff", { map: ripples, roughness: 0.08, metalness: 0.2, emissive: "#0d4a63", emissiveIntensity: 0.55 }),
    0,
    0.42,
    0,
    fountain
  );
  add(new THREE.CylinderGeometry(0.17, 0.3, 0.9, 20), paleStone, 0, 0.75, 0, fountain);
  add(new THREE.CylinderGeometry(0.72, 0.2, 0.24, 32), paleStone, 0, 1.22, 0, fountain);
  add(new THREE.CylinderGeometry(0.62, 0.62, 0.02, 32), water.material, 0, 1.345, 0, fountain);
  add(new THREE.SphereGeometry(0.1, 14, 10), paleStone, 0, 1.4, 0, fountain);
  light("#58c8e8", 5, 5, 0, 0.95, 0, fountain);
  const jets = 8;
  const drops = coarse ? 240 : 480;
  const spray = new Float32Array(drops * 3);
  const sprayGeo = new THREE.BufferGeometry();
  const sprayAt = new THREE.BufferAttribute(spray, 3);
  sprayGeo.setAttribute("position", sprayAt);
  const seeds = Array.from({ length: drops }, () => [rand(), rand(), rand()]);
  const stepSpray = (t) => {
    for (let i = 0; i < drops; i++) {
      const [a, b, c] = seeds[i];
      const k = (a + t * 1.15) % 1;
      if (i % 4 === 0) {
        // Up from the middle and back into the bowl.
        const turn = b * Math.PI * 2;
        spray.set([Math.cos(turn) * k * 0.4, 1.42 + 1.9 * k * (1 - k) * 1.35, Math.sin(turn) * k * 0.4], i * 3);
      } else {
        // Over the edge of the bowl, in arcs.
        const turn = ((i % jets) / jets) * Math.PI * 2 + (b - 0.5) * 0.09;
        const r = 0.7 + k * 0.72 + (c - 0.5) * 0.03;
        spray.set([Math.cos(turn) * r, 1.34 + k * 0.42 - k * k * 1.36, Math.sin(turn) * r], i * 3);
      }
    }
    sprayAt.needsUpdate = true;
  };
  stepSpray(0);
  const mist = new THREE.Points(
    sprayGeo,
    new THREE.PointsMaterial({
      map: glow("rgba(215,240,255,1)"),
      size: 0.06,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  mist.frustumCulled = false;
  fountain.add(mist);

  // Lamps ----------------------------------------------------------------------------------------------------------------
  const iron = std("#14161a", { roughness: 0.45, metalness: 0.5 });
  const flame = new THREE.MeshBasicMaterial({ color: "#ffd9a0" });
  const halo = new THREE.SpriteMaterial({ map: glow("rgba(255,184,100,.6)"), blending: THREE.AdditiveBlending, depthWrite: false });
  const pool = additive(glow("rgba(255,170,85,.34)"));
  const lantern = (x, y, z, parent) => {
    add(new THREE.CylinderGeometry(0.13, 0.09, 0.32, 6), flame, x, y, z, parent);
    add(new THREE.CylinderGeometry(0.02, 0.19, 0.14, 6), iron, x, y + 0.23, z, parent);
    add(new THREE.CylinderGeometry(0.11, 0.05, 0.08, 6), iron, x, y - 0.2, z, parent);
    const s = new THREE.Sprite(halo);
    s.position.set(x, y, z);
    s.scale.setScalar(2);
    parent.add(s);
  };
  for (const [x, z] of [
    [-8.7, -5.9],
    [6.2, -6.4],
    [-6.2, 7.6],
    [6.2, 7.6],
  ]) {
    add(new THREE.CylinderGeometry(0.16, 0.21, 0.4, 10), iron, x, 0.2, z);
    add(new THREE.CylinderGeometry(0.045, 0.075, 3.2, 10), iron, x, 1.9, z);
    add(box(0.7, 0.04, 0.04), iron, x, 3.35, z);
    lantern(x, 3.72, z, scene);
    const p = add(plane(6.5, 6.5), pool, x, 0.014, z);
    p.rotation.x = -Math.PI / 2;
    light("#ffb468", 34, 15, x, 3.6, z);
  }
  for (const s of [-1, 1]) {
    lantern(s * 1.62, 3.05, 0.32, west);
    add(box(0.05, 0.05, 0.34), iron, s * 1.62, 3.42, 0.16, west);
  }
  light("#ffb468", 15, 8, 0, 3.4, 1.4, west);
  // What falls out of the doors.
  for (const [side, color, w] of [
    [west, "rgba(255,176,90,.5)", 4.4],
    [east, "rgba(150,190,255,.42)", 10],
    [north, "rgba(255,232,200,.34)", 4.2],
  ]) {
    const p = add(plane(w, 5), additive(glow(color)), 0, 0.02, 1.1, side);
    p.rotation.x = -Math.PI / 2;
  }

  // Strings of bulbs from side to side.
  const wire = new THREE.MeshBasicMaterial({ color: "#0b0b10" });
  const bulbAt = [];
  for (const [z0, z1, y] of [
    [-7.4, -5.6, 7.1],
    [-5.6, 5.8, 7.3],
    [5.8, -5.6, 7.3],
    [7.4, 6.2, 6.9],
    [10.6, 11, 6.6],
  ]) {
    const a = new THREE.Vector3(-X + 0.05, y, z0);
    const b = new THREE.Vector3(X - 0.05, y, z1);
    const mid = a
      .clone()
      .add(b)
      .multiplyScalar(0.5)
      .setY(y - 3.1);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    add(new THREE.TubeGeometry(curve, 40, 0.012, 4), wire, 0, 0, 0);
    for (let i = 1; i < 26; i++) bulbAt.push(curve.getPoint(i / 26));
  }
  const string = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffe0a6" }), bulbAt.length);
  const haloAt = new Float32Array(bulbAt.length * 3);
  bulbAt.forEach((p, i) => {
    string.setMatrixAt(i, m4.makeTranslation(p.x, p.y - 0.07, p.z));
    haloAt.set([p.x, p.y - 0.07, p.z], i * 3);
  });
  scene.add(string);
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute("position", new THREE.BufferAttribute(haloAt, 3));
  scene.add(
    new THREE.Points(
      haloGeo,
      new THREE.PointsMaterial({
        map: glow("rgba(255,190,105,.7)"),
        size: 0.62,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    )
  );

  // The open side: a parapet over the hills --------------------------------------------------------------------------------
  const gate = PLACES.garden.door.w / 2;
  for (const s of [-1, 1]) {
    add(box(X - gate, 0.16, 0.42), paleStone, (s * (X + gate)) / 2, 0.08, SOUTH);
    add(box(X - gate, 0.14, 0.42), paleStone, (s * (X + gate)) / 2, 0.95, SOUTH);
  }
  const posts = Math.round((2 * X) / 0.3);
  const baluster = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.095, 0.74, 10), paleStone, posts);
  for (let i = 0; i < posts; i++) {
    const x = -X + (i + 0.5) * 0.3;
    baluster.setMatrixAt(i, m4.makeTranslation(x, Math.abs(x) < gate + 0.3 ? -5 : 0.52, SOUTH)); // none in the gate
  }
  scene.add(baluster);
  for (const x of [-X, -X / 3, X / 3, X]) {
    add(box(0.55, 1.12, 0.55), paleStone, x, 0.56, SOUTH);
    add(new THREE.SphereGeometry(0.22, 18, 14), paleStone, x, 1.32, SOUTH);
  }

  // The gate of the garden: two pillars, and roses on an arch of iron.
  const south = sides.garden;
  const spring = 2.15;
  for (const s of [-1, 1]) {
    portal(add(box(0.44, spring, 0.44), paleStone, s * (gate + 0.22), spring / 2, 0, south), "garden");
    add(box(0.56, 0.12, 0.56), paleStone, s * (gate + 0.22), spring, 0, south);
    lantern(s * (gate + 0.22), spring + 0.36, 0, south);
  }
  for (const [r, z] of [
    [gate - 0.02, 0.12],
    [gate - 0.02, -0.12],
  ])
    add(new THREE.TorusGeometry(r, 0.02, 6, 40, Math.PI), iron, 0, spring, z, south);
  const climbing = [];
  for (let i = 0; i < 150; i++) {
    const a = rand() * Math.PI;
    const r = gate + (rand() - 0.5) * 0.3;
    const bloom = i % 3 === 0;
    const size = bloom ? 0.05 + rand() * 0.05 : 0.07 + rand() * 0.08;
    const m = new THREE.Matrix4().makeScale(size, bloom ? size : size * 0.6, size);
    m.setPosition(Math.cos(a) * r, spring + Math.sin(a) * r, (rand() - 0.5) * 0.36 + (bloom ? 0.06 : 0));
    climbing.push([m, bloom ? ["#a3162a", "#c7304a", "#e9d8d0"][i % 9 / 3] : ["#1d3a24", "#2b5531"][i % 2]]);
  }
  const roses = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std("#ffffff"), climbing.length);
  climbing.forEach(([m, color], i) => {
    roses.setMatrixAt(i, m);
    roses.setColorAt(i, tint.set(color));
  });
  south.add(roses);
  const poesie = canvasTexture(1024, 200, (g, w, h) => {
    g.fillStyle = "#f3e6c8";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const t = fitText(g, "my favorite poems", "400 $px 'Homemade Apple', cursive", w - 40, h * 0.7, 110, 20);
    g.fillText(t.lines[0], w / 2, h / 2);
  });
  add(plane(2, 0.39), lit(poesie, 0.8, { transparent: true, depthWrite: false }), 0, spring + 0.32, 0.05, south);
  // Nothing to see, but the whole opening can be clicked.
  portal(add(plane(gate * 2, spring + gate), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, (spring + gate) / 2, 0, south), "garden");
  light("#ffb468", 12, 8, 0, 2.6, 1.2, south);

  const leaves = std("#16311f", { roughness: 1 });
  const cypress = (x, z, h) => {
    for (const [r, y, tall] of [
      [0.1, 0.4, 0.8],
      [0.62, h * 0.42, h * 0.62],
      [0.5, h * 0.66, h * 0.7],
    ]) {
      const m = add(new THREE.IcosahedronGeometry(1, 2), r === 0.1 ? eaves : leaves, x, y, z);
      m.scale.set(r, tall / 2 + 0.3, r);
    }
  };
  for (const [x, z, h] of [
    [-9.4, SOUTH + 1.6, 7],
    [-7.7, SOUTH + 2.4, 5.6],
    [8.6, SOUTH + 1.8, 6.6],
    [10.1, SOUTH + 2.6, 7.6],
  ])
    cypress(x, z, h);

  // Lemon trees by the library, and two benches to look at the fountain from.
  const clay = std("#a8532f", { roughness: 0.9 });
  const lemon = std("#ffd63a", { roughness: 0.5, emissive: "#ffb800", emissiveIntensity: 0.18 });
  const fruit = new THREE.SphereGeometry(0.055, 10, 8);
  for (const x of [-3.35, 3.35]) {
    add(new THREE.CylinderGeometry(0.34, 0.24, 0.5, 18), clay, x, 0.25, 0.75, west);
    add(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 18), clay, x, 0.52, 0.75, west);
    add(new THREE.CylinderGeometry(0.03, 0.045, 0.8, 8), eaves, x, 0.95, 0.75, west);
    add(new THREE.IcosahedronGeometry(0.48, 1), std("#2c5a33", { roughness: 1 }), x, 1.6, 0.75, west);
    for (let i = 0; i < 12; i++) {
      const a = rand() * 7;
      const v = rand() * 1.7 - 0.85;
      const r = 0.47 * Math.sqrt(1 - v * v);
      add(fruit, lemon, x + Math.cos(a) * r, 1.6 + v * 0.47, 0.75 + Math.sin(a) * r, west);
    }
  }
  const slat = std("#5a3a22");
  for (const [x, z, turn] of [
    [-4.6, 5.4, 2.35],
    [4.9, -3.6, -0.85],
  ]) {
    const bench = new THREE.Group();
    bench.position.set(x, 0, z);
    bench.rotation.y = turn;
    scene.add(bench);
    for (const dz of [-0.15, 0, 0.15]) add(box(1.7, 0.04, 0.12), slat, 0, 0.45, dz, bench);
    for (const y of [0.65, 0.8]) add(box(1.7, 0.11, 0.03), slat, 0, y, -0.27, bench);
    for (const s of [-0.7, 0.7]) {
      add(box(0.05, 0.45, 0.42), iron, s, 0.22, 0, bench);
      add(box(0.05, 0.5, 0.05), iron, s, 0.65, -0.24, bench);
    }
  }

  // The signpost -----------------------------------------------------------------------------------------------------------
  const post = new THREE.Group();
  post.position.set(4.3, 0, 3.4);
  scene.add(post);
  add(new THREE.CylinderGeometry(0.05, 0.06, 2.75, 10), iron, 0, 1.37, 0, post);
  add(new THREE.SphereGeometry(0.09, 12, 10), iron, 0, 2.78, 0, post);
  const arrow = (place, text, y, left, bg, fg, turn) => {
    const w = 1.45;
    const h = 0.34;
    // Written on both sides, so the tip is on the other end of the back.
    const draw = (left) => (g, W, H) => {
      g.fillStyle = bg;
      g.beginPath();
      const tip = 52;
      if (left) [[tip, 0], [W, 0], [W, H], [tip, H], [0, H / 2]].forEach(([x, py]) => g.lineTo(x, py)); // prettier-ignore
      else [[0, 0], [W - tip, 0], [W, H / 2], [W - tip, H], [0, H]].forEach(([x, py]) => g.lineTo(x, py)); // prettier-ignore
      g.fill();
      g.fillStyle = fg;
      g.textAlign = "center";
      g.textBaseline = "middle";
      const t = fitText(g, text, `700 $px ${SERIF}`, W - 120, H, 64, 20);
      g.fillText(t.lines[0], W / 2 + (left ? 18 : -18), H / 2 + 4);
    };
    const arm = new THREE.Group();
    arm.position.set(left ? -0.6 : 0.6, y, 0.14);
    arm.rotation.y = turn;
    post.add(arm);
    const face = (pointsLeft) => add(plane(w, h), lit(canvasTexture(512, 120, draw(pointsLeft)), 0.55, { transparent: true }), 0, 0, 0, arm);
    portal(face(left), place);
    portal(face(!left), place).rotation.y = Math.PI;
  };
  arrow("library", "Books", 2.5, true, "#6d2222", "#f3e3bf", 0.12);
  arrow("gallery", "Quotes", 2.1, true, "#161416", "#e4dbc8", -0.1);
  arrow("videostore", "Movies", 1.7, false, "#123c9c", "#ffc91f", -0.12);
  arrow("tram", "Spots", 1.3, true, "#e0a020", "#2a1a08", 0.08);
  arrow("garden", "Poems", 0.9, false, "#1f4a3b", "#f3e6c8", -0.08);
  light("#ffd9a0", 3, 4, 0.2, 2.6, 1.3, post);

  // A ginger cat on the rim of the fountain, who keeps an eye on you.
  const cat = new THREE.Group();
  cat.position.set(F.x + 1.36, 0.58, F.z + 1.36);
  cat.rotation.y = 0.75;
  scene.add(cat);
  const fur = std("#c9732c", { roughness: 1 });
  const bib = std("#f1e2cd", { roughness: 1 });
  add(new THREE.SphereGeometry(0.13, 18, 14), fur, 0, 0.15, 0, cat).scale.set(0.85, 1.25, 0.95);
  add(new THREE.SphereGeometry(0.075, 14, 10), bib, 0, 0.17, 0.07, cat).scale.y = 1.4;
  const head = new THREE.Group();
  head.position.set(0, 0.37, 0.05);
  cat.add(head);
  add(new THREE.SphereGeometry(0.09, 18, 14), fur, 0, 0, 0, head);
  add(new THREE.SphereGeometry(0.035, 10, 8), bib, 0, -0.025, 0.072, head);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0, 0.035, 0.08, 4), fur, s * 0.05, 0.088, 0, head);
    add(new THREE.SphereGeometry(0.013, 8, 8), new THREE.MeshBasicMaterial({ color: "#c8ff6a" }), s * 0.035, 0.014, 0.08, head);
  }
  const tail = new THREE.Group();
  tail.position.set(0.07, 0.03, -0.1);
  cat.add(tail);
  add(
    new THREE.TubeGeometry(
      new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(0.22, 0, -0.08), new THREE.Vector3(0.2, -0.24, -0.16)),
      12,
      0.02,
      8
    ),
    fur,
    0,
    0,
    0,
    tail
  );

  let tick = -1;
  return {
    sides,
    portals,
    lights,
    update(t, dt, viewer) {
      const want = Math.atan2(viewer.x - cat.position.x, viewer.z - cat.position.z) - cat.rotation.y;
      const turn = Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(want), Math.cos(want))));
      head.rotation.y += (turn - head.rotation.y) * (1 - Math.exp(-dt * 3));
      if (reduced) return;
      tail.rotation.x = Math.sin(t * 1.2) * 0.25;
      ripples.offset.set(Math.sin(t * 0.3) * 0.08, t * 0.03);
      stepSpray(t);
      if (Math.floor(t * 5) !== tick) {
        tick = Math.floor(t * 5);
        chase(t);
      }
      const buzz = Math.sin(t * 0.6) > 0.985 && Math.sin(t * 55) > 0 ? 0.5 : 1;
      neonMat.opacity = buzz;
      spillPink.intensity = 16 * buzz;
    },
  };
}
