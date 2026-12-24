// Tableau de bord « Budget & suivi temps réel » (numeduc.fr/admin/budget, privé).
// Lit et écrit par /api/admin/budget/… avec la session administrateur (cookie numeduc_admin).
(function () {
  "use strict";

  var API = "/api/admin/budget";
  var RAFRAICHISSEMENT = 60 * 1000; // relecture automatique toutes les minutes (onglet visible)
  var FUSEAU = "Europe/Paris";
  var PROJETS_GEMINI = ["Projet Gemininumeduc-pictos", "pictoeduc-web", "pictoeduc-app", "Scan Manuscrit"];
  // Seul NumEduc compte : les autres projets du même compte (vivideotheque, BabelMedia…) sont écartés.
  var PROJETS_NUMEDUC = /numeduc|pictoeduc|exoeduc|fluxeduc|texteduc|numadapt|scan[- ]?manuscrit|scanmanuscrit/i;
  function estNumEduc(r) {
    if (r.source === "gemini" || r.source === "google_cloud" || r.source === "firebase") return PROJETS_NUMEDUC.test(r.projet || "");
    if (r.source === "mistral") return !r.projet || PROJETS_NUMEDUC.test(r.projet);
    return true;
  }
  var PROJETS_MISTRAL = ["exoeduc-web", "exoeduc-app", "numadapt-web", "numadapt-app", "scanmanuscrit-web", "scanmanuscrit-app",
    "fluxeduc-web", "fluxeduc-via-exoeduc", "fluxeduc-via-texteduc", "fluxeduc-via-scan"];
  // FluxEduc consomme de deux façons, comptées et affichées séparément, sans doublon chez l'appli appelée :
  // directement (leçon, suggestion) et par les services d'autres applis (exercices ExoEduc, mots-clés TextEduc, photos Scan).
  var LIBELLES_CLES = {
    "fluxeduc-web": "FluxEduc direct (leçon, suggestion)", "fluxeduc-via-exoeduc": "FluxEduc via ExoEduc (exercices des fiches)",
    "fluxeduc-via-texteduc": "FluxEduc via TextEduc (mots-clés)", "fluxeduc-via-scan": "FluxEduc via Scan Manuscrit (photos, 1 page chacune)"
  };
  var SOURCES = { mistral: "Mistral", gemini: "Gemini", cloudflare: "Cloudflare", firebase: "Firebase", google_cloud: "Google Cloud", autre: "Autre" };
  var COULEURS = { mistral: "var(--s-mistral)", gemini: "var(--s-gemini)", autre: "var(--s-autre)" };
  // Quatre familles du coût du projet (palette catégorielle validée, ordre fixe).
  var FAMILLES = [
    { cle: "creation", nom: "Création", couleur: "var(--f-creation)" },
    { cle: "abos", nom: "Abonnements", couleur: "var(--f-abos)" },
    { cle: "ponct", nom: "Ponctuels", couleur: "var(--f-ponct)" },
    { cle: "google", nom: "API Google", couleur: "var(--f-google)" }
  ];
  // Applis comptées (clé COMPTEUR_CLE des Workers → appli et version), couleurs de la charte NumEduc.
  var APPLIS_GEN = [
    { cle: "exoeduc", nom: "ExoEduc", couleur: "var(--a-exoeduc)", web: "exoeduc-web", app: "exoeduc-app" },
    { cle: "texteduc", nom: "TextEduc", couleur: "var(--a-texteduc)", web: "numadapt-web", app: "numadapt-app" },
    { cle: "pictoeduc", nom: "PictoEduc", couleur: "var(--a-pictoeduc)", web: "pictoeduc-web", app: "pictoeduc-app" },
    { cle: "fluxeduc", nom: "FluxEduc", couleur: "var(--a-fluxeduc)", web: "fluxeduc-web", app: "fluxeduc-app" },
    { cle: "scan", nom: "Scan Manuscrit", couleur: "var(--a-scan)", web: "scanmanuscrit-web", app: "scanmanuscrit-app" }
  ];
  var CATEGORIES_PONCT = [["recharge_api", "Recharge d’API"], ["achat", "Achat"], ["service", "Service"], ["autre", "Autre"]];

  // Scénarios du simulateur (montants mensuels en €, calibrés avec Arnaud le 21/12/2026).
  var SCENARIOS = {
    lancement: { mistral: 15, gemini: 6, firebase: 1, cf: false, gh: false, mail: false, applis: 2 },
    production: { mistral: 35, gemini: 15, firebase: 5, cf: true, gh: false, mail: false, applis: 3 },
    croissance: { mistral: 90, gemini: 45, firebase: 20, cf: true, gh: true, mail: false, applis: 4 }
  };
  var NOMS_SCENARIOS = { lancement: "Lancement", production: "Production", croissance: "Croissance" };
  var PACK_PRO_USD = 25;
  // Lignes du tableau des services que le simulateur remplace par ses propres réglages.
  var CLES_SIMU = { cloudflare_paid: "cf", github_pro: "gh", mail_pro: "mail", firebase: "firebase" };

  var etat = { d: null, simu: null, chargement: false };
  var $ = function (id) { return document.getElementById(id); };

  // ---------------------------------------------------------------- Outils
  var fmtEur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  var fmtEur0 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  var fmtNb = new Intl.NumberFormat("fr-FR");
  function eur(v) { return v === null || v === undefined || isNaN(v) ? "–" : fmtEur.format(v); }
  function nb(v) { return v === null || v === undefined ? "–" : fmtNb.format(v); }
  function dateHeure(iso) {
    return iso ? new Date(iso).toLocaleString("fr-FR", { timeZone: FUSEAU, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "–";
  }
  function moisParis(d) {
    var p = new Intl.DateTimeFormat("fr-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit" }).format(d || new Date());
    return p.slice(0, 7);
  }
  function jourParis(iso) {
    return new Intl.DateTimeFormat("fr-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  }
  function nomMois(periode, court) {
    var p = periode.split("-");
    return new Date(Date.UTC(+p[0], +p[1] - 1, 15)).toLocaleDateString("fr-FR", { month: court ? "short" : "long", year: court ? "2-digit" : "numeric", timeZone: "UTC" });
  }
  function el(tag, attrs, enfants) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "texte") e.textContent = attrs[k];
      else if (k === "classe") e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    (enfants || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function vider(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }
  function nombre(v) { var n = parseFloat(String(v).replace(",", ".")); return isNaN(n) ? 0 : n; }

  function api(chemin, corps) {
    var o = { credentials: "same-origin", headers: {} };
    if (corps !== undefined) { o.method = "POST"; o.headers["Content-Type"] = "application/json"; o.body = JSON.stringify(corps); }
    return fetch(API + chemin, o).then(function (r) {
      if (r.status === 401) { location.href = "/admin?suite=/admin/budget"; throw new Error("Session expirée"); }
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.erreur || ("Erreur " + r.status)); return j; });
    });
  }
  function erreur(t) { var e = $("budget-erreur"); e.textContent = t || ""; e.hidden = !t; }

  // ---------------------------------------------------------------- Calculs
  function taux() { return nombre(etat.d.reglages.taux_usd_eur) || 0.85; }
  function enEur(montant, devise) { return devise === "USD" ? montant * taux() : montant; }
  function totalFrais(f) { return enEur(nombre(f.montant), f.devise) * (f.quantite == null ? 1 : f.quantite); }
  function mensuelService(s) { return s.actif ? enEur(nombre(s.montant), s.devise) / (s.periodicite === "an" ? 12 : 1) : 0; }
  function estPackTest(f) { return /testers community/i.test(f.fournisseur || "") || /^pack de tests/i.test(f.libelle || ""); }

  // Dernier relevé de chaque (source, projet) pour une période : le cumul le plus récent fait foi.
  function derniersParProjet(periode, jusqua) {
    var vus = {}, out = [];
    etat.d.releves.forEach(function (r) { // triés du plus récent au plus ancien
      if (r.periode !== periode || r.cout_eur === null) return;
      if (jusqua && r.ts > jusqua) return;
      var k = r.source + "|" + r.projet + "|" + (r.origine === "compteur" ? "c" : "r");
      if (!vus[k]) { vus[k] = true; out.push(r); }
    });
    return out;
  }
  // Somme par source. Un relevé global (sans projet, ex. la console Mistral) et des relevés par clé
  // (compteur des applis) se recouvrent : pour une même source, le plus élevé des deux fait foi.
  function sommeParSource(liste) {
    // Par projet, le compteur des applis et la facture (ou un relevé) se recouvrent aussi : le plus élevé.
    var g = {}, p = {}, parProjet = {};
    liste.forEach(function (r) {
      var src = r.source === "mistral" || r.source === "gemini" ? r.source : "autre";
      if (!r.projet) { g[src] = (g[src] || 0) + (r.cout_eur || 0); return; } // console Mistral : le compte ne sert qu'à NumEduc (Arnaud, 21/12)
      var k = src + "|" + r.projet;
      parProjet[k] = Math.max(parProjet[k] || 0, r.cout_eur || 0);
    });
    Object.keys(parProjet).forEach(function (k) { var src = k.split("|")[0]; p[src] = (p[src] || 0) + parProjet[k]; });
    var s = { mistral: 0, gemini: 0, autre: 0 };
    Object.keys(s).forEach(function (k) { s[k] = k === "autre" ? (g[k] || 0) + (p[k] || 0) : Math.max(g[k] || 0, p[k] || 0); });
    return s;
  }

  // ---------------------------------------------------------------- Compteur des applis -> relevés
  function lirePrix(cle) { try { return JSON.parse(etat.d.reglages[cle] || "{}"); } catch (e) { return {}; } }
  function prixMistral() { return { mistral: lirePrix("prix_mistral"), gemini: lirePrix("prix_gemini") }; }
  function coutConso(l, tous) {
    var prix = tous[l.source] || {};
    var p = prix[l.modele] || prix["*"] || {};
    var usd = (l.tokens_entree / 1e6) * (p.entree || 0) + (l.tokens_sortie / 1e6) * (p.sortie || 0) + (l.unites / 1000) * (p.pages || 0);
    return usd * taux();
  }
  // Transforme les lignes du compteur (une par jour, clé et modèle) en relevés cumulés du mois, un par jour.
  function relevesCompteur(d) {
    var prix = prixMistral(), parCle = {};
    (d.conso || []).forEach(function (l) {
      var k = l.jour.slice(0, 7) + "|" + l.source + "|" + l.projet;
      (parCle[k] = parCle[k] || []).push(l);
    });
    var out = [], aujourdhui = jourParis(d.maintenant);
    Object.keys(parCle).forEach(function (k) {
      var lignes = parCle[k].sort(function (a, b) { return a.jour < b.jour ? -1 : 1; });
      var cumul = { cout: 0, requetes: 0, te: 0, ts: 0, modeles: {} }, jours = {};
      lignes.forEach(function (l) {
        var c = coutConso(l, prix);
        cumul.cout += c; cumul.requetes += l.requetes; cumul.te += l.tokens_entree; cumul.ts += l.tokens_sortie;
        var m = cumul.modeles[l.modele] || (cumul.modeles[l.modele] = { requetes: 0, cout_eur: 0 });
        m.requetes += l.requetes; m.cout_eur += c;
        jours[l.jour] = { cout: cumul.cout, requetes: cumul.requetes, te: cumul.te, ts: cumul.ts, modeles: JSON.parse(JSON.stringify(cumul.modeles)), maj: l.maj };
      });
      Object.keys(jours).forEach(function (j) {
        var v = jours[j], kk = k.split("|");
        out.push({ id: null, ts: j === aujourdhui && v.maj ? v.maj : j + "T21:59:00Z", periode: kk[0], source: kk[1], projet: kk[2],
          cout_eur: Math.round(v.cout * 10000) / 10000, requetes: v.requetes, tokens_entree: v.te, tokens_sortie: v.ts,
          credits_restants: null, modeles: v.modeles, origine: "compteur" });
      });
    });
    return out;
  }
  // Solde Mistral estimé : dernier solde saisi, moins les dépenses comptées par les applis depuis,
  // plus la recharge automatique (+ montant réglé) chaque fois que le solde passe sous le seuil.
  // Désactivé le 23/12/2026 (Arnaud : sans information, « inconnu » ou 0, jamais un chiffre supposé) : on affiche
  // le dernier solde réellement relevé dans la console Mistral, avec sa date.
  function soldeEstime(cr) {
    return null;
    /* eslint-disable no-unreachable */
    if (!cr) return null;
    var r = etat.d.reglages, prix = prixMistral(), depuis = jourParis(cr.ts), parJour = {};
    (etat.d.conso || []).forEach(function (l) { if (l.source === "mistral" && l.jour > depuis) parJour[l.jour] = (parJour[l.jour] || 0) + coutConso(l, prix); });
    var jours = Object.keys(parJour).sort();
    if (!jours.length) return null;
    var seuil = nombre(r.seuil_recharge), montant = nombre(r.recharge_montant) || 10, auto = r.recharge_auto !== "non";
    var solde = cr.credits_restants, dep = 0, recharges = 0;
    jours.forEach(function (j) {
      solde -= parJour[j]; dep += parJour[j];
      while (auto && montant > 0 && solde < seuil && recharges < 50) { solde += montant; recharges++; }
    });
    return { valeur: solde, depense: dep, recharges: recharges };
  }

  // Écart entre le compteur des applis et la facture Google (même projet, même mois). Comparé seulement
  // quand le compteur couvre le mois depuis le 1er, au jour précédant la lecture de la facture (retard de Google).
  function ecartsGoogle(c) {
    var out = [], factures = {};
    etat.d.releves.forEach(function (r) {
      if (r.origine === "facturation" && r.periode === c.periode && r.source === "gemini" && !factures[r.projet]) factures[r.projet] = r;
    });
    Object.keys(factures).forEach(function (projet) {
      var f = factures[projet], lignes = (etat.d.conso || []).filter(function (l) { return l.source === "gemini" && l.projet === projet && l.jour.slice(0, 7) === c.periode; });
      if (!lignes.length || lignes.reduce(function (m, l) { return l.jour < m ? l.jour : m; }, "9") > c.periode + "-01") return;
      var veille = new Date(new Date(jourParis(f.ts) + "T12:00:00Z").getTime() - 86400000).toISOString().slice(0, 10);
      var prix = prixMistral(), compte = 0;
      lignes.forEach(function (l) { if (l.jour <= veille) compte += coutConso(l, prix); });
      var ecart = Math.abs(compte - f.cout_eur);
      if (ecart > 0.1 && ecart > 0.15 * Math.max(compte, f.cout_eur)) out.push({ projet: projet, compte: compte, facture: f.cout_eur, jour: veille });
    });
    return out;
  }

  function dernierCredit() {
    for (var i = 0; i < etat.d.releves.length; i++) {
      var r = etat.d.releves[i];
      if (r.source === "mistral" && r.credits_restants !== null) return r;
    }
    return null;
  }

  function calculs() {
    var d = etat.d, maintenant = new Date(d.maintenant);
    var periode = moisParis(maintenant);
    var frais = { total: 0, paye: 0, prevoir: 0, horsPacks: 0, packs: 0 };
    d.frais.forEach(function (f) {
      var t = totalFrais(f);
      frais.total += t;
      if (f.statut === "paye") frais.paye += t; else frais.prevoir += t;
      if (estPackTest(f)) frais.packs += f.quantite || 0; else frais.horsPacks += t;
    });
    var infra = 0;
    d.services.forEach(function (s) { infra += mensuelService(s); });
    var derniers = derniersParProjet(periode);
    var api = sommeParSource(derniers);
    var apiTotal = api.mistral + api.gemini + api.autre;
    var p = periode.split("-");
    var joursMois = new Date(Date.UTC(+p[0], +p[1], 0)).getUTCDate();
    var jourParisNum = +jourParis(maintenant.toISOString()).slice(8, 10);
    var heure = +new Intl.DateTimeFormat("en-GB", { timeZone: FUSEAU, hour: "2-digit", hourCycle: "h23" }).formatToParts(maintenant)
      .filter(function (x) { return x.type === "hour"; })[0].value;
    var ecoule = Math.max(1, (jourParisNum - 1) + heure / 24);
    var apiProjete = apiTotal / ecoule * joursMois;
    var projSource = { mistral: api.mistral / ecoule * joursMois, gemini: api.gemini / ecoule * joursMois };
    // Relevés de la console et des factures seulement : les compteurs des applis, eux, bougent à chaque génération.
    var saisis = d.releves.filter(function (r) { return r.origine !== "compteur"; }), dernierTs = saisis.length ? saisis[0].ts : null;
    var consoleMistral = saisis.filter(function (r) { return r.source === "mistral" && !r.projet && r.periode === periode && r.cout_eur !== null; })[0];
    return {
      periode: periode, frais: frais, infra: infra, api: api, apiTotal: apiTotal, derniers: derniers,
      coutMois: apiTotal + infra, projMois: apiProjete + infra, projAn: (apiProjete + infra) * 12,
      joursMois: joursMois, credit: dernierCredit(), dernierTs: dernierTs, mistralTs: consoleMistral ? consoleMistral.ts : null, projSource: projSource
    };
  }

  // ---------------------------------------------------------------- Coût du projet mois par mois
  function moisDecale(periode, k) {
    var p = periode.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1 + k, 15));
    return d.toISOString().slice(0, 7);
  }
  function journalDu(per, type, ref) {
    return (etat.d.journal || []).filter(function (j) { return j.mois === per && j.type === type && (ref === undefined || j.ref === ref); });
  }
  // API facturée après coup (Google : Gemini, Cloud, Firebase…) et Mistral (payé d'avance par les recharges).
  function apiDuMois(per) {
    var s = sommeParSource(derniersParProjet(per));
    var figeG = journalDu(per, "conso", "api-google")[0], figeM = journalDu(per, "conso", "api-mistral")[0];
    return {
      google: figeG ? figeG.montant_eur : Math.round((s.gemini + s.autre) * 100) / 100,
      mistral: figeM ? figeM.montant_eur : Math.round(s.mistral * 100) / 100
    };
  }
  function coutProjet(per) {
    var r = { periode: per, creation: 0, abos: 0, ponct: 0, google: 0, mistral: 0, lignes: [] };
    etat.d.frais.forEach(function (f) {
      if (f.statut !== "paye" || !f.date || f.date.slice(0, 7) !== per) return;
      var t = totalFrais(f); r.creation += t;
      r.lignes.push({ famille: "Création", date: f.date, libelle: f.libelle, fournisseur: f.fournisseur, eur: t });
    });
    (etat.d.journal || []).forEach(function (j) {
      if (j.mois !== per || (j.type !== "recurrent" && j.type !== "ponctuel")) return;
      if (j.type === "recurrent") r.abos += j.montant_eur; else r.ponct += j.montant_eur;
      r.lignes.push({ famille: j.type === "recurrent" ? "Abonnement" : "Ponctuel", date: j.date, libelle: j.libelle, fournisseur: j.fournisseur, eur: j.montant_eur });
    });
    var a = apiDuMois(per);
    r.google = a.google; r.mistral = a.mistral;
    if (a.google) r.lignes.push({ famille: "API Google", date: null, libelle: "Consommation Gemini et Google Cloud", fournisseur: "Google", eur: a.google });
    r.total = r.creation + r.abos + r.ponct + r.google;
    r.lignes.sort(function (x, y) { return (x.date || "9") < (y.date || "9") ? -1 : 1; });
    return r;
  }
  function douzeMois(periode) {
    var l = [];
    for (var k = 11; k >= 0; k--) l.push(coutProjet(moisDecale(periode, -k)));
    return l;
  }
  // Fige la consommation API des mois terminés dans le journal (gardée même quand les relevés vieillissent).
  function figerMoisPasses() {
    var actuel = moisParis(new Date(etat.d.maintenant)), envois = [];
    for (var k = 1; k <= 11; k++) {
      var per = moisDecale(actuel, -k), s = sommeParSource(derniersParProjet(per));
      var g = Math.round((s.gemini + s.autre) * 100) / 100, m = Math.round(s.mistral * 100) / 100;
      if (g > 0 && !journalDu(per, "conso", "api-google").length)
        envois.push({ type: "conso", mois: per, ref: "api-google", libelle: "Consommation API Google (" + nomMois(per) + ")", fournisseur: "Google", montant: g, devise: "EUR", note: "Figé automatiquement à la fin du mois" });
      if (m > 0 && !journalDu(per, "conso", "api-mistral").length)
        envois.push({ type: "conso", mois: per, ref: "api-mistral", libelle: "Consommation Mistral (" + nomMois(per) + ")", fournisseur: "Mistral AI", montant: m, devise: "EUR", note: "Information : payé d’avance par les recharges" });
    }
    if (!envois.length) return;
    Promise.all(envois.map(function (e) { return api("/journal", e).catch(function () {}); })).then(function () { charger(true); });
  }

  function rendreParMois(c) {
    var liste = douzeMois(c.periode);
    legende("leg-projet", FAMILLES);
    barres($("g-projet"), liste.map(function (m, i) {
      var d = new Date(m.periode + "-15T12:00:00Z");
      return { etiquette: d.toLocaleDateString("fr-FR", { month: "narrow", timeZone: "UTC" }) + (d.getUTCMonth() === 0 || i === 0 ? " " + String(d.getUTCFullYear()).slice(2) : ""),
        long: nomMois(m.periode), valeurs: m };
    }), FAMILLES, "Coût du projet par mois sur 12 mois, par famille de frais");
    var tbody = vider($("table-mois").tBodies[0]), t = { creation: 0, abos: 0, ponct: 0, google: 0, total: 0, mistral: 0 };
    liste.slice().reverse().forEach(function (m) {
      Object.keys(t).forEach(function (k) { t[k] += m[k]; });
      var tr = el("tr", m.periode === c.periode ? { classe: "mois-actuel" } : null, [
        el("th", { scope: "row", texte: nomMois(m.periode) + (m.periode === c.periode ? " (en cours)" : "") }),
        el("td", { classe: "num", texte: eur(m.creation) }), el("td", { classe: "num", texte: eur(m.abos) }),
        el("td", { classe: "num", texte: eur(m.ponct) }), el("td", { classe: "num", texte: eur(m.google) }),
        el("td", { classe: "num fort", texte: eur(m.total) }), el("td", { classe: "num discret", texte: eur(m.mistral) })
      ]);
      tbody.appendChild(tr);
    });
    $("mois-t-creation").textContent = eur(t.creation); $("mois-t-abos").textContent = eur(t.abos);
    $("mois-t-ponct").textContent = eur(t.ponct); $("mois-t-google").textContent = eur(t.google);
    $("mois-t-total").textContent = eur(t.total); $("mois-t-mistral").textContent = eur(t.mistral);
    // Sélecteur de mois et détail.
    var sel = $("choix-mois"), choisi = sel.value || c.periode;
    vider(sel);
    liste.slice().reverse().forEach(function (m) { var o = el("option", { value: m.periode, texte: nomMois(m.periode) }); if (m.periode === choisi) o.selected = true; sel.appendChild(o); });
    var m = liste.filter(function (x) { return x.periode === choisi; })[0] || liste[liste.length - 1];
    var z = vider($("detail-mois"));
    z.appendChild(el("p", { classe: "total-mois" }, [el("strong", { texte: "Total de " + nomMois(m.periode) + " : " + eur(m.total) }),
      " · création " + eur(m.creation) + " · abonnements " + eur(m.abos) + " · ponctuels " + eur(m.ponct) + " · API Google " + eur(m.google)]));
    if (!m.lignes.length) z.appendChild(el("p", { classe: "note", texte: "Aucune dépense enregistrée ce mois-là." }));
    else z.appendChild(el("div", { classe: "tableau-defile" }, [miniTable(["Date", "Famille", "Libellé", "Fournisseur", "Montant"], m.lignes.map(function (l) {
      return [l.date ? new Date(l.date + "T12:00:00Z").toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "mois", l.famille, l.libelle, l.fournisseur || "", eur(l.eur)];
    }), [4])]));
    if (m.mistral) z.appendChild(el("p", { classe: "note", texte: "Mistral consommé ce mois-là : " + eur(m.mistral) + " (déjà payé par les recharges, donc non ajouté au total)." }));
    var sansDate = etat.d.services.filter(function (s) { return s.actif && nombre(s.montant) > 0 && !s.debut; });
    $("abos-resume").textContent = "Abonnements actifs : " + eur(c.infra) + " par mois en moyenne." +
      (sansDate.length ? " Sans date de début (donc pas encore rangés par mois) : " + sansDate.map(function (s) { return s.libelle; }).join(", ") + "." : "");
    c.projet = m.periode === c.periode ? m : coutProjet(c.periode);
  }

  // ---------------------------------------------------------------- Générations App / Web
  // Une génération = un document (exercice ExoEduc, fiche FluxEduc, texte TextEduc ; lecture OCR exclue)
  // ou un picto (image Gemini). Les appels internes (relecture…) n'ajoutent que des jetons (requetes = 0).
  // Règle sourcée (Arnaud, 23/12/2026) : seules les lignes « …-generation » des compteurs et les images Gemini comptent ;
  // jamais les appels à l'IA ni les estimations. Même règle que admin-synthese.js et le compteur public (src/generations.js).
  function nbGenerations(l) {
    if (/-generation$/.test(l.modele || "")) return l.requetes || 0;
    if (l.source === "gemini") return l.unites || 0;
    return 0;
  }
  function estGeneration(l) { return nbGenerations(l) > 0; }
  function generationsParJour() {
    var parJour = {};
    (etat.d.conso || []).forEach(function (l) {
      if (!estGeneration(l)) return;
      var j = parJour[l.jour] = parJour[l.jour] || {};
      // PictoEduc : un picto = une image générée ; ExoEduc, FluxEduc, TextEduc : un document réussi.
      j[l.projet] = (j[l.projet] || 0) + nbGenerations(l);
    });
    return parJour;
  }
  function rendreGenerations(c) {
    var parJour = generationsParJour(), auj = jourParis(etat.d.maintenant);
    var series = [];
    APPLIS_GEN.forEach(function (a) {
      series.push({ cle: a.web, nom: a.nom + " web", couleur: a.couleur });
      series.push({ cle: a.app, nom: a.nom + " app", couleur: a.couleur, motif: "hachure-" + a.cle });
    });
    // 30 derniers jours (heure de Paris).
    var jours = [], base = new Date(auj + "T12:00:00Z");
    for (var k = 29; k >= 0; k--) {
      var d = new Date(base.getTime() - k * 86400000);
      jours.push({ jour: d.toISOString().slice(0, 10), court: String(d.getUTCDate()), long: d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) });
    }
    var groupes = jours;
    legende("leg-gen", series);
    var fmtN = function (v) { return v == null ? "–" : fmtNb.format(Math.round(v)); };
    barres($("g-gen"), jours.map(function (j, n) {
      return { etiquette: n % 5 === 0 || n === jours.length - 1 ? j.court : "", long: j.long, valeurs: parJour[j.jour] || {} };
    }), series, "Générations par jour sur 30 jours, par appli : site web en plein, appli hachurée", { fmt: fmtN, fmtBulle: fmtN, masquerZero: true, entiers: true });
    // Totaux.
    var somme = function (filtre, cle) { var t = 0; Object.keys(parJour).forEach(function (j) { if (filtre(j)) t += parJour[j][cle] || 0; }); return t; };
    var duMois = function (j) { return j.slice(0, 7) === c.periode; }, du30 = function (j) { return j >= groupes[0].jour; }, duJour = function (j) { return j === auj; };
    var tot = { webMois: 0, appMois: 0, web30: 0, app30: 0 };
    var tbody = vider($("table-gen").tBodies[0]);
    APPLIS_GEN.forEach(function (a) {
      var wm = somme(duMois, a.web), am = somme(duMois, a.app), w30 = somme(du30, a.web), a30 = somme(du30, a.app);
      tot.webMois += wm; tot.appMois += am; tot.web30 += w30; tot.app30 += a30;
      var pastille = el("i", { classe: "pastille" }); pastille.style.background = a.couleur;
      tbody.appendChild(el("tr", null, [el("th", { scope: "row" }, [pastille, a.nom]),
        el("td", { classe: "num", texte: fmtN(somme(duJour, a.web)) }), el("td", { classe: "num", texte: fmtN(somme(duJour, a.app)) }),
        el("td", { classe: "num", texte: fmtN(wm) }), el("td", { classe: "num", texte: fmtN(am) }),
        el("td", { classe: "num fort", texte: fmtN(wm + am) }), el("td", { classe: "num", texte: fmtN(w30 + a30) })]));
    });
    var tj = function (cle) { return APPLIS_GEN.reduce(function (t, a) { return t + somme(duJour, a[cle]); }, 0); };
    $("gen-t-wj").textContent = fmtN(tj("web")); $("gen-t-aj").textContent = fmtN(tj("app"));
    $("gen-t-wm").textContent = fmtN(tot.webMois); $("gen-t-am").textContent = fmtN(tot.appMois);
    $("gen-t-m").textContent = fmtN(tot.webMois + tot.appMois); $("gen-t-30").textContent = fmtN(tot.web30 + tot.app30);
    var z = vider($("gen-kpis")), mois = nomMois(c.periode).replace(/ \d{4}$/, "");
    z.appendChild(kpi("Générations en " + mois, fmtN(tot.webMois + tot.appMois), "Web " + fmtN(tot.webMois) + " · app " + fmtN(tot.appMois) + ". Sur 30 jours : " + fmtN(tot.web30 + tot.app30) + "."));
    z.appendChild(kpi("Site web (" + mois + ")", fmtN(tot.webMois), "ExoEduc, TextEduc, PictoEduc et FluxEduc (une fiche = 1)."));
    z.appendChild(kpi("Applis Play Store (" + mois + ")", fmtN(tot.appMois), "Versions app- (futures applis Android)."));
    var dernier = (etat.d.conso || []).reduce(function (m, l) { return l.maj && l.maj > m ? l.maj : m; }, "");
    z.appendChild(kpi("Dernière génération comptée", dernier ? dateHeure(dernier) : "–", dernier ? "Mis à jour à chaque actualisation de la page." : "Aucune génération comptée pour l’instant."));
  }

  // ---------------------------------------------------------------- Consommation par appli
  // Une appli = ses clés de compteur. « app » : version app- (hachurée) ; pour FluxEduc, les appels
  // passés par une autre appli (hachurés aussi), à part de sa consommation directe.
  var APPLIS_CONSO = [
    { cle: "exoeduc", nom: "ExoEduc", couleur: "#1b4f9c", adresse: "exoeduc.numeduc.fr · app-exoeduc.numeduc.fr · numeduc.fr/api/exoeduc",
      cles: [{ k: "exoeduc-web", lib: "Site web (et site de test)" }, { k: "exoeduc-app", lib: "Version app (app-exoeduc)", app: true }] },
    { cle: "texteduc", nom: "TextEduc", couleur: "#0e6e64", adresse: "texteduc.numeduc.fr · app-texteduc.numeduc.fr",
      cles: [{ k: "numadapt-web", lib: "Site web" }, { k: "numadapt-app", lib: "Version app (app-texteduc)", app: true }] },
    { cle: "pictoeduc", nom: "PictoEduc", couleur: "#b0175b", adresse: "pictoeduc.numeduc.fr · app-pictoeduc.numeduc.fr",
      cles: [{ k: "pictoeduc-web", lib: "Site web" }, { k: "pictoeduc-app", lib: "Version app (app-pictoeduc)", app: true }] },
    { cle: "fluxeduc", nom: "FluxEduc", couleur: "#7a4a1e", adresse: "numeduc.fr/fluxeduc-app (testeurs) · une fiche = une génération",
      legende: ["Direct", "Via une autre appli"],
      cles: [{ k: "fluxeduc-web", lib: "Direct : fiches, leçon, suggestion" }, { k: "fluxeduc-via-exoeduc", lib: "Via ExoEduc : exercices des fiches", app: true },
        { k: "fluxeduc-via-texteduc", lib: "Via TextEduc : mots-clés", app: true }, { k: "fluxeduc-via-scan", lib: "Via Scan Manuscrit : photos (1 page chacune)", app: true }] },
    { cle: "scan", nom: "Scan Manuscrit", couleur: "#4338ca", adresse: "numeduc.fr/scan-manuscrit-app · 1 page lue = 1 génération (depuis le 23/12) · coût Mistral non mesuré (gelée)",
      cles: [{ k: "scanmanuscrit-web", lib: "Site web (pages lues, hors photos de FluxEduc)" }] }
  ];
  etat.appli = etat.appli || "exoeduc";
  function rendreApplis(c) {
    var prix = prixMistral(), auj = jourParis(etat.d.maintenant), lignes = etat.d.conso || [];
    var nav = vider($("applis-onglets"));
    APPLIS_CONSO.forEach(function (a) {
      var b = el("button", { type: "button", classe: "applis-onglet", texte: a.nom });
      b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(a.cle === etat.appli));
      b.style.setProperty("--a-c", a.couleur);
      b.addEventListener("click", function () { etat.appli = a.cle; rendreApplis(c); });
      nav.appendChild(b);
    });
    var a = APPLIS_CONSO.filter(function (x) { return x.cle === etat.appli; })[0] || APPLIS_CONSO[0];
    var z = vider($("appli-panneau"));
    z.style.setProperty("--a-c", a.couleur);
    z.appendChild(el("div", { classe: "appli-bandeau" }, [el("h3", { texte: a.nom }), el("p", { texte: a.adresse })]));
    // Cumuls par clé : mois choisi, aujourd'hui, 30 jours.
    var gen = nbGenerations;
    var parCle = {}, parJour = {};
    a.cles.forEach(function (k) { parCle[k.k] = { gm: 0, gj: 0, cm: 0, cj: 0, te: 0, ts: 0, pages: 0, images: 0 }; });
    lignes.forEach(function (l) {
      var t = parCle[l.projet]; if (!t) return;
      var cout = coutConso(l, prix), g = gen(l), mois = l.jour.slice(0, 7) === c.periode;
      if (mois) {
        t.gm += g; t.cm += cout; t.te += l.tokens_entree || 0; t.ts += l.tokens_sortie || 0;
        if (l.source === "gemini") t.images += l.unites || 0; else if (/ocr/i.test(l.modele || "")) t.pages += l.unites || 0;
      }
      if (l.jour === auj) { t.gj += g; t.cj += cout; }
      var j = parJour[l.jour] = parJour[l.jour] || {};
      var serie = a.cles.filter(function (k) { return k.k === l.projet; })[0].app ? "b" : "a";
      j[serie] = (j[serie] || 0) + cout;
    });
    var tot = { gm: 0, gj: 0, cm: 0, cj: 0, te: 0, ts: 0, pages: 0, images: 0 };
    a.cles.forEach(function (k) { Object.keys(tot).forEach(function (x) { tot[x] += parCle[k.k][x]; }); });
    var mois = nomMois(c.periode);
    var k = vider(el("div", { classe: "kpis" }));
    k.appendChild(kpi("Générations (" + mois + ")", nb(tot.gm), "Aujourd’hui : " + nb(tot.gj) + "."));
    k.appendChild(kpi("Coût des API (" + mois + ")", eur(tot.cm), "Aujourd’hui : " + eur(tot.cj) + ". Calculé avec les prix des réglages."));
    k.appendChild(kpi("Jetons envoyés / reçus", nb(tot.te) + " / " + nb(tot.ts), "Sur le mois."));
    k.appendChild(kpi(a.cle === "pictoeduc" ? "Images générées" : "Pages lues (OCR)", nb(a.cle === "pictoeduc" ? tot.images : tot.pages), "Sur le mois."));
    z.appendChild(k);
    // Tableau par clé.
    var t = el("table", { classe: "table-simple" });
    t.appendChild(el("thead", null, [el("tr", null, ["Origine", "Générations aujourd’hui", "Générations du mois", "Coût du mois", "Jetons envoyés", "Jetons reçus", a.cle === "pictoeduc" ? "Images" : "Pages lues"].map(function (h) { return el("th", { scope: "col", texte: h }); }))]));
    var tb = el("tbody");
    a.cles.forEach(function (cle) {
      var v = parCle[cle.k];
      var pastille = el("i", { classe: "pastille" + (cle.app ? " pastille--hachure" : "") }); pastille.style.background = a.couleur;
      tb.appendChild(el("tr", null, [el("th", { scope: "row" }, [pastille, cle.lib, el("span", { classe: "note", texte: " · " + cle.k })]),
        el("td", { classe: "num", texte: nb(v.gj) }), el("td", { classe: "num", texte: nb(v.gm) }), el("td", { classe: "num fort", texte: eur(v.cm) }),
        el("td", { classe: "num", texte: nb(v.te) }), el("td", { classe: "num", texte: nb(v.ts) }), el("td", { classe: "num", texte: nb(a.cle === "pictoeduc" ? v.images : v.pages) })]));
    });
    t.appendChild(tb);
    t.appendChild(el("tfoot", null, [el("tr", null, [el("th", { scope: "row", texte: "Total " + a.nom }), el("td", { classe: "num", texte: nb(tot.gj) }), el("td", { classe: "num", texte: nb(tot.gm) }),
      el("td", { classe: "num fort", texte: eur(tot.cm) }), el("td", { classe: "num", texte: nb(tot.te) }), el("td", { classe: "num", texte: nb(tot.ts) }), el("td", { classe: "num", texte: nb(a.cle === "pictoeduc" ? tot.images : tot.pages) })])]));
    z.appendChild(el("div", { classe: "tableau-defile" }, [t]));
    // Coût par jour, 30 jours : plein = web (ou direct), hachuré = app (ou via une autre appli).
    var noms = a.legende || ["Site web", "Version app"];
    var series = [{ cle: "a", nom: noms[0], couleur: a.couleur }, { cle: "b", nom: noms[1], couleur: a.couleur, motif: "hachure-appli-" + a.cle }];
    var jours = [], base = new Date(auj + "T12:00:00Z");
    for (var n = 29; n >= 0; n--) {
      var d = new Date(base.getTime() - n * 86400000);
      jours.push({ jour: d.toISOString().slice(0, 10), court: String(d.getUTCDate()), long: d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) });
    }
    var fig = el("figure", { classe: "panneau graphe graphe--large" }, [el("figcaption", null, [el("strong", { texte: "Coût des API par jour, 30 derniers jours" }), el("span", { classe: "note", texte: " (plein : " + noms[0].toLowerCase() + " · hachuré : " + noms[1].toLowerCase() + ")" })])]);
    var leg = el("div", { classe: "legende", id: "leg-appli" }), zone = el("div", { classe: "graphe-zone", id: "g-appli" });
    fig.appendChild(leg); fig.appendChild(zone); z.appendChild(fig);
    legende("leg-appli", series);
    barres(zone, jours.map(function (j, i) { return { etiquette: i % 5 === 0 || i === jours.length - 1 ? j.court : "", long: j.long, valeurs: parJour[j.jour] || {} }; }),
      series, "Coût des API de " + a.nom + " par jour sur 30 jours", { fmt: eur, fmtBulle: eur, masquerZero: true });
  }

  // ---------------------------------------------------------------- 3. Frais ponctuels
  function rendrePonctuels() {
    var tbody = vider($("table-ponctuels").tBodies[0]);
    var liste = (etat.d.journal || []).filter(function (j) { return j.type === "ponctuel"; });
    if (!liste.length) tbody.appendChild(el("tr", null, [el("td", { colspan: "9", classe: "vide", texte: "Aucune dépense ponctuelle pour l’instant." })]));
    liste.forEach(function (j) {
      var tr = el("tr"), enE;
      var maj = function () { j.montant_eur = Math.round(enEur(nombre(j.montant), j.devise) * 100) / 100; enE.textContent = eur(j.montant_eur); };
      cellChamp(tr, j, "journal", "date", "date", { label: "Date" });
      cellChamp(tr, j, "journal", "libelle", "text", { label: "Libellé", classe: "c-libelle" });
      cellChamp(tr, j, "journal", "fournisseur", "text", { label: "Fournisseur" });
      cellChamp(tr, j, "journal", "categorie", "select", { label: "Catégorie", choix: CATEGORIES_PONCT });
      cellChamp(tr, j, "journal", "montant", "number", { label: "Montant", apres: maj });
      cellChamp(tr, j, "journal", "devise", "select", { label: "Devise", choix: [["EUR", "€"], ["USD", "$"]], apres: maj });
      enE = el("td", { classe: "num" }); tr.appendChild(enE);
      cellChamp(tr, j, "journal", "note", "text", { label: "Note", classe: "c-note" });
      boutonSuppr(tr, "journal", j, "journal");
      maj();
      tbody.appendChild(tr);
    });
  }
  function aujourdhui() { return jourParis(new Date().toISOString()); }
  function brancherPonctuels() {
    $("p-date").value = aujourdhui();
    var envoyer = function (corps) {
      $("p-statut").textContent = "Enregistrement…";
      return api("/journal", corps).then(function () {
        $("p-statut").textContent = "Dépense enregistrée dans " + nomMois(corps.date.slice(0, 7)) + ".";
        return charger(true);
      }).catch(function (e) { $("p-statut").textContent = "Échec : " + e.message; });
    };
    $("form-ponctuel").addEventListener("submit", function (evt) {
      evt.preventDefault();
      envoyer({ type: "ponctuel", date: $("p-date").value, libelle: $("p-libelle").value.trim(), fournisseur: $("p-fournisseur").value.trim(),
        categorie: $("p-categorie").value, montant: nombre($("p-montant").value), devise: $("p-devise").value }).then(function () {
        $("p-libelle").value = ""; $("p-montant").value = "";
      });
    });
    $("recharge-mistral").addEventListener("click", function () {
      var m = etat.d ? nombre(etat.d.reglages.recharge_montant) || 10 : 10;
      if (!confirm("Enregistrer une recharge Mistral de " + eur(m) + " aujourd’hui ?")) return;
      envoyer({ type: "ponctuel", date: aujourdhui(), libelle: "Recharge crédits Mistral", fournisseur: "Mistral AI", categorie: "recharge_api", montant: m, devise: "EUR" });
    });
  }

  // ---------------------------------------------------------------- 1. Vue d'ensemble
  function kpi(titre, valeur, detail, classe, barre) {
    var k = el("div", { classe: "kpi" + (classe ? " kpi--" + classe : "") }, [
      el("p", { classe: "kpi__titre", texte: titre }),
      el("span", { classe: "kpi__valeur", texte: valeur })
    ]);
    if (barre) {
      var b = el("div", { classe: "kpi__barre", role: "img", "aria-label": barre.label });
      barre.parts.forEach(function (pt) { var s = el("span"); s.style.width = pt.pc + "%"; s.style.background = pt.couleur; b.appendChild(s); });
      k.appendChild(b);
      if (barre.parts.some(function (pt) { return pt.nom; })) {
        var lg = el("div", { classe: "legende legende--kpi" });
        barre.parts.forEach(function (pt) { var i = el("i"); i.style.background = pt.couleur; lg.appendChild(el("span", null, [i, pt.nom + " " + pt.pc + " %"])); });
        k.appendChild(lg);
      }
    }
    if (detail) k.appendChild(el("p", { classe: "kpi__detail", texte: detail }));
    return k;
  }

  function rendreVue(c) {
    var r = etat.d.reglages, simu = resultatSimu(c);
    var seuil = nombre(r.seuil_recharge), plafond = nombre(r.plafond_mensuel);
    // Chiffre principal : ce que le projet coûte ce mois-ci, par famille.
    var pm = c.projet || coutProjet(c.periode), tot = pm.total || 1;
    var parts = FAMILLES.map(function (f) { return { nom: f.nom, valeur: pm[f.cle], couleur: f.couleur, pc: Math.round(pm[f.cle] / tot * 1000) / 10 }; });
    var hero = vider($("vue-principal"));
    var barre = el("div", { classe: "hero-barre", role: "img", "aria-label": parts.map(function (x) { return x.nom + " " + eur(x.valeur); }).join(", ") });
    parts.forEach(function (x) { if (!x.valeur) return; var sp = el("span"); sp.style.width = x.pc + "%"; sp.style.background = x.couleur; barre.appendChild(sp); });
    var leg = el("ul", { classe: "hero-legende" });
    parts.forEach(function (x) { var i = el("i"); i.style.background = x.couleur; leg.appendChild(el("li", null, [i, el("span", { texte: x.nom }), el("strong", { texte: eur(x.valeur) })])); });
    hero.appendChild(el("div", { classe: "hero-cout" }, [
      el("div", { classe: "hero-cout__tete" }, [
        el("p", { classe: "hero-cout__titre", texte: "Ce que le projet me coûte en " + nomMois(c.periode) }),
        el("p", { classe: "hero-cout__valeur", texte: eur(pm.total) }),
        el("p", { classe: "hero-cout__detail", texte: "Mistral consommé ce mois-ci : " + eur(pm.mistral) + ", déjà payé par les recharges. " + (c.mistralTs ? "Dernier relevé de la console Mistral : " + dateHeure(c.mistralTs) + "." : "Pas de relevé de la console Mistral ce mois-ci.") })
      ]),
      el("div", { classe: "hero-cout__repartition" }, [barre, leg])
    ]));
    // Quatre chiffres secondaires.
    var z = vider($("kpis"));
    var cr = c.credit, est = soldeEstime(cr), solde = cr ? (est ? est.valeur : cr.credits_restants) : null;
    z.appendChild(kpi("Crédits Mistral" + (est ? " (estimés)" : ""), cr ? eur(solde) : "–",
      cr ? (est ? "Relevé " + eur(cr.credits_restants) + " − " + eur(est.depense) + " consommés" + (est.recharges ? " + " + est.recharges + " recharge(s)" : "") + ". " : "") +
        "Dernier relevé de la console Mistral : " + dateHeure(cr.ts) + ". " +
        (r.recharge_auto === "non" ? "Recharge auto désactivée." : "Recharge auto de " + eur(nombre(r.recharge_montant) || 10) + " sous " + eur(seuil) + ".")
         : "Aucun solde relevé.",
      cr && solde < seuil ? "critique" : cr && solde < seuil * 2 ? "attention" : null));
    z.appendChild(kpi("Fonctionnement du mois", eur(c.coutMois),
      "API Mistral " + eur(c.api.mistral) + " · Gemini " + eur(c.api.gemini) + " · infra lissée " + eur(c.infra + c.api.autre) + (plafond ? ". Plafond " + eur(plafond) : "") + ".",
      plafond && c.coutMois > plafond ? "critique" : null));
    z.appendChild(kpi("Projection", eur(c.projMois) + " / mois",
      "Au rythme actuel : " + eur(c.projAn) + " / an. Scénario " + NOMS_SCENARIOS[etat.simu.nom] + " : " + eur(simu.mensuel) + " / mois.",
      plafond && c.projMois > plafond ? "attention" : null));
    var pcPaye = c.frais.total ? Math.round(c.frais.paye / c.frais.total * 100) : 0;
    z.appendChild(kpi("Frais de création", eur(c.frais.total), "Payé " + eur(c.frais.paye) + " · à prévoir " + eur(c.frais.prevoir) + ".", null,
      { label: pcPaye + " % payé", parts: [{ pc: pcPaye, couleur: "var(--f-creation)" }, { pc: 100 - pcPaye, couleur: "var(--c-border)" }] }));
    rendreAlertes(c);
  }

  function rendreAlertes(c) {
    var r = etat.d.reglages, liste = [];
    var seuil = nombre(r.seuil_recharge), plafond = nombre(r.plafond_mensuel);
    var auj = new Date(etat.d.maintenant);
    function ajoute(niveau, texte, lien) { liste.push({ niveau: niveau, texte: texte, lien: lien }); }
    var solde = c.credit ? (soldeEstime(c.credit) || { valeur: c.credit.credits_restants }).valeur : null;
    if (c.credit && solde < seuil) ajoute("critique", "Crédits Mistral à " + eur(solde) + ", sous le seuil de " + eur(seuil) + " : vérifier que la recharge automatique a bien eu lieu.", { href: "https://admin.mistral.ai/organization/usage", texte: "Consommation Mistral" });
    else if (c.credit && solde < seuil * 2) ajoute("attention", "Crédits Mistral à " + eur(solde) + " : proches du seuil de recharge automatique (" + eur(seuil) + ").");
    if (plafond && c.coutMois > plafond) ajoute("critique", "Plafond mensuel dépassé : " + eur(c.coutMois) + " pour un plafond de " + eur(plafond) + ".");
    else if (plafond && c.projMois > plafond) ajoute("attention", "Au rythme actuel, le mois finirait à " + eur(c.projMois) + ", au-dessus du plafond de " + eur(plafond) + ".");
    else if (plafond && c.coutMois > plafond * 0.8) ajoute("attention", "80 % du plafond mensuel atteint (" + eur(c.coutMois) + " sur " + eur(plafond) + ").");
    if (r.fin_gratuit_mistral) {
      var fin = new Date(r.fin_gratuit_mistral + "T00:00:00+01:00");
      var jours = Math.ceil((fin - auj) / 86400000);
      var dateFin = fin.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU });
      if (jours > 0) ajoute(jours <= 60 ? "attention" : "info", "Fin du budget gratuit Mistral le " + dateFin + " (dans " + jours + " jour" + (jours > 1 ? "s" : "") + ") : la recharge automatique est active. Poser un plafond mensuel strict dans la console Mistral et un budget d’alerte sur Google Cloud Billing.", { href: "https://admin.mistral.ai/organization/usage", texte: "Consommation Mistral" });
      else ajoute("info", "Budget gratuit Mistral terminé depuis le " + dateFin + " : les appels sont facturés sur les crédits.");
    }
    var claude = etat.d.services.filter(function (x) { return x.cle === "claude"; })[0];
    if (claude && claude.actif && (!nombre(claude.montant) || !claude.debut))
      ajoute("info", "Abonnement Claude : indiquer son montant mensuel et sa date de début dans « Infrastructure et abonnements » pour qu’il soit compté chaque mois.", { href: "#services-titre", texte: "Compléter" });
    var sansDate = etat.d.services.filter(function (x) { return x.actif && nombre(x.montant) > 0 && !x.debut && x.cle !== "claude"; });
    var fraisSansDate = etat.d.frais.filter(function (f) { return f.statut === "paye" && !f.date; });
    if (fraisSansDate.length) ajoute("info", "Frais de création payés sans date (donc absents du coût par mois) : " + fraisSansDate.map(function (f) { return f.libelle; }).join(", ") + ".", { href: "#frais", texte: "Indiquer la date" });
    if (sansDate.length) ajoute("info", "Abonnements sans date de début, donc pas encore rangés par mois : " + sansDate.map(function (x) { return x.libelle; }).join(", ") + ".", { href: "#services-titre", texte: "Compléter" });
    var ge = null; try { ge = JSON.parse(r.google_etat || "null"); } catch (e) { ge = null; }
    ecartsGoogle(c).forEach(function (e) {
      ajoute("attention", "Écart sur " + e.projet + " au " + new Date(e.jour + "T12:00:00Z").toLocaleDateString("fr-FR") + " : le compteur de l’appli donne " + eur(e.compte) + ", la facture Google " + eur(e.facture) + ". Vérifier les prix Gemini dans les réglages.");
    });
    if (!ge) ajoute("info", "Lecture automatique de la facture Google pas encore branchée (clé de lecture à poser : voir Réglages).");
    else if (!ge.ok) ajoute("attention", "Lecture de la facture Google en échec (" + dateHeure(ge.ts) + ") : " + ge.erreur);
    if (!c.dernierTs) ajoute("attention", "Aucun relevé de consommation enregistré : saisissez-en un ou branchez la routine automatique (section Suivi).");
    else {
      var heures = Math.round((auj - new Date(c.dernierTs)) / 3600000);
      if (heures > 48) ajoute("attention", "Dernier relevé vieux de " + Math.round(heures / 24) + " jours : la routine automatique est peut-être arrêtée.");
    }
    var modeles = [];
    try { modeles = JSON.parse(r.alertes_modeles || "[]"); } catch (e) { modeles = []; }
    modeles.forEach(function (m) {
      var niveau = "info", txt = m.date ? "Modèle " + m.modele : m.modele;
      if (m.date) {
        var j = Math.ceil((new Date(m.date + "T00:00:00Z") - auj) / 86400000);
        txt += j >= 0 ? " : retrait prévu le " + new Date(m.date + "T12:00:00Z").toLocaleDateString("fr-FR") + " (dans " + j + " j)" : " : retiré depuis le " + new Date(m.date + "T12:00:00Z").toLocaleDateString("fr-FR");
        niveau = j <= 30 ? "critique" : j <= 90 ? "attention" : "info";
      }
      if (m.note) txt += ". " + m.note;
      ajoute(niveau, txt);
    });
    if (c.frais.prevoir > 0) ajoute("info", "Frais de création encore à prévoir : " + eur(c.frais.prevoir) + ".");
    if (!liste.some(function (a) { return a.niveau !== "info"; })) ajoute("ok", "Aucun dépassement : budget sous contrôle.");
    var ordre = { critique: 0, attention: 1, info: 2, ok: 3 };
    var noms = { critique: "Urgent", attention: "Attention", info: "Info", ok: "OK" };
    liste.sort(function (a, b) { return ordre[a.niveau] - ordre[b.niveau]; });
    var ul = vider($("alertes")), ulInfo = vider($("alertes-infos")), nInfo = 0, nFort = 0;
    liste.forEach(function (a) {
      var li = el("li", { classe: "alerte alerte--" + a.niveau }, [el("span", { classe: "alerte__icone", texte: noms[a.niveau] }), el("span", { texte: a.texte + " " })]);
      if (a.lien) li.lastChild.appendChild(a.lien.href.charAt(0) === "#" ? el("a", { href: a.lien.href, texte: a.lien.texte }) : el("a", { href: a.lien.href, target: "_blank", rel: "noopener noreferrer", texte: a.lien.texte }));
      if (a.niveau === "info" || a.niveau === "ok") { ulInfo.appendChild(li); nInfo++; } else { ul.appendChild(li); nFort++; }
    });
    if (!nFort) ul.appendChild(el("li", { classe: "alerte alerte--ok" }, [el("span", { classe: "alerte__icone", texte: "OK" }), el("span", { texte: "Rien d’urgent : budget sous contrôle." })]));
    $("alertes-infos-bloc").hidden = !nInfo;
    $("alertes-infos-titre").textContent = nInfo + " information" + (nInfo > 1 ? "s" : "") + " à lire";
  }

  // ---------------------------------------------------------------- 2 et 3. Tableaux éditables
  var minuteries = {};
  function enregistrerPlus(table, ligne, tr) {
    clearTimeout(minuteries[ligne.id]);
    minuteries[ligne.id] = setTimeout(function () {
      api("/" + table, ligne).then(function () {
        tr.classList.add("enregistre"); setTimeout(function () { tr.classList.remove("enregistre"); }, 900);
        if (etat.relireApres || table === "journal") { etat.relireApres = false; charger(true); } else rendreCalculs();
      }).catch(function (e) { erreur("Enregistrement impossible : " + e.message); });
    }, 500);
  }
  function cellChamp(tr, ligne, table, champ, type, opts) {
    opts = opts || {};
    var td = el("td", opts.tdClasse ? { classe: opts.tdClasse } : null), input;
    if (type === "select") {
      input = el("select", { "aria-label": opts.label });
      opts.choix.forEach(function (c) { var o = el("option", { value: c[0], texte: c[1] }); if (String(ligne[champ]) === c[0]) o.selected = true; input.appendChild(o); });
    } else if (type === "checkbox") {
      input = el("input", { type: "checkbox", "aria-label": opts.label });
      input.checked = opts.vrai ? ligne[champ] === opts.vrai : !!ligne[champ];
    } else {
      input = el("input", { type: type, "aria-label": opts.label });
      if (type === "number") { input.step = opts.step || "0.01"; input.min = "0"; input.inputMode = "decimal"; }
      input.value = ligne[champ] == null ? "" : ligne[champ];
      if (opts.classe) input.className = opts.classe;
    }
    input.addEventListener(type === "checkbox" || type === "select" ? "change" : "input", function () {
      var v = type === "checkbox" ? (opts.vrai ? (input.checked ? opts.vrai : opts.faux) : (input.checked ? 1 : 0)) : type === "number" ? nombre(input.value) : input.value;
      ligne[champ] = v;
      var maj = { id: ligne.id }; maj[champ] = v;
      enregistrerPlus(table, maj, tr);
      if (opts.apres) opts.apres();
    });
    td.appendChild(input); tr.appendChild(td);
    return input;
  }
  function boutonSuppr(tr, table, ligne, liste) {
    var b = el("button", { type: "button", classe: "btn-suppr", texte: "Supprimer", "aria-label": "Supprimer « " + ligne.libelle + " »" });
    b.addEventListener("click", function () {
      if (!confirm("Supprimer « " + ligne.libelle + " » ?")) return;
      api("/" + table + "/supprimer", { id: ligne.id }).then(function () {
        etat.d[liste] = etat.d[liste].filter(function (x) { return x.id !== ligne.id; });
        rendreTout();
      }).catch(function (e) { erreur("Suppression impossible : " + e.message); });
    });
    tr.appendChild(el("td", null, [b]));
  }

  function rendreFrais() {
    var tbody = vider($("table-frais").tBodies[0]);
    etat.d.frais.forEach(function (f) {
      var tr = el("tr", f.statut === "paye" ? { classe: "est-paye" } : null), total;
      var majTotal = function () { total.textContent = eur(totalFrais(f)); tr.className = f.statut === "paye" ? "est-paye" : ""; };
      cellChamp(tr, f, "frais", "statut", "checkbox", { label: "Payé : " + f.libelle, vrai: "paye", faux: "a_prevoir", apres: majTotal });
      cellChamp(tr, f, "frais", "libelle", "text", { label: "Libellé", classe: "c-libelle" });
      cellChamp(tr, f, "frais", "fournisseur", "text", { label: "Fournisseur" });
      cellChamp(tr, f, "frais", "montant", "number", { label: "Prix unitaire", apres: majTotal });
      cellChamp(tr, f, "frais", "devise", "select", { label: "Devise", choix: [["EUR", "€"], ["USD", "$"]], apres: majTotal });
      cellChamp(tr, f, "frais", "quantite", "number", { label: "Quantité", step: "1", apres: majTotal });
      total = el("td", { classe: "num" }); tr.appendChild(total);
      cellChamp(tr, f, "frais", "date", "date", { label: "Date" });
      cellChamp(tr, f, "frais", "note", "text", { label: "Note", classe: "c-note" });
      boutonSuppr(tr, "frais", f, "frais");
      majTotal();
      tbody.appendChild(tr);
    });
  }

  function rendreServices() {
    var tbody = vider($("table-services").tBodies[0]);
    etat.d.services.forEach(function (s) {
      var tr = el("tr"), mens;
      var maj = function () { mens.textContent = eur(mensuelService(s)); };
      cellChamp(tr, s, "services", "actif", "checkbox", { label: "Actif : " + s.libelle, apres: maj });
      cellChamp(tr, s, "services", "libelle", "text", { label: "Service", classe: "c-libelle" });
      cellChamp(tr, s, "services", "fournisseur", "text", { label: "Fournisseur" });
      cellChamp(tr, s, "services", "offre", "text", { label: "Offre" });
      cellChamp(tr, s, "services", "montant", "number", { label: "Montant", apres: maj });
      cellChamp(tr, s, "services", "devise", "select", { label: "Devise", choix: [["EUR", "€"], ["USD", "$"]], apres: maj });
      cellChamp(tr, s, "services", "periodicite", "select", { label: "Périodicité", choix: [["mois", "mois"], ["an", "an"]], apres: maj });
      mens = el("td", { classe: "num" }); tr.appendChild(mens);
      cellChamp(tr, s, "services", "debut", "date", { label: "Depuis le : " + s.libelle, apres: function () { etat.relireApres = true; } });
      cellChamp(tr, s, "services", "fin", "date", { label: "Jusqu’au : " + s.libelle, apres: function () { etat.relireApres = true; } });
      cellChamp(tr, s, "services", "note", "text", { label: "Note", classe: "c-note" });
      boutonSuppr(tr, "services", s, "services");
      maj();
      tbody.appendChild(tr);
    });
  }

  function ajouter(table, liste, modele) {
    api("/" + table, modele).then(function (j) {
      modele.id = j.id; etat.d[liste].push(modele); rendreTout();
      var lignes = $(table === "frais" ? "table-frais" : "table-services").tBodies[0].rows;
      var champ = lignes[lignes.length - 1].querySelector(".c-libelle");
      if (champ) { champ.focus(); champ.select(); }
    }).catch(function (e) { erreur("Ajout impossible : " + e.message); });
  }

  function rendreDetailApi(c) {
    // Mistral
    var m = c.derniers.filter(function (r) { return r.source === "mistral"; });
    var zm = vider($("detail-mistral"));
    var req = 0, tin = 0, tout = 0, modeles = {};
    var reqGlobal = 0, tinG = 0, toutG = 0;
    m.forEach(function (r) {
      if (!r.projet) { reqGlobal += r.requetes || 0; tinG += r.tokens_entree || 0; toutG += r.tokens_sortie || 0; return; }
      if (r.origine !== "compteur") return;
      req += r.requetes || 0; tin += r.tokens_entree || 0; tout += r.tokens_sortie || 0;
      if (r.modeles) Object.keys(r.modeles).forEach(function (k) {
        var x = modeles[k] || (modeles[k] = { requetes: 0, cout: null });
        x.requetes += r.modeles[k].requetes || 0;
        if (r.modeles[k].cout_eur != null) x.cout = (x.cout || 0) + r.modeles[k].cout_eur;
      });
    });
    var est = soldeEstime(c.credit);
    zm.appendChild(chiffres([["Coût du mois", eur(c.api.mistral)], ["Requêtes", nb(Math.max(req, reqGlobal))], ["Jetons entrée / sortie", nb(Math.max(tin, tinG)) + " / " + nb(Math.max(tout, toutG))],
      [est ? "Crédits du compte (estimation)" : "Crédits du compte", c.credit ? eur(est ? est.valeur : c.credit.credits_restants) : "–"]]));
    zm.appendChild(miniTable(["Clé / projet", "Coût", "Requêtes", "Relevé"], PROJETS_MISTRAL.concat(m.map(function (r) { return r.projet; })).filter(unique).map(function (p) {
      var r = m.filter(function (x) { return x.projet === p; }).sort(function (a, b) { return (b.cout_eur || 0) - (a.cout_eur || 0); })[0];
      return [p ? (LIBELLES_CLES[p] ? LIBELLES_CLES[p] + " · " + p : p) : "Total du compte (console Mistral)", r ? eur(r.cout_eur) : "–", r ? nb(r.requetes) : "–", r ? dateHeure(r.ts) + (r.origine === "compteur" ? " (compteur)" : "") : "pas encore de relevé"];
    })));
    var noms = Object.keys(modeles);
    if (noms.length) {
      zm.appendChild(el("h5", { texte: "Par modèle" }));
      zm.appendChild(miniTable(["Modèle", "Requêtes", "Coût"], noms.map(function (k) { return [k, nb(modeles[k].requetes), eur(modeles[k].cout)]; })));
    }
    // Gemini
    var g = c.derniers.filter(function (r) { return r.source === "gemini"; });
    var zg = vider($("detail-gemini"));
    var reqG = g.reduce(function (s, r) { return s + (r.origine === "compteur" ? r.requetes || 0 : 0); }, 0);
    var projG = g.map(function (r) { return r.projet; }).filter(unique).length;
    zg.appendChild(chiffres([["Coût du mois", eur(c.api.gemini)], ["Requêtes comptées", nb(reqG)], ["Projets suivis", String(projG)]]));
    zg.appendChild(miniTable(["Projet Google Cloud", "Coût", "Requêtes", "Relevé"], PROJETS_GEMINI.concat(g.map(function (r) { return r.projet; })).filter(unique).map(function (p) {
      var r = g.filter(function (x) { return x.projet === p; }).sort(function (a, b) { return (b.cout_eur || 0) - (a.cout_eur || 0); })[0];
      return [p || "(global)", r ? eur(r.cout_eur) : "–", r ? nb(r.requetes) : "–", r ? dateHeure(r.ts) + (r.origine === "compteur" ? " (compteur)" : r.origine === "facturation" ? " (facture)" : "") : "pas encore de relevé"];
    })));
  }
  function unique(v, i, t) { return t.indexOf(v) === i; }
  function chiffres(paires) {
    var dl = el("dl", { classe: "chiffres" });
    paires.forEach(function (p) { dl.appendChild(el("div", null, [el("dt", { texte: p[0] }), el("dd", { texte: p[1] })])); });
    return dl;
  }
  function miniTable(entetes, lignes, numeriques) {
    var t = el("table", { classe: "mini-table" });
    t.appendChild(el("thead", null, [el("tr", null, entetes.map(function (h) { return el("th", { scope: "col", texte: h }); }))]));
    var tb = el("tbody");
    lignes.forEach(function (l) { tb.appendChild(el("tr", null, l.map(function (v, i) { return el("td", { texte: v, classe: (numeriques ? numeriques.indexOf(i) >= 0 : i && i < l.length - 1) ? "num" : (v === "pas encore de relevé" ? "vide" : "") }); }))); });
    t.appendChild(tb);
    return t;
  }

  // ---------------------------------------------------------------- Simulateur
  function serviceParCle(cle) { return etat.d.services.filter(function (x) { return x.cle === cle; })[0]; }
  function prixService(cle, defautEur) {
    var sv = serviceParCle(cle);
    return sv ? enEur(nombre(sv.montant), sv.devise) / (sv.periodicite === "an" ? 12 : 1) : defautEur;
  }
  function lireSimu() {
    var s = null;
    try { s = JSON.parse(etat.d.reglages.scenario); } catch (e) { s = null; }
    if (!s || typeof s !== "object") s = { nom: etat.d.reglages.scenario in SCENARIOS ? etat.d.reglages.scenario : "lancement" };
    var nom = s.nom in SCENARIOS ? s.nom : "lancement", base = SCENARIOS[nom];
    etat.simu = { nom: nom, pack: s.pack != null ? String(s.pack) : "14" };
    ["mistral", "gemini", "firebase", "applis"].forEach(function (k) { etat.simu[k] = typeof s[k] === "number" ? s[k] : base[k]; });
    ["cf", "gh", "mail"].forEach(function (k) { etat.simu[k] = typeof s[k] === "boolean" ? s[k] : base[k]; });
  }
  function prixPack() { var p = etat.simu.pack; return p === "pro" ? Math.round(PACK_PRO_USD * taux()) : nombre(p); }
  function resultatSimu(c) {
    var s = etat.simu;
    // Services du tableau toujours actifs (domaine lissé…), hors lignes pilotées par le simulateur.
    var socle = 0;
    etat.d.services.forEach(function (x) { if (!(x.cle in CLES_SIMU)) socle += mensuelService(x); });
    var cf = s.cf ? prixService("cloudflare_paid", 5 * taux()) : 0;
    var gh = s.gh ? prixService("github_pro", 4 * taux()) : 0;
    var mail = s.mail ? prixService("mail_pro", 6) : 0;
    var mensuel = s.mistral + s.gemini + s.firebase + cf + gh + mail + socle;
    var ponctuel = s.applis * prixPack();
    return {
      mensuel: mensuel, annuel: mensuel * 12, ponctuel: ponctuel, annee1: mensuel * 12 + ponctuel,
      detail: [["API Mistral", s.mistral], ["API Gemini", s.gemini], ["Firebase Blaze", s.firebase], ["Cloudflare Workers Paid", cf], ["GitHub Pro", gh], ["Boîte mail dédiée", mail],
        ["Services fixes du tableau (domaine lissé…)", socle], ["Tests Play Store (" + s.applis + " × " + eur(prixPack()) + ")", ponctuel], ["Pour mémoire : frais de création déjà payés", c.frais.paye]]
    };
  }
  function rendreSimu() {
    var s = etat.simu, c = calculs(), r = resultatSimu(c);
    document.querySelectorAll("input[name=scenario]").forEach(function (i) { i.checked = i.value === s.nom; });
    [["mistral", true], ["gemini", true], ["firebase", true], ["applis", false]].forEach(function (p) {
      $("s-" + p[0]).value = s[p[0]]; $("o-" + p[0]).textContent = p[1] ? fmtEur0.format(s[p[0]]) : s[p[0]];
    });
    $("s-pack").value = s.pack; $("s-cf").checked = s.cf; $("s-gh").checked = s.gh; $("s-mail").checked = s.mail;
    $("s-aide").textContent = "Au rythme réel du mois en cours : Mistral " + eur(c.projSource.mistral) + " et Gemini " + eur(c.projSource.gemini) + " sur le mois entier.";
    $("r-mensuel").textContent = eur(r.mensuel);
    $("r-annuel").textContent = eur(r.annuel);
    $("r-ponctuel").textContent = eur(r.ponctuel);
    $("r-annee1").textContent = eur(r.annee1);
    var ul = vider($("r-detail"));
    r.detail.forEach(function (d) { ul.appendChild(el("li", null, [el("span", { texte: d[0] }), el("span", { classe: "num", texte: eur(d[1]) })])); });
  }
  var minuterieSimu;
  function majSimu(champs) {
    Object.keys(champs).forEach(function (k) { etat.simu[k] = champs[k]; });
    rendreSimu(); rendreVue(calculs());
    clearTimeout(minuterieSimu);
    minuterieSimu = setTimeout(function () {
      api("/reglages", { scenario: JSON.stringify(etat.simu) }).then(function (j) { etat.d.reglages = j.reglages; }).catch(function (e) { erreur("Scénario non enregistré : " + e.message); });
    }, 800);
  }
  function brancherSimu() {
    document.querySelectorAll("input[name=scenario]").forEach(function (i) {
      i.addEventListener("change", function () {
        var b = SCENARIOS[i.value], o = { nom: i.value };
        Object.keys(b).forEach(function (k) { o[k] = b[k]; });
        majSimu(o);
      });
    });
    ["mistral", "gemini", "firebase", "applis"].forEach(function (k) {
      $("s-" + k).addEventListener("input", function () { var o = {}; o[k] = +$("s-" + k).value; majSimu(o); });
    });
    ["cf", "gh", "mail"].forEach(function (k) {
      $("s-" + k).addEventListener("change", function () { var o = {}; o[k] = $("s-" + k).checked; majSimu(o); });
    });
    $("s-pack").addEventListener("change", function () { majSimu({ pack: $("s-pack").value }); });
  }

  // ---------------------------------------------------------------- Graphiques (SVG, sans bibliothèque)
  var bulle;
  function montrerBulle(evt, lignes) {
    bulle = bulle || $("infobulle");
    vider(bulle);
    lignes.forEach(function (l, i) { if (i) bulle.appendChild(el("br")); bulle.appendChild(i === 0 ? el("b", { texte: l }) : document.createTextNode(l)); });
    bulle.hidden = false;
    var x = evt.clientX + 14, y = evt.clientY + 14;
    var w = bulle.offsetWidth, h = bulle.offsetHeight;
    if (x + w > window.innerWidth - 8) x = evt.clientX - w - 14;
    if (y + h > window.innerHeight - 8) y = evt.clientY - h - 14;
    bulle.style.left = x + "px"; bulle.style.top = y + "px";
  }
  function cacherBulle() { if (bulle) bulle.hidden = true; }
  var NS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }
  function echelleMax(v) {
    if (v <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }
  function legende(id, series, traits) {
    var z = vider($(id));
    series.forEach(function (s) {
      var i = el("i");
      i.style.background = s.motif ? "repeating-linear-gradient(45deg, " + s.couleur + " 0 2.5px, #fff 2.5px 4.5px)" :
        s.pointille ? "repeating-linear-gradient(90deg, " + s.couleur + " 0 5px, transparent 5px 8px)" : s.couleur;
      if (s.pointille || traits) { i.className = "trait"; }
      if (s.motif) i.style.outline = "1px solid " + s.couleur;
      z.appendChild(el("span", null, [i, s.nom]));
    });
  }
  function cadre(zone, max, W, H, m, fmt) {
    var s = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
    var g = svg("g", { "class": "grille" }), ax = svg("g", { "class": "axe" });
    for (var i = 0; i <= 4; i++) {
      var y = m.t + (H - m.t - m.b) * (1 - i / 4);
      g.appendChild(svg("line", { x1: m.l, x2: W - m.r, y1: y, y2: y }));
      var t = svg("text", { x: m.l - 6, y: y + 4, "text-anchor": "end" }); t.textContent = fmt(max * i / 4); ax.appendChild(t);
    }
    s.appendChild(g); s.appendChild(ax);
    vider(zone).appendChild(s);
    return { s: s, ax: ax };
  }
  var fmtAxe = function (v) { return v >= 100 ? fmtEur0.format(v) : fmtEur.format(v).replace(/,00\s/, " "); };

  // Courbes : series = [{ nom, couleur, points: [valeur ou null par x] }], etiquettesX
  function courbes(zone, etiquettesX, series, opts) {
    opts = opts || {};
    var fv = opts.fmt || eur;
    var W = 560, H = 240, m = { l: 56, r: 16, t: 14, b: 28 };
    var max = 0;
    series.forEach(function (s) { s.points.forEach(function (v) { if (v != null && v > max) max = v; }); });
    if (opts.seuil != null && opts.seuil > max) max = opts.seuil;
    max = opts.entiers ? Math.max(4, echelleMax(max * 1.08 / 4) * 4) : echelleMax(max * 1.08);
    var c = cadre(zone, max, W, H, m, opts.fmt || fmtAxe), n = etiquettesX.length;
    var x = function (i) { return m.l + (W - m.l - m.r) * (n <= 1 ? 0.5 : i / (n - 1)); };
    var y = function (v) { return m.t + (H - m.t - m.b) * (1 - v / max); };
    var pas = Math.max(1, Math.ceil(n / 8));
    etiquettesX.forEach(function (e, i) {
      if (i % pas && i !== n - 1) return;
      var t = svg("text", { x: x(i), y: H - 8, "text-anchor": "middle" }); t.textContent = e.court; c.ax.appendChild(t);
    });
    if (opts.seuil != null) {
      c.s.appendChild(svg("line", { "class": "seuil", x1: m.l, x2: W - m.r, y1: y(opts.seuil), y2: y(opts.seuil) }));
      var st = svg("text", { "class": "seuil-texte", x: W - m.r, y: y(opts.seuil) - 5, "text-anchor": "end" }); st.textContent = "Seuil " + eur(opts.seuil); c.s.appendChild(st);
    }
    var vide = true;
    series.forEach(function (s) {
      var d = "", dernier = null;
      s.points.forEach(function (v, i) { if (v == null) return; d += (d ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); dernier = i; vide = false; });
      if (d) { var ch = svg("path", { "class": "ligne", d: d, stroke: s.couleur }); if (s.pointille) ch.setAttribute("stroke-dasharray", "6 4"); c.s.appendChild(ch); }
      if (dernier !== null) {
        c.s.appendChild(svg("circle", { cx: x(dernier), cy: y(s.points[dernier]), r: 4, fill: s.couleur, stroke: "#fff", "stroke-width": 2 }));
        if (series.length <= 4) { var e = svg("text", { "class": "etiquette", x: Math.min(x(dernier) + 6, W - 40), y: y(s.points[dernier]) - 8 }); e.textContent = fv(s.points[dernier]); c.s.appendChild(e); }
      }
    });
    c.s.setAttribute("aria-label", opts.label || "Graphique");
    if (vide) { var tv = svg("text", { x: W / 2, y: H / 2, "text-anchor": "middle", "class": "etiquette" }); tv.textContent = "Pas encore de relevé"; c.s.appendChild(tv); return; }
    var curseur = svg("line", { "class": "curseur-v", y1: m.t, y2: H - m.b, visibility: "hidden" });
    c.s.appendChild(curseur);
    var zoneHover = svg("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" });
    zoneHover.addEventListener("pointermove", function (evt) {
      var r = c.s.getBoundingClientRect(), px = (evt.clientX - r.left) / r.width * W;
      var i = Math.max(0, Math.min(n - 1, Math.round((px - m.l) / (W - m.l - m.r) * (n - 1))));
      curseur.setAttribute("x1", x(i)); curseur.setAttribute("x2", x(i)); curseur.setAttribute("visibility", "visible");
      montrerBulle(evt, [etiquettesX[i].long].concat(series.map(function (s) { return s.nom + " : " + fv(s.points[i]); })));
    });
    zoneHover.addEventListener("pointerleave", function () { curseur.setAttribute("visibility", "hidden"); cacherBulle(); });
    c.s.appendChild(zoneHover);
  }

  // Barres empilées : groupes = [{ etiquette, long, valeurs: { cle: v } }]
  // Hachures (version app) : rayures à 45° de la couleur de l'appli sur fond clair.
  function motifs(s, series) {
    var defs = null;
    series.forEach(function (se) {
      if (!se.motif) return;
      defs = defs || s.insertBefore(svg("defs"), s.firstChild);
      var p = svg("pattern", { id: se.motif, patternUnits: "userSpaceOnUse", width: 6, height: 6, patternTransform: "rotate(45)" });
      p.appendChild(svg("rect", { width: 6, height: 6, fill: "#fff" }));
      p.appendChild(svg("rect", { width: 3.5, height: 6, fill: se.couleur }));
      defs.appendChild(p);
    });
  }
  function barres(zone, groupes, series, label, opts) {
    var W = 560, H = 240, m = { l: 56, r: 10, t: 14, b: 28 };
    var max = 0;
    groupes.forEach(function (g) { var t = 0; series.forEach(function (s) { t += g.valeurs[s.cle] || 0; }); g.total = t; if (t > max) max = t; });
    max = opts && opts.entiers ? echelleMax(max * 1.08 / 4) * 4 : echelleMax(max * 1.08); // entiers : graduations rondes
    var c = cadre(zone, max, W, H, m, opts && opts.fmt || fmtAxe);
    motifs(c.s, series);
    var larg = (W - m.l - m.r) / groupes.length, bw = Math.max(6, Math.min(28, larg * 0.6));
    var hPlot = H - m.t - m.b;
    groupes.forEach(function (g, i) {
      var cx = m.l + larg * (i + 0.5), base = H - m.b;
      var t = svg("text", { x: cx, y: H - 8, "text-anchor": "middle" }); t.textContent = g.etiquette; c.ax.appendChild(t);
      series.forEach(function (s) {
        var v = g.valeurs[s.cle] || 0; if (!v) return;
        var h = Math.max(1, v / max * hPlot);
        c.s.appendChild(svg("rect", { x: cx - bw / 2, y: base - h, width: bw, height: Math.max(0, h - 2), rx: 2, fill: s.motif ? "url(#" + s.motif + ")" : s.couleur }));
        base -= h;
      });
      var cible = svg("rect", { x: cx - larg / 2, y: m.t, width: larg, height: hPlot, fill: "transparent" });
      var f = opts && opts.fmtBulle || eur;
      cible.addEventListener("pointermove", function (evt) { montrerBulle(evt, [g.long].concat(series.filter(function (s) { return !opts || !opts.masquerZero || g.valeurs[s.cle]; }).map(function (s) { return s.nom + " : " + f(g.valeurs[s.cle] || 0); }), ["Total : " + f(g.total)])); });
      cible.addEventListener("pointerleave", cacherBulle);
      c.s.appendChild(cible);
    });
    c.s.setAttribute("aria-label", label);
  }

  function rendreGraphes(c) {
    var series = [{ cle: "mistral", nom: "Mistral", couleur: COULEURS.mistral }, { cle: "gemini", nom: "Gemini", couleur: COULEURS.gemini }];
    var aAutre = etat.d.releves.some(function (r) { return r.source !== "mistral" && r.source !== "gemini" && r.cout_eur != null; });
    if (aAutre) series.push({ cle: "autre", nom: "Autres", couleur: COULEURS.autre });
    // Mois en cours, cumul jour par jour (jusqu'à aujourd'hui).
    var auj = +jourParis(etat.d.maintenant).slice(8, 10), etiq = [], pts = {};
    series.forEach(function (s) { pts[s.cle] = []; });
    for (var j = 1; j <= c.joursMois; j++) {
      var jour = c.periode + "-" + String(j).padStart(2, "0");
      etiq.push({ court: String(j), long: new Date(jour + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) });
      if (j > auj) { series.forEach(function (s) { pts[s.cle].push(null); }); continue; }
      // Fin de journée à Paris ≈ 23:59 UTC+1 ; les relevés sont comparés en heure de Paris.
      var liste = etat.d.releves.filter(function (r) { return r.periode === c.periode && jourParis(r.ts) <= jour; });
      var vus = {}, derniers = [];
      liste.forEach(function (r) { if (r.cout_eur == null) return; var k = r.source + "|" + r.projet + "|" + (r.origine === "compteur" ? "c" : "r"); if (vus[k]) return; vus[k] = 1; derniers.push(r); });
      var existe = derniers.length > 0, somme = sommeParSource(derniers);
      series.forEach(function (s) { pts[s.cle].push(existe ? Math.round(somme[s.cle] * 100) / 100 : null); });
    }
    legende("leg-mois", series);
    courbes($("g-mois"), etiq, series.map(function (s) { return { nom: s.nom, couleur: s.couleur, points: pts[s.cle] }; }), { label: "Coût API cumulé du mois de " + nomMois(c.periode) });
    // 12 derniers mois.
    var groupes = [], p = c.periode.split("-"), an = +p[0], mo = +p[1];
    for (var k = 11; k >= 0; k--) {
      var d = new Date(Date.UTC(an, mo - 1 - k, 15)), per = d.toISOString().slice(0, 7);
      groupes.push({ etiquette: d.toLocaleDateString("fr-FR", { month: "narrow", timeZone: "UTC" }) + (d.getUTCMonth() === 0 || k === 11 ? " " + String(d.getUTCFullYear()).slice(2) : ""), long: nomMois(per), valeurs: sommeParSource(derniersParProjet(per)) });
    }
    legende("leg-annee", series);
    barres($("g-annee"), groupes, series, "Coût API par mois sur 12 mois");
    // Crédits Mistral (90 derniers jours, un point par relevé).
    var cr = etat.d.releves.filter(function (r) { return r.source === "mistral" && r.credits_restants != null; }).slice(0, 200).reverse();
    courbes($("g-credits"), cr.map(function (r) { return { court: new Date(r.ts).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: FUSEAU }), long: dateHeure(r.ts) }; }),
      [{ nom: "Crédits", couleur: COULEURS.mistral, points: cr.map(function (r) { return r.credits_restants; }) }],
      { seuil: nombre(etat.d.reglages.seuil_recharge), label: "Évolution des crédits Mistral restants" });
  }

  // ---------------------------------------------------------------- Relevés
  function rendreReleves() {
    var tbody = vider($("table-releves").tBodies[0]);
    var liste = etat.d.relevesBruts.slice(0, etat.tousReleves ? 500 : 20);
    if (!liste.length) { tbody.appendChild(el("tr", null, [el("td", { colspan: "9", classe: "vide", texte: "Aucun relevé pour l’instant." })])); }
    liste.forEach(function (r) {
      var tr = el("tr", null, [
        el("td", { texte: dateHeure(r.ts) }), el("td", { texte: SOURCES[r.source] || r.source }), el("td", { texte: r.projet || "(global)" }),
        el("td", { classe: "num", texte: r.cout_eur == null ? "–" : eur(r.cout_eur) + (r.devise === "USD" ? " (" + r.cout_mois + " $)" : "") }),
        el("td", { classe: "num", texte: nb(r.requetes) }), el("td", { classe: "num", texte: nb(r.tokens_entree) + " / " + nb(r.tokens_sortie) }),
        el("td", { classe: "num", texte: r.credits_restants == null ? "–" : eur(r.credits_restants) }),
        el("td", { texte: { api: "Automatique", facturation: "Facture Google", manuel: "Manuel" }[r.origine] || r.origine })
      ]);
      var b = el("button", { type: "button", classe: "btn-suppr", texte: "Supprimer", "aria-label": "Supprimer le relevé du " + dateHeure(r.ts) });
      b.addEventListener("click", function () {
        if (!confirm("Supprimer ce relevé ?")) return;
        api("/releves/supprimer", { id: r.id }).then(charger).catch(function (e) { erreur(e.message); });
      });
      tr.appendChild(el("td", null, [b]));
      tbody.appendChild(tr);
    });
    var plus = $("releves-plus");
    plus.hidden = etat.d.relevesBruts.length <= 20;
    plus.textContent = etat.tousReleves ? "Afficher seulement les 20 derniers" : "Afficher tous les relevés (" + etat.d.relevesBruts.length + ")";
    var dl = vider($("projets-connus"));
    PROJETS_MISTRAL.concat(PROJETS_GEMINI).concat(etat.d.releves.map(function (r) { return r.projet; })).filter(Boolean).filter(unique)
      .forEach(function (p) { dl.appendChild(el("option", { value: p })); });
  }

  function brancherFormulaires() {
    $("form-releve").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, corps = {};
      ["source", "projet", "devise", "note"].forEach(function (k) { corps[k] = f.elements[k].value; });
      ["cout_mois", "requetes", "tokens_entree", "tokens_sortie", "credits_restants", "en_attente"].forEach(function (k) { if (f.elements[k].value !== "") corps[k] = nombre(f.elements[k].value); });
      $("r-statut").textContent = "Enregistrement…";
      api("/releves", corps).then(function () {
        $("r-statut").textContent = "Relevé enregistré.";
        ["cout_mois", "requetes", "tokens_entree", "tokens_sortie", "credits_restants", "en_attente", "note"].forEach(function (k) { f.elements[k].value = ""; });
        return charger();
      }).catch(function (err) { $("r-statut").textContent = "Refusé : " + err.message; });
    });
    $("form-reglages").addEventListener("submit", function (e) {
      e.preventDefault();
      var modeles = $("g-modeles").value.split("\n").map(function (l) {
        var p = l.split("|").map(function (x) { return x.trim(); });
        return { modele: p[0] || "", date: p[1] || "", note: p.slice(2).join(" | ") };
      }).filter(function (m) { return m.modele; });
      $("g-statut").textContent = "Enregistrement…";
      var prix = { mistral: {}, gemini: {} };
      $("g-prix").value.split("\n").forEach(function (l) {
        var p = l.split("|").map(function (x) { return x.trim(); });
        if (!p[1] || !prix[p[0]]) return;
        var v = function (x) { return x === "" || x == null ? undefined : nombre(x); };
        prix[p[0]][p[1]] = { entree: v(p[2]), sortie: v(p[3]), pages: v(p[4]) };
      });
      api("/reglages", { prix_mistral: prix.mistral, prix_gemini: prix.gemini, taux_usd_eur: $("g-taux").value, seuil_recharge: $("g-seuil").value, plafond_mensuel: $("g-plafond").value, fin_gratuit_mistral: $("g-fin").value, alertes_modeles: modeles })
        .then(function (j) { etat.d.reglages = j.reglages; $("g-statut").textContent = "Réglages enregistrés."; rendreTout(); })
        .catch(function (err) { $("g-statut").textContent = "Refusé : " + err.message; });
    });
    $("ajout-frais").addEventListener("click", function () { ajouter("frais", "frais", { libelle: "Nouveau frais", fournisseur: "", montant: 0, devise: "EUR", quantite: 1, statut: "a_prevoir", note: "", ordre: etat.d.frais.length }); });
    $("ajout-service").addEventListener("click", function () { ajouter("services", "services", { libelle: "Nouveau service", fournisseur: "", offre: "", montant: 0, devise: "EUR", periodicite: "mois", actif: 1, note: "", ordre: etat.d.services.length }); });
    $("btn-actualiser").addEventListener("click", charger);
    $("btn-google").addEventListener("click", function () {
      $("google-etat").textContent = "Lecture de la facture Google…";
      api("/google", {}).then(charger).catch(function (e) { $("google-etat").textContent = "Échec : " + e.message; });
    });
    $("releves-plus").addEventListener("click", function () { etat.tousReleves = !etat.tousReleves; rendreReleves(); });
  }

  function rendreReglages() {
    var r = etat.d.reglages;
    var champs = { "g-taux": r.taux_usd_eur, "g-seuil": r.seuil_recharge, "g-plafond": r.plafond_mensuel, "g-fin": r.fin_gratuit_mistral };
    Object.keys(champs).forEach(function (id) { if (document.activeElement !== $(id)) $(id).value = champs[id] || ""; });
    if (document.activeElement !== $("g-prix")) {
      var tous = prixMistral(), lignes = [];
      ["mistral", "gemini"].forEach(function (src) {
        Object.keys(tous[src]).forEach(function (m) { var p = tous[src][m]; lignes.push([src, m, p.entree == null ? "" : p.entree, p.sortie == null ? "" : p.sortie, p.pages == null ? "" : p.pages].join(" | ")); });
      });
      $("g-prix").value = lignes.join("\n");
    }
    var ge = null; try { ge = JSON.parse(r.google_etat || "null"); } catch (e) { ge = null; }
    $("google-etat").textContent = !ge ? "Pas encore branchée : posez le secret GCP_BILLING_SA_JSON sur le Worker (voir la procédure)."
      : ge.ok ? "Dernière lecture le " + dateHeure(ge.ts) + " : " + ge.lignes + " ligne(s), " + ge.nouveaux + " nouveau(x) relevé(s)."
      : "Échec le " + dateHeure(ge.ts) + " : " + ge.erreur;
    if (document.activeElement !== $("g-modeles")) {
      var m = []; try { m = JSON.parse(r.alertes_modeles || "[]"); } catch (e) { m = []; }
      $("g-modeles").value = m.map(function (a) { return [a.modele, a.date, a.note].join(" | "); }).join("\n");
    }
    $("exemple-curl").textContent =
      "curl -X POST " + location.origin + API + "/metrics \\\n" +
      "  -H \"Authorization: Bearer $METRICS_API_TOKEN\" \\\n" +
      "  -H \"Content-Type: application/json\" \\\n" +
      "  -d '" + JSON.stringify({
        recordedAt: "2026-12-21T09:00:00+01:00", period: "2026-12",
        mistral: { monthSpendEur: 13.5, requests: 2030, creditsRemainingEur: 19.96, pendingUsageEur: 6, autoRechargeEnabled: true },
        gemini: { monthSpendEur: 3.98, projects: [{ name: "Projet Gemininumeduc-pictos", spendEur: 3.91 }, { name: "pictoeduc-app", spendEur: 0.04 }] },
        notes: "Relevé automatique quotidien"
      }, null, 2) + "'";
  }

  // ---------------------------------------------------------------- 5. Inventaire
  var INVENTAIRE = [
    { nom: "Site numeduc.fr", couleur: "#582f87", adresse: "numeduc.fr (www redirigé) · préversion test.numeduc.fr", lignes: [
      ["Hébergement", "Cloudflare Worker « numeduc » (fichiers statiques + API) ; préversion « numeduc-preview » (10 Workers NumEduc et 6 espaces KV sur le compte)"],
      ["Données", "KV numeduc-biblio, numeduc-testeurs ; D1 numeduc-budget ; Durable Object RelaisPhoto"],
      ["Email", "Cloudflare Email Sending (contact@numeduc.fr), formulaire Contact et inscription testeurs"],
      ["Domaine / DNS", "numeduc.fr acheté chez OVHcloud, DNS chez Cloudflare"],
      ["API payantes", "Mistral (clé scanmanuscrit-web, pour Scan Manuscrit web)", true],
      ["Code", "GitHub F-Arnaud/numeduc ; publication par GitHub Actions (push sur main)"],
      ["Mesure", "Cloudflare Web Analytics"]] },
    { nom: "ExoEduc (web + version app)", couleur: "#1b4f9c", adresse: "exoeduc.numeduc.fr · app-exoeduc.numeduc.fr", lignes: [
      ["Hébergement", "Cloudflare Workers « exoeduc » et « exoeduc-app »"],
      ["Données", "KV exoeduc-biblio (bibliothèque partagée), numeduc-testeurs (accès)"],
      ["API payantes", "Mistral : clés exoeduc-web et exoeduc-app (mistral-medium-latest, relecture mistral-large-latest)", true],
      ["Code", "GitHub F-Arnaud/ExoEduc ; publication auto du web, version app par wrangler"]] },
    { nom: "PictoEduc (web + version app)", couleur: "#b0175b", adresse: "pictoeduc.numeduc.fr · app-pictoeduc.numeduc.fr", lignes: [
      ["Hébergement", "Cloudflare Workers « pictoeduc » et « pictoeduc-app »"],
      ["Données", "KV pictoeduc-biblio, numeduc-testeurs"],
      ["API payantes", "Gemini (texte et images) : projets Google « Projet Gemininumeduc-pictos », pictoeduc-web, pictoeduc-app, sur le compte de facturation Google Cloud", true],
      ["Code", "GitHub F-Arnaud/numeduc-pictos ; publication auto du web"]] },
    { nom: "TextEduc (web + version app)", couleur: "#0e6e64", adresse: "texteduc.numeduc.fr · app-texteduc.numeduc.fr (anciennes adresses numadapt redirigées)", lignes: [
      ["Hébergement", "Cloudflare Workers « texteduc » et « texteduc-app » ; relais « numadapt », « numadapt-app »"],
      ["Données", "KV numeduc-testeurs (version web)"],
      ["API payantes", "Mistral : clés numadapt-web et numadapt-app (OCR mistral-ocr, mistral-small / medium)", true],
      ["Code", "GitHub F-Arnaud/docadapt ; publication auto des deux Workers"]] },
    { nom: "FluxEduc (web, en développement)", couleur: "#7a4a1e", adresse: "numeduc.fr/fluxeduc-app (réservé à l’administrateur et aux testeurs)", lignes: [
      ["Hébergement", "Dans le Worker « numeduc » (API /api/fluxeduc) ; limites : 10 fiches par jour et par connexion, 40 pour tout le site"],
      ["Données", "KV numeduc-biblio (limites du jour), numeduc-testeurs (accès)"],
      ["API payantes", "Mistral : clé du site (scanmanuscrit-web), comptée à la clé fluxeduc-web : leçon (Mistral Medium), exercices par ExoEduc avec une relecture (Mistral Large), photos lues par Scan Manuscrit (OCR, 1 page par photo)", true],
      ["Appels internes", "ExoEduc (dans le même Worker), TextEduc (mots-clés, compté par TextEduc)"],
      ["Code", "Dépôt FluxEduc (projet à part), construit dans F-Arnaud/numeduc (public/fluxeduc-app, src/fluxeduc)"]] },
    { nom: "Scan Manuscrit web", couleur: "#4338ca", adresse: "numeduc.fr/scan-manuscrit-app", lignes: [
      ["Hébergement", "Dans le Worker « numeduc » (API /api/scan, relais photo téléphone → ordinateur)"],
      ["Données", "Durable Object RelaisPhoto (photo non stockée)"],
      ["API payantes", "Mistral : clé scanmanuscrit-web", true],
      ["Code", "GitHub F-Arnaud/numeduc"]] },
    { nom: "Scan Manuscrit Android", couleur: "#4338ca", adresse: "Google Play (test fermé), compte développeur Safe.dev", lignes: [
      ["Serveur", "Firebase projet scan-manuscrit (offre Blaze) ; fonction transcribeNote, Cloud Run europe-west1. 4 projets Firebase au total (scanbulle-htr-safedev repassé en Spark)"],
      ["Secrets", "Google Secret Manager MISTRAL_API_KEY (clé scanmanuscrit-app)"],
      ["API payantes", "Mistral (clé scanmanuscrit-app) ; projet Google « Scan Manuscrit » (Gemini)", true],
      ["Diffusion", "Google Play Console, compte Safe.dev (25 $ une fois) ; tests fermés Testers Community (14 € par appli)", true],
      ["Code", "GitHub F-Arnaud/scan-manuscrit"]] },
    { nom: "Futures applis Android (ExoEduc, PictoEduc, TextEduc)", couleur: "#d96a00", adresse: "Versions app-*.numeduc.fr emballées pour le Play Store (TWA)", lignes: [
      ["Serveur", "Les Workers app-* ci-dessus, clés IA séparées du web"],
      ["Diffusion", "Google Play Console (compte Safe.dev) ; un pack Testers Community (14 €) par appli", true]] },
    { nom: "Services transverses", couleur: "#3e1f63", adresse: "Pour toutes les briques", lignes: [
      ["Compte Cloudflare", "Offre gratuite (Workers Free) ; Workers Paid possible à 5 $/mois"],
      ["GitHub", "6 dépôts F-Arnaud, GitHub Actions"],
      ["Page Safe.dev", "F-Arnaud.github.io (GitHub Pages, app-ads.txt AdMob)"]] }
  ];
  function rendreInventaire() {
    var z = vider($("inventaire-liste"));
    INVENTAIRE.forEach(function (b) {
      var dl = el("dl");
      b.lignes.forEach(function (l) {
        var dd = el("dd", { texte: l[1] });
        if (l[2]) dd.appendChild(el("span", { classe: "brique__payant", texte: "payant" }));
        dl.appendChild(el("dt", { texte: l[0] })); dl.appendChild(dd);
      });
      var art = el("article", { classe: "brique" }, [el("h3", { texte: b.nom }), el("p", { classe: "brique__adresse", texte: b.adresse }), dl]);
      art.style.setProperty("--b-couleur", b.couleur);
      z.appendChild(art);
    });
  }

  // ---------------------------------------------------------------- Chargement et rafraîchissement
  function totaux(c) {
    $("frais-totaux").textContent = eur(c.frais.total) + " · payé " + eur(c.frais.paye) + " · à prévoir " + eur(c.frais.prevoir);
    $("services-total").textContent = eur(c.infra) + " / mois (" + eur(c.infra * 12) + " / an)";
  }
  function rendreCalculs() {
    var c = calculs();
    totaux(c); rendreParMois(c); rendreVue(c); rendreGenerations(c); rendreApplis(c);
    if (window.NumEducSynthese) window.NumEducSynthese.rendre($("vue-synthese"), etat.d, c.periode); rendreDetailApi(c); rendreSimu(); rendreGraphes(c);
  }
  function rendreTout() {
    rendreFrais(); rendrePonctuels(); rendreServices(); rendreReleves(); rendreReglages(); rendreCalculs();
  }
  function edition() {
    var a = document.activeElement;
    return a && a.closest && a.closest(".table-edit, #form-releve, #form-reglages, #form-ponctuel, .curseurs");
  }
  function charger(silencieux) {
    if (etat.chargement) return Promise.resolve();
    etat.chargement = true;
    return api("/donnees").then(function (d) {
      var premier = !etat.d;
      d.relevesBruts = d.releves.filter(estNumEduc);
      // Les estimations (statistiques Cloudflare) ne sont plus affichées nulle part : demande d'Arnaud du 23/12/2026.
      d.conso = (d.conso || []).filter(function (l) { return l.modele !== "estimation-cloudflare"; });
      etat.d = d;
      d.releves = d.relevesBruts.concat(relevesCompteur(d)).sort(function (a, b) { return a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0; });
      if (premier) lireSimu();
      erreur("");
      // Pendant une saisie, on ne redessine pas les tableaux éditables (pour ne pas perdre le curseur).
      if (silencieux === true && edition()) { rendreReleves(); rendreCalculs(); }
      else rendreTout();
      if (premier) figerMoisPasses();
      $("etat-actualise").textContent = "Données à jour à " + new Date().toLocaleTimeString("fr-FR", { timeZone: FUSEAU }) + " (actualisation automatique chaque minute).";
    }).catch(function (e) {
      erreur("Chargement impossible : " + e.message);
      $("etat-actualise").textContent = "Hors ligne.";
    }).then(function () { etat.chargement = false; });
  }

  // ---------------------------------------------------------------- Onglets (une rubrique à la fois)
  function ongletDe(hash) {
    var id = (hash || "").replace(/^#/, "");
    if (!id) return "vue";
    if (document.querySelector('.budget-onglets a[data-onglet="' + id + '"]')) return id;
    var cible = document.getElementById(id), sec = cible && cible.closest("[data-onglet]");
    return sec ? sec.getAttribute("data-onglet") : "vue";
  }
  function afficherOnglet(defiler) {
    var nom = ongletDe(location.hash);
    document.querySelectorAll(".budget-corps > [data-onglet]").forEach(function (sec) { sec.hidden = sec.getAttribute("data-onglet") !== nom; });
    document.querySelectorAll(".budget-onglets a").forEach(function (a) {
      if (a.getAttribute("data-onglet") === nom) {
        a.setAttribute("aria-current", "page");
        var ul = a.closest("ul"); if (ul) ul.scrollLeft = Math.max(0, a.offsetLeft - 16);
      } else a.removeAttribute("aria-current");
    });
    var id = location.hash.replace(/^#/, ""), cible = id && document.getElementById(id);
    if (defiler && cible && !cible.matches("[data-onglet]")) cible.scrollIntoView({ block: "start" });
    else if (defiler) { var o = document.querySelector(".budget-onglets"); if (o && o.getBoundingClientRect().top < 0) o.scrollIntoView({ block: "start" }); }
  }
  window.addEventListener("hashchange", function () { afficherOnglet(true); });
  afficherOnglet(false);

  brancherFormulaires();
  brancherSimu();
  brancherPonctuels();
  $("choix-mois").addEventListener("change", function () { if (etat.d) rendreCalculs(); });
  rendreInventaire();
  charger();
  setInterval(function () { if (!document.hidden) charger(true); }, RAFRAICHISSEMENT);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) charger(true); });
})();
