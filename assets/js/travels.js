// Over the painted map at /travels/: point at a country, on the map or in the list, and its name appears in pen.
const map = document.querySelector(".map");
const canvas = map.querySelector("canvas");
const buttons = [...document.querySelectorAll("[data-country]")];

fetch(canvas.dataset.shapes)
  .then((answer) => answer.json())
  .then(({ width, height, countries }) => {
    const make = (name, attributes) => {
      const element = document.createElementNS("http://www.w3.org/2000/svg", name);
      for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
      return element;
    };
    const sheet = make("svg", { viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" });
    const label = document.createElement("span");
    label.className = "pen";
    label.setAttribute("aria-hidden", "true");
    map.append(sheet, label);
    // On a phone the map is wider than the screen: it starts at the Atlantic, with both shores.
    const scroll = map.parentElement;
    const centre = (x, behavior) => scroll.scrollTo({ left: x * map.clientWidth - scroll.clientWidth / 2, behavior });
    centre(0.4);

    const hide = () => {
      for (const element of document.querySelectorAll(".shown")) element.classList.remove("shown");
    };

    for (const button of buttons) {
      const { at, path } = countries.find(({ name }) => name === button.dataset.country);
      const shape = make("g", {});
      // The dot makes a small country as easy to point at as the others.
      shape.append(make("path", { d: path }), make("circle", { cx: at[0], cy: at[1], r: 9 }));
      sheet.append(shape);

      const show = () => {
        hide();
        label.textContent = button.dataset.country;
        label.style.left = `${(at[0] / width) * 100}%`;
        label.style.top = `${(at[1] / height) * 100}%`;
        label.classList.toggle("before", at[0] > width * 0.8);
        for (const element of [shape, button, label]) element.classList.add("shown");
      };
      for (const element of [shape, button]) {
        element.addEventListener("pointerenter", show);
        element.addEventListener("pointerleave", (event) => event.pointerType === "mouse" && hide());
        element.addEventListener("click", show);
      }
      button.addEventListener("focus", show);
      button.addEventListener("blur", hide);
      button.addEventListener("click", () => centre(at[0] / width, "smooth"));
    }
  });
