/**
 * Script injected into every preview page (via WebContainer.setPreviewScript).
 * It talks to the builder through postMessage:
 *
 *   parent → preview:  vb:mode {enabled} · vb:select-loc {loc} · vb:select-parent · vb:select-child · vb:clear
 *                      vb:capture {width?} · vb:navigate {path}
 *   preview → parent:  vb:ready · vb:select {...} · vb:location {path} · vb:capture-result {dataUrl|error}
 *                      vb:console {level, text}
 *
 * Plain ES5-ish JS on purpose: it runs inside arbitrary generated apps.
 */
export const BRIDGE_SCRIPT = String.raw`
(function () {
  if (window.__vbBridge) return;
  window.__vbBridge = true;
  var enabled = false;
  var selectedLoc = null;
  var post = function (msg) { try { window.parent.postMessage(Object.assign({ source: "vb-bridge" }, msg), "*"); } catch (e) {} };

  function box(color, dashed) {
    var d = document.createElement("div");
    d.setAttribute("data-vb-overlay", "");
    d.style.cssText = "position:fixed;pointer-events:none;z-index:2147483646;border:2px " + (dashed ? "dashed " : "solid ") + color + ";border-radius:4px;transition:all .08s ease-out;display:none;box-sizing:border-box;";
    var label = document.createElement("div");
    label.style.cssText = "position:absolute;top:-22px;left:-2px;background:" + color + ";color:#fff;font:600 11px/1 ui-sans-serif,system-ui;padding:4px 6px;border-radius:4px;white-space:nowrap;";
    d.appendChild(label);
    d._label = label;
    return d;
  }
  var hoverBox, selectBox;
  function ensureBoxes() {
    if (hoverBox || !document.body) return;
    hoverBox = box("#8b5cf6", true);
    selectBox = box("#7c3aed", false);
    document.body.appendChild(hoverBox);
    document.body.appendChild(selectBox);
  }
  function place(b, el) {
    if (!b) return;
    if (!el) { b.style.display = "none"; return; }
    var r = el.getBoundingClientRect();
    b.style.display = "block";
    b.style.top = r.top + "px"; b.style.left = r.left + "px";
    b.style.width = r.width + "px"; b.style.height = r.height + "px";
    // Only touch the DOM when something actually changed: the MutationObserver
    // below watches the page, and needless writes would re-trigger it forever.
    var tag = el.tagName.toLowerCase();
    if (b._label.textContent !== tag) b._label.textContent = tag;
    var top = r.top < 24 ? "2px" : "-22px";
    if (b._label.style.top !== top) b._label.style.top = top;
  }
  function target(ev) {
    var el = ev.target;
    if (!el || !el.closest) return null;
    return el.closest("[data-vb-loc]");
  }
  function describe(el) {
    var cs = getComputedStyle(el);
    var onlyText = true;
    for (var i = 0; i < el.childNodes.length; i++) { if (el.childNodes[i].nodeType === 1) { onlyText = false; break; } }
    return {
      type: "vb:select",
      loc: el.getAttribute("data-vb-loc"),
      tag: el.tagName.toLowerCase(),
      className: typeof el.className === "string" ? el.className : (el.getAttribute("class") || ""),
      text: onlyText ? (el.textContent || "").trim().slice(0, 500) : null,
      styles: { color: cs.color, backgroundColor: cs.backgroundColor, fontSize: cs.fontSize, fontWeight: cs.fontWeight, padding: cs.padding, margin: cs.margin, borderRadius: cs.borderRadius, display: cs.display, width: Math.round(el.getBoundingClientRect().width) + "px", height: Math.round(el.getBoundingClientRect().height) + "px" },
      ancestors: ancestorsOf(el),
      hasChildren: !!firstTaggedChild(el),
    };
  }
  function parentTagged(el) {
    return el.parentElement ? el.parentElement.closest("[data-vb-loc]") : null;
  }
  function ancestorsOf(el) {
    var out = [];
    for (var p = parentTagged(el); p && out.length < 6; p = parentTagged(p)) out.push({ loc: p.getAttribute("data-vb-loc"), tag: p.tagName.toLowerCase() });
    return out;
  }
  function firstTaggedChild(el) {
    var all = el.querySelectorAll("[data-vb-loc]");
    for (var i = 0; i < all.length; i++) { if (parentTagged(all[i]) === el) return all[i]; }
    return null;
  }
  function selectEl(el) {
    if (!el) return;
    selectedLoc = el.getAttribute("data-vb-loc");
    ensureBoxes();
    place(selectBox, el);
    post(describe(el));
  }
  function findByLoc(loc) {
    try { return document.querySelector('[data-vb-loc="' + CSS.escape(loc) + '"]'); } catch (e) { return null; }
  }

  document.addEventListener("mousemove", function (ev) {
    if (!enabled) return;
    ensureBoxes();
    place(hoverBox, target(ev));
  }, true);
  document.addEventListener("click", function (ev) {
    if (!enabled) return;
    var el = target(ev);
    ev.preventDefault(); ev.stopPropagation();
    if (!el) return;
    selectEl(el);
  }, true);
  ["mousedown", "mouseup", "submit", "pointerdown"].forEach(function (t) {
    document.addEventListener(t, function (ev) { if (enabled) { ev.preventDefault(); ev.stopPropagation(); } }, true);
  });
  window.addEventListener("scroll", function () { if (selectedLoc) place(selectBox, findByLoc(selectedLoc)); if (hoverBox) hoverBox.style.display = "none"; }, true);
  window.addEventListener("resize", function () { if (selectedLoc) place(selectBox, findByLoc(selectedLoc)); });

  // Re-place the selection after HMR updates. Ignore our own overlay nodes and
  // batch to one update per frame so this can never feed back into itself.
  function isOverlay(node) {
    for (var n = node; n; n = n.parentNode) { if (n.hasAttribute && n.hasAttribute("data-vb-overlay")) return true; }
    return false;
  }
  var rafPending = false;
  new MutationObserver(function (mutations) {
    if (!selectedLoc || !selectBox || rafPending) return;
    var relevant = false;
    for (var i = 0; i < mutations.length; i++) { if (!isOverlay(mutations[i].target)) { relevant = true; break; } }
    if (!relevant) return;
    rafPending = true;
    requestAnimationFrame(function () {
      rafPending = false;
      if (selectedLoc) place(selectBox, findByLoc(selectedLoc));
    });
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });

  function reportLocation() { post({ type: "vb:location", path: location.pathname + location.search + location.hash }); }
  ["pushState", "replaceState"].forEach(function (k) {
    var orig = history[k];
    history[k] = function () { var r = orig.apply(this, arguments); reportLocation(); return r; };
  });
  window.addEventListener("popstate", reportLocation);
  window.addEventListener("hashchange", reportLocation);

  // ── Thumbnail capture ──
  // Runs in a dedicated 1280x800 frame (see lib/workspace/capture.ts). It waits until the
  // page has really settled (fonts, above-the-fold images, entrance animations), then
  // renders the live DOM through SVG foreignObject (modern-screenshot), so what the browser
  // shows is what gets captured. html2canvas re-ran CSS animations in a cloned document and
  // captured animated content at opacity 0, which made thumbnails look half loaded.
  var CAPTURE_LIB = "https://cdn.jsdelivr.net/npm/modern-screenshot@4.7.0/dist/index.min.js";
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function withTimeout(p, ms) { return Promise.race([p, sleep(ms)]); }
  function twoFrames() {
    return new Promise(function (r) {
      var done = false; var go = function () { if (!done) { done = true; r(); } };
      requestAnimationFrame(function () { requestAnimationFrame(go); });
      setTimeout(go, 120); // rAF can be throttled in background frames
    });
  }
  function loadScript(src, name) {
    return new Promise(function (res, rej) {
      if (window[name]) return res(window[name]);
      var s = document.createElement("script");
      s.src = src; s.crossOrigin = "anonymous";
      s.onload = function () { window[name] ? res(window[name]) : rej(new Error("capture library missing")); };
      s.onerror = function () { rej(new Error("capture library failed to load")); };
      document.head.appendChild(s);
    });
  }
  function pageLoaded() {
    return document.readyState === "complete" ? Promise.resolve() : new Promise(function (r) { window.addEventListener("load", r, { once: true }); });
  }
  function imagesReady() {
    var waits = [];
    for (var i = 0; i < document.images.length; i++) {
      var img = document.images[i];
      var r = img.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= window.innerHeight || r.width === 0) continue;
      if (img.loading === "lazy") img.loading = "eager";
      if (img.complete) continue;
      waits.push(new Promise(function (done) { img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true }); }));
    }
    return Promise.all(waits);
  }
  function finiteRunning() {
    if (!document.getAnimations) return [];
    return document.getAnimations().filter(function (a) {
      if (a.playState !== "running") return false;
      try { var t = a.effect && a.effect.getComputedTiming(); return !!t && isFinite(t.endTime); } catch (e) { return false; }
    });
  }
  function animationsSettled() {
    // Give entrance animations up to 3s to finish on their own, then jump them to the end.
    var until = Date.now() + 3000;
    var loop = function () {
      var running = finiteRunning();
      if (!running.length) return Promise.resolve();
      if (Date.now() > until) { running.forEach(function (a) { try { a.finish(); } catch (e) {} }); return Promise.resolve(); }
      return sleep(150).then(loop);
    };
    return loop();
  }
  function pageBackground() {
    var els = [document.body, document.documentElement];
    for (var i = 0; i < els.length; i++) {
      var bg = els[i] && getComputedStyle(els[i]).backgroundColor;
      if (bg && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)") return bg;
    }
    return "#ffffff";
  }
  var capturing = false;
  function capture(opts) {
    if (capturing) return;
    capturing = true;
    var outWidth = (opts && opts.width) || 960;
    try { window.scrollTo(0, 0); } catch (e) {}
    // JS-driven intros (framer-motion, reveal-on-mount) start after first render.
    var minAge = Math.max(0, 1800 - performance.now());
    pageLoaded()
      .then(function () { return withTimeout(Promise.all([document.fonts ? document.fonts.ready : null, imagesReady(), sleep(minAge)]), 10000); })
      .then(animationsSettled)
      .then(twoFrames)
      .then(function () { return loadScript(CAPTURE_LIB, "modernScreenshot"); })
      .then(function (lib) {
        var w = window.innerWidth;
        var h = Math.round(w * 0.625); // 16:10, the card aspect everywhere
        return lib.domToJpeg(document.documentElement, {
          width: w,
          height: h,
          scale: Math.min(1, outWidth / w),
          quality: 0.82,
          backgroundColor: pageBackground(),
          timeout: 8000,
          filter: function (el) { return !(el.hasAttribute && el.hasAttribute("data-vb-overlay")); },
        });
      })
      .then(function (dataUrl) { post({ type: "vb:capture-result", dataUrl: dataUrl }); })
      .catch(function (e) { post({ type: "vb:capture-result", error: String((e && e.message) || e) }); })
      .then(function () { capturing = false; });
  }

  window.addEventListener("message", function (ev) {
    var d = ev.data;
    if (!d || typeof d.type !== "string" || d.type.indexOf("vb:") !== 0) return;
    if (d.type === "vb:mode") {
      enabled = !!d.enabled;
      ensureBoxes();
      document.documentElement.style.cursor = enabled ? "crosshair" : "";
      if (!enabled) { place(hoverBox, null); place(selectBox, null); selectedLoc = null; }
    } else if (d.type === "vb:select-loc") {
      var tries = 0;
      var attempt = function () {
        var el = findByLoc(d.loc);
        if (el) { selectedLoc = d.loc; ensureBoxes(); place(selectBox, el); post(describe(el)); }
        else if (++tries < 20) setTimeout(attempt, 150);
      };
      attempt();
    } else if (d.type === "vb:select-parent" || d.type === "vb:select-child") {
      var cur = selectedLoc && findByLoc(selectedLoc);
      if (cur) selectEl(d.type === "vb:select-parent" ? parentTagged(cur) : firstTaggedChild(cur));
    } else if (d.type === "vb:clear") {
      selectedLoc = null; place(selectBox, null);
    } else if (d.type === "vb:capture") {
      capture(d);
    } else if (d.type === "vb:navigate") {
      try { history.pushState({}, "", d.path); dispatchEvent(new PopStateEvent("popstate")); } catch (e) {}
    }
  });

  // ── Console capture: mirror the app's console into the builder's Console tab ──
  function fmt(v) {
    try {
      if (v instanceof Error) return v.stack || (v.name + ": " + v.message);
      if (typeof v === "string") return v;
      if (v === undefined) return "undefined";
      if (typeof v === "function") return "ƒ " + (v.name || "anonymous") + "()";
      if (typeof v === "symbol" || typeof v === "bigint") return String(v);
      if (v && typeof v === "object" && v.nodeType === 1) return "<" + v.tagName.toLowerCase() + (v.id ? "#" + v.id : "") + ">";
      var seen = [];
      var out = JSON.stringify(v, function (k, x) {
        if (x && typeof x === "object") { if (seen.indexOf(x) !== -1) return "[Circular]"; seen.push(x); }
        if (typeof x === "function") return "ƒ";
        if (typeof x === "bigint") return String(x);
        return x;
      }, 2);
      return out === undefined ? String(v) : out;
    } catch (e) { return String(v); }
  }
  // Per-second budgets. Errors get their own, so log spam can never hide one.
  var sentLogs = 0, sentErrors = 0, windowStart = Date.now();
  function emit(level, args) {
    var now = Date.now();
    if (now - windowStart > 1000) { windowStart = now; sentLogs = 0; sentErrors = 0; }
    if (level === "error" ? ++sentErrors > 30 : ++sentLogs > 60) return; // a render loop must not flood the builder
    var list = Array.prototype.slice.call(args);
    if (typeof list[0] === "string" && list[0].indexOf("%c") !== -1) {
      var styles = list[0].split("%c").length - 1;
      list = [list[0].split("%c").join("")].concat(list.slice(1 + styles));
    }
    var text = list.map(fmt).join(" ");
    if (level === "debug" && text.indexOf("[vite]") === 0) return;
    post({ type: "vb:console", level: level, text: text.slice(0, 5000) });
  }
  ["log", "info", "warn", "error", "debug"].forEach(function (level) {
    var orig = console[level];
    if (typeof orig !== "function") return;
    console[level] = function () {
      try { emit(level, arguments); } catch (e) {}
      return orig.apply(console, arguments);
    };
  });
  window.addEventListener("error", function (ev) {
    emit("error", [ev.error || ev.message || "Unknown error"]);
  });
  window.addEventListener("unhandledrejection", function (ev) {
    var r = ev.reason;
    emit("error", ["Unhandled promise rejection: " + (r && r.stack ? r.stack : fmt(r))]);
  });

  post({ type: "vb:ready" });
  reportLocation();
})();
`;
