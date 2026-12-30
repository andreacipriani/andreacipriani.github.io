// Everything here is drawn on canvases, so the rooms need no image downloads.
import * as THREE from "./three.min.js";

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

export function canvasTexture(w, h, draw, { repeat, srgb = true } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  return tex;
}

// Largest font size at which the text wraps into the box, and its lines.
export function fitText(g, text, font, maxW, maxH, start, min = 12, leading = 1.12) {
  const words = text.split(/\s+/).filter(Boolean);
  for (let size = start; ; size -= 2) {
    g.font = font.replace("$", size);
    const lines = [];
    let line = "";
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (line && g.measureText(next).width > maxW) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    const fits = lines.length * size * leading <= maxH && lines.every((l) => g.measureText(l).width <= maxW);
    if (fits || size <= min) return { size, lines, step: size * leading };
  }
}

export function wood(base, grain, seed = 1, repeat) {
  return canvasTexture(
    512,
    512,
    (g, w, h) => {
      const r = seeded(seed);
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        const y = r() * h;
        g.globalAlpha = 0.04 + r() * 0.13;
        g.strokeStyle = r() > 0.4 ? grain : "#000";
        g.lineWidth = 0.5 + r() * 2.2;
        g.beginPath();
        const bend = (r() - 0.5) * 10;
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + bend, w * 0.7, y - bend, w, y);
        g.stroke();
      }
      g.globalAlpha = 1;
    },
    { repeat }
  );
}

export function glow(color) {
  return canvasTexture(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

// Loads the first cover that works. WebGL may only use an image whose server allows it (CORS), so this can come up
// empty; the drawn cover then stays on the object and the card shows the plain image instead.
export function loadCover(urls, onLoad) {
  const [url, ...rest] = urls;
  if (!url) return;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    // Open Library answers with a 1x1 image when it has no cover.
    if (img.naturalWidth < 20) return loadCover(rest, onLoad);
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    onLoad(tex, img.naturalWidth / img.naturalHeight);
  };
  img.onerror = () => loadCover(rest, onLoad);
  // Its own address, so that it never gets the copy the plain list left in the cache: that one was fetched without CORS
  // and WebGL would refuse it.
  img.src = `${url}${url.includes("?") ? "&" : "?"}3d`;
}
