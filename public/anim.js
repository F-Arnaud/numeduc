/* NumEduc : apparition douce des blocs au défilement (désactivée si « réduire les animations ») */
(function () {
  "use strict";
  if (!document.body || !document.body.classList.contains("warm")) { return; }
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return; }
  if (!("IntersectionObserver" in window)) { return; }
  var sel = ".section-head, .card, .work, .services li, .process li, .steps li, .price-summary li, .cta-band, .pro-cta, .app, .hero-card, .needs, .g-facts li, .g-text, .g-freins li, .g-conclusion, .g-timeline li, .g-person, .g-fonct li, .g-don, .f-jours > li";
  var items = Array.prototype.slice.call(document.querySelectorAll(sel));
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  items.forEach(function (el) {
    var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
    el.style.setProperty("--reveal-delay", Math.min(sib, 5) * 70 + "ms");
    el.classList.add("reveal");
    io.observe(el);
  });
})();

/* NumEduc : vidéos de démonstration de l'accueil.
   Lecture automatique, sans son, seulement à l'écran et si « réduire les animations » n'est pas demandé.
   Un bouton Pause / Lecture reste toujours disponible. */
(function () {
  "use strict";
  var vids = document.querySelectorAll(".h-video");
  if (!vids.length) { return; }
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  Array.prototype.forEach.call(vids, function (v) {
    var btn = v.parentElement.querySelector(".h-play");
    var userPaused = reduce;
    function label() { var playing = !v.paused; btn.textContent = playing ? "Pause" : "Lecture"; btn.setAttribute("aria-pressed", playing ? "false" : "true"); }
    function play() { v.preload = "auto"; var p = v.play(); if (p && p.catch) { p.catch(function () {}); } }
    btn.hidden = false; label();
    btn.addEventListener("click", function () { if (v.paused) { userPaused = false; play(); } else { userPaused = true; v.pause(); } });
    v.addEventListener("play", label); v.addEventListener("pause", label);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { if (!userPaused) { play(); } } else if (!v.paused) { v.pause(); } }); }, { threshold: 0.35 }).observe(v);
    } else if (!userPaused) { play(); }
  });
})();
