// Tableau de bord « Budget & suivi temps réel » (page privée numeduc.fr/admin/budget).
//
// Accès :
//   - la page /admin/budget et ses fichiers (/admin/…) ne sont servis qu'avec la session
//     administrateur (cookie numeduc_admin posé par numeduc.fr/admin, voir acces-testeurs.js) ;
//   - l'interface lit et écrit par /api/admin/budget/… avec cette même session ;
//   - une routine automatique pousse ses relevés par POST /api/admin/budget/metrics avec
//     « Authorization: Bearer <METRICS_API_TOKEN> » (secret Cloudflare du Worker, jamais dans le dépôt ;
//     BUDGET_TOKEN accepté aussi). Formats acceptés : relevé simple, { releves: [...] } ou format « kit ».
//   - les générations (App Android / WebApp) arrivent par POST /api/admin/budget/events/generation
//     avec le même jeton, ou sont comptées ici même après un appel réussi de ce Worker.
//
// Stockage : base Cloudflare D1 liée sous le nom BUDGET (« numeduc-budget » ; préversion :
// « numeduc-preview-budget »). Les tables sont créées au premier appel et pré-remplies une seule fois.
//   frais     coûts ponctuels de création (Payé / À prévoir)
//   services  coûts récurrents d'infrastructure (mensuels ou annuels, lissés par mois)
//   releves   relevés horodatés de consommation des API (Mistral, Gemini…), cumul du mois à date
//   generations  générations comptées par jour, application et plateforme (app / webapp)
//   reglages  taux USD→EUR, seuil de recharge Mistral, plafond mensuel, scénario, alertes de modèles

import { adminConnecte } from "./acces-testeurs.js";
import { releverFacturationGoogle } from "./facturation-google.js";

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
    actif INTEGER NOT NULL DEFAULT 1, note TEXT, ordre INTEGER NOT NULL DEFAULT 0, maj TEXT, cle TEXT, debut TEXT, fin TEXT)`,
  `CREATE TABLE IF NOT EXISTS releves (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, periode TEXT NOT NULL, source TEXT NOT NULL,
    projet TEXT NOT NULL DEFAULT '', cout_mois REAL, devise TEXT NOT NULL DEFAULT 'EUR', cout_eur REAL,
    requetes INTEGER, tokens_entree INTEGER, tokens_sortie INTEGER, credits_restants REAL,
    en_attente REAL, modeles TEXT, origine TEXT NOT NULL DEFAULT 'api', note TEXT)`,
  `CREATE INDEX IF NOT EXISTS releves_periode ON releves (periode, source, projet, ts)`,
  `CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)`,
  // Journal des dépenses, classé par mois (AAAA-MM) :
  //   type « recurrent » : échéance d'un abonnement (générée chaque mois, ou chaque année, à partir de sa date
  //                        de début ; montant figé au moment de l'échéance) ;
  //   type « ponctuel »  : dépense datée saisie à la main (recharge de clé API, achat…) ;
  //   type « conso »     : consommation API d'un mois terminé, figée à la fin du mois (pour mémoire).
  // Les frais fixes non récurrents (création) restent dans la table frais et sont classés par leur date.
  `CREATE TABLE IF NOT EXISTS journal (
    id TEXT PRIMARY KEY, mois TEXT NOT NULL, date TEXT, type TEXT NOT NULL, libelle TEXT NOT NULL, categorie TEXT,
    fournisseur TEXT, montant REAL NOT NULL DEFAULT 0, devise TEXT NOT NULL DEFAULT 'EUR', montant_eur REAL NOT NULL DEFAULT 0,
    ref TEXT, note TEXT, maj TEXT)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS journal_echeance ON journal (type, ref, mois) WHERE ref IS NOT NULL`,
  // Compteur tenu par les applis elles-mêmes (ExoEduc, TextEduc… : voir compteur-budget.js dans leurs dépôts) :
  // une ligne par jour (heure de Paris), source, clé d'API et modèle. Le coût est calculé à l'affichage
  // avec les prix des réglages (prix_mistral), modifiables dans le tableau de bord.
  `CREATE TABLE IF NOT EXISTS conso (
    jour TEXT NOT NULL, source TEXT NOT NULL, projet TEXT NOT NULL, modele TEXT NOT NULL,
    requetes INTEGER NOT NULL DEFAULT 0, tokens_entree INTEGER NOT NULL DEFAULT 0, tokens_sortie INTEGER NOT NULL DEFAULT 0,
    unites INTEGER NOT NULL DEFAULT 0, maj TEXT, PRIMARY KEY (jour, source, projet, modele))`,
  // Générations comptées automatiquement (une ligne par jour, application et plateforme).
  `CREATE TABLE IF NOT EXISTS generations (
    jour TEXT NOT NULL, app TEXT NOT NULL, plateforme TEXT NOT NULL,
    nombre INTEGER NOT NULL DEFAULT 0, maj TEXT,
    PRIMARY KEY (jour, app, plateforme))`,
];

// Données de départ (relevées par Arnaud au 21/12/2026), modifiables ensuite dans le tableau.
// Les références de factures et de comptes restent hors du dépôt (public) : à saisir dans les notes.
const FRAIS_DEPART = [
  ["Achat du nom de domaine numeduc.fr (3 ans)", "Domaine", "OVHcloud", 18.70, "EUR", 1, "paye", "Facture OVHcloud du 7 déc. 2026 : .fr enregistré jusqu'au 07/12/2029, zone DNS et boîte Zimbra Starter offertes la 1re année.", "2026-12-07"],
  ["Compte développeur Google Play Console", "Play Store", "Google", 23.50, "EUR", 1, "paye", "25 $ US, paiement unique à vie, compte Safe.dev. Payé en octobre 2026 (jour exact non connu, rangé au 1er).", "2026-10-01"],
  ["Testers Community : pack Starter n° 1", "Play Store", "Testers Community", 14, "EUR", 1, "paye", "14 € TTC (facture du 30 oct. 2026).", "2026-10-30"],
  ["Testers Community : pack Starter n° 2", "Play Store", "Testers Community", 14, "EUR", 1, "paye", "14 € TTC (facture du 9 déc. 2026).", "2026-12-09"],
  ["Testers Community : TextEduc (Android)", "Play Store", "Testers Community", 14, "EUR", 1, "a_prevoir", "Pack Starter (12 testeurs, 14 jours). Pro : 25 $ ≈ 23 € ; échange communautaire : 0 €.", null],
  ["Testers Community : PictoEduc (Android)", "Play Store", "Testers Community", 14, "EUR", 1, "a_prevoir", "Pack Starter (12 testeurs, 14 jours).", null],
  ["Testers Community : ExoEduc (Android)", "Play Store", "Testers Community", 14, "EUR", 1, "a_prevoir", "Pack Starter (12 testeurs, 14 jours).", null],
];

// cle : repère utilisé par le simulateur (les options payantes y sont activées ou non).
const SERVICES_DEPART = [
  ["Cloudflare (10 Workers, 6 KV, D1, DNS)", "Hébergement", "Cloudflare", "Free", 0, "USD", "mois", 1, "cloudflare", "Gratuit tant que < 1 000 écritures KV/jour et < 10 ms de CPU par requête."],
  ["Cloudflare Workers Paid", "Hébergement", "Cloudflare", "Workers Paid", 5, "USD", "mois", 0, "cloudflare_paid", "5 $/mois pour tout le compte (≈ 4,60 €). À activer si les quotas gratuits ne suffisent plus."],
  ["Firebase / Google Cloud (Scan Manuscrit Android)", "Android", "Google Cloud", "Blaze (pay-as-you-go)", 0, "EUR", "mois", 1, "firebase", "Quotas gratuits mensuels (2 M d'appels de fonctions) ; payé seulement au-delà. Montant réel : relevés Google Cloud Billing."],
  ["Renouvellement du domaine numeduc.fr", "Domaine", "OVHcloud", "Annuel", 9.35, "EUR", "an", 1, "domaine", "Déjà payé jusqu'au 07/12/2029 : première échéance à cette date. Lissé dans les projections comme réserve (≈ 0,78 €/mois).", "2029-12-07"],
  ["GitHub", "Code", "GitHub", "Free", 0, "USD", "mois", 1, "github", "Free suffit (dépôts + GitHub Actions)."],
  ["GitHub Pro (option)", "Code", "GitHub", "Pro", 4, "USD", "mois", 0, "github_pro", "4 $/mois (≈ 3,70 €), facultatif."],
  ["Routage email contact@numeduc.fr", "Email", "Cloudflare", "Email Routing", 0, "EUR", "mois", 1, "email", "Gratuit (Email Routing + Email Sending)."],
  ["Boîte mail dédiée (option)", "Email", "À choisir", "Mail pro", 6, "EUR", "mois", 0, "mail_pro", "≈ 6 €/mois, facultatif."],
  ["Boîte mail Zimbra Starter", "Email", "OVHcloud", "Zimbra Starter", 4.32, "EUR", "an", 1, "zimbra", "3,60 € HT (4,32 € TTC) par an, 1re année offerte avec le domaine : première échéance le 07/12/2027.", "2027-12-07"],
  ["Abonnement Claude", "Outils", "Anthropic", "Claude Pro", 18, "EUR", "mois", 1, "claude", "Claude Pro, 18 € TTC par mois, prélevé le 7 (facture du 7 déc. 2026).", "2026-12-07"],
];

// Échéances passées d'abonnements arrêtés (montants réels des factures, donnés par Arnaud le 21/12/2026).
const JOURNAL_DEPART = [
  ["2026-10-28", "recurrent", "Abonnement Grok (arrêté en décembre 2026)", "Outils", "xAI", 16, "Facture payée. Remplacé par Claude en décembre 2026."],
  ["2026-11-28", "recurrent", "Abonnement Grok (arrêté en décembre 2026)", "Outils", "xAI", 31, "Facture payée. Remplacé par Claude en décembre 2026."],
];

const REGLAGES_DEPART = {
  taux_usd_eur: "0.92",
  seuil_recharge: "10",
  recharge_montant: "10",
  recharge_auto: "oui",
  plafond_mensuel: "30",
  fin_gratuit_mistral: "2027-01-01",
  scenario: "lancement",
  // Prix Mistral en $ par million de jetons (entrée / sortie) et par 1 000 pages pour l'OCR.
  // Prix publics à vérifier sur mistral.ai/pricing ; modifiables dans les réglages du tableau de bord.
  prix_mistral: JSON.stringify({
    "mistral-medium-latest": { entree: 0.4, sortie: 2 },
    "mistral-large-latest": { entree: 0.5, sortie: 1.5 },
    "mistral-small-latest": { entree: 0.15, sortie: 0.6 },
    "mistral-ocr-latest": { pages: 1 },
    "mistral-ocr-4-1": { pages: 1 },
    "*": { entree: 0.5, sortie: 1.5 },
  }),
  // Prix Gemini en $ (mêmes champs) ; « pages » = $ pour 1 000 images générées. À vérifier sur ai.google.dev/pricing.
  prix_gemini: JSON.stringify({
    "gemini-3.5-flash-lite": { entree: 0.1, sortie: 0.4 },
    "gemini-nano-banana-2.1": { entree: 0.3, sortie: 0, pages: 39 },
    "gemini-nano-banana-3": { entree: 0.3, sortie: 0, pages: 39 },
    "*": { entree: 0.3, sortie: 2.5 },
  }),
  alertes_modeles: JSON.stringify([
    { modele: "gemini-2.5-flash-image", date: "2027-03-15", note: "Coupé le 15 mars 2027 (0,039 $/image) : passer sur gemini-3.1-flash-lite-image (0,0336 $/image, −14 %)." },
    { modele: "Conseil Mistral", date: "", note: "Utiliser mistral-small-latest (0,15 $ / 0,60 $ par million de jetons) pour les tâches simples, garder medium/large pour les tâches complexes." },
  ]),
};

let schemaPret = false;

async function preparer(db) {
  if (schemaPret) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  // Bases créées avant le journal : colonnes et ligne ajoutées une fois.
  const cols = (await db.prepare("PRAGMA table_info(services)").all()).results.map((c) => c.name);
  for (const c of ["debut", "fin"]) if (!cols.includes(c)) await db.prepare(`ALTER TABLE services ADD COLUMN ${c} TEXT`).run();
  const deja = await db.prepare("SELECT valeur FROM reglages WHERE cle = 'initialise'").first();
  if (!deja) {
    const maintenant = new Date().toISOString();
    const req = [];
    FRAIS_DEPART.forEach((f, i) => req.push(db.prepare(
      "INSERT INTO frais (id, libelle, categorie, fournisseur, montant, devise, quantite, statut, note, date, ordre, maj) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)"
    ).bind(idNouveau(), f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7], f[8], i, maintenant)));
    SERVICES_DEPART.forEach((s, i) => req.push(db.prepare(
      "INSERT INTO services (id, libelle, categorie, fournisseur, offre, montant, devise, periodicite, actif, cle, note, debut, ordre, maj) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
    ).bind(idNouveau(), s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8], s[9], s[10] || null, i, maintenant)));
    JOURNAL_DEPART.forEach((j) => req.push(db.prepare(
      "INSERT INTO journal (id, mois, date, type, libelle, categorie, fournisseur, montant, devise, montant_eur, ref, note, maj) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)"
    ).bind(idNouveau(), j[0].slice(0, 7), j[0], j[1], j[2], j[3], j[4], j[5], "EUR", j[5], null, j[6], maintenant)));
    for (const [cle, valeur] of Object.entries(REGLAGES_DEPART)) {
      req.push(db.prepare("INSERT OR IGNORE INTO reglages (cle, valeur) VALUES (?, ?)").bind(cle, valeur));
    }
    req.push(db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('initialise', ?)").bind(maintenant));
    await db.batch(req);
  }
  if (!(await db.prepare("SELECT id FROM services WHERE cle = 'claude'").first())) {
    await db.prepare("INSERT INTO services (id, libelle, categorie, fournisseur, offre, montant, devise, periodicite, actif, cle, note, ordre, maj) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(idNouveau(), "Abonnement Claude", "Outils", "Anthropic", "À préciser", 0, "EUR", "mois", 1, "claude", "Montant et date de début à compléter avec la facture.", 99, new Date().toISOString()).run();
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
  const attente = nombre(brut.en_attente);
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
    credits_restants: conv(credits), en_attente: conv(attente), modeles, origine, note: texte(brut.note, 300),
  };
}

// Format « kit » (un relevé groupé) : { recordedAt, period, mistral: { monthSpendEur, requests,
// creditsRemainingEur, pendingUsageEur, autoRechargeEnabled, models }, gemini: { monthSpendEur,
// projects: [{ name, spendEur, requests }] }, notes } -> liste de relevés (un par source / projet).
function depuisKit(k) {
  const ts = k.recordedAt, periode = k.period, note = texte(k.notes, 300);
  const liste = [];
  const m = k.mistral;
  if (m && typeof m === "object") {
    let modeles;
    if (m.models && typeof m.models === "object") {
      modeles = {};
      for (const [nom, v] of Object.entries(m.models)) {
        modeles[nom] = typeof v === "number" ? { requetes: v } : { requetes: v && v.requests, cout: v && v.spendEur, tokens_entree: v && v.inputTokens, tokens_sortie: v && v.outputTokens };
      }
    }
    liste.push({ source: "mistral", projet: texte(m.project, 80), ts, periode, cout_mois: m.monthSpendEur, requetes: m.requests,
      tokens_entree: m.inputTokens, tokens_sortie: m.outputTokens, credits_restants: m.creditsRemainingEur, en_attente: m.pendingUsageEur, modeles, note });
  }
  const g = k.gemini;
  if (g && typeof g === "object") {
    if (Array.isArray(g.projects) && g.projects.length) {
      for (const p of g.projects.slice(0, 50)) liste.push({ source: "gemini", projet: texte(p && p.name, 80), ts, periode, cout_mois: p && p.spendEur, requetes: p && p.requests, note });
    } else if (g.monthSpendEur != null) {
      liste.push({ source: "gemini", projet: "", ts, periode, cout_mois: g.monthSpendEur, requetes: g.requests, note });
    }
  }
  return { liste, rechargeAuto: m && typeof m.autoRechargeEnabled === "boolean" ? m.autoRechargeEnabled : null };
}

async function enregistrerReleves(db, liste, origine) {
  const reglages = await lireReglages(db);
  const taux = nombre(reglages.taux_usd_eur) || 0.92;
  const propres = [];
  for (let i = 0; i < liste.length; i++) {
    const r = lireReleve(liste[i] || {}, taux, origine);
    if (r.erreur) return { erreur: `relevé ${i + 1} : ${r.erreur}` };
    propres.push(r);
  }
  await db.batch(propres.map((r) => db.prepare(
    `INSERT INTO releves (ts, periode, source, projet, cout_mois, devise, cout_eur, requetes, tokens_entree, tokens_sortie,
      credits_restants, en_attente, modeles, origine, note) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(r.ts, r.periode, r.source, r.projet, r.cout_mois, r.devise, r.cout_eur, r.requetes, r.tokens_entree,
    r.tokens_sortie, r.credits_restants, r.en_attente, r.modeles, r.origine, r.note)));
  return { enregistres: propres.length };
}

// ------------------------------------------------------------------ Générations App / WebApp

const APPLIS_GENERATION = new Set(["exoeduc", "texteduc", "pictoeduc", "scan-manuscrit"]);
const ALIAS_APP = {
  exoeduc: "exoeduc", "exoeduc-web": "exoeduc", "exoeduc-app": "exoeduc",
  texteduc: "texteduc", "texteduc-web": "texteduc", "texteduc-app": "texteduc",
  numadapt: "texteduc", "numadapt-web": "texteduc", "numadapt-app": "texteduc",
  pictoeduc: "pictoeduc", "pictoeduc-web": "pictoeduc", "pictoeduc-app": "pictoeduc",
  "scan-manuscrit": "scan-manuscrit", scanmanuscrit: "scan-manuscrit",
  "scanmanuscrit-web": "scan-manuscrit", "scanmanuscrit-app": "scan-manuscrit",
  "scan-manuscrit-web": "scan-manuscrit", "scan-manuscrit-app": "scan-manuscrit",
};

function jourParisDe(date = new Date()) {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function normaliserApp(v) {
  const brut = texte(v, 80).toLowerCase().replace(/[_\s]+/g, "-");
  return ALIAS_APP[brut] || (APPLIS_GENERATION.has(brut) ? brut : "");
}

export function normaliserPlateforme(v, appBrut) {
  const p = texte(v, 20).toLowerCase();
  if (p === "app" || p === "android" || p === "mobile") return "app";
  if (p === "webapp" || p === "web" || p === "site") return "webapp";
  const a = texte(appBrut, 80).toLowerCase();
  if (/-app$/.test(a)) return "app";
  if (/-web$/.test(a)) return "webapp";
  return "";
}

export function plateformeDepuisRequete(request) {
  const src = `${request.headers.get("Origin") || ""} ${request.headers.get("Referer") || ""}`;
  if (/https?:\/\/app-(exoeduc|pictoeduc|texteduc|numadapt)\.numeduc\.fr/i.test(src)) return "app";
  const ua = request.headers.get("User-Agent") || "";
  if (/Android/i.test(ua) && /; wv\)/i.test(ua)) return "app";
  return "webapp";
}

function lireEvenementGeneration(brut) {
  const appBrut = brut && (brut.app || brut.projet || brut.application);
  const app = normaliserApp(appBrut);
  if (!app) return { erreur: "app (exoeduc, texteduc, pictoeduc ou scan-manuscrit)" };
  const plateforme = normaliserPlateforme(brut.platform || brut.plateforme, appBrut);
  if (!plateforme) return { erreur: "platform (app ou webapp)" };
  const n = entier(brut.count ?? brut.nombre ?? brut.n);
  const count = n === null ? 1 : n;
  if (count < 1 || count > 1000) return { erreur: "count (1 à 1000)" };
  let ts = brut.ts ? new Date(brut.ts) : new Date();
  if (Number.isNaN(ts.getTime())) return { erreur: "ts (date ISO 8601)" };
  if (ts.getTime() > Date.now() + 5 * 60 * 1000) ts = new Date();
  return { app, plateforme, count, jour: jourParisDe(ts), ts: ts.toISOString() };
}

async function enregistrerGenerations(db, liste) {
  const propres = [];
  for (let i = 0; i < liste.length; i++) {
    const e = lireEvenementGeneration(liste[i] || {});
    if (e.erreur) return { erreur: `événement ${i + 1} : ${e.erreur}` };
    propres.push(e);
  }
  const maintenant = new Date().toISOString();
  await db.batch(propres.map((e) => db.prepare(
    `INSERT INTO generations (jour, app, plateforme, nombre, maj) VALUES (?,?,?,?,?)
     ON CONFLICT(jour, app, plateforme) DO UPDATE SET nombre = nombre + excluded.nombre, maj = excluded.maj`
  ).bind(e.jour, e.app, e.plateforme, e.count, maintenant)));
  await db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('generations_sync', ?)").bind(maintenant).run();
  return { enregistres: propres.length, total: propres.reduce((s, e) => s + e.count, 0) };
}

// Comptage interne après une génération réussie de ce Worker (ExoEduc, Scan, PictoEduc).
export async function compterGeneration(env, { app, plateforme, count = 1 } = {}) {
  if (!env || !env.BUDGET) return;
  try {
    await preparer(env.BUDGET);
    await enregistrerGenerations(env.BUDGET, [{ app, platform: plateforme, count }]);
  } catch {
    /* le compteur ne doit jamais faire échouer une génération */
  }
}

function listeEvenementsGeneration(corps) {
  if (Array.isArray(corps)) return corps;
  if (corps && Array.isArray(corps.evenements)) return corps.evenements;
  if (corps && Array.isArray(corps.generations)) return corps.generations;
  if (corps && Array.isArray(corps.events)) return corps.events;
  return corps ? [corps] : [];
}

function jetonBearer(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const jeton = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const attendu = env.METRICS_API_TOKEN || env.BUDGET_TOKEN || "";
  return attendu.length >= 24 && egal(attendu, jeton);
}

function corsGeneration(request) {
  const origin = request.headers.get("Origin");
  const headers = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
  };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function jsonAvecCors(request, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      ...corsGeneration(request),
    },
  });
}

// ------------------------------------------------------------------ Facture Google (toutes les heures)

// N'enregistre un relevé que si le montant a changé depuis le dernier relevé du même projet.
export async function synchroniserGoogle(env) {
  const db = env.BUDGET;
  if (!db) return { erreur: "base_absente" };
  await preparer(db);
  let etat;
  try {
    const liste = await releverFacturationGoogle(env);
    const nouveaux = [];
    for (const r of liste) {
      const dernier = await db.prepare(
        "SELECT cout_mois FROM releves WHERE source = ? AND projet = ? AND periode = ? AND origine = 'facturation' ORDER BY ts DESC LIMIT 1"
      ).bind(r.source, r.projet, r.periode).first();
      if (!dernier || Math.abs((dernier.cout_mois || 0) - r.cout_mois) >= 0.005) nouveaux.push(r);
    }
    if (nouveaux.length) {
      const res = await enregistrerReleves(db, nouveaux, "facturation");
      if (res.erreur) throw new Error(res.erreur);
    }
    etat = { ok: true, ts: new Date().toISOString(), lignes: liste.length, nouveaux: nouveaux.length };
  } catch (e) {
    etat = { ok: false, ts: new Date().toISOString(), erreur: String(e && e.message || e).slice(0, 300) };
  }
  await db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('google_etat', ?)").bind(JSON.stringify(etat)).run();
  return etat;
}

// ------------------------------------------------------------------ Journal mensuel

function moisParisDe(date) {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit" }).format(date).slice(0, 7);
}
function moisSuivant(m) {
  const [a, mo] = m.split("-").map(Number);
  return mo === 12 ? `${a + 1}-01` : `${a}-${String(mo + 1).padStart(2, "0")}`;
}

// Crée les échéances manquantes des abonnements actifs (montant > 0 et date de début connue), du mois de
// début jusqu'au mois en cours. Une échéance déjà enregistrée n'est jamais réécrite (montant figé).
async function genererEcheances(db, taux) {
  const { results } = await db.prepare("SELECT * FROM services WHERE actif = 1 AND montant > 0 AND debut IS NOT NULL").all();
  const actuel = moisParisDe(new Date());
  const req = [];
  for (const sv of results) {
    const jour = sv.debut.slice(8, 10);
    const finMois = sv.fin ? sv.fin.slice(0, 7) : actuel;
    let m = sv.debut.slice(0, 7), n = 0;
    while (m <= actuel && m <= finMois && n < 120) {
      const anniversaire = sv.periodicite !== "an" || m.slice(5, 7) === sv.debut.slice(5, 7);
      if (anniversaire) {
        const eur = Math.round((sv.devise === "USD" ? sv.montant * taux : sv.montant) * 100) / 100;
        req.push(db.prepare(
          "INSERT OR IGNORE INTO journal (id, mois, date, type, libelle, categorie, fournisseur, montant, devise, montant_eur, ref, note, maj) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)"
        ).bind(idNouveau(), m, `${m}-${jour}`, "recurrent", sv.libelle, sv.categorie, sv.fournisseur, sv.montant, sv.devise, eur, sv.id,
          sv.periodicite === "an" ? "Échéance annuelle" : "Échéance mensuelle", new Date().toISOString()));
      }
      m = moisSuivant(m); n++;
    }
  }
  for (let i = 0; i < req.length; i += 50) await db.batch(req.slice(i, i + 50));
}

// ------------------------------------------------------------------ Lecture de tout le tableau

async function donnees(db) {
  const debut = new Date(Date.now() - 400 * 86400 * 1000).toISOString();
  const tauxActuel = nombre((await lireReglages(db)).taux_usd_eur) || 0.92;
  await genererEcheances(db, tauxActuel);
  const [frais, services, releves, reglages, conso, journal, generations] = await Promise.all([
    db.prepare("SELECT * FROM frais ORDER BY ordre, libelle").all(),
    db.prepare("SELECT * FROM services ORDER BY ordre, libelle").all(),
    db.prepare("SELECT * FROM releves WHERE ts >= ? ORDER BY ts DESC LIMIT 5000").bind(debut).all(),
    lireReglages(db),
    db.prepare("SELECT * FROM conso WHERE jour >= ? ORDER BY jour").bind(debut.slice(0, 10)).all(),
    db.prepare("SELECT * FROM journal ORDER BY mois DESC, date DESC").all(),
    db.prepare("SELECT * FROM generations WHERE jour >= ? ORDER BY jour").bind(debut.slice(0, 10)).all().catch(() => ({ results: [] })),
  ]);
  return {
    maintenant: new Date().toISOString(),
    frais: frais.results,
    services: services.results,
    releves: releves.results.map((r) => ({ ...r, modeles: r.modeles ? JSON.parse(r.modeles) : null })),
    conso: conso.results,
    journal: journal.results,
    generations: generations.results,
    generations_sync: reglages.generations_sync || null,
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
  note: (v) => texte(v, 400), ordre: (v) => entier(v) ?? 0, cle: (v) => texte(v, 40),
  debut: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null), fin: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null),
};
const CHAMPS_JOURNAL = {
  date: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null),
  // « recurrent » à la main : échéance passée d'un abonnement arrêté (montant réel de la facture).
  type: (v) => (v === "conso" || v === "recurrent" ? v : "ponctuel"),
  libelle: (v) => texte(v, 160), categorie: (v) => texte(v, 60), fournisseur: (v) => texte(v, 80),
  montant: (v) => nombre(v) ?? 0, devise: (v) => (texte(v, 3).toUpperCase() === "USD" ? "USD" : "EUR"),
  note: (v) => texte(v, 400), ref: (v) => (v ? texte(v, 80) : null),
};
const REGLAGES_MODIFIABLES = {
  taux_usd_eur: (v) => { const n = nombre(v); return n && n > 0.3 && n < 3 ? String(n) : null; },
  seuil_recharge: (v) => { const n = nombre(v); return n !== null && n >= 0 ? String(n) : null; },
  plafond_mensuel: (v) => { const n = nombre(v); return n !== null && n >= 0 ? String(n) : null; },
  fin_gratuit_mistral: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v : null),
  scenario: (v) => (typeof v === "string" && v.length < 4000 ? v : null),
  recharge_auto: (v) => (v === "oui" || v === "non" ? v : null),
  prix_gemini: (v) => REGLAGES_MODIFIABLES.prix_mistral(v),
  prix_mistral: (v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const propre = {};
    for (const [m, p] of Object.entries(v).slice(0, 40)) {
      if (!p || typeof p !== "object") continue;
      propre[texte(m, 80)] = { entree: nombre(p.entree) ?? undefined, sortie: nombre(p.sortie) ?? undefined, pages: nombre(p.pages) ?? undefined };
    }
    return JSON.stringify(propre);
  },
  recharge_montant: (v) => { const n = nombre(v); return n !== null && n >= 0 ? String(n) : null; },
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

  // Routine automatique : points d'entrée sans session, protégés par le jeton Bearer.
  if (action === "/metrics" || action === "/events/generation") {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsGeneration(request) });
    if (request.method !== "POST") return jsonAvecCors(request, { erreur: "methode" }, 405);
    if (!jetonBearer(request, env)) return jsonAvecCors(request, { erreur: "jeton" }, 401);
    let corps;
    try { corps = await request.json(); } catch { return jsonAvecCors(request, { erreur: "json" }, 400); }
    await preparer(db);

    if (action === "/events/generation") {
      const liste = listeEvenementsGeneration(corps);
      if (!liste.length || liste.length > 100) return jsonAvecCors(request, { erreur: "entre 1 et 100 événements" }, 400);
      const r = await enregistrerGenerations(db, liste);
      return jsonAvecCors(request, r, r.erreur ? 400 : 201);
    }

    let generations = [];
    if (corps && !Array.isArray(corps) && (corps.generations || corps.evenements || corps.events)) {
      generations = listeEvenementsGeneration(corps);
    } else if (corps && !Array.isArray(corps) && (corps.platform || corps.plateforme) && (corps.app || corps.projet)) {
      generations = [corps];
    }
    if (generations.length) {
      if (generations.length > 100) return jsonAvecCors(request, { erreur: "entre 1 et 100 événements" }, 400);
      const g = await enregistrerGenerations(db, generations);
      if (g.erreur) return jsonAvecCors(request, g, 400);
      const seulementGenerations = !corps.mistral && !corps.gemini && !corps.releves && !corps.source;
      if (seulementGenerations) return jsonAvecCors(request, g, 201);
    }

    let liste, rechargeAuto = null;
    if (corps && !Array.isArray(corps) && (corps.mistral || corps.gemini)) ({ liste, rechargeAuto } = depuisKit(corps));
    else liste = Array.isArray(corps) ? corps : Array.isArray(corps.releves) ? corps.releves : [corps];
    if (!liste.length || liste.length > 100) return jsonAvecCors(request, { erreur: "entre 1 et 100 relevés" }, 400);
    const r = await enregistrerReleves(db, liste, "api");
    if (!r.erreur && rechargeAuto !== null) {
      await db.prepare("INSERT OR REPLACE INTO reglages (cle, valeur) VALUES ('recharge_auto', ?)").bind(rechargeAuto ? "oui" : "non").run();
    }
    return jsonAvecCors(request, r, r.erreur ? 400 : 201);
  }

  // Tout le reste : session administrateur de numeduc.fr/admin.
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  if (!(await adminConnecte(request, env.TESTEURS))) return json({ erreur: "connexion" }, 401);
  await preparer(db);

  if ((action === "/donnees" || action === "/state") && request.method === "GET") return json(await donnees(db));
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  let corps;
  try { corps = await request.json(); } catch { return json({ erreur: "json" }, 400); }

  if (action === "/frais" || action === "/fixed-costs") {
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
  if (action === "/journal") {
    // Dépense ponctuelle (ou consommation figée d'un mois) : montant en € calculé au taux du jour.
    const taux = nombre((await lireReglages(db)).taux_usd_eur) || 0.92;
    const id = /^[a-z0-9-]{4,40}$/.test(corps.id || "") ? corps.id : null;
    const v = {};
    for (const [c, f] of Object.entries(CHAMPS_JOURNAL)) if (c in corps || !id) v[c] = f(corps[c]);
    if (id) {
      const ancien = await db.prepare("SELECT * FROM journal WHERE id = ?").bind(id).first();
      if (!ancien) return json({ erreur: "introuvable" }, 404);
      Object.assign(ancien, v);
      ancien.mois = ancien.date ? ancien.date.slice(0, 7) : ancien.mois;
      ancien.montant_eur = Math.round((ancien.devise === "USD" ? ancien.montant * taux : ancien.montant) * 100) / 100;
      await db.prepare("UPDATE journal SET mois=?, date=?, libelle=?, categorie=?, fournisseur=?, montant=?, devise=?, montant_eur=?, note=?, maj=? WHERE id=?")
        .bind(ancien.mois, ancien.date, ancien.libelle, ancien.categorie, ancien.fournisseur, ancien.montant, ancien.devise, ancien.montant_eur, ancien.note, new Date().toISOString(), id).run();
      return json({ id });
    }
    if (!v.libelle) return json({ erreur: "libelle" }, 400);
    const mois = v.date ? v.date.slice(0, 7) : (/^\d{4}-\d{2}$/.test(corps.mois || "") ? corps.mois : null);
    if (!mois) return json({ erreur: "date" }, 400);
    const nouvel = idNouveau();
    const eur = Math.round((v.devise === "USD" ? v.montant * taux : v.montant) * 100) / 100;
    await db.prepare("INSERT OR IGNORE INTO journal (id, mois, date, type, libelle, categorie, fournisseur, montant, devise, montant_eur, ref, note, maj) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(nouvel, mois, v.date, v.type, v.libelle, v.categorie, v.fournisseur, v.montant, v.devise, eur, v.ref, v.note, new Date().toISOString()).run();
    return json({ id: nouvel }, 201);
  }
  if (action === "/journal/supprimer") {
    await db.prepare("DELETE FROM journal WHERE id = ?").bind(String(corps.id || "")).run();
    return json({ ok: true });
  }
  if (action === "/google") {
    return json(await synchroniserGoogle(env));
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
