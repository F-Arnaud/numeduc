// Mon compte : une rubrique à la fois, choisie dans le menu (/mon-compte#credits, #achats…).
// Une rubrique est au menu dès qu'un de ses blocs est affiché. Les autres scripts ne font que montrer ou cacher leurs blocs.
(function () {
  "use strict";
  var detail = document.getElementById("compte-detail"), menu = document.getElementById("compte-menu");
  if (!detail || !menu) return;
  var rubriques = Array.from(detail.querySelectorAll("[data-rubrique]")), ouverte = "";
  // Lu avant que achat.js ne nettoie l'adresse. Retour d'un paiement : la rubrique où se trouvent la facture ou l'IBAN.
  var retour = new URLSearchParams(location.search).get("achat");
  var voulue = retour === "fait" ? "achats" : retour === "annule" ? "credits" : location.hash.slice(1);
  // Rubrique demandée juste avant de se connecter (compte.js), gardée une heure.
  try {
    var notee = (localStorage.getItem("numeduc-rubrique") || "").split("#");
    if (!voulue && Date.now() - notee[0] < 3600000) voulue = notee[1];
  } catch (e) { /* stockage indisponible */ }

  function nom(r) { return r.getAttribute("data-rubrique"); }
  function trouver(n) { return rubriques.find(function (r) { return nom(r) === n; }); }
  // « Renoncer à un achat » n'est pas au menu : on y vient par le lien du bas de page et des mentions légales.
  function remplie(r) { return nom(r) === "renoncer" ? voulue === "renoncer" : Array.from(r.children).some(function (x) { return x.tagName !== "H2" && !x.hidden; }); }

  function ajuster() {
    var possibles = rubriques.filter(remplie), choix = trouver(voulue);
    // Tant que la rubrique demandée n'est pas prête, la première du menu est ouverte.
    ouverte = nom(possibles.indexOf(choix) >= 0 ? choix : possibles[0]);
    rubriques.forEach(function (r) {
      var lien = menu.querySelector('[href="#' + nom(r) + '"]'), ici = nom(r) === ouverte;
      if (r.hidden === ici) r.hidden = !ici;
      // Écrire seulement s'il y a un changement : l'observateur, plus bas, réagit à chaque écriture.
      if (!lien) return;
      if (lien.parentNode.hidden !== (possibles.indexOf(r) < 0)) lien.parentNode.hidden = !lien.parentNode.hidden;
      if (ici) lien.setAttribute("aria-current", "true"); else lien.removeAttribute("aria-current");
    });
  }
  function aller(n) {
    var r = trouver(n);
    if (!r) return;
    voulue = n;
    ajuster();
    if (ouverte !== n) return;
    var titre = r.querySelector("h2"), haut = titre.getBoundingClientRect().top;
    titre.focus({ preventScroll: true });
    if (haut < 0 || haut > innerHeight * 0.6) titre.scrollIntoView();
  }
  menu.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState(null, "", a.hash);
    aller(a.hash.slice(1));
  });
  // Bouton « retour » du navigateur, ou lien vers une rubrique.
  addEventListener("popstate", function () {
    var n = location.hash.slice(1);
    if (n) return aller(n);
    voulue = ""; ajuster();
  });
  // Un autre script demande une rubrique, sans déplacer la personne : son message reste lu en premier.
  document.addEventListener("numeduc:rubrique", function (e) { voulue = e.detail; ajuster(); });

  new MutationObserver(ajuster).observe(detail, { subtree: true, attributes: true, attributeFilter: ["hidden"] });
  ajuster();
  // Note utilisée : elle ne sert qu'une fois.
  document.addEventListener("numeduc:compte", function (e) {
    try { if (e.detail && e.detail.connecte) localStorage.removeItem("numeduc-rubrique"); } catch (x) { /* stockage indisponible */ }
  });
})();
