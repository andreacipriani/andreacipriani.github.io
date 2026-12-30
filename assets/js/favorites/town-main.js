// Entry point for /world/, /books/, /movies/, /quotes/ and /spots/: the same piazza, starting in the square, in one of its
// rooms or in the tram. The movies, the quotes and the spots come with the page, the books from a file. The list under the room works without WebGL.
import { parseBooks } from "./books-data.js";
import { loadPaintedFonts, loadSiteFonts } from "./fonts.js";

const stage = document.getElementById("fav-stage");
const list = document.getElementById("fav-list");
const startIn = stage.dataset.start;

const read = (id) => JSON.parse(document.getElementById(id).textContent);

async function loadBooks() {
  const res = await fetch(stage.dataset.source);
  if (!res.ok) throw new Error(`Bookshelf: ${res.status}`);
  return parseBooks(await res.text());
}

function listBooks(books) {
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
}

const readMovies = () =>
  read("world-movies").map(({ id, title, image }) => ({
    title,
    url: `https://www.imdb.com/title/${id}/`,
    image,
    // Amazon sizes images from the file name: ask for a larger one first.
    covers: image ? [image.replace(/\._V1_.*\.jpg$/, "._V1_UY700_.jpg"), image] : [],
  }));

const readQuotes = () =>
  read("world-quotes").flatMap(({ lang, quotes }) => quotes.map(({ text, author, place }) => ({ title: author, text: text.trim(), lang, place })));

// The map opens around the place, so that the name finds the right one.
const readSpots = (kinds) =>
  read("world-spots").map(({ key, name, places }) => ({
    key,
    name,
    items: places.map((p) => ({
      title: p.name,
      kind: p.kind,
      subtitle: `${kinds[p.kind] || p.kind}, ${name}`,
      url: `https://www.google.com/maps/search/${encodeURIComponent(p.name)}/@${p.lat},${p.lng},17z`,
    })),
  }));

function hasWebGL() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

// With data saving on, or very little memory, the 3D only loads when asked for.
function asked() {
  if (!navigator.connection?.saveData && !(navigator.deviceMemory <= 2)) return Promise.resolve();
  const button = stage.querySelector('[data-ui="enter"]');
  button.hidden = false;
  stage.classList.add("is-waiting");
  return new Promise((resolve) =>
    button.addEventListener("click", () => {
      button.hidden = true;
      stage.classList.remove("is-waiting");
      resolve();
    })
  );
}

async function start() {
  const loading = loadBooks();
  loading.catch(() => {});
  if (startIn === "library")
    loading.then(listBooks).catch((error) => {
      console.error(error);
      list.textContent = "Could not load bookshelf.";
    });
  if (!hasWebGL()) return stage.classList.add("is-unavailable");
  await asked();
  try {
    // The covers, the paintings and the signs are drawn with these.
    const fonts = Promise.race([
      Promise.all([loadPaintedFonts(stage.dataset.fonts), loadSiteFonts()]),
      new Promise((r) => setTimeout(r, 8000)),
    ]).catch(() => {});
    const [{ createTown }, { buildLibrary }, { buildVideoStore }, { buildGallery }, { buildStreet, KINDS }, books] = await Promise.all([
      import("./town.js"),
      import("./library.js"),
      import("./videostore.js"),
      import("./gallery.js"),
      import("./streets.js"),
      loading,
      fonts,
    ]);
    const sections = [
      { key: "library", items: books, build: buildLibrary, linkLabel: "View on Goodreads" },
      { key: "videostore", items: readMovies(), build: buildVideoStore, linkLabel: "View on IMDb" },
      { key: "gallery", items: readQuotes(), build: buildGallery },
      ...readSpots(KINDS).map(({ key, name, items }) => ({ key, items, street: true, build: buildStreet(key, name), linkLabel: "Open in Google Maps" })),
    ];
    const town = createTown(stage, sections, startIn);
    if (location.hostname === "localhost") window.town = town;
    stage.classList.add("is-ready");
    // A link such as /world/#gallery starts with a walk there.
    const place = location.hash.slice(1);
    if (place === "tram" || sections.some((s) => s.key === place)) town.visit(place);
  } catch (error) {
    console.error(error);
    stage.classList.add("is-unavailable");
  }
}

start();
