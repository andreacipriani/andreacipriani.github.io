// Reads the Goodreads export. To update the shelf, replace assets/data/goodreads.csv with a new export.

// Books to exclude by ID
const EXCLUDE_IDS = new Set([
  "49402100", // Francesco Costa
  "13329968", // What I Talk About... (Harry Styles edition)
  "3228917", // Outliers
  "18807860", // Catalogo delle idee chic (duplicate of Dictionary of Accepted Ideas)
]);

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

const PIN_SECOND = "11468377"; // Thinking, Fast and Slow
const PIN_LAST = "5297"; // Dorian Gray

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
    const rating = parseInt(col(cols, "My Rating"), 10);
    if (EXCLUDE_IDS.has(id) || !(rating > 3)) continue;
    const isbn = COVER_OVERRIDES[id] || cleanISBN(col(cols, "ISBN13")) || cleanISBN(col(cols, "ISBN"));
    const cover = isbn && `https://covers.openlibrary.org/b/isbn/${isbn}`;
    books.push({
      id,
      rating,
      title: TITLE_OVERRIDES[id] || col(cols, "Title"),
      subtitle: col(cols, "Author").replace(/\s+/g, " "),
      url: `https://www.goodreads.com/book/show/${id}`,
      image: cover ? `${cover}-M.jpg` : "",
      covers: cover ? [`${cover}-L.jpg`, `${cover}-M.jpg`] : [],
    });
  }

  // Highest rated first, keeping the export's order for ties
  books.sort((a, b) => b.rating - a.rating);
  const second = books.findIndex((b) => b.id === PIN_SECOND);
  if (second > 1) books.splice(1, 0, books.splice(second, 1)[0]);
  const last = books.findIndex((b) => b.id === PIN_LAST);
  if (last !== -1) books.push(books.splice(last, 1)[0]);
  return books;
}
