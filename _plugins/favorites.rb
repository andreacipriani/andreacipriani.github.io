# Prepares the books of content/data/books.yml for the pages: only the liked ones, in the order they are shown. The movies
# are in order already: site.data.movie_groups has them in two, from the first one rated less than TOP_RATING on.
class FavoritesGenerator < Jekyll::Generator
  AREAS = { "literature" => "Literature", "nonfiction" => "Nonfiction" }.freeze
  MIN_RATING = 4
  TOP_RATING = 9

  def generate(site)
    data = site.data["books"]
    authors = data["hidden_authors"] || []
    liked = data["books"].reject { |b| b["hidden"] || authors.include?(b["author"]) || b["rating"].to_f < MIN_RATING }
    order = liked.each_with_index.sort_by do |b, i|
      [AREAS.keys.index(b["area"]) || 0, -b["rating"].to_f, b["mainstream"] ? 1 : 0, i]
    end
    site.data["bookshelf"] = order.map { |b, _| book(b) }

    movies = site.data["movies"]["favorites"]
    rest = movies.index { |m| (m["rank"] || m["rating"] || TOP_RATING) < TOP_RATING } || movies.size
    site.data["movie_groups"] = [movies.take(rest), movies.drop(rest)].reject(&:empty?)
  end

  def book(b)
    open_library = "https://covers.openlibrary.org/b/isbn/#{b["isbn"]}" if b["isbn"]
    covers = open_library ? ["#{open_library}-L.jpg", "#{open_library}-M.jpg"] : []
    covers << b["cover"] if b["cover"]
    {
      "area" => AREAS[b["area"]] || AREAS["literature"],
      "title" => b["title"].to_s,
      "subtitle" => b["author"],
      "url" => "https://www.goodreads.com/book/show/#{b["goodreads"]}",
      "image" => open_library ? "#{open_library}-M.jpg" : b["cover"].to_s,
      "covers" => covers,
    }
  end
end
