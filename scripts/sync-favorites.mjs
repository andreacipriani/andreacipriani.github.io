// Refreshes the lists behind /books/ and /movies/. Runs monthly in .github/workflows/sync-favorites.yml.
//
// Books: reads Andrea's shelves from the public Goodreads widget into content/data/books.yml: new ratings, and new books at the
//         top. "area" says which side of the library a book is on, literature or nonfiction. It is looked up once; correct it by
//         hand and it stays.
// Movies: adds the IMDb export in content/data/imdb.csv, when there is one, to content/data/movies.yml.
//         IMDb does not allow automated reading of its pages, so that export has to be downloaded by hand.
//
// Comments and everything else written by hand in the two files are left as they are.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";

const GOODREADS_USER = "51137577";
const SHELVES = ["read", "currently-reading"];
const MIN_MOVIE_RATING = 8;
const MIN_BOOK_RATING = 4; // the ones on the site, see _plugins/favorites.rb

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const BOOKS = path("content/data/books.yml");
const MOVIES = path("content/data/movies.yml");
const IMDB_EXPORT = ["content/data/imdb.csv", "assets/data/imdb.csv"].map(path).find(existsSync); // the second is where it used to go

const write = (doc) => doc.toString({ lineWidth: 0, flowCollectionPadding: false });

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
  return parseWidget(await res.text());
}

// Updates the ratings of known books and puts new ones first. Books missing from the shelves are left alone.
export function mergeBooks(doc, books) {
  const list = doc.get("books");
  const known = new Map(list.items.map((item) => [String(item.get("goodreads")), item]));
  const added = [];
  const log = [];
  for (const { id, title, author, rating, cover } of books) {
    // Without a cover there is no id, and an unrated book is not needed yet.
    if (!id) {
      if (title) log.push(`! skipped, no cover on Goodreads: ${title}`);
      continue;
    }
    const book = known.get(id);
    if (book) {
      const old = book.get("rating");
      if (old === rating) continue;
      book.set("rating", rating);
      log.push(`~ ${title}: ${old} to ${rating}`);
    } else if (rating) {
      const fresh = doc.createNode({ title, author, rating, goodreads: Number(id), cover });
      known.set(id, fresh);
      added.push(fresh);
      log.push(`+ ${title}: ${rating}`);
    }
  }
  list.items.unshift(...added);
  return log;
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
export async function fillAreas(doc, lookUp = lookUpArea) {
  const log = [];
  for (const book of doc.get("books").items) {
    if (book.get("area") || book.get("hidden") || !(book.get("rating") >= MIN_BOOK_RATING)) continue;
    const area = await lookUp(book.get("title"), book.get("author"));
    if (area) book.set("area", area);
    log.push(`${area ? "~" : "!"} ${book.get("title")}: ${area || "no area found, shown under literature"}`);
  }
  return log;
}

// Adds the liked films of the export to the favorites, after the "top" ones, top rated first. Within a rating the order in the file is kept, since it
// is chosen by hand, and new films go last, the least voted (least mainstream) first. Films under "hidden" never come back.
// Films picked by hand stay whatever their rating, and "rank" places a film as if it had that rating. The export has no posters.
export function mergeMovies(csv, doc) {
  const [header, ...rows] = parseCSV(csv);
  for (const name of ["Const", "Your Rating", "Num Votes", "Title", "Title Type"])
    if (!header.includes(name)) throw new Error(`IMDb export: no "${name}" column`);
  const films = rows.map((r) => Object.fromEntries(header.map((name, i) => [name, r[i] ?? ""])));
  const ratings = new Map(films.map((f) => [f.Const, Number(f["Your Rating"])]));
  const favorites = doc.get("favorites");
  const skip = new Set([...favorites.items.map((m) => m.get("imdb")), ...doc.get("hidden").items.map((m) => m.get("imdb") ?? m.get("title"))]);
  for (const film of favorites.items) {
    const rating = ratings.get(film.get("imdb"));
    if (rating && rating !== film.get("rating")) film.set("rating", rating);
  }
  const kept = favorites.items.filter((m) => m.get("top") || m.get("picked") || m.get("rating") >= MIN_MOVIE_RATING);
  const added = films
    .filter((f) => Number(f["Your Rating"]) >= MIN_MOVIE_RATING && /^(tv ?)?movie$/i.test(f["Title Type"]))
    .filter((f) => !skip.has(f.Const) && !skip.has(f.Title))
    .sort((a, b) => Number(a["Num Votes"]) - Number(b["Num Votes"]))
    .map((f) => doc.createNode({ title: f.Title, rating: Number(f["Your Rating"]), imdb: f.Const }));
  const rank = (m) => m.get("rank") ?? m.get("rating") ?? MIN_MOVIE_RATING;
  favorites.items = [...kept, ...added].sort((a, b) => !!b.get("top") - !!a.get("top") || (a.get("top") ? 0 : rank(b) - rank(a)));
}

async function main() {
  if (IMDB_EXPORT) {
    const movies = parseDocument(readFileSync(MOVIES, "utf8"));
    const before = movies.get("favorites").items.length;
    mergeMovies(readFileSync(IMDB_EXPORT, "utf8"), movies);
    writeFileSync(MOVIES, write(movies));
    console.log(`Movies: ${before} before, ${movies.get("favorites").items.length} now`);
  }

  const shelves = (await Promise.all(SHELVES.map(fetchShelf))).flat();
  if (!shelves.length) throw new Error("Goodreads: the shelves came back empty");
  const books = parseDocument(readFileSync(BOOKS, "utf8"));
  const log = [...mergeBooks(books, shelves), ...(await fillAreas(books))];
  if (log.some((line) => line[0] !== "!")) writeFileSync(BOOKS, write(books));
  console.log(`Books: ${shelves.length} on the shelves, ${log.length ? "changes:" : "nothing new"}`);
  log.forEach((line) => console.log(line));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
