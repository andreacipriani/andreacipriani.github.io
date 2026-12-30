// Reads the books in assets/data/goodreads.csv: a Goodreads export that scripts/sync-favorites.mjs keeps up to date.

// The two sides of the library. "Area" in the file says which one a book is in; the sync fills it in for new books.
export const AREAS = { literature: "Literature", nonfiction: "Nonfiction" };

// Books to exclude by ID
const EXCLUDE_IDS = new Set([
  "49402100", // Francesco Costa
  "13329968", // What I Talk About... (Harry Styles edition)
  "3228917", // Outliers
  "18807860", // Catalogo delle idee chic (duplicate of Dictionary of Accepted Ideas)
  "41795733", // Range
]);
const EXCLUDE_AUTHORS = new Set(["Zerocalcare"]);

// Shorter titles than the ones on Goodreads
const TITLE_OVERRIDES = {
  141526: "Pulp", // Bukowski
  6751: "Consider the Lobster", // DFW
};

// ISBNs to take the cover from, for books with no ISBN or obscure editions
const COVER_OVERRIDES = {
  5297: "9780141439570", // Dorian Gray Penguin Classics
  35336032: "9780140442274", // Schopenhauer Essays (Penguin)
  18620743: "9780141183534", // Swann's Way Penguin Classics
  11297: "9780375704024", // Norwegian Wood Vintage
  16107147: "9780806508085", // Artificial Paradises Citadel Press
};

// Within the same rating, these go after the literature
const MAINSTREAM_IDS = new Set([
  "242472", // The Black Swan
  "5759", // Fight Club
]);

function parseCSVLine(line) {
  const result = [];
  let inQuotes = false;
  let val = "";
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        val += '"';
        i++;
      } else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(val);
      val = "";
    } else val += ch;
  }
  result.push(val);
  return result;
}

// Goodreads wraps ISBNs for Excel: ="0465026567"
const cleanISBN = (raw) =>
  raw
    .replace(/^[="]+/, "")
    .replace(/"+$/, "")
    .trim();

export function parseBooks(text) {
  const lines = text.split("\n").filter((l) => l.trim());
  const headers = parseCSVLine(lines[0]);
  const col = (cols, name) => cols[headers.indexOf(name)];
  const books = [];
  for (const line of lines.slice(1)) {
    const cols = parseCSVLine(line);
    const id = col(cols, "Book Id");
    const rating = parseFloat(col(cols, "My Rating"));
    if (EXCLUDE_IDS.has(id) || EXCLUDE_AUTHORS.has(col(cols, "Author").trim()) || !(rating >= 4)) continue;
    const isbn = COVER_OVERRIDES[id] || cleanISBN(col(cols, "ISBN13")) || cleanISBN(col(cols, "ISBN"));
    const openLibrary = isbn && `https://covers.openlibrary.org/b/isbn/${isbn}`;
    const covers = openLibrary ? [`${openLibrary}-L.jpg`, `${openLibrary}-M.jpg`] : [];
    const goodreadsCover = col(cols, "Cover"); // only on books added by the sync
    if (goodreadsCover) covers.push(goodreadsCover);
    books.push({
      id,
      area: AREAS[col(cols, "Area")] || AREAS.literature,
      rating,
      title: TITLE_OVERRIDES[id] || col(cols, "Title"),
      subtitle: col(cols, "Author").replace(/\s+/g, " "),
      url: `https://www.goodreads.com/book/show/${id}`,
      image: openLibrary ? `${openLibrary}-M.jpg` : goodreadsCover || "",
      covers,
    });
  }

  // One area after the other, each with the highest rated first, keeping the file's order for ties
  const areas = Object.values(AREAS);
  const mainstream = (b) => (MAINSTREAM_IDS.has(b.id) ? 1 : 0);
  books.sort((a, b) => areas.indexOf(a.area) - areas.indexOf(b.area) || b.rating - a.rating || mainstream(a) - mainstream(b));
  return books;
}
