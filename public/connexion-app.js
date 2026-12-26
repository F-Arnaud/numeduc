// Page /connexion-app/<défi> : relier l'application Android Scan Manuscrit au compte connecté (src/compte-application.js).
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var defi = (/^\/connexion-app\/([A-Za-z0-9_-]{43})\/?$/.exec(location.pathname) || [])[1];
  function dire(etat, texte) { $("app-statut").setAttribute("data-status", etat); $("app-statut").textContent = texte; }
  function demanderConnexion() {
    $("app-relier").hidden = true;
    $("app-inscription").href = "/inscription?retour=" + encodeURIComponent("https://numeduc.fr/connexion-app/" + defi);
    $("app-connexion").hidden = false;
  }
  if (!defi) return dire("error", "Cette page s’ouvre depuis l’application Scan Manuscrit : Paramètres, puis « Se connecter à NumEduc ».");

  fetch("/api/compte", { credentials: "same-origin", cache: "no-store" }).then(function (r) {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }).then(function (c) {
    if (!c.connecte) return demanderConnexion();
    $("app-email").textContent = c.email;
    $("app-relier").hidden = false;
  }).catch(function () { dire("unavailable", "Votre compte n’a pas pu être affiché. Rechargez la page."); });

  $("app-oui").addEventListener("click", function () {
    $("app-oui").disabled = true;
    fetch("/api/compte/application/autoriser", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ defi: defi })
    }).then(function (r) {
      if (r.status === 401) return demanderConnexion();
      if (!r.ok) throw new Error(String(r.status));
      return r.json().then(function (d) {
        $("app-relier").hidden = true;
        $("app-lien").href = d.adresse;
        $("app-ouvrir").hidden = false;
        dire("success", "C’est accepté. Si l’application ne s’ouvre pas toute seule, appuyez sur le bouton.");
        location.href = d.adresse;
      });
    }).catch(function () { $("app-oui").disabled = false; dire("error", "La demande a échoué. Réessayez."); });
  });
})();
