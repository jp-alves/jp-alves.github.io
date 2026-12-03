(function () {
  "use strict";

  var PT = (document.documentElement.lang || "").toLowerCase().indexOf("pt") === 0;
  var T = PT ? {
    pause: "Pausar", play: "Reproduzir", copied: "E-mail copiado.",
    copyLink: "Copiar link do ", linkCopied: "Link copiado: ", linkFail: "Não foi possível copiar o link.",
    copyFail: "Não foi possível copiar. Selecione o endereço acima.",
    one: " projeto", many: " projetos"
  } : {
    pause: "Pause", play: "Play", copied: "Email copied to clipboard.",
    copyLink: "Copy link to ", linkCopied: "Link copied: ", linkFail: "Couldn't copy the link.",
    copyFail: "Couldn't copy. Select the address above instead.",
    one: " project", many: " projects"
  };

  /* ---------- Mobile nav ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
        toggle.focus();
      }
    });
  }

  /* ---------- Language switch: remember the visitor's choice ---------- */
  document.querySelectorAll("[data-lang]").forEach(function (a) {
    a.addEventListener("click", function () {
      try { localStorage.setItem("lang", a.dataset.lang); } catch (e) {}
    });
  });

  /* ---------- Home hero scroll cue: fades once the visitor starts scrolling ---------- */
  var cue = document.querySelector(".scroll-cue");
  if (cue) {
    var cueCheck = function () { cue.classList.toggle("is-hidden", window.scrollY > 40); };
    window.addEventListener("scroll", cueCheck, { passive: true });
    cueCheck();
  }

  /* ---------- Home footer over the contour block: reserve its height ---------- */
  var topoFooter = document.querySelector(".site-footer.on-topo");
  if (topoFooter) {
    var setFooterH = function () {
      document.documentElement.style.setProperty("--footer-h", topoFooter.offsetHeight + "px");
    };
    setFooterH();
    if ("ResizeObserver" in window) new ResizeObserver(setFooterH).observe(topoFooter);
  }

  /* ---------- Footer year ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- Portfolio filter ---------- */
  var filterBtns = document.querySelectorAll(".filter-btn");
  var projects = document.querySelectorAll(".projects .project");
  var count = document.querySelector("[data-filter-count]");
  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var f = btn.dataset.filter;
      filterBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
      var shown = 0;
      projects.forEach(function (p) {
        var match = f === "all" || (p.dataset.topics || "").split(" ").indexOf(f) !== -1;
        p.hidden = !match;
        if (match) shown++;
      });
      if (count) count.textContent = shown + (shown === 1 ? T.one : T.many);
    });
  });

  /* ---------- Copy email ---------- */
  document.querySelectorAll("[data-copy]").forEach(function (copyBtn) {
    var status = copyBtn.parentNode.querySelector(".copy-status");
    if (!navigator.clipboard) { copyBtn.hidden = true; return; }
    copyBtn.addEventListener("click", function () {
      navigator.clipboard.writeText(copyBtn.dataset.copy).then(function () {
        status.textContent = T.copied;
      }, function () {
        status.textContent = T.copyFail;
      });
    });
  });

  /* ---------- Copy a social link without opening it ---------- */
  var channels = document.querySelector(".channels");
  if (channels && navigator.clipboard) {
    var live = document.createElement("p");
    live.className = "visually-hidden";
    live.setAttribute("aria-live", "polite");
    channels.after(live);
    var ICON_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/></svg>';
    var ICON_DONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
    channels.querySelectorAll("li > a").forEach(function (a) {
      var name = a.querySelector("strong").textContent.trim();
      var b = document.createElement("button");
      b.type = "button";
      b.className = "copy-link";
      b.setAttribute("aria-label", T.copyLink + name);
      b.title = T.copyLink + name;
      b.innerHTML = ICON_COPY;
      var timer;
      b.addEventListener("click", function () {
        navigator.clipboard.writeText(a.href).then(function () {
          b.innerHTML = ICON_DONE;
          b.classList.add("is-done");
          live.textContent = T.linkCopied + name;
          clearTimeout(timer);
          timer = setTimeout(function () { b.innerHTML = ICON_COPY; b.classList.remove("is-done"); }, 1600);
        }, function () { live.textContent = T.linkFail; });
      });
      a.after(b);
    });
  }

  /* ---------- Project carousel: a "drop" that rolls continuously ----------
     Cards are laid out at full size and scaled as a whole: biggest at the centre,
     shrinking along a bell curve towards the sides, with even gaps between them. */
  var car = document.querySelector("[data-carousel]");
  if (car) {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var track = car.querySelector("[data-carousel-track]");
    var dotsBox = car.querySelector("[data-carousel-dots]");
    var toggle = document.querySelector("[data-carousel-toggle]");
    var cards = Array.prototype.map.call(track.children, function (el) {
      return { el: el, link: el.querySelector("h3 a") };
    });
    var N = cards.length;
    var RATIO = 1.8, SIGMA = 0.85, SPEED = 0.14; // big/small size, bell width, cards per second
    var B, S, H, GAP;
    var offset = 0, speed = 0, anim = null, holdUntil = 0, last = 0;
    var hovered = false, focused = false, dragging = false;
    var paused = reduce.matches;

    var dots = cards.map(function (c, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", c.link.textContent);
      b.addEventListener("click", function () { goTo(i); });
      dotsBox.appendChild(b);
      return b;
    });

    var bell = function (d, s) { return Math.exp(-(d * d) / (2 * s * s)); };
    var wrapD = function (d) { return ((d % N) + N + N / 2) % N - N / 2; };
    var width = function (d) { return S + (B - S) * bell(d, SIGMA); };

    function layout() {
      var w = track.clientWidth, mobile = w < 700;
      B = mobile ? w * 0.7 : Math.max(260, Math.min(460, w * 0.34));
      S = B / RATIO;
      GAP = mobile ? 10 : 16;
      H = Math.round(B * 0.6 + (mobile ? 202 : w < 900 ? 212 : 192));
      cards.forEach(function (c) {
        c.el.style.width = B + "px";
        c.el.style.height = H + "px";
        c.el.style.setProperty("--media-h", Math.round(B * 0.6) + "px");
      });
      track.style.height = H + 6 + "px";
    }

    function render() {
      var mid = track.clientWidth / 2, row = [], i;
      for (i = 0; i < N; i++) { var d = wrapD(i - offset); row.push({ i: i, d: d, w: width(d) }); }
      row.sort(function (a, b) { return a.d - b.d; });
      // chain cards from the pair straddling the centre so every gap is exactly GAP
      var a = 0;
      for (i = 0; i < N; i++) if (row[i].d <= 0) a = i;
      var D = function (k) { return (row[k].w + row[k + 1].w) / 2 + GAP; };
      row[a].x = a < N - 1 ? row[a].d * D(a) : 0;
      for (i = a + 1; i < N; i++) row[i].x = row[i - 1].x + D(i - 1);
      for (i = a - 1; i >= 0; i--) row[i].x = row[i + 1].x - D(i);
      row.forEach(function (r) {
        var sc = r.w / B, el = cards[r.i].el;
        el.style.transform = "translate3d(" + (mid + r.x - r.w / 2).toFixed(1) + "px," + ((H - H * sc) / 2).toFixed(1) + "px,0) scale(" + sc.toFixed(4) + ")";
        el.style.zIndex = String(100 - Math.round(Math.abs(r.d) * 10));
        cards[r.i].link.tabIndex = Math.abs(r.d) < 0.5 ? 0 : -1;
      });
      for (i = 0; i < N; i++) {
        var dd = wrapD(i - offset), k = bell(dd, 0.42);
        dots[i].style.width = (8 + 20 * k).toFixed(1) + "px";
        dots[i].style.opacity = (0.22 + 0.78 * k).toFixed(2);
        dots[i].setAttribute("aria-current", Math.abs(dd) < 0.5 ? "true" : "false");
      }
    }

    var ease = function (t) { return 1 - Math.pow(1 - t, 3); };
    function frame(now) {
      var dt = last ? Math.min(64, now - last) / 1000 : 0;
      last = now;
      if (anim) {
        var t = Math.min(1, (now - anim.start) / anim.ms);
        offset = anim.from + (anim.to - anim.from) * ease(t);
        if (t === 1) anim = null;
        speed = 0;
      } else if (!dragging) {
        // glide to a stop on hover and back up to speed straight after (about half a second)
        var target = paused || hovered || focused || now < holdUntil ? 0 : SPEED;
        speed += (target - speed) * Math.min(1, dt * 7);
        offset += speed * dt;
      }
      render();
      requestAnimationFrame(frame);
    }

    function animateTo(to) {
      anim = { from: offset, to: to, start: performance.now(), ms: 650 };
      holdUntil = performance.now() + 2500;
    }
    function go(dir) { animateTo((anim ? anim.to : Math.round(offset)) + dir); }
    function goTo(i) { var base = Math.round(offset); animateTo(base + wrapD(i - base)); }

    function setPaused(p) {
      paused = p;
      if (toggle) {
        toggle.setAttribute("aria-pressed", String(p));
        toggle.querySelector("span").textContent = p ? T.play : T.pause;
      }
    }

    document.querySelector("[data-carousel-prev]").addEventListener("click", function () { go(-1); });
    document.querySelector("[data-carousel-next]").addEventListener("click", function () { go(1); });
    car.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    });
    // stop only while the mouse is over a card, not the empty space around them
    cards.forEach(function (c) {
      c.el.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hovered = true; });
      c.el.addEventListener("pointerleave", function () { hovered = false; });
    });
    car.addEventListener("focusin", function () { focused = car.matches(":focus-visible") || !!car.querySelector(":focus-visible"); });
    car.addEventListener("focusout", function () { focused = false; });

    // drag or swipe the row; a flick carries on to the next cards
    var startX = 0, startOff = 0, moved = 0, lastX = 0, lastT = 0, vel = 0;
    track.addEventListener("pointerdown", function (e) {
      dragging = true; anim = null; moved = 0; vel = 0;
      startX = lastX = e.clientX; lastT = performance.now(); startOff = offset;
    });
    track.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var now = performance.now();
      moved = Math.max(moved, Math.abs(e.clientX - startX));
      if (moved <= 6) return; // still a click, not a drag
      if (!car.classList.contains("is-dragging")) { track.setPointerCapture(e.pointerId); car.classList.add("is-dragging"); }
      offset = startOff - (e.clientX - startX) / (B * 0.6 + GAP);
      vel = (e.clientX - lastX) / Math.max(1, now - lastT);
      lastX = e.clientX; lastT = now;
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      car.classList.remove("is-dragging");
      if (moved > 6) animateTo(Math.round(offset - (vel * 220) / (B * 0.6 + GAP)));
    }
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);

    // a side card comes to the centre first; the centre card opens its project
    track.addEventListener("click", function (e) {
      if (moved > 6) { e.preventDefault(); return; }
      var el = e.target.closest(".card"); if (!el) return;
      var i = cards.findIndex(function (c) { return c.el === el; });
      var d = wrapD(i - offset);
      if (Math.abs(d) >= 0.5) { e.preventDefault(); animateTo(Math.round(offset + d)); }
    }, true);

    if (toggle) toggle.addEventListener("click", function () { setPaused(!paused); });
    setPaused(paused);
    window.addEventListener("resize", layout);
    layout();
    requestAnimationFrame(frame);
  }

  /* ---------- Reveal on scroll ---------- */
  var REVEAL = [
    ".section-head", ".intro > *", ".facts > div", ".carousel",
    ".closing h2", ".closing p", ".closing .hero-actions",
    ".filters", ".projects > .project", ".cv-downloads li", ".cv-section > h2", ".entry", ".skill-table tr",
    ".portrait", ".about-grid .prose > *", ".contact-email", ".copy-row", ".channels li"
  ].join(",");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var vh = window.innerHeight;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -4% 0px", threshold: 0.05 });
    document.querySelectorAll(REVEAL).forEach(function (el) {
      if (el.getBoundingClientRect().top < vh) return; // already on screen: leave it be
      var idx = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty("--d", Math.min(idx, 5) * 40 + "ms");
      el.classList.add("reveal");
      io.observe(el);
    });
  }
})();
