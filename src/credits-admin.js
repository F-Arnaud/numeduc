// API de la page privée numeduc.fr/admin/utilisateurs (session administrateur obligatoire) :
//   GET  /api/admin/credits             réglages, comptes (solde, générations, coût) et derniers mouvements de l'administrateur
//   POST /api/admin/credits/reglages    { mode, inscription, prix, nom }
//   POST /api/admin/credits/ajuster     { email, quantite, note, demande } : quantite > 0 ajoute, < 0 retire des crédits gratuits
//   GET  /api/admin/credits/historique?email=…
//   POST /api/admin/credits/offres      { offres } : prix des comptes établissement (src/offres.js)
//   POST /api/admin/credits/packs       { packs } : packs vendus par carte aux particuliers (src/offres.js)
//   POST /api/admin/credits/prix-publics { actif } : montrer ou non les prix des formules sur les pages publiques (/api/offres)
//   POST /api/admin/credits/paiement    { email, genre: "annee" ou "recharge", personnes, demande } : paiement reçu d'un établissement
import { adminConnecte } from "./acces-testeurs.js";
import { lireReglages, preparer } from "./budget.js";
import { emailValide, json, listeFiches, memeOrigine, nettoie } from "./testeurs.js";
import { enregistrerOffres, enregistrerPacks, enregistrerPaiement, enregistrerPrixPublics, lireOffres, lirePacks } from "./offres.js";
import { COMPTE_ADMIN, lireReglagesCredits, moisParis, ouvrirCompte, preparerCredits, REGLAGES_CREDITS, rendreAbandons, reporter, solde } from "./credits.js";

const PREFIXE = "/api/admin/credits";

/** Fonction de coût en euros, avec les prix et le taux du tableau Budget. */
async function calculCout(db) {
  await preparer(db);
  const r = await lireReglages(db);
  const lire = (cle) => { try { return JSON.parse(r[cle]) || {}; } catch { return {}; } };
  const prix = { mistral: lire("prix_mistral"), gemini: lire("prix_gemini") };
  const taux = Number(r.taux_usd_eur) || 0.85;
  return (cle, entree, sortie, unites) => {
    const i = cle.indexOf("|");
    const table = prix[cle.slice(0, i)] || {};
    const p = table[cle.slice(i + 1)] || table["*"] || {};
    return ((entree / 1e6) * (p.entree || 0) + (sortie / 1e6) * (p.sortie || 0) + (unites / 1000) * (p.pages || 0)) * taux;
  };
}

async function tableau(env) {
  const db = env.BUDGET, mois = moisParis();
  await rendreAbandons(db);
  const [reglages, cout, soldes, usages, consos, ajustements, comptes, testeurs] = await Promise.all([
    lireReglagesCredits(db),
    calculCout(db),
    db.prepare("SELECT * FROM credits_comptes").all(),
    db.prepare(`SELECT compte, appli, mois = ? AS courant, SUM(type = 'generation') AS n, SUM(prix) AS credits FROM credits_mouvements
      WHERE type IN ('generation', 'document', 'option') AND statut <> 'rendu' GROUP BY compte, appli, courant`).bind(mois).all(),
    // Une génération ratée rend ses crédits mais a quand même coûté : son coût reste compté.
    db.prepare(`SELECT m.compte, m.mois = ? AS courant, j.key AS cle, SUM(json_extract(j.value, '$[0]')) AS entree,
      SUM(json_extract(j.value, '$[1]')) AS sortie, SUM(json_extract(j.value, '$[2]')) AS unites
      FROM credits_mouvements AS m, json_each(m.conso) AS j GROUP BY m.compte, courant, j.key`).bind(mois).all(),
    db.prepare("SELECT compte, ts, d_mois + d_offerts AS quantite, note FROM credits_mouvements WHERE type = 'ajustement' ORDER BY ts DESC LIMIT 20").all(),
    listeFiches(env.TESTEURS, "utilisateur:"),
    listeFiches(env.TESTEURS, "testeur:"),
  ]);
  const lignes = new Map();
  const ligne = (email) => {
    if (!lignes.has(email)) lignes.set(email, { email, nom: "", prenom: "", mois: { n: 0, credits: 0, cout: 0, applis: {} }, total: { n: 0, credits: 0, cout: 0, applis: {} } });
    return lignes.get(email);
  };
  for (const f of [...testeurs.filter((t) => t.statut === "confirme"), ...comptes]) Object.assign(ligne(f.email), { nom: f.nom || "", prenom: f.prenom || "" });
  ligne(COMPTE_ADMIN); // toujours présente, même sans génération
  const parCompte = new Map(soldes.results.map((s) => [s.compte, s]));
  for (const s of soldes.results) ligne(s.compte);
  const periodes = (l, courant) => (courant ? [l.mois, l.total] : [l.total]);
  for (const u of usages.results) for (const p of periodes(ligne(u.compte), u.courant)) {
    p.n += u.n; p.credits += u.credits; p.applis[u.appli] = (p.applis[u.appli] || 0) + u.n;
  }
  for (const c of consos.results) for (const p of periodes(ligne(c.compte), c.courant)) p.cout += cout(c.cle, c.entree, c.sortie, c.unites);
  return {
    mois, reglages, offres: await lireOffres(db), packs: await lirePacks(db),
    comptes: [...lignes.values()].map((l) => ({ ...l, solde: solde(parCompte.get(l.email), reglages) }))
      .sort((a, b) => b.mois.credits - a.mois.credits || b.total.n - a.total.n || a.nom.localeCompare(b.nom, "fr")),
    ajustements: ajustements.results,
  };
}

/** Vérifie les réglages reçus ; renvoie le nom du champ refusé, ou les valeurs à enregistrer. */
function lireNouveauxReglages(c) {
  const entier = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const v = {};
  if ("mode" in c) { if (!["compter", "bloquer"].includes(c.mode)) return "mode"; v.mode = c.mode; }
  if ("inscription" in c) { if (!entier(c.inscription, 100000)) return "inscription"; v.inscription = c.inscription; }
  if ("prix" in c) {
    v.prix = {};
    for (const a of Object.keys(REGLAGES_CREDITS.prix)) { if (!entier(c.prix && c.prix[a], 1000)) return "prix"; v.prix[a] = c.prix[a]; }
  }
  if ("nom" in c) {
    v.nom = Array.isArray(c.nom) ? c.nom.map((n) => nettoie(n, 30)) : [];
    if (v.nom.length !== 2 || !v.nom[0] || !v.nom[1]) return "nom";
  }
  return v;
}

/**
 * Ajout : toujours dans les crédits offerts. Retrait : d'abord les crédits offerts, puis ceux de l'inscription,
 * sans descendre sous zéro et sans jamais toucher aux crédits achetés. Renvoie la quantité réellement appliquée.
 * id vient de la page : un double envoi du même formulaire n'est appliqué qu'une fois.
 */
export async function ajuster(db, { id, compte, quantite, note = "" }) {
  const { inscription } = await lireReglagesCredits(db);
  if (!(await db.prepare("SELECT 1 FROM credits_mouvements WHERE id = ?").bind(id).first())) {
    await db.batch([
      ouvrirCompte(db, compte, inscription),
      db.prepare(
        `INSERT INTO credits_mouvements (id, compte, ts, mois, type, statut, d_offerts, d_mois, note)
         SELECT ?1, ?2, ?3, ?4, 'ajustement', 'fait',
           CASE WHEN ?5 > 0 THEN ?5 ELSE -MIN(-?5, offerts) END,
           CASE WHEN ?5 > 0 THEN 0 ELSE -MIN(MAX(0, -?5 - offerts), MAX(0, gratuits - pris_mois)) END, ?6
         FROM credits_comptes WHERE compte = ?2`,
      ).bind(id, compte, new Date().toISOString(), moisParis(), quantite, note),
      reporter(db, id, compte),
    ]);
  }
  return (await db.prepare("SELECT d_mois + d_offerts AS q FROM credits_mouvements WHERE id = ?").bind(id).first()).q;
}

/** Une fois par heure : l'historique est gardé 12 mois, et un compte inutilisé depuis 2 ans disparaît (comme sa fiche). */
export async function purgerCredits(db) {
  await preparerCredits(db);
  const avant = (jours) => new Date(Date.now() - jours * 86400000).toISOString();
  await db.batch([
    db.prepare("DELETE FROM credits_mouvements WHERE ts < ?").bind(avant(366)),
    db.prepare("DROP TABLE IF EXISTS credits_postes"), // consommation par personne, retirée le 28/12/2026
    db.prepare("DELETE FROM credits_comptes WHERE maj < ? AND achetes = 0").bind(avant(731)),
  ]);
}

export async function handleCreditsAdmin(request, env, url) {
  if (!env.BUDGET || !env.TESTEURS) return json({ erreur: "base_absente" }, 503);
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  if (!(await adminConnecte(request, env.TESTEURS))) return json({ erreur: "connexion" }, 401);
  const db = env.BUDGET, action = url.pathname.slice(PREFIXE.length);
  await preparerCredits(db);
  if (request.method === "GET") {
    if (action === "") return json(await tableau(env));
    if (action === "/historique") {
      const email = nettoie(url.searchParams.get("email"), 254).toLowerCase();
      const { results } = await db.prepare(`SELECT ts, type, appli, cle, statut, prix, d_mois, d_offerts, d_achetes, hors_credit, note
        FROM credits_mouvements WHERE compte = ? AND type <> 'aide' ORDER BY ts DESC LIMIT 100`).bind(email).all();
      return json({ email, mouvements: results });
    }
    return json({ erreur: "inconnu" }, 404);
  }
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  let corps;
  try { corps = await request.json(); } catch { corps = null; }
  if (!corps || typeof corps !== "object") return json({ erreur: "json" }, 400);
  if (action === "/reglages") {
    const v = lireNouveauxReglages(corps);
    if (typeof v === "string") return json({ erreur: v }, 400);
    const req = Object.entries(v).map(([cle, valeur]) => db.prepare("INSERT OR REPLACE INTO credits_reglages (cle, valeur) VALUES (?, ?)").bind(cle, JSON.stringify(valeur)));
    if (req.length) await db.batch(req);
    return json({ reglages: await lireReglagesCredits(db) });
  }
  if (action === "/offres") {
    const offres = await enregistrerOffres(db, corps.offres);
    return offres ? json({ offres }) : json({ erreur: "offres" }, 400);
  }
  if (action === "/prix-publics") {
    return typeof corps.actif === "boolean" ? json({ prix_publics: await enregistrerPrixPublics(db, corps.actif) }) : json({ erreur: "actif" }, 400);
  }
  if (action === "/packs") {
    const packs = await enregistrerPacks(db, corps.packs);
    return packs ? json({ packs }) : json({ erreur: "packs" }, 400);
  }
  if (action === "/paiement") {
    const email = nettoie(corps.email, 254).toLowerCase();
    if (!emailValide(email)) return json({ erreur: "email" }, 400);
    if (!["annee", "recharge"].includes(corps.genre)) return json({ erreur: "genre" }, 400);
    if (!/^[0-9a-f-]{36}$/.test(corps.demande || "")) return json({ erreur: "demande" }, 400);
    const { statut = 200, ...reponse } = await enregistrerPaiement(env, email, corps);
    return json(reponse, statut);
  }
  if (action === "/ajuster") {
    const compte = nettoie(corps.email, 254).toLowerCase(), quantite = corps.quantite;
    if (!emailValide(compte)) return json({ erreur: "email" }, 400);
    if (!Number.isInteger(quantite) || !quantite || Math.abs(quantite) > 10000) return json({ erreur: "quantite" }, 400);
    if (!/^[0-9a-f-]{36}$/.test(corps.demande || "")) return json({ erreur: "demande" }, 400);
    const testeur = await env.TESTEURS.get("testeur:" + compte, { type: "json" });
    if (!(testeur && testeur.statut === "confirme") && !(await env.TESTEURS.get("utilisateur:" + compte))) return json({ erreur: "inconnu" }, 404);
    return json({ applique: await ajuster(db, { id: corps.demande, compte, quantite, note: nettoie(corps.note, 200) }) });
  }
  return json({ erreur: "inconnu" }, 404);
}
