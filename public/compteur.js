/* NumEduc : compteur de générations de l'accueil. Il part de zéro et monte très vite jusqu'au total, puis est mis à jour toutes les 30 secondes tant que la page est visible.
   Reste caché si le nombre n'est pas disponible. */
(function () {
  "use strict";
  var bloc = document.getElementById("compteur-generations");
  if (!bloc || !window.fetch) { return; }
  var nombre = bloc.querySelector("[data-nombre]");
  var fmt = new Intl.NumberFormat("fr-FR");
  var reduit = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var affiche = null, image = 0;

  function ecrire(n) { nombre.textContent = fmt.format(n); }
  function aller(cible) {
    var depart = affiche === null ? 0 : affiche, debut = null;
    if (affiche === cible) { return; }
    affiche = cible;
    cancelAnimationFrame(image);
    if (reduit) { ecrire(cible); return; }
    (function pas(t) {
      if (debut === null && t) { debut = t; }
      var p = debut === null ? 0 : Math.min((t - debut) / 700, 1);
      ecrire(Math.round(depart + (cible - depart) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) { image = requestAnimationFrame(pas); }
    })(0);
  }
  function lire() {
    if (document.hidden) { return; }
    fetch("/api/generations", { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) { throw new Error(String(r.status)); } return r.json(); })
      .then(function (d) { if (d.total > 0) { bloc.hidden = false; aller(d.total); } })
      .catch(function () { /* on garde le dernier nombre affiché */ });
  }
  lire();
  setInterval(lire, 30000);
  document.addEventListener("visibilitychange", lire);
})();
