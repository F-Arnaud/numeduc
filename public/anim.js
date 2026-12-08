/* NumEduc : apparition douce des blocs au défilement (désactivée si « réduire les animations ») */
(function () {
  "use strict";
  if (!document.body || !document.body.classList.contains("warm")) { return; }
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { return; }
  if (!("IntersectionObserver" in window)) { return; }
  var sel = ".section-head, .card, .work, .services li, .process li, .steps li, .price-summary li, .cta-band, .pro-cta, .app, .hero-card, .needs";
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
