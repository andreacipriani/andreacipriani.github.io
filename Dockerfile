FROM ruby:3.4-slim

# nodejs is used by the minifier, imagemagick for the responsive images
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential git imagemagick nodejs && \
    rm -rf /var/lib/apt/lists/*

ENV LANG=C.UTF-8

WORKDIR /srv/jekyll
COPY Gemfile Gemfile.lock ./
RUN bundle install

EXPOSE 8080 35729
CMD ["bundle", "exec", "jekyll", "serve", "--host=0.0.0.0", "--port=8080", "--livereload", "--force_polling"]
