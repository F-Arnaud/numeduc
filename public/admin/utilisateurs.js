// Page privée /admin/utilisateurs : une ligne par personne (générations par appli, crédits restants), sa fiche,
// l'accès testeur, les réglages des crédits et l'accès aux applis.
// API : /api/testeur/admin (src/testeurs.js) et /api/admin/credits (src/credits-admin.js).
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var APPLIS = [["exoeduc", "ExoEduc"], ["texteduc", "TextEduc"], ["pictoeduc", "PictoEduc"], ["fluxeduc", "FluxEduc"], ["scan", "Scan Manuscrit"]];
  var PRIX = APPLIS.concat([["grammaire", "TextEduc : grammaire, par page de 500 mots"]]);
  var ADMIN = "admin"; // ligne des générations faites avec la session administrateur, sans compte connecté
  var NOMS = {}; APPLIS.forEach(function (a) { NOMS[a[0]] = a[1]; });
  var PROFILS = { apf: "APF", autre: "Autre" };
  var fmtEur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  var credits = null, acces = "", gens = [], choisi = "", demande = crypto.randomUUID();

  // ------------------------------------------------------------------ Outils
  function appel(chemin, corps) {
    var o = { credentials: "same-origin", cache: "no-store" };
    if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
    return fetch(chemin, o).then(function (r) {
      if (r.status === 401) { location.href = "/admin?suite=/admin/utilisateurs"; throw new Error("session terminée"); }
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.erreur || r.status); return j; });
    });
  }
  function apiCredits(chemin, corps) { return appel("/api/admin/credits" + chemin, corps); }
  function apiPersonnes(chemin, corps) { return appel("/api/testeur/admin" + chemin, corps); }
  function el(tag, classe, texte) { var e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function ligne(tbody, valeurs) { var tr = el("tr"); valeurs.forEach(function (v) { tr.appendChild(el("td", "", String(v))); }); tbody.appendChild(tr); }
  function vide(tbody, colonnes, texte) { var td = el("td", "vide", texte); td.colSpan = colonnes; var tr = el("tr"); tr.appendChild(td); tbody.appendChild(tr); }
  function quand(ts) { return new Date(ts).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }); }
  function jour(ts) { return ts ? new Date(ts).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "–"; }
  function signe(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n); }
  function somme(liste, f) { return liste.reduce(function (s, x) { return s + f(x); }, 0); }
  function carte(titre, valeur, detail) { var k = el("div", "kpi"); k.append(el("p", "kpi__titre", titre), el("span", "kpi__valeur", valeur), el("p", "kpi__detail", detail)); return k; }
  function erreur(e) { $("budget-erreur").textContent = "Une erreur est survenue (" + e.message + "). Rechargez la page."; $("budget-erreur").hidden = false; }
  function bouton(classe, texte, action) { var b = el("button", classe, texte); b.type = "button"; b.addEventListener("click", action); return b; }

  // ------------------------------------------------------------------ Une personne = une ligne (compte, testeur et crédits réunis par adresse)
  function reunir(p, c) {
    var parEmail = {};
    function personne(email) { return parEmail[email] || (parEmail[email] = { email: email, nom: "", prenom: "", testeur: null, compte: null, credits: null }); }
    p.testeurs.forEach(function (f) { var x = personne(f.email); x.testeur = f; x.nom = f.nom || ""; x.prenom = f.prenom || ""; });
    p.comptes.forEach(function (f) { var x = personne(f.email); x.compte = f; x.nom = f.nom || x.nom; x.prenom = f.prenom || x.prenom; });
    c.comptes.forEach(function (f) { personne(f.email).credits = f; });
    return Object.keys(parEmail).map(function (k) { return parEmail[k]; }).sort(function (a, b) {
      return estAdmin(b) - estAdmin(a) || compter(b, "total") - compter(a, "total") || nomDe(a).localeCompare(nomDe(b), "fr");
    });
  }
  // Scan Manuscrit ne mesure pas son coût : une personne qui n’a utilisé que lui a un coût inconnu, pas nul.
  function coutInconnu(x, p) { var n = compter(x, p, "scan"); return n > 0 && n === compter(x, p); }
  function estAdmin(x) { return x.email === ADMIN; }
  function nomDe(x) { return estAdmin(x) ? "Admin" : (x.prenom + " " + x.nom).trim() || x.email; }
  function compter(x, periode, appli) { var u = x.credits && x.credits[periode]; return !u ? 0 : appli ? u.applis[appli] || 0 : u.n; }
  function cout(x, periode) { return x.credits ? x.credits[periode].cout : 0; }
  function enAttente(x) { return !!x.testeur && x.testeur.statut !== "confirme"; }
  function depuis(f) { return f.confirme || f.inscrit; }
  function nouveauTesteur(x) { return !!x.testeur && !enAttente(x) && recent(depuis(x.testeur)); }
  function recent(d) { return !!d && Date.now() - new Date(d).getTime() < 7 * 86400000; }
  function precisions(f) {
    if (!f) return "";
    var d = f.ajout === "manuel" ? ["Ajouté à la main", f.precision] : f.profil === "apf" ? [f.metier, f.structure, f.ville]
      : [f.fonction, (f.matieres || []).join(", "), (f.classes || []).join(", "), f.departement ? "dép. " + f.departement : ""];
    return d.filter(Boolean).join(" · ");
  }

  // ------------------------------------------------------------------ Tableau
  // Même règle que formationEnCours (src/acces-testeurs.js).
  function jourParis(t) { return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(t); }
  function enFormation(x) { var f = x.compte && x.compte.formation; return !!f && (!f.jusqu || f.jusqu >= jourParis(new Date())); }
  var APF = "apf.asso.fr";
  function estEtablissement(x) { return !!(x.compte && x.compte.etablissement); }
  function infini() {
    var td = el("td", "num u-fort"), signe = el("span", "", "∞");
    signe.setAttribute("role", "img"); signe.setAttribute("aria-label", "Illimités"); td.append(signe); return td;
  }
  function aZero(x) { return !estAdmin(x) && !enFormation(x) && !!x.credits && !x.credits.solde.reste; }
  function filtrer() {
    var q = $("u-recherche").value.trim().toLowerCase(), f = $("u-filtre").value;
    return gens.filter(function (x) {
      if (f === "compte" && !x.compte || f === "testeur" && !x.testeur || f === "attente" && !enAttente(x) || f === "nouveau" && !nouveauTesteur(x) || f === "formation" && !enFormation(x) || f === "etablissement" && !estEtablissement(x)) return false;
      if (f === "actif" && !compter(x, "total") || f === "zero" && !aZero(x)) return false;
      return !q || [nomDe(x), x.email, precisions(x.testeur)].join(" ").toLowerCase().indexOf(q) >= 0;
    });
  }
  function nombre(n, fort) { return el("td", "num" + (fort ? " u-fort" : n ? "" : " u-zero"), String(n)); }
  function afficherTableau() {
    var tbody = $("u-liste"), periode = $("u-periode").value, liste = filtrer(), nom = credits.reglages.nom[1];
    $("u-nombre").textContent = "(" + (liste.length === gens.length ? gens.length : liste.length + " sur " + gens.length) + ")";
    $("u-h-generations").textContent = periode === "mois" ? "Générations ce mois-ci" : "Générations au total";
    $("u-h-credits").textContent = nom.charAt(0).toUpperCase() + nom.slice(1) + " restants";
    tbody.textContent = ""; $("u-total").textContent = "";
    if (!liste.length) { vide(tbody, APPLIS.length + 5, gens.length ? "Personne ne correspond à la recherche." : "Aucun utilisateur pour l’instant."); return; }
    liste.forEach(function (x) {
      var tr = el("tr", x.email === choisi ? "u-choisi" : ""), th = el("th"); th.scope = "row";
      th.append(el("strong", "", nomDe(x)));
      if (estAdmin(x)) th.append(el("br"), el("span", "u-email", "Session administrateur, sans compte connecté"));
      else if (nomDe(x) !== x.email) th.append(el("br"), el("span", "u-email", x.email));
      th.append(el("br"));
      if (x.compte) th.append(el("span", "badge badge--confirme", "Inscrit"));
      if (x.testeur) th.append(el("span", "badge badge--" + (enAttente(x) ? "en_attente" : "educnat"), enAttente(x) ? "Testeur en attente" : "Testeur"));
      if (enFormation(x)) th.append(el("span", "badge badge--apf", "Formation"));
      if (estEtablissement(x)) th.append(el("span", "badge badge--educnat", "Établissement"));
      tr.appendChild(th);
      APPLIS.forEach(function (a) { tr.appendChild(nombre(compter(x, periode, a[0]))); });
      tr.append(nombre(compter(x, periode), true), el("td", "num", coutInconnu(x, periode) ? "inconnu" : fmtEur.format(cout(x, periode))),
        enFormation(x) ? infini() : el("td", "num u-fort", estAdmin(x) ? "Sans limite" : x.credits ? String(x.credits.solde.reste) : "–"));
      var td = el("td"), b = bouton("admin-lien-btn", "Gérer", function () { ouvrirFiche(x.email); });
      b.setAttribute("aria-label", "Gérer " + nomDe(x)); td.appendChild(b); tr.appendChild(td); tbody.appendChild(tr);
    });
    var tot = el("tr"), t = el("th", "", "Total"); t.scope = "row"; tot.appendChild(t);
    APPLIS.forEach(function (a) { tot.appendChild(el("td", "num", String(somme(liste, function (x) { return compter(x, periode, a[0]); })))); });
    tot.append(el("td", "num", String(somme(liste, function (x) { return compter(x, periode); }))), el("td", "num", fmtEur.format(somme(liste, function (x) { return cout(x, periode); }))), el("td"), el("td"));
    $("u-total").appendChild(tot);
  }
  function afficherResume() {
    var z = $("u-kpis"), personnes = gens.filter(function (x) { return !estAdmin(x); }), attente = personnes.filter(enAttente).length, r = credits.reglages; z.textContent = "";
    var testeurs = personnes.filter(function (x) { return x.testeur; }).length;
    var semaine = personnes.filter(function (x) { return recent((x.compte || x.testeur || {}).inscrit); }).length;
    var nouveaux = personnes.filter(nouveauTesteur).length;
    var zero = personnes.filter(aZero).length;
    z.append(
      carte("Utilisateurs", String(personnes.length), personnes.filter(function (x) { return x.compte; }).length + " avec un compte, " + testeurs + " testeurs" + (attente ? " (dont " + attente + " en attente)" : "") + "."),
      carte("Nouveaux cette semaine", String(semaine), "Inscriptions des 7 derniers jours. " + (nouveaux ? nouveaux + (nouveaux > 1 ? " personnes sont devenues testeurs." : " personne est devenue testeur.") : "Aucun nouveau testeur.")),
      carte("Actifs ce mois-ci", String(personnes.filter(function (x) { return compter(x, "mois"); }).length), somme(gens, function (x) { return compter(x, "mois"); }) + " générations avec l’admin, " + fmtEur.format(somme(gens, function (x) { return cout(x, "mois"); })) + "."),
      carte("Arrivés à zéro", String(zero), r.mode === "bloquer" ? "Leurs générations sont refusées." : "Rien n’est bloqué : simple comptage."));
  }

  // ------------------------------------------------------------------ Fiche d'une personne
  function info(titre, valeur) { var d = el("div"); d.append(el("dt", "", titre), el("dd", "", valeur)); return d; }
  function afficherFiche() {
    var x = gens.filter(function (g) { return g.email === choisi; })[0];
    if (!x) { fermerFiche(); return; }
    var s = x.credits && x.credits.solde, t = x.testeur, z = $("u-fiche-infos"), a = $("u-fiche-actions");
    $("u-fiche-nom").textContent = nomDe(x); z.textContent = ""; a.textContent = "";
    z.append(estAdmin(x) ? info("Compte", "Session administrateur, sans compte connecté") : info("Adresse", x.email));
    if (x.compte) z.append(info("Compte créé le", jour(x.compte.inscrit)), info("Dernière connexion", jour(x.compte.connexion)));
    if (t) {
      z.append(enAttente(x) ? info("Demande de testeur le", jour(t.inscrit) + " (adresse professionnelle pas encore confirmée)") : info("Testeur depuis le", jour(depuis(t))), info("Profil", PROFILS[t.profil] || "Éducation nationale"));
      if (t.emailPro && t.emailPro !== x.email) z.append(info("Adresse professionnelle", t.emailPro));
      if (precisions(t)) z.append(info("Détails", precisions(t)));
    }
    if (estAdmin(x)) z.append(info("Crédits restants", "Sans limite"), info("Crédits utilisés ce mois-ci", String(x.credits.mois.credits)));
    else if (enFormation(x)) z.append(info("Crédits restants", "∞"));
    else if (s) z.append(info("Crédits d’inscription restants", s.reste_gratuits + " sur " + s.gratuits), info("Crédits ajoutés", String(s.offerts)), info("Crédits achetés", String(s.achetes)), info("Crédits utilisés ce mois-ci", String(x.credits.mois.credits)));
    var ajustable = !!s && !estAdmin(x);
    $("form-ajuster").hidden = !ajustable; $("form-ajuster").previousElementSibling.hidden = !ajustable;
    var f = x.compte && x.compte.formation;
    if (f) z.append(info("Formation", "Depuis le " + jour(f.depuis) + (!f.jusqu ? "" : enFormation(x) ? ", jusqu’au " + jour(f.jusqu) : ", terminée le " + jour(f.jusqu))));
    $("form-formation").hidden = !x.compte;
    $("f-valider").textContent = enFormation(x) ? "Changer la date" : "Donner l’accès formation";
    if (f) a.append(bouton("admin-suppr", "Retirer l’accès formation", function () {
      if (confirm("Retirer l’accès formation de " + x.email + " ? Ses crédits seront de nouveau limités.")) regler(false, "");
    }));
    $("bloc-etablissement").hidden = !x.compte;
    $("form-recharge").hidden = $("form-adresses").hidden = $("form-etablissement").parentNode.hidden = !estEtablissement(x);
    if (estEtablissement(x)) {
      var l = x.compte.etablissement.jusqu;
      z.append(info("Abonnement du logiciel", l ? "Payé jusqu’au " + jour(l) + (l < jourParis(new Date()) ? " (terminé)" : "") : "Sans date de fin"));
      if (x.compte.etablissement.personnes) z.append(info("Formule", "Jusqu’à " + x.compte.etablissement.personnes + " personnes"));
      a.append(bouton("admin-suppr", "Retirer le compte établissement", function () {
        if (confirm("Retirer le compte établissement de " + x.email + " ? Tous ses ordinateurs reliés seront coupés.")) reglerEtablissement(false, "");
      }));
    }
    $("form-testeur").hidden = !x.compte || !!t && !enAttente(x);
    if (t) a.append(
      bouton("admin-lien-btn", "Lien d’accès testeur", function () {
        apiPersonnes("/lien", { email: x.email }).then(function (j) { montrerLien($("u-lien"), x.email, nomDe(x), j.lien); }).catch(erreur);
      }),
      bouton("admin-suppr", "Retirer l’accès testeur", function () { supprimer("/supprimer", x, "Retirer l’accès testeur de " + x.email + " ?" + (x.compte ? "" : " Son historique sera effacé ; les crédits gratuits déjà pris restent comptés si la personne revient.")); }));
    if (x.compte) a.append(bouton("admin-suppr", "Supprimer le compte", function () { supprimer("/compte/supprimer", x, "Supprimer le compte de " + x.email + " ?" + (t ? " Son accès testeur sera retiré." : "") + " Son historique sera effacé ; les crédits gratuits déjà pris restent comptés si la personne revient."); }));
  }
  function supprimer(chemin, x, question) {
    if (!confirm(question)) return;
    apiPersonnes(chemin, { email: x.email }).then(function () { return charger(true); }).catch(erreur);
  }
  function ouvrirFiche(email) {
    choisi = email; demande = crypto.randomUUID(); $("form-ajuster").reset(); $("ajuster-etat").textContent = ""; $("form-testeur").reset(); $("testeur-etat").textContent = ""; $("formation-etat").textContent = ""; $("etablissement-etat").textContent = ""; $("u-lien").hidden = true;
    var p = gens.filter(function (g) { return g.email === email; })[0];
    $("f-jusqu").min = jourParis(new Date()); $("f-jusqu").value = p && enFormation(p) ? p.compte.formation.jusqu : "";
    $("e-jusqu").value = p && estEtablissement(p) ? p.compte.etablissement.jusqu || "" : "";
    var fins = p && estEtablissement(p) && p.compte.etablissement.adresses || ["education"];
    $("e-education").checked = fins.indexOf("education") >= 0; $("e-apf").checked = fins.indexOf(APF) >= 0;
    $("e-autres").value = fins.filter(function (f) { return f !== "education" && f !== APF; }).map(function (f) { return "@" + f; }).join(", ");
    $("historique-liste").textContent = "";
    afficherTableau(); afficherFiche(); historique();
    $("u-fiche").hidden = false; $("u-fiche").scrollIntoView({ block: "start" }); $("u-fiche-nom").focus({ preventScroll: true });
  }
  function fermerFiche() { choisi = ""; $("u-fiche").hidden = true; afficherTableau(); }
  function historique() {
    var email = choisi;
    return apiCredits("/historique?email=" + encodeURIComponent(email)).then(function (h) {
      if (email !== choisi) return; // une autre fiche a été ouverte entre-temps
      var tbody = $("historique-liste"); tbody.textContent = "";
      if (!h.mouvements.length) vide(tbody, 4, "Aucun mouvement.");
      h.mouvements.forEach(function (m) {
        var libelle = { ajustement: "", achat: "Achat", remboursement: "Achat remboursé" }[m.type], ajust = libelle !== undefined, effet = m.d_mois + m.d_offerts + m.d_achetes;
        var detail = ajust ? m.note : m.statut === "rendu" ? "Échec : rien n’est compté" : m.statut === "reserve" ? "En cours" : m.appli === "texteduc" && m.type === "generation" && !m.prix ? "Comprise avec les documents" : m.hors_credit && choisi !== ADMIN ? "Dont " + m.hors_credit + " au-delà du solde" : "";
        ligne(tbody, [quand(m.ts), ajust ? libelle || (effet >= 0 ? "Ajout" : "Retrait") : (NOMS[m.appli] || m.appli) + (m.type === "document" ? " : document" : m.type === "option" ? " : grammaire" : "") + (/-app$/.test(m.cle) ? " (appli)" : ""), ajust ? signe(effet) : m.statut === "rendu" || !m.prix ? "0" : signe(-m.prix), detail]);
      });
    }).catch(erreur);
  }
  // Affiche un lien d'accès à copier et transmettre soi-même.
  function montrerLien(cible, email, nom, lien) {
    cible.textContent = "";
    var champ = el("input", "admin-lien__champ"); champ.type = "text"; champ.readOnly = true; champ.value = lien; champ.setAttribute("aria-label", "Lien d’accès de " + nom);
    var b = bouton("btn admin-lien__copier", "Copier le lien", function () {
      champ.select();
      (navigator.clipboard ? navigator.clipboard.writeText(lien) : Promise.reject()).catch(function () { document.execCommand("copy"); }).then(function () { b.textContent = "Copié ✓"; });
    });
    var mail = el("a", "admin-lien__mail", "Ouvrir un mail prêt à envoyer");
    mail.href = "mailto:" + encodeURIComponent(email) + "?subject=" + encodeURIComponent("NumEduc – votre accès testeur") + "&body=" + encodeURIComponent("Bonjour,\n\nVoici votre lien d’accès testeur aux applications NumEduc (valable 48 heures) :\n" + lien + "\n\nNumEduc – https://numeduc.fr");
    cible.append(el("p", "", "Lien d’accès de " + nom + " (valable 48 h, à lui envoyer vous-même) :"), champ, b, mail); cible.hidden = false;
  }

  // ------------------------------------------------------------------ Crédits : réglages et derniers ajustements
  function afficherReglages(r) {
    $("r-inscription").value = r.inscription; $("r-nom-un").value = r.nom[0]; $("r-nom-plusieurs").value = r.nom[1];
    $("r-prix").textContent = "";
    PRIX.forEach(function (a) {
      var d = el("div", "ne-form__field"), l = el("label", "", a[1]), i = el("input");
      l.htmlFor = i.id = "r-prix-" + a[0]; i.type = "number"; i.min = 0; i.max = 1000; i.step = 1; i.required = true; i.value = r.prix[a[0]];
      d.append(l, i); $("r-prix").appendChild(d);
    });
    document.querySelectorAll("input[name=mode]").forEach(function (i) { i.checked = i.value === r.mode; });
  }
  function afficherAjustements() {
    var tbody = $("ajustements-liste"); tbody.textContent = "";
    if (!credits.ajustements.length) vide(tbody, 4, "Aucun ajout ni retrait pour l’instant.");
    credits.ajustements.forEach(function (a) { ligne(tbody, [quand(a.ts), a.compte, signe(a.quantite), a.note]); });
  }

  // ------------------------------------------------------------------ Accès aux applis
  function afficherAcces(v) {
    acces = v;
    document.querySelectorAll("input[name=acces]").forEach(function (i) { i.checked = i.value === v; });
    $("admin-acces-etat").textContent = v === "testeurs" ? "Actuellement : accès réservé aux testeurs." : v === "inscrits" ? "Actuellement : compte obligatoire." : "Actuellement : accès à tous.";
  }

  // Les réglages en cours de saisie ne sont pas écrasés par une actualisation.
  function afficherOffres(offres) {
    var n = new Intl.NumberFormat("fr-FR"), euros = function (v) { return v.toLocaleString("fr-FR", { minimumFractionDigits: v % 1 ? 2 : 0 }) + " €"; };
    [["e-annee", function (o) { return "Jusqu’à " + o.personnes + " personnes : " + euros(o.prix) + " par an, " + n.format(o.credits) + " crédits compris"; }],
      ["e-recharge", function (o) { return n.format(o.credits) + " crédits : " + euros(o.recharge); }]].forEach(function (l) {
      var garde = Math.max(0, $(l[0]).selectedIndex); $(l[0]).textContent = "";
      offres.forEach(function (o) { $(l[0]).append(el("option", "", l[1](o))); });
      $(l[0]).selectedIndex = Math.min(garde, offres.length - 1);
    });
  }
  function afficherPrix(offres, packs) {
    remplirTableau("offres-liste", offres, [["personnes", "Nombre de personnes", 1], ["prix", "Prix par an", 0.01], ["credits", "Crédits compris", 1], ["recharge", "Prix de la recharge", 0.01]],
      function (o) { return "formule jusqu’à " + o.personnes; });
    remplirTableau("packs-liste", packs.map(function (p) { return { credits: p.credits, prix: p.centimes / 100 }; }), [["credits", "Crédits", 1], ["prix", "Prix", 0.01, 0.5]],
      function (p, i) { return "pack " + (i + 1); });
  }
  function remplirTableau(id, lignes, colonnes, quoi) {
    $(id).textContent = "";
    lignes.forEach(function (o, rang) {
      var tr = el("tr");
      colonnes.forEach(function (c) {
        var i = el("input"), td = el("td"); i.type = "number"; i.min = c[3] || 1; i.step = c[2]; i.required = true; i.name = c[0]; i.value = o[c[0]];
        i.setAttribute("aria-label", c[1] + ", " + quoi(o, rang)); td.append(i); tr.append(td);
      });
      $(id).append(tr);
    });
  }
  function charger(garderReglages) {
    return Promise.all([apiPersonnes(""), apiCredits("")]).then(function (r) {
      credits = r[1]; gens = reunir(r[0], credits); $("budget-erreur").hidden = true;
      if (!garderReglages) { afficherReglages(credits.reglages); afficherPrix(credits.offres, credits.packs); }
      afficherOffres(credits.offres); afficherAcces(r[0].acces); afficherResume(); afficherTableau(); afficherAjustements();
      if (choisi) { afficherFiche(); if (choisi) historique(); }
      $("etat-actualise").textContent = "Données à jour à " + new Date().toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" }) + ".";
    }).catch(erreur);
  }

  // ------------------------------------------------------------------ Actions
  function changerVue() {
    var v = location.hash.slice(1); if (!v || !$("vue-" + v)) v = "tableau";
    document.querySelectorAll(".u-vue").forEach(function (z) { z.hidden = z.id !== "vue-" + v; });
    document.querySelectorAll("#u-onglets a").forEach(function (a) { if (a.hash === "#" + v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  }
  window.addEventListener("hashchange", changerVue);
  APPLIS.forEach(function (a) { var th = el("th", "u-app", a[1]); th.scope = "col"; th.style.setProperty("--a-c", "var(--a-" + a[0] + ")"); $("u-h-applis").appendChild(th); });
  (function () { var th = el("th", "", "Total"); th.scope = "col"; $("u-h-applis").appendChild(th); })();
  ["u-recherche", "u-filtre", "u-periode"].forEach(function (id) { $(id).addEventListener("input", function () { if (credits) afficherTableau(); }); });
  $("u-fermer").addEventListener("click", fermerFiche);
  $("btn-actualiser").addEventListener("click", function () { charger(true); });

  $("form-ajuster").addEventListener("submit", function (e) {
    e.preventDefault();
    var email = choisi, voulu = Number($("a-quantite").value), sens = Number($("a-sens").value);
    $("a-valider").disabled = true; $("ajuster-etat").textContent = "Enregistrement…";
    apiCredits("/ajuster", { email: email, quantite: sens * voulu, note: $("a-note").value.trim(), demande: demande }).then(function (j) {
      var n = Math.abs(j.applique);
      if (email === choisi) {
        demande = crypto.randomUUID(); $("a-quantite").value = ""; $("a-note").value = "";
        $("ajuster-etat").textContent = n + (sens > 0 ? " ajouté(s)" : " retiré(s)") + (n < voulu ? " : il n’en restait pas plus." : ".");
      }
      return charger(true);
    }).catch(function (x) { $("ajuster-etat").textContent = "Pas de confirmation (" + x.message + ") : cliquez encore, rien ne sera compté deux fois."; })
      .then(function () { $("a-valider").disabled = false; });
  });
  // Une autre quantité = une autre demande.
  ["a-sens", "a-quantite"].forEach(function (id) { $(id).addEventListener("change", function () { demande = crypto.randomUUID(); }); });

  $("form-reglages").addEventListener("submit", function (e) {
    e.preventDefault();
    var prix = {}, mode = document.querySelector("input[name=mode]:checked").value;
    PRIX.forEach(function (a) { prix[a[0]] = Number($("r-prix-" + a[0]).value); });
    if (mode === "bloquer" && credits && credits.reglages.mode !== "bloquer" && !confirm("Bloquer les utilisateurs qui n’ont plus de crédits ? L’effet est immédiat.")) return;
    $("reglages-etat").textContent = "Enregistrement…";
    apiCredits("/reglages", { mode: mode, inscription: Number($("r-inscription").value), prix: prix, nom: [$("r-nom-un").value.trim(), $("r-nom-plusieurs").value.trim()] })
      .then(function () { return charger(); }).then(function () { $("reglages-etat").textContent = "Enregistré."; })
      .catch(function (x) { $("reglages-etat").textContent = "Rien n’est enregistré (" + x.message + ")."; });
  });

  function regler(actif, jusqu) {
    var email = choisi, etat = $("formation-etat"); etat.textContent = "Enregistrement…";
    apiPersonnes("/formation", { email: email, actif: actif, jusqu: jusqu }).then(function () {
      if (email === choisi) etat.textContent = actif ? "C’est fait : accès formation " + (jusqu ? "jusqu’au " + jour(jusqu) : "sans date de fin") + ". Effet en une minute environ." : "L’accès formation est retiré. Effet en une minute environ.";
      return charger(true);
    }).catch(function (x) { if (email === choisi) etat.textContent = x.message === "date" ? "Choisissez une date à venir." : "Rien n’est enregistré (" + x.message + ")."; });
  }
  function paiement(genre, champ) {
    return function (e) {
      e.preventDefault();
      var email = choisi, etat = $("etablissement-etat"), liste = $(champ), offre = credits.offres[liste.selectedIndex];
      if (!confirm("Enregistrer ce paiement pour " + email + " ?\n\n" + liste.selectedOptions[0].textContent)) return;
      etat.textContent = "Enregistrement…";
      apiCredits("/paiement", { email: email, genre: genre, personnes: offre.personnes, demande: demande }).then(function (r) {
        demande = crypto.randomUUID();
        if (email === choisi) {
          etat.textContent = r.credits + " crédits ajoutés." + (genre === "annee" ? " Abonnement payé jusqu’au " + jour(r.etablissement.jusqu) + ". Le directeur crée les codes de ses utilisateurs sur numeduc.fr/mon-compte." : "");
          $("e-jusqu").value = r.etablissement.jusqu || "";
        }
        return charger(true);
      }).catch(function (x) { if (email === choisi) etat.textContent = "Échec (" + x.message + "). Vous pouvez réessayer : rien ne sera compté deux fois."; });
    };
  }
  $("form-annee").addEventListener("submit", paiement("annee", "e-annee"));
  $("form-recharge").addEventListener("submit", paiement("recharge", "e-recharge"));
  function lireTableau(id) {
    return Array.from($(id).rows).map(function (tr) {
      var o = {}; tr.querySelectorAll("input").forEach(function (i) { o[i.name] = Number(i.value); }); return o;
    });
  }
  function enregistrerPrix(nom, corps) {
    $("form-" + nom).addEventListener("submit", function (e) {
      e.preventDefault();
      $(nom + "-etat").textContent = "Enregistrement…";
      apiCredits("/" + nom, corps()).then(function () { return charger(true); }).then(function () { $(nom + "-etat").textContent = "Enregistré."; })
        .catch(function (x) { $(nom + "-etat").textContent = "Rien n’est enregistré (" + x.message + ")."; });
    });
  }
  enregistrerPrix("offres", function () { return { offres: lireTableau("offres-liste") }; });
  enregistrerPrix("packs", function () {
    return { packs: lireTableau("packs-liste").map(function (p, i) { return { id: credits.packs[i].id, credits: p.credits, centimes: Math.round(p.prix * 100) }; }) };
  });

  function reglerEtablissement(actif, jusqu) {
    var email = choisi, etat = $("etablissement-etat"); etat.textContent = "Enregistrement…";
    apiPersonnes("/etablissement", { email: email, actif: actif, jusqu: jusqu }).then(function () {
      if (email === choisi) etat.textContent = actif ? "C’est fait : abonnement " + (jusqu ? "payé jusqu’au " + jour(jusqu) : "sans date de fin") + "." : "C’est retiré. Effet en une minute environ.";
      return charger(true);
    }).catch(function (x) { if (email === choisi) etat.textContent = "Rien n’est enregistré (" + x.message + ")."; });
  }
  $("form-adresses").addEventListener("submit", function (e) {
    e.preventDefault();
    var email = choisi, etat = $("etablissement-etat"), fins = $("e-autres").value.split(/[\s,;]+/).filter(Boolean);
    if ($("e-apf").checked) fins.unshift(APF);
    if ($("e-education").checked) fins.unshift("education");
    etat.textContent = "Enregistrement…";
    apiPersonnes("/etablissement/adresses", { email: email, adresses: fins }).then(function () {
      if (email === choisi) etat.textContent = "Adresses enregistrées. Effet en une minute environ.";
      return charger(true);
    }).catch(function (x) { if (email === choisi) etat.textContent = x.message === "adresses" ? "Rien n’est enregistré : cochez au moins un choix, ou écrivez une fin d’adresse comme @exemple.fr" : "Rien n’est enregistré (" + x.message + ")."; });
  });
  $("form-etablissement").addEventListener("submit", function (e) { e.preventDefault(); reglerEtablissement(true, $("e-jusqu").value); });
  $("form-formation").addEventListener("submit", function (e) { e.preventDefault(); regler(true, $("f-jusqu").value); });

  $("form-testeur").addEventListener("submit", function (e) {
    e.preventDefault();
    var email = choisi, etat = $("testeur-etat"); etat.textContent = "Enregistrement…";
    apiPersonnes("/ajouter", { email: email, precision: $("t-precision").value.trim(), envoyer: $("t-prevenir").checked }).then(function (j) {
      if (email === choisi) etat.textContent = "C’est fait : cette personne est testeur." + (j.mail === "ok" ? " Un mail la prévient." : j.mail === "echec" ? " Le mail n’a pas pu partir : prévenez-la vous-même." : "");
      return charger(true);
    }).catch(function (x) {
      if (email === choisi) etat.textContent = x.message === "sans_compte" ? "Cette personne n’a pas de compte : elle doit d’abord s’inscrire." : "Accès testeur non donné (" + x.message + ").";
    });
  });

  document.querySelectorAll("input[name=acces]").forEach(function (i) {
    i.addEventListener("change", function () {
      var avant = acces; $("admin-acces-etat").textContent = "Enregistrement…";
      apiPersonnes("/acces", { acces: i.value })
        .then(function (j) { afficherAcces(j.acces); $("admin-acces-etat").textContent += " (enregistré, effectif en une minute environ)"; })
        .catch(function (x) { afficherAcces(avant); erreur(x); });
    });
  });

  $("u-export").addEventListener("click", function () {
    if (!credits) return;
    var fiche = ["fonction", "matieres", "classes", "departement", "structure", "ville", "metier", "precision"];
    var cols = ["nom", "prenom", "email", "compte_cree", "derniere_connexion", "testeur", "testeur_inscrit", "formation", "profil"].concat(fiche, APPLIS.map(function (a) { return "generations_" + a[0]; }), ["generations_total", "generations_mois", "cout_total_eur", "credits_restants"]);
    var esc = function (v) { v = Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var lignes = filtrer().map(function (x) {
      var t = x.testeur || {}, c = x.compte || {};
      return [estAdmin(x) ? "Admin" : x.nom, x.prenom, estAdmin(x) ? "" : x.email, c.inscrit, c.connexion, t.statut, t.inscrit, enFormation(x) ? c.formation.jusqu || "sans fin" : "", t.profil].concat(fiche.map(function (k) { return t[k]; }), APPLIS.map(function (a) { return compter(x, "total", a[0]); }),
        [compter(x, "total"), compter(x, "mois"), coutInconnu(x, "total") ? "inconnu" : cout(x, "total").toFixed(2).replace(".", ","), enFormation(x) ? "illimité" : estAdmin(x) ? "sans limite" : x.credits ? x.credits.solde.reste : ""]).map(esc).join(";");
    });
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + [cols.join(";")].concat(lignes).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "utilisateurs-numeduc-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  // Mise à jour toute seule au retour sur la page, puis chaque minute. Le tableau est réécrit : on garde le bouton choisi.
  var enCours = false;
  function relire() {
    var a = document.activeElement;
    if (document.hidden || enCours || (a && a.closest("#u-fiche-actions"))) return;
    var nom = a && a.closest("#u-liste") && a.getAttribute("aria-label");
    enCours = true;
    charger(true).then(function () {
      enCours = false;
      if (nom && document.activeElement === document.body) Array.from(document.querySelectorAll("#u-liste button")).some(function (b) { return b.getAttribute("aria-label") === nom && (b.focus({ preventScroll: true }), true); });
    });
  }
  window.addEventListener("focus", relire);
  document.addEventListener("visibilitychange", relire);
  setInterval(relire, 60000);

  changerVue();
  charger();
})();
