---
layout: favorites
permalink: /spots/
title: My favorite spots
description: Restaurants, bars, cafés and more.
nav: false
room: tram
loading: Waiting for the tram…
---

<style>
.spots-intro {
  font-size: 0.95rem;
  color: var(--global-text-color-light, #888);
  margin-bottom: 2.5rem;
}

.spot-group {
  margin: 1.4rem 0 0.3rem;
  font-size: 1.05rem;
  font-weight: 700;
}

.spot-list {
  columns: 15rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.92rem;
}

.spot-list li {
  break-inside: avoid;
  padding: 0.15rem 0;
}

.spot-city-section {
  margin-bottom: 3rem;
}

.spot-city-header {
  display: flex;
  align-items: baseline;
  gap: 0.7rem;
  margin-bottom: 1rem;
  padding-bottom: 0.6rem;
  border-bottom: 1px solid var(--global-divider-color);
}

.spot-city-name {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--global-text-color);
  margin: 0;
}

.spot-city-flag {
  font-size: 1.2rem;
}

.spot-map-wrapper {
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 4px 24px rgba(0,0,0,0.10);
  border: 1px solid var(--global-divider-color);
  position: relative;
  width: 100%;
  padding-top: 56%; /* 16:9 */
}

.spot-map-wrapper iframe {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}

.amigo-card {
  margin-top: 2.5rem;
  padding: 1.4rem 1.8rem;
  border: 1px solid var(--global-divider-color);
  border-radius: 14px;
  display: flex;
  align-items: center;
  gap: 1.5rem;
  flex-wrap: wrap;
}

.amigo-card-text {
  flex: 1;
  min-width: 200px;
}

.amigo-card-text p {
  margin: 0;
  font-size: 0.92rem;
  color: var(--global-text-color);
  line-height: 1.5;
}

.amigo-card-text strong {
  display: block;
  font-size: 1rem;
  margin-bottom: 0.3rem;
  color: var(--global-text-color);
}

.amigo-badge {
  flex-shrink: 0;
}

.amigo-badge img {
  width: 140px;
  height: auto;
  display: block;
}
</style>

<div id="fav-list">
<p class="spots-intro">A curated map of places I actually like — updated as I discover new ones.</p>

{% for city in site.data.spots %}
<div class="spot-city-section">
  <div class="spot-city-header">
    <span class="spot-city-flag">{{ city.flag }}</span>
    <h3 class="spot-city-name">{{ city.name }}</h3>
  </div>
  <div class="spot-map-wrapper">
    <iframe src="https://www.google.com/maps/d/embed?mid={{ city.map }}&ehbc=2E312F" title="Map of {{ city.name }}" allowfullscreen loading="lazy"></iframe>
  </div>
  {% for group in city.groups %}
  <h4 class="spot-group">{{ group.name }}</h4>
  <ul class="spot-list">
    {%- for place in group.places %}
    <li><a href="https://www.google.com/maps/search/{{ place.name | url_encode }}/@{{ place.lat }},{{ place.lng }},17z" target="_blank" rel="noopener">{{ place.name | escape }}</a></li>
    {%- endfor %}
  </ul>
  {% endfor %}
</div>
{% endfor %}
</div>

<div class="amigo-card">
  <div class="amigo-card-text">
    <strong>More spots on Amigo</strong>
    <p>Follow me on the Amigo app for recommendations from all around the world.</p>
  </div>
  <a class="amigo-badge" href="https://www.amigo.app/user/andreacipriani?userId=62d97757eaf4d30ed74d81a2" target="_blank" rel="noopener">
    <img src="/assets/img/appstore.png" alt="Download on the App Store">
  </a>
</div>
