// Refreshes the data behind /books/ and /movies/. Runs monthly in .github/workflows/sync-favorites.yml.
//
// Books: reads Andrea's shelves from the public Goodreads widget into assets/data/goodreads.csv.
// Movies: turns the IMDb export in assets/data/imdb.csv, when there is one, into _data/movies_imdb.json.
//         IMDb does not allow automated reading of its pages, so that export has to be downloaded by hand.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const GOODREADS_USER = "51137577";
const SHELVES = ["read", "currently-reading"];
const MIN_MOVIE_RATING = 8;
// On IMDb but already in _data/movies.yml under another id: Loro 1 (Loro).
const SAME_MOVIE = ["tt6748466"];

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const BOOKS = path("assets/data/goodreads.csv");
const IMDB_EXPORT = path("assets/data/imdb.csv");
const PICKED_MOVIES = path("_data/movies.yml");
const MOVIES = path("_data/movies_imdb.json");

export function parseCSV(text) {
  const rows = [[""]];
  let quoted = false;
  text = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const row = rows[rows.length - 1];
    if (ch === '"' && quoted && text[i + 1] === '"') row[row.length - 1] += text[i++];
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) row.push("");
    else if (ch === "\n" && !quoted) rows.push([""]);
    else row[row.length - 1] += ch;
  }
  return rows.filter((r) => r.length > 1);
}

const toCSV = (rows) => rows.map((r) => r.map((v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(",") + "\n").join("");

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (html) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
      name ? (NAMED[name] ?? all) : String.fromCodePoint(hex ? parseInt(hex, 16) : +dec)
    )
    .replace(/\s+/g, " ")
    .trim();

// The widget is a script holding one HTML string. Its covers carry the book ids, and its stars the ratings, in quarters.
export function parseWidget(js) {
  const html = js.match(/var widget_code = '((?:\\[^]|[^'\\])*)'/)?.[1].replace(/\\([^])/g, (_, c) => (c === "n" ? "\n" : c));
  if (!html) throw new Error("Goodreads: this is not the shelf widget");
  const part = (block, name) => block.match(new RegExp(`class="gr_custom_${name}_\\d+">([^]*?)</div>`))?.[1] ?? "";
  return html
    .split(/<div class="gr_custom_each_container_\d+">/)
    .slice(1)
    .map((block) => {
      const cover = block.match(/<img[^>]*src="([^"]+)"/)?.[1] ?? "";
      const stars = [...part(block, "rating").matchAll(/star_(\w+?)\.png/g)];
      const value = { active: 1, inactive: 0 };
      return {
        id: cover.match(/\/(\d+)\.[^/]*$/)?.[1],
        title: decode(part(block, "title")),
        author: decode(part(block, "author")).replace(/^by /, ""),
        rating: stars.reduce((sum, [, s]) => sum + (value[s] ?? parseInt(s, 10) / 100), 0),
        cover: cover.replace(/\._[^/]*_(?=\.\w+$)/, ""),
      };
    });
}

async function fetchShelf(shelf) {
  const query = new URLSearchParams({
    shelf,
    sort: "date_added",
    order: "d",
    num_books: "100", // the most it gives: the newest 100, older ones are in the CSV already
    show_title: "1",
    show_author: "1",
    show_cover: "1",
    show_rating: "1",
    cover_size: "small",
    widget_id: String(Date.now()), // Goodreads caches by this id
  });
  const res = await fetch(`https://www.goodreads.com/review/custom_widget/${GOODREADS_USER}?${query}`, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Goodreads: ${res.status} for shelf ${shelf}`);
  return parseWidget(await res.text()).map((book) => ({ ...book, shelf }));
}

// Updates the ratings of known books and puts new ones first. Books missing from the shelves are left alone.
export function mergeBooks(csv, books) {
  const [header, ...rows] = parseCSV(csv);
  if (!header.includes("Cover")) header.push("Cover");
  const at = Object.fromEntries(header.map((name, i) => [name, i]));
  const known = new Map(rows.map((r) => [r[at["Book Id"]], r]));
  const added = [];
  const log = [];
  for (const { id, title, author, rating, cover, shelf } of books) {
    // Without a cover there is no id, and an unrated book is not needed yet.
    if (!id) {
      if (title) log.push(`! skipped, no cover on Goodreads: ${title}`);
      continue;
    }
    const row = known.get(id);
    if (row) {
      const old = row[at["My Rating"]];
      if (Number(old) === rating) continue;
      row[at["My Rating"]] = String(rating);
      log.push(`~ ${title}: ${old} to ${rating}`);
    } else if (rating) {
      const fresh = header.map(() => "");
      Object.entries({ "Book Id": id, Title: title, Author: author, "My Rating": String(rating), "Exclusive Shelf": shelf, Cover: cover }).forEach(
        ([name, value]) => (fresh[at[name]] = value)
      );
      known.set(id, fresh);
      added.push(fresh);
      log.push(`+ ${title}: ${rating}`);
    }
  }
  return { csv: log.some((l) => l[0] !== "!") ? toCSV([header, ...added, ...rows]) : csv, log };
}

// Liked films from the export, latest rated first, without those picked by hand. Posters are not in the export: known ones are kept.
export function moviesFromExport(csv, pickedYml, current) {
  const [header, ...rows] = parseCSV(csv);
  for (const name of ["Const", "Your Rating", "Date Rated", "Title", "Title Type"])
    if (!header.includes(name)) throw new Error(`IMDb export: no "${name}" column`);
  const skip = new Set([...SAME_MOVIE, ...(pickedYml.match(/tt\d+/g) ?? [])]);
  const images = new Map(current.map((m) => [m.id, m.image]));
  return rows
    .map((r) => Object.fromEntries(header.map((name, i) => [name, r[i] ?? ""])))
    .filter((r) => Number(r["Your Rating"]) >= MIN_MOVIE_RATING && /^(tv ?)?movie$/i.test(r["Title Type"]) && !skip.has(r.Const))
    .sort((a, b) => b["Date Rated"].localeCompare(a["Date Rated"]))
    .map((r) => ({ id: r.Const, title: r.Title, rating: Number(r["Your Rating"]), image: images.get(r.Const) ?? "" }));
}

async function main() {
  if (existsSync(IMDB_EXPORT)) {
    const old = readFileSync(MOVIES, "utf8");
    const movies = moviesFromExport(readFileSync(IMDB_EXPORT, "utf8"), readFileSync(PICKED_MOVIES, "utf8"), JSON.parse(old));
    if (!movies.length) throw new Error("IMDb export: no liked movies in it");
    writeFileSync(MOVIES, JSON.stringify(movies, null, 2) + "\n");
    console.log(`Movies: ${JSON.parse(old).length} before, ${movies.length} now`);
  }

  const books = (await Promise.all(SHELVES.map(fetchShelf))).flat();
  if (!books.length) throw new Error("Goodreads: the shelves came back empty");
  const { csv, log } = mergeBooks(readFileSync(BOOKS, "utf8"), books);
  writeFileSync(BOOKS, csv);
  console.log(`Books: ${books.length} on the shelves, ${log.length ? "changes:" : "nothing new"}`);
  log.forEach((line) => console.log(line));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
