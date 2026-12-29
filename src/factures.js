// Factures et avoirs des achats par carte (src/achats-stripe.js), en PDF.
//
// Table factures (base BUDGET), écrite dans la même transaction que les crédits : un achat payé a toujours sa facture, et les
// numéros se suivent sans trou, par année. Séries : F (factures) et A (avoirs) ; TEST-F et TEST-A sur le site de test.
// Rien n'est modifié ni effacé après coup : une facture se garde 10 ans, même si le compte est supprimé. Le vendeur, l'acheteur et
// les montants sont recopiés dans « donnees », pour qu'une facture reste la même si une adresse change ensuite.
//
// L'adresse professionnelle est obligatoire sur une facture. Le dépôt est public : elle se saisit dans /admin/devis, « Mes coordonnées »
// (table devis_reglages, clé « prestataire », une ligne d'adresse par retour à la ligne).
import { dessinerEntete, dessinerInclus, enTtc, PRESENTATION } from "./presentation-pdf.js";
import { Page } from "./pdf.js";

const MENTION_TVA = "TVA non applicable, art. 293 B du CGI";
export const VENDEUR = { nom: "Arnaud Fourcade, entrepreneur individuel (EI)", marque: "NumEduc", siret: "524 937 067 00030", site: "https://numeduc.fr" };
export const courriel = (env) => env.CONTACT_FROM || "contact@numeduc.fr";

export const jourParis = (ts) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(ts));
export const euros = (centimes) => (centimes < 0 ? "-" : "") + Math.floor(Math.abs(centimes) / 100).toString().replace(/\B(?=(\d{3})+$)/g, " ") + "," + String(Math.abs(centimes) % 100).padStart(2, "0") + " €";

export const creerTableFactures = (db) => db.prepare(
  `CREATE TABLE IF NOT EXISTS factures (
    numero TEXT PRIMARY KEY, serie TEXT NOT NULL, annee INTEGER NOT NULL, rang INTEGER NOT NULL, achat TEXT NOT NULL,
    compte TEXT NOT NULL, ts TEXT NOT NULL, centimes INTEGER NOT NULL, donnees TEXT NOT NULL,
    UNIQUE (serie, annee, rang), UNIQUE (serie, achat))`,
);

/** À placer dans la transaction de l'achat. Un second document de la même série pour le même achat est ignoré. */
export function ecrireFacture(db, { avoir = false, essai, achat, compte, centimes, donnees }) {
  const ts = new Date().toISOString();
  const annee = Number(new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric" }).format(new Date(ts)));
  return db.prepare(
    `INSERT OR IGNORE INTO factures (numero, serie, annee, rang, achat, compte, ts, centimes, donnees)
     SELECT printf('%s-%d-%04d', ?1, ?2, r), ?1, ?2, r, ?3, ?4, ?5, ?6, ?7
     FROM (SELECT COALESCE(MAX(rang), 0) + 1 AS r FROM factures WHERE serie = ?1 AND annee = ?2)`,
  ).bind((essai ? "TEST-" : "") + (avoir ? "A" : "F"), annee, achat, compte, ts, centimes, JSON.stringify(donnees));
}

/** Coordonnées saisies dans l'admin : { adresse, telephone }, vides tant que rien n'est enregistré. Une panne de la base remonte. */
export async function lireCoordonnees(db) {
  const [, { results: [l] }] = await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS devis_reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL)"),
    db.prepare("SELECT valeur FROM devis_reglages WHERE cle = 'prestataire'"),
  ]);
  const { adresse = "", telephone = "" } = l ? JSON.parse(l.valeur) : {};
  return { adresse, telephone };
}
export async function vendeurActuel(env) {
  const { adresse, telephone } = await lireCoordonnees(env.BUDGET);
  return { ...VENDEUR, presentation: PRESENTATION, adresse: adresse || "[adresse professionnelle à compléter]", telephone: telephone || "[à compléter]", email: courriel(env) };
}

const siretLisible = (s) => s.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, "$1 $2 $3 $4");

/** Une facture d'avant le 29/12/2026 (vendeur sans « presentation ») garde son ancien aspect. */
export function pdfFacture(f) {
  const d = typeof f.donnees === "string" ? JSON.parse(f.donnees) : f.donnees;
  const { vendeur: v, acheteur: a } = d, avoir = f.centimes < 0, ttc = enTtc(v), pro = a.type === "etablissement";
  const p = new Page({ ancien: !v.presentation }), G = 45, D = 550, gris = "#50456a", violet = "#582f87";
  const haut = dessinerEntete(p, { marque: v.marque, titre: avoir ? "FACTURE D’AVOIR" : "FACTURE", numero: f.numero, lignes: [
    ["Date : " + jourParis(f.ts)], ...(avoir ? [[`Annule ou réduit la facture ${d.origine.numero} du ${jourParis(d.origine.ts)}`, { taille: 9, teinte: gris }]] : [])] });
  let y, page = 1;
  const pied = () => { if (!p.ancien) p.texte(D, 818, `${avoir ? "Avoir" : "Facture"} ${f.numero}, page ${page}`, { taille: 8, teinte: gris, droite: true }); };
  /** L'ancienne facture tient toujours sur une page. */
  const place = (hauteur) => {
    if (p.ancien || y + hauteur <= 805) return;
    pied(); p.nouvellePage(); page++; y = 60;
  };

  const bloc = (x, titre, lignes) => {
    p.texte(x, haut, titre, { taille: 9, gras: true, teinte: violet });
    const remplies = lignes.filter(([t]) => t);
    // Coordonnées très longues : plus petites, pour que la facture tienne toujours sur une page.
    const taille = remplies.reduce((n, [t, gras]) => n + p.couper(t, 10, 235, gras).length, 0) > 16 ? 8 : 10;
    let y = haut + 16;
    for (const [texte, gras] of remplies) y = p.paragraphe(x, y, texte, 235, { gras, taille });
    return y;
  };
  const bas = Math.max(
    bloc(G, "PRESTATAIRE DE SERVICE", [[v.nom, true], [v.marque], ...v.adresse.split("\n").map((l) => [l]), ["SIRET : " + v.siret], [v.email], [v.site]]),
    bloc(310, "CLIENT", [
      [a.nom, true], [a.directeur && "Direction : " + a.directeur], [a.email], [a.attention && "À l’attention de " + a.attention], [a.adresse], [a.complement], [[a.cp, a.ville].filter(Boolean).join(" ")],
      [a.siret && "SIRET : " + siretLisible(a.siret)], [a.siret && "SIREN : " + siretLisible(a.siret).slice(0, 11)], [a.tva && "N° TVA : " + a.tva],
      [a.uai && "UAI : " + a.uai], [a.finess && "FINESS : " + a.finess], [a.service && "Service (code Chorus Pro) : " + a.service], [a.engagement && "N° d’engagement ou bon de commande : " + a.engagement], [a.reference && "Votre référence : " + a.reference],
    ]),
  );

  y = bas + 22;
  const prix = ttc ? 465 : 455;
  p.rectangle(G, y - 13, D - G, 20, "#f2eef8");
  p.texte(G + 8, y, "Désignation", { gras: true }); p.texte(370, y, "Quantité", { gras: true, droite: true });
  p.texte(prix, y, ttc ? "Prix unitaire TTC" : "Prix unitaire HT", { gras: true, droite: true }); p.texte(D - 8, y, ttc ? "Total TTC" : "Total HT", { gras: true, droite: true });
  y += 24;
  const depart = y, colonne = p.ancien ? 255 : 300;
  y = p.paragraphe(G + 8, y, d.designation, colonne);
  p.texte(370, depart, "1", { droite: true }); p.texte(prix, depart, euros(f.centimes), { droite: true }); p.texte(D - 8, depart, euros(f.centimes), { droite: true });
  if (d.detail) y = p.paragraphe(G + 8, y, d.detail, colonne, { taille: 9, teinte: gris });
  if (d.inclus) y = dessinerInclus(p, d.inclus, (h) => { place(h); return y; });
  y += 4; p.trait(G, y, D); y += 20;
  const total = (nom, valeur, gras) => { p.texte(455, y, nom, { gras, droite: true, taille: gras ? 12 : 10 }); p.texte(D - 8, y, valeur, { gras, droite: true, taille: gras ? 12 : 10 }); y += gras ? 20 : 16; };
  place(100); // totaux ensemble
  if (!ttc) { total("Total HT", euros(f.centimes)); total("TVA", euros(0)); }
  total(avoir ? "Total remboursé" : "Total TTC", euros(f.centimes), true);
  p.texte(G, y, MENTION_TVA, { gras: true });
  // Le prix hors taxe reste obligatoire sur une facture (CGI, annexe II, art. 242 nonies A) : petite ligne acceptée par Arnaud le 29/12/2026.
  if (ttc) { y += 13; p.texte(G, y, "Montant hors taxe : " + euros(f.centimes), { taille: 9, teinte: gris }); }
  y += 24;
  // Seule mention du règlement sur la facture.
  y = p.paragraphe(G, y, `${avoir ? "Remboursement" : "Facture payée en totalité"} le ${jourParis(d.reglement.ts)} par ${d.reglement.moyen === "virement" ? "virement bancaire" : "carte bancaire"} (Stripe, référence ${d.reglement.reference}).`, D - G, { gras: !avoir });
  if (pro && !avoir) y = p.paragraphe(G, y, "Net à payer : 0,00 €", D - G, { gras: true });
  y += 6;

  const notes = [
    "Catégorie de l’opération : prestation de services.",
    ...(d.devis && !avoir ? [`Devis n° ${d.devis}.`] : []),
    ...(avoir ? [] : [d.attente ? `Accès et crédits fournis à l’ouverture du compte NumEduc ${a.email}.` : `Crédits fournis le ${jourParis(d.reglement.ts)} sur le compte NumEduc ${a.email}.`]),
    ...(pro && !avoir ? [`Échéance : ${jourParis(d.reglement.ts)}. Escompte : néant. En cas de retard de paiement : intérêts au taux de la BCE majoré de 8 points et indemnité forfaitaire de 40 €.`] : []),
    ...(avoir || pro ? [] : ["Garantie légale de conformité : deux ans à compter de la fourniture du service numérique."]),
  ];
  for (const t of notes) { place(14 * p.couper(t, 9, D - G).length); y = p.paragraphe(G, y, t, D - G, { taille: 9, teinte: gris }) + 3; }
  pied();
  return p.fichier(`${avoir ? "Avoir" : "Facture"} ${f.numero}`);
}

export const reponsePdf = (f) => new Response(pdfFacture(f), { headers: {
  "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  "Content-Disposition": `attachment; filename="NumEduc-${f.numero}.pdf"`,
} });
