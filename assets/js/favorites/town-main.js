// Entry point for /world/: the piazza, starting in the square, or with a link such as /world/#library in one of its rooms or
// in the tram. What is in them comes with the page, from the lists in content/data/.
import { loadPaintedFonts, loadSiteFonts } from "./fonts.js";

const stage = document.getElementById("fav-stage");
const place = location.hash.slice(1);
const startIn = ["library", "videostore", "gallery", "garden", "tram"].includes(place) ? place : undefined;
for (const hint of stage.querySelectorAll(".fav-hint"))
  if (hint.dataset.for !== (startIn === "tram" ? "tram" : startIn ? "room" : "square")) hint.remove();
if (startIn) stage.classList.add(`fav-stage--${startIn}`);
// The menu of the page leads to the same address with another place.
addEventListener("hashchange", () => location.reload());

const read = (id) => JSON.parse(document.getElementById(id).textContent);

// The runs of items with the same area: [{ name, first, items }].
function areasOf(items) {
  const areas = [];
  items.forEach((item, i) => {
    if (areas.at(-1)?.name !== item.area) areas.push({ name: item.area, first: i, items: [] });
    areas.at(-1).items.push(item);
  });
  return areas;
}

const readMovies = () =>
  read("world-movies").map(({ imdb, title, image = "" }) => ({
    title,
    url: `https://www.imdb.com/title/${imdb}/`,
    image,
    // Amazon sizes images from the file name: ask for a larger one first.
    covers: image ? [image.replace(/\._V1_.*\.jpg$/, "._V1_UY700_.jpg"), image] : [],
  }));

const readQuotes = () =>
  read("world-quotes").flatMap(({ lang, quotes }) => quotes.map(({ text, author, place }) => ({ title: author, text: text.trim(), lang, place })));

const readPoems = () => read("world-poems").map((poem) => ({ ...poem, text: poem.text.trim(), subtitle: poem.author, lang: "it" }));

// The map opens around the place, so that the name finds the right one.
const readSpots = (kinds) =>
  read("world-spots").map(({ key, name, groups }) => ({
    key,
    name,
    items: groups.flatMap((group) => group.places.map((p) => ({
      area: group.name,
      title: p.name,
      kind: p.kind,
      subtitle: `${kinds[p.kind] || p.kind}, ${name}`,
      url: `https://www.google.com/maps/search/${encodeURIComponent(p.name)}/@${p.lat},${p.lng},17z`,
    }))),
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
  if (!hasWebGL()) return stage.classList.add("is-unavailable");
  await asked();
  try {
    // The covers, the paintings and the signs are drawn with these.
    const fonts = Promise.race([
      Promise.all([loadPaintedFonts(stage.dataset.fonts), loadSiteFonts()]),
      new Promise((r) => setTimeout(r, 8000)),
    ]).catch(() => {});
    const [{ createTown }, { buildLibrary }, { buildVideoStore }, { buildGallery }, { buildGarden }, { buildStreet, KINDS }] = await Promise.all([
      import("./town.js"),
      import("./library.js"),
      import("./videostore.js"),
      import("./gallery.js"),
      import("./garden.js"),
      import("./streets.js"),
      fonts,
    ]);
    const sections = [
      { key: "library", items: read("world-books"), build: buildLibrary, linkLabel: "View on Goodreads" },
      { key: "videostore", items: readMovies(), build: buildVideoStore, linkLabel: "View on IMDb" },
      { key: "gallery", items: readQuotes(), build: buildGallery },
      { key: "garden", items: readPoems(), build: buildGarden },
      ...readSpots(KINDS).map(({ key, name, items }) => ({ key, items, street: true, build: buildStreet(key, name), linkLabel: "Open in Google Maps" })),
    ];
    for (const s of sections) if (s.items[0]?.area) s.areas = areasOf(s.items);
    const town = createTown(stage, sections, startIn);
    if (location.hostname === "localhost") window.town = town;
    stage.classList.add("is-ready");
    // A link such as /world/#milano starts with a ride there.
    if (!startIn && sections.some((s) => s.key === place)) town.visit(place);
  } catch (error) {
    console.error(error);
    stage.classList.add("is-unavailable");
  }
}

start();
