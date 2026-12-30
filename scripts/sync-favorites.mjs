// Refreshes the data behind /books/ and /movies/. Runs monthly in .github/workflows/sync-favorites.yml.
//
// Books: reads Andrea's shelves from the public Goodreads widget into assets/data/goodreads.csv. The "Area" column says which
//         side of the library a book is on, literature or nonfiction. It is looked up once; correct it by hand and it stays.
// Movies: turns the IMDb export in assets/data/imdb.csv, when there is one, into _data/movies.json.
//         IMDb does not allow automated reading of its pages, so that export has to be downloaded by hand.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const GOODREADS_USER = "51137577";
const SHELVES = ["read", "currently-reading"];
const MIN_MOVIE_RATING = 8;
const MIN_BOOK_RATING = 4; // the ones on the site, see assets/js/favorites/books-data.js

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const BOOKS = path("assets/data/goodreads.csv");
const IMDB_EXPORT = path("assets/data/imdb.csv");
const MOVIES = path("_data/movies.json");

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
  for (const name of ["Cover", "Area"]) if (!header.includes(name)) header.push(name);
  for (const row of rows) while (row.length < header.length) row.push(""); // a column may be new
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

// Library records of a book, { ddc, subjects }, to "literature", "nonfiction" or "" when they do not say.
// In the Dewey numbers the 800s are literature by language and form: 813 American fiction, 814 American essays.
export function areaOf(records) {
  let fiction = 0;
  let fact = 0;
  for (const { ddc = [], subjects = [] } of records) {
    for (const number of ddc) {
      const n = String(number).match(/^(\d)\d(\d)/);
      if (!n) continue;
      if (n[1] !== "8") fact += number.startsWith("741.5") ? 0 : 2;
      else if (/^8[1-7][123]/.test(number) || /^89\d\.\d*?[123]/.test(number)) fiction += 2;
      else if (/^8[1-7][4568]/.test(number) || /^80[89]/.test(number)) fact += 2;
    }
    for (const subject of subjects) {
      if (/non-?fiction|essay|history and criticism|biograph|diaries|philosophy|psychology|science(?! fiction)|economics|self-help/i.test(subject)) fact++;
      else if (/fiction|novel|poetry|drama|short stories|romanzi|racconti/i.test(subject)) fiction++;
    }
  }
  return fiction === fact ? "" : fiction > fact ? "literature" : "nonfiction";
}

async function lookUpArea(title, author) {
  const short = title.split(/[:(]/)[0].trim();
  const get = async (url, query) => {
    const res = await fetch(`${url}?${new URLSearchParams(query)}`, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`${res.status} from ${url}`);
    return res.json();
  };
  const openLibrary = async (query) =>
    (await get("https://openlibrary.org/search.json", { ...query, fields: "ddc,subject" })).docs.map((d) => ({ ddc: d.ddc, subjects: d.subject }));
  const sources = [
    () => openLibrary({ title: short, author, limit: "5" }),
    async () =>
      ((await get("https://www.googleapis.com/books/v1/volumes", { q: `intitle:"${short}" inauthor:"${author}"` })).items ?? []).map((v) => ({
        subjects: v.volumeInfo.categories,
      })),
    () => openLibrary({ author, limit: "20" }), // what the author mostly writes
  ];
  for (const source of sources) {
    try {
      const area = areaOf(await source());
      if (area) return area;
    } catch (error) {
      console.log(`! ${title}: ${error.message}`);
    }
  }
  return "";
}

// Fills in the area of the books on the site that have none. One that is not found stays empty, which the site shows under
// literature, and is looked up again the next time.
export async function fillAreas(csv, lookUp = lookUpArea) {
  const [header, ...rows] = parseCSV(csv);
  const at = Object.fromEntries(header.map((name, i) => [name, i]));
  const log = [];
  for (const row of rows) {
    if (row[at.Area] || !(Number(row[at["My Rating"]]) >= MIN_BOOK_RATING)) continue;
    row[at.Area] = await lookUp(row[at.Title], row[at.Author]);
    log.push(`${row[at.Area] ? "~" : "!"} ${row[at.Title]}: ${row[at.Area] || "no area found, shown under literature"}`);
  }
  return { csv: log.some((l) => l[0] !== "!") ? toCSV([header, ...rows]) : csv, log };
}

// Adds the liked films of the export to the favorites, top rated first. Within a rating the order in the file is kept, since it
// is chosen by hand, and new films go last, the least voted (least mainstream) first. Films under "hidden" never come back.
// Films picked by hand stay whatever their rating, and "rank" places a film as if it had that rating. The export has no posters.
export function mergeMovies(csv, { favorites, hidden }) {
  const [header, ...rows] = parseCSV(csv);
  for (const name of ["Const", "Your Rating", "Num Votes", "Title", "Title Type"])
    if (!header.includes(name)) throw new Error(`IMDb export: no "${name}" column`);
  const films = rows.map((r) => Object.fromEntries(header.map((name, i) => [name, r[i] ?? ""])));
  const ratings = new Map(films.map((f) => [f.Const, Number(f["Your Rating"])]));
  const skip = new Set([...favorites.map((m) => m.id), ...hidden.map((m) => m.id ?? m.title)]);
  const kept = favorites
    .map((m) => (ratings.has(m.id) ? { ...m, rating: ratings.get(m.id) } : m))
    .filter((m) => m.picked || m.rating >= MIN_MOVIE_RATING);
  const added = films
    .filter((f) => Number(f["Your Rating"]) >= MIN_MOVIE_RATING && /^(tv ?)?movie$/i.test(f["Title Type"]))
    .filter((f) => !skip.has(f.Const) && !skip.has(f.Title))
    .sort((a, b) => Number(a["Num Votes"]) - Number(b["Num Votes"]))
    .map((f) => ({ id: f.Const, title: f.Title, rating: Number(f["Your Rating"]), image: "" }));
  const rank = (m) => m.rank ?? m.rating ?? MIN_MOVIE_RATING;
  return { favorites: [...kept, ...added].sort((a, b) => rank(b) - rank(a)), hidden };
}

async function main() {
  if (existsSync(IMDB_EXPORT)) {
    const old = JSON.parse(readFileSync(MOVIES, "utf8"));
    const movies = mergeMovies(readFileSync(IMDB_EXPORT, "utf8"), old);
    writeFileSync(MOVIES, JSON.stringify(movies, null, 2) + "\n");
    console.log(`Movies: ${old.favorites.length} before, ${movies.favorites.length} now`);
  }

  const books = (await Promise.all(SHELVES.map(fetchShelf))).flat();
  if (!books.length) throw new Error("Goodreads: the shelves came back empty");
  const merged = mergeBooks(readFileSync(BOOKS, "utf8"), books);
  const { csv, log: areas } = await fillAreas(merged.csv);
  const log = [...merged.log, ...areas];
  writeFileSync(BOOKS, csv);
  console.log(`Books: ${books.length} on the shelves, ${log.length ? "changes:" : "nothing new"}`);
  log.forEach((line) => console.log(line));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
