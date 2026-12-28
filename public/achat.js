// Mon compte : acheter des crédits par carte, télécharger ses factures, renoncer à un achat (src/achats-stripe.js).
// L'achat ne s'affiche pas tant que la vente est fermée.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search), form = $("achat-form"), zone = $("compte-statut"), etat = null, choisi = null;
  // « ?appli » : page ouverte depuis l'application Android, où les crédits s'achètent avec Google Play seulement. Gardé pour toute la visite.
  var depuisAppli = params.has("appli");
  try { if (depuisAppli) sessionStorage.setItem("numeduc-appli", "1"); else depuisAppli = sessionStorage.getItem("numeduc-appli") === "1"; } catch (e) { /* stockage indisponible */ }

  function euros(centimes) { return (centimes / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }); }
  function jour(ts) { return new Date(ts).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }); }
  function dire(type, texte) { zone.setAttribute("data-status", type); zone.textContent = texte; zone.focus(); }
  function api(chemin, corps) {
    var o = { credentials: "same-origin", cache: "no-store" };
    if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
    return fetch("/api/compte" + chemin, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.message || "Cela n’a pas fonctionné. Réessayez."); e.champ = d.champ; throw e; }
        return d;
      });
    });
  }
  function lienFacture(numero, texte) {
    var a = document.createElement("a");
    a.className = "btn btn--ghost"; a.href = "/api/compte/achats/carte/facture?numero=" + encodeURIComponent(numero); a.textContent = texte;
    return a;
  }
  function relire() {
    api("").then(function (c) { document.dispatchEvent(new CustomEvent("numeduc:compte", { detail: c })); }).catch(function () { /* le solde se relit tout seul */ });
    return charger();
  }

  /* ---------- Retour de la page de paiement ---------- */
  var retour = params.get("achat"), session = params.get("session");
  if (retour) history.replaceState(null, "", location.pathname);
  if (retour === "annule") dire("unavailable", "Le paiement a été abandonné. Rien n’a été débité.");
  if (retour === "fait") {
    api("/achats/carte/retour", { session: session }).then(function (r) {
      if (!r.credits) return dire("unavailable", "Votre paiement est en cours de vérification. Vos crédits et votre facture arriveront ici dès qu’il sera confirmé.");
      dire("success", "Merci ! Votre paiement est accepté : " + r.credits + " crédits ont été ajoutés à votre compte.");
      if (r.facture) { var p = document.createElement("p"), a = lienFacture(r.facture, "Télécharger ma facture (PDF)"); a.className = "btn"; p.append(a); zone.append(p); }
      return relire();
    }).catch(function () { dire("unavailable", "Si vous avez payé, vos crédits et votre facture arriveront dans quelques minutes. Rechargez la page pour les voir."); });
  }

  /* ---------- Formulaire d'achat ---------- */
  // Seul le compte de l'établissement, celui du directeur, achète pour l'établissement. Le serveur applique la même règle.
  function type() { return etat.etablissement ? "etablissement" : "particulier"; }
  function adapter() {
    var pro = type() === "etablissement";
    form.querySelectorAll("[data-pour]").forEach(function (b) {
      b.hidden = b.getAttribute("data-pour") !== type();
      b.querySelectorAll("input").forEach(function (i) { i.disabled = b.hidden; });
    });
    form.querySelectorAll("[data-etoile]").forEach(function (e) { e.hidden = !pro; });
    form.querySelectorAll("input[type=text]").forEach(function (i) {
      if (i.hasAttribute("data-requis")) i.setAttribute("aria-required", String(pro || i.id === "achat-nom-perso"));
    });
  }
  function montrerPrix() {
    var p = etat.produits.find(function (x) { return x.id === form.elements.produit.value; });
    $("achat-payer").textContent = p ? "Payer " + euros(p.centimes) : "Payer";
  }
  function afficherVente(d) {
    $("achat-titre").textContent = "Acheter des " + d.nom[1];
    $("achat-essai").hidden = !d.essai;
    $("achat-produits").textContent = "";
    d.produits.forEach(function (p, i) {
      var label = document.createElement("label"), radio = document.createElement("input"), texte = document.createElement("span"), titre = document.createElement("strong"), detail = document.createElement("span");
      label.className = "achat-pack";
      radio.type = "radio"; radio.name = "produit"; radio.value = p.id; radio.checked = i === 0;
      titre.textContent = p.credits.toLocaleString("fr-FR") + " " + d.nom[1] + " : " + euros(p.centimes);
      detail.textContent = "soit " + (p.centimes / p.credits).toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " centimes le " + d.nom[0];
      texte.append(titre, detail); label.append(radio, texte); $("achat-produits").append(label);
    });
    var a = d.acheteur.type === type() ? d.acheteur : {};
    adapter();
    form.querySelectorAll("input[type=text]").forEach(function (i) { if (!i.disabled && a[i.name] && !i.value) i.value = a[i.name]; });
    var recharge = document.querySelector("#postes-recharges + p");
    if (d.etablissement && recharge) recharge.textContent = "Vous rechargez quand vous le souhaitez, par carte, dans « Acheter des " + d.nom[1] + " » plus bas. Les crédits qui restent en fin d’année sont gardés.";
    montrerPrix();
    $("compte-achat").hidden = false;
  }
  function erreur(e) {
    var p = $("achat-erreur"), champ = e.champ === "accord" ? $("achat-accord") : Array.prototype.find.call(form.querySelectorAll("input[type=text]"), function (i) { return i.name === e.champ && !i.disabled; });
    p.textContent = e.message; p.hidden = false;
    if (champ) { champ.setAttribute("aria-invalid", "true"); champ.focus(); }
  }
  form.addEventListener("change", function (e) {
    if (e.target.name === "produit") montrerPrix();
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var acheteur = { type: type() }, bouton = $("achat-payer");
    form.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); });
    $("achat-erreur").hidden = true;
    form.querySelectorAll("input[type=text]").forEach(function (i) { if (!i.disabled) acheteur[i.name] = i.value; });
    bouton.disabled = true;
    api("/achats/carte", { produit: form.elements.produit.value, acheteur: acheteur, accord: $("achat-accord").checked })
      .then(function (r) { location.assign(r.url); })
      .catch(function (x) { bouton.disabled = false; erreur(x); });
  });
  // Retour en arrière depuis la page de paiement : la page gardée en mémoire a encore son bouton bloqué.
  window.addEventListener("pageshow", function (e) { if (e.persisted) $("achat-payer").disabled = false; });

  /* ---------- Achats, factures et rétractation ---------- */
  function afficherAchats(d) {
    $("achats").hidden = !d.achats.length;
    $("achats-liste").textContent = "";
    d.achats.forEach(function (a) {
      var li = document.createElement("li"), p = document.createElement("p"), actions = document.createElement("p"), resume = a.credits + " " + d.nom[1] + ", " + euros(a.centimes) + ", le " + jour(a.ts);
      p.textContent = resume + (a.statut === "annule" ? " (annulé)" : a.statut === "retractation" ? " (remboursement en cours)" : "");
      actions.className = "achat-actions";
      if (a.facture) actions.append(lienFacture(a.facture, "Facture " + a.facture + " (PDF)"));
      if (a.avoir) actions.append(lienFacture(a.avoir, "Avoir " + a.avoir + " (PDF)"));
      if (a.renoncer) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "btn btn--ghost"; b.textContent = "Renoncer au contrat ici"; b.setAttribute("aria-label", "Renoncer au contrat ici : " + resume);
        b.addEventListener("click", function () { choisi = a; ouvrirRetractation(a, resume, d.nom[1]); });
        actions.append(b);
      }
      li.append(p, actions); $("achats-liste").append(li);
    });
  }
  function ouvrirRetractation(a, resume, nom) {
    var r = a.renoncer;
    $("retractation-texte").textContent = r.nom + " renonce à l’achat suivant : " + resume + ", facture " + a.facture + ". Un mail de confirmation sera envoyé à l’adresse du compte.";
    $("retractation-montant").textContent = r.centimes ? r.credits + " " + nom + " non utilisés seront retirés de votre compte et " + euros(r.centimes) + " vous seront remboursés sur votre carte." : "Tous les " + nom + " de cet achat ont été utilisés : il n’y a rien à rembourser.";
    $("retractation").hidden = false; $("retractation").focus();
  }
  $("retractation-non").addEventListener("click", function () { $("retractation").hidden = true; });
  $("retractation-oui").addEventListener("click", function () {
    var b = this;
    b.disabled = true;
    api("/achats/carte/retractation", { achat: choisi.id }).then(function (r) {
      dire("success", "Votre rétractation est enregistrée. " + (r.centimes ? euros(r.centimes) + (r.rembourse ? " vous sont remboursés sur votre carte. La banque met en général quelques jours à l’afficher." : " vous seront remboursés sur votre carte sous 14 jours au plus.") : "") + (r.mail ? " Un mail de confirmation vient de partir." : ""));
      $("retractation").hidden = true;
      return relire();
    }).catch(function (e) { dire("error", e.message); }).then(function () { b.disabled = false; });
  });

  function charger() {
    return api("/achats/carte").then(function (d) {
      var premier = !etat;
      etat = d;
      afficherAchats(d);
      if (premier && d.ouvert && !depuisAppli) afficherVente(d);
      if (premier && location.hash === "#achats" && d.achats.length) $("achats").scrollIntoView();
    });
  }
  charger().catch(function () { /* personne n'est connecté, ou panne : le reste de la page reste utilisable */ });
})();
