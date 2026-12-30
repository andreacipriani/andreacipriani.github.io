# andreacipriani.github.io

Source of [andreacipriani.github.io](https://andreacipriani.github.io/), built with [Jekyll](https://jekyllrb.com/) and a trimmed copy of the [al-folio](https://github.com/alshedivat/al-folio) theme (MIT, see [LICENSE](LICENSE)).

## Where things are

- `_pages/`: pages. The navigation menu is defined by their front matter (`nav`, `nav_order`).
- `_posts/`: notes. `_projects/`: projects. `_news/`: news on the home page.
- `assets/json/resume.json`: the CV.
- `_data/movies.yml` and `assets/data/goodreads.csv`: movies and books.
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

## Update dependencies

Versions are pinned in `Gemfile.lock` and `package-lock.json`. Run `bundle update` and `npm update`, check the site locally, and commit the lockfiles.
