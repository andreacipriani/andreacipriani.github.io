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

    let clicked = null; // this one stays, also when the page scrolls away from the pointer
    const hide = () => {
      delete label.dataset.name;
      for (const element of document.querySelectorAll(".shown")) element.classList.remove("shown");
    };

    for (const button of buttons) {
      const { name, at, path } = countries.find((country) => country.name === button.dataset.country);
      const shape = make("g", {});
      // The dot makes a small country as easy to point at as the others.
      shape.append(make("path", { d: path }), make("circle", { cx: at[0], cy: at[1], r: 9 }));
      sheet.append(shape);

      const show = () => {
        hide();
        clicked = null;
        label.textContent = label.dataset.name = name;
        label.style.left = `${(at[0] / width) * 100}%`;
        label.style.top = `${(at[1] / height) * 100}%`;
        label.classList.toggle("before", at[0] > width * 0.8);
        for (const element of [shape, button, label]) element.classList.add("shown");
      };
      for (const element of [shape, button]) {
        // Moves only: when the page scrolls, countries pass under a pointer that rests.
        element.addEventListener("pointermove", () => label.dataset.name !== name && show());
        element.addEventListener("pointerleave", (event) => event.pointerType === "mouse" && clicked !== name && hide());
        element.addEventListener("click", () => {
          show();
          clicked = name;
        });
      }
      button.addEventListener("focus", show);
      button.addEventListener("blur", hide);
      button.addEventListener("click", () => {
        centre(at[0] / width, "smooth");
        // The list is long: from its end the map is out of sight.
        const { top, bottom } = scroll.getBoundingClientRect();
        if (top < -60 || bottom > innerHeight + 60) scroll.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  });
