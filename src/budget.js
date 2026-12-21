// Tableau de bord « Budget & suivi temps réel » (page privée numeduc.fr/admin/budget).
//
// Accès :
//   - la page /admin/budget et ses fichiers (/admin/…) ne sont servis qu'avec la session
//     administrateur (cookie numeduc_admin posé par numeduc.fr/admin, voir acces-testeurs.js) ;
//   - l'interface lit et écrit par /api/admin/budget/… avec cette même session ;
//   - une routine automatique pousse ses relevés par POST /api/admin/budget/metrics avec
//     « Authorization: Bearer <BUDGET_TOKEN> » (secret Cloudflare du Worker, jamais dans le dépôt).
//
// Stockage : base Cloudflare D1 liée sous le nom BUDGET (« numeduc-budget » ; préversion :
// « numeduc-preview-budget »). Les tables sont créées au premier appel et pré-remplies une seule fois.
//   frais     coûts ponctuels de création (Payé / À prévoir)
//   services  coûts récurrents d'infrastructure (mensuels ou annuels, lissés par mois)
//   releves   relevés horodatés de consommation des API (Mistral, Gemini…), cumul du mois à date
//   reglages  taux USD→EUR, seuil de recharge Mistral, plafond mensuel, scénario, alertes de modèles

import { adminConnecte } from "./acces-testeurs.js";

const PREFIXE = "/api/admin/budget";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function memeOrigine(request) {
  const o = request.headers.get("Origin");
  if (!o) return true;
  try { return new URL(o).host === new URL(request.url).host; } catch { return false; }
}

function egal(a, b) {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function texte(v, max = 200) {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
}
function nombre(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
function entier(v) {
  const n = nombre(v);
  return n === null ? null : Math.round(n);
}
function idNouveau() {
  return crypto.randomUUID().slice(0, 8);
}

// ------------------------------------------------------------------ Schéma et données de départ

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS frais (
    id TEXT PRIMARY KEY, libelle TEXT NOT NULL, categorie TEXT, fournisseur TEXT,
    montant REAL NOT NULL DEFAULT 0, devise TEXT NOT NULL DEFAULT 'EUR', quantite INTEGER NOT NULL DEFAULT 1,
    statut TEXT NOT NULL DEFAULT 'a_prevoir', date TEXT, note TEXT, ordre INTEGER NOT NULL DEFAULT 0, maj TEXT)`,
  `CREATE TABLE IF NOT EXISTS services (
    id TEXT PRIMARY KEY, libelle TEXT NOT NULL, categorie TEXT, fournisseur TEXT, offre TEXT,
    montant REAL NOT NULL DEFAULT 0, devise TEXT NOT NULL DEFAULT 'EUR', periodicite TEXT NOT NULL DEFAULT 'mois',
    actif INTEGER NOT NULL DEFAULT 1, note TEXT, ordre INTEGER NOT NULL DEFAULT 0, maj TEXT)`,
  `CREATE TABLE IF NOT EXISTS releves (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, periode TEXT NOT NULL, source TEXT NOT NULL,
    projet TEXT NOT NULL DEFAULT '', cout_mois REAL, devise TEXT NOT NULL DEFAULT 'EUR', cout_eur REAL,
    requetes INTEGER, tokens_entree INTEGER, tokens_sortie INTEGER, credits_restants REAL,
    modeles TEXT, origine TEXT NOT NULL DEFAULT 'api', note TEXT)`,
  `CREATE INDEX IF NOT EXISTS releves_periode ON releves (periode, source, projet, ts)`,
  `CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)`,
];

// Montants de départ : prix publics relevés en décembre 2026, à corriger dans le tableau si besoin.
const FRAIS_DEPART = [
  ["Nom de domaine numeduc.fr (achat, 1re année)", "Domaine", "OVHcloud", 5.99, "EUR", 1, "paye", "Prix public OVHcloud 1re année (TTC) : à corriger avec la facture."],
  ["Compte développeur Google Play Console", "Play Store", "Google", 25, "USD", 1, "paye", "Paiement unique, compte Safe.dev."],
  ["Pack de tests fermés : Scan Manuscrit", "Play Store", "Testers Community", 14, "EUR", 1, "a_prevoir", "14 € TTC par application Android."],
  ["Pack de tests fermés : ExoEduc", "Play Store", "Testers Community", 14, "EUR", 1, "a_prevoir", "14 € TTC par application Android."],
  ["Pack de tests fermés : PictoEduc", "Play Store", "Testers Community", 14, "EUR", 1, "a_prevoir", "14 € TTC par application Android."],
  ["Pack de tests fermés : TextEduc", "Play Store", "Testers Community", 14, "EUR", 1, "a_prevoir", "14 € TTC par application Android."],
];

const SERVICES_DEPART = [
  ["Cloudflare Workers (site + 8 Workers des applis)", "Hébergement", "Cloudflare", "Free", 0, "USD", "mois", "Offre Workers Paid : 5 $/mois (plus de temps de calcul et de requêtes)."],
  ["Cloudflare KV, D1, Durable Objects", "Données", "Cloudflare", "Free", 0, "USD", "mois", "Inclus dans l'offre gratuite tant que les quotas ne sont pas dépassés."],
  ["Cloudflare DNS et routage email (contact@numeduc.fr)", "Email", "Cloudflare", "Gratuit", 0, "EUR", "mois", "Email Routing et Email Sending."],
  ["Firebase (Scan Manuscrit Android)", "Android", "Google Firebase", "Blaze (pay-as-you-go)", 0, "EUR", "mois", "Blaze garde le quota gratuit de Spark ; payé seulement au-delà."],
  ["Google Cloud (Cloud Run, Secret Manager, Artifact Registry)", "Android", "Google Cloud", "Paiement à l'usage", 0, "EUR", "mois", "Fonction transcribeNote (europe-west1)."],
  ["Renouvellement du domaine numeduc.fr", "Domaine", "OVHcloud", "Annuel", 9.35, "EUR", "an", "Prix public OVHcloud du renouvellement (TTC), lissé par mois."],
  ["GitHub (dépôts et publication automatique)", "Code", "GitHub", "Free", 0, "USD", "mois", "Actions gratuites dans la limite du plan."],
];

const REGLAGES_DEPART = {
  taux_usd_eur: "0.86",
  seuil_recharge: "10",
  plafond_mensuel: "30",
  fin_gratuit_mistral: "2027-01-01",
  scenario: "lancement",
  alertes_modeles: JSON.stringify([
    { modele: "Mistral et Gemini", date: "", note: "Vérifier chaque mois les pages de dépréciation des modèles utilisés (mistral-medium-latest, mistral-large-latest, mistral-small-latest, mistral-ocr, gemini-3.5-flash-lite, gemini-nano-banana)." },
  ]),
};

let schemaPret = false;

async function preparer(db) {
  if (schemaPret) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  const deja = await db.prepare("SELECT valeur FROM reglages WHERE cle = 'initialise'").first();
  if (!deja) {
    const maintenant = new Date().toISOString();
    const req = [];
    FRAIS_DEPART.forEach((f, i) => req.push(db.prepare(
      "INSERT INTO frais (id, libelle, categorie, fournisseur, montant, devise, quantite, statut, note, ordre, maj) VALUES (?,?,?,?,?,?,?,?,?,?,?)"
    ).bind(idNouveau(), f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7], i, maintenant)));
    SERVICES_DEPART.forEach((s, i) => req.push(db.prepare(
      "INSERT INTO services (id, libelle, categorie, fournisseur, offre, montant, devise, periodicite, note, ordre, maj) VALUES (?,?,?,?,?,?,?,?,?,?,?)"
    ).bind(idNouveau(), s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], i, maintenant)));
    for (const [cle, valeur] of Object.entries(REGLAGES_DEPART)) {
      req.push(db.prepare("INSERT OR IGNORE INTO reglages (cle, valeur) VALUES (?, ?)").bind(cle, valeur));
    }
    req.push(db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('initialise', ?)").bind(maintenant));
    await db.batch(req);
  }
  schemaPret = true;
}

async function lireReglages(db) {
  const { results } = await db.prepare("SELECT cle, valeur FROM reglages").all();
  const r = { ...REGLAGES_DEPART };
  for (const l of results) r[l.cle] = l.valeur;
  return r;
}

// ------------------------------------------------------------------ Relevés de consommation

const SOURCES = new Set(["mistral", "gemini", "cloudflare", "firebase", "google_cloud", "autre"]);

// Un relevé = la consommation cumulée du mois (periode AAAA-MM) pour une source et un projet,
// à l'instant ts. Le plus récent relevé de chaque couple (source, projet) fait foi pour le mois.
function lireReleve(brut, taux, origine) {
  const source = texte(brut.source, 30).toLowerCase();
  if (!SOURCES.has(source)) return { erreur: "source (mistral, gemini, cloudflare, firebase, google_cloud ou autre)" };
  let ts = brut.ts ? new Date(brut.ts) : new Date();
  if (Number.isNaN(ts.getTime())) return { erreur: "ts (date ISO 8601)" };
  if (ts.getTime() > Date.now() + 5 * 60 * 1000) ts = new Date();
  const periode = /^\d{4}-\d{2}$/.test(brut.periode || "") ? brut.periode : ts.toISOString().slice(0, 7);
  const devise = texte(brut.devise, 3).toUpperCase() === "USD" ? "USD" : "EUR";
  const cout = nombre(brut.cout_mois);
  const credits = nombre(brut.credits_restants);
  if (cout === null && credits === null && entier(brut.requetes) === null) {
    return { erreur: "au moins cout_mois, credits_restants ou requetes" };
  }
  const conv = (v) => (v === null ? null : Math.round((devise === "USD" ? v * taux : v) * 10000) / 10000);
  let modeles = null;
  if (brut.modeles && typeof brut.modeles === "object") {
    const propre = {};
    for (const [nom, d] of Object.entries(brut.modeles).slice(0, 40)) {
      if (!d || typeof d !== "object") continue;
      propre[texte(nom, 80)] = {
        requetes: entier(d.requetes),
        tokens_entree: entier(d.tokens_entree),
        tokens_sortie: entier(d.tokens_sortie),
        cout_eur: conv(nombre(d.cout)),
      };
    }
    modeles = JSON.stringify(propre);
  }
  return {
    ts: ts.toISOString(), periode, source, projet: texte(brut.projet, 80),
    cout_mois: cout, devise, cout_eur: conv(cout),
    requetes: entier(brut.requetes), tokens_entree: entier(brut.tokens_entree), tokens_sortie: entier(brut.tokens_sortie),
    credits_restants: conv(credits), modeles, origine, note: texte(brut.note, 300),
  };
}

async function enregistrerReleves(db, liste, origine) {
  const reglages = await lireReglages(db);
  const taux = nombre(reglages.taux_usd_eur) || 0.86;
  const propres = [];
  for (let i = 0; i < liste.length; i++) {
    const r = lireReleve(liste[i] || {}, taux, origine);
    if (r.erreur) return { erreur: `relevé ${i + 1} : ${r.erreur}` };
    propres.push(r);
  }
  await db.batch(propres.map((r) => db.prepare(
    `INSERT INTO releves (ts, periode, source, projet, cout_mois, devise, cout_eur, requetes, tokens_entree, tokens_sortie,
      credits_restants, modeles, origine, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(r.ts, r.periode, r.source, r.projet, r.cout_mois, r.devise, r.cout_eur, r.requetes, r.tokens_entree,
    r.tokens_sortie, r.credits_restants, r.modeles, r.origine, r.note)));
  return { enregistres: propres.length };
}

// ------------------------------------------------------------------ Lecture de tout le tableau

async function donnees(db) {
  const debut = new Date(Date.now() - 400 * 86400 * 1000).toISOString();
  const [frais, services, releves, reglages] = await Promise.all([
    db.prepare("SELECT * FROM frais ORDER BY ordre, libelle").all(),
    db.prepare("SELECT * FROM services ORDER BY ordre, libelle").all(),
    db.prepare("SELECT * FROM releves WHERE ts >= ? ORDER BY ts DESC LIMIT 5000").bind(debut).all(),
    lireReglages(db),
  ]);
  return {
    maintenant: new Date().toISOString(),
    frais: frais.results,
    services: services.results,
    releves: releves.results.map((r) => ({ ...r, modeles: r.modeles ? JSON.parse(r.modeles) : null })),
    reglages,
  };
}

// ------------------------------------------------------------------ Écritures depuis l'interface

const CHAMPS_FRAIS = {
  libelle: (v) => texte(v, 160), categorie: (v) => texte(v, 60), fournisseur: (v) => texte(v, 80),
  montant: (v) => nombre(v) ?? 0, devise: (v) => (texte(v, 3).toUpperCase() === "USD" ? "USD" : "EUR"),
  quantite: (v) => Math.max(0, entier(v) ?? 1), statut: (v) => (v === "paye" ? "paye" : "a_prevoir"),
  date: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null), note: (v) => texte(v, 400), ordre: (v) => entier(v) ?? 0,
};
const CHAMPS_SERVICES = {
  libelle: (v) => texte(v, 160), categorie: (v) => texte(v, 60), fournisseur: (v) => texte(v, 80), offre: (v) => texte(v, 80),
  montant: (v) => nombre(v) ?? 0, devise: (v) => (texte(v, 3).toUpperCase() === "USD" ? "USD" : "EUR"),
  periodicite: (v) => (v === "an" ? "an" : "mois"), actif: (v) => (v === false || v === 0 || v === "0" ? 0 : 1),
  note: (v) => texte(v, 400), ordre: (v) => entier(v) ?? 0,
};
const REGLAGES_MODIFIABLES = {
  taux_usd_eur: (v) => { const n = nombre(v); return n && n > 0.3 && n < 3 ? String(n) : null; },
  seuil_recharge: (v) => { const n = nombre(v); return n !== null && n >= 0 ? String(n) : null; },
  plafond_mensuel: (v) => { const n = nombre(v); return n !== null && n >= 0 ? String(n) : null; },
  fin_gratuit_mistral: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null),
  scenario: (v) => (typeof v === "string" && v.length < 4000 ? v : null),
  alertes_modeles: (v) => {
    if (!Array.isArray(v)) return null;
    return JSON.stringify(v.slice(0, 30).map((a) => ({
      modele: texte(a && a.modele, 80), date: /^\d{4}-\d{2}-\d{2}$/.test((a && a.date) || "") ? a.date : "", note: texte(a && a.note, 300),
    })).filter((a) => a.modele));
  },
};

async function enregistrerLigne(db, table, champs, corps) {
  const id = /^[a-z0-9-]{4,40}$/.test(corps.id || "") ? corps.id : null;
  const valeurs = {};
  for (const [c, f] of Object.entries(champs)) if (c in corps) valeurs[c] = f(corps[c]);
  valeurs.maj = new Date().toISOString();
  if (id) {
    const cols = Object.keys(valeurs);
    const res = await db.prepare(`UPDATE ${table} SET ${cols.map((c) => c + " = ?").join(", ")} WHERE id = ?`)
      .bind(...cols.map((c) => valeurs[c]), id).run();
    if (!res.meta.changes) return { erreur: "introuvable", statut: 404 };
    return { id };
  }
  if (!valeurs.libelle) return { erreur: "libelle", statut: 400 };
  const nouvel = idNouveau();
  for (const [c, f] of Object.entries(champs)) if (!(c in valeurs)) valeurs[c] = f(undefined);
  const cols = Object.keys(valeurs);
  await db.prepare(`INSERT INTO ${table} (id, ${cols.join(", ")}) VALUES (?, ${cols.map(() => "?").join(", ")})`)
    .bind(nouvel, ...cols.map((c) => valeurs[c])).run();
  return { id: nouvel };
}

// ------------------------------------------------------------------ Aiguillage

export async function handleBudget(request, env, url) {
  if (!env.BUDGET) return json({ erreur: "base_absente" }, 503);
  const action = url.pathname.slice(PREFIXE.length) || "/";
  const db = env.BUDGET;

  // Routine automatique : seul point d'entrée sans session, protégé par le jeton Bearer.
  if (action === "/metrics") {
    if (request.method !== "POST") return json({ erreur: "methode" }, 405);
    const auth = request.headers.get("Authorization") || "";
    const jeton = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (!env.BUDGET_TOKEN || env.BUDGET_TOKEN.length < 24 || !egal(env.BUDGET_TOKEN, jeton)) {
      return json({ erreur: "jeton" }, 401);
    }
    let corps;
    try { corps = await request.json(); } catch { return json({ erreur: "json" }, 400); }
    const liste = Array.isArray(corps) ? corps : Array.isArray(corps.releves) ? corps.releves : [corps];
    if (!liste.length || liste.length > 100) return json({ erreur: "entre 1 et 100 relevés" }, 400);
    await preparer(db);
    const r = await enregistrerReleves(db, liste, "api");
    return json(r, r.erreur ? 400 : 201);
  }

  // Tout le reste : session administrateur de numeduc.fr/admin.
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  if (!(await adminConnecte(request, env.TESTEURS))) return json({ erreur: "connexion" }, 401);
  await preparer(db);

  if (action === "/donnees" && request.method === "GET") return json(await donnees(db));
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  let corps;
  try { corps = await request.json(); } catch { return json({ erreur: "json" }, 400); }

  if (action === "/frais") {
    const r = await enregistrerLigne(db, "frais", CHAMPS_FRAIS, corps);
    return json(r, r.statut || 200);
  }
  if (action === "/frais/supprimer") {
    await db.prepare("DELETE FROM frais WHERE id = ?").bind(String(corps.id || "")).run();
    return json({ ok: true });
  }
  if (action === "/services") {
    const r = await enregistrerLigne(db, "services", CHAMPS_SERVICES, corps);
    return json(r, r.statut || 200);
  }
  if (action === "/services/supprimer") {
    await db.prepare("DELETE FROM services WHERE id = ?").bind(String(corps.id || "")).run();
    return json({ ok: true });
  }
  if (action === "/releves") {
    const r = await enregistrerReleves(db, [corps], "manuel");
    return json(r, r.erreur ? 400 : 201);
  }
  if (action === "/releves/supprimer") {
    await db.prepare("DELETE FROM releves WHERE id = ?").bind(entier(corps.id) ?? -1).run();
    return json({ ok: true });
  }
  if (action === "/reglages") {
    const req = [];
    for (const [cle, f] of Object.entries(REGLAGES_MODIFIABLES)) {
      if (!(cle in corps)) continue;
      const v = f(corps[cle]);
      if (v === null) return json({ erreur: cle }, 400);
      req.push(db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES (?, ?)").bind(cle, v));
    }
    if (req.length) await db.batch(req);
    return json({ reglages: await lireReglages(db) });
  }
  return json({ erreur: "inconnu" }, 404);
}
