# andreacipriani.github.io

Source of [andreacipriani.github.io](https://andreacipriani.github.io/), built with [Jekyll](https://jekyllrb.com/) and a trimmed copy of the [al-folio](https://github.com/alshedivat/al-folio) theme (MIT, see [LICENSE](LICENSE)).

## Where things are

- `_pages/`: pages. The navigation menu is defined by their front matter (`nav`, `nav_order`).
- `_posts/`: notes. `_projects/`: projects. `_news/`: news on the home page.
- `assets/json/resume.json`: the CV.
- `_data/movies.json`: movies, in the order they are shown. Those under `hidden` stay out of the page. `assets/data/goodreads.csv`: books, of which the page shows those rated 4 or more.
- `_config.yml`: settings. `_sass/`: styles.
- `abstraction/` and `parole/`: standalone pages outside the theme.

## Run it locally

With Docker, `docker compose up`, then open <http://localhost:8080>.

Without Docker you need the Ruby version in `.ruby-version`, Node and ImageMagick:

```bash
bundle install
bundle exec jekyll serve
```

## Deploy

Every push to `master` builds the site and publishes it to the `gh-pages` branch. Pull requests only build it.

## Refresh the movies and books

The "Sync favorites" workflow runs on the 1st of each month and publishes the site when something changed.

- Books come from Goodreads by themselves.
- Movies need the IMDb export, because IMDb does not allow automated reading. Export your ratings from IMDb, name the file `imdb.csv` and upload it to `assets/data/`. The workflow adds the movies rated 8 or more, except those under `hidden` in `_data/movies.json`.

GitHub pauses scheduled workflows after 60 days without activity in the repository. If that happens, enable it again in the Actions tab.

## Update dependencies

Versions are pinned in `Gemfile.lock` and `package-lock.json`. Run `bundle update` and `npm update`, check the site locally, and commit the lockfiles.
