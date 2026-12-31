// Writes assets/data/world.json, the shapes of the countries on the map at /travels/, from Natural Earth. To run it again:
// npm install --no-save d3-geo topojson-client world-atlas && node scripts/world-map.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";

const WIDTH = 2000;
const NAMES = {
  "United States of America": "United States",
  Macedonia: "North Macedonia",
  Turkey: "Türkiye",
  Vatican: "Vatican City",
  Macao: "Macau",
  eSwatini: "Eswatini",
  Congo: "Republic of the Congo",
  "Dem. Rep. Congo": "Democratic Republic of the Congo",
  "Faeroe Is.": "Faroe Islands",
  "Cabo Verde": "Cape Verde",
  "W. Sahara": "Western Sahara",
  "N. Cyprus": "Northern Cyprus",
  "St-Martin": "Saint Martin",
  "St-Barthélemy": "Saint Barthélemy",
  "St. Vin. and Gren.": "Saint Vincent and the Grenadines",
  "U.S. Virgin Is.": "US Virgin Islands",
};
const LONGER = [
  [/^S\. (?=Sudan)/, "South "],
  [/^N\. /, "Northern "],
  [/^St\. /, "Saint "],
  [/^Fr\. /, "French "],
  [/^Br\. /, "British "],
  [/^Eq\. /, "Equatorial "],
  [/\bIs\.$/, "Islands"],
  [/\bRep\.$/, "Republic"],
  [/\bHerz\.$/, "Herzegovina"],
  [/\bBarb\.$/, "Barbuda"],
];

const atlas = JSON.parse(readFileSync(new URL("../node_modules/world-atlas/countries-50m.json", import.meta.url)));
// France and the Netherlands have land across the ocean that is not painted with them.
const OVERSEAS = { France: "Overseas France", Netherlands: "Caribbean Netherlands" };
const inEurope = ([[[lng, lat]]]) => lng > -12 && lng < 20 && lat > 35;
const lands = feature(atlas, atlas.objects.countries)
  .features.filter((f) => f.properties.name !== "Antarctica")
  .flatMap((f) => {
    const overseas = OVERSEAS[f.properties.name];
    if (!overseas) return [f];
    const part = (name, inside) => ({
      ...f,
      properties: { name },
      geometry: { type: "MultiPolygon", coordinates: f.geometry.coordinates.filter((p) => inEurope(p) === inside) },
    });
    return [part(f.properties.name, true), part(overseas, false)];
  });

// Turned a little, so that the map is cut in the Bering Strait and not through Russia.
const projection = geoNaturalEarth1().rotate([-11, 0]).fitWidth(WIDTH, { type: "FeatureCollection", features: lands });
const [[, top], [, bottom]] = geoPath(projection).bounds({ type: "FeatureCollection", features: lands });
const [x, y] = projection.translate();
projection.translate([x, y - top]);

// Whole units, and each point relative to the one before it: it makes a small file.
const shorten = (path) =>
  (path.match(/M[^MZ]+/g) ?? [])
    .map((ring) => {
      const points = ring.slice(1).split("L").map((p) => p.split(",").map((n) => Math.round(Number(n)))); // prettier-ignore
      const kept = points.filter(([a, b], i) => !i || a !== points[i - 1][0] || b !== points[i - 1][1]);
      if (kept.length < 3) return "";
      const steps = kept.slice(1).map(([a, b], i) => `${a - kept[i][0]} ${b - kept[i][1]}`);
      return `M${kept[0].join(" ")}l${steps.join(" ").replaceAll(" -", "-")}z`;
    })
    .join("");

const countries = lands
  .map((land) => {
    const name = NAMES[land.properties.name] ?? LONGER.reduce((n, [from, to]) => n.replace(from, to), land.properties.name);
    // The middle of the largest part, where its name points: for the United States the mainland and not Alaska.
    const parts = land.geometry.type === "Polygon" ? [land.geometry.coordinates] : land.geometry.coordinates;
    const shapes = parts.map((coordinates) => ({ type: "Polygon", coordinates }));
    const area = geoPath(projection).area;
    const largest = shapes.reduce((a, b) => (area(b) > area(a) ? b : a));
    const [cx, cy] = geoPath(projection).centroid(largest);
    return { name, at: [Math.round(cx), Math.round(cy)], path: shorten(geoPath(projection)(land)) };
  })
  .sort((a, b) => a.name.localeCompare(b.name));

const file = new URL("../assets/data/world.json", import.meta.url);
writeFileSync(file, JSON.stringify({ width: WIDTH, height: Math.ceil(bottom - top), countries }).replaceAll("},{", "},\n{") + "\n");
