// The landing page: a small demo of RightShot's gestures, and the feature cards that move.
(function () {
  "use strict";
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  function icon(id) { return '<svg aria-hidden="true"><use href="#' + id + '"/></svg>'; }

  // The hold menu, with the same items and order as RightShot 1.2.
  var MENU = [
    ["Capture Area…", "i-scan-box", "area"], ["Capture Window…", "i-window", "window"], ["Capture Full Screen", "i-screen", "screen"],
    ["Capture Previous Area", "i-redo", "previous"], ["Copy Text from Area…", "i-scan", "Drag over any words, even in a picture, and paste them as text."],
    ["Capture Scrolling Area…", "i-scroll", "Scroll a chat or a list and get one long screenshot. Part of Pro."],
    ["Auto-Scroll Area…", "i-down", "RightShot scrolls to the end for you. Part of Pro."], null,
    ["Edit Latest Screenshot", "i-edit", "Opens your last capture in the full editor."], ["Open Latest in Studio", "i-image", "Sets your last capture on a background. Part of Pro."], null,
    ["Record Area…", "i-record", "Records just that part of the screen."], ["Record Window…", "i-window", "Records one window, and nothing around it."]
  ];
  function fillMenu(el, live) {
    el.innerHTML = "<small>RightShot</small>" + MENU.map(function (m, i) {
      if (!m) return "<hr>";
      return live ? '<button type="button" data-m="' + i + '">' + icon(m[1]) + m[0] + "</button>"
        : "<div" + (i === 0 ? ' class="on"' : "") + ">" + icon(m[1]) + m[0] + "</div>";
    }).join("");
  }
  var card = document.getElementById("menu-card");
  if (card) fillMenu(card, false);

  /* The demo */
  (function () {
    var lab = document.getElementById("lab"), scene = document.getElementById("scene");
    var layer = document.getElementById("lab-layer"), hint = document.getElementById("lab-hint");
    var mouse = document.getElementById("lab-mouse"), foot = hint.parentNode;
    var buttons = document.querySelectorAll("[data-play]");
    if (!lab || !scene || !layer) return;
    var fine = window.matchMedia("(pointer: fine)").matches;
    var IDLE = fine ? "Hold the right mouse button and drag over this page." : "Here's what the right mouse button does on your Mac.";
    var run = 0;            // goes up whenever something new starts, so an older playback stops
    var press = null;       // the button being held in the demo
    var shot = null;        // the capture on show: { el, box, tool, marks }
    var last = null;        // the previous area
    var picking = false;    // Capture Area was chosen, so the next drag of any button captures

    function say(t) { hint.textContent = t; }
    function down(on) { mouse.classList.toggle("down", on); }
    function mark(name) { buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.play === name)); }); }
    function clear() { layer.innerHTML = ""; foot.classList.remove("away"); shot = null; press = null; picking = false; down(false); }
    function add(cls, tag) { var e = document.createElement(tag || "div"); e.className = cls; layer.appendChild(e); return e; }
    function place(e, b) { e.style.left = b.x + "px"; e.style.top = b.y + "px"; if (b.w != null) { e.style.width = b.w + "px"; e.style.height = b.h + "px"; } }
    function at(ev) { var r = lab.getBoundingClientRect(); return { x: Math.max(0, Math.min(r.width, ev.clientX - r.left)), y: Math.max(0, Math.min(r.height, ev.clientY - r.top)) }; }
    function between(a, b) { return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }; }
    function inLab(sel) { var r = lab.getBoundingClientRect(), e = lab.querySelector(sel).getBoundingClientRect(); return { x: e.left - r.left, y: e.top - r.top, w: e.width, h: e.height }; }
    // Keeps a floating panel inside the demo, and above the hint when the hint is on show.
    function tuck(e, x, y, floor) {
      place(e, { x: Math.max(8, Math.min(x, lab.clientWidth - e.offsetWidth - 8)), y: Math.max(8, Math.min(y, (floor || lab.clientHeight) - e.offsetHeight - 8)) });
    }
    function copyOf(b) {
      var c = scene.cloneNode(true);
      c.removeAttribute("id"); c.setAttribute("aria-hidden", "true");
      c.style.cssText = "left:" + -b.x + "px;top:" + -b.y + "px;width:" + lab.clientWidth + "px;height:" + lab.clientHeight + "px";
      return c;
    }
    function drawSel(s, b) { place(s, b); s.dataset.size = Math.round(b.w) + " × " + Math.round(b.h); }

    function capture(b, note) {
      clear();
      last = b;
      var el = add("cap"); place(el, b); el.appendChild(copyOf(b));
      el.insertAdjacentHTML("beforeend", '<svg class="ink" aria-hidden="true"></svg>');
      var bar = add("bar");
      bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Markup");
      bar.innerHTML = [["box", "Box", "i-rect"], ["arrow", "Arrow", "i-arrow"], ["mark", "Highlight", "i-pen"], ["blur", "Blur", "i-blur"], ["redact", "Redact", "i-solid"]].map(function (t) {
        return '<button type="button" data-tool="' + t[0] + '" aria-label="' + t[1] + '" title="' + t[1] + '" aria-pressed="false">' + icon(t[2]) + "</button>";
      }).join("") + '<button type="button" data-undo aria-label="Undo" title="Undo" disabled>' + icon("i-undo") + '</button><span>Copied</span><button type="button" class="done">Done</button>';
      var below = b.y + b.h + 10;
      shot = { el: el, bar: bar, box: b, tool: null, marks: [] };
      pick("arrow");
      say(note || "Copied. Now draw on it: pick a tool and drag.");
      tuck(bar, b.x, below + 42 > lab.clientHeight - 6 ? b.y + b.h - 52 : below, foot.offsetTop);
      bar.addEventListener("click", function (e) {
        var t = e.target.closest("button"); if (!t || !shot) return;
        if (t.dataset.tool) pick(t.dataset.tool);
        else if ("undo" in t.dataset) { var m = shot.marks.pop(); if (m) m.remove(); bar.querySelector("[data-undo]").disabled = !shot.marks.length; }
        else finish();
      });
    }
    function pick(tool) {
      shot.tool = tool;
      shot.bar.querySelectorAll("[data-tool]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.tool === tool)); });
    }
    function svg(tag, attrs) { var e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
    // One mark on the capture, redrawn as the pointer moves. Points are inside the capture.
    function newMark(tool) {
      var e;
      if (tool === "arrow") { e = svg("path", { fill: "none", stroke: "#f04438", "stroke-width": 4, "stroke-linecap": "round", "stroke-linejoin": "round" }); shot.el.querySelector(".ink").appendChild(e); }
      else if (tool === "box") { e = svg("rect", { fill: "none", stroke: "#f04438", "stroke-width": 3.5, rx: 3 }); shot.el.querySelector(".ink").appendChild(e); }
      else { e = document.createElement("div"); e.className = "m m-" + tool; shot.el.insertBefore(e, shot.el.querySelector(".ink")); }
      shot.marks.push(e); shot.bar.querySelector("[data-undo]").disabled = false;
      return e;
    }
    function shape(e, tool, a, b) {
      var r = between(a, b);
      if (tool === "arrow") {
        var g = Math.atan2(b.y - a.y, b.x - a.x), n = Math.min(17, Math.hypot(b.x - a.x, b.y - a.y) / 2);
        var tip = function (s) { return (b.x - n * Math.cos(g + s)).toFixed(1) + " " + (b.y - n * Math.sin(g + s)).toFixed(1); };
        e.setAttribute("d", "M" + a.x + " " + a.y + "L" + b.x + " " + b.y + "M" + tip(.5) + "L" + b.x + " " + b.y + "L" + tip(-.5));
      } else if (tool === "box") { e.setAttribute("x", r.x); e.setAttribute("y", r.y); e.setAttribute("width", r.w); e.setAttribute("height", r.h); }
      else place(e, r);
    }
    function finish() {
      if (!shot) return;
      var el = shot.el, b = shot.box;
      clear();
      var k = Math.min(190 / b.w, 130 / b.h, 1), t = add("thumb");
      t.style.width = b.w * k + 8 + "px"; t.style.height = b.h * k + 8 + "px";
      el.style.cssText = "position:absolute;left:0;top:0;width:" + b.w + "px;height:" + b.h + "px;transform:scale(" + k + ");transform-origin:0 0;animation:none;box-shadow:none;pointer-events:none";
      t.appendChild(el);
      say("Your capture waits in the corner. Drag again, or hold still for the menu.");
      // On a phone the hint is as wide as the demo, so the capture waits above it.
      if (foot.offsetLeft + foot.offsetWidth > lab.clientWidth - t.offsetWidth - 18) t.style.bottom = lab.clientHeight - foot.offsetTop + 8 + "px";
    }
    function openMenu(p) {
      clear();
      // The menu is nearly as tall as the demo, so the hint steps aside for it.
      var m = add("menu"); fillMenu(m, true); tuck(m, p.x + 6, p.y + 6); foot.classList.add("away");
      say("Every kind of capture. Pick one to see what it does.");
      m.addEventListener("click", function (e) {
        var b = e.target.closest("[data-m]"); if (!b) return;
        var what = MENU[b.dataset.m][2];
        run++;
        if (what === "window") capture(inLab(".win"));
        else if (what === "screen") capture({ x: 0, y: 0, w: lab.clientWidth, h: lab.clientHeight });
        else if (what === "previous" && last) capture(last);
        else if (what === "area" || what === "previous") { clear(); picking = true; say("Now drag over the part you want."); }
        else { clear(); say(what); }
      });
      return m;
    }
    function macMenu(p) {
      clear();
      var m = add("menu mac");
      m.innerHTML = "<div>Back</div><div>Reload</div><hr><div>Save As…</div><div>Print…</div><hr><div>Copy</div><div>Inspect</div>";
      say("A quick right-click still opens your Mac's own menu.");
      tuck(m, p.x, p.y, foot.offsetTop);
    }

    // A real mouse. The right button captures; the left draws on a capture, and outside one it captures too.
    lab.addEventListener("contextmenu", function (e) { if (lastPointer !== "touch") e.preventDefault(); });
    var lastPointer = "mouse";
    lab.addEventListener("pointerdown", function (e) {
      lastPointer = e.pointerType;
      if (e.pointerType === "touch" || e.button === 1 || e.target.closest(".bar, .menu")) return;
      e.preventDefault();
      run++; mark(null);
      layer.querySelectorAll(".ghost").forEach(function (g) { g.remove(); });
      var p = at(e), right = e.button === 2 || e.ctrlKey;
      if (shot && !right && e.target.closest(".cap")) {
        var b = shot.box, a = { x: p.x - b.x, y: p.y - b.y };
        press = { kind: "mark", from: a, tool: shot.tool, el: null };
      } else {
        var asked = picking; clear();
        press = { kind: "select", from: p, right: right, el: null, asked: asked };
        down(true);
        press.timer = setTimeout(function () { if (press && !press.el) { mark("hold"); openMenu(p); press = { kind: "menu" }; } }, 500);
      }
      lab.setPointerCapture(e.pointerId);
    });
    lab.addEventListener("pointermove", function (e) {
      if (!press || press.kind === "menu") return;
      var p = at(e);
      if (press.kind === "mark") {
        if (!shot) return;
        var q = { x: p.x - shot.box.x, y: p.y - shot.box.y };
        if (!press.el && Math.hypot(q.x - press.from.x, q.y - press.from.y) < 4) return;
        if (!press.el) press.el = newMark(press.tool);
        shape(press.el, press.tool, press.from, q);
      } else {
        if (!press.el && Math.hypot(p.x - press.from.x, p.y - press.from.y) < 5) return;
        if (!press.el) { clearTimeout(press.timer); press.el = add("sel"); }
        drawSel(press.el, between(press.from, p));
      }
    });
    function up(e) {
      if (!press) return;
      var was = press; press = null; down(false);
      clearTimeout(was.timer);
      if (was.kind !== "select" || e.type === "pointercancel") { if (was.kind === "select") clear(); return; }
      var b = between(was.from, at(e));
      if (was.el && b.w > 24 && b.h > 24) {
        mark("drag");
        capture(b, was.right || was.asked ? null : "Copied. On your Mac it's the right button that does this.");
      } else if (was.el) { clear(); say("That was a tiny one. Drag a little further."); }
      else if (was.right) { mark("click"); macMenu(was.from); }
      else { clear(); say(IDLE); }
    }
    lab.addEventListener("pointerup", up);
    lab.addEventListener("pointercancel", up);

    /* Playing a gesture by itself */
    function wait(ms) { return new Promise(function (r) { setTimeout(r, calm.matches ? Math.min(ms, 60) : ms); }); }
    function glide(from, to, ms, step, mine) {
      return new Promise(function (done) {
        if (calm.matches) { step(to); return done(); }
        var t0 = performance.now();
        // A timer finishes the move even when the browser stops drawing a hidden page.
        var end = setTimeout(function () { t0 = -1e9; frame(performance.now()); }, ms + 400);
        function frame(t) {
          if (mine !== run) { clearTimeout(end); return done(); }
          var k = Math.max(0, Math.min(1, (t - t0) / ms)), s = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          step({ x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s });
          if (k < 1) requestAnimationFrame(frame); else { clearTimeout(end); done(); }
        }
        requestAnimationFrame(frame);
      });
    }
    async function play(name) {
      var mine = ++run, ghost, p;
      var stop = function () { return mine !== run; };
      function pointer() { ghost = add("ghost"); ghost.innerHTML = '<svg viewBox="0 0 22 28" width="22" height="28" aria-hidden="true"><path d="M2 2v19l5-4.5 3.5 8 3.5-1.5-3.5-8H18z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg>'; place(ghost, p); }
      function move(to, ms, each) { return glide(p, to, ms, function (q) { p = q; if (ghost) place(ghost, q); if (each) each(q); }, mine); }
      clear(); mark(name);
      // The small chart on the sample page.
      var w = inLab(".win img"), box = { x: w.x + w.w * .605, y: w.y + w.h * .105, w: w.w * .355, h: w.h * .33 };
      if (box.x + box.w > lab.clientWidth) box = { x: w.x + w.w * .03, y: w.y + w.h * .1, w: Math.min(w.w * .58, lab.clientWidth - w.x - w.w * .03 - 12), h: w.h * .62 };
      p = { x: lab.clientWidth * .46, y: lab.clientHeight * .62 };
      pointer(); say(name === "drag" ? "Press the right button, drag, let go." : name === "hold" ? "Press the right button and keep still." : "A quick right-click.");
      await wait(350); if (stop()) return;
      if (name === "drag") {
        await move({ x: box.x, y: box.y }, 600); if (stop()) return;
        down(true); await wait(200); if (stop()) return;
        var a = { x: box.x, y: box.y }, sel = add("sel"); layer.insertBefore(sel, ghost);
        await move({ x: box.x + box.w, y: box.y + box.h }, 900, function (q) { drawSel(sel, between(a, q)); }); if (stop()) return;
        capture(box); mark("drag"); pointer();
        await wait(650); if (stop()) return;
        var from = { x: box.w * .16, y: box.h * .3 }, to = { x: box.w * .39, y: box.h * .3 };
        await move({ x: box.x + from.x, y: box.y + from.y }, 450); if (stop()) return;
        var m = newMark("arrow"); shape(m, "arrow", from, { x: from.x + 1, y: from.y });
        await move({ x: box.x + to.x, y: box.y + to.y }, 450, function (q) { shape(m, "arrow", from, { x: q.x - box.x, y: q.y - box.y }); }); if (stop()) return;
        await wait(500); if (stop()) return;
        ghost.remove();
        say(lastPointer === "touch" || !fine ? "Copied, and ready to paste." : "Your turn: right-drag anywhere on this page.");
      } else {
        await move({ x: lab.clientWidth * .3, y: lab.clientHeight * .2 }, 600); if (stop()) return;
        down(true); await wait(name === "hold" ? 550 : 110); if (stop()) return;
        if (name === "hold") openMenu(p); else macMenu(p);
        mark(name); pointer(); down(false);
        await wait(1200); if (stop()) return;
        ghost.remove();
      }
    }
    // The three moves sit under the film too, so pressing one opens the demo first.
    var pic = scene.querySelector("img"), panel = document.getElementById("try"), film = document.getElementById("filmVideo");
    buttons.forEach(function (b) { b.addEventListener("click", function (e) {
      lastPointer = e.pointerType || lastPointer;
      if (panel.hidden) { document.getElementById("hv-1").click(); panel.scrollIntoView({ block: panel.offsetHeight > innerHeight - 140 ? "start" : "nearest" }); }
      if (pic.complete) return play(b.dataset.play);
      var mine = ++run; mark(b.dataset.play);
      pic.addEventListener("load", function () { if (mine === run) play(b.dataset.play); }, { once: true });
    }); });
    panel.addEventListener("tabopen", function () { width = lab.clientWidth; });
    panel.addEventListener("tabclose", function () { run++; clear(); mark(null); last = null; say(IDLE); });
    document.getElementById("watch").addEventListener("tabclose", function () { film.pause(); });
    say(IDLE);
    var width = lab.clientWidth;
    window.addEventListener("resize", function () { if (lab.clientWidth === width) return; width = lab.clientWidth; run++; clear(); mark(null); last = null; say(IDLE); });

    // Plays the drag once, when the sample page has loaded and the demo is on screen.
    function first() { setTimeout(function () { if (run === 0) play("drag"); }, 700); }
    if (!window.IntersectionObserver) return;
    var seen = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      seen.disconnect();
      if (pic.complete) first(); else pic.addEventListener("load", first);
    }, { threshold: .35 });
    seen.observe(lab);
  })();

  /* Clips play once when they come into view and stop on their last frame, which is also their poster. */
  (function () {
    var clips = document.querySelectorAll("video[data-once]");
    function go(v) { v.currentTime = 0; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    clips.forEach(function (v) { v.parentNode.querySelector(".again").addEventListener("click", function () { go(v); }); });
    if (calm.matches || !window.IntersectionObserver) return;
    var o = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { o.unobserve(e.target); go(e.target); } }); }, { threshold: .7 });
    clips.forEach(function (v) { o.observe(v); });
  })();

  /* Tabs: Watch and Try it at the top, and Recording Studio's pages. Each panel is told when it opens or closes. */
  ["show", "studio"].forEach(function (id) {
    var root = document.getElementById(id); if (!root) return;
    var tabs = [].slice.call(root.querySelectorAll('[role="tab"]'));
    function show(t, focus) {
      tabs.forEach(function (x) {
        var on = x === t, panel = document.getElementById(x.getAttribute("aria-controls")), was = !panel.hidden;
        x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1;
        panel.hidden = !on;
        if (was !== on) panel.dispatchEvent(new Event(on ? "tabopen" : "tabclose"));
      });
      if (focus) t.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { show(t); });
      t.addEventListener("keydown", function (e) {
        var n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (n == null) return;
        e.preventDefault(); show(tabs[(n + tabs.length) % tabs.length], true);
      });
      if (location.hash === "#" + t.getAttribute("aria-controls")) show(t);
    });
  });

  /* Clean Voice, drawn: speech in tall bars, room noise in the short ones between. */
  (function () {
    var root = document.getElementById("voice"); if (!root) return;
    var art = root.querySelector("svg"), N = 54, bars = [];
    for (var i = 0; i < N; i++) {
      var r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      r.setAttribute("x", i * 6 + 1); r.setAttribute("width", 3.4); r.setAttribute("rx", 1.7);
      art.appendChild(r);
      var word = Math.max(0, Math.sin(i / N * Math.PI * 5 + .4)), hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      bars.push({ el: r, speech: word * (.35 + .65 * hash) * (i > 28 ? .5 : 1), noise: .16 + .22 * hash, word: word });
    }
    function draw(level) {
      bars.forEach(function (b) {
        var s = level ? Math.min(1, Math.sqrt(b.speech) * .92) : b.speech;
        var h = Math.max(3, 112 * Math.min(1, s + b.noise * [1, .16, .03][level]));
        b.el.style.y = (120 - h) / 2 + "px"; b.el.style.height = h + "px";
        b.el.style.opacity = b.word > .05 ? 1 : .4;
      });
    }
    var opts = [].slice.call(root.querySelectorAll("button"));
    opts.forEach(function (b, i) { b.addEventListener("click", function () { opts.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); draw(i); }); });
    draw(1);
  })();

  /* Studio backgrounds */
  (function () {
    var root = document.getElementById("backdrop"); if (!root) return;
    var pic = root.querySelector(".pic-back"), all = root.querySelectorAll(".swatches button");
    all.forEach(function (b) { b.addEventListener("click", function () { pic.dataset.bg = b.dataset.bg; all.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); }); });
  })();

  /* One price at a time, dollars first. Checkout works out the country for itself, so choosing here only changes what
     the page shows. */
  (function () {
    var root = document.getElementById("money"), amount = document.getElementById("amount"), where = document.getElementById("where");
    if (!root || !amount || !where) return;
    var all = [].slice.call(root.querySelectorAll("button"));
    function show(b) {
      all.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      amount.textContent = b.dataset.price;
      where.textContent = "The price in " + b.dataset.where + ". Checkout uses the price for your country.";
    }
    all.forEach(function (b) { b.addEventListener("click", function () { show(b); }); });
    show(all[0]);
    root.hidden = where.hidden = false;
  })();
})();
