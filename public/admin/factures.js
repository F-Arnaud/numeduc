// Factures des achats par carte, dans l'onglet « Crédits » de /admin/utilisateurs (src/factures.js).
(function () {
  "use strict";
  var liste = document.getElementById("factures-liste");
  function ligne(cellules) {
    var tr = document.createElement("tr");
    cellules.forEach(function (c) { var td = document.createElement("td"); td.append(c); tr.append(td); });
    liste.append(tr);
    return tr;
  }
  function message(texte) { ligne([texte]).firstChild.colSpan = 5; }
  fetch("/api/admin/factures", { credentials: "same-origin", cache: "no-store" }).then(function (r) {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }).then(function (d) {
    if (!d.factures.length) return message("Aucune facture.");
    d.factures.forEach(function (f) {
      var a = document.createElement("a");
      a.href = "/api/admin/factures?numero=" + encodeURIComponent(f.numero); a.textContent = f.numero;
      ligne([a, new Date(f.ts).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }), f.client, f.siret || "–", (f.centimes / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })]);
    });
  }).catch(function () { message("Les factures n’ont pas pu être affichées. Rechargez la page."); });
})();
