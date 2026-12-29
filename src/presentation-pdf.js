// Aspect commun des devis et des factures, aux couleurs de numeduc.fr : en-tête, et tableau de ce que comprend l'achat.
import { NOMS } from "./inclus.js";

/** Recopié dans chaque nouveau document. Un document déjà émis sans ce repère garde l'aspect d'avant (Helvetica, sans logo). */
export const PRESENTATION = 2;

const G = 45, D = 550;
const GRIS = "#50456a", VIOLET = "#582f87", ORANGE = "#96440b", ROUGE = "#a31f34", LAVANDE = "#f2eef8";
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

/** inclus : voir contenuOffre (src/inclus.js). place(hauteur) change de page s'il le faut et rend la hauteur où écrire. Rend la hauteur atteinte. */
export function dessinerInclus(p, inclus, place) {
  const large = D - G - 14, lignes = (t) => p.couper(t, 9, large - 10);
  const LIGNE = 12.5, RANG = 15;
  const tableau = 34 + RANG * inclus.usages.length;
  const hauteur = 26 + inclus.parties.reduce((h, x) => h + 18 + LIGNE * x.lignes.reduce((n, t) => n + lignes(t).length, 0), 0) + tableau;
  let y = place(hauteur);

  p.rectangle(G, y - 4, D - G, 22, VIOLET);
  p.texte(G + 10, y + 11, inclus.titre, { gras: true, taille: 11, teinte: "#ffffff" });
  y += 34;
  for (const { titre, lignes: liste } of inclus.parties) {
    p.texte(G + 10, y, titre, { gras: true, teinte: VIOLET }); y += 14;
    for (const t of liste) lignes(t).forEach((l, i) => { if (!i) p.texte(G + 10, y, "•", { taille: 9, gras: true, teinte: "#f16d16" }); p.texte(G + 20, y, l, { taille: 9 }); y += LIGNE; });
    y += 4;
  }
  y += 5;
  p.rectangle(G, y - 11, D - G, 16, LAVANDE);
  p.texte(G + 10, y, "Application", { taille: 9, gras: true }); p.texte(G + 175, y, "Une création", { taille: 9, gras: true });
  p.texte(D - 10, y, inclus.nom[0].toUpperCase() + inclus.nom.slice(1), { taille: 9, gras: true, droite: true });
  y += 18;
  for (const { appli, usage, prix, note } of inclus.usages) {
    const [debutNom, finNom] = NOMS[appli], x = G + 10, suite = x + p.largeur(debutNom, 10, true);
    p.texte(x, y, debutNom, { gras: true, teinte: COULEURS[appli] }); p.texte(suite, y, finNom, { gras: true, teinte: ORANGE_APPLI });
    if (note) p.texte(suite + p.largeur(finNom, 10, true) + 6, y, `(${note})`, { taille: 8, teinte: GRIS });
    p.texte(G + 175, y, usage, { taille: 9 }); p.texte(D - 10, y, String(prix), { taille: 10, gras: true, droite: true });
    y += RANG;
    p.trait(G, y - 10.5, D);
  }
  return y + 8;
}
