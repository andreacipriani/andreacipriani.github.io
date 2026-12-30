// The theme button, the menu and the copy buttons on code.
const root = document.documentElement;

document.querySelector(".theme").addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("theme", root.dataset.theme);
  document
    .querySelector("iframe.giscus-frame")
    ?.contentWindow.postMessage({ giscus: { setConfig: { theme: root.dataset.theme } } }, "https://giscus.app");
});

const menu = document.querySelector(".menu");
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !menu.open) return;
  menu.open = false;
  menu.querySelector("summary").focus();
});

for (const pre of document.querySelectorAll(".prose pre.highlight")) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy";
  button.textContent = "copy";
  button.addEventListener("click", async () => {
    await navigator.clipboard.writeText(pre.innerText);
    button.textContent = "copied";
    setTimeout(() => (button.textContent = "copy"), 2000);
  });
  pre.parentElement.append(button);
}

// A cover that is missing, or a blank pixel in its place, leaves the title that is behind it.
for (const img of document.querySelectorAll(".fav-item-cover img")) {
  const check = () => img.naturalWidth < 20 && img.remove();
  if (img.complete) check();
  else img.addEventListener("load", check);
  img.addEventListener("error", () => img.remove());
}

// The rows of logos roll, unless the visitor prefers less motion
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  for (const row of document.querySelectorAll(".carousel")) {
    const track = document.createElement("span");
    track.className = "track";
    track.append(...row.querySelectorAll("img"));
    const copy = track.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    for (const image of copy.children) image.alt = "";
    row.replaceChildren(track, copy);
    row.classList.add("rolling");
  }
}
