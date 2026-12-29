// Page « Créer un compte établissement » (/compte-etablissement) : l'offre selon le nombre de personnes, puis la demande en deux étapes.
// Le devis et le paiement sont dans Mon compte (ouverture.js) : seul le directeur les voit.
// Les formules, les crédits et les prix viennent du serveur (GET /api/offres) : aucun montant n'est écrit ici.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var n = new Intl.NumberFormat("fr-FR"), offres = [], choix = null, credits = "crédits";
  var voulu = Number(new URLSearchParams(location.search).get("personnes")) || 0;

  function lire(chemin, corps) {
    var o = { credentials: "same-origin" };
    if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
    return fetch(chemin, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.message || "Cela n’a pas fonctionné. Réessayez."); e.statut = r.status; e.champ = j.champ; throw e; }
        return j;
      });
    });
  }
  function el(nom, classe, texte) { var x = document.createElement(nom); if (classe) x.className = classe; if (texte) x.textContent = texte; return x; }
  function euros(v) { return v.toLocaleString("fr-FR", { minimumFractionDigits: v % 1 ? 2 : 0 }) + " €"; }
  function ecrire(attribut, texte) { document.querySelectorAll("[" + attribut + "]").forEach(function (x) { x.textContent = texte; }); }
  function montrer(id) { ["etab-visiteur", "etab-suite", "etab-actif"].forEach(function (i) { $(i).hidden = i !== id; }); }

  function choisir(o) {
    choix = o;
    ecrire("data-personnes", n.format(o.personnes));
    ecrire("data-credits", n.format(o.credits));
    // Le choix est gardé quand la personne passe par la création de son compte.
    var retour = "?retour=" + encodeURIComponent("https://numeduc.fr/compte-etablissement?personnes=" + o.personnes);
    if ($("etab-suite").hidden === false) history.replaceState(null, "", location.pathname + "?personnes=" + o.personnes);
    $("etab-inscription").href = "/inscription" + retour;
    $("etab-connexion").href = "/connexion" + retour;
  }

  function afficherOffres(r) {
    offres = r.offres;
    if (r.nom_credits) { credits = r.nom_credits[1]; ecrire("data-nom-credits", credits); }
    var c = r.creations || {}, base = c.texteduc;
    if (base) {
      $("etab-cout-base").textContent = "1 création = " + base + " " + r.nom_credits[base > 1 ? 1 : 0];
      $("etab-cout-flux").hidden = !c.fluxeduc || c.fluxeduc === base;
      $("etab-cout-flux-n").textContent = c.fluxeduc;
    }
    offres.forEach(function (o, i) {
      var carte = el("label", "etab-formule"), radio = el("input"), nom = el("span"), dotation = el("span");
      radio.type = "radio"; radio.name = "formule"; radio.value = o.personnes;
      nom.append("Jusqu’à ", el("strong", "etab-formule__n", n.format(o.personnes)), " personnes");
      dotation.append(el("strong", "", n.format(o.credits)), " " + credits + " pour l’année");
      carte.append(radio, nom, dotation);
      if (o.prix) carte.append(el("strong", "etab-formule__prix", euros(o.prix) + " par an"));
      radio.addEventListener("change", function () { choisir(o); });
      $("etab-formules").append(carte);
    });
    retenir(voulu);
  }
  /** Coche la formule demandée, sinon la deuxième (la première s'il n'y en a qu'une). */
  function retenir(personnes) {
    var o = offres.find(function (x) { return x.personnes === personnes; }) || offres[1] || offres[0];
    document.querySelector('[name="formule"][value="' + o.personnes + '"]').checked = true;
    choisir(o);
  }

  /* ---------- Formulaire en étapes : /compte-etablissement#etablissement puis #facturation ---------- */
  var form = $("etab-form"), ETAPES = ["etablissement", "facturation"], CLE = "numeduc-ouverture", actif = false, connecte = false;
  // Propres à chaque commande : gardés dans l'onglet jusqu'au paiement (Mon compte), et non dans le compte.
  var COMMANDE = ["engagement", "reference"];
  function saisie(nom) { return form.elements[nom]; }
  function noms() { return Array.from(form.querySelectorAll("input[type=text]")).map(function (i) { return i.name; }).concat("genre", "chorus"); }
  function garder() {
    var v = {};
    noms().forEach(function (n) { v[n] = saisie(n).value; });
    try { sessionStorage.setItem(CLE, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ }
  }
  function remplir(v) { noms().forEach(function (n) { if (v[n] && !saisie(n).value) saisie(n).value = v[n]; }); adapter(); document.dispatchEvent(new Event("numeduc:rempli")); }
  function adapter() {
    form.querySelectorAll("[data-genre]").forEach(function (z) { z.hidden = z.getAttribute("data-genre") !== saisie("genre").value; });
    $("ouv-chorus").hidden = saisie("chorus").value !== "oui";
  }
  function signaler(nom, message) {
    var zone = form.querySelector('[data-champ="' + nom + '"]');
    if (!zone) return false;
    var i = zone.matches("fieldset") ? zone.querySelector("input") : zone.querySelector("input") || zone;
    aller(zone.closest("#ouv-facturation") ? "facturation" : "etablissement", true);
    if (zone.closest("details")) zone.closest("details").open = true;
    if (nom === "service" || nom === "engagement") { saisie("chorus").value = "oui"; adapter(); }
    $("f-" + nom + "-erreur").textContent = message;
    if (i.matches("input")) i.setAttribute("aria-invalid", "true");
    i.focus();
    return true;
  }
  function effacerErreurs() {
    form.querySelectorAll(".ouv-erreur").forEach(function (p) { p.textContent = ""; });
    form.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); });
    $("etab-erreur").textContent = "";
  }
  /** Premier champ à corriger de l'étape. Le serveur vérifie tout de nouveau. */
  function verifier(etape) {
    if (etape === "etablissement" && !saisie("genre").value) return signaler("genre", "Choisissez le type de votre établissement.");
    var vide = Array.from($("ouv-" + etape).querySelectorAll("[data-requis]")).find(function (i) { return !i.value.trim(); });
    if (vide) return signaler(vide.name, "Remplissez ce champ pour continuer.");
    // Problème trouvé par saisie.js ; un champ caché (autre type d'établissement) n'est pas envoyé.
    var faux = Array.from($("ouv-" + etape).querySelectorAll("input[data-saisie]")).find(function (i) { return i.validity.customError && !i.closest("[data-genre][hidden]"); });
    if (faux) return signaler(faux.name, faux.validationMessage);
    if (etape === "facturation" && !saisie("chorus").value) return signaler("chorus", "Répondez par oui ou par non. En cas de doute, demandez à votre comptabilité.");
    return false;
  }
  function aller(etape, sansFocus) {
    var dansForm = connecte && ETAPES.indexOf(etape) >= 0;
    if (dansForm && location.hash !== "#" + etape) history.pushState(null, "", "#" + etape);
    $("etab-offre").hidden = $("ouv-offre-titre").hidden = dansForm;
    form.hidden = $("ouv-titre").hidden = !dansForm;
    if (!dansForm) return;
    $("etab-statut").removeAttribute("data-status"); $("etab-statut").textContent = "";
    ETAPES.forEach(function (e) { $("ouv-" + e).hidden = e !== etape; });
    form.querySelector(".ouv-pas").hidden = actif;
    form.querySelectorAll(".ouv-pas li").forEach(function (li, i) {
      var ici = ETAPES.indexOf(etape) + 1;
      li.className = i < ici ? "fait" : i === ici ? "ici" : "";
      if (i === ici) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      li.firstChild.textContent = i < ici ? "✓" : i + 1;
    });
    if (!sansFocus) { scrollTo(0, 0); $("ouv-" + etape).querySelector("h2").focus({ preventScroll: true }); }
  }
  addEventListener("popstate", function () { aller(location.hash.slice(1)); });
  form.addEventListener("input", function (e) {
    var p = $("f-" + e.target.name + "-erreur");
    if (p) p.textContent = "";
    e.target.removeAttribute("aria-invalid");
    adapter(); garder();
  });

  /* ---------- Le SIRET remplit le nom et l'adresse (src/annuaire.js) ---------- */
  // Ce que la personne a écrit ou corrigé n'est jamais remplacé ; l'adresse se remplit en entier ou pas du tout.
  var GROUPES = [["nom"], ["adresse", "complement", "cp", "ville"], ["uai"], ["finess"]], poses = {}, siretLu = "";
  function poser(fiche) {
    var fait = false;
    GROUPES.forEach(function (g) {
      if (!g.every(function (n) { return !saisie(n).value.trim() || saisie(n).value === poses[n]; })) return;
      g.forEach(function (n) {
        saisie(n).value = poses[n] = (fiche[n] || "").slice(0, saisie(n).maxLength);
        if (!poses[n]) return;
        fait = fait || g !== GROUPES[2] && g !== GROUPES[3];
        saisie(n).removeAttribute("aria-invalid"); $("f-" + n + "-erreur").textContent = "";
      });
    });
    document.dispatchEvent(new Event("numeduc:rempli"));
    garder();
    return fait;
  }
  function chercher() {
    var i = saisie("siret"), siret = i.value.replace(/\D/g, ""), zone = $("f-siret-annuaire");
    if (siret === siretLu) return;
    siretLu = siret; zone.textContent = "";
    if (siret.length !== 14 || i.validity.customError) return;
    zone.textContent = "Recherche de l’établissement…";
    lire("/api/annuaire?siret=" + siret).then(function (f) {
      if (siret !== siretLu) return;
      if (!f.trouve) { zone.textContent = "Ce SIRET n’est pas dans l’annuaire public. Remplissez vous-même le nom et l’adresse."; return; }
      zone.textContent = (f.ferme ? "Attention, cet établissement est indiqué comme fermé. " : "")
        + (poser(f) ? "Informations trouvées dans l’annuaire public. Vérifiez-les : vous pouvez tout modifier." : "Établissement trouvé : " + f.nom + ". Ce que vous avez écrit est gardé.");
    }).catch(function () { if (siret === siretLu) zone.textContent = "La recherche n’a pas marché. Remplissez vous-même le nom et l’adresse."; });
  }
  saisie("siret").addEventListener("input", chercher);

  function facturation() {
    var f = {}, scolaire = saisie("genre").value === "scolaire";
    noms().forEach(function (n) { var v = saisie(n).value.trim(); if (v && n !== "chorus" && COMMANDE.indexOf(n) < 0) f[n] = v; });
    delete f[scolaire ? "finess" : "uai"];
    if (saisie("chorus").value !== "oui") delete f.service;
    return f;
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    effacerErreurs();
    if ($("ouv-facturation").hidden) { if (!verifier("etablissement")) aller("facturation"); return; }
    if (verifier("etablissement") || verifier("facturation")) return;
    var bouton = $("etab-envoyer"), f = facturation();
    if (saisie("chorus").value !== "oui") saisie("engagement").value = "";
    garder();
    bouton.disabled = true;
    lire("/api/compte/etablissement", { nom: f.nom, personnes: choix.personnes, facturation: f }).then(function () { location.assign("/mon-compte"); }).catch(function (x) {
      bouton.disabled = false;
      if (x.statut === 401) { connecte = false; aller(""); montrer("etab-visiteur"); return; }
      if (!x.champ || !signaler(x.champ, x.message)) $("etab-erreur").textContent = x.message;
    });
  });
  // Retour en arrière : la page gardée en mémoire a encore son bouton bloqué.
  addEventListener("pageshow", function (e) { if (e.persisted) $("etab-envoyer").disabled = false; });

  function afficherDemande(d, c) {
    var ancre = location.hash.slice(1); // retenir() réécrit l'adresse de la page
    connecte = true; actif = d.etat === "actif";
    montrer(actif ? "etab-actif" : "etab-suite");
    form.querySelectorAll("[data-hors-actif]").forEach(function (z) { z.hidden = actif; });
    if (actif) $("etab-envoyer").textContent = "Enregistrer";
    if (d.etat === "attente" && d.personnes && !voulu) retenir(d.personnes);
    var brouillon = {};
    try { brouillon = JSON.parse(sessionStorage.getItem(CLE)) || {}; } catch (e) { /* stockage indisponible */ }
    remplir(brouillon);
    remplir(d.facturation || {});
    remplir({ nom: d.nom, directeur: ((c.prenom || "") + " " + (c.nom || "")).trim(), chorus: d.facturation && d.facturation.service ? "oui" : "" });
    // De retour après la création du compte : le pack est déjà choisi.
    var etape = ancre || (voulu && d.etat === "aucun" ? "etablissement" : "");
    if (ETAPES.indexOf(etape) >= 0) return aller(etape, true);
    if (d.etat !== "attente") return;
    var statut = $("etab-statut"), lien = document.createElement("a");
    lien.href = "/mon-compte"; lien.textContent = "Voir où elle en est";
    statut.setAttribute("data-status", "success");
    statut.textContent = "Votre demande est en attente" + (d.nom ? " pour " + d.nom : "") + (d.personnes ? ", jusqu’à " + n.format(d.personnes) + " personnes" : "") + ". Vous pouvez encore la modifier ici. ";
    statut.append(lien);
  }

  // Un enseignant connecté avec le code de son établissement ne voit pas l'offre : elle s'adresse à son directeur.
  Promise.all([lire("/api/offres"), lire("/api/compte").catch(function () { return {}; })]).then(function (lus) {
    var r = lus[0], c = lus[1];
    if (c.poste) { $("etab-collegue").hidden = false; return; }
    if (!r.offres || !r.offres.length) throw new Error();
    afficherOffres(r);
    $("etab-offre").hidden = false;
    if (!c.connecte) return montrer("etab-visiteur");
    $("etab-adresse").textContent = c.email;
    return lire("/api/compte/etablissement").then(function (d) { afficherDemande(d, c); }).catch(function () { montrer("etab-visiteur"); });
  }).catch(function () { $("etab-panne").hidden = false; });
})();
