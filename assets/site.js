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

  let request = 0;
  dialog.addEventListener("close", () => {
    request++;
    image.removeAttribute("src");
  });
  document.querySelectorAll(".zoom").forEach((link) => {
    link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();

      const thumb = link.querySelector("img");
      const token = ++request;
      const preview = thumb.currentSrc || thumb.src;
      image.alt = thumb.alt;
      image.src = thumb.naturalWidth ? preview : link.href;
      if (image.src !== link.href) {
        const full = new Image();
        full.decoding = "async";
        full.src = link.href;
        full
          .decode()
          .then(() => {
            if (token !== request || !dialog.open) return;
            image.src = full.src;
            if (level) size.disabled = level === 4 || image.offsetWidth >= full.naturalWidth * 1.6;
          })
          .catch(() => {
            /* Keep the readable preview available. */
          });
      }
      dialog.showModal();
      resize(0);
    });
  });
}
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const saveData = () => navigator.connection?.saveData === true;
const canPreview = () => !reduceMotion.matches && !saveData();
const start = (video) => {
  video.muted = true;
  video.play().catch(() => {
    // A tap or keyboard activation can retry when autoplay is unavailable.
  });
};

// Use the still already selected by the browser while the preview buffers.
for (const card of document.querySelectorAll(".project")) {
  const previews = [...card.querySelectorAll("[data-preview]")].map((still) => {
    const video = document.createElement("video");
    video.muted = video.playsInline = true;
    video.preload = "none";
    video.setAttribute("aria-hidden", "true");
    video.className = still.className;
    video.width = Number(still.getAttribute("width"));
    video.height = Number(still.getAttribute("height"));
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
      if (still.isConnected) {
        video.poster = still.currentSrc || still.src;
        still.replaceWith(video);
      }
      if (video.ended) video.currentTime = 0;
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

// Warm only nearby content. Full-resolution stills are reserved for the viewer.
const demos = document.querySelectorAll(".study video");
const visible = new Set();
const held = new WeakSet();
const manual = new WeakSet();
const modal = document.querySelector("dialog");
const suspend = (clip) => {
  if (!clip.paused) clip.pause();
};
const blocked = () => document.hidden || modal?.open;
function refreshDemos() {
  for (const clip of demos) {
    if (blocked() || !visible.has(clip)) suspend(clip);
    else if ((manual.has(clip) || canPreview()) && !held.has(clip) && clip.paused && !clip.ended) start(clip);
  }
}
const loadPoster = (clip) => {
  if (!clip.dataset.poster) return;
  const poster = new Image();
  poster.decoding = "async";
  poster.src = clip.dataset.poster;
  delete clip.dataset.poster;
  poster
    .decode()
    .then(() => {
      if (!clip.readyState || clip.paused) clip.poster = poster.src;
    })
    .catch(() => {});
};
if ("IntersectionObserver" in window) {
  const ahead = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        ahead.unobserve(target);
        if (target.tagName === "VIDEO") loadPoster(target);
        else if (!target.complete) target.loading = "eager";
      }
    },
    { rootMargin: saveData() ? "80px 0px" : "950px 380px" },
  );
  for (const target of document.querySelectorAll('video[data-poster], .stage img[loading="lazy"]')) {
    if (!target.closest(".hypotheses") || target.offsetWidth) ahead.observe(target);
  }
  // MP4 headers are at the front. Start buffering just before a clip enters.
  const warm = new IntersectionObserver(
    (entries) => {
      // The narrow peek of a neighboring slide only needs its poster.
      for (const { intersectionRatio, intersectionRect, boundingClientRect, target } of entries) {
        if (intersectionRatio < 0.2 || intersectionRect.width < boundingClientRect.width * 0.4) continue;
        if (!canPreview() || blocked()) continue;
        warm.unobserve(target);
        if (!target.readyState && target.paused) target.preload = "metadata";
      }
    },
    { rootMargin: "240px 0px", threshold: [0.2, 0.4] },
  );
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRatio: ratio } of entries) {
        if (ratio >= 0.36) visible.add(target);
        else if (ratio < 0.2) visible.delete(target);
      }
      refreshDemos();
    },
    { threshold: [0, 0.2, 0.36] },
  );
  for (const clip of demos) {
    warm.observe(clip);
    observer.observe(clip);
  }
} else {
  demos.forEach(loadPoster);
}
for (const clip of demos) {
  const toggle = () => {
    if (clip.paused || clip.ended) {
      if (clip.ended) clip.currentTime = 0;
      held.delete(clip);
      manual.add(clip);
      visible.add(clip);
      start(clip);
    } else {
      held.add(clip);
      manual.delete(clip);
      suspend(clip);
    }
  };
  clip.addEventListener("ended", () => {
    manual.delete(clip);
    held.add(clip);
  });
  clip.addEventListener("click", toggle);
  clip.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  });
  clip.addEventListener("pointerenter", (e) => {
    if (
      e.pointerType === "mouse" &&
      canPreview() &&
      !held.has(clip) &&
      !blocked() &&
      !clip.ended &&
      clip.paused
    ) {
      visible.add(clip);
      start(clip);
    }
  });
  const state = () => clip.setAttribute("aria-pressed", String(!clip.paused && !clip.ended));
  clip.addEventListener("play", state);
  clip.addEventListener("pause", state);
}
document.addEventListener("visibilitychange", refreshDemos);
if (modal) new MutationObserver(refreshDemos).observe(modal, { attributeFilter: ["open"] });
reduceMotion.addEventListener("change", () => {
  if (reduceMotion.matches) demos.forEach(suspend);
  else refreshDemos();
});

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

for (const img of document.querySelectorAll("img[style*='--preview']")) {
  const ready = () => img.classList.add("ready");
  if (img.complete && img.naturalWidth) ready();
  else img.addEventListener("load", ready, { once: true });
}
