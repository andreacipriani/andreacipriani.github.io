// The engine of /world/: the library, the video store and the gallery stand around the square in piazza.js, and you walk
// from one to the other through their doors. The rooms are in library.js, videostore.js and gallery.js, and the garden behind
// the gate in garden.js; one can start in the
// square, in a room or in the tram, and the other rooms are built once the first view is up. The tram goes to the streets in
// streets.js: each of those is a world of its own, far from the square, and only built when you are on your way.
import * as THREE from "./three.min.js";
import { buildCabin } from "./tram.js";
import { buildPiazza, PLACES, SQUARE, WALL } from "./piazza.js";

const EYE = 1.62;
const UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const cruise = (t) => t * t * (3 - 2 * t);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// What the air and the light are like where you stand; the change is gradual as you go through a door.
const AIR = {
  square: { exposure: 1.2, fog: ["#101a3a", 24, 90], hemi: ["#8fa2e6", "#3b3038", 0.85], moon: 0.75 },
  library: { exposure: 1.15, hemi: ["#ffdcae", "#3a2010", 0.75], moon: 0 },
  videostore: { exposure: 0.95, fog: ["#0a1026", 26, 90], hemi: ["#eef3ff", "#33407c", 1.7], moon: 0 },
  gallery: { exposure: 1.15, hemi: ["#8fa2e6", "#3b3038", 0.6], moon: 0 },
  garden: { exposure: 1.2, fog: ["#0e1836", 16, 75], hemi: ["#9fb2ee", "#2c3a30", 0.95], moon: 0.9 },
  tram: { exposure: 1.1, fog: ["#0a0f22", 20, 80], hemi: ["#ffe2b8", "#4a3020", 0.55], moon: 0 },
  newyork: { exposure: 1.15, fog: ["#151b38", 30, 135], hemi: ["#93a4e0", "#40332f", 0.8], moon: 0.45 },
  milano: { exposure: 1.15, fog: ["#1b1d3a", 26, 120], hemi: ["#a6a4dc", "#4a3830", 0.85], moon: 0.45 },
};

// sections: [{ key, items, build, street, areas }], in the order of the previous and next buttons. startIn: the key of one, "tram", or
// nothing for the square.
export function createTown(stage, sections, startIn) {
  const ui = (name) => stage.querySelector(`[data-ui="${name}"]`);
  const canvas = ui("canvas");
  const coarse = matchMedia("(pointer: coarse)").matches;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  let pixelRatio = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 140);
  camera.rotation.order = "YXZ";
  scene.fog = new THREE.Fog("#101a3a", 24, 90);

  // Building -------------------------------------------------------------------------------------------------------------

  const square = new THREE.Group();
  const sky = new THREE.Group();
  scene.add(square, sky);
  const piazza = buildPiazza({ scene: square, sky, backdrop: scene, coarse, reduced, counts: Object.fromEntries(sections.map((s) => [s.key, s.items.length])) });
  const meshes = []; // every item, in order; the ones in rooms not built yet are missing
  const items = [];
  const rooms = []; // the sections around the square that are built
  const away = []; // the streets that are built, and the inside of the tram
  const APART = 400;
  const uploads = [];
  let count = 0;
  for (const section of sections) {
    section.first = count;
    section.last = section.next = -1;
    count += section.items.length;
  }

  // A fixed number of real lights stands in for all the lamps, always the ones nearest to you: a changing number would
  // make every material compile again.
  const sources = [];
  const addLamp = (lamp) => {
    sources.push({ lamp, at: lamp.getWorldPosition(new THREE.Vector3()), used: false });
    lamp.visible = false;
  };
  piazza.lights.forEach(addLamp);

  // The inside of the tram, between the square and the streets.
  const cabin = { key: "tram", group: new THREE.Group(), held: new THREE.Group(), ride: null };
  {
    const inside = buildCabin({ reduced });
    const { seat } = inside;
    cabin.inside = inside;
    cabin.group.add(inside.group);
    cabin.group.position.x = APART;
    scene.add(cabin.group);
    cabin.group.updateWorldMatrix(true, true);
    cabin.room = { constrain: (p) => p.set(seat.x, p.y, seat.z), update() {} };
    inside.lights.forEach(addLamp);
    away.push(cabin);
  }

  function build(section) {
    if (section.room) return;
    if (section.street) return buildStreet(section);
    const { door } = PLACES[section.key];
    const group = new THREE.Group();
    // The gallery opens in front of its first painting.
    const opening = { x: section.key === "gallery" ? -1.75 : 0, w: door.w, h: door.h };
    // The hole in the room's own wall is a little larger, so that its edges stay behind the doorway.
    const hole = { x: opening.x, w: door.w + 0.06, h: door.h + 0.04 };
    const room = section.build({ scene: group, items: section.items, reduced, coarse, door: hole });
    group.position.set(-opening.x, 0, -WALL - room.front);
    piazza.sides[section.key].add(group);
    group.updateWorldMatrix(true, true);
    Object.assign(section, { room, group, opening, held: new THREE.Group() });
    scene.add(section.held);

    const lights = [];
    group.traverse((o) => o.isLight && lights.push(o));
    for (const l of lights)
      if (l.isPointLight) addLamp(l);
      else l.parent.remove(l);

    hold(section);
    rooms.push(section);
  }

  function buildStreet(section) {
    const group = new THREE.Group();
    const room = section.build({ scene: group, items: section.items, reduced, coarse });
    group.position.x = APART * (2 + sections.indexOf(section));
    scene.add(group);
    group.updateWorldMatrix(true, true);
    Object.assign(section, { room, group, held: new THREE.Group() });
    scene.add(section.held);
    room.lights.forEach(addLamp);
    hold(section);
    for (const tex of room.textures) freed(tex);
    away.push(section);
  }

  // Once a texture is on the GPU, its canvas is let go.
  function freed(tex) {
    tex.onUpdate = () => {
      tex.onUpdate = null;
      tex.image.width = tex.image.height = 0;
    };
    uploads.push(tex);
  }

  // The items of a room, taken out of it so that they can move on their own.
  function hold(section) {
    section.room.meshes.forEach((mesh, i) => {
      section.held.attach(mesh);
      const index = section.first + i;
      mesh.userData = { index, home: mesh.position.clone(), homeQ: mesh.quaternion.clone(), out: 0, lift: 0, spin: 0, spinTo: 0 };
      meshes[index] = mesh;
      items[index] = section.items[i];
      section.items[i].section = section;
      for (const m of [].concat(mesh.material)) {
        const tex = m.map;
        if (tex && tex.isCanvasTexture) freed(tex);
      }
    });
  }

  const bulbs = Array.from({ length: coarse ? 6 : 10 }, () => {
    const light = new THREE.PointLight("#ffffff", 0, 10, 1.6);
    scene.add(light);
    return { light, source: null, level: 0 };
  });
  const hemi = new THREE.HemisphereLight("#8fa2e6", "#3b3038", 0.85);
  const moon = new THREE.DirectionalLight("#a9bcff", 0.75);
  moon.position.set(-9, 26, 16);
  scene.add(hemi, moon);

  function stepLamps(dt, now) {
    for (const s of sources) s.d = s.at.distanceTo(camera.position) - (s.lamp.distance || 0) * 0.25;
    const wanted = new Set([...sources].sort((a, b) => a.d - b.d).slice(0, bulbs.length));
    for (const b of bulbs) {
      const keep = b.source && wanted.has(b.source);
      b.level = clamp(b.level + (keep ? 1 : -1) * (now ? 1 : dt * 2.5), 0, 1);
      if (b.level === 0 || !b.source) {
        if (b.source) b.source.used = false;
        b.source = [...wanted].find((s) => !s.used) || null;
        if (b.source) {
          b.source.used = true;
          b.light.position.copy(b.source.at);
          b.light.color.copy(b.source.lamp.color);
          b.light.distance = b.source.lamp.distance;
          b.light.decay = b.source.lamp.decay;
          if (now) b.level = 1;
        }
      }
      b.light.intensity = b.source ? b.source.lamp.intensity * b.level : 0;
    }
  }

  const goal = new THREE.Color();
  function stepAir(dt, now) {
    const k = now ? 1 : 1 - Math.exp(-dt * 2.6);
    const air = AIR[zone ? zone.key : "square"];
    const own = zone && zone.group.fog;
    const [color, near, far] = own ? [own.color, own.near, own.far * 1.8] : air.fog; // further than on their own pages: the doors have a view
    scene.fog.color.lerp(goal.set(color), k);
    scene.fog.near += (near - scene.fog.near) * k;
    scene.fog.far += (far - scene.fog.far) * k;
    hemi.color.lerp(goal.set(air.hemi[0]), k);
    hemi.groundColor.lerp(goal.set(air.hemi[1]), k);
    hemi.intensity += (air.hemi[2] - hemi.intensity) * k;
    moon.intensity += (air.moon - moon.intensity) * k;
    renderer.toneMappingExposure += (air.exposure - renderer.toneMappingExposure) * k;
  }

  // Where you are ----------------------------------------------------------------------------------------------------------

  const byKey = Object.fromEntries(sections.map((s) => [s.key, s]));
  const inRoom = (s, p) => s.group.worldToLocal(p.clone());
  const outRoom = (s, p) => s.group.localToWorld(p.clone());
  const doorPoint = (s, out) => outRoom(s, new THREE.Vector3(s.opening.x, EYE, s.room.front + out));

  // The street or the tram that a point is in; nothing around the square.
  const awayAt = (p) => (p.x < APART / 2 ? null : away.find((s) => Math.abs(p.x - s.group.position.x) < APART / 2));

  function zoneAt(p) {
    const far = awayAt(p);
    if (far) return far;
    for (const s of rooms) {
      const q = inRoom(s, p);
      if (q.z < s.room.front + WALL * 0.6 && Math.abs(q.x) < s.room.halfWidth + 0.1) return s;
    }
    return null;
  }

  function onSquare(p) {
    const { minX, maxX, minZ, maxZ, fountain: f, tram } = SQUARE;
    p.x = clamp(p.x, minX, maxX);
    p.z = clamp(p.z, minZ, maxZ);
    if (p.x < tram.x && p.z < tram.z) {
      if (tram.x - p.x < tram.z - p.z) p.x = tram.x;
      else p.z = tram.z;
    }
    const d = Math.hypot(p.x - f.x, p.z - f.z);
    if (d < f.r) {
      const a = d ? Math.atan2(p.x - f.x, p.z - f.z) : 0;
      p.x = f.x + Math.sin(a) * f.r;
      p.z = f.z + Math.cos(a) * f.r;
    }
    return p;
  }

  // The nearest spot where one can stand: in the square, in a doorway or in a room.
  function constrain(p) {
    const far = awayAt(p);
    if (far) return p.copy(constrainIn(far, p));
    let best = onSquare(p.clone());
    let d = flat(best, p);
    for (const s of rooms) {
      const q = inRoom(s, p);
      const half = s.opening.w / 2 - 0.35;
      const passage = q.clone();
      passage.x = clamp(q.x, s.opening.x - half, s.opening.x + half);
      passage.z = clamp(q.z, s.room.front - 1, s.room.front + WALL + 1.6);
      for (const c of [passage, s.room.constrain(q.clone())]) {
        const e = flat(c, q);
        if (e < d - 1e-5) {
          d = e;
          best = outRoom(s, c);
        }
      }
    }
    return p.set(best.x, p.y, best.z);
  }

  const constrainIn = (s, p) => (s ? outRoom(s, s.room.constrain(inRoom(s, p))) : onSquare(p));

  // A way across the square, past the tram and around the fountain.
  function across(a, b) {
    const { x, z } = SQUARE.tram;
    // Where the line between the two is when it gets to the front of the tram.
    const t = (x - a.x) / (b.x - a.x || 1);
    const blocked = t > 0 && t < 1 && a.z + (b.z - a.z) * t < z - 0.01 && Math.max(a.z, b.z) > z;
    if (!blocked) return aroundFountain(a, b);
    const corner = new THREE.Vector3(x + 0.1, EYE, z + 0.1);
    return [...aroundFountain(a, corner), corner, ...aroundFountain(corner, b)];
  }

  function aroundFountain(a, b) {
    const { x, z, r } = SQUARE.fountain;
    const cuts = (p, q) => {
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const t = clamp(((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      return Math.hypot(p.x + dx * t - x, p.z + dz * t - z) < r - 0.04;
    };
    if (!cuts(a, b)) return [];
    const from = Math.atan2(a.x - x, a.z - z);
    const turn = wrapAngle(Math.atan2(b.x - x, b.z - z) - from);
    const steps = Math.max(2, Math.ceil(Math.abs(turn) / 0.3));
    const arc = Array.from({ length: steps + 1 }, (_, i) => {
      const angle = from + (turn * i) / steps;
      return new THREE.Vector3(x + Math.sin(angle) * r * 1.07, EYE, z + Math.cos(angle) * r * 1.07);
    });
    const points = [];
    let at = a;
    for (let i = 0; i <= steps && cuts(at, b); ) {
      let far = i;
      for (let k = i; k <= steps; k++) if (!cuts(at, arc[k])) far = k;
      points.push((at = arc[far]));
      i = far + 1;
    }
    return points;
  }

  function route(a, b) {
    const from = zoneAt(a);
    const to = zoneAt(b);
    const within = (s, p, q) => s.room.route(inRoom(s, p), inRoom(s, q)).map((r) => outRoom(s, r));
    if (from && from === to && awayAt(a)) return [];
    if (from === to) return from ? within(from, a, b) : across(a, b);
    const points = [];
    let at = a;
    if (from) {
      const door = doorPoint(from, -0.9);
      points.push(...within(from, a, door), door, (at = doorPoint(from, WALL + 1.5)));
    }
    if (!to) return [...points, ...across(at, b)];
    const outside = doorPoint(to, WALL + 1.5);
    const door = doorPoint(to, -0.9);
    return [...points, ...across(at, outside), outside, door, ...within(to, door, b)];
  }

  // Moving -----------------------------------------------------------------------------------------------------------------

  const { start } = SQUARE;
  const pos = new THREE.Vector3(start.x, EYE, start.z);
  let yaw = start.yaw;
  let pitch = start.pitch;
  let zone; // the section you are in, null in the square
  let walk = null;
  const velocity = new THREE.Vector3();
  let selected = -1;
  let hovered = -1;
  let current = sections[0]; // whose items the previous and next buttons go through
  const keys = new Set();

  // There is no walking to another world: the picture goes dark and you are there. `then` is called in the dark.
  let jump = null;
  function jumpTo(target, lookYaw, lookPitch = 0, then) {
    walk = null;
    velocity.set(0, 0, 0);
    jump = { target: target.clone(), yaw: lookYaw, pitch: lookPitch, then: then || (jump && jump.then), dark: jump ? jump.dark : 0 };
  }

  function stepJump(dt) {
    if (!jump) return;
    jump.dark += dt / (reduced ? 0.01 : 0.45) / (jump.target ? 1 : -1.6);
    // The first frame somewhere new takes long: it stays dark until that is over.
    if (jump.target && jump.dark >= 1.15) {
      pos.copy(jump.target);
      if (jump.yaw !== undefined) yaw = jump.yaw;
      pitch = jump.pitch;
      const { then } = jump;
      jump = { target: null, dark: 1.3 };
      arrive();
      if (then) then();
    }
    ui("fade").style.opacity = jump ? clamp(jump.dark, 0, 1) : 0;
    if (!jump.target && jump.dark <= 0) jump = null;
  }

  // What changes at once when you are suddenly elsewhere.
  function arrive() {
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
    setZone(zoneAt(pos));
    stepAir(0, true);
    for (const b of bulbs) {
      if (b.source) b.source.used = false;
      b.source = null;
      b.level = 0;
    }
    stepLamps(0, true);
  }

  function walkTo(target, lookYaw, lookPitch, then) {
    if (jump && jump.target) return jumpTo(target, lookYaw, lookPitch, then);
    if (awayAt(target) !== awayAt(pos)) return jumpTo(target, lookYaw, lookPitch, then);
    const points = [pos.clone(), ...route(pos, target), target.clone()];
    for (const p of points.slice(1, -1)) p.y = EYE;
    const lengths = [0];
    for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
    const total = lengths[lengths.length - 1];
    // On a longer way you look where you are going, and only turn to the item at the end.
    const guided = lookYaw !== undefined && (total > 9 || zoneAt(target) !== zoneAt(pos));
    walk = {
      then,
      points,
      lengths,
      total,
      guided,
      left: total,
      t: 0,
      time: reduced ? 0.001 : guided ? clamp(1.2 + total * 0.15, 1.6, 9) : clamp(0.7 + total * 0.17, 0.8, 3),
      yaw0: yaw,
      dYaw: lookYaw === undefined ? 0 : wrapAngle(lookYaw - yaw),
      yaw1: lookYaw,
      pitch0: pitch,
      dPitch: lookPitch === undefined ? 0 : lookPitch - pitch,
    };
  }

  function along(d, out) {
    let i = 1;
    while (i < walk.lengths.length - 1 && walk.lengths[i] < d) i++;
    const span = walk.lengths[i] - walk.lengths[i - 1] || 1;
    return out.lerpVectors(walk.points[i - 1], walk.points[i], clamp((d - walk.lengths[i - 1]) / span, 0, 1));
  }

  const ahead = new THREE.Vector3();
  function stepWalk(dt) {
    walk.t = Math.min(1, walk.t + dt / walk.time);
    const e = walk.guided ? cruise(walk.t) : ease(walk.t);
    const d = e * walk.total;
    walk.left = walk.total - d;
    along(d, pos);
    if (!walk.guided) {
      yaw = walk.yaw0 + walk.dYaw * e;
      pitch = walk.pitch0 + walk.dPitch * e;
      if (walk.t === 1) endWalk();
      return;
    }
    if (!walk.free) {
      along(Math.min(walk.total, d + 2.2), ahead);
      const w = cruise(clamp(1 - walk.left / 3, 0, 1));
      const way = flat(ahead, pos) > 0.05 ? Math.atan2(pos.x - ahead.x, pos.z - ahead.z) : walk.yaw1;
      const want = way + wrapAngle(walk.yaw1 - way) * w;
      const off = wrapAngle(want - yaw);
      yaw += off * (reduced ? 1 : 1 - Math.exp(-dt * 4.5));
      pitch = walk.pitch0 * (1 - w) * (1 - e) + (walk.pitch0 + walk.dPitch) * w;
      if (walk.t === 1 && Math.abs(off) > 0.004) return; // still turning
    }
    if (walk.t === 1) endWalk();
  }

  function endWalk() {
    const { then } = walk;
    walk = null;
    if (then) then();
  }

  function stepKeys(dt) {
    if (jump || zone === cabin) return void velocity.set(0, 0, 0);
    const f = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
    const s = (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0);
    const turn = (keys.has("arrowleft") ? 1 : 0) - (keys.has("arrowright") ? 1 : 0);
    if (turn) {
      if (walk) walk = null;
      yaw += turn * dt * 1.7;
    }
    const want = new THREE.Vector3(-Math.sin(yaw) * f + Math.cos(yaw) * s, 0, -Math.cos(yaw) * f - Math.sin(yaw) * s);
    if (want.lengthSq()) {
      want.normalize().multiplyScalar(keys.has("shift") ? 6 : 3.4);
      walk = null;
      if (selected >= 0) close();
    }
    velocity.lerp(want, 1 - Math.exp(-dt * 9));
    if (velocity.lengthSq() < 1e-4) return;
    if (!walk) pos.y += (EYE - pos.y) * (1 - Math.exp(-dt * 4));
    pos.addScaledVector(velocity, dt);
    constrain(pos);
  }

  function setZone(next) {
    if (next === zone) return;
    zone = next;
    stage.classList.toggle("is-aboard", zone === cabin);
    if (zone && zone.items && selected < 0) current = zone;
    showAreas();
    const place = !zone ? "square" : zone === cabin || zone.street ? "tram" : zone.key;
    for (const b of stage.querySelectorAll("[data-place]")) {
      const here = b.dataset.place === place;
      if (here) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    }
  }

  // The parts of a room, such as the restaurants in a street: a button for each, and the one you are at is marked.
  const areaRow = ui("areas");
  const areasOf = (s) => (s && s.areas && s.areas.length > 1 ? s.areas : []);
  function showAreas() {
    const areas = areasOf(zone);
    areaRow.hidden = !areas.length;
    areaRow.replaceChildren(
      ...areas.map(({ name }, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = name;
        b.addEventListener("click", () => visitArea(i));
        return b;
      })
    );
    areaRow.scrollLeft = 0;
    areaHere = -1;
  }

  let areaHere = -1;
  let areaAsked = null; // the one of the last button, until you walk on
  function stepAreas() {
    if (areaRow.hidden) return;
    const { room, group, areas } = zone;
    const turn = zone.street ? 0 : PLACES[zone.key].turn;
    const item = selected >= 0 && items[selected].section === zone ? selected - zone.first : -1;
    if (areaAsked && (areaAsked.section !== zone || item >= 0 || (!walk && pos.distanceTo(areaAsked.at) > 0.6))) areaAsked = null;
    const here = areaAsked ? areaAsked.i : item >= 0 ? areas.findLastIndex((a) => item >= a.first) : room.areaAt(group.worldToLocal(pos.clone()), yaw - turn);
    if (here === areaHere) return;
    areaHere = here;
    [...areaRow.children].forEach((b, i) => {
      if (i === here) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
    // On a phone the row is wider than the screen.
    const b = areaRow.children[here];
    if (b) areaRow.scrollTo({ left: b.offsetLeft - (areaRow.clientWidth - b.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" });
  }

  function visitArea(i) {
    const s = zone;
    if (!areasOf(s).length) return;
    close();
    dismissHint();
    const { x, z, yaw: y, pitch: p } = s.room.areas[i];
    const at = outRoom(s, new THREE.Vector3(x, EYE, z));
    areaAsked = { section: s, i, at: at.clone() };
    walkTo(at, y + (s.street ? 0 : PLACES[s.key].turn), p);
    s.next = s.first + s.areas[i].first; // where the arrows go on from here
  }

  // Where a visit to a room begins: just inside, with the door behind you.
  function entrance(s) {
    build(s);
    const { position, yaw: y = 0, pitch: p = 0 } = s.room.start;
    const gallery = s.key === "gallery";
    const at = gallery ? new THREE.Vector3(s.opening.x + 0.9, EYE, s.room.front - 1.2) : position.clone().setY(EYE);
    return { at: outRoom(s, at), yaw: wrapAngle(y * (gallery ? 0.6 : 1) + PLACES[s.key].turn), pitch: p };
  }

  // The tram ---------------------------------------------------------------------------------------------------------------

  const stops = ui("stops");

  // In a seat, with the stops to choose from; the one you got on at is not among them.
  function board() {
    const { seat } = cabin.inside;
    const from = zone && zone.street ? zone.key : "square";
    jumpTo(new THREE.Vector3(APART + seat.x, seat.y, seat.z), seat.yaw, seat.pitch, () => showStops(from));
  }

  function showStops(from) {
    cabin.ride = null;
    for (const b of stops.querySelectorAll("[data-stop]")) b.hidden = b.dataset.stop === from;
    stops.hidden = false;
  }

  function toTram() {
    if (zone === cabin) return;
    const street = zone && zone.street ? zone : null;
    const { x, z, yaw: y } = street ? street.room.stop : SQUARE.stop;
    const at = new THREE.Vector3(x, EYE, z);
    if (street) at.copy(outRoom(street, at));
    // From far down a street there is no walk back.
    if (street && flat(at, pos) > 16) return board();
    walkTo(at, y, 0, board);
  }

  function getOff(key) {
    const s = byKey[key];
    const to = s ? s.room.start : SQUARE.off;
    const at = new THREE.Vector3(to.x, EYE, to.z);
    if (s) current = s;
    jumpTo(s ? outRoom(s, at) : at, to.yaw, to.pitch);
  }

  // Off it goes. The street is built on the way, before the tram picks up speed.
  function ride(key) {
    if (zone !== cabin || cabin.ride) return;
    stops.hidden = true;
    canvas.focus({ preventScroll: true });
    cabin.ride = { key, t: 0, time: reduced ? 0 : 3.6 };
  }

  // `real` is the time that went by, however few frames there were: a slow phone gets there as soon as a fast one.
  function stepRide(dt, t, real) {
    if (zone !== cabin) {
      stops.hidden = true;
      cabin.ride = null;
      return;
    }
    const { ride: r, inside } = cabin;
    if (!r) return;
    if (r.t === 0 && byKey[r.key] && !byKey[r.key].room) {
      build(byKey[r.key]);
      renderer.compile(scene, camera);
      last = 0;
    }
    r.t += real;
    const speed = 17 * cruise(clamp(r.t / 1.6, 0, 1));
    inside.update(speed, dt);
    if (!reduced) {
      camera.position.y += Math.sin(t * 11) * 0.0035 * (speed / 17);
      camera.rotation.z = Math.sin(t * 2.3) * 0.007 * (speed / 17);
    }
    if (r.t >= r.time && !r.over) {
      r.over = true;
      getOff(r.key);
    }
  }

  for (const b of stops.querySelectorAll("[data-stop]")) b.addEventListener("click", () => ride(b.dataset.stop));

  function visit(key) {
    close();
    if (key !== "tram" || startIn !== "tram") dismissHint();
    if (key === "tram") return toTram();
    const s = byKey[key];
    if (!s) return walkTo(new THREE.Vector3(start.x, EYE, start.z), start.yaw, start.pitch);
    current = s;
    if (s.street) {
      build(s);
      return zone === s ? walkTo(outRoom(s, new THREE.Vector3(s.room.start.x, EYE, s.room.start.z)), s.room.start.yaw, s.room.start.pitch) : getOff(key);
    }
    const { at, yaw: y, pitch: p } = entrance(s);
    walkTo(at, y, p);
  }

  // Items --------------------------------------------------------------------------------------------------------------------

  const facing = (u) => new THREE.Vector3(0, 0, 1).applyQuaternion(u.homeQ).setY(0).normalize();

  function open(index) {
    index = (index + count) % count;
    build(sections.findLast((s) => index >= s.first));
    if (selected >= 0) meshes[selected].userData.spinTo = 0;
    selected = index;
    const section = (current = items[index].section);
    section.last = index;
    section.next = -1;
    showCard(items[index], index - section.first, section);
    if (section.room.fixed) frameFixed();
    else {
      const u = meshes[index].userData;
      const normal = facing(u);
      u.spin = u.spinTo = 0;
      const target = constrainIn(section, u.home.clone().addScaledVector(normal, 1.3)).setY(EYE);
      walkTo(target, Math.atan2(normal.x, normal.z), clamp(Math.atan2(u.home.y - EYE, 1.3) * 0.8, -0.5, 0.5));
    }
    setHover(-1);
    dismissHint();
    // On small screens the card can be below the fold.
    if (!stage.classList.contains("is-expanded")) stage.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }

  // From one section to the next, and around.
  function step(by) {
    dismissHint();
    if (selected >= 0) return open(selected + by);
    if (current.next >= 0) return open(by > 0 ? current.next : current.next - 1);
    if (current.last >= 0) return open(current.last + by);
    open(by > 0 ? current.first : current.first + current.items.length - 1);
  }

  // Stands where the whole painting fits between the buttons and the card, which repeats the words when they would be too small to read.
  function frameFixed() {
    const { w, h, font } = items[selected].frame;
    const u = meshes[selected].userData;
    const normal = facing(u);
    const H = stage.clientHeight;
    const view = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); // visible height at a distance of 1
    const text = ui("text");
    const frame = stage.getBoundingClientRect();
    // The row of areas is there by the time you are.
    const top = stage.querySelector(".fav-places").getBoundingClientRect().bottom - frame.top + (areasOf(items[selected].section).length ? 42 : 0);
    let free, dist;
    // Next to the painting, where there is room for both.
    const beside = (ui("card").getBoundingClientRect().left - frame.left) / frame.width;
    if (beside > 0.5) {
      free = H - top - 84;
      dist = Math.min(items[selected].section.room.reach, Math.max((h * H) / (free * view), w / (view * camera.aspect * beside * 0.92), 1.4));
      const aside = (0.5 - beside / 2) * view * camera.aspect * dist;
      const eye = Math.max(0.35, u.home.y + ((top - 84) / 2 / H) * view * dist);
      const at = u.home.clone().addScaledVector(normal, dist).setY(eye);
      return walkTo(at.add(new THREE.Vector3(normal.z, 0, -normal.x).multiplyScalar(aside)), Math.atan2(normal.x, normal.z), 0);
    }
    const solve = () => {
      free = Math.max(H * 0.3, ui("card").getBoundingClientRect().top - frame.top - top);
      dist = Math.max((h * H) / (free * 0.95 * view), w / (view * camera.aspect * 0.95), 1.4);
      dist = Math.min(dist, items[selected].section.room.reach);
    };
    text.hidden = true;
    solve();
    if ((font * H) / (view * dist) < 14) {
      text.hidden = false;
      text.scrollTop = 0;
      solve();
    }
    const shift = ((H - free - 2 * top) / 2 / H) * view * dist;
    const eye = Math.max(0.35, u.home.y - shift);
    walkTo(u.home.clone().addScaledVector(normal, dist).setY(eye), Math.atan2(normal.x, normal.z), Math.atan2(u.home.y - shift - eye, dist));
  }

  // Away from a painting, back to eye level.
  function stepBack() {
    if (selected < 0 || !current.room.fixed) return;
    const u = meshes[selected].userData;
    if (zone !== current) return void (walk = null);
    const target = u.home.clone().addScaledVector(facing(u), Math.min(current.room.reach, Math.max(pos.distanceTo(u.home), 4.6)));
    walkTo(constrainIn(current, target).setY(EYE), yaw, 0.04);
  }

  function close() {
    if (selected < 0) return;
    meshes[selected].userData.spinTo = 0;
    selected = -1;
    stage.classList.remove("has-card");
    ui("card").hidden = true;
  }

  function showCard(item, i, section) {
    const painting = !!item.text;
    stage.classList.toggle("fav-stage--street", !!section.street);
    for (const s of sections) stage.classList.toggle(`fav-stage--${s.key}`, s === section);
    const area = areasOf(section).findLast((a) => i >= a.first);
    ui("count").textContent = area ? `${area.name} ${i - area.first + 1} / ${area.items.length}` : `${i + 1} / ${section.items.length}`;
    ui("title").textContent = item.title;
    ui("subtitle").textContent = item.subtitle || "";
    ui("subtitle").hidden = painting && !item.subtitle;
    ui("link").hidden = painting;
    ui("text").hidden = !painting;
    ui("text").textContent = painting ? item.text : "";
    ui("text").lang = item.lang || "";
    ui("close").setAttribute("aria-label", section.room.fixed ? "Step back" : "Put it back");
    if (!painting) {
      ui("link").href = item.url;
      ui("link").textContent = section.linkLabel;
    }
    // The plain image stands in when WebGL was not allowed to use the cover.
    const img = ui("cover");
    img.hidden = true;
    img.onload = null;
    if (!painting && !item.coverInScene && item.image) {
      img.onload = () => (img.hidden = img.naturalWidth < 20 || item.coverInScene === true);
      img.src = item.image;
    }
    ui("card").hidden = false;
    stage.classList.add("has-card");
  }

  const held = new THREE.Vector3();
  const heldQ = new THREE.Quaternion();
  const spinQ = new THREE.Quaternion();

  function stepItems(dt, t) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 5.5);
    const portrait = camera.aspect < 0.95;
    meshes.forEach((mesh, i) => {
      const u = mesh.userData;
      const { room } = items[i].section;
      const isOpen = i === selected;
      // Leave the shelf only once the walk is nearly over.
      const ready = isOpen && (!walk || walk.left < Math.min(1.6, walk.total * 0.4) + 0.01);
      u.out += ((ready ? 1 : 0) - u.out) * k;
      u.lift += ((i === hovered && !isOpen ? 1 : 0) - u.lift) * k;
      u.spin += (u.spinTo - u.spin) * k;
      if (room.fixed) return room.highlight(mesh, u.lift);
      if (u.out < 0.001 && u.lift < 0.001) {
        mesh.position.copy(u.home);
        mesh.quaternion.copy(u.homeQ);
        return;
      }
      const fill = portrait ? 0.4 : 0.6;
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const dist = Math.max(room.itemHeight / (2 * halfH * fill), portrait ? 0.34 / (2 * halfH * camera.aspect * 0.62) : 0);
      held.set(portrait ? 0 : -halfH * dist * Math.min(camera.aspect, 1.9) * 0.36, portrait ? halfH * dist * 0.34 : 0, -dist);
      held.applyQuaternion(camera.quaternion).add(camera.position);
      const sway = reduced || !isOpen ? 0 : Math.sin(t * 0.9) * 0.09 + 0.14;
      spinQ.setFromAxisAngle(UP, u.spin + sway);
      heldQ.copy(camera.quaternion).multiply(spinQ);
      mesh.position.copy(u.home).addScaledVector(facing(u), u.lift * 0.09);
      mesh.position.lerp(held, u.out);
      mesh.quaternion.copy(u.homeQ).slerp(heldQ, u.out);
    });
  }

  // Pointer and keyboard -------------------------------------------------------------------------------------------------------

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const floor = new THREE.Plane(UP, 0);

  // What is under the pointer: an item or a place. From inside a room, only what is in it.
  function under(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const targets = zone
      ? [...zone.held.children, ...(zone.room.occluders || []), ...(zone.room.portals || [])]
      : [...rooms.flatMap((s) => [...s.held.children, ...(s.room.occluders || [])]), ...piazza.portals];
    // An item in your hand is in front of everything.
    if (selected >= 0 && ray.intersectObject(meshes[selected], false).length && !items[selected].section.room.fixed) return { index: selected };
    const hit = ray.intersectObjects(targets, false)[0];
    if (!hit) return {};
    const { index, place } = hit.object.userData;
    // The ground in front of a building is still ground.
    if (place) {
      const ground = ray.ray.intersectPlane(floor, new THREE.Vector3());
      if (ground && ground.distanceTo(ray.ray.origin) < hit.distance) return {};
    }
    return { index, place };
  }

  function setHover(index, e, place) {
    hovered = index;
    const tip = ui("tip");
    const on = index >= 0 || !!place;
    canvas.style.cursor = on ? "pointer" : "";
    tip.hidden = !on;
    if (!on || !e) return;
    tip.textContent = place === "tram" ? "Take the tram" : place ? `Go to the ${PLACES[place].label.toLowerCase()}` : items[index].title;
    const r = stage.getBoundingClientRect();
    tip.style.transform = `translate(${clamp(e.clientX - r.left, 90, r.width - 90)}px, ${e.clientY - r.top}px)`;
  }

  function dismissHint() {
    stage.classList.add("is-explored");
  }

  function walkToFloor() {
    const point = ray.ray.intersectPlane(floor, new THREE.Vector3());
    if (!point) return;
    const target = pos.clone().add(
      point
        .sub(pos)
        .setY(0)
        .clampLength(0, zone && !zone.street ? 7 : 12)
    );
    if (zone === cabin) return;
    if (zone && !zone.street) {
      // Out of the room only through the door.
      const a = inRoom(zone, pos);
      const b = inRoom(zone, target);
      const edge = zone.room.front - 0.3;
      if (b.z > edge && a.z < edge) {
        const x = a.x + ((b.x - a.x) * (edge - a.z)) / (b.z - a.z);
        if (Math.abs(x - zone.opening.x) > zone.opening.w / 2) return walkTo(constrainIn(zone, target).setY(EYE));
      } else if (b.z <= edge) return walkTo(constrainIn(zone, target).setY(EYE));
    }
    walkTo(constrain(target).setY(EYE));
  }

  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const spin = selected >= 0 && !current.room.fixed && under(e).index === selected;
    drag = { x: e.clientX, y: e.clientY, moved: 0, spin };
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) {
      if (e.pointerType === "mouse") {
        const { index = -1, place } = under(e);
        setHover(index === selected ? -1 : index, e, place);
      }
      return;
    }
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved < 6) return;
    setHover(-1);
    dismissHint();
    if (drag.spin && selected >= 0) {
      meshes[selected].userData.spinTo += dx * 0.012;
      return;
    }
    const speed = (e.pointerType === "mouse" ? 1.5 : 2.4) / canvas.clientHeight;
    yaw += dx * speed;
    pitch = clamp(pitch + dy * speed, -0.9, 0.9);
    if (walk) {
      walk.free = true;
      walk.dYaw = walk.dPitch = 0;
      walk.yaw0 = yaw;
      walk.pitch0 = pitch;
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    const wasClick = drag && drag.moved < 6;
    drag = null;
    if (!wasClick) return;
    dismissHint();
    const { index = -1, place } = under(e);
    if (index >= 0) return index === selected ? undefined : open(index);
    if (selected >= 0) {
      stepBack();
      return close();
    }
    if (place) return visit(place);
    walkToFloor();
  });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("pointerleave", () => !drag && setHover(-1));

  const MOVE = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"];
  canvas.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "shift") return void keys.add(key);
    if (!MOVE.includes(key)) return;
    e.preventDefault();
    e.stopPropagation();
    dismissHint();
    // With an item in hand, left and right go through the collection.
    if (selected >= 0 && (key === "arrowleft" || key === "arrowright")) {
      if (!e.repeat) step(key === "arrowright" ? 1 : -1);
      return;
    }
    keys.add(key);
  });
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());
  canvas.addEventListener("blur", () => keys.clear());
  stage.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (selected >= 0) {
      stepBack();
      close();
      canvas.focus({ preventScroll: true });
    } else if (stage.classList.contains("is-expanded")) setExpanded(false);
  });

  ui("next").addEventListener("click", () => step(1));
  ui("prev").addEventListener("click", () => step(-1));
  ui("close").addEventListener("click", () => {
    stepBack();
    close();
    canvas.focus({ preventScroll: true });
  });
  for (const b of stage.querySelectorAll("[data-place]")) b.addEventListener("click", () => visit(b.dataset.place));

  // iPhones have no fullscreen for elements, so this pins the stage over the page instead.
  function setExpanded(on) {
    stage.classList.toggle("is-expanded", on);
    document.documentElement.classList.toggle("fav-locked", on);
    ui("expand").setAttribute("aria-pressed", String(on));
    ui("expand").setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
    if (!on) stage.scrollIntoView({ block: "center" });
  }
  ui("expand").addEventListener("click", () => setExpanded(!stage.classList.contains("is-expanded")));

  // Loop ------------------------------------------------------------------------------------------------------------------------

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.95 ? 74 : 60;
    camera.updateProjectionMatrix();
    if (selected >= 0 && current.room.fixed) frameFixed();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // What is behind a wall can't be seen, whatever the frustum says.
  const look = new THREE.Vector3();
  function stepVisible() {
    camera.getWorldDirection(look);
    const far = awayAt(camera.position);
    square.visible = !far;
    for (const s of away) s.group.visible = s.held.visible = s === far;
    // The sky is over wherever you are; in a street it is further away than the end of it.
    sky.position.set(far ? camera.position.x : 0, 0, far ? camera.position.z : 0);
    sky.scale.setScalar(far ? 1.4 : 1);
    if (far) for (const s of rooms) s.group.visible = s.held.visible = false;
    if (far) return;
    for (const s of rooms) {
      let seen = s === zone || (s.room.open && !zone); // over the parapet there is no wall in between
      if (!seen) {
        const door = doorPoint(s, 0).sub(camera.position);
        const far = door.length();
        const front = piazza.sides[s.key].worldToLocal(camera.position.clone());
        // From the square: in front of the building, and with its door not behind you.
        seen = front.z > -0.6 && (far < 6 || door.dot(look) / far > (camera.aspect > 1.4 ? 0.1 : 0.35));
        if (seen && zone) seen = doorPoint(zone, 0).sub(camera.position).dot(look) > 0;
      }
      s.group.visible = s.held.visible = seen;
    }
  }

  // Textures go to the GPU a few at a time, before they come into view.
  const stepUploads = () => {
    for (let i = 0; i < 2 && uploads.length; i++) {
      const tex = uploads.shift();
      if (tex.onUpdate) renderer.initTexture(tex);
    }
  };

  // The other rooms are built one by one while nothing moves, or at the latest when you head for the door.
  let quiet = 0;
  function stepBuilding(dt) {
    // The streets only once you are in the tram, and the rooms only once you are out of it.
    const far = !!awayAt(pos);
    const next = sections.find((s) => !s.room && !!s.street === far && (!far || zone === cabin));
    if (!next || jump || cabin.ride) return;
    quiet = walk || drag || keys.size ? 0 : quiet + dt;
    const leaving = !zone || far || inRoom(zone, pos).z > zone.room.front - 0.6;
    if (quiet < (startIn ? 1 : 0.15) && !(leaving && startIn)) return;
    quiet = 0;
    build(next);
    renderer.compile(scene, camera);
    last = 0;
  }

  let last = 0;
  let time = 0;
  let slow = 0;
  function frame(now) {
    const raw = last ? (now - last) / 1000 : 0.016;
    last = now;
    const dt = clamp(raw, 0, 0.05);
    time += dt;
    // Trade sharpness for smoothness on machines that struggle.
    slow = !uploads.length && raw > 0.03 && raw < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && pixelRatio > 0.8) {
      pixelRatio = Math.max(0.8, pixelRatio * 0.8);
      slow = 0;
      resize();
    }
    stepUploads();
    stepKeys(dt);
    if (walk) stepWalk(dt);
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0);
    stepRide(dt, time, clamp(raw, 0, 0.5));
    stepJump(dt);
    camera.updateMatrixWorld();
    setZone(zoneAt(pos));
    stepAreas();
    stepAir(dt);
    stepLamps(dt);
    stepVisible();
    stepItems(dt, time);
    if (square.visible) piazza.update(time, dt, camera.position);
    for (const s of rooms) if (s.group.visible) s.room.update(time, dt);
    renderer.render(scene, camera);
    stepBuilding(dt);
  }

  if (startIn === "tram") {
    const { seat } = cabin.inside;
    pos.set(APART + seat.x, seat.y, seat.z);
    ({ yaw, pitch } = seat);
    setZone(cabin);
    current = sections.find((s) => s.street);
    showStops();
  } else if (byKey[startIn]) {
    current = byKey[startIn];
    const from = entrance(current);
    pos.copy(from.at);
    ({ yaw, pitch } = from);
    setZone(current);
  }
  camera.position.copy(pos);
  camera.rotation.set(pitch, yaw, 0);
  camera.updateMatrixWorld();
  stepAir(0, true);
  stepLamps(0, true);
  stepVisible();
  renderer.compile(scene, camera);

  let onScreen = true;
  const setRunning = () => {
    last = 0;
    renderer.setAnimationLoop(onScreen && !document.hidden ? frame : null);
  };
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    setRunning();
  }).observe(stage);
  document.addEventListener("visibilitychange", setRunning);
  canvas.addEventListener("webglcontextlost", () => stage.classList.add("is-unavailable"));
  setRunning();

  return {
    open,
    close,
    visit,
    ride,
    renderer,
    camera,
    frame,
    state: () => ({ pos, yaw, pitch, zone: zone && zone.key, walking: !!walk, built: rooms.length }),
  };
}
