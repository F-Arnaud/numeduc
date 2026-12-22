/**
 * Contrôles déterministes d'un exercice produit par le modèle, en plus de la vérification de forme :
 * calculs dont la réponse ne correspond pas à l'opération, choix de QCM en double ou de même valeur
 * dont un seul est compté juste. Et nettoyage du markdown (**gras**, `code`) dans tous les textes.
 */
import { estObjet, type TypeExercice } from "./format";

type Objet = Record<string, unknown>;

/** Évalue une expression numérique simple (+ − × ÷ / : ^, parenthèses, virgule décimale). null si autre chose. */
export function valeur(texte: unknown): number | null {
  if (typeof texte !== "string" && typeof texte !== "number") return null;
  let s = String(texte)
    .replace(/\*\*/g, "")
    .replace(/[\u00a0\u202f\s]/g, "")
    .replace(/[−–—]/g, "-")
    .replace(/[×xX*·]/g, "*")
    .replace(/[÷:]/g, "/")
    .replace(/,/g, ".")
    .replace(/(€|%|cm²|m²|km²|cm³|m³|mm|cm|dm|km|m|kg|mg|g|L|l|cL|cl|mL|ml|h|min|s|°)$/u, "");
  if (!s || !/^[0-9.+\-*/^()]+$/.test(s)) return null;
  let i = 0;
  const voir = () => s[i];
  function nombre(): number | null {
    const m = /^\d+(\.\d+)?|^\.\d+/.exec(s.slice(i));
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  }
  function facteur(): number | null {
    if (voir() === "-") { i++; const v = facteur(); return v === null ? null : -v; }
    if (voir() === "+") { i++; return facteur(); }
    let base: number | null;
    if (voir() === "(") {
      i++;
      base = somme();
      if (voir() !== ")") return null;
      i++;
    } else base = nombre();
    if (base === null) return null;
    if (voir() === "^") {
      i++;
      const e = facteur();
      return e === null ? null : Math.pow(base, e);
    }
    return base;
  }
  function produit(): number | null {
    let v = facteur();
    while (v !== null && (voir() === "*" || voir() === "/")) {
      const op = s[i++];
      const w = facteur();
      if (w === null || (op === "/" && w === 0)) return null;
      v = op === "*" ? v * w : v / w;
    }
    return v;
  }
  function somme(): number | null {
    let v = produit();
    while (v !== null && (voir() === "+" || voir() === "-")) {
      const op = s[i++];
      const w = produit();
      if (w === null) return null;
      v = op === "+" ? v + w : v - w;
    }
    return v;
  }
  const v = somme();
  return v !== null && i === s.length && Number.isFinite(v) ? v : null;
}

/** Égalité numérique, en tolérant un arrondi au centième. */
export const egal = (a: number, b: number) => Math.abs(a - b) <= 0.0051 + Math.abs(b) * 1e-6;

/** Minuscules, sans espaces superflus ni ponctuation en bordure, pour comparer deux réponses. */
export const plier = (v: unknown) =>
  String(v ?? "").replace(/\*\*/g, "").normalize("NFC").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").replace(/^[\s.,;:!?«»"']+|[\s.,;:!?«»"']+$/g, "");

const ROMAINS: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
function romain(r: string): number | null {
  let total = 0;
  for (let k = 0; k < r.length; k++) {
    const v = ROMAINS[r[k]];
    const suivant = ROMAINS[r[k + 1]] ?? 0;
    if (!v) return null;
    total += v < suivant ? -v : v;
  }
  return total || null;
}

/** Siècle écrit seul (« XIXe siècle », « le XXe s. »), ou null. */
function siecle(texte: string): number | null {
  const m = /^\s*(?:le\s+)?([IVXLC]+)(?:e|ème|er)?\s*(?:siècle|s\.)?\s*(?:av\.?\s*J\.?-?C\.?)?\s*$/i.exec(texte);
  if (!m || /av/i.test(texte)) return null;
  return romain(m[1].toUpperCase());
}
/** Année écrite seule (« 1789 », « en 1492 »), ou null. */
function annee(texte: string): number | null {
  const m = /^\s*(?:en\s+)?(\d{3,4})\s*$/.exec(texte);
  return m ? Number(m[1]) : null;
}

/** Une année et un siècle mis ensemble : faux si l'année n'est pas dans ce siècle (1800 est au XVIIIe). */
export function anneeSiecle(a: string, b: string): string | null {
  const [an, si] = annee(a) !== null ? [annee(a), siecle(b)] : [annee(b), siecle(a)];
  if (an === null || si === null) return null;
  const juste = Math.ceil(an / 100);
  return juste === si ? null : `${an} est au ${juste}e siècle, pas au ${si}e`;
}

/** Siècle d'une date écrite seule, négatif avant J.-C. (« 753 av. J.-C. » -> -8), et si elle donne l'année ; null si illisible. */
function siecleDe(texte: string): { siecle: number; precis: boolean } | null {
  const t = texte.replace(/avant/gi, "av.").replace(/Jésus-Christ/gi, "J.-C.");
  const signe = /av\.?\s*J/i.test(t) ? -1 : 1;
  const s = /(?:^|\s)([IVXLC]+)(?:er|ème|e)\s*(?:siècle|s\.)/.exec(t);
  const n = s ? romain(s[1]) : null;
  if (n) return { siecle: signe * n, precis: false };
  const a = /(?:^|\s)(\d{1,4})(?=\s*(?:$|[a.]))/.exec(t);
  return a ? { siecle: signe * Math.ceil(Number(a[1]) / 100), precis: true } : null;
}

/** Relier des dates : problème de l'item k face aux précédents (date ou événement répété, année et son siècle), ou null. */
export function doublonDeDate(items: Record<string, unknown>[], k: number): string | null {
  const couple = (it: Record<string, unknown>) => [String((it.gauche as string[])[0]), String((it.droite as string[])[0])];
  const [date, evenement] = couple(items[k]);
  const sa = siecleDe(date);
  for (const autre of items.slice(0, k)) {
    const [d, e] = couple(autre);
    if (plier(d) === plier(date)) return `la date « ${date} » sert déjà : une date par événement`;
    if (plier(e) === plier(evenement)) return `l'événement « ${evenement} » sert déjà`;
    const sb = siecleDe(d);
    if (sa && sb && sa.siecle === sb.siecle && !(sa.precis && sb.precis)) return `« ${date} » et « ${d} » peuvent se confondre : garde une seule de ces deux dates`;
  }
  return null;
}

/** Couples [gauche, droite] du modèle -> colonnes et paires, colonne de droite mélangée. */
export function depuisCouples(it: Record<string, unknown>, hasard: () => number = Math.random, garderOrdre = false): Record<string, unknown> {
  const couples = it.couples;
  if (!Array.isArray(couples) || couples.length === 0) return it;
  if (!couples.every((c) => Array.isArray(c) && c.length === 2 && c.every((x) => typeof x === "string" && x.trim()))) return it;
  const n = couples.length;
  const ordre = [...Array(n).keys()];
  // Frise et légende : l'app range et mélange elle-même ; l'ordre du modèle (chronologique, numéros) est gardé.
  for (let essai = 0; essai < (garderOrdre ? 0 : 5); essai++) {
    for (let k = n - 1; k > 0; k--) {
      const r = Math.floor(hasard() * (k + 1));
      [ordre[k], ordre[r]] = [ordre[r], ordre[k]];
    }
    if (n < 2 || ordre.some((v, k) => v !== k)) break;
  }
  const { couples: _, ...reste } = it;
  return {
    ...reste,
    gauche: couples.map((c) => c[0]),
    droite: ordre.map((k) => couples[k][1]),
    paires: couples.map((_c, k) => [k, ordre.indexOf(k)]),
  };
}

/** Textes de l'item vus par l'élève. */
export function textesItem(it: Objet): string {
  return JSON.stringify([it.question, it.affirmation, it.segments, it.choix, it.gauche, it.droite, it.consigne, it.operation, it.liste, it.elements]);
}
const RENVOI_MARQUE = /en gras|soulign|encadr|surlign|en couleur|en italique/i;

const SINGULIER_M = ["le", "un", "ce", "cet", "mon", "ton", "son", "notre", "votre", "leur"];
const SINGULIER_F = ["la", "une", "cette", "ma", "ta", "sa", "notre", "votre", "leur"];
const PLURIEL = ["les", "des", "ces", "mes", "tes", "ses", "nos", "vos", "leurs"];
/** Déterminants interchangeables (même genre et nombre) : les deux donnent une phrase correcte. */
const JUMEAUX: Record<string, string[]> = {};
for (const groupe of [SINGULIER_M, SINGULIER_F, PLURIEL]) for (const m of groupe) JUMEAUX[m] = [...(JUMEAUX[m] ?? []), ...groupe.filter((x) => x !== m)];

export function controlerItem(type: TypeExercice, it: Objet): string | null {
  const vu = textesItem(it);
  if (type === "qcm" && typeof it.question === "string" && (it.question.match(/_{2,}/g) || []).length > 1) {
    return "la question a plusieurs trous ___ pour un seul choix : un seul trou par question";
  }
  if (/\*\*_|_\*\*/.test(vu)) return "le trou ___ est mélangé avec le gras ** : écris le trou seul, sans gras autour";
  if (RENVOI_MARQUE.test(vu) && !vu.includes("**")) {
    return "la question renvoie à un mot en gras (ou souligné), mais aucun mot n'est marqué avec **…**";
  }
  if (type === "calcul") {
    const attendu = valeur(it.operation);
    const donne = valeur(it.reponse);
    if (attendu !== null && donne !== null && !egal(donne, attendu)) {
      return `la réponse « ${it.reponse} » est fausse : ${it.operation} = ${Math.round(attendu * 1e6) / 1e6}`;
    }
  }
  if (type === "association" && Array.isArray(it.paires)) {
    for (const [g, d] of it.paires as [number, number][]) {
      const pb = anneeSiecle(String((it.gauche as string[])[g]), String((it.droite as string[])[d]));
      if (pb) return `couple faux : ${pb}`;
    }
  }
  if (type === "qcm" && typeof it.question === "string" && Array.isArray(it.choix) && Array.isArray(it.bonnes)) {
    const q = /(\d{3,4})/.exec(it.question);
    if (q && /siècle/i.test(it.question)) {
      for (const b of it.bonnes as number[]) {
        const pb = anneeSiecle(q[1], String((it.choix as string[])[b]));
        if (pb) return `bonne réponse fausse : ${pb}`;
      }
    }
  }
  if (type === "qcm" && Array.isArray(it.choix) && Array.isArray(it.bonnes)) {
    // Défini et indéfini de même genre et nombre : les deux donnent presque toujours une phrase correcte.
    const choix = (it.choix as string[]).map((c) => plier(c));
    for (const b of it.bonnes as number[]) {
      const jumeau = JUMEAUX[choix[b]];
      const k = jumeau ? choix.findIndex((c, i) => i !== b && jumeau.includes(c)) : -1;
      if (k >= 0) return `« ${(it.choix as string[])[b]} » et « ${(it.choix as string[])[k]} » conviennent tous les deux dans la phrase : remplace « ${(it.choix as string[])[k]} » par un choix vraiment faux`;
    }
  }
  if (type === "colorier" && Array.isArray(it.code) && Array.isArray(it.reponses)) {
    const vides = (it.code as Objet[]).filter((_c, k) => !(it.reponses as number[]).includes(k));
    if (vides.length) return `aucun élément pour la catégorie « ${vides[0].categorie} » : chaque couleur doit servir`;
  }
  if (type === "barrer_intrus" && Array.isArray(it.liste)) {
    const l = (it.liste as string[]).map(plier);
    if (new Set(l).size !== l.length) return "la liste contient deux fois le même élément";
  }
  if (type === "frise" && Array.isArray(it.gauche)) {
    const g = (it.gauche as string[]).map(plier);
    if (new Set(g).size !== g.length) return "deux événements ont la même date : une date par événement";
    for (const [a, b] of (it.paires as [number, number][]) ?? []) {
      const pb = anneeSiecle(String((it.gauche as string[])[a]), String((it.droite as string[])[b]));
      if (pb) return `couple faux : ${pb}`;
    }
  }
  if ((type === "qcm" || type === "entourer") && Array.isArray(it.choix) && Array.isArray(it.bonnes)) {
    const choix = it.choix as string[];
    const bonnes = new Set(it.bonnes as number[]);
    for (let a = 0; a < choix.length; a++) {
      for (let b = a + 1; b < choix.length; b++) {
        const memeTexte = plier(choix[a]) === plier(choix[b]);
        const va = valeur(choix[a]);
        const vb = valeur(choix[b]);
        const memeValeur = va !== null && vb !== null && egal(va, vb);
        if (memeTexte) return `les choix « ${choix[a]} » et « ${choix[b]} » sont identiques`;
        if (memeValeur && bonnes.has(a) !== bonnes.has(b)) {
          return `les choix « ${choix[a]} » et « ${choix[b]} » ont la même valeur, mais un seul est compté juste : garde un seul de ces deux choix`;
        }
      }
    }
  }
  return null;
}

const sansMd = (t: string) =>
  t.replace(/\*\*|`/g, "").replace(/(^|[\s(«])\*(\S[^*\n]*?\S|\S)\*(?=[\s).,;:!?»]|$)/g, "$1$2");
/** Garde seulement **gras** (mot visé par la question) ; gras déséquilibré retiré. */
const grasSeul = (t: string) => {
  // Pas de conversion de __…__ : les trous « ___ » des QCM s'écrivent avec des tirets bas.
  const u = t.replace(/`/g, "").replace(/_{2,}/g, "___");
  return (u.match(/\*\*/g) || []).length % 2 === 0 ? u : u.replace(/\*\*/g, "");
};

/** Retire le markdown de tous les textes de l'objet. */
export function sansMarkdown<T>(v: T, garder = false): T {
  if (typeof v === "string") return (garder ? grasSeul(v) : sansMd(v)) as T;
  if (Array.isArray(v)) return v.map((x) => sansMarkdown(x, garder)) as T;
  if (estObjet(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sansMarkdown(x, garder)])) as T;
  return v;
}

/** Champs où le gras **…** marque le mot visé : gardé (l'app l'affiche en gras). Ailleurs : retiré. */
export function nettoyerExercice(brut: unknown): unknown {
  if (!estObjet(brut)) return brut;
  const consigne = estObjet(brut.consigne)
    ? { ...sansMarkdown(brut.consigne), ...(typeof brut.consigne.exemple === "string" ? { exemple: grasSeul(brut.consigne.exemple) } : {}) }
    : brut.consigne;
  return { ...sansMarkdown({ ...brut, items: undefined, consigne: undefined }), consigne, items: sansMarkdown(brut.items, true) };
}
