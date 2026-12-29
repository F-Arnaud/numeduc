// Ce que comprend un achat, détaillé sur le devis et la facture : applications, accès et crédits.
// Le contenu est recopié dans le devis ou la facture au moment où il est fait : il ne change plus ensuite, même si les réglages changent.
// Mêmes promesses que /compte-etablissement et /conditions-de-vente : à changer ensemble.

/** Nom de chaque application, en deux parties : la première dans sa couleur, la seconde en orange, comme sur le site. */
export const NOMS = { exoeduc: ["Exo", "Educ"], texteduc: ["Text", "Educ"], pictoeduc: ["Picto", "Educ"], fluxeduc: ["Flux", "Educ"], scan: ["Scan", " Manuscrit"] };
// Ordre d'affichage : ExoEduc et Scan Manuscrit ne se touchent jamais (Arnaud).
const ORDRE = ["exoeduc", "texteduc", "pictoeduc", "fluxeduc", "scan"];
const EN_DEVELOPPEMENT = ["exoeduc", "fluxeduc"];
const nombre = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");

/**
 * genre : « annee » (compte établissement), « recharge » (compte établissement déjà ouvert) ou « pack » (compte personnel).
 * Rend { parties: [{ titre, lignes }], applis: [{ appli, note }] }.
 */
export function contenuOffre({ genre, personnes, credits }, { nom }) {
  const compter = (n) => `${nombre(n)} ${nom[n > 1 ? 1 : 0]}`;
  const parties = genre === "annee" ? [
    { titre: "Vos accès", lignes: [
      `Jusqu’à ${personnes} codes personnels : un par utilisateur, valable sur tous ses appareils.`,
      "Un accès anticipé aux nouvelles applications en développement.",
      "L’espace du directeur : il ajoute les utilisateurs et leur envoie leur code par email.",
      "Accès pendant un an, sans renouvellement automatique.",
      "Bientôt disponibles, avec le même code : NumEduc sur le Microsoft Store, pour Windows, et l’application Android.",
    ] },
    { titre: `Vos ${nom[1]}`, lignes: [
      `${compter(credits)} pour l’année, à partager entre utilisateurs.`,
      `Les ${nom[1]} qui restent en fin d’année sont gardés et servent dès qu’une nouvelle année est payée.`,
      "Recharge possible à tout moment, depuis le compte du directeur.",
    ] },
  ] : genre === "recharge" ? [
    { titre: `Vos ${nom[1]}`, lignes: [
      `${compter(credits)}, ajoutés au compte de l’établissement et partagés entre utilisateurs.`,
      "Utilisables dans toutes ces applications, avec les codes déjà donnés.",
      "Gardés d’une année à l’autre : ils servent tant que le compte établissement est en cours.",
    ] },
  ] : [
    { titre: `Vos ${nom[1]}`, lignes: [
      `${compter(credits)} à utiliser avec votre compte NumEduc, sans date limite.`,
      "Utilisables dans ces applications ; celles en développement sont réservées aux testeurs confirmés.",
    ] },
  ];
  return {
    parties,
    applis: ORDRE.map((appli) => ({ appli, ...(EN_DEVELOPPEMENT.includes(appli) && { note: genre === "pack" ? "réservée aux testeurs" : "en développement" }) })),
  };
}

const entier = (t) => Number(t.replace(/\D/g, ""));
/**
 * Devis écrit dans /admin/devis : reconnaît les lignes toutes faites (formule, recharge, pack) à leur désignation.
 * « ligne » : rang de celle sous laquelle le contenu s'écrit. null s'il n'y en a pas, ou si le devis mélange des formules : rien n'est alors promis à la place de l'administrateur.
 */
export function contenuDesLignes(lignes, reglages) {
  const annees = [], recharges = [], packs = [];
  let premiere = -1;
  for (const [i, { designation, detail = "", quantite }] of lignes.entries()) {
    const annee = /^Compte établissement NumEduc, 1 an, jusqu’à (\d+) personnes$/.exec(designation), compris = /^(\d[\d\s]*) crédits compris/.exec(detail);
    const recharge = /^Recharge de (\d[\d\s]*) crédits NumEduc$/.exec(designation), pack = /^Pack de (\d[\d\s]*) crédits NumEduc$/.exec(designation);
    if (premiere < 0 && (recharge || pack)) premiere = i;
    if (annee) annees.push({ ligne: i, personnes: Number(annee[1]), credits: compris ? entier(compris[1]) : 0, quantite });
    if (recharge) recharges.push(entier(recharge[1]) * quantite);
    if (pack) packs.push(entier(pack[1]) * quantite);
  }
  const somme = (l) => l.reduce((a, b) => a + b, 0);
  const credits = somme(recharges) + somme(packs) + somme(annees.map((a) => a.credits));
  if (!Number.isInteger(credits) || !credits || (packs.length && (annees.length || recharges.length))) return null;
  if (annees.length) return annees.length === 1 && annees[0].quantite === 1 && annees[0].credits ? { ...contenuOffre({ genre: "annee", personnes: annees[0].personnes, credits }, reglages), ligne: annees[0].ligne } : null;
  return { ...contenuOffre({ genre: recharges.length ? "recharge" : "pack", credits }, reglages), ligne: premiere };
}
