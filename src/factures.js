// Factures et avoirs des achats par carte (src/achats-stripe.js), en PDF.
//
// Table factures (base BUDGET), écrite dans la même transaction que les crédits : un achat payé a toujours sa facture, et les
// numéros se suivent sans trou, par année. Séries : F (factures) et A (avoirs) ; TEST-F et TEST-A sur le site de test.
// Rien n'est modifié ni effacé après coup : une facture se garde 10 ans, même si le compte est supprimé. Le vendeur, l'acheteur et
// les montants sont recopiés dans « donnees », pour qu'une facture reste la même si une adresse change ensuite.
//
// L'adresse professionnelle est obligatoire sur une facture. Le dépôt est public : elle vient du secret Cloudflare VENDEUR_ADRESSE.
import { Page, couper } from "./pdf.js";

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

export const vendeurActuel = (env) => ({ ...VENDEUR, adresse: env.VENDEUR_ADRESSE || "[adresse professionnelle à compléter]", email: courriel(env) });

const siretLisible = (s) => s.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, "$1 $2 $3 $4");

export function pdfFacture(f) {
  const d = typeof f.donnees === "string" ? JSON.parse(f.donnees) : f.donnees;
  const { vendeur: v, acheteur: a } = d, avoir = f.centimes < 0, pro = a.type === "etablissement";
  const p = new Page(), G = 45, D = 550, gris = "#50456a", violet = "#582f87";
  p.texte(G, 62, v.marque, { taille: 24, gras: true, teinte: violet });
  p.texte(D, 58, avoir ? "FACTURE D’AVOIR" : "FACTURE", { taille: 18, gras: true, teinte: violet, droite: true });
  p.texte(D, 76, "N° " + f.numero, { taille: 11, gras: true, droite: true });
  p.texte(D, 91, "Date : " + jourParis(f.ts), { droite: true });
  if (avoir) p.texte(D, 105, `Annule ou réduit la facture ${d.origine.numero} du ${jourParis(d.origine.ts)}`, { taille: 9, teinte: gris, droite: true });
  if (f.numero.startsWith("TEST-")) p.texte(G, 84, "DOCUMENT D’ESSAI, SANS VALEUR", { taille: 10, gras: true, teinte: "#a31f34" });

  const bloc = (x, titre, lignes) => {
    p.texte(x, 135, titre, { taille: 9, gras: true, teinte: violet });
    const remplies = lignes.filter(([t]) => t);
    // Coordonnées très longues : plus petites, pour que la facture tienne toujours sur une page.
    const taille = remplies.reduce((n, [t, gras]) => n + couper(t, 10, 235, gras).length, 0) > 16 ? 8 : 10;
    let y = 151;
    for (const [texte, gras] of remplies) y = p.paragraphe(x, y, texte, 235, { gras, taille });
    return y;
  };
  const bas = Math.max(
    bloc(G, "VENDEUR", [[v.nom, true], [v.marque], ...v.adresse.split(/\s*\|\s*/).map((l) => [l]), ["SIRET : " + v.siret], [v.email], [v.site]]),
    bloc(310, "CLIENT", [
      [a.nom, true], [a.attention && "À l’attention de " + a.attention], [a.adresse], [a.complement], [[a.cp, a.ville].filter(Boolean).join(" ")],
      [a.siret && "SIRET : " + siretLisible(a.siret)], [a.siret && "SIREN : " + siretLisible(a.siret).slice(0, 11)], [a.tva && "N° TVA : " + a.tva], [a.email],
      [a.service && "Service (code Chorus Pro) : " + a.service], [a.engagement && "N° d’engagement ou bon de commande : " + a.engagement], [a.reference && "Votre référence : " + a.reference],
    ]),
  );

  let y = bas + 22;
  p.rectangle(G, y - 13, D - G, 20, "#f2eef8");
  p.texte(G + 8, y, "Désignation", { gras: true }); p.texte(370, y, "Quantité", { gras: true, droite: true });
  p.texte(455, y, "Prix unitaire HT", { gras: true, droite: true }); p.texte(D - 8, y, "Total HT", { gras: true, droite: true });
  y += 24;
  const depart = y;
  y = p.paragraphe(G + 8, y, d.designation, 255);
  p.texte(370, depart, "1", { droite: true }); p.texte(455, depart, euros(f.centimes), { droite: true }); p.texte(D - 8, depart, euros(f.centimes), { droite: true });
  if (d.detail) y = p.paragraphe(G + 8, y, d.detail, 255, { taille: 9, teinte: gris });
  y += 4; p.trait(G, y, D); y += 20;
  const total = (nom, valeur, gras) => { p.texte(455, y, nom, { gras, droite: true, taille: gras ? 12 : 10 }); p.texte(D - 8, y, valeur, { gras, droite: true, taille: gras ? 12 : 10 }); y += gras ? 20 : 16; };
  total("Total HT", euros(f.centimes)); total("TVA", euros(0));
  total(avoir ? "Total remboursé" : "Total TTC", euros(f.centimes), true);
  if (!avoir) { total("Déjà payé", euros(f.centimes)); total("Reste à payer", euros(0), true); }
  p.texte(G, y, MENTION_TVA, { gras: true }); y += 24;

  const notes = [
    `${avoir ? "Remboursement" : "Payée"} le ${jourParis(d.reglement.ts)} par carte bancaire (Stripe, référence ${d.reglement.reference}).`,
    "Catégorie de l’opération : prestation de services.",
    ...(avoir ? [] : [`Crédits fournis le ${jourParis(d.reglement.ts)} sur le compte NumEduc ${a.email}.`]),
    ...(avoir ? [] : pro
      ? ["Pas d’escompte pour paiement anticipé. En cas de retard de paiement : pénalités au taux de trois fois l’intérêt légal et indemnité forfaitaire de 40 € pour frais de recouvrement."]
      : ["Garantie légale de conformité : deux ans à compter de la fourniture du service numérique."]),
  ];
  for (const t of notes) y = p.paragraphe(G, y, t, D - G, { taille: 9, teinte: gris }) + 3;
  return p.fichier(`${avoir ? "Avoir" : "Facture"} ${f.numero}`);
}

export const reponsePdf = (f) => new Response(pdfFacture(f), { headers: {
  "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  "Content-Disposition": `attachment; filename="NumEduc-${f.numero}.pdf"`,
} });
