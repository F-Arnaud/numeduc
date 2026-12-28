/* NumEduc : bandeau du site (menu, menus déroulants, compte).
   Chargé juste après le bandeau, avant le premier affichage, pour que la mise en page ne saute pas. */
(function () {
  "use strict";
  var bandeau = document.querySelector(".bandeau");
  if (!bandeau) { return; }
  var $ = function (s) { return bandeau.querySelector(s); };
  var haut = $(".bandeau-haut"), nav = $(".bandeau-nav"), applis = $(".bandeau-applis");
  var affichage = $(".a11y"), compte = $(".bandeau-compte"), menu = $("[data-bandeau-menu]");

  /* ---------- Mise en page : « large », « serre » ou « compact » (menu replié), selon la place réelle.
     La taille du texte choisie par la personne compte donc autant que la largeur de l'écran. */
  function disposer(mode) {
    if (bandeau.getAttribute("data-mode") === mode) { return; }
    bandeau.setAttribute("data-mode", mode);
    // L'ordre dans la page suit l'ordre à l'écran (clavier et lecteurs d'écran).
    var compact = mode === "compact";
    var suite = compact ? [nav, applis, compte, affichage] : [nav, affichage, compte];
    if (haut.lastElementChild !== suite[suite.length - 1]) { suite.forEach(function (e) { haut.appendChild(e); }); }
    if (!compact && applis.parentNode !== bandeau) { bandeau.appendChild(applis); }
  }
  function deborde() { return haut.scrollWidth > haut.clientWidth + 1; }
  function ajuster() {
    var focus = document.activeElement;
    var avant = bandeau.getAttribute("data-mode");
    disposer("large");
    if (deborde()) { disposer("serre"); }
    if (deborde()) { disposer("compact"); }
    if (bandeau.getAttribute("data-mode") !== avant) {
      fermerTout();
      ouvrirMenu(false);
    }
    // Déplacer un bloc lui retire le focus : on le rend, s'il est encore visible.
    if (focus && focus !== document.activeElement && bandeau.contains(focus)) { focus.focus({ preventScroll: true }); }
  }

  /* ---------- Menu replié (téléphone) ---------- */
  function ouvrirMenu(oui) {
    menu.setAttribute("aria-expanded", oui ? "true" : "false");
    bandeau.classList.toggle("est-ouvert", oui);
  }
  menu.addEventListener("click", function () { ouvrirMenu(menu.getAttribute("aria-expanded") !== "true"); });

  /* ---------- Menus déroulants (le bouton « Affichage » est basculé par a11y.js) ---------- */
  var deroulants = Array.prototype.slice.call(bandeau.querySelectorAll("[data-deroulant]"));
  function bouton(d) { return d.querySelector("[aria-expanded]"); }
  function fermerTout(sauf) {
    deroulants.forEach(function (d) { if (d !== sauf) { bouton(d).setAttribute("aria-expanded", "false"); } });
  }
  document.addEventListener("click", function (ev) {
    var d = ev.target.closest && ev.target.closest("[data-deroulant]");
    fermerTout(d);
    var b = d && ev.target.closest("[aria-expanded]");
    if (b && !b.classList.contains("a11y-toggle")) {
      b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") === "true" ? "false" : "true");
    }
  });
  bandeau.addEventListener("focusout", function (ev) {
    if (!ev.relatedTarget) { return; }
    fermerTout(ev.relatedTarget.closest("[data-deroulant]"));
  });
  bandeau.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape") { return; }
    var d = ev.target.closest("[data-deroulant]"), b = d && bouton(d);
    if (b && bandeau.getAttribute("data-mode") !== "compact" && b.getAttribute("aria-expanded") === "true") {
      b.setAttribute("aria-expanded", "false"); b.focus();
    } else if (bandeau.classList.contains("est-ouvert")) { ouvrirMenu(false); menu.focus(); }
  });

  /* ---------- Compte ---------- */
  var visiteur = $("[data-compte-visiteur]"), connecte = $("[data-compte-connecte]"), raccourci = $("[data-compte-raccourci]");
  var icone = $("[data-compte-initiale]").innerHTML, dernier = "";
  function afficherCompte(c) {
    // « Mon compte » (compte.js) affiche le même solde que le menu.
    document.dispatchEvent(new CustomEvent("numeduc:compte", { detail: c }));
    var oui = !!(c && c.connecte);
    visiteur.hidden = oui;
    connecte.hidden = !oui;
    raccourci.setAttribute("href", oui ? "/mon-compte" : "/connexion");
    $("[data-compte-libelle]").textContent = oui ? "Mon compte" : "Se connecter";
    if (oui) {
      var nom = ((c.poste && c.poste.nom) || c.prenom || c.email || "Mon compte").trim();
      var initiale = Array.from(nom)[0].toLocaleUpperCase("fr");
      $("[data-compte-prenom]").textContent = c.poste || c.prenom ? nom : nom.split("@")[0];
      $("[data-compte-initiale-large]").textContent = initiale;
      $("[data-compte-initiale]").textContent = initiale;
      $("[data-compte-credits]").hidden = !c.credits;
      if (c.credits) {
        $("[data-credits-nom]").textContent = c.poste ? "Établissement" : "Mes " + c.credits.nom[1];
        var reste = $("[data-credits-reste]");
        if (c.credits.illimite) reste.innerHTML = '<span role="img" aria-label="illimités">∞</span>';
        else reste.textContent = c.credits.reste;
      }
    } else { $("[data-compte-initiale]").innerHTML = icone; }
    bandeau.removeAttribute("data-compte");
    ajuster();
  }
  function lireCompte() {
    return fetch("/api/compte", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { if (!r.ok) { throw new Error(String(r.status)); } return r.json(); })
      .then(function (c) {
        var lu = JSON.stringify(c);
        if (lu !== dernier) { dernier = lu; afficherCompte(c); }
      }, function () { if (!dernier) { afficherCompte(null); } }); // réseau coupé : on garde ce qui est affiché
  }
  // Le solde change dans les applications, sur d'autres pages : on le relit au retour sur celle-ci, puis toutes les 30 s.
  function relire() { if (!document.hidden) { lireCompte(); } }
  window.addEventListener("focus", relire);
  document.addEventListener("visibilitychange", relire);
  window.addEventListener("pageshow", function (ev) { if (ev.persisted) { relire(); } });
  window.setInterval(relire, 30000);
  // Téléphone, pas encore connecté : l'icône montre les mêmes choix que le bouton « Se connecter ».
  raccourci.addEventListener("click", function (ev) {
    if (visiteur.hidden) { return; }
    ev.preventDefault();
    ouvrirMenu(true);
    var premier = visiteur.querySelector("a");
    premier.focus({ preventScroll: true });
    visiteur.scrollIntoView({ block: "center" });
  });
  $("[data-compte-quitter]").addEventListener("click", function () {
    var annonce = $("[data-compte-annonce]");
    fetch("/api/compte/deconnexion", { method: "POST", credentials: "same-origin", cache: "no-store" }).then(function (r) {
      if (!r.ok) { throw new Error(String(r.status)); }
      // Ces pages affichent l'état du compte : on les recharge.
      if (/^\/(mon-compte|inscription|connexion|connexion-pro)$/.test(location.pathname)) { location.replace(location.pathname); return; }
      dernier = "";
      afficherCompte(null);
      annonce.textContent = "Vous êtes déconnecté de cet appareil.";
      (bandeau.getAttribute("data-mode") === "compact" ? menu : visiteur.querySelector("button")).focus();
    }).catch(function () { annonce.textContent = "La déconnexion a échoué. Réessayez."; annonce.classList.remove("visually-hidden"); });
  });
  // Prévenu par compte.js quand un code d'établissement vient d'être accepté (page « Mon compte pro »).
  document.addEventListener("numeduc:connecte", lireCompte);
  // Prévenu par compte.js quand la page « Mon compte » déconnecte ou supprime le compte.
  document.addEventListener("numeduc:deconnecte", function () { dernier = ""; afficherCompte(null); });

  // Le bouton de compte reste discret le temps de la réponse, pour ne pas montrer « Se connecter » à une personne connectée.
  bandeau.setAttribute("data-compte", "attente");
  window.setTimeout(function () { bandeau.removeAttribute("data-compte"); }, 1500);
  ajuster();
  lireCompte();
  window.addEventListener("resize", ajuster);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(ajuster); }
  new MutationObserver(ajuster).observe(document.documentElement, { attributes: true, attributeFilter: ["data-text-size"] });
})();
