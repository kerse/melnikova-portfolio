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

// Give the first visible, scrollable still a single gentle nudge.
// Animate the artwork, never the reader's scroll position.
let hintPlayed = false;
const cue =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          for (const { target, intersectionRatio } of entries) {
            if (
              intersectionRatio < 0.24 ||
              target.scrollWidth <= target.clientWidth + 2 ||
              document.hidden ||
              reduceMotion.matches
            )
              continue;
            cue.disconnect();
            if (hintPlayed || target.scrollLeft > 1 || !target.animate) return;
            hintPlayed = true;
            const offset = Math.min(
              42,
              target.clientWidth * 0.105,
              (target.scrollWidth - target.clientWidth) * 0.8,
            );
            const animations = [...target.children].map((slide) =>
              slide.animate(
                [
                  { transform: "translateX(0)", offset: 0 },
                  { transform: "translateX(-" + offset + "px)", offset: 0.45 },
                  { transform: "translateX(-" + offset + "px)", offset: 0.53 },
                  { transform: "translateX(0)", offset: 1 },
                ],
                { duration: 880, easing: "ease-in-out", delay: 150 },
              ),
            );
            const cancel = () => animations.forEach((a) => a.cancel());
            const listeners = new AbortController();
            for (const type of ["pointerdown", "keydown", "wheel", "scroll"])
              target.addEventListener(type, cancel, { passive: true, signal: listeners.signal });
            reduceMotion.addEventListener("change", cancel, { signal: listeners.signal });
            Promise.allSettled(animations.map((a) => a.finished)).then(() => listeners.abort());
            break;
          }
        },
        { threshold: [0.24, 0.5] },
      )
    : null;

for (const strip of document.querySelectorAll(
  ".stage:is(.phones,.upright,.hypotheses,.detailshot,.tallboard,.flows)",
)) {
  const slides = [...strip.children];
  const single = slides.length === 1;
  const bar = document.createElement("div");
  bar.className = "strip-tools";
  bar.hidden = true;
  bar.innerHTML =
    '<span aria-live="polite"></span><span class="meter" aria-hidden="true"><i></i></span><button type="button" aria-label="Scroll left">←</button><button type="button" aria-label="Scroll right">→</button>';
  strip.after(bar);
  const [label, meter, prev, next] = bar.children;
  const thumb = meter.firstElementChild;
  const name = single
    ? slides[0].querySelector("img").alt
    : strip.parentElement.querySelector("figcaption").textContent.trim();
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", name);
  let index = 0;
  function update() {
    const max = strip.scrollWidth - strip.clientWidth;
    const left = Math.max(0, Math.min(max, strip.scrollLeft));
    bar.hidden = max <= 2;
    if (bar.hidden) return;
    const mid = left + strip.clientWidth / 2;
    const distance = slides.map((slide) => Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - mid));
    index = distance.indexOf(Math.min(...distance));
    const text = single
      ? matchMedia("(pointer: coarse)").matches
        ? "Swipe to explore"
        : "Scroll to explore"
      : index + 1 + " of " + slides.length;
    if (label.textContent !== text) label.textContent = text;
    thumb.style.width = (100 * strip.clientWidth) / strip.scrollWidth + "%";
    thumb.style.left = (100 * left) / strip.scrollWidth + "%";
    prev.disabled = left < 2;
    next.disabled = max - left < 2;
  }
  function move(direction) {
    const item = slides[index];
    const width = strip.clientWidth;
    let target;
    if (item.offsetWidth + 2 * parseFloat(getComputedStyle(strip).paddingLeft) > width + 2 || single) {
      // Step through wide boards with overlap so labels stay in context.
      const edge = parseFloat(getComputedStyle(strip).paddingLeft);
      const start = item.offsetLeft - edge;
      const end = item.offsetLeft + item.offsetWidth - width + edge;
      const adjacent = slides[index + direction];
      if (direction > 0 && strip.scrollLeft >= end - 3 && adjacent) target = adjacent.offsetLeft - edge;
      else if (direction < 0 && strip.scrollLeft <= start + 3 && adjacent)
        target = adjacent.offsetLeft + adjacent.offsetWidth - width + edge;
      else target = Math.min(end, Math.max(start, strip.scrollLeft + width * 0.8 * direction));
    } else {
      const slide = slides[index + direction];
      target = slide
        ? slide.offsetLeft + (slide.offsetWidth - width) / 2
        : direction > 0
          ? strip.scrollWidth
          : 0;
    }
    strip.scrollTo({ left: target, behavior: reduceMotion.matches ? "instant" : "smooth" });
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  strip.addEventListener("keydown", (event) => {
    if (bar.hidden || event.target.tagName === "VIDEO" || event.altKey || event.metaKey || event.ctrlKey)
      return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  // Native touch scrolling, plus click-and-drag for a mouse. A drag must not open zoom.
  let drag = null,
    dragged = false;
  strip.addEventListener("pointerdown", (e) => {
    dragged = false;
    if (!hintPlayed && strip.querySelector(".zoom") && !bar.hidden) {
      hintPlayed = true;
      cue?.disconnect();
    }
    if (e.pointerType !== "mouse" || e.button !== 0 || bar.hidden || !e.target.closest(".zoom")) return;
    drag = { x: e.clientX, scroll: strip.scrollLeft };
  });
  strip.addEventListener("dragstart", (e) => {
    if (drag) e.preventDefault();
  });
  strip.addEventListener("pointermove", (e) => {
    if (!drag || !(e.buttons & 1)) return;
    const dx = e.clientX - drag.x;
    if (!dragged && Math.abs(dx) < 5) return;
    if (!dragged) {
      dragged = true;
      strip.setPointerCapture(e.pointerId);
      strip.classList.add("dragging");
    }
    strip.scrollLeft = drag.scroll - dx;
  });
  const release = () => {
    drag = null;
    strip.classList.remove("dragging");
  };
  strip.addEventListener("pointerup", release);
  strip.addEventListener("pointercancel", release);
  strip.addEventListener("lostpointercapture", release);
  strip.addEventListener(
    "click",
    (e) => {
      if (dragged && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
  strip.addEventListener("scroll", update, { passive: true });
  const firstStill = strip.querySelector(".zoom img");
  function observeHint() {
    if (hintPlayed || !firstStill) return;
    if (bar.hidden || !firstStill.naturalWidth) cue?.unobserve(strip);
    else cue?.observe(strip);
  }
  // A slow connection should never spend the hint on a blank placeholder.
  firstStill?.addEventListener("load", observeHint, { once: true });
  const observer = new ResizeObserver(() => {
    update();
    observeHint();
  });
  observer.observe(strip);
  observer.observe(slides[0]);
  update();
}
