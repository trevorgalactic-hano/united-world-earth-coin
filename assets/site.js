/* United World Earth — shared behaviour: mobile nav toggle + footer year.
   No tracking, no cookies, no external calls. */
(function () {
  "use strict";
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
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
