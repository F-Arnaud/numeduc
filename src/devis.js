// Devis (privé, page /admin/devis) : création, suivi et PDF.
//
// Tables, dans la base BUDGET :
//   devis            un devis par ligne ; « donnees » contient le client, les lignes et les textes
//   devis_reglages   « prestataire » : { adresse, telephone, iban, bic, conditions } ; « compteur-2026 » : dernier numéro donné cette année-là
//
// Un devis fait par un directeur (src/devis-etablissement.js) garde aussi « compte », son adresse, et « produit », ce qu'il peut payer en ligne.
//
// Le dépôt est public : l'adresse, le téléphone et l'IBAN se saisissent dans la page et ne sont que dans la base.
// Un numéro n'est jamais redonné, même si son brouillon est supprimé. Seul un brouillon se modifie : dès qu'un devis est
// envoyé, les coordonnées du prestataire y sont recopiées, pour que son PDF ne change plus.
// Un devis non accepté est effacé un an après sa dernière modification (effacerVieuxDevis, tâche horaire du Worker).
import { adminConnecte } from "./acces-testeurs.js";
import { lireReglagesCredits, preparerCredits } from "./credits.js";
import { lireOffres, lirePacks } from "./offres.js";
import { contenuDesLignes } from "./inclus.js";
import { Page } from "./pdf.js";
import { dessinerEntete, dessinerInclus, enTtc, PRESENTATION } from "./presentation-pdf.js";
import { emailValide, json, memeOrigine, nettoie } from "./testeurs.js";

const PRESTATAIRE = { nom: "Arnaud Fourcade, entrepreneur individuel (EI)", marque: "NumEduc", siret: "524 937 067 00030", site: "https://numeduc.fr" };
const MENTION_TVA = "TVA non applicable, art. 293 B du CGI";
const CONDITIONS_DEPART = "Paiement à 30 jours à réception de la facture.";
// Mêmes mots que sur les factures (src/factures.js).
const RETARD = "En cas de retard de paiement : intérêts au taux de la BCE majoré de 8 points et indemnité forfaitaire de 40 €.";
const STATUTS = ["brouillon", "envoye", "accepte", "refuse"];
const UNITES = { "": "", heure: "heures", "demi-journée": "demi-journées", jour: "jours", mois: "mois", an: "ans" };
const CLIENT = { nom: 150, attention: 100, directeur: 100, adresse: 150, complement: 150, cp: 12, ville: 100, siret: 20, tva: 20, service: 100, engagement: 50, reference: 50, uai: 12, finess: 14, email: 254 };
const LIGNES_MAX = 40;
const CENTIMES_MAX = 100_000_000; // un million d'euros

export const jourParis = (d = new Date()) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(d);
const jourLisible = (j) => j.split("-").reverse().join("/");
const nombre = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
export const euros = (c) => (c < 0 ? "-" : "") + nombre(Math.floor(Math.abs(c) / 100)) + "," + String(Math.abs(c) % 100).padStart(2, "0") + " €";
const quantite = (l) => {
  const [entier, decimales] = String(l.quantite).split(".");
  const unite = l.quantite >= 2 ? UNITES[l.unite] : l.unite;
  return nombre(entier) + (decimales ? "," + decimales : "") + (unite ? " " + unite : "");
};
/** Au centime près, sans l'erreur des nombres à virgule : la quantité a deux décimales au plus. */
const totalLigne = (l) => Math.sign(l.centimes) * Math.round((Math.round(l.quantite * 100) * Math.abs(l.centimes)) / 100);

/** Texte sur plusieurs lignes, chacune nettoyée. */
const paragraphes = (v, max) => String(v == null ? "" : v).slice(0, max * 2).split(/\r\n|\r|\n/).map((l) => nettoie(l, max)).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const jourValable = (j) => {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(j || "")) return false;
  const d = new Date(j + "T12:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === j;
};
/** 14 chiffres avec la clé de contrôle ; les bureaux de La Poste suivent une autre règle. */
const siretValable = (s) => /^\d{14}$/.test(s) && (s.startsWith("356000000")
  || [...s].reduce((t, c, i) => { const v = i % 2 ? Number(c) : c * 2; return t + (v > 9 ? v - 9 : v); }, 0) % 10 === 0);

/** Clé de contrôle d'un IBAN écrit sans espaces : reste 1 dans la division par 97. */
function ibanValable(iban) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || (iban.startsWith("FR") && iban.length !== 27)) return false;
  return [...iban.slice(4) + iban.slice(0, 4)].reduce((r, c) => { const v = parseInt(c, 36); return (r * (v > 9 ? 100 : 10) + v) % 97; }, 0) === 1;
}

/** { donnees, centimes } nettoyés, ou { champ, message } pour le premier champ à corriger. */
export function lireDevis(recu) {
  const refus = (champ, message) => ({ champ, message });
  const client = { type: recu.client && recu.client.type === "particulier" ? "particulier" : "etablissement" };
  for (const [c, max] of Object.entries(CLIENT)) {
    const v = nettoie(recu.client && recu.client[c], max);
    if (v) client[c] = v;
  }
  if (client.type === "etablissement" && ["scolaire", "medicosocial"].includes(recu.client.genre)) client.genre = recu.client.genre;
  // Mêmes règles que les factures : UAI pour le scolaire, FINESS pour le médico-social. L'admin ne demande pas le genre.
  if (client.genre === "medicosocial") delete client.uai;
  if (client.genre === "scolaire") delete client.finess;
  for (const c of ["uai", "finess"]) if (client[c]) client[c] = client[c].replace(/[\s.]/g, "").toUpperCase();
  if (!client.nom) return refus("c-nom", "Indiquez le nom du client.");
  if (client.type === "particulier") for (const c of ["attention", "directeur", "siret", "tva", "service", "engagement", "reference", "uai", "finess"]) delete client[c];
  if (client.siret) client.siret = client.siret.replace(/[\s.]/g, "");
  if (client.siret && !siretValable(client.siret)) return refus("c-siret", "Ce SIRET n’est pas valable : il a 14 chiffres. Vous pouvez laisser la case vide.");
  if (client.uai && !/^\d{7}[A-Z]$/.test(client.uai)) return refus("c-uai", "Ce numéro UAI n’est pas valable : il a 7 chiffres puis une lettre. Laissez le champ vide si vous ne le connaissez pas.");
  if (client.finess && !/^\d[0-9A-B]\d{7}$/.test(client.finess)) return refus("c-finess", "Ce numéro FINESS n’est pas valable : il a 9 caractères. Laissez le champ vide si vous ne le connaissez pas.");
  if (client.email) client.email = client.email.toLowerCase();
  if (client.email && !emailValide(client.email)) return refus("c-email", "Cette adresse e-mail n’est pas valable.");
  if (!jourValable(recu.date)) return refus("d-date", "Indiquez la date du devis.");
  if (!jourValable(recu.validite) || recu.validite < recu.date) return refus("d-validite", "La date de fin de validité doit suivre la date du devis.");
  if (!Array.isArray(recu.lignes) || !recu.lignes.length) return refus("d-ajout", "Ajoutez au moins une ligne.");
  if (recu.lignes.length > LIGNES_MAX) return refus("d-ajout", `Un devis a ${LIGNES_MAX} lignes au maximum.`);
  const lignes = [];
  for (const [i, l] of recu.lignes.entries()) {
    const ligne = { designation: nettoie(l && l.designation, 300), detail: paragraphes(l && l.detail, 600), quantite: l && l.quantite, unite: l && Object.hasOwn(UNITES, l.unite) ? l.unite : "", centimes: l && l.centimes };
    if (!ligne.designation) return refus(`l-designation-${i}`, `Ligne ${i + 1} : indiquez la désignation.`);
    if (!Number.isFinite(ligne.quantite) || ligne.quantite <= 0 || ligne.quantite > 100000 || Math.round(ligne.quantite * 100) / 100 !== ligne.quantite) return refus(`l-quantite-${i}`, `Ligne ${i + 1} : la quantité ne va pas (deux décimales au plus).`);
    if (!Number.isInteger(ligne.centimes) || Math.abs(ligne.centimes) > CENTIMES_MAX) return refus(`l-prix-${i}`, `Ligne ${i + 1} : indiquez le prix.`);
    if (!ligne.detail) delete ligne.detail;
    lignes.push(ligne);
  }
  const centimes = lignes.reduce((t, l) => t + totalLigne(l), 0);
  if (centimes < 0) return refus("d-ajout", "La remise dépasse le montant du devis.");
  if (centimes > CENTIMES_MAX) return refus("d-ajout", "Le montant du devis est trop élevé.");
  return { centimes, donnees: { client, objet: nettoie(recu.objet, 200), date: recu.date, validite: recu.validite, realisation: nettoie(recu.realisation, 100), lignes, conditions: paragraphes(recu.conditions, 1500) } };
}

// ---- Base
export const preparerDevis = (db) => db.batch([
  db.prepare(`CREATE TABLE IF NOT EXISTS devis (
    numero TEXT PRIMARY KEY, demande TEXT NOT NULL UNIQUE, statut TEXT NOT NULL, cree TEXT NOT NULL, modifie TEXT NOT NULL,
    centimes INTEGER NOT NULL, donnees TEXT NOT NULL)`),
  db.prepare("CREATE TABLE IF NOT EXISTS devis_reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)"),
]);
/** Brouillon, envoyé ou refusé : effacé un an après sa dernière modification, jamais avant sa fin de validité. Accepté ou payé : gardé.
 *  Les compteurs sont dans devis_reglages : un numéro effacé n'est pas redonné. */
export async function effacerVieuxDevis(db, maintenant = new Date()) {
  await preparerDevis(db);
  const limite = new Date(maintenant);
  limite.setUTCFullYear(limite.getUTCFullYear() - 1);
  await db.prepare("DELETE FROM devis WHERE statut <> 'accepte' AND modifie < ? AND json_extract(donnees, '$.validite') < ?").bind(limite.toISOString(), jourParis(maintenant)).run();
}
const ouvrir = (l) => l && { ...l, donnees: JSON.parse(l.donnees) };
const lire = async (db, numero) => ouvrir(await db.prepare("SELECT numero, statut, cree, modifie, centimes, donnees FROM devis WHERE numero = ?").bind(String(numero || "")).first());

/** Devis envoyé au client, ou null : un brouillon n'est visible que dans l'admin. */
export async function lireEnvoye(db, numero) {
  const d = await lire(db, numero);
  return d && d.statut !== "brouillon" ? d : null;
}

export async function lirePrestataire(env) {
  const l = await env.BUDGET.prepare("SELECT valeur FROM devis_reglages WHERE cle = 'prestataire'").first();
  return { adresse: "", telephone: "", iban: "", bic: "", conditions: CONDITIONS_DEPART, ...(l && JSON.parse(l.valeur)) };
}
/** Coordonnées imprimées sur le devis. */
const coordonnees = (env, { adresse, telephone, iban, bic }) => ({ ...PRESTATAIRE, presentation: PRESENTATION, adresse, telephone, iban, bic, email: env.CONTACT_FROM || "contact@numeduc.fr" });

/** envoye : figé tout de suite, coordonnées du prestataire comprises, sauf l'IBAN : le virement passe par la page de paiement du site. */
export async function creerDevis(env, { demande, donnees, centimes, envoye = false }) {
  if (envoye) donnees = { ...donnees, prestataire: { ...coordonnees(env, await lirePrestataire(env)), iban: "", bic: "" } };
  const db = env.BUDGET;
  const deja = await db.prepare("SELECT numero FROM devis WHERE demande = ?").bind(demande).first();
  if (deja) return deja.numero; // le même envoi répété ne crée qu'un devis
  const annee = jourParis().slice(0, 4), cle = "compteur-" + annee, ts = new Date().toISOString();
  await db.batch([
    db.prepare("INSERT INTO devis_reglages (cle, valeur) VALUES (?1, '1') ON CONFLICT (cle) DO UPDATE SET valeur = CAST(CAST(valeur AS INTEGER) + 1 AS TEXT)").bind(cle),
    db.prepare(`INSERT OR IGNORE INTO devis (numero, demande, statut, cree, modifie, centimes, donnees)
      SELECT printf('%s-%s-%04d', ?1, ?2, CAST(valeur AS INTEGER)), ?3, ?8, ?4, ?4, ?5, ?6 FROM devis_reglages WHERE cle = ?7`)
      .bind(env.APERCU === "oui" ? "TEST-D" : "D", annee, demande, ts, centimes, JSON.stringify(donnees), cle, envoye ? "envoye" : "brouillon"),
  ]);
  return (await db.prepare("SELECT numero FROM devis WHERE demande = ?").bind(demande).first()).numero;
}

// ---- PDF
const G = 45, D = 550, BAS = 790;
const GRIS = "#50456a", VIOLET = "#582f87";

export function pdfDevis({ numero, centimes, donnees: d }, prestataire) {
  // Un devis envoyé avant le 29/12/2026 (prestataire sans « presentation ») garde son ancien aspect.
  const p = new Page({ ancien: !prestataire.presentation }), ttc = enTtc(prestataire), couper = (...a) => p.couper(...a), { client: c } = d, pro = c.type === "etablissement";
  let y, page = 1;
  const pied = () => p.texte(D, 818, `Devis ${numero}, page ${page}`, { taille: 8, teinte: GRIS, droite: true });
  const place = (hauteur, suite) => {
    if (y + hauteur <= (p.ancien ? BAS : 812)) return;
    pied(); p.nouvellePage(); page++; y = 60;
    if (suite) suite();
  };
  const haut = dessinerEntete(p, { marque: prestataire.marque, titre: "DEVIS", numero, lignes: [["Date : " + jourLisible(d.date)], ["Valable jusqu’au " + jourLisible(d.validite)]] });

  const bloc = (x, titre, lignes) => {
    p.texte(x, haut, titre, { taille: 9, gras: true, teinte: VIOLET });
    let bas = haut + 16;
    for (const [texte, gras] of lignes) if (texte) bas = p.paragraphe(x, bas, texte, 235, { gras });
    return bas;
  };
  y = 12 + Math.max(
    bloc(G, "PRESTATAIRE DE SERVICE", [[prestataire.nom, true], [prestataire.marque],
      ...(prestataire.adresse || "[adresse professionnelle à compléter]").split("\n").map((l) => [l]),
      ["SIRET : " + prestataire.siret], [prestataire.telephone && "Tél. : " + prestataire.telephone], [prestataire.email], [prestataire.site]]),
    bloc(310, "CLIENT", [[c.nom, true], [c.attention && "À l’attention de " + c.attention], [c.adresse], [c.complement], [[c.cp, c.ville].filter(Boolean).join(" ")],
      [c.siret && "SIRET : " + c.siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, "$1 $2 $3 $4")], [c.tva && "N° TVA : " + c.tva], [c.directeur && "Direction : " + c.directeur], [c.email],
      [c.uai && "UAI : " + c.uai], [c.finess && "FINESS : " + c.finess], [c.service && "Service (code Chorus Pro) : " + c.service], [c.engagement && "N° d’engagement ou bon de commande : " + c.engagement], [c.reference && "Votre référence : " + c.reference]]),
  );
  if (d.objet && d.objet !== d.lignes[0].designation) y = p.paragraphe(G, y + 6, "Objet : " + d.objet, D - G, { gras: true, taille: 11 });

  const prix = ttc ? 470 : 462;
  const entete = () => {
    p.rectangle(G, y - 13, D - G, 20, "#f2eef8");
    p.texte(G + 8, y, "Désignation", { gras: true }); p.texte(375, y, "Quantité", { gras: true, droite: true });
    p.texte(prix, y, ttc ? "Prix unitaire TTC" : "Prix unitaire HT", { gras: true, droite: true }); p.texte(D - 8, y, ttc ? "Total TTC" : "Total HT", { gras: true, droite: true });
    y += 24;
  };
  if (d.realisation) y = p.paragraphe(G, y + 4, "Réalisation prévue : " + d.realisation, D - G);
  y += 22; entete();
  const colonne = p.ancien ? 245 : 300;
  for (const [i, l] of d.lignes.entries()) {
    const textes = [...couper(l.designation, 10, colonne).map((t) => [t, 10]),
      ...(l.detail || "").split("\n").flatMap((t) => couper(t, 9, colonne)).filter(Boolean).map((t) => [t, 9])];
    place(Math.min(textes.length * 14, 200) + 10, entete);
    p.texte(375, y, quantite(l), { droite: true }); p.texte(prix, y, euros(l.centimes), { droite: true }); p.texte(D - 8, y, euros(totalLigne(l)), { droite: true });
    for (const [t, taille] of textes) { place(14, entete); p.texte(G + 8, y, t, { taille, teinte: taille === 9 ? GRIS : undefined }); y += taille * 1.4; }
    if (d.inclus && i === (d.inclus.ligne || 0)) y = dessinerInclus(p, d.inclus, (h) => { place(h, entete); return y; });
    p.trait(G, y - 4, D); y += 14;
  }
  place(40); y += 4;
  // En franchise de TVA, une seule ligne.
  p.texte(455, y, ttc ? "Total TTC" : "Total HT et TTC", { gras: true, taille: 12, droite: true }); p.texte(D - 8, y, euros(centimes), { gras: true, taille: 12, droite: true });
  p.texte(G, y, MENTION_TVA, { taille: 9, teinte: GRIS });
  if (ttc) p.texte(G, y + 12, "Montant hors taxe : " + euros(centimes), { taille: 9, teinte: GRIS }); // même ligne que sur la facture
  y += 30;
  // Ce que le client complète en signant ; un établissement y ajoute ce qu'il faudra pour la facture et n'est pas encore connu.
  const aRemplir = ["Date :", ...(pro ? ["Nom et fonction :", !c.siret && "SIRET :", !c.service && "Service (code Chorus Pro) :", !c.engagement && "N° d’engagement ou bon de commande :"].filter(Boolean) : ["Nom :"])];
  const cadre = Math.max(104, 34 + 20 * aRemplir.length);
  // Les conditions et la signature restent ensemble : jamais une signature seule sur la dernière page.
  const suite = cadre + 50 + (prestataire.iban ? 17 : 0) + 14 * d.conditions.split("\n").reduce((n, t) => n + couper(t, 10, D - G).length, 0);
  if (!p.ancien && suite < BAS - 60) place(suite);
  for (const t of d.conditions.split("\n")) {
    if (!t) { y += 6; continue; }
    for (const l of couper(t, 10, D - G)) { place(14); p.texte(G, y, l); y += 14; }
  }
  if (pro) {
    y += 6;
    for (const t of [RETARD, "Catégorie de l’opération : prestation de services."]) for (const l of couper(t, 9, D - G)) { place(13); p.texte(G, y, l, { taille: 9, teinte: GRIS }); y += 13; }
    if (prestataire.iban) { place(16); y += 3; p.texte(G, y, "IBAN : " + prestataire.iban.replace(/(.{4})(?=.)/g, "$1 ") + (prestataire.bic ? "   BIC : " + prestataire.bic : "")); y += 14; }
  }
  place(cadre + 14); y += 14;
  p.rectangle(G, y - 12, D - G, cadre, "#f7f4fb");
  p.texte(G + 10, y + 4, "Bon pour accord", { gras: true, teinte: VIOLET });
  aRemplir.forEach((t, i) => p.texte(G + 10, y + 26 + 20 * i, t));
  p.texte(370, y + 26, pro ? "Signature et cachet :" : "Signature :");
  pied();
  return p.fichier(`Devis ${numero}`);
}

export const reponseDevis = (devis, prestataire = devis.donnees.prestataire) => new Response(pdfDevis(devis, prestataire), { headers: {
  "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  "Content-Disposition": `attachment; filename="NumEduc-devis-${devis.numero}.pdf"`,
} });

// ---- API
async function tableau(env) {
  const db = env.BUDGET;
  const [{ results }, reglages, offres, packs] = await Promise.all([
    db.prepare("SELECT numero, statut, cree, modifie, centimes, donnees FROM devis ORDER BY cree DESC, numero DESC LIMIT 500").all(),
    lirePrestataire(env), lireOffres(db), lirePacks(db),
  ]);
  return { aujourdhui: jourParis(), devis: results.map(ouvrir), reglages, offres, packs };
}

/** Accès et crédits d'un devis écrit dans l'admin : ceux du moment pour un brouillon, figés à l'envoi. */
async function lireInclus(db, { lignes }) {
  await preparerCredits(db);
  return contenuDesLignes(lignes, await lireReglagesCredits(db)) || undefined;
}

export async function handleDevis(request, env, url) {
  if (!env.BUDGET || !env.TESTEURS) return json({ erreur: "base_absente" }, 503);
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  if (!(await adminConnecte(request, env.TESTEURS))) return json({ erreur: "connexion" }, 401);
  const db = env.BUDGET, action = url.pathname.slice("/api/admin/devis".length);
  await preparerDevis(db);

  if (request.method === "GET") {
    if (action === "") return json(await tableau(env));
    if (action === "/pdf") {
      const devis = await lire(db, url.searchParams.get("numero"));
      if (!devis) return json({ erreur: "inconnu" }, 404);
      if (devis.donnees.prestataire) return reponseDevis(devis);
      devis.donnees.inclus = await lireInclus(db, devis.donnees);
      return reponseDevis(devis, coordonnees(env, await lirePrestataire(env)));
    }
    return json({ erreur: "inconnu" }, 404);
  }
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  let corps;
  try { corps = await request.json(); } catch { corps = null; }
  if (!corps || typeof corps !== "object") return json({ erreur: "json" }, 400);

  if (action === "/reglages") {
    const [iban, bic] = [corps.iban, corps.bic].map((v) => nettoie(v, 50).replace(/[\s.-]/g, "").toUpperCase());
    if (iban && !ibanValable(iban)) return json({ erreur: "champ", champ: "r-iban", message: "Cet IBAN n’est pas valable. Recopiez-le depuis votre RIB." }, 400);
    if (bic && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic)) return json({ erreur: "champ", champ: "r-bic", message: "Ce BIC n’est pas valable : il a 8 ou 11 signes." }, 400);
    const valeur = { adresse: paragraphes(corps.adresse, 300), telephone: nettoie(corps.telephone, 30), iban, bic, conditions: paragraphes(corps.conditions, 1500) };
    await db.prepare("INSERT OR REPLACE INTO devis_reglages (cle, valeur) VALUES ('prestataire', ?)").bind(JSON.stringify(valeur)).run();
    return json({ reglages: valeur });
  }
  if (action === "/enregistrer") {
    const lu = lireDevis(corps);
    if (lu.message) return json({ erreur: "champ", ...lu }, 400);
    if (!corps.numero) {
      if (!/^[0-9a-f-]{36}$/.test(corps.demande || "")) return json({ erreur: "demande" }, 400);
      return json({ numero: await creerDevis(env, { demande: corps.demande, ...lu }) });
    }
    // Un devis fait par un directeur reste dans son compte ; modifié ici, il ne se paie plus en ligne (« produit » n'est pas repris).
    const avant = await lire(db, corps.numero);
    if (avant && avant.donnees.compte) lu.donnees.compte = avant.donnees.compte;
    const { meta } = await db.prepare("UPDATE devis SET centimes = ?, donnees = ?, modifie = ? WHERE numero = ? AND statut = 'brouillon'")
      .bind(lu.centimes, JSON.stringify(lu.donnees), new Date().toISOString(), String(corps.numero)).run();
    return meta.changes ? json({ numero: String(corps.numero) }) : json({ erreur: "fige", message: "Ce devis n’est plus un brouillon. Repassez-le en brouillon pour le modifier." }, 409);
  }
  const devis = await lire(db, corps.numero);
  if (!devis) return json({ erreur: "inconnu", message: "Ce devis n’existe plus." }, 404);
  if (action === "/statut") {
    if (!STATUTS.includes(corps.statut)) return json({ erreur: "statut" }, 400);
    const { donnees } = devis;
    if (corps.statut === "brouillon") delete donnees.prestataire;
    else if (!donnees.prestataire) {
      const reglages = await lirePrestataire(env);
      if (!reglages.adresse) return json({ erreur: "adresse", message: "Enregistrez d’abord votre adresse professionnelle, dans « Mes coordonnées » : elle doit figurer sur le devis." }, 409);
      donnees.prestataire = coordonnees(env, reglages);
      donnees.inclus = await lireInclus(db, donnees);
    }
    const { meta } = await db.prepare("UPDATE devis SET statut = ?, donnees = ?, modifie = ? WHERE numero = ? AND modifie = ?")
      .bind(corps.statut, JSON.stringify(donnees), new Date().toISOString(), devis.numero, devis.modifie).run();
    return meta.changes ? json({ ok: true }) : json({ erreur: "change", message: "Ce devis vient d’être modifié ailleurs. Rechargez la page." }, 409);
  }
  if (action === "/supprimer") {
    const { meta } = await db.prepare("DELETE FROM devis WHERE numero = ? AND statut = 'brouillon'").bind(devis.numero).run();
    return meta.changes ? json({ ok: true }) : json({ erreur: "fige", message: "Seul un brouillon peut être supprimé." }, 409);
  }
  return json({ erreur: "inconnu" }, 404);
}
