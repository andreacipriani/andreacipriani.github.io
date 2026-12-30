// A small first-person world: look around, walk, pick an item off the shelf. The rooms are in library.js,
// videostore.js and gallery.js. In a room with `fixed` items they stay put, and the camera goes to them instead.
import * as THREE from "./three.min.js";

const EYE = 1.62;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createWorld(stage, items, buildRoom) {
  const ui = (name) => stage.querySelector(`[data-ui="${name}"]`);
  const canvas = ui("canvas");
  const coarse = matchMedia("(pointer: coarse)").matches;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  let pixelRatio = Math.min(devicePixelRatio || 1, coarse ? 1.6 : 2);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 80);
  camera.rotation.order = "YXZ";
  const room = buildRoom({ scene, items, reduced, coarse });
  renderer.toneMappingExposure = room.exposure || 1;

  const pos = room.start.position.clone().setY(EYE);
  let yaw = room.start.yaw || 0;
  let pitch = room.start.pitch || 0;
  let walk = null;
  let velocity = new THREE.Vector3();
  let selected = -1;
  let lastVisited = -1;
  let hovered = -1;
  const keys = new Set();

  room.meshes.forEach((mesh, i) => {
    mesh.userData = { index: i, home: mesh.position.clone(), homeQ: mesh.quaternion.clone(), out: 0, lift: 0, spin: 0, spinTo: 0 };
  });

  // Moving -------------------------------------------------------------------------------------------------------------

  function walkTo(target, lookYaw, lookPitch) {
    const points = [pos.clone(), ...room.route(pos, target), room.fixed ? target.clone() : target.clone().setY(EYE)];
    const lengths = [0];
    for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
    const total = lengths[lengths.length - 1];
    walk = {
      points,
      lengths,
      total,
      t: 0,
      time: reduced ? 0.001 : clamp(0.7 + total * 0.17, 0.8, 3),
      yaw0: yaw,
      dYaw: lookYaw === undefined ? 0 : wrapAngle(lookYaw - yaw),
      pitch0: pitch,
      dPitch: lookPitch === undefined ? 0 : lookPitch - pitch,
    };
  }

  function stepWalk(dt) {
    walk.t = Math.min(1, walk.t + dt / walk.time);
    const e = ease(walk.t);
    const d = e * walk.total;
    let i = 1;
    while (i < walk.lengths.length - 1 && walk.lengths[i] < d) i++;
    const span = walk.lengths[i] - walk.lengths[i - 1] || 1;
    pos.lerpVectors(walk.points[i - 1], walk.points[i], clamp((d - walk.lengths[i - 1]) / span, 0, 1));
    yaw = walk.yaw0 + walk.dYaw * e;
    pitch = walk.pitch0 + walk.dPitch * e;
    if (walk.t === 1) walk = null;
  }

  function stepKeys(dt) {
    const f = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
    const s = (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0);
    const turn = (keys.has("arrowleft") ? 1 : 0) - (keys.has("arrowright") ? 1 : 0);
    if (turn) yaw += turn * dt * 1.7;
    const want = new THREE.Vector3(-Math.sin(yaw) * f + Math.cos(yaw) * s, 0, -Math.cos(yaw) * f - Math.sin(yaw) * s);
    if (want.lengthSq()) {
      want.normalize().multiplyScalar(2.9);
      walk = null;
      if (selected >= 0) close();
    }
    velocity.lerp(want, 1 - Math.exp(-dt * 9));
    if (velocity.lengthSq() < 1e-4) return;
    if (!walk) pos.y += (EYE - pos.y) * (1 - Math.exp(-dt * 4));
    pos.addScaledVector(velocity, dt);
    room.constrain(pos);
  }

  // Items --------------------------------------------------------------------------------------------------------------

  function open(index) {
    index = (index + items.length) % items.length;
    if (room.fixed) return openFixed(index);
    const mesh = room.meshes[index];
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.userData.homeQ).setY(0).normalize();
    if (selected >= 0) room.meshes[selected].userData.spinTo = 0;
    selected = lastVisited = index;
    mesh.userData.spin = mesh.userData.spinTo = 0;
    const target = mesh.userData.home.clone().addScaledVector(normal, 1.3);
    room.constrain(target);
    const dy = mesh.userData.home.y - EYE;
    walkTo(target, Math.atan2(normal.x, normal.z), clamp(Math.atan2(dy, 1.3) * 0.8, -0.5, 0.5));
    showCard(items[index], index);
    opened();
  }

  function opened() {
    setHover(-1);
    dismissHint();
    // On small screens the card can be below the fold.
    if (!stage.classList.contains("is-expanded")) stage.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" });
  }

  function openFixed(index) {
    selected = lastVisited = index;
    showCard(items[index], index);
    frameFixed();
    opened();
  }

  // Stands where the whole item fits above the card. The card repeats the words when they would be too small to read.
  function frameFixed() {
    const { w, h, font } = items[selected].frame;
    const { home, homeQ } = room.meshes[selected].userData;
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(homeQ);
    const H = stage.clientHeight;
    const view = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); // visible height at a distance of 1
    const text = ui("text");
    let free, dist;
    const solve = () => {
      free = Math.max(H * 0.3, ui("card").getBoundingClientRect().top - stage.getBoundingClientRect().top);
      dist = Math.max((h * H) / (free * 0.95 * view), w / (view * camera.aspect * 0.95), 1.4);
      dist = Math.min(dist, room.reach);
    };
    text.hidden = true;
    solve();
    if ((font * H) / (view * dist) < 14) {
      text.hidden = false;
      text.scrollTop = 0;
      solve();
    }
    const shift = ((H - free) / 2 / H) * view * dist;
    // Low ones: look down rather than sink into the floor.
    const eye = Math.max(0.35, home.y - shift);
    const target = home.clone().addScaledVector(normal, dist).setY(eye);
    walkTo(target, Math.atan2(normal.x, normal.z), Math.atan2(home.y - shift - eye, dist));
  }

  // Back to eye level, a little further away.
  function stepBack() {
    if (!room.fixed || selected < 0) return;
    const { home, homeQ } = room.meshes[selected].userData;
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(homeQ);
    const target = home.clone().addScaledVector(normal, Math.min(room.reach, Math.max(pos.distanceTo(home), 4.6)));
    walkTo(room.constrain(target.setY(EYE)), yaw, 0.04);
  }

  function close() {
    if (selected < 0) return;
    room.meshes[selected].userData.spinTo = 0;
    selected = -1;
    stage.classList.remove("has-card");
    ui("card").hidden = true;
  }

  function showCard(item, index) {
    ui("title").textContent = item.title;
    if (room.fixed) {
      ui("text").textContent = item.text;
      ui("text").lang = item.lang;
      ui("count").textContent = `${index + 1} / ${items.length}`;
      ui("card").hidden = false;
      stage.classList.add("has-card");
      return;
    }
    ui("subtitle").textContent = item.subtitle || "";
    ui("count").textContent = `${index + 1} / ${items.length}`;
    ui("link").href = item.url;
    ui("card").hidden = false;
    // The plain image stands in when WebGL was not allowed to use the cover.
    const img = ui("cover");
    img.hidden = true;
    if (!item.coverInScene && item.image) {
      img.onload = () => (img.hidden = img.naturalWidth < 20 || item.coverInScene === true);
      img.src = item.image;
    }
    stage.classList.add("has-card");
  }

  const held = new THREE.Vector3();
  const heldQ = new THREE.Quaternion();
  const spinQ = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);

  function stepItems(dt, t) {
    const k = reduced ? 1 : 1 - Math.exp(-dt * 5.5);
    const portrait = camera.aspect < 0.95;
    room.meshes.forEach((mesh, i) => {
      const u = mesh.userData;
      const isOpen = i === selected;
      // Leave the shelf only once the walk is nearly over.
      const ready = isOpen && (!walk || walk.t > 0.55);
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
      held.set(portrait ? 0 : -halfH * dist * Math.min(camera.aspect, 1.9) * 0.36, portrait ? halfH * dist * 0.48 : 0, -dist);
      held.applyQuaternion(camera.quaternion).add(camera.position);
      const sway = reduced || !isOpen ? 0 : Math.sin(t * 0.9) * 0.09 + 0.14;
      spinQ.setFromAxisAngle(UP, u.spin + sway);
      heldQ.copy(camera.quaternion).multiply(spinQ);
      mesh.position.copy(u.home);
      mesh.position.addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(u.homeQ), u.lift * 0.09);
      mesh.position.lerp(held, u.out);
      mesh.quaternion.copy(u.homeQ).slerp(heldQ, u.out);
    });
  }

  // Pointer and keyboard -------------------------------------------------------------------------------------------------

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const floor = new THREE.Plane(UP, 0);

  function aim(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }

  function itemAt(e) {
    aim(e);
    const hit = ray.intersectObjects([...room.meshes, ...(room.occluders || [])], false)[0];
    return hit && hit.object.userData.index !== undefined ? hit.object.userData.index : -1;
  }

  function setHover(index, e) {
    hovered = index;
    const tip = ui("tip");
    canvas.style.cursor = index >= 0 ? "pointer" : "";
    tip.hidden = index < 0;
    if (index < 0) return;
    tip.textContent = items[index].title;
    const r = stage.getBoundingClientRect();
    tip.style.transform = `translate(${clamp(e.clientX - r.left, 90, r.width - 90)}px, ${e.clientY - r.top}px)`;
  }

  function dismissHint() {
    stage.classList.add("is-explored");
  }

  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0, spin: !room.fixed && selected >= 0 && itemAt(e) === selected };
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) {
      if (e.pointerType === "mouse") {
        const i = itemAt(e);
        setHover(i === selected ? -1 : i, e);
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
      room.meshes[selected].userData.spinTo += dx * 0.012;
      return;
    }
    if (walk) {
      walk.dYaw = walk.dPitch = 0;
      walk.yaw0 = yaw;
      walk.pitch0 = pitch;
    }
    const speed = (e.pointerType === "mouse" ? 1.5 : 2.4) / canvas.clientHeight;
    yaw += dx * speed;
    pitch = clamp(pitch + dy * speed, -0.9, 0.9);
    if (walk) {
      walk.yaw0 = yaw;
      walk.pitch0 = pitch;
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    const wasClick = drag && drag.moved < 6;
    drag = null;
    if (!wasClick) return;
    dismissHint();
    const i = itemAt(e);
    if (i >= 0 && i !== selected) return open(i);
    if (i >= 0) return;
    if (selected >= 0) {
      stepBack();
      return close();
    }
    const point = ray.ray.intersectPlane(floor, new THREE.Vector3());
    if (!point) return;
    const step = point.sub(pos).setY(0).clampLength(0, 7);
    walkTo(room.constrain(pos.clone().add(step).setY(EYE)));
  });
  canvas.addEventListener("pointercancel", () => (drag = null));
  canvas.addEventListener("pointerleave", () => !drag && setHover(-1));

  const MOVE = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"];
  canvas.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (!MOVE.includes(key)) return;
    e.preventDefault();
    e.stopPropagation();
    dismissHint();
    // With an item in hand, left and right go through the collection.
    if (selected >= 0 && (key === "arrowleft" || key === "arrowright")) {
      if (!e.repeat) open(selected + (key === "arrowright" ? 1 : -1));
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
    } else setExpanded(false);
  });

  ui("next").addEventListener("click", () => open(lastVisited + 1));
  ui("prev").addEventListener("click", () => open(lastVisited < 0 ? items.length - 1 : lastVisited - 1));
  ui("close").addEventListener("click", () => {
    stepBack();
    close();
    canvas.focus({ preventScroll: true });
  });

  // iPhones have no fullscreen for elements, so this pins the stage over the page instead.
  function setExpanded(on) {
    stage.classList.toggle("is-expanded", on);
    document.documentElement.classList.toggle("fav-locked", on);
    ui("expand").setAttribute("aria-pressed", String(on));
    ui("expand").setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
    if (!on) stage.scrollIntoView({ block: "center" });
  }
  ui("expand").addEventListener("click", () => setExpanded(!stage.classList.contains("is-expanded")));

  // Loop ---------------------------------------------------------------------------------------------------------------

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.95 ? 74 : 60;
    camera.updateProjectionMatrix();
    if (room.fixed && selected >= 0) frameFixed();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  let last = 0;
  let time = 0;
  let slow = 0;
  function frame(now) {
    const raw = last ? (now - last) / 1000 : 0.016;
    last = now;
    const dt = Math.min(raw, 0.05);
    time += dt;
    // Trade sharpness for smoothness on machines that struggle.
    slow = raw > 0.03 && raw < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && pixelRatio > 0.8) {
      pixelRatio = Math.max(0.8, pixelRatio * 0.8);
      slow = 0;
      resize();
    }
    stepKeys(dt);
    if (walk) stepWalk(dt);
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
    stepItems(dt, time);
    if (room.update) room.update(time, dt);
    renderer.render(scene, camera);
  }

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

  return { open, close };
}
