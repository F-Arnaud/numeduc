// Mon compte, demande de compte établissement en attente : devis, paiement, puis suivi du virement.
// Seul le futur directeur voit ces écrans. Les prix, les devis et le paiement viennent du serveur (src/achats-stripe.js,
// src/devis-etablissement.js). Tant que la formule annuelle n'est pas en vente en ligne, NumEduc écrit pour le paiement.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var CLE = "numeduc-ouverture", form = $("ouv-payer"), acheteur = null, produit = null, numeroDevis = "", fait = false;
  // Lu avant que achat.js ne nettoie l'adresse : au retour d'un paiement, il fait d'abord confirmer l'achat.
  var delai = new URLSearchParams(location.search).get("achat") === "fait" ? 3000 : 0;

  function api(chemin, corps) {
    var o = { credentials: "same-origin", cache: "no-store" };
    if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
    return fetch("/api/compte" + chemin, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw Object.assign(new Error(d.message || "Cela n’a pas fonctionné. Réessayez dans quelques minutes."), { code: d.erreur, champ: d.champ });
        return d;
      });
    });
  }
  function euros(centimes) { return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: centimes % 100 ? 2 : 0 }) + " €"; }
  function jour(ts) { return new Date(ts).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" }); }
  function el(nom, classe, texte) { var x = document.createElement(nom); if (classe) x.className = classe; if (texte) x.textContent = texte; return x; }
  function ecrire(attribut, texte) { document.querySelectorAll("[" + attribut + "]").forEach(function (x) { x.textContent = texte; }); }
  function montrer(id) { ["etab-simple", "etab-virements", "etab-paiement"].forEach(function (i) { $(i).hidden = i !== id; }); }
  function lienPdf(texte, adresse) { var a = el("a", "btn btn--ghost", texte); a.href = adresse; return a; }
  /** L'application Android vend avec Google Play seulement (même repère que achat.js). */
  function depuisAppli() {
    if (new URLSearchParams(location.search).has("appli")) return true;
    try { return sessionStorage.getItem("numeduc-appli") === "1"; } catch (e) { return false; }
  }

  /* ---------- Virement attendu, ou reçu et à débloquer ---------- */
  function afficherVirement(v, payable) {
    var zone = $("etab-virements"), recu = v.statut === "recu", carte = el("div", "ouv-attente"), suivi = el("ol", "ouv-suivi");
    zone.textContent = "";
    carte.append(el("h2", "", recu ? "Votre virement est reçu" : "Nous attendons votre virement"), suivi);
    [
      ["fait", "Demande enregistrée", jour(v.ts)],
      recu ? ["fait", "Virement reçu", jour(v.recu)] : ["ici", "Virement en attente", "Un virement peut prendre plusieurs jours."],
      [recu ? "ici" : "", "Ouverture de votre compte", recu ? "NumEduc ouvre votre compte et vous prévient par email." : "NumEduc vérifie la réception, ouvre votre compte et vous prévient par email."],
    ].forEach(function (x) {
      var li = el("li", x[0]);
      if (x[0] === "ici") li.setAttribute("aria-current", "step");
      li.append(el("strong", "", x[1]), el("span", "", x[2])); suivi.append(li);
    });
    zone.append(carte);
    if (recu) {
      if (v.facture) { var p = el("p"); p.append(lienPdf("Télécharger ma facture (PDF)", "/api/compte/achats/carte/facture?numero=" + encodeURIComponent(v.facture))); zone.append(p); }
      return montrer("etab-virements");
    }
    var bloc = el("div", "ouv-bloc"), rib = el("dl", "ouv-rib"), boutons = el("p", "etab-boutons");
    var lignes = [["Montant", euros(v.centimes)], ["Bénéficiaire", v.titulaire], ["IBAN", (v.iban || "").replace(/(.{4})(?=.)/g, "$1 ")], ["BIC", v.bic], ["Référence à indiquer", v.reference]].filter(function (x) { return x[1]; });
    lignes.forEach(function (x) { rib.append(el("dt", "", x[0]), el("dd", "", x[1])); });
    bloc.append(el("h3", "", "Pour faire le virement"), rib, boutons);
    if (v.iban) {
      var copier = el("button", "btn", "Copier ces informations"); copier.type = "button";
      copier.addEventListener("click", function () {
        navigator.clipboard.writeText(lignes.map(function (x) { return x[0] + " : " + x[1]; }).join("\n")).then(function () { copier.textContent = "Copié"; }, function () { copier.textContent = "La copie a échoué"; });
      });
      boutons.append(copier);
    }
    if (/^https:\/\//.test(v.url || "")) {
      var a = lienPdf(v.iban ? "Voir la page de Stripe (nouvel onglet)" : "Voir l’IBAN et la référence (nouvel onglet)", v.url);
      a.target = "_blank"; a.rel = "noopener"; boutons.append(a);
    }
    zone.append(bloc);
    if (payable) {
      var q = el("p", "ouv-aide", "Vous êtes pressé ? "), b = el("button", "btn btn--ghost", "Payer plutôt par carte"); b.type = "button";
      b.addEventListener("click", function () { montrer("etab-paiement"); $("ouv-bouton").focus(); });
      q.append(b); zone.append(q);
    }
    montrer("etab-virements");
  }

  /* ---------- Devis et paiement ---------- */
  function moyen() { return form.querySelector("[name=moyen]:checked").value; }
  function adapter() { $("ouv-bouton").textContent = "Payer " + euros(produit.centimes) + " par " + moyen(); }
  function commande() { return { engagement: form.elements.engagement.value.trim(), reference: form.elements.reference.value.trim() }; }
  function preparerPaiement(d, vente) {
    $("ouv-essai").hidden = !vente.essai;
    if (!vente.virement && $("ouv-virement")) $("ouv-virement").remove();
    $("ouv-personnes").textContent = produit.personnes;
    $("ouv-credits").textContent = produit.credits.toLocaleString("fr-FR") + " " + vente.nom[1];
    $("ouv-prix").textContent = euros(produit.centimes);
    var garde = {};
    try { garde = JSON.parse(sessionStorage.getItem(CLE)) || {}; } catch (e) { /* stockage indisponible */ }
    ["engagement", "reference"].forEach(function (c) { form.elements[c].value = garde[c] || ""; });
    $("ouv-commande").open = !!(garde.engagement || garde.reference);
    acheteur = Object.assign({}, d.facturation, { type: "etablissement" });
    adapter();
  }
  function refus(x) {
    var p = $("ouv-erreur"), champ = x.champ && form.elements[x.champ];
    p.textContent = x.message + " ";
    if (x.code === "devis") numeroDevis = ""; // périmé ou déjà payé : le prochain essai part du pack
    if (champ) { $("ouv-commande").open = true; champ.focus(); }
    else if (x.champ && x.champ !== "produit") { var a = el("a", "", "Corriger mes informations"); a.href = "/compte-etablissement#etablissement"; p.append(a); }
  }
  function executer(bouton, action) {
    $("ouv-erreur").textContent = "";
    bouton.disabled = true;
    return action().catch(refus).then(function () { bouton.disabled = false; });
  }
  $("ouv-devis").addEventListener("click", function () {
    executer(this, function () {
      return api("/devis", { produit: produit.id, client: Object.assign({}, acheteur, commande()) }).then(function (r) {
        numeroDevis = r.numero;
        var a = el("a"); a.href = "/api/compte/devis/pdf?numero=" + encodeURIComponent(r.numero); a.download = "";
        document.body.append(a); a.click(); a.remove();
      });
    });
  });
  form.addEventListener("change", adapter);
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    executer($("ouv-bouton"), function () {
      var quoi = numeroDevis ? Object.assign({ devis: numeroDevis }, commande()) : { produit: produit.id, acheteur: Object.assign({}, acheteur, commande()) };
      return api("/achats/carte", Object.assign(quoi, { moyen: moyen() })).then(function (r) { location.assign(r.url); });
    });
  });

  // Retour en arrière depuis Stripe : la page gardée en mémoire a encore son bouton bloqué.
  addEventListener("pageshow", function (e) { if (e.persisted) $("ouv-bouton").disabled = false; });

  function charger() {
    api("/etablissement").then(function (d) {
      if (d.etat !== "attente") return;
      ecrire("data-ouv-nom", d.nom);
      ecrire("data-ouv-personnes", d.personnes ? ", jusqu’à " + d.personnes + " personnes" : "");
      return api("/achats/carte").catch(function () { return {}; }).then(function (vente) {
        var ouvert = vente.ouvert && vente.etablissement && !vente.actif && !depuisAppli(), virements = vente.virements || [];
        produit = ouvert && d.facturation && (vente.produits || []).find(function (p) { return p.genre === "annee" && p.personnes === d.personnes; });
        if (produit) preparerPaiement(d, vente);
        var virement = virements.find(function (v) { return v.statut === "recu"; }) || virements[0];
        if (virement) afficherVirement(virement, !!produit); else montrer(produit ? "etab-paiement" : "etab-simple");
        $("etab-demande").hidden = false;
      });
    }).catch(function () { /* le reste du compte s'affiche */ });
  }
  document.addEventListener("numeduc:titulaire", function () { if (!fait) { fait = true; setTimeout(charger, delai); } });
  // Payé par carte : le compte vient de s'ouvrir, il n'y a plus rien à payer.
  document.addEventListener("numeduc:compte", function (e) { if (e.detail && e.detail.etablissement) $("etab-demande").hidden = true; });
})();
