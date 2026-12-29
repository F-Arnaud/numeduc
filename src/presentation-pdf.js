// Aspect commun des devis et des factures, aux couleurs de numeduc.fr : en-tête, et liste de ce que comprend l'achat.
import { NOMS } from "./inclus.js";

/** Recopié dans chaque nouveau document : un document déjà émis garde son aspect.
 *  Sans repère : Helvetica, sans logo. 2 : logo, prix « HT ». 3 : prix « TTC ». 4 : ni l'un ni l'autre, « Net à payer » (Arnaud, 29/12/2026). */
export const PRESENTATION = 4;
/** Mots des montants. Une facture est déjà payée : « Total », son net à payer est de 0 €. taxe : petite ligne « Montant hors taxe ». */
export function motsDesMontants({ presentation = 0 }) {
  if (presentation >= 4) return { prix: "Prix unitaire", total: "Total", devis: "Net à payer", facture: "Total", taxe: true };
  if (presentation === 3) return { prix: "Prix unitaire TTC", total: "Total TTC", devis: "Total TTC", facture: "Total TTC", taxe: true };
  return { prix: "Prix unitaire HT", total: "Total HT", devis: "Total HT et TTC", facture: "Total TTC", taxe: false };
}

const G = 45, D = 550;
const GRIS = "#50456a", VIOLET = "#582f87", ORANGE = "#96440b", ROUGE = "#a31f34";
// Couleurs des noms d'applications : public/style.css.
const COULEURS = { exoeduc: "#1b4f9c", texteduc: "#0e6e64", pictoeduc: "#b0175b", fluxeduc: "#7a4a1e", scan: "#a21caf" };
const ORANGE_APPLI = "#d96a00";

/** lignes : [texte, options] sous le numéro. Rend la hauteur où commence la suite. */
export function dessinerEntete(p, { marque, titre, numero, lignes }) {
  const essai = numero.startsWith("TEST-"), mention = (y) => essai && p.texte(G, y, "DOCUMENT D’ESSAI, SANS VALEUR", { taille: 10, gras: true, teinte: ROUGE });
  const droite = (y) => lignes.forEach(([texte, options], i) => p.texte(D, y + 14 * i, texte, { ...options, droite: true }));
  if (p.ancien) {
    p.texte(G, 62, marque, { taille: 24, gras: true, teinte: VIOLET });
    p.texte(D, 58, titre, { taille: 18, gras: true, teinte: VIOLET, droite: true });
    p.texte(D, 76, "N° " + numero, { taille: 11, gras: true, droite: true });
    droite(91); mention(84);
    return 135;
  }
  p.logo(G, 30, 70);
  ["Un petit clic,", "un grand pas", "vers l’autonomie"].forEach((t, i) => p.texte(G + 82, 53 + 15.5 * i, t, { taille: 12, gras: true, teinte: i === 2 ? ORANGE : VIOLET }));
  p.texte(D, 48, titre, { taille: 22, gras: true, teinte: VIOLET, droite: true });
  p.texte(D, 66, "N° " + numero, { taille: 11, gras: true, droite: true });
  droite(81);
  p.rectangle(G, 111, D - G, 2, VIOLET); p.rectangle(G, 111, 70, 2, "#f16d16");
  mention(129);
  return essai ? 153 : 143;
}

/** Contenu de l'achat, dans le tableau, sous la désignation (Arnaud, 29/12/2026). inclus : voir contenuOffre (src/inclus.js).
 *  place(hauteur) change de page s'il le faut et rend la hauteur où écrire. Rend la hauteur atteinte. */
export function dessinerInclus(p, inclus, place) {
  const X = G + 8, large = D - 8 - X, lignes = (t) => p.couper(t, 9, large - 10);
  const LIGNE = 12, RANG = 15, COLONNES = 3;
  const rangs = Math.ceil(inclus.applis.length / COLONNES);
  let y = place(24 + RANG * rangs + inclus.parties.reduce((h, x) => h + 18 + LIGNE * x.lignes.reduce((n, t) => n + lignes(t).length, 0), 0));
  y += 6;
  p.texte(X, y, "Vos applications, sur numeduc.fr", { gras: true, taille: 9.5, teinte: VIOLET }); y += 15;
  inclus.applis.forEach(({ appli, note }, i) => {
    const [debut, fin] = NOMS[appli], x = X + (i % COLONNES) * 172, suite = x + p.largeur(debut, 10.5, true), haut = y + RANG * Math.floor(i / COLONNES);
    p.texte(x, haut, debut, { gras: true, taille: 10.5, teinte: COULEURS[appli] }); p.texte(suite, haut, fin, { gras: true, taille: 10.5, teinte: ORANGE_APPLI });
    if (note) p.texte(suite + p.largeur(fin, 10.5, true) + 5, haut, `(${note})`, { taille: 8, teinte: GRIS });
  });
  y += RANG * rangs + 2;
  for (const { titre, lignes: liste } of inclus.parties) {
    p.texte(X, y, titre, { gras: true, taille: 9.5, teinte: VIOLET }); y += 14;
    for (const t of liste) lignes(t).forEach((l, i) => { if (!i) p.texte(X, y, "•", { taille: 9, gras: true, teinte: "#f16d16" }); p.texte(X + 10, y, l, { taille: 9 }); y += LIGNE; });
    y += 4;
  }
  return y - 4;
}
