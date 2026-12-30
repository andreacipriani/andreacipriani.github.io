// Entry point for /world/. The movies and the quotes come with the page, the books from the same file as /books/.
import { parseBooks } from "./books-data.js";
import { loadPaintedFonts, loadSiteFonts } from "./fonts.js";

const stage = document.getElementById("fav-stage");

const read = (id) => JSON.parse(document.getElementById(id).textContent);

async function loadBooks() {
  const res = await fetch(stage.dataset.source);
  if (!res.ok) throw new Error(`Bookshelf: ${res.status}`);
  return parseBooks(await res.text());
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

const pause = () => new Promise((r) => setTimeout(r, 30));

async function start() {
  try {
    if (!document.createElement("canvas").getContext("webgl2")) throw new Error("No WebGL");
    const fonts = Promise.race([
      Promise.all([loadPaintedFonts(stage.dataset.fonts), loadSiteFonts()]),
      new Promise((r) => setTimeout(r, 8000)),
    ]).catch(() => {});
    const [{ createTown }, { buildLibrary }, { buildVideoStore }, { buildGallery }, books] = await Promise.all([
      import("./town.js"),
      import("./library.js"),
      import("./videostore.js"),
      import("./gallery.js"),
      loadBooks(),
      fonts,
    ]);
    const sections = [
      { key: "library", items: books, build: buildLibrary, linkLabel: "View on Goodreads" },
      { key: "videostore", items: readMovies(), build: buildVideoStore, linkLabel: "View on IMDb" },
      { key: "gallery", items: readQuotes(), build: buildGallery },
    ];
    const town = await createTown(stage, sections, pause);
    if (location.hostname === "localhost") window.town = town;
    stage.classList.add("is-ready");
    // A link such as /world/#gallery starts with a walk there.
    const place = location.hash.slice(1);
    if (sections.some((s) => s.key === place)) town.visit(place);
  } catch (error) {
    console.error(error);
    stage.classList.add("is-unavailable");
  }
}

start();
