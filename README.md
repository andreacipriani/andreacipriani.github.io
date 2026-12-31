# andreacipriani.github.io

Source of [andreacipriani.github.io](https://andreacipriani.github.io/), built with [Jekyll](https://jekyllrb.com/).

## Content

Everything the site says is in `content/`, apart from the design. Edit a file there and push: the pages follow.

| What           | Where                                                     |
| -------------- | --------------------------------------------------------- |
| Notes          | `content/_posts/2026-11-20-the-title.md`, one file each   |
| Projects       | `content/_projects/`, one file each                       |
| Pages          | `content/pages/`: title, address and introduction of each |
| Books          | `content/data/books.yml`                                  |
| Movies         | `content/data/movies.yml`                                 |
| Quotes         | `content/data/quotes.yml`                                 |
| Poems          | `content/data/poems.yml`                                  |
| Spots          | `content/data/spots.yml`                                  |
| Travels        | `content/data/travels.yml`                                |
| CV             | `content/data/cv.yml`                                     |
| Demos and menu | `content/data/experiments.yml`, `content/data/menu.yml`   |

To write a note, add a file named with its date:

```markdown
---
title: The title
description: One line under the title.
---

The text, in Markdown.

![What the picture shows](/assets/img/picture.jpg "An optional caption")
```

`/favorites/` shows the first ones of each list, and `content/pages/favorites.md` names its groups.

The files of books and movies explain their fields at the top. `hidden` keeps a title out of the site for good.

## Design

- `_layouts/` and `_includes/`: the templates. `_sass/_ink.scss`: the look. `assets/js/ink.js`: the brush paintings.
- `assets/js/favorites/`: the 3D piazza and its rooms, at `/world/`. `/world/#library` starts in the library.
- `_plugins/`: pictures, links and the order of the books. `_config.yml`: settings, Google Analytics included.
- `abstraction/`, `parole/` and `playground/`: demos with their own code.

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
- Movies need the IMDb export, because IMDb does not allow automated reading. Export your ratings from IMDb, name the file `imdb.csv` and upload it to `content/data/`. The workflow adds the movies rated 8 or more, except those under `hidden` in `content/data/movies.yml`.

GitHub pauses scheduled workflows after 60 days without activity in the repository. If that happens, enable it again in the Actions tab.

## Update dependencies

Versions are pinned in `Gemfile.lock` and `package-lock.json`. Run `bundle update` and `npm update`, check the site locally, and commit the lockfiles.
