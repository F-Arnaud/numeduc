// Virements à débloquer et factures des achats sur le site, dans l'onglet « Crédits » de /admin/utilisateurs (src/achats-stripe.js).
(function () {
  "use strict";
  var factures = document.getElementById("factures-liste"), virements = document.getElementById("virements-liste"), etat = document.getElementById("virements-etat");
  function ligne(liste, cellules) {
    var tr = document.createElement("tr");
    cellules.forEach(function (c) { var td = document.createElement("td"); td.append(c); tr.append(td); });
    liste.append(tr);
    return tr;
  }
  function message(liste, texte) { ligne(liste, [texte]).firstChild.colSpan = 6; }
  function jour(ts) { return new Date(ts).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }); }
  function euros(centimes) { return (centimes / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }); }
  function debloquer(v, bouton) {
    if (!confirm("Débloquer le compte de " + v.client + " (" + v.email + ") ? Un mail part tout de suite au directeur.")) return;
    bouton.disabled = true;
    fetch("/api/admin/factures/debloquer", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: v.id }) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.message || "Le compte n’a pas pu être débloqué. Réessayez."); });
    }).then(function () {
      etat.textContent = "Compte de " + v.client + " débloqué. Le directeur est prévenu par mail.";
      return charger();
    }).catch(function (e) { bouton.disabled = false; etat.textContent = e.message; });
  }
  function charger() {
    return fetch("/api/admin/factures", { credentials: "same-origin", cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    }).then(function (d) {
      virements.textContent = ""; factures.textContent = "";
      if (!d.virements.length) message(virements, "Aucun virement attendu.");
      d.virements.forEach(function (v) {
        var action = "", recu = v.statut === "recu", qui = document.createElement("span");
        qui.append(v.client, document.createElement("br"), v.email);
        if (recu) {
          action = document.createElement("button");
          action.type = "button"; action.className = "btn btn--petit"; action.textContent = "Débloquer"; action.setAttribute("aria-label", "Débloquer le compte de " + v.client);
          action.addEventListener("click", function () { debloquer(v, action); });
        }
        ligne(virements, [recu ? "Reçu le " + jour(v.recu) : "Attendu depuis le " + jour(v.ts), qui, v.designation, euros(v.centimes), v.reference || "–", action]);
      });
      if (!d.factures.length) message(factures, "Aucune facture.");
      d.factures.forEach(function (f) {
        var a = document.createElement("a");
        a.href = "/api/admin/factures?numero=" + encodeURIComponent(f.numero); a.textContent = f.numero;
        ligne(factures, [a, jour(f.ts), f.client, f.siret || "–", euros(f.centimes)]);
      });
    });
  }
  charger().catch(function () { message(virements, "Les virements n’ont pas pu être affichés. Rechargez la page."); message(factures, "Les factures n’ont pas pu être affichées. Rechargez la page."); });
})();
