// Still images link to the original file if the browser lacks dialog support.
if (typeof HTMLDialogElement !== "undefined" && document.querySelector(".zoom")) {
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Project image");
  dialog.innerHTML =
    '<div class="tools"><button type="button" class="size">Zoom in</button><button type="button" class="close" autofocus>Close ×</button></div><div class="viewer" tabindex="0"><img alt=""></div>';
  document.body.append(dialog);
  const view = dialog.querySelector(".viewer");
  const image = view.querySelector("img");
  const size = dialog.querySelector(".size");
  function resize(enlarge, point) {
    const bounds = image.getBoundingClientRect();
    const x = point ? (point.clientX - bounds.left) / bounds.width : 0.5;
    const y = point ? (point.clientY - bounds.top) / bounds.height : 0.5;
    if (enlarge) {
      const preferred = Math.min(image.naturalWidth, bounds.width * 2.4);
      image.style.width = Math.max(bounds.width * 1.5, preferred) + "px";
    } else image.style.removeProperty("width");
    view.classList.toggle("full", enlarge);
    size.textContent = enlarge ? "Fit to screen" : "Zoom in";
    view.scrollTo(
      enlarge ? image.offsetWidth * x - view.clientWidth / 2 + 12 : 0,
      enlarge ? image.offsetHeight * y - view.clientHeight / 2 + 12 : 0,
    );
  }
  size.onclick = () => resize(!view.classList.contains("full"));
  image.onclick = (e) => resize(!view.classList.contains("full"), e);
  window.addEventListener("resize", () => {
    if (dialog.open) resize(false);
  });
  dialog.querySelector(".close").onclick = () => dialog.close();
  view.onclick = (e) => {
    if (e.target === view) dialog.close();
  };
  document.querySelectorAll(".zoom").forEach((link) => {
    link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      image.src = link.href;
      image.alt = link.querySelector("img").alt;
      dialog.showModal();
      resize(false);
    });
  });
}
const videos = document.querySelectorAll("video");
for (const clip of videos)
  clip.addEventListener("play", () => {
    for (const other of videos) if (other !== clip) other.pause();
  });
