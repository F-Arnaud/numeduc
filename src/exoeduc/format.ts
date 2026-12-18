/**
 * Format d'un exercice ExoEduc, côté Worker.
 *
 * Référence : F-Arnaud/ExoEduc, shared/exercice.ts (types) et shared/valider.ts (vérification).
 * Ce fichier en reprend les valeurs utiles au générateur et la même vérification, sans dépendance
 * vers l'autre dépôt. Niveaux du CP à la Terminale (« 2de », « 1re », « Tle » ; d'autres écritures
 * du lycée sont acceptées) : le niveau demandé est renvoyé tel quel dans l'exercice.
 */

export const VERSION_FORMAT = 1;

export const TYPES_EXERCICE = [
  "texte_a_trous",
  "qcm",
  "calcul",
  "vrai_faux",
  "association",
  "reponse_courte",
  "entourer",
  "surligner",
  "barrer_intrus",
  "colorier",
  "frise",
  "legende",
] as const;
export type TypeExercice = (typeof TYPES_EXERCICE)[number];

/** Types dont les items s'écrivent en couples [gauche, droite] (colonnes reconstruites par depuisCouples). */
export const EN_COUPLES: readonly TypeExercice[] = ["association", "frise", "legende"];

export const COULEURS = ["rouge", "bleu", "vert", "jaune", "orange", "violet"] as const;

import programme from "./programme.json";

/** Référentiel d'ExoEduc (shared/programme), recopié par tools/exoeduc-programme.mjs. */
export interface Competence {
  matiere: string;
  niveau: string;
  domaine: string;
  titre: string;
  description: string;
  notions: string[];
}
export const MATIERES: Record<string, string> = programme.matieres;
const COMPETENCES: Record<string, Competence> = programme.competences;
export const trouverCompetence = (id: string): Competence | undefined =>
  Object.prototype.hasOwnProperty.call(COMPETENCES, id) ? COMPETENCES[id] : undefined;

export type Etape = "cycle 2" | "cycle 3" | "cycle 4" | "lycée";

interface InfoNiveau {
  libelle: string;
  etape: Etape;
  /** Âge habituel des élèves, pour caler le vocabulaire. */
  age: string;
}

const N = (libelle: string, etape: Etape, age: string): InfoNiveau => ({ libelle, etape, age });
const SECONDE = N("Seconde (lycée)", "lycée", "15-16 ans");
const PREMIERE = N("Première (lycée)", "lycée", "16-17 ans");
const TERMINALE = N("Terminale (lycée)", "lycée", "17-18 ans");

/** Clé en minuscules, sans accents ni espaces. */
const NIVEAUX: Record<string, InfoNiveau> = {
  cp: N("CP", "cycle 2", "6-7 ans"),
  ce1: N("CE1", "cycle 2", "7-8 ans"),
  ce2: N("CE2", "cycle 2", "8-9 ans"),
  cm1: N("CM1", "cycle 3", "9-10 ans"),
  cm2: N("CM2", "cycle 3", "10-11 ans"),
  "6e": N("6e", "cycle 3", "11-12 ans"),
  "5e": N("5e", "cycle 4", "12-13 ans"),
  "4e": N("4e", "cycle 4", "13-14 ans"),
  "3e": N("3e", "cycle 4", "14-15 ans"),
  "2de": SECONDE,
  "2nde": SECONDE,
  "2e": SECONDE,
  seconde: SECONDE,
  "1re": PREMIERE,
  "1ere": PREMIERE,
  premiere: PREMIERE,
  tle: TERMINALE,
  term: TERMINALE,
  terminale: TERMINALE,
};

export function infoNiveau(niveau: unknown): InfoNiveau | null {
  if (typeof niveau !== "string") return null;
  const cle = niveau.normalize("NFD").replace(/[\u0300-\u036f\s]/g, "").toLowerCase();
  return NIVEAUX[cle] ?? null;
}

export const ADAPTATIONS_PAR_DEFAUT = {
  police: "lexend",
  taillePolice: 14,
  interligne: 1.5,
  espacementLarge: true,
  syllabesColorees: false,
  alternanceLignes: false,
  consigneMotsClesGras: true,
  pictosConsigne: false,
  banqueDeMots: true,
  choixMax: 3,
  aideCalcul: false,
  lectureVoixHaute: true,
  unItemParPage: false,
  questionsParPage: 0,
  uneConsigneParPage: false,
  consignesCourtes: false,
  reduireEcriture: false,
  etiquettes: false,
};

type Objet = Record<string, unknown>;
export const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);
export const estTexte = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const textes = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.every(estTexte);
const index = (v: unknown, n: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;

const verifChoix = (it: Objet) => {
  if (!estTexte(it.question)) return "question manquante";
  if (!textes(it.choix) || it.choix.length < 2) return "au moins 2 choix";
  const n = it.choix.length;
  if (!Array.isArray(it.bonnes) || it.bonnes.length === 0 || !it.bonnes.every((b) => index(b, n)))
    return "bonnes réponses invalides";
  return null;
};

const verifPaires = (it: Objet) => {
  if (!textes(it.gauche) || !textes(it.droite)) return "colonnes manquantes";
  const g = it.gauche.length;
  const d = it.droite.length;
  const ok =
    Array.isArray(it.paires) &&
    it.paires.length > 0 &&
    it.paires.every((p) => Array.isArray(p) && p.length === 2 && index(p[0], g) && index(p[1], d));
  return ok ? null : "paires invalides";
};

/** Même vérification que shared/valider.ts d'ExoEduc. */
export const verifItem: Record<TypeExercice, (it: Objet) => string | null> = {
  texte_a_trous: (it) => {
    const s = it.segments;
    if (!Array.isArray(s) || s.length === 0) return "segments manquants";
    if (!s.every((x) => typeof x === "string" || (estObjet(x) && estTexte(x.trou)))) return "segment invalide";
    return s.some((x) => estObjet(x)) ? null : "aucun trou";
  },
  qcm: verifChoix,
  calcul: (it) => (estTexte(it.operation) && estTexte(it.reponse) ? null : "opération ou réponse manquante"),
  vrai_faux: (it) => (estTexte(it.affirmation) && typeof it.reponse === "boolean" ? null : "affirmation ou réponse manquante"),
  association: verifPaires,
  reponse_courte: (it) => (estTexte(it.question) && estTexte(it.reponse) ? null : "question ou réponse manquante"),
  entourer: verifChoix,
  surligner: (it) => {
    const s = it.segments;
    if (!Array.isArray(s) || s.length === 0) return "segments manquants";
    if (!s.every((x) => typeof x === "string" || (estObjet(x) && estTexte(x.cible)))) return "segment invalide";
    return s.some((x) => estObjet(x)) ? null : "aucun mot à surligner";
  },
  barrer_intrus: (it) =>
    textes(it.liste) && it.liste.length >= 3 && index(it.intrus, it.liste.length) ? null : "liste ou intrus invalide",
  colorier: (it) => {
    const code = it.code;
    if (!Array.isArray(code) || code.length < 2 || !code.every((c) => estObjet(c) && COULEURS.includes(c.couleur as never) && estTexte(c.categorie)))
      return "code couleur invalide (2 ou 3 couleurs parmi rouge, bleu, vert, jaune, orange, violet)";
    if (new Set(code.map((c) => (c as Objet).couleur)).size !== code.length) return "deux fois la même couleur";
    if (!textes(it.elements)) return "éléments manquants";
    const r = it.reponses;
    return Array.isArray(r) && r.length === it.elements.length && r.every((x) => index(x, code.length)) ? null : "réponses invalides";
  },
  frise: verifPaires,
  legende: verifPaires,
};
