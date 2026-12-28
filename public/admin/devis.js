// Page privée /admin/devis : liste, création et suivi des devis. API : /api/admin/devis (src/devis.js).
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var API = "/api/admin/devis";
  var STATUTS = [["brouillon", "Brouillon"], ["envoye", "Envoyé"], ["accepte", "Accepté"], ["refuse", "Refusé"]];
  var UNITES = [["", "–"], ["heure", "heure"], ["demi-journée", "demi-journée"], ["jour", "jour"], ["mois", "mois"], ["an", "an"]];
  var CLIENT = ["type", "nom", "attention", "directeur", "adresse", "complement", "cp", "ville", "siret", "email", "service", "engagement", "uai", "finess"];
  var fmtEur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  var fmtNb = new Intl.NumberFormat("fr-FR");
  var donnees = null, numero = "", demande = "", modeles = [], modifie = false;

  function el(tag, classe, texte) { var e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function bouton(classe, texte, nom, action) { var b = el("button", classe, texte); b.type = "button"; b.setAttribute("aria-label", nom); b.addEventListener("click", action); return b; }
  function options(select, liste) { liste.forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; select.append(x); }); return select; }
  function euros(c) { return fmtEur.format(c / 100); }
  function jour(j) { return j.split("-").reverse().join("/"); }
  function dans30Jours(j) { var d = new Date(j + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 30); return d.toISOString().slice(0, 10); }
  function lienPdf(n) { return API + "/pdf?numero=" + encodeURIComponent(n); }
  function appel(chemin, corps) {
    var o = { credentials: "same-origin", cache: "no-store" };
    if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
    return fetch(API + chemin, o).then(function (r) {
      if (r.status === 401) { modifie = false; location.href = "/admin?suite=/admin/devis"; throw new Error("session terminée"); }
      return r.json().then(function (j) {
        if (r.ok) return j;
        var e = new Error(j.message || "Une erreur est survenue (" + (j.erreur || r.status) + "). Réessayez."); e.champ = j.champ; throw e;
      });
    });
  }
  function erreur(e) { $("erreur").textContent = e.message; $("erreur").hidden = false; $("erreur").scrollIntoView({ block: "center" }); }

  // ------------------------------------------------------------------ Liste
  function expire(d) { return d.statut === "envoye" && d.donnees.validite < donnees.aujourdhui; }
  function carte(titre, liste, detail) {
    var k = el("div", "kpi"), total = liste.reduce(function (s, d) { return s + d.centimes; }, 0);
    k.append(el("p", "kpi__titre", titre), el("span", "kpi__valeur", String(liste.length)), el("p", "kpi__detail", euros(total) + (detail || "")));
    return k;
  }
  function afficher() {
    var tbody = $("d-liste"), tous = donnees.devis, annee = donnees.aujourdhui.slice(0, 4);
    function au(statut) { return tous.filter(function (d) { return d.statut === statut; }); }
    var perimes = au("envoye").filter(expire).length;
    $("d-kpis").textContent = "";
    $("d-kpis").append(carte("Brouillons", au("brouillon")), carte("En attente de réponse", au("envoye"), perimes ? ", dont " + perimes + " à la date dépassée" : ""),
      carte("Acceptés en " + annee, au("accepte").filter(function (d) { return d.donnees.date.slice(0, 4) === annee; })));
    tbody.textContent = "";
    if (!tous.length) { var td = el("td", "vide", "Aucun devis pour l’instant."); td.colSpan = 7; var v = el("tr"); v.append(td); tbody.append(v); }
    tous.forEach(function (d) {
      var tr = el("tr"), th = el("th", "num", d.numero), client = el("td"), suivi = el("td"), actions = el("td"), choix = options(el("select"), STATUTS), boite = el("div", "d-actions");
      th.scope = "row";
      client.append(el("strong", "", d.donnees.client.nom)); if (d.donnees.objet) client.append(el("br"), d.donnees.objet);
      if (d.donnees.compte) client.append(el("br"), el("span", "u-email", "Fait par la direction : " + d.donnees.compte));
      choix.value = d.statut; choix.setAttribute("aria-label", "Suivi du devis " + d.numero);
      choix.addEventListener("change", function () {
        agir("/statut", { numero: d.numero, statut: choix.value }, d.numero + " : " + choix.selectedOptions[0].textContent.toLowerCase() + ".").then(function (ok) { if (!ok) choix.value = d.statut; });
      });
      suivi.append(choix); if (expire(d)) suivi.append(el("span", "d-expire", "Date dépassée"));
      var pdf = el("a", "admin-lien-btn", "PDF"); pdf.href = lienPdf(d.numero); pdf.setAttribute("aria-label", "Télécharger le PDF du devis " + d.numero);
      boite.append(pdf);
      if (d.statut === "brouillon") boite.append(bouton("admin-lien-btn", "Modifier", "Modifier le devis " + d.numero, function () { ouvrir(d, d.numero); }));
      boite.append(bouton("admin-lien-btn", "Dupliquer", "Dupliquer le devis " + d.numero, function () { ouvrir(d, ""); }));
      if (d.statut === "brouillon") boite.append(bouton("admin-suppr", "Supprimer", "Supprimer le devis " + d.numero, function () {
        if (!confirm("Supprimer le brouillon " + d.numero + " (" + d.donnees.client.nom + ") ?")) return;
        agir("/supprimer", { numero: d.numero }, d.numero + " est supprimé.").then(function (ok) { if (ok && numero === d.numero) fermer(); });
      }));
      actions.append(boite);
      tr.append(th, client, el("td", "num", jour(d.donnees.date)), el("td", "num", jour(d.donnees.validite)), el("td", "num u-fort", euros(d.centimes)), suivi, actions);
      tbody.append(tr);
    });
  }
  function charger() {
    return appel("").then(function (r) {
      donnees = r; $("erreur").hidden = true;
      modeles = [{ nom: "Ligne libre", l: {} }]
        .concat(r.offres.map(function (o) { return { nom: "Formule jusqu’à " + o.personnes + " personnes, un an : " + euros(o.prix * 100), l: { designation: "Compte établissement NumEduc, 1 an, jusqu’à " + o.personnes + " personnes", detail: fmtNb.format(o.credits) + " crédits compris", quantite: 1, centimes: Math.round(o.prix * 100) } }; }))
        .concat(r.offres.map(function (o) { return { nom: "Recharge établissement, " + fmtNb.format(o.credits) + " crédits : " + euros(o.recharge * 100), l: { designation: "Recharge de " + fmtNb.format(o.credits) + " crédits NumEduc", quantite: 1, centimes: Math.round(o.recharge * 100) } }; }))
        .concat(r.packs.map(function (p) { return { nom: "Pack, " + fmtNb.format(p.credits) + " crédits : " + euros(p.centimes), l: { designation: "Pack de " + fmtNb.format(p.credits) + " crédits NumEduc", quantite: 1, centimes: p.centimes } }; }))
        .concat([{ nom: "Formation en groupe (prix à indiquer)", l: { designation: "Formation en groupe", quantite: 1, unite: "jour" } },
          { nom: "Application sur mesure (prix à indiquer)", l: { designation: "Création d’une application sur mesure", quantite: 1 } },
          { nom: "Remise (en euros)", l: { designation: "Remise", quantite: 1, remise: true } }]);
      var garde = $("d-ajout").value; $("d-ajout").textContent = "";
      options($("d-ajout"), modeles.map(function (m, i) { return [String(i), m.nom]; })); $("d-ajout").value = garde || "0";
      afficher();
    });
  }
  function agir(chemin, corps, message) {
    $("etat").textContent = "Enregistrement…";
    return appel(chemin, corps).then(charger).then(function () { $("etat").textContent = message; return true; })
      .catch(function (e) { $("etat").textContent = ""; erreur(e); return false; });
  }

  // ------------------------------------------------------------------ Lignes du devis
  function champ(nom, libelle, saisie, classe) {
    var d = el("div", "ne-form__field " + (classe || "")), l = el("label", "", libelle);
    saisie.dataset.champ = nom; d.append(l, saisie); return d;
  }
  function nombreSaisi(i) { return i.value.trim() === "" ? NaN : Number(i.value); }
  function lireLigne(z) {
    var v = {}; z.querySelectorAll("[data-champ]").forEach(function (i) { v[i.dataset.champ] = i; });
    var prix = nombreSaisi(v.prix), c = Math.round(prix * 100);
    return { designation: v.designation.value, detail: v.detail.value, quantite: nombreSaisi(v.quantite), unite: v.unite.value, centimes: z.dataset.remise ? -Math.abs(c) : c };
  }
  function lignes() { return Array.from($("d-lignes").children); }
  function numeroter() {
    var toutes = lignes(), total = 0;
    toutes.forEach(function (z, i) {
      z.setAttribute("aria-label", "Ligne " + (i + 1));
      z.querySelectorAll("[data-champ]").forEach(function (s) { s.id = "l-" + s.dataset.champ + "-" + i; s.previousElementSibling.htmlFor = s.id; });
      z.querySelector("[data-haut]").disabled = !i;
      var l = lireLigne(z), t = Math.sign(l.centimes) * Math.round(Math.round(l.quantite * 100) * Math.abs(l.centimes) / 100) || 0;
      z.querySelector(".d-ligne__total").textContent = euros(t); total += t;
    });
    $("d-total").textContent = euros(total);
  }
  function ajouterLigne(l) {
    var z = el("div", "d-ligne"), designation = el("input"), detail = el("textarea"), quantite = el("input"), unite = options(el("select"), UNITES), prix = el("input"), fin = el("div", "d-ligne__fin");
    var remise = l.remise || l.centimes < 0; if (remise) z.dataset.remise = "1";
    z.setAttribute("role", "group");
    designation.maxLength = 300; designation.value = l.designation || "";
    detail.maxLength = 600; detail.rows = 1; detail.value = l.detail || "";
    quantite.type = prix.type = "number"; quantite.step = prix.step = "0.01"; quantite.min = "0.01"; prix.min = "0"; quantite.inputMode = prix.inputMode = "decimal";
    quantite.value = l.quantite || 1; unite.value = l.unite || ""; prix.value = l.centimes == null ? "" : (Math.abs(l.centimes) / 100).toFixed(2);
    fin.append(el("span", "d-ligne__total num"),
      bouton("btn-suppr", "↑", "Monter la ligne", function () { if (z.previousElementSibling) { z.previousElementSibling.before(z); modifie = true; numeroter(); } }),
      bouton("btn-suppr", "Retirer", "Retirer la ligne", function () { z.remove(); modifie = true; numeroter(); $("d-ajout").focus(); }));
    fin.children[1].dataset.haut = "1";
    z.append(champ("designation", "Désignation", designation, "d-c-nom"), champ("quantite", "Quantité", quantite), champ("unite", "Unité", unite), champ("prix", remise ? "Remise (€)" : "Prix (€)", prix),
      champ("detail", "Détail (facultatif)", detail, "d-c-detail"), fin);
    $("d-lignes").append(z); numeroter(); return designation;
  }

  // ------------------------------------------------------------------ Formulaire
  function typeClient() { document.querySelectorAll(".d-etab").forEach(function (z) { z.hidden = $("c-type").value === "particulier"; }); }
  function abandonner() { return !modifie || confirm("Fermer sans enregistrer les changements de ce devis ?"); }
  /** d : devis à reprendre ; n vide : nouveau devis, vierge ou copié. */
  function ouvrir(d, n) {
    if (!donnees || !abandonner()) return;
    var x = d ? d.donnees : { client: {}, lignes: [{}], conditions: donnees.reglages.conditions };
    numero = n; demande = crypto.randomUUID();
    $("d-titre").textContent = n ? "Devis " + n : d ? "Nouveau devis, copié de " + d.numero : "Nouveau devis";
    CLIENT.forEach(function (c) { $("c-" + c).value = x.client[c] || (c === "type" ? "etablissement" : ""); });
    if (!n) $("c-engagement").value = ""; // propre à chaque commande
    $("d-realisation").value = n && x.realisation || "";
    $("d-objet").value = x.objet || ""; $("d-conditions").value = x.conditions || "";
    $("d-date").value = n ? x.date : donnees.aujourdhui; $("d-validite").value = n ? x.validite : dans30Jours(donnees.aujourdhui);
    $("d-lignes").textContent = ""; x.lignes.forEach(ajouterLigne);
    $("d-etat").textContent = ""; $("erreur").hidden = true; modifie = false; typeClient();
    $("d-fiche").hidden = false; $("d-fiche").scrollIntoView({ block: "start" }); $("d-titre").focus({ preventScroll: true });
  }
  function fermer() { modifie = false; numero = ""; $("d-fiche").hidden = true; }

  $("btn-nouveau").addEventListener("click", function () { ouvrir(null, ""); });
  $("d-fermer").addEventListener("click", function () { if (abandonner()) fermer(); });
  $("c-type").addEventListener("change", typeClient);
  $("btn-ajout").addEventListener("click", function () {
    var seule = lignes()[0], l = seule && lireLigne(seule);
    // La première ligne, encore vide, laisse sa place.
    if (lignes().length === 1 && !l.designation && !l.detail && isNaN(l.centimes)) seule.remove();
    modifie = true; ajouterLigne(modeles[Number($("d-ajout").value)].l).focus();
  });
  $("form-devis").addEventListener("input", function (e) { if (e.target.id !== "d-ajout") modifie = true; e.target.removeAttribute("aria-invalid"); numeroter(); });
  $("d-date").addEventListener("change", function () { if ($("d-date").value) $("d-validite").value = dans30Jours($("d-date").value); });
  $("form-devis").addEventListener("submit", function (e) {
    e.preventDefault();
    var pdf = !!e.submitter && e.submitter.value === "pdf", boutons = document.querySelectorAll(".d-boutons button");
    var client = {}; CLIENT.forEach(function (c) { client[c] = $("c-" + c).value; });
    boutons.forEach(function (b) { b.disabled = true; }); $("d-etat").textContent = "Enregistrement…";
    document.querySelectorAll("#form-devis [aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); });
    appel("/enregistrer", { numero: numero, demande: demande, client: client, objet: $("d-objet").value, realisation: $("d-realisation").value, date: $("d-date").value, validite: $("d-validite").value, lignes: lignes().map(lireLigne), conditions: $("d-conditions").value })
      .then(function (r) {
        numero = r.numero; modifie = false; $("d-titre").textContent = "Devis " + numero;
        if (pdf) location.href = lienPdf(numero);
        return charger().then(function () { $("d-etat").textContent = "Devis " + numero + " enregistré." + (donnees.reglages.adresse ? "" : " Il manque votre adresse professionnelle : remplissez « Mes coordonnées », en bas de la page."); });
      }).catch(function (x) {
        $("d-etat").textContent = x.message;
        var i = x.champ && $(x.champ); if (i) { i.setAttribute("aria-invalid", "true"); i.focus(); }
      }).then(function () { boutons.forEach(function (b) { b.disabled = false; }); });
  });
  $("form-reglages").addEventListener("submit", function (e) {
    e.preventDefault(); $("reglages-etat").textContent = "Enregistrement…";
    appel("/reglages", { adresse: $("r-adresse").value, telephone: $("r-telephone").value, iban: $("r-iban").value, bic: $("r-bic").value, conditions: $("r-conditions").value }).then(function (r) {
      donnees.reglages = r.reglages; $("reglages-etat").textContent = "Enregistré.";
    }).catch(function (x) { $("reglages-etat").textContent = x.message; if (x.champ) $(x.champ).focus(); });
  });
  window.addEventListener("beforeunload", function (e) { if (modifie) e.preventDefault(); });

  charger().then(function () {
    var r = donnees.reglages; $("etat").textContent = "";
    $("r-adresse").value = r.adresse; $("r-telephone").value = r.telephone; $("r-iban").value = r.iban.replace(/(.{4})(?=.)/g, "$1 "); $("r-bic").value = r.bic; $("r-conditions").value = r.conditions;
  }).catch(function (e) { $("etat").textContent = ""; erreur(e); });
})();
