// Still images link to the original file if the browser lacks dialog support.
if (typeof HTMLDialogElement !== "undefined" && document.querySelector(".zoom")) {
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Project image");
  dialog.innerHTML =
    '<div class="tools"><button type="button" class="fit">Fit</button><button type="button" class="less" aria-label="Zoom out">−</button><button type="button" class="size" aria-label="Zoom in">+</button><button type="button" class="close" autofocus>Close ×</button></div><div class="viewer" tabindex="0"><img alt=""></div>';
  document.body.append(dialog);
  const view = dialog.querySelector(".viewer");
  const image = view.querySelector("img");
  const size = dialog.querySelector(".size");
  const less = dialog.querySelector(".less");
  const fit = dialog.querySelector(".fit");
  let level = 0;
  let fittedWidth = 0;
  function resize(next, point) {
    const bounds = image.getBoundingClientRect();
    const frame = view.getBoundingClientRect();
    const x = ((point?.clientX ?? frame.left + frame.width / 2) - bounds.left) / bounds.width;
    const y = ((point?.clientY ?? frame.top + frame.height / 2) - bounds.top) / bounds.height;
    if (!level) fittedWidth = bounds.width;
    level = Math.max(0, Math.min(next, 4));
    if (level) {
      image.style.width =
        Math.min(fittedWidth * 2 ** level, Math.max(fittedWidth * 2, image.naturalWidth * 1.6)) + "px";
    } else image.style.removeProperty("width");
    view.classList.toggle("full", level > 0);
    size.disabled = level === 4 || (level > 0 && image.offsetWidth >= image.naturalWidth * 1.6 - 1);
    less.disabled = fit.disabled = !level;
    image.style.cursor = size.disabled ? "zoom-out" : "zoom-in";
    view.scrollTo(
      level ? image.offsetWidth * x - view.clientWidth / 2 + 12 : 0,
      level ? image.offsetHeight * y - view.clientHeight / 2 + 12 : 0,
    );
  }
  size.onclick = () => resize(level + 1);
  less.onclick = () => resize(level - 1);
  fit.onclick = () => resize(0);
  image.onclick = (e) => resize(size.disabled ? 0 : level + 1, e);
  window.addEventListener("resize", () => {
    if (dialog.open) resize(0);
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
      resize(0);
    });
  });
}
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const canPreview = () => !reduceMotion.matches && !navigator.connection?.saveData;
const start = (video) => {
  video.muted = true;
  video.play().catch(() => {
    // Native controls remain available when the browser blocks autoplay.
  });
};

// Keep the original card stills until the visitor asks for a preview.
for (const card of document.querySelectorAll(".project")) {
  const previews = [...card.querySelectorAll("[data-preview]")].map((still) => {
    const video = document.createElement("video");
    video.muted = video.loop = video.playsInline = true;
    video.preload = "none";
    video.setAttribute("aria-hidden", "true");
    video.className = still.className;
    video.width = Number(still.getAttribute("width"));
    video.height = Number(still.getAttribute("height"));
    video.poster = still.src;
    const restore = () => {
      video.pause();
      if (video.isConnected) video.replaceWith(still);
    };
    video.addEventListener("error", restore);
    return { still, video, restore };
  });
  const show = () => {
    if (!canPreview()) return;
    for (const { still, video } of previews) {
      if (!video.src) video.src = "assets/videos/" + still.dataset.preview + ".mp4";
      if (still.isConnected) still.replaceWith(video);
      start(video);
    }
  };
  const hide = () => previews.forEach((item) => item.restore());
  card.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") show();
  });
  card.addEventListener("pointerleave", hide);
  card.addEventListener("focus", () => {
    if (card.matches(":focus-visible")) show();
  });
  card.addEventListener("blur", hide);
  reduceMotion.addEventListener("change", hide);
  window.addEventListener("pagehide", hide);
}

// Adjacent recordings illustrate parallel flows. Each can run, pause and seek independently.
const demos = document.querySelectorAll(".study video");
const visible = new Set();
const autoPaused = new WeakSet();
const held = new WeakSet();
function suspend(clip) {
  if (!clip.paused) {
    autoPaused.add(clip);
    clip.pause();
  }
}
function refreshDemos() {
  for (const clip of demos) {
    if (document.hidden || document.querySelector("dialog[open]") || !visible.has(clip)) {
      if (!document.fullscreenElement) suspend(clip);
    } else if (canPreview() && !held.has(clip) && clip.paused) start(clip);
  }
}
if (demos.length && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRatio: ratio } of entries) {
        if (ratio >= 0.36) visible.add(target);
        else if (ratio < 0.04) visible.delete(target);
      }
      refreshDemos();
    },
    { threshold: [0, 0.04, 0.36] },
  );
  for (const clip of demos) {
    observer.observe(clip);
    clip.addEventListener("pause", () => {
      if (!autoPaused.delete(clip) && !document.hidden) held.add(clip);
    });
    clip.addEventListener("play", () => held.delete(clip));
    clip.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse" && canPreview() && !held.has(clip)) {
        visible.add(clip);
        start(clip);
      }
    });
  }
  document.addEventListener("visibilitychange", refreshDemos);
  document.addEventListener("fullscreenchange", refreshDemos);
  const modal = document.querySelector("dialog");
  if (modal) new MutationObserver(refreshDemos).observe(modal, { attributeFilter: ["open"] });
  reduceMotion.addEventListener("change", () => {
    if (reduceMotion.matches) demos.forEach(suspend);
    else refreshDemos();
  });
}

const up = document.querySelector(".up");
if (up) {
  document.querySelectorAll(".chapter:nth-of-type(3n), .chapter:last-of-type").forEach((section) => {
    const back = document.createElement("a");
    back.className = "return";
    back.href = "#contents";
    back.textContent = "Back to sections ↑";
    section.append(back);
  });
  const update = () => up.classList.toggle("visible", scrollY > innerHeight * 1.25);
  window.addEventListener("scroll", update, { passive: true });
  update();
}

for (const strip of document.querySelectorAll(".stage.phones")) {
  const slides = [...strip.children];
  if (slides.length < 2) continue;
  const bar = document.createElement("div");
  bar.className = "strip-tools";
  bar.innerHTML =
    '<span aria-live="polite"></span><button type="button" aria-label="Previous screen">←</button><button type="button" aria-label="Next screen">→</button>';
  strip.after(bar);
  const [count, prev, next] = bar.children;
  let index = 0;
  function update() {
    const mid = strip.getBoundingClientRect().left + strip.clientWidth / 2;
    const distances = slides.map((item) =>
      Math.abs(item.getBoundingClientRect().left + item.offsetWidth / 2 - mid),
    );
    index = distances.indexOf(Math.min(...distances));
    count.textContent = index + 1 + " of " + slides.length;
    prev.disabled = index === 0;
    next.disabled = index === slides.length - 1;
  }
  function move(delta) {
    const slide = slides[index + delta];
    if (slide)
      strip.scrollTo({
        left: slide.offsetLeft + (slide.offsetWidth - strip.clientWidth) / 2,
        behavior: reduceMotion.matches ? "instant" : "smooth",
      });
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  strip.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(strip);
  update();
}
