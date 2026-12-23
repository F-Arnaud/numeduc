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
    { nom: "Scan Manuscrit", couleur: "#4338ca", web: ["scanmanuscrit-web"], app: null,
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

  /** Cumuls par clé : { cle: { mois: {g, ge, c}, total: {g, ge, c}, debut } } (g = générations, ge = dont estimées, c = coût €). */
  function cumuler(d, periode) {
    var r = d.reglages || {}, prix = { mistral: lire(r, "prix_mistral"), gemini: lire(r, "prix_gemini") };
    var taux = Number(r.taux_usd_eur) || 0.85, out = {};
    (d.conso || []).forEach(function (l) {
      var t = out[l.projet] || (out[l.projet] = { mois: { g: 0, ge: 0, c: 0 }, total: { g: 0, ge: 0, c: 0 }, debut: l.jour });
      var p = (prix[l.source] || {})[l.modele] || (prix[l.source] || {})["*"] || {};
      var cout = l.modele === ESTIME ? 0 : ((l.tokens_entree / 1e6) * (p.entree || 0) + (l.tokens_sortie / 1e6) * (p.sortie || 0) + (l.unites / 1000) * (p.pages || 0)) * taux;
      var g = /ocr/i.test(l.modele || "") ? 0 : (l.source === "gemini" ? l.unites || 0 : l.requetes || 0);
      var ge = l.modele === ESTIME ? g : 0;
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
  function cellules(tr, s, actif) {
    var gen = el("td", "num", actif ? fmtNb.format(s.g) : "–");
    if (actif && s.ge) { gen.appendChild(el("span", "synthese__estime", " dont ~" + fmtNb.format(s.ge) + " estimées")); }
    tr.appendChild(gen);
    tr.appendChild(el("td", "num", actif ? fmtEur.format(s.c) : "–"));
  }

  function rendre(zone, d, periode) {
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
      [nomMois(periode), "Depuis le début"].forEach(function (h) { var th = el("th", "", h); th.setAttribute("colspan", "2"); th.setAttribute("scope", "colgroup"); tr0.appendChild(th); });
      ["Générations", "Coût", "Générations", "Coût"].forEach(function (h) { var th = el("th", "", h); th.setAttribute("scope", "col"); tr1.appendChild(th); });
      thead.appendChild(tr0); thead.appendChild(tr1); t.appendChild(thead);
      var tb = el("tbody");
      var lignes = [["Site web", a.web], ["Appli", a.app]];
      lignes.forEach(function (l) {
        var tr = el("tr", l[0] === "Appli" ? "synthese__app" : ""), th = el("th", "", l[0]); th.setAttribute("scope", "row"); tr.appendChild(th);
        cellules(tr, somme(cumuls, l[1], "mois"), !!l[1]); cellules(tr, somme(cumuls, l[1], "total"), !!l[1]);
        tb.appendChild(tr);
      });
      var toutes = (a.web || []).concat(a.app || []);
      var tm = somme(cumuls, toutes, "mois"), tt = somme(cumuls, toutes, "total");
      var trT = el("tr", "synthese__total"), thT = el("th", "", "Total"); thT.setAttribute("scope", "row"); trT.appendChild(thT);
      cellules(trT, tm, toutes.length > 0); cellules(trT, tt, toutes.length > 0);
      tb.appendChild(trT); t.appendChild(tb);
      carte.appendChild(t);
      if (a.note) carte.appendChild(el("p", "synthese__note", a.note));
      ["g", "ge", "c"].forEach(function (k) { grand.mois[k] += tm[k]; grand.total[k] += tt[k]; });
      toutes.forEach(function (k) { if (cumuls[k] && (!premier || cumuls[k].debut < premier)) premier = cumuls[k].debut; });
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
      dd.appendChild(el("strong", "", fmtNb.format(p[1].g) + " générations"));
      dd.appendChild(el("span", "", fmtEur.format(p[1].c)));
      if (p[1].ge) dd.appendChild(el("span", "synthese__estime", "dont ~" + fmtNb.format(p[1].ge) + " estimées"));
      bloc.appendChild(dd); dl.appendChild(bloc);
    });
    tot.appendChild(dl);
    tot.appendChild(el("p", "synthese__note", "Coût des API d’IA seulement, calculé avec les prix des réglages du Budget." +
      (premier ? " Comptage depuis le " + new Date(premier + "T12:00:00Z").toLocaleDateString("fr-FR", { timeZone: "UTC" }) + "." : "") +
      " « Estimées » : générations du 22/11 au 21/12 lues dans les statistiques Cloudflare (arrondies, sans coût)."));
    grille.appendChild(tot);
    zone.appendChild(grille);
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
