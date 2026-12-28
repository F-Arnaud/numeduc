// Pages /connexion-app/<défi> (Scan Manuscrit) et /connexion-app/numeduc/<défi> (application NumEduc) : relier l'application
// Android au compte connecté (src/compte-application.js).
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var adresse = /^\/connexion-app\/(numeduc\/)?([A-Za-z0-9_-]{43})\/?$/.exec(location.pathname) || [];
  var numeduc = !!adresse[1], defi = adresse[2];
  if (numeduc) {
    document.title = "Se connecter à l’application NumEduc – NumEduc";
    $("app-nom").textContent = "Application NumEduc";
    $("app-titre").textContent = "Se connecter à l’application NumEduc";
    $("app-intro").textContent = "L’application utilisera votre compte et vos crédits, comme le site.";
    $("app-pour-scan").hidden = true;
    $("app-pour-numeduc").hidden = false;
    $("app-question").textContent = "Utiliser ce compte ?";
    $("app-oui").textContent = "Se connecter à l’application";
    $("app-lien").textContent = "Ouvrir NumEduc";
  }
  function dire(etat, texte) { $("app-statut").setAttribute("data-status", etat); $("app-statut").textContent = texte; }
  function demanderConnexion() {
    $("app-relier").hidden = true;
    $("app-inscription").href = "/inscription?retour=" + encodeURIComponent("https://numeduc.fr/connexion-app/" + (numeduc ? "numeduc/" : "") + defi);
    $("app-connexion").hidden = false;
  }
  if (!defi) return dire("error", "Cette page s’ouvre depuis l’application Scan Manuscrit : Paramètres, puis « Se connecter à NumEduc ».");

  fetch("/api/compte", { credentials: "same-origin", cache: "no-store" }).then(function (r) {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }).then(function (c) {
    if (!c.connecte) return demanderConnexion();
    if (c.poste) {
      $("app-pour-scan").textContent = "L’application Scan Manuscrit de ce téléphone verra votre nom et le solde de votre établissement, et prendra ses crédits pour lire vos pages.";
      if (!numeduc) $("app-question").textContent = "Utiliser les crédits de votre établissement ?";
    }
    $("app-email-numeduc").textContent = c.poste ? "de votre établissement" : c.email;
    if (!c.poste) $("app-email").textContent = c.email;
    $("app-relier").hidden = false;
  }).catch(function () { dire("unavailable", "Votre compte n’a pas pu être affiché. Rechargez la page."); });

  $("app-oui").addEventListener("click", function () {
    $("app-oui").disabled = true;
    fetch("/api/compte/application/autoriser", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ defi: defi, application: numeduc ? "numeduc" : "scanmanuscrit" })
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
