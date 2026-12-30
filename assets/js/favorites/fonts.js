// The fonts drawn onto the covers and the paintings.
const PAINTED = {
  "Rock Salt": "rock-salt",
  "Caveat Brush": "caveat-brush",
  "Homemade Apple": "homemade-apple",
  "Special Elite": "special-elite",
  "IM Fell": "im-fell-dw-pica",
  "Covered By Your Grace": "covered-by-your-grace",
};

export function loadPaintedFonts(folder) {
  return Promise.all(
    Object.entries(PAINTED).map(async ([name, file]) => {
      const face = new FontFace(name, `url(${folder}${file}.woff2)`);
      document.fonts.add(await face.load());
    })
  );
}

export function loadSiteFonts() {
  return Promise.all([document.fonts.load("700 20px 'Roboto Slab'"), document.fonts.load("700 20px Roboto")]);
}
