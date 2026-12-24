// Espace admin : générations et coût de chaque appli, d'un coup d'œil (web et app dans le même encart).
// Utilisé par /admin (Testeurs et accès) et /admin/budget (Vue d'ensemble), avec les données de
// /api/admin/budget/donnees (table « conso » remplie par les applis, prix et taux des réglages).
(function () {
  "use strict";
  var APPLIS = [
    { nom: "ExoEduc", couleur: "#1b4f9c", web: ["exoeduc-web"], app: ["exoeduc-app"] },
    { nom: "TextEduc", couleur: "#0e6e64", web: ["numadapt-web"], app: ["numadapt-app"] },
    { nom: "PictoEduc", couleur: "#b0175b", web: ["pictoeduc-web"], app: ["pictoeduc-app"] },
    // FluxEduc : ce qu'il consomme lui-même et ce qui passe par ExoEduc, TextEduc ou Scan (compté une seule fois).
    { nom: "FluxEduc", couleur: "#7a4a1e", web: ["fluxeduc-web", "fluxeduc-via-exoeduc", "fluxeduc-via-texteduc", "fluxeduc-via-scan"], app: null,
      note: "Pas encore de version app. Une fiche = une génération ; photos comptées depuis le 22/12." },
    // Scan Manuscrit web : 1 page lue = 1 génération depuis le 23/12 (les photos de FluxEduc vont à FluxEduc, jamais aux deux).
    // Ses appels à Mistral ne sont pas mesurés (appli gelée) : coût affiché 0 €. L'appli Android n'écrit pas dans la table.
    { nom: "Scan Manuscrit", couleur: "#4338ca", web: ["scanmanuscrit-web"], app: null, coutInconnu: true,
      note: "Pages lues sur le site comptées depuis le 23/12. Coût Mistral non mesuré (appli gelée). Appli Android pas comptée ici." }
  ];
  var ESTIME = "estimation-cloudflare";
  var fmtNb = new Intl.NumberFormat("fr-FR");
  var fmtEur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function el(tag, classe, texte) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texte != null) e.textContent = texte;
    return e;
  }
  function lire(reglages, cle) { try { return JSON.parse((reglages || {})[cle] || "{}"); } catch (e) { return {}; } }
  function nomMois(periode) {
    var p = periode.split("-");
    return new Date(Date.UTC(+p[0], +p[1] - 1, 15)).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
  }
  function periodeParis(iso) {
    return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit" }).format(iso ? new Date(iso) : new Date()).slice(0, 7);
  }

  // Une génération = uniquement ce qu'un compteur d'appli a enregistré au moment où le document est créé
  // (demande d'Arnaud du 23/12/2026 : aucun chiffre estimé, tout doit être sourcé) :
  //   - lignes « …-generation » : 1 exercice ExoEduc, 1 document TextEduc, 1 fiche FluxEduc, 1 page Scan Manuscrit web ;
  //   - PictoEduc : images rendues par Gemini (unites).
  // Les appels à l'IA (requetes des lignes de modèle) ne sont jamais des générations. Les lignes « estimation-cloudflare »
  // restent dans la base mais ne sont ni affichées ni comptées. Même règle que le compteur public (src/generations.js).
  function generations(l) {
    if (l.modele === ESTIME) return 0;
    if (/-generation$/.test(l.modele || "")) return l.requetes || 0;
    if (l.source === "gemini") return l.unites || 0;
    return 0;
  }
  /** Cumuls par clé : { cle: { mois: {g, ge, c}, total: {g, ge, c}, debut } } (g = générations, ge = dont estimées, c = coût €). */
  function cumuler(d, periode) {
    var r = d.reglages || {}, prix = { mistral: lire(r, "prix_mistral"), gemini: lire(r, "prix_gemini") };
    var taux = Number(r.taux_usd_eur) || 0.85, out = {};
    (d.conso || []).forEach(function (l) {
      if (l.modele === ESTIME) return;
      var t = out[l.projet] || (out[l.projet] = { mois: { g: 0, ge: 0, c: 0 }, total: { g: 0, ge: 0, c: 0 }, debut: l.jour });
      var p = (prix[l.source] || {})[l.modele] || (prix[l.source] || {})["*"] || {};
      var cout = l.modele === ESTIME ? 0 : ((l.tokens_entree / 1e6) * (p.entree || 0) + (l.tokens_sortie / 1e6) * (p.sortie || 0) + (l.unites / 1000) * (p.pages || 0)) * taux;
      var g = generations(l), ge = 0;
      if (g && (!t.debutGen || l.jour < t.debutGen)) t.debutGen = l.jour;
      [t.total].concat(l.jour.slice(0, 7) === periode ? [t.mois] : []).forEach(function (x) { x.g += g; x.ge += ge; x.c += cout; });
      if (l.jour < t.debut) t.debut = l.jour;
    });
    return out;
  }
  function somme(cumuls, cles, champ) {
    var s = { g: 0, ge: 0, c: 0 };
    (cles || []).forEach(function (k) { var t = cumuls[k]; if (t) { s.g += t[champ].g; s.ge += t[champ].ge; s.c += t[champ].c; } });
    return s;
  }
  function cellules(tr, s, actif, coutInconnu) {
    var gen = el("td", "num", actif ? fmtNb.format(s.g) : "–");
    if (actif && s.ge) { gen.appendChild(el("span", "synthese__estime", " dont ~" + fmtNb.format(s.ge) + " estimées")); }
    tr.appendChild(gen);
    tr.appendChild(el("td", "num", !actif ? "–" : coutInconnu ? "inconnu" : fmtEur.format(s.c)));
  }

  function jourCourt(jour) { return new Date(jour + "T12:00:00Z").toLocaleDateString("fr-FR", { timeZone: "UTC", day: "numeric", month: "numeric" }); }
  /** Premier jour enregistré par un compteur d'appli : avant, ni génération ni coût par appli n'ont été mesurés. */
  function debutCompteurs(d) {
    return (d.conso || []).reduce(function (m, l) { return l.modele !== ESTIME && (!m || l.jour < m) ? l.jour : m; }, "");
  }

  function rendre(zone, d, periode) {
    var debut = debutCompteurs(d), depuis = debut ? "Depuis le " + jourCourt(debut) : "Depuis le début";
    periode = periode || periodeParis(d.maintenant);
    var cumuls = cumuler(d, periode), grand = { mois: { g: 0, ge: 0, c: 0 }, total: { g: 0, ge: 0, c: 0 } }, premier = "";
    zone.textContent = "";
    var grille = el("div", "synthese");
    APPLIS.forEach(function (a) {
      var carte = el("article", "synthese__carte");
      carte.style.setProperty("--a-c", a.couleur);
      carte.appendChild(el("h3", "synthese__titre", a.nom));
      var t = el("table", "synthese__table"), thead = el("thead"), tr0 = el("tr"), tr1 = el("tr");
      var cg = el("colgroup"); cg.appendChild(el("col", "synthese__col-libelle"));
      for (var k = 0; k < 4; k++) cg.appendChild(el("col"));
      t.appendChild(cg);
      tr0.appendChild(el("th", "", "")); tr0.lastChild.setAttribute("rowspan", "2");
      [nomMois(periode), depuis].forEach(function (h) { var th = el("th", "", h); th.setAttribute("colspan", "2"); th.setAttribute("scope", "colgroup"); tr0.appendChild(th); });
      ["Générations", "Coût", "Générations", "Coût"].forEach(function (h) { var th = el("th", "", h); th.setAttribute("scope", "col"); tr1.appendChild(th); });
      thead.appendChild(tr0); thead.appendChild(tr1); t.appendChild(thead);
      var tb = el("tbody");
      var lignes = [["Site web", a.web], ["Appli", a.app]];
      lignes.forEach(function (l) {
        var tr = el("tr", l[0] === "Appli" ? "synthese__app" : ""), th = el("th", "", l[0]); th.setAttribute("scope", "row"); tr.appendChild(th);
        cellules(tr, somme(cumuls, l[1], "mois"), !!l[1], a.coutInconnu); cellules(tr, somme(cumuls, l[1], "total"), !!l[1], a.coutInconnu);
        tb.appendChild(tr);
      });
      var toutes = (a.web || []).concat(a.app || []);
      var tm = somme(cumuls, toutes, "mois"), tt = somme(cumuls, toutes, "total");
      var trT = el("tr", "synthese__total"), thT = el("th", "", "Total"); thT.setAttribute("scope", "row"); trT.appendChild(thT);
      cellules(trT, tm, toutes.length > 0, a.coutInconnu); cellules(trT, tt, toutes.length > 0, a.coutInconnu);
      tb.appendChild(trT); t.appendChild(tb);
      carte.appendChild(t);
      if (a.note) carte.appendChild(el("p", "synthese__note", a.note));
      ["g", "ge", "c"].forEach(function (k) { grand.mois[k] += tm[k]; grand.total[k] += tt[k]; });
      toutes.forEach(function (k) { var dg = cumuls[k] && cumuls[k].debutGen; if (dg && (!premier || dg < premier)) premier = dg; });
      grille.appendChild(carte);
    });
    // Toutes applis confondues.
    var tot = el("article", "synthese__carte synthese__carte--total");
    tot.appendChild(el("h3", "synthese__titre", "Toutes les applis"));
    var dl = el("dl", "synthese__grand");
    [[nomMois(periode), grand.mois], ["Depuis le début", grand.total]].forEach(function (p) {
      var bloc = el("div");
      bloc.appendChild(el("dt", "", p[0]));
      var dd = el("dd");
      var officiel = p[1] === grand.total && d.generations && typeof d.generations.total === "number";
      dd.appendChild(el("strong", "", fmtNb.format(officiel ? d.generations.total : p[1].g) + " générations"));
      if (officiel) dd.appendChild(el("span", "synthese__source", "dont " + fmtNb.format(d.generations.avant) + " créations d’avant les compteurs"));
      dd.appendChild(el("span", "", fmtEur.format(p[1].c) + (officiel && d.generations.avant ? " depuis le " + jourCourt(debut) : "")));
      if (officiel && d.generations.avant) dd.appendChild(el("span", "synthese__source", "coût des " + fmtNb.format(d.generations.avant) + " créations d’avant : inconnu par appli"));
      if (p[1].ge) dd.appendChild(el("span", "synthese__estime", "dont ~" + fmtNb.format(p[1].ge) + " estimées"));
      bloc.appendChild(dd); dl.appendChild(bloc);
    });
    tot.appendChild(dl);
    tot.appendChild(el("p", "synthese__note", "Coût des API d’IA seulement, calculé avec les prix des réglages du Budget." +
      " Générations : uniquement celles enregistrées une par une par le compteur de chaque appli, sans aucune estimation" +
      (premier ? " (premier document compté le " + new Date(premier + "T12:00:00Z").toLocaleDateString("fr-FR", { timeZone: "UTC" }) + ")." : ".")));
    grille.appendChild(tot);
    grille.appendChild(carteMois(d));
    zone.appendChild(grille);
    comparerAccueil(tot, grand.total.g, d.generations);
  }

  // Total officiel (src/total-generations.js, renvoyé par /api/admin/budget/donnees) : le compteur public de l'accueil
  // et de la page Applications en est une copie. Il ajoute aux générations comptées les créations d'avant les compteurs,
  // relevées une par une à la source.
  function comparerAccueil(carte, totalAdmin, g) {
    if (!g || typeof g.total !== "number") return;
    var p = el("p", "synthese__note");
    p.appendChild(el("strong", "", "Total officiel (repris par l’accueil) : " + fmtNb.format(g.total) + " générations"));
    p.appendChild(document.createTextNode(" = " + fmtNb.format(g.comptees) + " comptées par les applis + " + fmtNb.format(g.avant) + " créations d’avant les compteurs, relevées à la source :"));
    var ul = el("ul", "synthese__avant");
    (g.detail_avant || []).forEach(function (a) { ul.appendChild(el("li", "", a.appli + " : " + fmtNb.format(a.nombre) + " (" + a.source + ")")); });
    carte.appendChild(p); carte.appendChild(ul);
    if (g.comptees !== totalAdmin) carte.appendChild(el("p", "synthese__note", "Écart entre " + fmtNb.format(g.comptees) + " et le total ci-dessus (" + fmtNb.format(totalAdmin) + ") : données en cours de mise à jour, recharger la page."));
  }

  // ------------------------------------------------ Coût réel des API, mois par mois, depuis septembre 2026
  // Uniquement des montants sourcés : relevés de la console Mistral (et son export d'usage), export de facturation
  // Google (sinon relevé saisi). Ce que les compteurs des applis ont rattaché à une appli est retranché ; le reste va dans
  // « Autre / utilisation inconnue ». Sans source : « inconnu », jamais une estimation. Les recharges Mistral sont des
  // paiements (onglet Mois par mois), pas une consommation : elles ne sont pas comptées ici.
  var DEBUT_SUIVI = "2026-09";
  var NUMEDUC = /numeduc|pictoeduc|exoeduc|fluxeduc|texteduc|numadapt|scan[- ]?manuscrit|scanmanuscrit/i;
  function moisDepuis(debut, fin) {
    var out = [], y = +debut.slice(0, 4), m = +debut.slice(5, 7);
    while (true) { var p = y + "-" + (m < 10 ? "0" : "") + m; out.push(p); if (p >= fin) break; m++; if (m > 12) { m = 1; y++; } }
    return out;
  }
  function dernier(lignes) { return lignes.slice().sort(function (x, y) { return x.ts < y.ts ? 1 : -1; })[0]; }
  function coutMistral(releves, periode) {
    var l = dernier(releves.filter(function (r) { return r.source === "mistral" && !r.projet && r.periode === periode && r.cout_eur != null; }));
    return l ? { v: Number(l.cout_eur), jour: jourParis(l.ts), src: l.origine === "manuel" && /export/i.test(l.note || "") ? "export Mistral" : "console Mistral, relevé du " + new Date(l.ts).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "numeric" }) } : null;
  }
  function coutGoogle(releves, periode) {
    var lignes = releves.filter(function (r) { return (r.source === "gemini" || r.source === "google_cloud") && r.periode === periode && r.projet && NUMEDUC.test(r.projet) && r.cout_eur != null; });
    var fact = lignes.filter(function (r) { return r.origine === "facturation"; }), base = fact.length ? fact : lignes;
    if (!base.length) return null;
    var parProjet = {};
    base.forEach(function (r) { var k = r.source + "|" + r.projet; if (!parProjet[k] || r.ts > parProjet[k].ts) parProjet[k] = r; });
    var v = 0; Object.keys(parProjet).forEach(function (k) { v += Number(parProjet[k].cout_eur) || 0; });
    return { v: v, jour: jourParis(dernier(base).ts), src: fact.length ? "facturation Google" : "relevé Google" };
  }
  function jourParis(iso) { return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)); }
  function carteMois(d) {
    var r = d.reglages || {}, prix = { mistral: lire(r, "prix_mistral"), gemini: lire(r, "prix_gemini") }, taux = Number(r.taux_usd_eur) || 0.85;
    var releves = d.releves || [], fin = periodeParis(d.maintenant), compte = {}, lignesMois = {}, gens = {}, premier = "";
    (d.conso || []).forEach(function (l) {
      if (l.modele === ESTIME) return;
      var p = (prix[l.source] || {})[l.modele] || (prix[l.source] || {})["*"] || {}, m = l.jour.slice(0, 7);
      var cout = ((l.tokens_entree / 1e6) * (p.entree || 0) + (l.tokens_sortie / 1e6) * (p.sortie || 0) + (l.unites / 1000) * (p.pages || 0)) * taux;
      compte[m] = (compte[m] || 0) + cout;
      (lignesMois[m] = lignesMois[m] || []).push({ source: l.source, jour: l.jour, cout: cout });
      var g = generations(l);
      if (g) { gens[m] = (gens[m] || 0) + g; if (!premier || l.jour < premier) premier = l.jour; }
    });
    var carte = el("article", "synthese__carte synthese__carte--large");
    carte.appendChild(el("h3", "synthese__titre", "Coût réel des API, mois par mois"));
    var boite = el("div", "synthese__defile"), t = el("table", "synthese__table synthese__table--mois"), th = el("thead"), tr = el("tr");
    ["Mois", "Mistral", "Google (Gemini)", "Total", "Rattaché à une appli", "Autre / utilisation inconnue", "Générations comptées"].forEach(function (h) {
      var c = el("th", "", h); c.setAttribute("scope", "col"); tr.appendChild(c); });
    th.appendChild(tr); t.appendChild(th);
    var tb = el("tbody"), mPremier = premier.slice(0, 7);
    moisDepuis(DEBUT_SUIVI, fin).forEach(function (m) {
      var mi = coutMistral(releves, m), go = coutGoogle(releves, m), att = compte[m] || 0, ligne = el("tr");
      var l0 = el("th", "", nomMois(m)); l0.setAttribute("scope", "row"); ligne.appendChild(l0);
      [mi, go].forEach(function (x) {
        var c = el("td", "num", x ? fmtEur.format(x.v) : "inconnu");
        if (x) c.appendChild(el("span", "synthese__source", x.src));
        ligne.appendChild(c);
      });
      var total = mi && go ? mi.v + go.v : null;
      ligne.appendChild(el("td", "num", total != null ? fmtEur.format(total) : "inconnu"));
      ligne.appendChild(el("td", "num", fmtEur.format(att)));
      // Un relevé ne contient que les dépenses faites avant lui : ce que les applis ont compté le jour même ou après
      // n'en est pas retranché, sinon le reste serait trop petit.
      var dedans = 0;
      if (total != null) (lignesMois[m] || []).forEach(function (x) { if (x.jour < (x.source === "mistral" ? mi : go).jour) dedans += x.cout; });
      var reste = el("td", "num", total != null ? fmtEur.format(Math.max(0, total - dedans)) : "inconnu");
      if (total != null && att - dedans >= 0.005) reste.appendChild(el("span", "synthese__source", fmtEur.format(att - dedans) + " comptés par les applis depuis les relevés, pas encore dans le total"));
      ligne.appendChild(reste);
      var g = el("td", "num", !mPremier || m < mPremier ? "inconnu" : fmtNb.format(gens[m] || 0));
      if (m === mPremier) g.appendChild(el("span", "synthese__source", "depuis le " + new Date(premier + "T12:00:00Z").toLocaleDateString("fr-FR", { timeZone: "UTC" })));
      ligne.appendChild(g);
      tb.appendChild(ligne);
    });
    t.appendChild(tb); boite.appendChild(t); carte.appendChild(boite);
    carte.appendChild(el("p", "synthese__note", "Montants des consoles et factures, sans estimation. « Rattaché à une appli » = coût calculé à partir des " +
      "jetons, pages et images enregistrés par les compteurs des applis ; le reste du montant réel va dans « Autre / utilisation inconnue ». " +
      "« inconnu » = aucune source pour ce mois. Les recharges Mistral sont des paiements, pas une consommation : elles sont dans l’onglet Mois par mois du Budget."));
    return carte;
  }

  /** Pour /admin : charge les données du Budget puis affiche (rien si la session admin manque). */
  function charger(zone) {
    return fetch("/api/admin/budget/donnees", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(function (d) { rendre(zone, d); zone.hidden = false; })
      .catch(function () { zone.textContent = ""; zone.appendChild(el("p", "note", "Les chiffres de consommation n’ont pas pu être chargés.")); });
  }

  window.NumEducSynthese = { rendre: rendre, charger: charger };
})();
