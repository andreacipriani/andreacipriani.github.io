// Entry point for /books/, /movies/ and /quotes/. The list under the 3D room holds the same content and works without WebGL.
import { parseBooks } from "./books-data.js";

const stage = document.getElementById("fav-stage");
const list = document.getElementById("fav-list");

async function loadBooks() {
  const res = await fetch(stage.dataset.source);
  if (!res.ok) throw new Error(`Bookshelf: ${res.status}`);
  const books = parseBooks(await res.text());
  list.replaceChildren(
    ...books.map((book) => {
      const a = document.createElement("a");
      a.className = "fav-item";
      a.href = book.url;
      a.target = "_blank";
      a.rel = "noopener";
      const cover = document.createElement("span");
      cover.className = "fav-item-cover";
      cover.textContent = book.title;
      if (book.image) {
        const img = new Image();
        img.loading = "lazy";
        img.alt = "";
        img.onload = () => img.naturalWidth < 20 && img.remove();
        img.onerror = () => img.remove();
        img.src = book.image;
        cover.append(img);
      }
      const title = document.createElement("strong");
      title.textContent = book.title;
      const author = document.createElement("em");
      author.textContent = book.subtitle;
      a.append(cover, title, author);
      return a;
    })
  );
  return books;
}

// Movies are already in the page, from _data/movies.json.
function readMovies() {
  return [...list.querySelectorAll(".fav-item")].map((a) => {
    const image = a.querySelector("img")?.getAttribute("src") ?? "";
    return {
      title: a.querySelector("strong").textContent.trim(),
      url: a.href,
      image,
      // Amazon sizes images from the file name: ask for a larger one first.
      covers: image ? [image.replace(/\._V1_.*\.jpg$/, "._V1_UY700_.jpg"), image] : [],
    };
  });
}

// Quotes too, from _data/quotes.yml.
function readQuotes() {
  return [...list.querySelectorAll(".quote-card")].map((card) => ({
    title: card.querySelector(".quote-attribution").textContent.trim(),
    text: card.querySelector("blockquote").textContent.trim().replace(/^"|"$/g, ""),
    lang: card.lang,
    place: card.dataset.place,
  }));
}

const PAINTED = {
  "Rock Salt": "rock-salt",
  "Caveat Brush": "caveat-brush",
  "Homemade Apple": "homemade-apple",
  "Special Elite": "special-elite",
  "IM Fell": "im-fell-dw-pica",
  "Covered By Your Grace": "covered-by-your-grace",
};

function loadPaintedFonts() {
  return Promise.all(
    Object.entries(PAINTED).map(async ([name, file]) => {
      const face = new FontFace(name, `url(${stage.dataset.fonts}${file}.woff2)`);
      document.fonts.add(await face.load());
    })
  );
}

function loadSiteFonts() {
  return Promise.all([document.fonts.load("700 20px 'Roboto Slab'"), document.fonts.load("700 20px Roboto")]);
}

const ROOMS = {
  library: { load: loadBooks, fonts: loadSiteFonts, wait: 1500, build: () => import("./library.js").then((m) => m.buildLibrary) },
  videostore: { load: readMovies, fonts: loadSiteFonts, wait: 1500, build: () => import("./videostore.js").then((m) => m.buildVideoStore) },
  gallery: { load: readQuotes, fonts: loadPaintedFonts, wait: 8000, build: () => import("./gallery.js").then((m) => m.buildGallery) },
};

function hasWebGL() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

async function start() {
  const room = ROOMS[stage.dataset.room];
  let items;
  try {
    items = await room.load();
  } catch (error) {
    console.error(error);
    list.textContent = "Could not load bookshelf.";
  }
  if (!items || !items.length || !hasWebGL()) return stage.classList.add("is-unavailable");
  try {
    const [{ createWorld }, build] = await Promise.all([
      import("./world.js"),
      room.build(),
      // The covers and the paintings are drawn with these.
      Promise.race([room.fonts(), new Promise((r) => setTimeout(r, room.wait))]).catch(() => {}),
    ]);
    createWorld(stage, items, build);
    stage.classList.add("is-ready");
  } catch (error) {
    console.error(error);
    stage.classList.add("is-unavailable");
  }
}

start();
