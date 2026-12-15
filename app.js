(function () {
  "use strict";

  const { parseHex, toHex, medianCut, quantize, rgbToLab } = window.TracerColor;
  const { mergeSmallRegions, edgeMask, thicken, countLabels } = window.TracerRegions;
  const { cssMatrix } = window.TracerKeystone;

  const $ = (id) => document.getElementById(id);
  const view = $("view");
  const ctx = view.getContext("2d");
  const panel = $("panel");
  const handles = $("handles");

  const state = {
    img: null,
    work: null, // { w, h, data }
    palette: [],
    labels: null,
    counts: [],
    order: [],
    cur: 0,
    corners: null,
    calibrating: false,
  };

  // ---------- storage (optional, may be blocked) ----------

  function load(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (e) {
      return null;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* ignore */
    }
  }

  // ---------- image loading ----------

  $("file").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      state.img = img;
      state.labels = null;
      state.palette = [];
      state.order = [];
      $("mode").value = "original";
      prepareWork();
      renderLayerList();
      setStatus(img.width + " × " + img.height + " loaded");
      render();
    };
    img.src = URL.createObjectURL(f);
  });

  function prepareWork() {
    const img = state.img;
    const longSide = Math.max(img.width, img.height);
    const target = Math.max(200, +$("worksize").value || 1600);
    const scale = Math.min(1, target / longSide);
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const cx = c.getContext("2d");
    cx.drawImage(img, 0, 0, w, h);
    state.work = { w, h, data: cx.getImageData(0, 0, w, h) };
  }

  // ---------- splitting into layers ----------

  function readPaints() {
    return $("paints").value
      .split(/[\s,]+/)
      .map(parseHex)
      .filter(Boolean);
  }

  $("process").addEventListener("click", () => {
    if (!state.img) {
      setStatus("Load an image first");
      return;
    }
    setStatus("Working…");
    setTimeout(processImage, 20);
  });

  function processImage() {
    const t0 = performance.now();
    prepareWork();
    const { w, h, data } = state.work;

    const paints = readPaints();
    const n = Math.min(32, Math.max(2, +$("ncolors").value || 8));
    const palette = paints.length >= 2 ? paints : medianCut(data.data, n);

    const labels = quantize(data.data, palette);
    const minArea = Math.max(0, +$("minarea").value || 0);
    const merged = minArea > 0 ? mergeSmallRegions(labels, w, h, minArea, 3) : 0;

    state.palette = palette;
    state.labels = labels;
    state.counts = countLabels(labels, palette.length);
    sortLayers();
    state.cur = 0;
    $("mode").value = "fill";

    const used = state.order.length;
    const ms = Math.round(performance.now() - t0);
    setStatus(used + " layers, " + merged + " specks merged, " + ms + " ms");
    renderLayerList();
    render();
  }

  function sortLayers() {
    const idx = state.palette.map((_, i) => i).filter((i) => state.counts[i] > 0);
    const mode = $("order").value;
    const light = (i) => rgbToLab(...state.palette[i])[0];
    if (mode === "light") idx.sort((a, b) => light(b) - light(a));
    else if (mode === "dark") idx.sort((a, b) => light(a) - light(b));
    else idx.sort((a, b) => state.counts[b] - state.counts[a]);
    state.order = idx;
  }

  $("order").addEventListener("change", () => {
    if (!state.labels) return;
    const current = state.order[state.cur];
    sortLayers();
    state.cur = Math.max(0, state.order.indexOf(current));
    renderLayerList();
    render();
  });

  function renderLayerList() {
    const list = $("layers");
    list.innerHTML = "";
    const total = state.labels ? state.labels.length : 1;
    state.order.forEach((p, pos) => {
      const li = document.createElement("li");
      const sw = document.createElement("span");
      sw.className = "swatch";
      sw.style.background = toHex(state.palette[p]);
      li.appendChild(sw);
      const pct = ((state.counts[p] / total) * 100).toFixed(1);
      li.appendChild(document.createTextNode(toHex(state.palette[p]) + "  " + pct + "%"));
      if (pos === state.cur) li.className = "current";
      else if (pos < state.cur) li.className = "done";
      li.addEventListener("click", () => {
        state.cur = pos;
        renderLayerList();
        render();
      });
      list.appendChild(li);
    });
  }

  function step(d) {
    if (!state.order.length) return;
    state.cur = Math.min(state.order.length - 1, Math.max(0, state.cur + d));
    renderLayerList();
    render();
  }

  $("prev").addEventListener("click", () => step(-1));
  $("next").addEventListener("click", () => step(1));

  // ---------- drawing ----------

  function buildFrame() {
    const { w, h, data } = state.work;
    const mode = $("mode").value;
    if (mode === "original" || !state.labels) return data;

    const out = new ImageData(w, h);
    const px = out.data;
    const labels = state.labels;
    const pal = state.palette;
    const cur = state.order[state.cur];
    const done = new Set(state.order.slice(0, state.cur));
    const dim = $("dimdone").checked;
    const thick = $("thick").checked ? 1 : 0;

    for (let i = 0; i < labels.length; i++) {
      const o = i * 4;
      const l = labels[i];
      let c = null;
      if (mode === "preview") c = pal[l];
      else if (dim && done.has(l)) c = pal[l].map((v) => v * 0.25);
      else if (mode === "fill" && l === cur) c = pal[l];
      if (c) {
        px[o] = c[0];
        px[o + 1] = c[1];
        px[o + 2] = c[2];
      }
      px[o + 3] = 255;
    }

    if (mode === "outline" || mode === "all") {
      let mask = edgeMask(labels, w, h, mode === "outline" ? cur : null);
      if (thick) mask = thicken(mask, w, h, thick);
      for (let i = 0; i < mask.length; i++) {
        if (!mask[i]) continue;
        const o = i * 4;
        px[o] = px[o + 1] = px[o + 2] = 255;
      }
    }
    return out;
  }

  function render() {
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, view.width, view.height);
    applyCorners();
    if (!state.work) return;

    const frame = buildFrame();
    const off = document.createElement("canvas");
    off.width = frame.width;
    off.height = frame.height;
    off.getContext("2d").putImageData(frame, 0, 0);

    const s = Math.min(view.width / off.width, view.height / off.height);
    const w = off.width * s;
    const h = off.height * s;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, (view.width - w) / 2, (view.height - h) / 2, w, h);
  }

  ["mode", "dimdone", "thick"].forEach((id) => $(id).addEventListener("change", render));

  // ---------- keystone calibration ----------

  function defaultCorners() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    return [[0, 0], [w, 0], [w, h], [0, h]];
  }

  function applyCorners() {
    if (!state.corners) state.corners = load("tracer.corners") || defaultCorners();
    view.style.transform = cssMatrix(view.width, view.height, state.corners);
    placeHandles();
  }

  function placeHandles() {
    handles.querySelectorAll(".handle").forEach((el) => {
      const [x, y] = state.corners[+el.dataset.i];
      el.style.left = x + "px";
      el.style.top = y + "px";
    });
  }

  function setCalibrating(on) {
    state.calibrating = on;
    handles.hidden = !on;
    $("calibrate").textContent = on ? "Done calibrating" : "Calibrate corners";
  }

  $("calibrate").addEventListener("click", () => setCalibrating(!state.calibrating));

  $("resetcorners").addEventListener("click", () => {
    state.corners = defaultCorners();
    save("tracer.corners", state.corners);
    render();
  });

  let dragging = null;
  handles.addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".handle");
    if (!el) return;
    dragging = +el.dataset.i;
    el.setPointerCapture(e.pointerId);
  });
  handles.addEventListener("pointermove", (e) => {
    if (dragging === null) return;
    state.corners[dragging] = [e.clientX, e.clientY];
    view.style.transform = cssMatrix(view.width, view.height, state.corners);
    placeHandles();
  });
  handles.addEventListener("pointerup", () => {
    if (dragging === null) return;
    dragging = null;
    save("tracer.corners", state.corners);
  });

  // ---------- misc ----------

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  $("fullscreen").addEventListener("click", toggleFullscreen);

  function setStatus(msg) {
    $("status").textContent = msg;
  }

  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select")) return;
    const modes = ["fill", "outline", "all", "preview", "original"];
    if (e.key === "ArrowRight" || e.key === " ") step(1);
    else if (e.key === "ArrowLeft" || e.key === "Backspace") step(-1);
    else if (e.key === "f" || e.key === "F") toggleFullscreen();
    else if (e.key === "h" || e.key === "H") panel.classList.toggle("hidden");
    else if (e.key === "c" || e.key === "C") setCalibrating(!state.calibrating);
    else if (e.key >= "1" && e.key <= "5") {
      $("mode").value = modes[+e.key - 1];
      render();
    } else return;
    e.preventDefault();
  });

  window.addEventListener("resize", render);
  render();
})();
