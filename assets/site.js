/* United World Earth — shared behaviour: mobile nav toggle + footer year.
   No tracking, no cookies, no external calls. */
(function () {
  "use strict";
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".main-nav");
  var header = document.querySelector(".site-header");
  function flipMenu() {
    if (!nav) { return; }
    var open = nav.classList.toggle("open");
    if (toggle) { toggle.setAttribute("aria-expanded", open ? "true" : "false"); }
  }
  if (header && nav) {
    /* Trevor's rule (Dec 11, 2026): clicking the top of the website — the
       whole header — opens the drop menu. Menu links still navigate. */
    header.addEventListener("click", function (ev) {
      var t = ev.target;
      if (t.closest && t.closest(".main-nav a")) { return; }
      if (t.closest && t.closest("#menu-member")) { return; }
      if (t.closest && t.closest("a.brand")) { ev.preventDefault(); }
      flipMenu();
    });
  }
  /* Trevor, Dec 11, 2026: the time rides at the top of the screen. */
  var headerIn = document.querySelector(".header-in");
  if (headerIn && !headerIn.querySelector(".header-clock")) {
    var clock = document.createElement("span");
    clock.className = "header-clock";
    clock.setAttribute("aria-label", "Current time");
    headerIn.insertBefore(clock, toggle || null);
    var tick = function () {
      try { clock.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch (e) {}
    };
    tick();
    setInterval(tick, 20000);
  }
  var year = document.getElementById("footer-year");
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }
})();

/* ---------- Light / Dark reading theme (Trevor, Dec 11, 2026) ----------
   Black on white, or white on black. The choice is remembered on this
   device only; ?theme=light or ?theme=dark previews a side. */
(function () {
  "use strict";
  function stored() { try { return localStorage.getItem("uwe-theme"); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem("uwe-theme", v); } catch (e) {}
  }
  var q = /[?&]theme=(light|dark)/.exec(window.location.search || "");
  var theme = q ? q[1] : (stored() || "dark");
  function apply() {
    if (document.body) { document.body.classList.toggle("uwe-light", theme === "light"); }
  }
  apply();
  document.addEventListener("DOMContentLoaded", function () {
    apply();
    var host = document.querySelector(".header-in") || document.querySelector(".site-header");
    if (!host || host.querySelector(".theme-toggle")) { return; }
    var b = document.createElement("button");
    b.type = "button";
    b.className = "theme-toggle";
    function label() {
      b.textContent = theme === "light" ? "Dark" : "Light";
      b.setAttribute("aria-label", "Switch to " + (theme === "light" ? "dark" : "light") + " mode — black on white, or white on black");
    }
    label();
    b.addEventListener("click", function () {
      theme = theme === "light" ? "dark" : "light";
      save(theme); apply(); label();
    });
    host.appendChild(b);
  });
})();

/* The Paper dateline (Dec 13, 2026): the edition line under the masthead
   carries the reader's own day, set the way a newspaper sets it. */
(function () {
  "use strict";
  var el = document.querySelector(".pd-date");
  if (!el) { return; }
  try {
    el.textContent = new Date().toLocaleDateString([], {
      weekday: "long", month: "long", day: "numeric", year: "numeric"
    }).toUpperCase();
  } catch (e) {}
})();
