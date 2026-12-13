/* United World Earth — membership.
   One shared file for the member surfaces: the header member status, the
   homepage entrance and join invitation where a page carries one, the
   Join page's join / sign-in / member area, and removal requests.

   Privacy, in plain terms:
   - Passwords are handled ONLY by Supabase Auth. This file passes them to the
     sign-in service and never stores, logs or sends them anywhere else.
   - The member roll (uwe_members) is insert-only from this site: the site can
     add a member, it can never read the list back.
   - Membership only: this file contains no payment, reward, balance, or
     asset-transfer machinery. */
(function () {
  "use strict";

  var SB_URL = "https://ybfqhbbpntfsvzkixrmd.supabase.co";
  var SB_KEY = "sb_publishable_eql-gimqJiKlIG7jFeb5ew_uw_QuQa1"; /* publishable key — the same one the fleet's pages carry */
  var CONSENT_VERSION = "uwe-1.0";

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function normEmail(v) { return String(v || "").trim().toLowerCase(); }
  function sGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  /* ---------- state ---------- */
  var sb = null;
  var session = null;

  function client() {
    if (sb) { return sb; }
    if (!window.supabase || !window.supabase.createClient) { return null; }
    try {
      sb = window.supabase.createClient(SB_URL, SB_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
    } catch (e) { sb = null; }
    return sb;
  }
  /* ---------- header member chip (every page) ---------- */
  function renderChip() {
    var chip = $("member-chip");
    if (chip) { chip.innerHTML = ""; chip.style.display = "none"; }
    var nav = document.querySelector(".main-nav");
    if (!nav) { return; }
    var box = $("menu-member");
    if (!box) {
      box = document.createElement("div");
      box.className = "menu-member";
      box.id = "menu-member";
      nav.appendChild(box);
    }
    if (session && session.user) {
      box.innerHTML = "<span>Signed in as " + esc(session.user.email) + "</span>" +
        '<a href="https://unitedworldearth.com/join.html">Membership</a>' +
        '<button type="button" class="chip-btn" id="menu-signout">Sign out</button>';
      var b = $("menu-signout");
      if (b) { b.addEventListener("click", signOut); }
    } else {
      box.innerHTML = '<span>United World Earth membership is free.</span>' +
        '<a href="https://unitedworldearth.com/join.html">Join</a><a href="https://unitedworldearth.com/join.html">Sign in</a>';
    }
  }

  /* ---------- the member roll (insert-only) ---------- */
  function addToRoll(user) {
    var c = client();
    if (!c || !user) { return Promise.resolve(); }
    return c.from("uwe_members").insert({
      email: normEmail(user.email),
      auth_user_id: user.id,
      consent_given: true,
      consent_version: CONSENT_VERSION
    }).then(function () { /* duplicates are quietly skipped by the database */ },
            function () { /* the roll may not be connected yet; the account is real regardless */ });
  }

  /* ---------- auth: join / sign in / sign out ---------- */
  function authErrorText(err, mode) {
    var m = String((err && err.message) || err || "");
    if (/already registered|already been registered/i.test(m)) {
      return "This email is already a member — sign in instead.";
    }
    if (/invalid login credentials/i.test(m)) {
      return "That email and password don't match. Check them and try again — or join if you're new.";
    }
    if (/password should be at least/i.test(m)) { return m; }
    if (/unable to validate email|invalid format/i.test(m)) {
      return "That does not look like an email address. Please check it, for example name@example.com.";
    }
    return mode === "join" ? "We could not create the account just now. Please check your connection and try again." :
      "We could not sign you in just now. Please check your connection and try again.";
  }
  function wireJoin(ids) {
    var form = $(ids.form); if (!form) { return; }
    var emailEl = $(ids.email), pwEl = $(ids.password), nameEl = ids.name ? $(ids.name) : null,
        consentEl = $(ids.consent), status = $(ids.status), busy = false;
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (busy) { return; }
      var email = normEmail(emailEl.value), pw = pwEl.value;
      status.textContent = "";
      if (!EMAIL_RE.test(email)) { status.textContent = "Please add a valid email address — it is your login."; emailEl.focus(); return; }
      if (!pw) { status.textContent = "Please choose a password."; pwEl.focus(); return; }
      if (!consentEl.checked) { status.textContent = "Please tick the consent line to join, or leave without joining."; consentEl.focus(); return; }
      var c = client();
      if (!c) { status.textContent = "The sign-in service could not be reached. Please try again in a moment."; return; }
      busy = true;
      var opts = { email: email, password: pw };
      if (nameEl && nameEl.value.trim()) { opts.options = { data: { display_name: nameEl.value.trim() } }; }
      c.auth.signUp(opts).then(function (res) {
        busy = false;
        if (res.error) { status.textContent = authErrorText(res.error, "join"); return; }
        var user = res.data && res.data.user;
        if (user && user.identities && user.identities.length === 0) {
          status.textContent = "This email is already a member — sign in instead.";
          return;
        }
        addToRoll(user).then(function () {
          if (res.data && res.data.session) {
            status.textContent = "Welcome to United World Earth — you're a member and signed in.";
          } else {
            status.textContent = "Your account is created. Check your email to confirm it, then sign in — your email is your login.";
          }
          form.reset();
        });
      }, function (err) { busy = false; status.textContent = authErrorText(err, "join"); });
    });
  }
  function wireSignIn(ids) {
    var form = $(ids.form); if (!form) { return; }
    var emailEl = $(ids.email), pwEl = $(ids.password), status = $(ids.status), busy = false;
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (busy) { return; }
      var email = normEmail(emailEl.value), pw = pwEl.value;
      status.textContent = "";
      if (!EMAIL_RE.test(email)) { status.textContent = "Please add the email address you joined with."; emailEl.focus(); return; }
      if (!pw) { status.textContent = "Please add your password."; pwEl.focus(); return; }
      var c = client();
      if (!c) { status.textContent = "The sign-in service could not be reached. Please try again in a moment."; return; }
      busy = true;
      c.auth.signInWithPassword({ email: email, password: pw }).then(function (res) {
        busy = false;
        if (res.error) { status.textContent = authErrorText(res.error, "signin"); return; }
        status.textContent = "Signed in. Welcome back.";
        form.reset();
        if (res.data && res.data.user) { addToRoll(res.data.user); }
        if (ids.onSuccess) { ids.onSuccess(); }
      }, function (err) { busy = false; status.textContent = authErrorText(err, "signin"); });
    });
  }
  function sendReset(email, status) {
    if (!EMAIL_RE.test(email)) { status.textContent = "Please add the email address you joined with, then tap Forgot password again."; return; }
    var c = client();
    if (!c) { status.textContent = "The sign-in service could not be reached. Please try again in a moment."; return; }
    status.textContent = "Sending your reset link\u2026";
    c.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset.html" }).then(function (res) {
      if (res.error) { status.textContent = authErrorText(res.error, "signin"); return; }
      status.textContent = "If that email has an account here, a password reset link is on its way. Open it to set a new password.";
    }, function (err) { status.textContent = authErrorText(err, "signin"); });
  }
  function wireForgot(linkId, emailId, statusId) {
    var link = $(linkId); if (!link) { return; }
    link.addEventListener("click", function (ev) {
      ev.preventDefault();
      var e = $(emailId), s = $(statusId);
      if (s) { sendReset(normEmail(e ? e.value : ""), s); }
    });
  }
  function signOut() {
    var c = client();
    if (!c) { return; }
    c.auth.signOut().then(function () { window.location.reload(); });
  }

  /* ---------- signed-in / signed-out surfaces ---------- */
  function renderSession() {
    renderChip();
    var askPanel = $("ask-panel");
    if (askPanel) {
      var joinWrap = $("ask-join-wrap"), memberWrap = $("ask-member-wrap");
      if (session) {
        askPanel.hidden = false;
        if (joinWrap) { joinWrap.hidden = true; }
        if (memberWrap) {
          memberWrap.hidden = false;
          var em = $("ask-member-email");
          if (em) { em.textContent = session.user.email; }
        }
      } else if (joinWrap && memberWrap) {
        memberWrap.hidden = true; joinWrap.hidden = false;
      }
    }
    var area = $("member-area"), forms = $("auth-forms");
    if (area && forms) {
      if (session) {
        area.hidden = false; forms.hidden = true;
        var me = $("m-email"); if (me) { me.textContent = session.user.email; }
        var nm = $("m-name");
        if (nm) {
          var dn = session.user.user_metadata && session.user.user_metadata.display_name;
          nm.textContent = dn ? "Welcome, " + dn + "." : "Welcome.";
        }
      } else { area.hidden = true; forms.hidden = false; }
    }
  }


  /* ---------- the entrance login bubble (Trevor, Dec 11, 2026) ----------
     After the logo entrance animation, a transparent bubble rises over
     an animated starfield, the Earth (our emblem) floating at its
     center. Join or sign in inside it; entering takes you to the news
     scrolling dashboard (news.html). An invitation, never a gate:
     "Not now" is always a complete answer. */
  var bubbleEl = null, bubbleStars = null;
  function stopStars() { if (bubbleStars) { bubbleStars.stop(); bubbleStars = null; } }
  function startStars(canvas) {
    if (!canvas || !canvas.getContext) { return; }
    var ctx = canvas.getContext("2d");
    var w = 0, h = 0, stars = [], raf = 0, t0 = Date.now();
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function size() {
      w = canvas.width = canvas.offsetWidth || window.innerWidth;
      h = canvas.height = canvas.offsetHeight || window.innerHeight;
      stars = [];
      var n = Math.min(190, Math.floor(w * h / 9000));
      for (var i = 0; i < n; i++) {
        stars.push({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.4 + 0.3, p: Math.random() * 6.283, s: 0.4 + Math.random() * 1.1, d: 2 + Math.random() * 7 });
      }
    }
    function draw() {
      var t = (Date.now() - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * st.s + st.p);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(st.x, (st.y + t * st.d) % (h + 4), st.r, 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!reduced) { raf = requestAnimationFrame(draw); }
    }
    size(); draw();
    bubbleStars = { stop: function () { if (raf) { cancelAnimationFrame(raf); } } };
  }
  function closeBubble() {
    if (!bubbleEl) { return; }
    bubbleEl.hidden = true;
    stopStars();
    sSet("uweAskDismissed", "1");
    var askPanel = $("ask-panel");
    if (askPanel) { askPanel.hidden = true; }
  }
  function buildBubble() {
    if (bubbleEl) { return bubbleEl; }
    var overlay = document.createElement("div");
    overlay.className = "uwe-bubble-overlay";
    overlay.hidden = true;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "Join or sign in to United World Earth");
    overlay.innerHTML =
      '<canvas class="uwe-stars" aria-hidden="true"></canvas>' +
      '<div class="uwe-bubble">' +
        '<button class="uwe-bubble-x" type="button" aria-label="Close">&times;</button>' +
        '<img class="uwe-bubble-emblem" src="assets/logo-emblem.webp" alt="The United World Earth emblem">' +
        '<p class="uwe-bubble-kicker">One World United</p>' +
        '<h2 class="uwe-bubble-title">Enter United World Earth</h2>' +
        '<div class="uwe-bubble-tabs">' +
          '<button type="button" class="bub-tab is-on" data-tab="join">Join</button>' +
          '<button type="button" class="bub-tab" data-tab="signin">Sign in</button>' +
        '</div>' +
        '<form class="join-form" id="bub-join-form" novalidate>' +
          '<div class="field"><label for="bub-j-email">Email address</label><input type="email" id="bub-j-email" autocomplete="email"></div>' +
          '<div class="field"><label for="bub-j-password">Password</label><input type="password" id="bub-j-password" autocomplete="new-password"></div>' +
          '<div class="check-field"><input type="checkbox" id="bub-consent"><label for="bub-consent">Add me to the United World Earth member roll and the United World Earth mailing list. I understand my email address is my login, and I can be removed at any time \u2014 the removal form is on the Join page.</label></div>' +
          '<p class="form-error" id="bub-j-status" role="alert"></p>' +
          '<button class="btn" type="submit">Join \u2014 it\u2019s free</button>' +
        '</form>' +
        '<form class="join-form" id="bub-signin-form" novalidate hidden>' +
          '<div class="field"><label for="bub-s-email">Email address</label><input type="email" id="bub-s-email" autocomplete="email"></div>' +
          '<div class="field"><label for="bub-s-password">Password</label><input type="password" id="bub-s-password" autocomplete="current-password"></div>' +
          '<p class="form-error" id="bub-s-status" role="alert"></p>' +
          '<p class="form-note"><a href="#" id="bub-forgot">Forgot password?</a></p>' +
          '<button class="btn" type="submit">Sign in</button>' +
        '</form>' +
        '<button class="btn ghost uwe-bubble-notnow" type="button">Not now</button>' +
        '<p class="form-note">The site is never gated \u2014 entering is an invitation, and the news is open to everyone.</p>' +
      '</div>';
    document.body.appendChild(overlay);
    bubbleEl = overlay;
    var jForm = overlay.querySelector("#bub-join-form");
    var sForm = overlay.querySelector("#bub-signin-form");
    var jStatus = overlay.querySelector("#bub-j-status");
    var sStatus = overlay.querySelector("#bub-s-status");
    var busy = false;
    function enterNews() {
      setTimeout(function () { window.location.href = "news.html"; }, 900);
    }
    var tabs = overlay.querySelectorAll(".bub-tab");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener("click", function () {
        for (var j = 0; j < tabs.length; j++) { tabs[j].classList.remove("is-on"); }
        this.classList.add("is-on");
        var join = this.getAttribute("data-tab") === "join";
        jForm.hidden = !join;
        sForm.hidden = join;
      });
    }
    overlay.querySelector(".uwe-bubble-x").addEventListener("click", closeBubble);
    overlay.querySelector(".uwe-bubble-notnow").addEventListener("click", closeBubble);
    overlay.addEventListener("click", function (ev) { if (ev.target === overlay) { closeBubble(); } });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && bubbleEl && !bubbleEl.hidden) { closeBubble(); }
    });
    jForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (busy) { return; }
      var email = normEmail(overlay.querySelector("#bub-j-email").value);
      var pw = overlay.querySelector("#bub-j-password").value;
      jStatus.textContent = "";
      if (!EMAIL_RE.test(email)) { jStatus.textContent = "Please add a valid email address \u2014 it is your login."; return; }
      if (!pw) { jStatus.textContent = "Please choose a password."; return; }
      if (!overlay.querySelector("#bub-consent").checked) { jStatus.textContent = "Please tick the consent line to join, or leave without joining."; return; }
      var c = client();
      if (!c) { jStatus.textContent = "The sign-in service could not be reached. Please try again in a moment."; return; }
      busy = true;
      c.auth.signUp({ email: email, password: pw }).then(function (res) {
        busy = false;
        if (res.error) { jStatus.textContent = authErrorText(res.error, "join"); return; }
        var user = res.data && res.data.user;
        if (user && user.identities && user.identities.length === 0) {
          jStatus.textContent = "This email is already a member \u2014 sign in instead.";
          return;
        }
        addToRoll(user).then(function () {
          if (res.data && res.data.session) {
            jStatus.textContent = "Welcome to United World Earth \u2014 taking you to the news\u2026";
            enterNews();
          } else {
            jStatus.textContent = "Your account is created. Check your email to confirm it, then sign in \u2014 your email is your login.";
          }
        });
      }, function (err) { busy = false; jStatus.textContent = authErrorText(err, "join"); });
    });
    sForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (busy) { return; }
      var email = normEmail(overlay.querySelector("#bub-s-email").value);
      var pw = overlay.querySelector("#bub-s-password").value;
      sStatus.textContent = "";
      if (!EMAIL_RE.test(email)) { sStatus.textContent = "Please add the email address you joined with."; return; }
      if (!pw) { sStatus.textContent = "Please add your password."; return; }
      var c = client();
      if (!c) { sStatus.textContent = "The sign-in service could not be reached. Please try again in a moment."; return; }
      busy = true;
      c.auth.signInWithPassword({ email: email, password: pw }).then(function (res) {
        busy = false;
        if (res.error) { sStatus.textContent = authErrorText(res.error, "signin"); return; }
        sStatus.textContent = "Signed in. Welcome back \u2014 taking you to the news\u2026";
        if (res.data && res.data.user) { addToRoll(res.data.user); }
        enterNews();
      }, function (err) { busy = false; sStatus.textContent = authErrorText(err, "signin"); });
    });
    var bForgot = overlay.querySelector("#bub-forgot");
    if (bForgot) { bForgot.addEventListener("click", function (ev) { ev.preventDefault(); sendReset(normEmail(overlay.querySelector("#bub-s-email").value), sStatus); }); }
    return overlay;
  }
  function openBubble() {
    if (session) { return; }
    if (sGet("uweAskDismissed")) { return; }
    var overlay = buildBubble();
    overlay.hidden = false;
    startStars(overlay.querySelector(".uwe-stars"));
    var em = overlay.querySelector("#bub-j-email");
    if (em) { setTimeout(function () { em.focus(); }, 400); }
  }

  /* ---------- homepage: logo entrance + the ask ---------- */
  function closeEntrance() {
    
    var p = $("ask-panel"), i = $("intro");
    if (p) { p.hidden = true; p.classList.remove("overlay"); }
    if (i) { i.classList.remove("backdrop"); i.hidden = true; }
    if (introStarStop) { introStarStop(); introStarStop = null; }
  }

  /* The entrance starfield (Trevor, Dec 12, 2026 — the retry): one point of
     light at the middle of the screen blooms outward into a starfield; the
     stars keep streaming from the center, and the field stays as the
     webpage's own sky behind the door. */
  var introStarStop = null;
  function startIntroStars() {
    var cv = document.getElementById("intro-stars");
    if (!cv || !cv.getContext) { return null; }
    /* The entrance speaks once (Trevor, Dec 12, 2026): as the stars bloom,
       the words ASK MAGIC rise in the middle of the sky — an invitation to
       the American Super Intelligence Assistant — then clear away so the
       door stands clean. Pure function of the same elapsed clock. */
    var askEl = document.createElement("div");
    askEl.id = "intro-ask";
    askEl.textContent = "ASK MAGIC";
    askEl.setAttribute("aria-hidden", "true");
    askEl.style.cssText = "position:fixed;left:0;right:0;top:44%;z-index:9999;text-align:center;font:600 clamp(20px,4.5vw,34px)/1.2 Georgia,'Times New Roman',serif;letter-spacing:.55em;text-indent:.55em;color:#fff;opacity:0;pointer-events:none;text-shadow:0 0 22px rgba(255,255,255,.45)";
    document.body.appendChild(askEl);
    /* The feature card (Trevor, Dec 12, 2026): once the starfield has come
       INTO FOCUS, the opening shows the Search Engine feature — a card over
       the sky that hands the visitor straight to Magic. */
    var featEl = document.createElement("div");
    featEl.id = "intro-feature";
    featEl.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9998;width:min(520px,92vw);background:rgba(10,10,12,.88);border:1px solid rgba(255,255,255,.35);border-radius:14px;padding:22px 22px 18px;text-align:center;color:#fff;opacity:0;pointer-events:none;font-family:Georgia,'Times New Roman',serif;box-shadow:0 18px 50px rgba(0,0,0,.6)";
    featEl.innerHTML = '<div style="font-size:11px;letter-spacing:.35em;text-indent:.35em;opacity:.8">UNITED WORLD EARTH SEARCH</div>'
      + '<div style="font-size:clamp(21px,4.5vw,28px);font-weight:700;margin:10px 0 6px">The Super Intelligence Search Engine</div>'
      + '<div style="font-size:14px;line-height:1.55;opacity:.92">Ask anything. Magic searches the house desk and the clean web — and responds, professionally, with the sources shown.</div>'
      + '<button type="button" id="intro-feature-go" style="margin-top:14px;background:#fff;color:#000;border:0;border-radius:999px;padding:11px 22px;font:600 14px Georgia,serif;cursor:pointer">\uD83E\uDE84 Ask Magic \u2014 try the Search Engine</button>'
      + '<div style="font-size:11px;opacity:.65;margin-top:12px">A professional search &amp; response engine \u00B7 Totally New Technologies</div>'
      + '<button type="button" id="intro-feature-x" aria-label="Dismiss" style="position:absolute;top:6px;right:12px;background:none;border:0;color:#fff;font-size:18px;cursor:pointer;opacity:.75">\u00D7</button>';
    document.body.appendChild(featEl);
    var featGone = false;
    function featDismiss() { featGone = true; if (featEl) { featEl.remove(); featEl = null; } }
    featEl.querySelector("#intro-feature-x").addEventListener("click", featDismiss);
    featEl.querySelector("#intro-feature-go").addEventListener("click", function () {
      featDismiss();
      var mb = document.getElementById("mg-btn");
      if (mb) { mb.click(); } else { window.location.href = "search.html"; }
    });
    var ctx = cv.getContext("2d");
    var W = 0, H = 0, CX = 0, CY = 0, MAXD = 0, running = true, raf = 0;
    var DPR = Math.min(window.devicePixelRatio || 1, 2);
    function size() {
      W = window.innerWidth; H = window.innerHeight; CX = W / 2; CY = H / 2;
      MAXD = Math.sqrt(CX * CX + CY * CY);
      cv.width = W * DPR; cv.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    size();
    var onR = function () { size(); };
    window.addEventListener("resize", onR);
    var N = W < 640 ? 130 : 230, stars = [], i;
    function spawn(s) {
      s.a = Math.random() * Math.PI * 2;
      s.d = Math.random() * 6;
      s.tw = Math.random() * Math.PI * 2;
      s.p = 0.55 + Math.random() * 0.95;
      s.o = Math.random();
      s.tws = 0.6 + Math.random() * 1.8;
      return s;
    }
    for (i = 0; i < N; i++) { stars.push(spawn({})); }
    var t0 = Date.now();
    function frame() {
      if (!running) { return; }
      /* Every star's place is a pure function of the elapsed time: angle and
         pace are its own, distance runs an exponential cycle outward from the
         middle, and the whole field is scaled by the bloom — shut at the
         first instant, fully open by t=1.8s — so the page opens from its
         middle into the starfield at any frame rate. */
      var t = (Date.now() - t0) / 1000, j, s, u, d, x, y, frac, r, tw, al;

      /* Focus pull: the field starts out of focus over black and sharpens
         as it blooms — blur 14px to none, a breath of scale settling. */
      var foc = t < 0.4 ? 0 : t < 2.8 ? (t - 0.4) / 2.4 : 1;
      foc = foc * foc * (3 - 2 * foc);
      cv.style.filter = foc >= 1 ? "none" : "blur(" + (14 * (1 - foc)).toFixed(1) + "px)";
      cv.style.transform = foc >= 1 ? "none" : "scale(" + (1.06 - 0.06 * foc).toFixed(3) + ")";
      if (featEl && !featGone) {
        var fo = t < 3.3 ? 0 : t < 4.1 ? (t - 3.3) / 0.8 : t < 9.2 ? 1 : t < 10.2 ? 1 - (t - 9.2) : 0;
        featEl.style.opacity = String(fo);
        featEl.style.pointerEvents = fo > 0.5 ? "auto" : "none";
        if (t >= 10.2) { featDismiss(); }
      }
      if (askEl) {
        var ao = t < 0.9 ? 0 : t < 1.7 ? (t - 0.9) / 0.8 : t < 2.6 ? 1 : t < 3.4 ? 1 - (t - 2.6) / 0.8 : 0;
        askEl.style.opacity = String(ao);
        if (t >= 3.4) { askEl.remove(); askEl = null; }
      }
      var bloom = Math.pow(Math.min(t / 1.8, 1), 0.7);
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
      var gr = Math.min(t / 1.5, 1) * MAXD * 0.42;
      var ga = 0.38 * (1 - Math.min(t / 2.6, 1)) + 0.06;
      if (gr > 1) {
        var g = ctx.createRadialGradient(CX, CY, 0, CX, CY, gr);
        g.addColorStop(0, "rgba(255,255,255," + ga.toFixed(3) + ")");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      for (j = 0; j < stars.length; j++) {
        s = stars[j];
        u = (t * s.p * 0.14 + s.o) % 1;
        d = MAXD * bloom * (Math.pow(8, u) - 1) / 7;
        x = CX + Math.cos(s.a) * d; y = CY + Math.sin(s.a) * d;
        frac = d / MAXD;
        r = 0.4 + frac * 1.6;
        tw = 0.72 + 0.28 * Math.sin(s.tw + t * s.tws * 2);
        al = Math.min(frac * 2.2, 1) * tw;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255," + al.toFixed(3) + ")";
        ctx.fill();
      }
      raf = window.requestAnimationFrame(frame);
    }
    raf = window.requestAnimationFrame(frame);
    return function () {
      running = false;
      if (raf) { window.cancelAnimationFrame(raf); }
      window.removeEventListener("resize", onR);
    };
  }
  function initIntro() {
    var intro = $("intro");
    var askPanel = $("ask-panel");
    function showAsk() {
      if (!askPanel || session) { if (askPanel) { renderSession(); } return; }
      if (sGet("uweAskDismissed")) { askPanel.hidden = true; return; }
      /* Trevor, Dec 11, 2026: the panel is a sign-in overlay standing on the
         landing page, the shrunken animation turning behind it. Sign in is
         the first face; creating an account is one tap inside it. */
      askPanel.classList.add("overlay");
      var si = $("ask-signin-wrap"), jw = $("ask-join-wrap");
      if (si) { si.hidden = false; }
      if (jw) { jw.hidden = true; }
      askPanel.hidden = false;
    }
    var notnow = $("ask-notnow");
    if (notnow) {
      notnow.addEventListener("click", function () {
        sSet("uweAskDismissed", "1");
        closeEntrance();
      });
    }
    var askX = $("ask-x");
    if (askX) {
      askX.addEventListener("click", function () {
        sSet("uweAskDismissed", "1");
        closeEntrance();
      });
    }
    var memberClose = $("ask-member-close");
    if (memberClose) {
      memberClose.addEventListener("click", function () { closeEntrance(); });
    }
    var toJoin = $("ask-to-join"), toSign = $("ask-to-signin");
    if (toJoin) {
      toJoin.addEventListener("click", function (ev) {
        ev.preventDefault();
        var si = $("ask-signin-wrap"), jw = $("ask-join-wrap");
        if (si) { si.hidden = true; }
        if (jw) { jw.hidden = false; }
      });
    }
    if (toSign) {
      toSign.addEventListener("click", function (ev) {
        ev.preventDefault();
        var si = $("ask-signin-wrap"), jw = $("ask-join-wrap");
        if (jw) { jw.hidden = true; }
        if (si) { si.hidden = false; }
      });
    }
    if (!intro) { renderSession(); return; }
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    /* Trevor, Dec 11, 2026 (launch night, refined): the entrance animation
       plays, and THEN the main page loads with the log-in / sign-up panel on
       it — an invitation with an X on it. X-ing out (or "Not now") closes the
       panel and the main page stands open; nobody is ever gated. The panel
       asks once per session. Join / sign-in also lives in the menu, and
       membership is needed only at the Intelligence Desk. */
    function routeAfterIntro() { return false; }
    if (reduced) { intro.hidden = true; renderSession(); showAsk(); return; }
    intro.hidden = false;
    introStarStop = startIntroStars();
    var finished = false;
    function finish() {
      if (finished) { return; }
      finished = true;
      intro.classList.add("done");
      renderSession();
      var willAsk = askPanel && !session && !sGet("uweAskDismissed");
      if (willAsk) {
        intro.classList.add("backdrop");
        showAsk();
      } else {
        setTimeout(function () { intro.hidden = true; if (introStarStop) { introStarStop(); introStarStop = null; } }, 650);
      }
    }
    /* Trevor, Dec 11, 2026: the entrance plays through — no skip button,
       no click-to-dismiss, no Escape, and it plays on every visit. */
    setTimeout(finish, 3400);
  }

  /* ---------- removal requests (the project's established table) ---------- */
  function wireRemoval() {
    var form = $("removal-form"); if (!form) { return; }
    var emailEl = $("r-email"), status = $("r-status"), busy = false;
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (busy) { return; }
      var email = normEmail(emailEl.value);
      if (!EMAIL_RE.test(email)) { status.textContent = "Please add the email address you joined with."; emailEl.focus(); return; }
      busy = true;
      fetch(SB_URL + "/rest/v1/owu_removal_requests", {
        method: "POST",
        headers: {
          "apikey": SB_KEY, "Authorization": "Bearer " + SB_KEY,
          "Content-Type": "application/json", "Prefer": "return=minimal"
        },
        body: JSON.stringify({ email: email })
      }).then(function (r) {
        busy = false;
        if (r.ok) {
          status.textContent = "Your removal request has been received. If that address is on the roll, it will be removed.";
          form.reset();
        } else {
          status.textContent = "The request could not be sent just now. Please try again in a moment.";
        }
      }).catch(function () {
        busy = false;
        status.textContent = "The request could not be sent just now. Please try again in a moment.";
      });
    });
  }

  /* ---------- wire everything ---------- */
  wireJoin({ form: "ask-form", email: "ask-email", password: "ask-password", consent: "ask-consent", status: "ask-status" });
  wireSignIn({ form: "si-form", email: "si-email", password: "si-password", status: "si-status", onSuccess: function () { closeEntrance(); } });
  wireForgot("si-forgot", "si-email", "si-status");
  wireJoin({ form: "join-form", email: "j-email", password: "j-password", name: "j-name", consent: "j-consent", status: "j-status" });
  wireSignIn({ form: "signin-form", email: "s-email", password: "s-password", status: "s-status" });
  wireForgot("s-forgot", "s-email", "s-status");
  wireRemoval();
  var so = $("m-signout"); if (so) { so.addEventListener("click", signOut); }
  var aso = $("ask-signout"); if (aso) { aso.addEventListener("click", signOut); }

  var c0 = client();
  if (c0) {
    c0.auth.getSession().then(function (res) {
      session = (res.data && res.data.session) || null;
      renderSession();
      initIntro();
    });
    c0.auth.onAuthStateChange(function (_event, sess) {
      session = sess || null;
      renderSession();
    });
  } else {
    renderSession();
    initIntro();
  }
})();
