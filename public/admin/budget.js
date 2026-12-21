// Tableau de bord « Budget & suivi temps réel » (numeduc.fr/admin/budget, privé).
// Lit et écrit par /api/admin/budget/… avec la session administrateur (cookie numeduc_admin).
(function () {
  "use strict";

  var API = "/api/admin/budget";
  var RAFRAICHISSEMENT = 60 * 1000; // relecture automatique toutes les minutes (onglet visible)
  var FUSEAU = "Europe/Paris";
  var PROJETS_GEMINI = ["Gemininumeduc-pictos", "pictoeduc-app", "pictoeduc-web", "Scan Manuscrit", "vivideotheque"];
  var PROJETS_MISTRAL = ["exoeduc-web", "exoeduc-app", "numadapt-web", "numadapt-app", "scanmanuscrit-web", "scanmanuscrit-app"];
  var SOURCES = { mistral: "Mistral", gemini: "Gemini", cloudflare: "Cloudflare", firebase: "Firebase", google_cloud: "Google Cloud", autre: "Autre" };
  var COULEURS = { mistral: "var(--s-mistral)", gemini: "var(--s-gemini)", autre: "var(--s-autre)" };
  var PRIX_PACK_TEST = 14;
  var WORKERS_PAID_USD = 5;

  // Scénarios du simulateur (volumes mensuels). Coûts unitaires : repris des relevés réels quand il y en a.
  var SCENARIOS = {
    lancement: { generations: 300, images: 50, applis: 1, workers: false, firebase: 0 },
    production: { generations: 3000, images: 500, applis: 4, workers: true, firebase: 1 },
    croissance: { generations: 20000, images: 3000, applis: 5, workers: true, firebase: 5 }
  };
  var NOMS_SCENARIOS = { lancement: "Lancement", production: "Production", croissance: "Croissance" };
  var COUT_GEN_DEFAUT = 0.01;  // € par génération Mistral (rédaction medium + relecture large), estimation
  var COUT_IMG_DEFAUT = 0.035; // € par appel Gemini image, estimation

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
  function taux() { return nombre(etat.d.reglages.taux_usd_eur) || 0.86; }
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
      var k = r.source + "|" + r.projet;
      if (!vus[k]) { vus[k] = true; out.push(r); }
    });
    return out;
  }
  function sommeParSource(liste) {
    var s = { mistral: 0, gemini: 0, autre: 0 };
    liste.forEach(function (r) { s[r.source === "mistral" || r.source === "gemini" ? r.source : "autre"] += r.cout_eur || 0; });
    return s;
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
    var dernierTs = d.releves.length ? d.releves[0].ts : null;
    return {
      periode: periode, frais: frais, infra: infra, api: api, apiTotal: apiTotal, derniers: derniers,
      coutMois: apiTotal + infra, projMois: apiProjete + infra, projAn: (apiProjete + infra) * 12,
      joursMois: joursMois, credit: dernierCredit(), dernierTs: dernierTs
    };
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
    }
    if (detail) k.appendChild(el("p", { classe: "kpi__detail", texte: detail }));
    return k;
  }

  function rendreVue(c) {
    var r = etat.d.reglages, simu = resultatSimu(c);
    var seuil = nombre(r.seuil_recharge), plafond = nombre(r.plafond_mensuel);
    var z = vider($("kpis"));
    var pcPaye = c.frais.total ? Math.round(c.frais.paye / c.frais.total * 100) : 0;
    z.appendChild(kpi("Frais fixes de création", eur(c.frais.total),
      "Payé " + eur(c.frais.paye) + " · à prévoir " + eur(c.frais.prevoir), null,
      { label: pcPaye + " % payé", parts: [{ pc: pcPaye, couleur: "var(--st-ok)" }, { pc: 100 - pcPaye, couleur: "var(--st-attention)" }] }));
    z.appendChild(kpi("Coût réel de " + nomMois(c.periode), eur(c.coutMois),
      "Mistral " + eur(c.api.mistral) + " · Gemini " + eur(c.api.gemini) + (c.api.autre ? " · autres " + eur(c.api.autre) : "") +
      " · infra lissée " + eur(c.infra) + ". Dernier relevé : " + dateHeure(c.dernierTs),
      plafond && c.coutMois > plafond ? "critique" : null));
    var cr = c.credit;
    z.appendChild(kpi("Crédits Mistral restants", cr ? eur(cr.credits_restants) : "–",
      cr ? (cr.credits_restants < seuil ? "Sous le seuil de " + eur(seuil) + " : recharge à faire. " : "Recharge automatique sous " + eur(seuil) + ". ") + "Relevé du " + dateHeure(cr.ts)
         : "Aucun solde relevé pour l’instant (seuil de recharge : " + eur(seuil) + ").",
      cr && cr.credits_restants < seuil ? "critique" : null));
    z.appendChild(kpi("Projection (tendance réelle)", eur(c.projMois) + " / mois",
      eur(c.projAn) + " / an, au rythme du mois en cours.", plafond && c.projMois > plafond ? "attention" : null));
    z.appendChild(kpi("Projection scénario " + NOMS_SCENARIOS[etat.simu.nom], eur(simu.mensuel) + " / mois",
      eur(simu.annuel) + " / an · Année 1 : " + eur(simu.annee1)));
    rendreAlertes(c);
  }

  function rendreAlertes(c) {
    var r = etat.d.reglages, liste = [];
    var seuil = nombre(r.seuil_recharge), plafond = nombre(r.plafond_mensuel);
    var auj = new Date(etat.d.maintenant);
    function ajoute(niveau, texte, lien) { liste.push({ niveau: niveau, texte: texte, lien: lien }); }
    if (c.credit && c.credit.credits_restants < seuil) ajoute("critique", "Crédits Mistral à " + eur(c.credit.credits_restants) + ", sous le seuil de " + eur(seuil) + " : vérifier que la recharge automatique a bien eu lieu.", { href: "https://console.mistral.ai/billing", texte: "Facturation Mistral" });
    if (plafond && c.coutMois > plafond) ajoute("critique", "Plafond mensuel dépassé : " + eur(c.coutMois) + " pour un plafond de " + eur(plafond) + ".");
    else if (plafond && c.projMois > plafond) ajoute("attention", "Au rythme actuel, le mois finirait à " + eur(c.projMois) + ", au-dessus du plafond de " + eur(plafond) + ".");
    else if (plafond && c.coutMois > plafond * 0.8) ajoute("attention", "80 % du plafond mensuel atteint (" + eur(c.coutMois) + " sur " + eur(plafond) + ").");
    if (r.fin_gratuit_mistral) {
      var fin = new Date(r.fin_gratuit_mistral + "T00:00:00+01:00");
      var jours = Math.ceil((fin - auj) / 86400000);
      var dateFin = fin.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU });
      if (jours > 0) ajoute(jours <= 60 ? "attention" : "info", "Fin du budget gratuit Mistral le " + dateFin + " (dans " + jours + " jour" + (jours > 1 ? "s" : "") + ") : ensuite, chaque appel est facturé sur les crédits.");
      else ajoute("info", "Budget gratuit Mistral terminé depuis le " + dateFin + " : les appels sont facturés sur les crédits.");
    }
    if (!c.dernierTs) ajoute("attention", "Aucun relevé de consommation enregistré : saisissez-en un ou branchez la routine automatique (section Suivi).");
    else {
      var heures = Math.round((auj - new Date(c.dernierTs)) / 3600000);
      if (heures > 48) ajoute("attention", "Dernier relevé vieux de " + Math.round(heures / 24) + " jours : la routine automatique est peut-être arrêtée.");
    }
    var modeles = [];
    try { modeles = JSON.parse(r.alertes_modeles || "[]"); } catch (e) { modeles = []; }
    modeles.forEach(function (m) {
      var niveau = "info", txt = "Modèle " + m.modele;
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
    var ul = vider($("alertes"));
    liste.forEach(function (a) {
      var li = el("li", { classe: "alerte alerte--" + a.niveau }, [el("span", { classe: "alerte__icone", texte: noms[a.niveau] }), el("span", { texte: a.texte + " " })]);
      if (a.lien) li.lastChild.appendChild(el("a", { href: a.lien.href, target: "_blank", rel: "noopener noreferrer", texte: a.lien.texte }));
      ul.appendChild(li);
    });
  }

  // ---------------------------------------------------------------- 2 et 3. Tableaux éditables
  var minuteries = {};
  function enregistrerPlus(table, ligne, tr) {
    clearTimeout(minuteries[ligne.id]);
    minuteries[ligne.id] = setTimeout(function () {
      api("/" + table, ligne).then(function () {
        tr.classList.add("enregistre"); setTimeout(function () { tr.classList.remove("enregistre"); }, 900);
        rendreCalculs();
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
    m.forEach(function (r) {
      req += r.requetes || 0; tin += r.tokens_entree || 0; tout += r.tokens_sortie || 0;
      if (r.modeles) Object.keys(r.modeles).forEach(function (k) {
        var x = modeles[k] || (modeles[k] = { requetes: 0, cout: 0 });
        x.requetes += r.modeles[k].requetes || 0; x.cout += r.modeles[k].cout_eur || 0;
      });
    });
    zm.appendChild(chiffres([["Coût du mois", eur(c.api.mistral)], ["Requêtes", nb(req)], ["Jetons entrée / sortie", nb(tin) + " / " + nb(tout)], ["Crédits restants", c.credit ? eur(c.credit.credits_restants) : "–"]]));
    zm.appendChild(miniTable(["Clé / projet", "Coût", "Requêtes", "Relevé"], PROJETS_MISTRAL.concat(m.map(function (r) { return r.projet; })).filter(unique).map(function (p) {
      var r = m.filter(function (x) { return x.projet === p; })[0];
      return [p || "(global)", r ? eur(r.cout_eur) : "–", r ? nb(r.requetes) : "–", r ? dateHeure(r.ts) : "pas encore de relevé"];
    })));
    var noms = Object.keys(modeles);
    if (noms.length) {
      zm.appendChild(el("h5", { texte: "Par modèle" }));
      zm.appendChild(miniTable(["Modèle", "Requêtes", "Coût"], noms.map(function (k) { return [k, nb(modeles[k].requetes), eur(modeles[k].cout)]; })));
    }
    // Gemini
    var g = c.derniers.filter(function (r) { return r.source === "gemini"; });
    var zg = vider($("detail-gemini"));
    var reqG = g.reduce(function (s, r) { return s + (r.requetes || 0); }, 0);
    zg.appendChild(chiffres([["Coût du mois", eur(c.api.gemini)], ["Requêtes", nb(reqG)], ["Projets relevés", g.length + " / " + PROJETS_GEMINI.length]]));
    zg.appendChild(miniTable(["Projet Google Cloud", "Coût", "Requêtes", "Relevé"], PROJETS_GEMINI.concat(g.map(function (r) { return r.projet; })).filter(unique).map(function (p) {
      var r = g.filter(function (x) { return x.projet === p; })[0];
      return [p || "(global)", r ? eur(r.cout_eur) : "–", r ? nb(r.requetes) : "–", r ? dateHeure(r.ts) : "pas encore de relevé"];
    })));
  }
  function unique(v, i, t) { return t.indexOf(v) === i; }
  function chiffres(paires) {
    var dl = el("dl", { classe: "chiffres" });
    paires.forEach(function (p) { dl.appendChild(el("div", null, [el("dt", { texte: p[0] }), el("dd", { texte: p[1] })])); });
    return dl;
  }
  function miniTable(entetes, lignes) {
    var t = el("table", { classe: "mini-table" });
    t.appendChild(el("thead", null, [el("tr", null, entetes.map(function (h) { return el("th", { scope: "col", texte: h }); }))]));
    var tb = el("tbody");
    lignes.forEach(function (l) { tb.appendChild(el("tr", null, l.map(function (v, i) { return el("td", { texte: v, classe: i && i < l.length - 1 ? "num" : (v === "pas encore de relevé" ? "vide" : "") }); }))); });
    t.appendChild(tb);
    return t;
  }

  // ---------------------------------------------------------------- Simulateur
  function coutsUnitairesReels(c) {
    var m = c.derniers.filter(function (r) { return r.source === "mistral" && r.requetes; });
    var g = c.derniers.filter(function (r) { return r.source === "gemini" && r.requetes; });
    var f = function (l) { var req = 0, cout = 0; l.forEach(function (r) { req += r.requetes; cout += r.cout_eur || 0; }); return req >= 20 && cout > 0 ? cout / req : null; };
    return { gen: f(m), img: f(g) };
  }
  function lireSimu() {
    var s = null;
    try { s = JSON.parse(etat.d.reglages.scenario); } catch (e) { s = null; }
    if (!s || typeof s !== "object") s = { nom: etat.d.reglages.scenario in SCENARIOS ? etat.d.reglages.scenario : "lancement" };
    var base = SCENARIOS[s.nom] || SCENARIOS.lancement;
    var reels = coutsUnitairesReels(calculs());
    etat.simu = {
      nom: s.nom in SCENARIOS ? s.nom : "lancement",
      generations: s.generations != null ? s.generations : base.generations,
      images: s.images != null ? s.images : base.images,
      applis: s.applis != null ? s.applis : base.applis,
      workers: s.workers != null ? !!s.workers : base.workers,
      firebase: s.firebase != null ? s.firebase : base.firebase,
      coutGen: s.coutGen != null ? s.coutGen : Math.round((reels.gen || COUT_GEN_DEFAUT) * 10000) / 10000,
      coutImg: s.coutImg != null ? s.coutImg : Math.round((reels.img || COUT_IMG_DEFAUT) * 10000) / 10000
    };
  }
  function resultatSimu(c) {
    var s = etat.simu;
    // Infra du tableau, hors lignes « Cloudflare Workers » et « Firebase », remplacées par les réglages du scénario.
    var infraAutre = 0;
    etat.d.services.forEach(function (x) { if (!/^cloudflare workers|^firebase/i.test(x.libelle)) infraAutre += mensuelService(x); });
    var workers = s.workers ? WORKERS_PAID_USD * taux() : 0;
    var mistral = s.generations * s.coutGen, gemini = s.images * s.coutImg;
    var mensuel = mistral + gemini + workers + s.firebase + infraAutre;
    var packs = s.applis * PRIX_PACK_TEST;
    return {
      mensuel: mensuel, annuel: mensuel * 12, annee1: c.frais.horsPacks + packs + mensuel * 12,
      detail: [["API Mistral", mistral], ["API Gemini", gemini], ["Cloudflare Workers", workers], ["Firebase", s.firebase], ["Autres services (domaine lissé…)", infraAutre],
        ["Frais de création hors tests (une fois)", c.frais.horsPacks], ["Packs de tests Play Store (" + s.applis + " × 14 €)", packs]]
    };
  }
  function rendreSimu() {
    var s = etat.simu, c = calculs(), r = resultatSimu(c);
    document.querySelectorAll("input[name=scenario]").forEach(function (i) { i.checked = i.value === s.nom; });
    $("s-generations").value = s.generations; $("o-generations").textContent = nb(s.generations);
    $("s-images").value = s.images; $("o-images").textContent = nb(s.images);
    $("s-applis").value = s.applis; $("o-applis").textContent = s.applis;
    if (document.activeElement !== $("s-cout-gen")) $("s-cout-gen").value = s.coutGen;
    if (document.activeElement !== $("s-cout-img")) $("s-cout-img").value = s.coutImg;
    if (document.activeElement !== $("s-firebase")) $("s-firebase").value = s.firebase;
    $("s-workers").checked = s.workers;
    var reels = coutsUnitairesReels(c);
    $("s-aide").textContent = (reels.gen ? "Coût réel observé ce mois : " + eur(reels.gen) + " par requête Mistral. " : "Coût Mistral par génération : estimation (pas assez de relevés ce mois). ") +
      (reels.img ? "Gemini : " + eur(reels.img) + " par requête. " : "") + "Les cases Workers et Firebase remplacent ces lignes du tableau des services.";
    $("r-mensuel").textContent = eur(r.mensuel);
    $("r-annuel").textContent = eur(r.annuel);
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
        var b = SCENARIOS[i.value];
        majSimu({ nom: i.value, generations: b.generations, images: b.images, applis: b.applis, workers: b.workers, firebase: b.firebase });
      });
    });
    [["s-generations", "generations"], ["s-images", "images"], ["s-applis", "applis"]].forEach(function (p) {
      $(p[0]).addEventListener("input", function () { var o = {}; o[p[1]] = +$(p[0]).value; majSimu(o); });
    });
    [["s-cout-gen", "coutGen"], ["s-cout-img", "coutImg"], ["s-firebase", "firebase"]].forEach(function (p) {
      $(p[0]).addEventListener("input", function () { var o = {}; o[p[1]] = nombre($(p[0]).value); majSimu(o); });
    });
    $("s-workers").addEventListener("change", function () { majSimu({ workers: $("s-workers").checked }); });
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
  function legende(id, series) {
    var z = vider($(id));
    series.forEach(function (s) { var i = el("i"); i.style.background = s.couleur; z.appendChild(el("span", null, [i, s.nom])); });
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
    var W = 560, H = 240, m = { l: 56, r: 16, t: 14, b: 28 };
    var max = 0;
    series.forEach(function (s) { s.points.forEach(function (v) { if (v != null && v > max) max = v; }); });
    if (opts.seuil != null && opts.seuil > max) max = opts.seuil;
    max = echelleMax(max * 1.08);
    var c = cadre(zone, max, W, H, m, fmtAxe), n = etiquettesX.length;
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
      if (d) c.s.appendChild(svg("path", { "class": "ligne", d: d, stroke: s.couleur }));
      if (dernier !== null) {
        c.s.appendChild(svg("circle", { cx: x(dernier), cy: y(s.points[dernier]), r: 4, fill: s.couleur, stroke: "#fff", "stroke-width": 2 }));
        if (series.length <= 4) { var e = svg("text", { "class": "etiquette", x: Math.min(x(dernier) + 6, W - 40), y: y(s.points[dernier]) - 8 }); e.textContent = eur(s.points[dernier]); c.s.appendChild(e); }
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
      montrerBulle(evt, [etiquettesX[i].long].concat(series.map(function (s) { return s.nom + " : " + eur(s.points[i]); })));
    });
    zoneHover.addEventListener("pointerleave", function () { curseur.setAttribute("visibility", "hidden"); cacherBulle(); });
    c.s.appendChild(zoneHover);
  }

  // Barres empilées : groupes = [{ etiquette, long, valeurs: { cle: v } }]
  function barres(zone, groupes, series, label) {
    var W = 560, H = 240, m = { l: 56, r: 10, t: 14, b: 28 };
    var max = 0;
    groupes.forEach(function (g) { var t = 0; series.forEach(function (s) { t += g.valeurs[s.cle] || 0; }); g.total = t; if (t > max) max = t; });
    max = echelleMax(max * 1.08);
    var c = cadre(zone, max, W, H, m, fmtAxe);
    var larg = (W - m.l - m.r) / groupes.length, bw = Math.max(6, Math.min(28, larg * 0.6));
    var hPlot = H - m.t - m.b;
    groupes.forEach(function (g, i) {
      var cx = m.l + larg * (i + 0.5), base = H - m.b;
      var t = svg("text", { x: cx, y: H - 8, "text-anchor": "middle" }); t.textContent = g.etiquette; c.ax.appendChild(t);
      series.forEach(function (s) {
        var v = g.valeurs[s.cle] || 0; if (!v) return;
        var h = Math.max(1, v / max * hPlot);
        c.s.appendChild(svg("rect", { x: cx - bw / 2, y: base - h, width: bw, height: Math.max(0, h - 2), rx: 2, fill: s.couleur }));
        base -= h;
      });
      var cible = svg("rect", { x: cx - larg / 2, y: m.t, width: larg, height: hPlot, fill: "transparent" });
      cible.addEventListener("pointermove", function (evt) { montrerBulle(evt, [g.long].concat(series.map(function (s) { return s.nom + " : " + eur(g.valeurs[s.cle] || 0); }), ["Total : " + eur(g.total)])); });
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
      var vus = {}, somme = { mistral: 0, gemini: 0, autre: 0 }, existe = false;
      liste.forEach(function (r) { if (r.cout_eur == null) return; var k = r.source + "|" + r.projet; if (vus[k]) return; vus[k] = 1; existe = true; somme[r.source === "mistral" || r.source === "gemini" ? r.source : "autre"] += r.cout_eur; });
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
    var liste = etat.d.releves.slice(0, etat.tousReleves ? 500 : 20);
    if (!liste.length) { tbody.appendChild(el("tr", null, [el("td", { colspan: "9", classe: "vide", texte: "Aucun relevé pour l’instant." })])); }
    liste.forEach(function (r) {
      var tr = el("tr", null, [
        el("td", { texte: dateHeure(r.ts) }), el("td", { texte: SOURCES[r.source] || r.source }), el("td", { texte: r.projet || "(global)" }),
        el("td", { classe: "num", texte: r.cout_eur == null ? "–" : eur(r.cout_eur) + (r.devise === "USD" ? " (" + r.cout_mois + " $)" : "") }),
        el("td", { classe: "num", texte: nb(r.requetes) }), el("td", { classe: "num", texte: nb(r.tokens_entree) + " / " + nb(r.tokens_sortie) }),
        el("td", { classe: "num", texte: r.credits_restants == null ? "–" : eur(r.credits_restants) }),
        el("td", { texte: r.origine === "api" ? "Automatique" : "Manuel" })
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
    plus.hidden = etat.d.releves.length <= 20;
    plus.textContent = etat.tousReleves ? "Afficher seulement les 20 derniers" : "Afficher tous les relevés (" + etat.d.releves.length + ")";
    var dl = vider($("projets-connus"));
    PROJETS_MISTRAL.concat(PROJETS_GEMINI).concat(etat.d.releves.map(function (r) { return r.projet; })).filter(Boolean).filter(unique)
      .forEach(function (p) { dl.appendChild(el("option", { value: p })); });
  }

  function brancherFormulaires() {
    $("form-releve").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.target, corps = {};
      ["source", "projet", "devise", "note"].forEach(function (k) { corps[k] = f.elements[k].value; });
      ["cout_mois", "requetes", "tokens_entree", "tokens_sortie", "credits_restants"].forEach(function (k) { if (f.elements[k].value !== "") corps[k] = nombre(f.elements[k].value); });
      $("r-statut").textContent = "Enregistrement…";
      api("/releves", corps).then(function () {
        $("r-statut").textContent = "Relevé enregistré.";
        ["cout_mois", "requetes", "tokens_entree", "tokens_sortie", "credits_restants", "note"].forEach(function (k) { f.elements[k].value = ""; });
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
      api("/reglages", { taux_usd_eur: $("g-taux").value, seuil_recharge: $("g-seuil").value, plafond_mensuel: $("g-plafond").value, fin_gratuit_mistral: $("g-fin").value, alertes_modeles: modeles })
        .then(function (j) { etat.d.reglages = j.reglages; $("g-statut").textContent = "Réglages enregistrés."; rendreTout(); })
        .catch(function (err) { $("g-statut").textContent = "Refusé : " + err.message; });
    });
    $("ajout-frais").addEventListener("click", function () { ajouter("frais", "frais", { libelle: "Nouveau frais", fournisseur: "", montant: 0, devise: "EUR", quantite: 1, statut: "a_prevoir", note: "", ordre: etat.d.frais.length }); });
    $("ajout-service").addEventListener("click", function () { ajouter("services", "services", { libelle: "Nouveau service", fournisseur: "", offre: "", montant: 0, devise: "EUR", periodicite: "mois", actif: 1, note: "", ordre: etat.d.services.length }); });
    $("btn-actualiser").addEventListener("click", charger);
    $("releves-plus").addEventListener("click", function () { etat.tousReleves = !etat.tousReleves; rendreReleves(); });
  }

  function rendreReglages() {
    var r = etat.d.reglages;
    var champs = { "g-taux": r.taux_usd_eur, "g-seuil": r.seuil_recharge, "g-plafond": r.plafond_mensuel, "g-fin": r.fin_gratuit_mistral };
    Object.keys(champs).forEach(function (id) { if (document.activeElement !== $(id)) $(id).value = champs[id] || ""; });
    if (document.activeElement !== $("g-modeles")) {
      var m = []; try { m = JSON.parse(r.alertes_modeles || "[]"); } catch (e) { m = []; }
      $("g-modeles").value = m.map(function (a) { return [a.modele, a.date, a.note].join(" | "); }).join("\n");
    }
    $("exemple-curl").textContent =
      "curl -X POST " + location.origin + API + "/metrics \\\n" +
      "  -H \"Authorization: Bearer $BUDGET_TOKEN\" \\\n" +
      "  -H \"Content-Type: application/json\" \\\n" +
      "  -d '{\"releves\": [\n" +
      "    {\"source\": \"mistral\", \"projet\": \"exoeduc-web\", \"cout_mois\": 1.84, \"requetes\": 212,\n" +
      "     \"tokens_entree\": 410000, \"tokens_sortie\": 180000, \"credits_restants\": 23.5,\n" +
      "     \"modeles\": {\"mistral-medium-latest\": {\"requetes\": 180, \"cout\": 1.2}}},\n" +
      "    {\"source\": \"gemini\", \"projet\": \"pictoeduc-web\", \"cout_mois\": 0.92, \"devise\": \"USD\", \"requetes\": 25}\n" +
      "  ]}'";
  }

  // ---------------------------------------------------------------- 5. Inventaire
  var INVENTAIRE = [
    { nom: "Site numeduc.fr", couleur: "#582f87", adresse: "numeduc.fr (www redirigé) · préversion test.numeduc.fr", lignes: [
      ["Hébergement", "Cloudflare Worker « numeduc » (fichiers statiques + API) ; préversion « numeduc-preview »"],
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
      ["API payantes", "Gemini (texte gemini-3.5-flash-lite, images gemini-nano-banana) : projets Google pictoeduc-web, pictoeduc-app, Gemininumeduc-pictos, facturation Google Cloud liée", true],
      ["Code", "GitHub F-Arnaud/numeduc-pictos ; publication auto du web"]] },
    { nom: "TextEduc (web + version app)", couleur: "#0e6e64", adresse: "texteduc.numeduc.fr · app-texteduc.numeduc.fr (anciennes adresses numadapt redirigées)", lignes: [
      ["Hébergement", "Cloudflare Workers « texteduc » et « texteduc-app » ; relais « numadapt », « numadapt-app »"],
      ["Données", "KV numeduc-testeurs (version web)"],
      ["API payantes", "Mistral : clés numadapt-web et numadapt-app (OCR mistral-ocr, mistral-small / medium)", true],
      ["Code", "GitHub F-Arnaud/docadapt ; publication auto des deux Workers"]] },
    { nom: "Scan Manuscrit web", couleur: "#4338ca", adresse: "numeduc.fr/scan-manuscrit-app", lignes: [
      ["Hébergement", "Dans le Worker « numeduc » (API /api/scan, relais photo téléphone → ordinateur)"],
      ["Données", "Durable Object RelaisPhoto (photo non stockée)"],
      ["API payantes", "Mistral : clé scanmanuscrit-web", true],
      ["Code", "GitHub F-Arnaud/numeduc"]] },
    { nom: "Scan Manuscrit Android", couleur: "#4338ca", adresse: "Google Play (test fermé), compte développeur Safe.dev", lignes: [
      ["Serveur", "Firebase projet scan-manuscrit (offre Blaze) ; fonction transcribeNote, Cloud Run europe-west1"],
      ["Secrets", "Google Secret Manager MISTRAL_API_KEY (clé scanmanuscrit-app)"],
      ["API payantes", "Mistral (clé scanmanuscrit-app) ; projet Google « Scan Manuscrit » (Gemini)", true],
      ["Diffusion", "Google Play Console (25 $ une fois) ; pack de tests fermés Testers Community (14 €)", true],
      ["Code", "GitHub F-Arnaud/scan-manuscrit"]] },
    { nom: "Futures applis Android (ExoEduc, PictoEduc, TextEduc)", couleur: "#d96a00", adresse: "Versions app-*.numeduc.fr emballées pour le Play Store (TWA)", lignes: [
      ["Serveur", "Les Workers app-* ci-dessus, clés IA séparées du web"],
      ["Diffusion", "Google Play Console (compte Safe.dev) ; un pack Testers Community (14 €) par appli", true]] },
    { nom: "Autres projets Google Cloud", couleur: "#6b5e80", adresse: "Facturation Google Cloud du même compte", lignes: [
      ["API payantes", "Projet vivideotheque (Gemini) : compté dans la facture Google Cloud", true]] },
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
    totaux(c); rendreVue(c); rendreDetailApi(c); rendreSimu(); rendreGraphes(c);
  }
  function rendreTout() {
    rendreFrais(); rendreServices(); rendreReleves(); rendreReglages(); rendreCalculs();
  }
  function edition() {
    var a = document.activeElement;
    return a && a.closest && a.closest(".table-edit, #form-releve, #form-reglages, .curseurs");
  }
  function charger(silencieux) {
    if (etat.chargement) return Promise.resolve();
    etat.chargement = true;
    return api("/donnees").then(function (d) {
      var premier = !etat.d;
      etat.d = d;
      if (premier) lireSimu();
      erreur("");
      // Pendant une saisie, on ne redessine pas les tableaux éditables (pour ne pas perdre le curseur).
      if (silencieux === true && edition()) { rendreReleves(); rendreCalculs(); }
      else rendreTout();
      $("etat-actualise").textContent = "Données à jour à " + new Date().toLocaleTimeString("fr-FR", { timeZone: FUSEAU }) + " (actualisation automatique chaque minute).";
    }).catch(function (e) {
      erreur("Chargement impossible : " + e.message);
      $("etat-actualise").textContent = "Hors ligne.";
    }).then(function () { etat.chargement = false; });
  }

  brancherFormulaires();
  brancherSimu();
  rendreInventaire();
  charger();
  setInterval(function () { if (!document.hidden) charger(true); }, RAFRAICHISSEMENT);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) charger(true); });
})();
