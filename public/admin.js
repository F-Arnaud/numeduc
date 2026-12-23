// Page /admin : connexion administrateur, puis générations et coût par appli (admin-synthese.js).
// Tout ce qui concerne les personnes est dans /admin/utilisateurs.
(function () {
  "use strict";
  var code = ""; // envoyé une seule fois, à la connexion ; ensuite le cookie numeduc_admin suffit
  var $ = function (id) { return document.getElementById(id); };

  function message(t) { var m = $("admin-message"); m.textContent = t; m.hidden = !t; }
  function montrer(connecte) {
    $("admin-connexion").hidden = connecte;
    ["admin-contenu", "admin-onglets", "admin-etat-ligne"].forEach(function (id) { $(id).hidden = !connecte; });
  }
  function charger() {
    return fetch("/api/testeur/admin", { headers: code ? { "X-NumEduc-Admin": code } : {}, credentials: "same-origin" }).then(function (r) {
      var tape = !!code; code = "";
      if (r.status === 401) { montrer(false); message(tape ? "Code administrateur incorrect." : ""); return; }
      if (r.status === 429) { montrer(false); message("Trop d’essais : réessayez dans 15 minutes."); return; }
      if (!r.ok) throw new Error(r.status);
      $("code-admin").value = "";
      // Arrivé ici depuis une page privée (ex. /admin/budget) sans session : on y retourne.
      var suite = new URLSearchParams(location.search).get("suite") || "";
      if (/^\/admin\/[a-z0-9/-]+$/.test(suite)) { location.replace(suite); return; }
      message(""); montrer(true);
      if (window.NumEducSynthese) window.NumEducSynthese.charger($("admin-synthese"));
      $("admin-etat").textContent = "Données à jour à " + new Date().toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" }) + ".";
    }).catch(function (e) { message("Erreur : " + e.message); });
  }
  $("admin-connexion").addEventListener("submit", function (e) { e.preventDefault(); code = $("code-admin").value; charger(); });
  $("admin-actualiser").addEventListener("click", charger);
  $("admin-deconnexion").addEventListener("click", function () {
    fetch("/api/testeur/admin/deconnexion", { method: "POST", credentials: "same-origin" }).then(function () { montrer(false); message(""); });
  });
  charger(); // session déjà ouverte ? (cookie)
})();
