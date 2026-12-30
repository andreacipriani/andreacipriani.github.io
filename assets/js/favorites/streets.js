// The stops of the tram: a night street for each city in _data/spots.yml, where every place is a lit storefront. The street
// runs towards -z from the tram, with the shops on both sides in the order of the list, one group after the other.
import * as THREE from "./three.min.js";
import { Batch } from "./batch.js";
import { buildTram, TRAM } from "./tram.js";
import { canvasTexture, fitText, glow, hash, seeded } from "./textures.js";

const FRONT = 5; // from the middle of the street to the shops
const WALK = 3.1; // how far from the middle you can go
const PITCH = 5.2; // from one shop to the next
const SHOP = 3.55; // height of the ground floor
const OPEN = 4.5; // width of a shop window
const FLOORS = 3;

export const KINDS = {
  restaurant: "Restaurant",
  cafe: "Café",
  bar: "Bar",
  "street food": "Street food",
  gelato: "Gelato",
  sight: "Art and sightseeing",
};

const LOOK = {
  newyork: {
    walls: ["#6e3527", "#7d4a35", "#5a3a34", "#8a5a42", "#4c4644"],
    road: "#24262c",
    trim: ["#1d2a26", "#2a1f1c", "#1c2433", "#3a1f20", "#22242a"],
    lamp: "#ffd9a6",
    brick: true,
  },
  milano: {
    walls: ["#c99a4e", "#d3ae6c", "#b9794a", "#c7b089", "#a96a4a"],
    road: "#2b2a30",
    trim: ["#20382e", "#4a2a1c", "#5c1f22", "#1f2f48", "#33302c"],
    lamp: "#ffc987",
  },
};

const FACES = [
  "700 $px 'Roboto Slab', Georgia, serif",
  "italic 700 $px Georgia, serif",
  "900 $px Roboto, Arial, sans-serif",
  "400 $px 'Special Elite', monospace",
  "400 $px 'IM Fell', Georgia, serif",
  "400 $px 'Caveat Brush', cursive",
];
const NEON = ["#ff4f9a", "#35d6ff", "#ffb03a", "#7dff9a", "#ff6a4a", "#c08cff"];
const AWNING = ["#a8322c", "#1f5a48", "#22508a", "#c98a1e", "#7a2f52", "#33383f"];

// What is behind the window -------------------------------------------------------------------------------------------------

function interior(kind, seed) {
  return canvasTexture(560, 360, (g, w, h) => {
    const r = seeded(seed);
    const pick = (list) => list[Math.floor(r() * list.length)];
    const wash = (top, bottom) => {
      const c = g.createLinearGradient(0, 0, 0, h);
      c.addColorStop(0, top);
      c.addColorStop(1, bottom);
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
    };
    const box = (x, y, bw, bh, c) => {
      g.fillStyle = c;
      g.fillRect(x, y, bw, bh);
    };
    const disc = (x, y, radius, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, radius, 0, 7);
      g.fill();
    };
    const pendant = (x, y, c = "#fff0c4") => {
      box(x - 1, 0, 2, y, "#2a1a10");
      const s = g.createRadialGradient(x, y + 8, 2, x, y + 8, 85);
      s.addColorStop(0, "rgba(255,226,160,.75)");
      s.addColorStop(1, "rgba(255,200,110,0)");
      g.fillStyle = s;
      g.fillRect(x - 90, y - 80, 180, 180);
      g.fillStyle = "#3a241a";
      g.beginPath();
      g.moveTo(x - 6, y - 14);
      g.lineTo(x + 6, y - 14);
      g.lineTo(x + 20, y + 4);
      g.lineTo(x - 20, y + 4);
      g.fill();
      disc(x, y + 7, 7, c);
    };
    const bottles = (x, y, bw) => {
      for (let bx = x + 4; bx < x + bw - 8; bx += 11 + r() * 5) {
        const tall = 26 + r() * 15;
        g.globalAlpha = 0.9;
        box(bx, y - tall, 8, tall, pick(["#2f6b45", "#a65a1c", "#d8a83a", "#6b2230", "#cfe0d8", "#36587a"]));
        box(bx + 2.5, y - tall - 10, 3, 10, "#d8c08a");
        g.globalAlpha = 1;
      }
    };
    const person = (x, y, s, c) => {
      disc(x, y - 46 * s, 13 * s, c);
      g.beginPath();
      g.ellipse(x, y, 25 * s, 36 * s, 0, Math.PI, 0);
      g.fill();
    };

    if (kind === "bar") {
      const glowAt = pick(["#ff9a3c", "#ff5a7a", "#ffb45c"]);
      wash("#2a1016", "#140a10");
      const c = g.createLinearGradient(0, 50, 0, 240);
      c.addColorStop(0, "rgba(0,0,0,0)");
      c.addColorStop(0.6, glowAt);
      c.addColorStop(1, "#5a2414");
      g.fillStyle = c;
      g.fillRect(70, 50, w - 140, 185);
      for (const y of [110, 168, 226]) {
        bottles(74, y, w - 148);
        box(70, y, w - 140, 5, "#2a130c");
      }
      for (let i = 0; i < 3; i++) person(130 + i * 140 + r() * 40, 268, 1, "#0d0709");
      box(0, 262, w, 98, "#321a12");
      box(0, 258, w, 9, "#c98a4a");
      for (let x = 60; x < w; x += 110) box(x, 300, 34, 8, "#c0392b"), box(x + 14, 308, 6, 52, "#0c0808");
      pendant(120, 66);
      pendant(280, 58);
      pendant(440, 66);
    } else if (kind === "cafe") {
      wash("#e8c48c", "#8a5228");
      box(56, 60, 200, 118, "#26332c");
      g.fillStyle = "rgba(255,255,255,.75)";
      for (let i = 0; i < 5; i++) {
        g.fillRect(72, 80 + i * 18, 60 + r() * 60, 4);
        g.fillRect(216, 80 + i * 18, 22, 4);
      }
      for (const y of [106, 160]) {
        box(300, y, 210, 6, "#5a3018");
        for (let x = 310; x < 500; x += 24) box(x, y - 18, 15, 18, pick(["#fff6e2", "#c4553a", "#33564a", "#e4b04a"]));
      }
      box(0, 236, w, 124, "#6b3a1e");
      box(0, 230, w, 9, "#f0dfc0");
      // The espresso machine, and pastries under glass.
      box(90, 172, 130, 58, "#c4cacb");
      box(98, 182, 114, 14, "#3a4042");
      box(112, 200, 10, 16, "#26292a");
      box(182, 200, 10, 16, "#26292a");
      disc(155, 164, 9, "#d8b04a");
      box(300, 178, 190, 52, "rgba(255,245,215,.55)");
      for (let x = 316; x < 480; x += 27) {
        g.fillStyle = pick(["#c9822e", "#a85a1e", "#e0a850"]);
        g.beginPath();
        g.ellipse(x, 220, 11, 7, 0, 0, 7);
        g.fill();
      }
      person(262, 232, 0.95, "#3a2016");
      pendant(140, 40);
      pendant(400, 40);
    } else if (kind === "gelato") {
      wash("#fff0e2", "#f3b8b4");
      for (let x = 0; x < w; x += 40) box(x, 0, 20, 90, "rgba(240,120,130,.28)");
      box(0, 205, w, 155, "#f7f2ea");
      box(0, 198, w, 9, "#d6dce0");
      const flavours = ["#f7e6b0", "#5a3320", "#f29ab0", "#bfe0a4", "#fff8ec", "#e8a24a", "#c23a4a", "#c9a27a"];
      for (let i = 0; i < 8; i++) {
        const x = 40 + i * 62;
        box(x - 26, 214, 54, 44, "#b8c0c6");
        g.fillStyle = flavours[(i + Math.floor(seed)) % 8];
        g.beginPath();
        g.ellipse(x, 222, 24, 18, 0, 0, 7);
        g.fill();
      }
      person(280, 200, 1, "#8a4a4a");
      for (const x of [110, 440]) {
        g.fillStyle = "#d39a52";
        g.beginPath();
        g.moveTo(x - 20, 122);
        g.lineTo(x + 20, 122);
        g.lineTo(x, 184);
        g.fill();
        disc(x - 10, 114, 17, flavours[2]);
        disc(x + 10, 114, 17, flavours[0]);
        disc(x, 96, 17, flavours[3]);
      }
    } else if (kind === "street food") {
      wash("#f2b04c", "#8c2f1a");
      for (let y = 0; y < 230; y += 23) for (let x = (y / 23) % 2 ? 0 : -23; x < w; x += 46) box(x, y, 44, 21, "rgba(255,246,220,.5)");
      for (let i = 0; i < 3; i++) {
        box(48 + i * 160, 34, 144, 92, "#1c1714");
        disc(84 + i * 160, 78, 22, pick(["#d98a34", "#e0b050", "#a8482a"]));
        g.fillStyle = "#fff0c8";
        for (let k = 0; k < 4; k++) g.fillRect(118 + i * 160, 56 + k * 15, 34 + r() * 28, 4);
      }
      person(170, 226, 1.05, "#33150e");
      person(390, 226, 1.05, "#33150e");
      box(0, 226, w, 134, "#b7bcbf");
      box(0, 220, w, 9, "#eceff0");
      for (let x = 30; x < w; x += 58) box(x, 206, 26, 15, pick(["#c0392b", "#f2d28a", "#5f8a3c"]));
      // Steam over the counter.
      for (let i = 0; i < 7; i++) disc(230 + r() * 100, 190 - r() * 80, 14 + r() * 16, "rgba(255,255,255,.1)");
    } else if (kind === "sight") {
      wash("#efe9dc", "#b8ad98");
      box(0, 268, w, 92, "#8a6a48");
      for (let i = 0; i < 3; i++) {
        const x = 46 + i * 168;
        const s = g.createRadialGradient(x + 66, 40, 5, x + 66, 110, 150);
        s.addColorStop(0, "rgba(255,248,220,.95)");
        s.addColorStop(1, "rgba(255,248,220,0)");
        g.fillStyle = s;
        g.fillRect(x - 50, 0, 240, 268);
        box(x, 62, 132, 126, "#6e5228");
        box(x + 7, 69, 118, 112, pick(["#223a5e", "#e6d6b8", "#a8322c", "#1c1c1e"]));
        g.save();
        g.beginPath();
        g.rect(x + 7, 69, 118, 112);
        g.clip();
        for (let k = 0; k < 6; k++) {
          g.globalAlpha = 0.85;
          if (r() > 0.5) disc(x + r() * 130, 70 + r() * 110, 8 + r() * 30, pick(["#e0a020", "#c4402c", "#3a7a8a", "#f3ead6", "#151515"]));
          else box(x + r() * 100, 70 + r() * 90, 12 + r() * 70, 6 + r() * 50, pick(["#e0a020", "#c4402c", "#3a7a8a", "#f3ead6", "#151515"]));
        }
        g.restore();
      }
      person(210, 300, 1.2, "#3a3028");
    } else {
      wash("#d08a48", "#5a2616");
      box(0, 0, w, 150, "rgba(90,30,18,.35)");
      for (let i = 0; i < 3; i++) {
        box(56 + i * 170, 58, 92, 66, "#3a1a10");
        box(62 + i * 170, 64, 80, 54, pick(["#e2c48a", "#7a9a86", "#b85a3c"]));
      }
      box(0, 176, w, 34, "#7a2a22");
      // Tables with a candle and two people each.
      for (let i = 0; i < 3; i++) {
        const x = 100 + i * 180;
        person(x - 44, 262, 0.95, pick(["#2c1510", "#3a1c18", "#241418"]));
        person(x + 44, 262, 0.95, pick(["#2c1510", "#3a1c18", "#241418"]));
        box(x - 56, 256, 112, 70, "#f3e6cc");
        box(x - 56, 256, 112, 6, "#fffaf0");
        box(x - 2, 236, 5, 20, "#fff3d0");
        const s = g.createRadialGradient(x, 232, 1, x, 232, 44);
        s.addColorStop(0, "rgba(255,240,180,1)");
        s.addColorStop(1, "rgba(255,190,90,0)");
        g.fillStyle = s;
        g.fillRect(x - 46, 186, 92, 92);
        box(x + 16, 240, 7, 16, "#6b1626");
        box(x - 24, 240, 7, 16, "#6b1626");
        pendant(x, 40);
      }
    }
    // Darker towards the sides.
    const edge = g.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, "rgba(10,4,2,.5)");
    edge.addColorStop(0.2, "rgba(10,4,2,0)");
    edge.addColorStop(0.8, "rgba(10,4,2,0)");
    edge.addColorStop(1, "rgba(10,4,2,.5)");
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
  });
}

// The round signs that stick out of the wall, one for each kind, side by side.
const ORDER = Object.keys(KINDS);
const drawBadges = () =>
  canvasTexture(ORDER.length * 160, 160, (g) => {
    const colors = ["#7c2430", "#5a3a22", "#2c2350", "#a8481c", "#c2476a", "#23504e"];
    ORDER.forEach((kind, i) => {
      g.save();
      g.translate(i * 160, 0);
      g.fillStyle = "#f3e3bf";
      g.fillRect(0, 0, 160, 160);
      g.fillStyle = colors[i];
      g.fillRect(7, 7, 146, 146);
      g.strokeStyle = g.fillStyle = "#fff3d2";
      g.lineWidth = 8;
      g.lineCap = g.lineJoin = "round";
      const line = (...points) => {
        g.beginPath();
        for (const [x, y] of points) g.lineTo(x, y);
        g.stroke();
      };
      if (kind === "restaurant") {
        line([56, 80], [56, 128]);
        line([42, 34], [42, 62], [56, 80], [70, 62], [70, 34]);
        line([56, 34], [56, 74]);
        line([106, 128], [106, 34], [120, 52], [120, 84], [106, 88]);
      } else if (kind === "cafe") {
        line([40, 66], [46, 114], [98, 114], [104, 66], [40, 66]);
        g.beginPath();
        g.arc(108, 86, 15, -1.4, 1.6);
        g.stroke();
        line([34, 128], [112, 128]);
        for (const x of [58, 84]) line([x, 50], [x + 5, 42], [x, 34]);
      } else if (kind === "bar") {
        line([36, 42], [124, 42], [80, 90], [36, 42]);
        line([80, 90], [80, 126]);
        line([56, 126], [104, 126]);
        line([92, 58], [116, 26]);
      } else if (kind === "gelato") {
        line([52, 82], [80, 134], [108, 82]);
        for (const [x, y] of [[62, 66], [98, 66], [80, 44]]) g.beginPath(), g.arc(x, y, 19, 0, 7), g.fill(); // prettier-ignore
      } else if (kind === "street food") {
        g.beginPath();
        g.arc(80, 76, 44, Math.PI, 0);
        g.closePath();
        g.fill();
        line([38, 92], [58, 86], [80, 94], [102, 86], [122, 92]);
        g.fillRect(36, 106, 88, 20);
      } else {
        line([36, 62], [80, 32], [124, 62], [36, 62]);
        for (const x of [50, 80, 110]) line([x, 74], [x, 112]);
        line([36, 126], [124, 126]);
      }
      g.restore();
    });
  });

// The storeys over the shops ---------------------------------------------------------------------------------------------------

function storeys(look, color, seed) {
  const M = 64;
  const w = PITCH * M;
  const h = FLOORS * 3 * M;
  const r = seeded(seed);
  const windows = [];
  for (let f = 0; f < FLOORS; f++) for (let c = 0; c < 3; c++) windows.push({ x: ((c + 0.5) / 3) * w, y: h - (f * 3 + 0.75) * M, lit: r() > 0.55, tone: r() });
  const day = canvasTexture(w, h, (g) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    if (look.brick) {
      for (let y = 0, k = 0; y < h; y += 7, k++)
        for (let x = k % 2 ? -9 : 0; x < w; x += 18) {
          g.fillStyle = r() > 0.5 ? `rgba(255,220,190,${r() * 0.1})` : `rgba(0,0,0,${r() * 0.26})`;
          g.fillRect(x, y, 17, 6);
        }
    } else {
      for (let i = 0; i < 40; i++) {
        const x = r() * w;
        const y = r() * h;
        const s = 20 + r() * 90;
        const c = g.createRadialGradient(x, y, 0, x, y, s);
        c.addColorStop(0, i % 2 ? "rgba(255,240,205,.14)" : "rgba(60,30,20,.16)");
        c.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = c;
        g.fillRect(x - s, y - s, s * 2, s * 2);
      }
      g.fillStyle = "rgba(245,232,205,.55)";
      for (let f = 0; f <= FLOORS; f++) g.fillRect(0, h - f * 3 * M - 8, w, 9);
    }
    for (const o of windows) {
      g.fillStyle = look.brick ? "#b9a48c" : "rgba(245,234,212,.85)";
      if (look.brick) {
        g.fillRect(o.x - 38, o.y - 122, 76, 12);
        g.fillRect(o.x - 38, o.y, 76, 8);
      } else g.fillRect(o.x - 36, o.y - 118, 72, 124);
      g.fillStyle = "#12151f";
      g.fillRect(o.x - 29, o.y - 110, 58, 110);
      g.fillStyle = look.brick ? "#2a2422" : "#e6dac0";
      g.fillRect(o.x - 29, o.y - 58, 58, 4);
      if (!look.brick) {
        // Shutters, open against the wall.
        g.fillStyle = "#2c5040";
        for (const s of [-1, 1]) {
          g.fillRect(o.x + s * 43 - 10, o.y - 112, 20, 114);
          g.fillStyle = "rgba(0,0,0,.28)";
          for (let y = 4; y < 112; y += 7) g.fillRect(o.x + s * 43 - 8, o.y - 112 + y, 16, 2.5);
          g.fillStyle = "#2c5040";
        }
      }
    }
  });
  const night = canvasTexture(w / 2, h / 2, (g) => {
    g.scale(0.5, 0.5);
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    for (const o of windows) {
      if (!o.lit) continue;
      const c = g.createLinearGradient(0, o.y - 110, 0, o.y);
      c.addColorStop(0, o.tone > 0.82 ? "#9fc4ff" : "#ffcb7c");
      c.addColorStop(1, o.tone > 0.82 ? "#4a6cb8" : "#c0702a");
      g.fillStyle = c;
      g.fillRect(o.x - 28, o.y - 109, 56, 108);
      g.fillStyle = "rgba(50,20,8,.55)";
      g.fillRect(o.x - 28, o.y - 58, 56, 4);
      if (o.tone < 0.45) for (const s of [-28, 14]) g.fillRect(o.x + s, o.y - 109, 14, 108);
    }
  });
  return new THREE.MeshStandardMaterial({ map: day, emissiveMap: night, emissive: "#ffffff", emissiveIntensity: 0.85, roughness: 0.9 });
}

// Far away at the end of the street -----------------------------------------------------------------------------------------------

const drawSkyline = () =>
  canvasTexture(1024, 768, (g, w, h) => {
    const r = seeded(1931);
    const tower = (x, tw, th, color, lights = 0.3) => {
      g.fillStyle = color;
      g.fillRect(x - tw / 2, h - th, tw, th);
      for (let y = h - th + 8; y < h - 10; y += 9)
        for (let wx = x - tw / 2 + 5; wx < x + tw / 2 - 6; wx += 8)
          if (r() < lights) {
            g.fillStyle = r() > 0.25 ? "rgba(255,205,130,.85)" : "rgba(190,215,255,.75)";
            g.fillRect(wx, y, 3.5, 4.5);
          }
    };
    for (let i = 0; i < 26; i++) tower(r() * w, 40 + r() * 50, 170 + r() * 240, "#141d3c", 0.13);
    // One tall tower with setbacks and a spire, lit at the top.
    const x = w * 0.5;
    tower(x, 150, 330, "#1c2649");
    tower(x, 104, 510, "#202b52");
    tower(x, 72, 570, "#26325c");
    g.fillStyle = "#ffe3ac";
    g.fillRect(x - 25, h - 604, 50, 34);
    g.fillRect(x - 14, h - 636, 28, 34);
    g.fillRect(x - 3, h - 730, 6, 100);
    for (let i = 0; i < 16; i++) {
      const tx = (i / 15) * w;
      if (Math.abs(tx - x) > 90) tower(tx, 60 + r() * 45, 130 + r() * 210, "#0d1430", 0.24);
    }
  });

const drawDuomo = () =>
  canvasTexture(1024, 768, (g, w, h) => {
    const c = g.createLinearGradient(0, h - 640, 0, h);
    c.addColorStop(0, "#5d5a72");
    c.addColorStop(0.5, "#94836f");
    c.addColorStop(1, "#c49b66");
    const mid = w / 2;
    const spire = (x, base, tall, half) => {
      g.beginPath();
      g.moveTo(x - half, h - base);
      g.lineTo(x - half * 0.7, h - base - tall * 0.42);
      g.lineTo(x, h - base - tall);
      g.lineTo(x + half * 0.7, h - base - tall * 0.42);
      g.lineTo(x + half, h - base);
      g.fill();
    };
    // The highest spire is behind the front, with the Madonnina on top.
    g.fillStyle = "#464660";
    spire(mid, 330, 330, 34);
    g.fillStyle = "#ffd76a";
    g.fillRect(mid - 3, h - 684, 6, 28);
    g.fillStyle = c;
    // The front, with its sloping top.
    g.beginPath();
    [[-370, 0], [-370, 230], [-225, 300], [-120, 368], [0, 430], [120, 368], [225, 300], [370, 230], [370, 0]].forEach(([x, y]) => g.lineTo(mid + x, h - y)); // prettier-ignore
    g.fill();
    for (const [x, base] of [[-370, 200], [-225, 270], [-120, 336], [120, 336], [225, 270], [370, 200]]) {
      spire(mid + x, base, 150, 19);
      g.fillRect(mid + x - 17, h - base - 10, 34, base + 10);
      g.fillStyle = "rgba(40,24,30,.5)";
      g.fillRect(mid + x + 8, h - base, 9, base);
      g.fillRect(mid + x - 30, h - base + 10, 12, base);
      g.fillStyle = c;
    }
    for (let i = -9; i <= 9; i++) {
      const top = 430 - Math.abs(i) * 21.5;
      spire(mid + i * 40, top - 14, 52, 6);
    }
    g.fillStyle = "#3a2830";
    for (const [x, dw, dh] of [[0, 74, 150], [-172, 54, 110], [172, 54, 110], [-298, 48, 96], [298, 48, 96]]) {
      g.fillRect(mid + x - dw / 2, h - dh, dw, dh);
      g.beginPath();
      g.moveTo(mid + x - dw / 2 - 8, h - dh);
      g.lineTo(mid + x, h - dh - 32);
      g.lineTo(mid + x + dw / 2 + 8, h - dh);
      g.fill();
    }
    for (const [x, y, ww, wh] of [[0, 212, 56, 124], [-172, 172, 34, 70], [172, 172, 34, 70], [-298, 142, 28, 50], [298, 142, 28, 50]]) {
      g.beginPath();
      g.moveTo(mid + x - ww / 2, h - y);
      g.lineTo(mid + x - ww / 2, h - y - wh * 0.6);
      g.lineTo(mid + x, h - y - wh);
      g.lineTo(mid + x + ww / 2, h - y - wh * 0.6);
      g.lineTo(mid + x + ww / 2, h - y);
      g.fill();
    }
  });

// The street ---------------------------------------------------------------------------------------------------------------------

export const buildStreet = (key, city) =>
  function build({ scene, items, coarse }) {
    const look = LOOK[key] || LOOK.milano;
    const rand = seeded(hash(key));
    const from = (list) => list[Math.floor(rand() * list.length)];
    // Two shops to a slot, one on each side. Every group begins with a new slot.
    const groups = [];
    const shops = []; // the item of each shop, or nothing where one is closed
    items.forEach((item) => {
      if (groups.at(-1)?.name !== item.area) {
        if (shops.length % 2) shops.push(null);
        groups.push({ name: item.area, slot: shops.length / 2 });
      }
      shops.push(item);
    });
    const slots = Math.ceil(shops.length / 2);
    const length = 3 + slots * PITCH;
    const std = (extra) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...extra });
    const textures = [];
    const keep = (tex) => (textures.push(tex), tex);

    const matte = new Batch(); // lit by the lamps
    const warm = new Batch(); // lit from inside
    const signs = new Batch();
    const badges = new Batch();
    const glass = new Batch();
    const pools = new Batch();
    const uppers = look.walls.map(() => new Batch());
    const rooms = new Map();
    const lights = [];
    const meshes = [];
    const light = (color, intensity, distance, at) => {
      const l = new THREE.PointLight(color, intensity, distance, 1.6);
      l.position.copy(at);
      scene.add(l);
      lights.push(l);
    };

    // The names, on one sheet.
    const S = coarse ? 0.5 : 1;
    const CELL = { w: 1024, h: 150 };
    const rows = Math.max(1, Math.ceil(items.length / 2));
    const styles = items.map((item) => {
      const h = hash(item.title);
      const neon = item.kind === "bar";
      return {
        neon,
        color: neon ? NEON[h % NEON.length] : "#fff1cf",
        ground: neon ? "#0b0b12" : look.trim[h % look.trim.length],
        face: item.kind === "sight" ? FACES[0] : FACES[(h >>> 4) % FACES.length],
      };
    });
    const names = keep(
      canvasTexture(CELL.w * 2 * S, CELL.h * rows * S, (g) => {
        g.scale(S, S);
        items.forEach((item, i) => {
          const { neon, color, ground, face } = styles[i];
          g.save();
          g.translate((i % 2) * CELL.w, Math.floor(i / 2) * CELL.h);
          g.beginPath();
          g.rect(0, 0, CELL.w, CELL.h);
          g.clip();
          g.fillStyle = ground;
          g.fillRect(0, 0, CELL.w, CELL.h);
          if (!neon) {
            g.strokeStyle = "rgba(255,235,190,.45)";
            g.lineWidth = 4;
            g.strokeRect(12, 12, CELL.w - 24, CELL.h - 24);
          }
          g.textAlign = "center";
          g.textBaseline = "middle";
          const t = fitText(g, item.title, face, CELL.w - 90, CELL.h - 34, 96, 26, 1.05);
          t.lines.forEach((text, k) => {
            const y = CELL.h / 2 + (k - (t.lines.length - 1) / 2) * t.step + 5;
            if (neon) {
              g.shadowColor = color;
              g.shadowBlur = 26 * S;
              g.fillStyle = color;
              g.fillText(text, CELL.w / 2, y);
              g.shadowBlur = 0;
              g.fillStyle = "rgba(255,255,255,.72)";
            } else g.fillStyle = color;
            g.fillText(text, CELL.w / 2, y);
          });
          g.restore();
        });
      })
    );
    const badgeMap = keep(drawBadges());

    const side = (s, z) => new THREE.Matrix4().makeRotationY((-s * Math.PI) / 2).setPosition(s * FRONT, 0, z);
    const every = [matte, warm, signs, badges, glass, pools, ...uppers];

    function building(s, slot, z, item, i) {
      const at = side(s, z);
      for (const b of every) b.from(at);
      const trim = item ? styles[i].ground : look.trim[slot % look.trim.length];
      const tall = 2 + Math.floor(rand() * 2);
      const wall = Math.floor(rand() * look.walls.length);
      const top = SHOP + tall * 3;
      uppers[wall].plane(PITCH, tall * 3, "#ffffff", 0, SHOP + tall * 1.5, 0, { uv: [0, 0, 1, tall / FLOORS] });
      matte.box(PITCH, tall * 3, 5, look.walls[wall], 0, SHOP + tall * 1.5, -2.52);
      matte.box(PITCH + 0.08, 0.26, 0.5, look.brick ? "#3a302c" : "#d9c8a4", 0, top + 0.1, 0.12);
      if (look.brick && rand() > 0.72) {
        // A water tower.
        for (const [x, d] of [[-0.6, -1.6], [0.6, -1.6], [-0.6, -2.8], [0.6, -2.8]]) matte.box(0.09, 1.4, 0.09, "#2a211c", x, top + 0.8, d); // prettier-ignore
        matte.add(new THREE.CylinderGeometry(0.95, 1, 1.7, 14), "#5c3d28", 0, top + 2.3, -2.2);
        matte.add(new THREE.CylinderGeometry(0.03, 1.08, 0.65, 14), "#33251c", 0, top + 3.45, -2.2);
      }
      if (look.brick && slot % 3 === 1) {
        // A fire escape.
        for (let f = 0; f < tall; f++) {
          const y = SHOP + 0.6 + f * 3;
          matte.box(3.3, 0.05, 0.8, "#15161a", 0, y, 0.42);
          for (const rail of [0.4, 0.8]) matte.box(3.3, 0.03, 0.03, "#15161a", 0, y + rail, 0.8);
          for (let x = -1.65; x <= 1.66; x += 0.33) matte.box(0.02, 0.8, 0.02, "#15161a", x, y + 0.4, 0.8);
          if (f < tall - 1) for (const d of [0.25, 0.55]) matte.box(0.04, 3.7, 0.04, "#15161a", 0, y + 1.5, d, { rz: 0.6 * (f % 2 ? 1 : -1) });
        }
      } else if (!look.brick && slot % 2) {
        // A balcony with geraniums.
        const y = SHOP + 0.62;
        matte.box(2.3, 0.1, 0.75, "#cbb990", 0, y, 0.38);
        matte.box(2.3, 0.04, 0.04, "#1d1f22", 0, y + 0.9, 0.72);
        for (let x = -1.12; x <= 1.13; x += 0.16) matte.box(0.018, 0.9, 0.018, "#1d1f22", x, y + 0.45, 0.72);
        for (let x = -0.95; x < 1.1; x += 0.27) {
          matte.add(new THREE.IcosahedronGeometry(0.15, 0), "#2f5a34", x, y + 0.95, 0.74);
          matte.add(new THREE.IcosahedronGeometry(0.075, 0), from(["#d9345a", "#e8553a", "#f08aa8"]), x + rand() * 0.1, y + 1.07, 0.8);
        }
      }

      // The ground floor.
      const pillar = (PITCH - OPEN) / 2;
      for (const e of [-1, 1]) matte.box(pillar, SHOP, 0.5, trim, e * (PITCH / 2 - pillar / 2), SHOP / 2, -0.23);
      matte.box(PITCH, 0.75, 0.42, trim, 0, SHOP - 0.36, -0.2);
      if (!item) {
        // Closed for the night.
        matte.box(OPEN, 2.8, 0.1, "#5d5f62", 0, 1.4, -0.25);
        for (let y = 0.1; y < 2.8; y += 0.16) matte.box(OPEN, 0.035, 0.03, "#3a3c40", 0, y, -0.19);
        return;
      }

      const { neon, color, ground } = styles[i];
      const seed = hash(item.title);
      const kindKey = `${item.kind}${seed % 2}`;
      if (!rooms.has(kindKey)) rooms.set(kindKey, { batch: new Batch(), map: keep(interior(item.kind, 7 + (seed % 2) * 31)) });
      const H = 2.8;
      const deep = 1.15;
      const flip = (seed >>> 3) % 2;
      rooms.get(kindKey).batch.from(at).plane(OPEN, H, "#ffffff", 0, H / 2, -deep, { uv: flip ? [1, 0, 0, 1] : [0, 0, 1, 1] });
      const skin = { bar: "#3a1712", cafe: "#a86a38", gelato: "#efc4bc", sight: "#c9bfa9", "street food": "#b85a2a" }[item.kind] || "#7a3a20";
      // A little inside the pillars: on the same plane they would flicker.
      for (const e of [-1, 1]) warm.plane(deep, H, skin, e * (OPEN / 2 - 0.02), H / 2, -deep / 2, { ry: (-e * Math.PI) / 2 });
      warm.plane(OPEN, deep, skin, 0, H, -deep / 2, { rx: Math.PI / 2 });
      warm.plane(OPEN, deep, "#3a2216", 0, 0.03, -deep / 2, { rx: -Math.PI / 2 });

      // The window, and a door on one side of it.
      const d = flip ? 1 : -1;
      const doorAt = d * (OPEN / 2 - 0.62);
      const frame = neon ? "#17181d" : trim;
      const winW = OPEN - 1.24;
      const winX = -d * 0.62;
      matte.box(winW, 0.55, 0.16, frame, winX, 0.275, -0.05);
      matte.box(winW, 0.06, 0.26, "#cbbfa6", winX, 0.57, -0.02);
      for (let k = 0; k <= 3; k++) matte.box(0.055, H - 0.55, 0.08, frame, winX - winW / 2 + (winW * k) / 3, (H + 0.55) / 2, -0.05);
      matte.box(winW, 0.05, 0.08, frame, winX, 2.2, -0.05);
      glass.plane(winW, H - 0.55, "#ffffff", winX, (H + 0.55) / 2, -0.06);
      for (const e of [-1, 1]) matte.box(0.1, H, 0.14, frame, doorAt + e * 0.57, H / 2, -0.05);
      matte.box(1.04, 0.75, 0.06, frame, doorAt, 0.375, -0.08);
      matte.box(1.04, 0.1, 0.07, frame, doorAt, 2.2, -0.08);
      for (const e of [-1, 1]) matte.box(0.1, 2.2, 0.07, frame, doorAt + e * 0.47, 1.1, -0.08);
      warm.box(0.035, 0.5, 0.04, "#e8bf66", doorAt - d * 0.4, 1.1, -0.02);
      glass.plane(0.9, 1.4, "#ffffff", doorAt, 1.45, -0.08);
      matte.box(1.2, 0.07, 0.4, "#9a938a", doorAt, 0.035, 0.15);

      // The sign.
      matte.box(4.76, 0.74, 0.12, neon ? "#0b0b12" : ground, 0, SHOP - 0.36, 0.07);
      const u = (i % 2) / 2;
      const v = 1 - (Math.floor(i / 2) + 1) / rows;
      signs.plane(4.64, 0.68, "#ffffff", 0, SHOP - 0.36, 0.137, { uv: [u + 0.001, v + 0.0005, u + 0.499, v + 1 / rows - 0.0005] });
      if (!neon) {
        for (const x of [-1.5, 0, 1.5]) {
          matte.box(0.03, 0.03, 0.42, "#17181c", x, SHOP + 0.2, 0.2);
          warm.add(new THREE.SphereGeometry(0.05, 8, 6), "#ffe9bd", x, SHOP + 0.14, 0.4);
          matte.add(new THREE.CylinderGeometry(0.03, 0.12, 0.1, 10), "#17181c", x, SHOP + 0.2, 0.4);
        }
      }
      // The badge, where you see it from down the street.
      const b = ORDER.indexOf(item.kind);
      const uv = [b / ORDER.length, 0, (b + 1) / ORDER.length, 1];
      const bx = -d * (PITCH / 2 - 0.16);
      matte.box(0.04, 0.04, 0.95, "#17181c", bx, SHOP + 0.92, 0.45);
      matte.box(0.07, 0.76, 0.76, "#17181c", bx, SHOP + 0.48, 0.52);
      for (const e of [-1, 1]) badges.plane(0.7, 0.7, "#ffffff", bx + e * 0.037, SHOP + 0.48, 0.52, { ry: (e * Math.PI) / 2, uv });

      const awning = item.kind === "cafe" || item.kind === "gelato" || item.kind === "street food" || (item.kind === "restaurant" && (seed >>> 6) % 5 < 2);
      if (awning) {
        const tone = AWNING[(seed >>> 8) % AWNING.length];
        const n = 14;
        for (let k = 0; k < n; k++) {
          const x = (k + 0.5 - n / 2) * (4.7 / n);
          const c = k % 2 ? "#efe4cb" : tone;
          matte.box(4.7 / n, 0.025, 1.12, c, x, 2.66, 0.55, { rx: 0.36 });
          matte.box(4.7 / n, 0.2, 0.02, c, x, 2.37, 1.07);
        }
      }
      // On the pavement.
      if (item.kind === "cafe" || item.kind === "gelato" || (item.kind === "restaurant" && seed % 3 === 0)) {
        const x = -d * 0.9;
        matte.add(new THREE.CylinderGeometry(0.34, 0.34, 0.035, 18), "#d8d2c4", x, 0.74, 1.0);
        matte.add(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), "#17181c", x, 0.37, 1.0);
        matte.add(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 14), "#17181c", x, 0.03, 1.0);
        warm.add(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 10), "#ffc672", x, 0.8, 1.0);
        for (const e of [-1, 1]) {
          const cx = x + e * 0.72;
          matte.box(0.38, 0.035, 0.38, "#7c4a26", cx, 0.45, 1.0);
          matte.box(0.03, 0.42, 0.36, "#7c4a26", cx + e * 0.18, 0.68, 1.0);
          for (const lx of [-0.16, 0.16]) for (const lz of [-0.16, 0.16]) matte.box(0.025, 0.45, 0.025, "#17181c", cx + lx, 0.225, 1.0 + lz);
        }
      } else if (item.kind !== "street food") {
        for (const e of [-1, 1]) {
          const x = doorAt + e * 0.85;
          if (Math.abs(x) > 2.45) continue;
          matte.box(0.36, 0.42, 0.36, "#2a2b30", x, 0.21, 0.42);
          matte.add(new THREE.IcosahedronGeometry(0.3, 1), "#234a30", x, 0.68, 0.42);
        }
      }
      if (item.kind === "sight") for (const e of [-1, 1]) matte.add(new THREE.CylinderGeometry(0.15, 0.18, 2.75, 14), "#d9cfba", e * 2.42, 1.4, 0.2);

      const spill = neon ? color : { gelato: "#ffc2c2", sight: "#fff0d2" }[item.kind] || "#ffb35e";
      pools.plane(5.6, 4.2, spill, 0, 0.075, 1.7, { rx: -Math.PI / 2 });
      light(spill, neon ? 7 : 8, 6.5, new THREE.Vector3(0, 2.3, 1.7).applyMatrix4(at));

      // What you point at: the whole ground floor.
      const pick = new THREE.Mesh(
        new THREE.PlaneGeometry(PITCH - 0.1, SHOP + 0.1),
        new THREE.MeshBasicMaterial({ color: "#ffcf8a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      pick.applyMatrix4(new THREE.Matrix4().makeTranslation(0, SHOP / 2 + 0.05, 0.25).premultiply(at));
      pick.visible = false;
      scene.add(pick);
      meshes.push(pick);
      item.frame = { w: PITCH + 0.3, h: SHOP + 0.8, font: 1 };
    }

    // The first shop is on the right, the second across the street, and so on. Closed shops line the way to the tram.
    const zOf = (slot) => -3 - (slot + 0.5) * PITCH;
    for (let k = 0; k < slots * 2; k++) building(k % 2 ? -1 : 1, Math.floor(k / 2), zOf(Math.floor(k / 2)), shops[k], items.indexOf(shops[k]));
    for (const slot of [-1, -2, -3]) for (const s of [1, -1]) building(s, slot + 9, zOf(slot));
    for (const b of every) b.from(new THREE.Matrix4());

    // An arch of lights over the street where a group begins, as for a festa, with its name on both sides. The first one is a
    // little further on, to be in view from the tram.
    const titles = keep(
      canvasTexture(1024, 160 * groups.length, (g, w) => {
        groups.forEach(({ name }, k) => {
          g.fillStyle = "#1a0f16";
          g.fillRect(0, k * 160, w, 160);
          g.textAlign = "center";
          g.textBaseline = "middle";
          const t = fitText(g, name.toUpperCase(), "700 $px 'Roboto Slab', Georgia, serif", w - 80, 130, 104, 30);
          g.shadowColor = "#ffb648";
          g.shadowBlur = 22;
          g.fillStyle = "#ffe9b8";
          g.fillText(t.lines[0], w / 2, k * 160 + 86);
          g.shadowBlur = 0;
        });
      })
    );
    const banners = new Batch();
    groups.forEach((group, k) => {
      const z = -3 - (group.slot || 1) * PITCH;
      group.z = -3 - group.slot * PITCH;
      group.arch = z;
      const uv = [0, 1 - (k + 1) / groups.length, 1, 1 - k / groups.length];
      matte.box(4.7, 0.8, 0.1, "#1a0f16", 0, 4.62, z);
      for (const e of [1, -1]) banners.plane(4.5, 0.7, "#ffffff", 0, 4.62, z + e * 0.056, { ry: e > 0 ? 0 : Math.PI, uv });
      const bulb = (x, y, tint, r = 0.055) => warm.add(new THREE.SphereGeometry(r, 8, 6), tint, x, y, z);
      const TINTS = ["#ffd27a", "#ff6a5a", "#ffd27a", "#7fd0ff"];
      for (const [rx, ry, n] of [[4.9, 2.1, 44], [4.45, 1.75, 40]]) // prettier-ignore
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI;
          bulb(Math.cos(a) * rx, 4.25 + Math.sin(a) * ry, TINTS[i % 4]);
          if (i < n && rx > 4.6) {
            const b = ((i + 1) / n) * Math.PI;
            const dx = (Math.cos(b) - Math.cos(a)) * rx;
            const dy = (Math.sin(b) - Math.sin(a)) * ry;
            matte.box(Math.hypot(dx, dy) + 0.02, 0.04, 0.04, "#2a2024", ((Math.cos(a) + Math.cos(b)) * rx) / 2, 4.25 + ((Math.sin(a) + Math.sin(b)) * ry) / 2, z - 0.05, { rz: Math.atan2(dy, dx) });
          }
        }
      // Rays in the fan above the name.
      for (let i = 1; i < 10; i++) {
        const a = (i / 10) * Math.PI;
        for (let r = 0.5; r < 0.95; r += 0.11) if (Math.sin(a) * 1.75 * r > 0.9) bulb(Math.cos(a) * 4.45 * r, 4.25 + Math.sin(a) * 1.75 * r, "#fff0c8", 0.04);
      }
      matte.box(2 * FRONT, 0.05, 0.05, "#2a2024", 0, 5.05, z - 0.02);
      light("#ffc870", 14, 9, new THREE.Vector3(0, 4.9, z + 0.6));
    });

    // Road, pavements, rails.
    const START = 3 * PITCH - 3;
    const END = -length - 14;
    const long = START - END;
    const mid = (START + END) / 2;
    const road = keep(
      canvasTexture(
        512,
        512,
        (g, w) => {
          g.fillStyle = look.road;
          g.fillRect(0, 0, w, w);
          const r = seeded(5);
          if (look.brick) {
            for (let i = 0; i < 9000; i++) {
              g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.16)";
              g.fillRect(r() * w, r() * w, 2, 2);
            }
          } else {
            // Slabs of stone, as between the rails in Milano.
            for (let y = 0; y < 8; y++)
              for (let x = 0; x < 5; x++) {
                g.fillStyle = `hsl(250 5% ${19 + r() * 10}%)`;
                g.fillRect((x + (y % 2) * 0.5) * 102.4 + 2, y * 64 + 2, 98.4, 60);
                if (y % 2 && x === 4) g.fillRect((x + 0.5 - 5) * 102.4 + 2, y * 64 + 2, 98.4, 60);
              }
          }
        },
        { repeat: [2, long / 3.2] }
      )
    );
    const flat = (w, h, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      scene.add(m);
    };
    flat(6.8, long, std({ map: road, roughness: 0.38, metalness: 0.08 }), 0, 0, mid);
    for (const s of [-1, 1]) {
      matte.box(1.7, 0.1, long, look.brick ? "#5c5a5a" : "#77706a", s * 4.23, -0.01, mid);
      matte.box(0.14, 0.13, long, "#8d877e", s * 3.33, -0.01, mid);
      matte.box(0.07, 0.02, long, "#8f959c", s * 0.72, 0.004, mid);
    }
    for (let z = -4; z > -length; z -= PITCH * 2) {
      if (look.brick) {
        matte.add(new THREE.CylinderGeometry(0.11, 0.13, 0.55, 12), "#b03224", -3.75, 0.3, z);
        matte.add(new THREE.SphereGeometry(0.12, 12, 8), "#b03224", -3.75, 0.58, z);
        matte.box(0.36, 0.1, 0.1, "#b03224", -3.75, 0.42, z);
      }
      // A lamp hung over the middle of the street.
      const y = 5.4;
      matte.box(2 * FRONT, 0.02, 0.02, "#0c0d10", 0, y + 0.42, z);
      matte.box(0.02, 0.3, 0.02, "#0c0d10", 0, y + 0.28, z);
      matte.add(new THREE.CylinderGeometry(0.1, 0.36, 0.2, 18), "#1c1e22", 0, y + 0.1, z);
      warm.add(new THREE.SphereGeometry(0.15, 14, 10), look.lamp, 0, y - 0.02, z);
      pools.plane(9, 9, look.lamp, 0, 0.03, z, { rx: -Math.PI / 2 });
      light(look.lamp, 30, 13, new THREE.Vector3(0, y - 0.2, z));
    }
    // The wire of the tram, and a wall behind it.
    // The end of the line: the wire stops here, clear of the signs.
    matte.box(0.015, 0.015, START + 1, "#0c0d10", 0, 4.06, (START - 1) / 2);
    matte.box(2 * FRONT + 4, 13, 0.4, look.walls[2], 0, 6.5, START + 0.2);
    for (const x of [-PITCH, 0, PITCH]) uppers[2].plane(PITCH, 9, "#ffffff", x, SHOP + 1.4 + 4.5, START - 0.05, { ry: Math.PI });
    matte.box(2 * FRONT + 1, 0.3, 0.3, look.brick ? "#3a302c" : "#d9c8a4", 0, SHOP + 1.3, START - 0.1);
    // The tunnel it came out of.
    warm.box(3.4, 3.1, 0.04, "#05060c", 0, 1.55, START - 0.06);
    warm.add(new THREE.CylinderGeometry(1.7, 1.7, 0.04, 32), "#05060c", 0, 3.1, START - 0.065, { rx: Math.PI / 2 });

    if (look.brick) {
      // A taxi, further than the last shop.
      const z = -length - 4;
      const x = 2.2;
      matte.box(1.75, 0.55, 4.3, "#f2b416", x, 0.65, z);
      matte.box(1.5, 0.5, 2.1, "#1a1f2a", x, 1.15, z + 0.2);
      matte.box(1.54, 0.06, 1.8, "#f2b416", x, 1.42, z + 0.2);
      warm.box(0.5, 0.16, 0.2, "#fff2b8", x, 1.54, z + 0.2);
      for (const e of [-1, 1]) {
        warm.box(0.28, 0.12, 0.03, "#ff3a26", x + e * 0.66, 0.72, z + 2.16);
        for (const w of [-1.35, 1.35]) matte.add(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 16), "#101114", x + e * 0.82, 0.33, z + w, { rz: Math.PI / 2 });
      }
    }

    const view = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 48),
      new THREE.MeshBasicMaterial({ map: keep(look.brick ? drawSkyline() : drawDuomo()), transparent: true, fog: false, depthWrite: false })
    );
    view.position.set(0, look.brick ? 19 : 9.4, END - 8);
    if (!look.brick) view.scale.setScalar(0.4);
    view.renderOrder = -1;
    scene.add(view);

    matte.mesh(std(), scene);
    warm.mesh(new THREE.MeshBasicMaterial(), scene);
    signs.mesh(std({ map: names, emissiveMap: names, emissive: "#ffffff", emissiveIntensity: 0.8 }), scene);
    banners.mesh(std({ map: titles, emissiveMap: titles, emissive: "#ffffff", emissiveIntensity: 1 }), scene);
    badges.mesh(std({ map: badgeMap, emissiveMap: badgeMap, emissive: "#ffffff", emissiveIntensity: 0.55 }), scene);
    glass.mesh(std({ color: "#b8d0ff", transparent: true, opacity: 0.08, roughness: 0.05, depthWrite: false }), scene);
    pools.mesh(new THREE.MeshBasicMaterial({ map: glow("rgba(255,255,255,.3)"), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), scene);
    uppers.forEach((b, i) => {
      if (!b.position.length) return;
      const mat = storeys(look, look.walls[i], 40 + i);
      keep(mat.map);
      keep(mat.emissiveMap);
      b.mesh(mat, scene);
    });
    for (const { batch, map } of rooms.values()) batch.mesh(new THREE.MeshBasicMaterial({ map }), scene);

    // The tram you came with. Its front looks down the street.
    const tram = buildTram({ sign: "Piazza" });
    tram.group.rotation.y = Math.PI / 2;
    tram.group.position.set(0, 0, 0.6 + TRAM.length / 2);
    tram.pick.userData.place = "tram";
    scene.add(tram.group);
    lights.push(...tram.lights);

    return {
      meshes,
      lights,
      textures,
      portals: [tram.pick],
      fixed: true,
      reach: FRONT + WALK - 0.25,
      start: { x: 1.5, z: -1.2, yaw: 0.05, pitch: 0.07 },
      stop: { x: 2.3, z: -0.4, yaw: Math.PI * 0.8 },
      city,
      areas: groups.map(({ arch }, k) => (k ? { x: 0, z: arch + 9, yaw: 0, pitch: 0.07 } : { x: 1.5, z: -1.2, yaw: 0.05, pitch: 0.07 })),
      areaAt: (p) => groups.findLastIndex((group, k) => !k || p.z < group.z + 0.6),
      constrain(p) {
        p.x = Math.min(WALK, Math.max(-WALK, p.x));
        p.z = Math.min(-0.35, Math.max(-length - 1, p.z));
        return p;
      },
      highlight(mesh, amount) {
        mesh.visible = amount > 0.02;
        mesh.material.opacity = amount * 0.09;
      },
      update() {},
    };
  };
