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
  String(v ?? "").normalize("NFC").toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").replace(/^[\s.,;:!?«»"']+|[\s.,;:!?«»"']+$/g, "");

export function controlerItem(type: TypeExercice, it: Objet): string | null {
  if (type === "calcul") {
    const attendu = valeur(it.operation);
    const donne = valeur(it.reponse);
    if (attendu !== null && donne !== null && !egal(donne, attendu)) {
      return `la réponse « ${it.reponse} » est fausse : ${it.operation} = ${Math.round(attendu * 1e6) / 1e6}`;
    }
  }
  if (type === "qcm" && Array.isArray(it.choix) && Array.isArray(it.bonnes)) {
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

/** Retire le markdown (gras, italique, code) de tous les textes de l'objet. */
export function sansMarkdown<T>(v: T): T {
  if (typeof v === "string") {
    return v.replace(/\*\*|__|`/g, "").replace(/(^|[\s(«])\*(\S[^*\n]*?\S|\S)\*(?=[\s).,;:!?»]|$)/g, "$1$2") as T;
  }
  if (Array.isArray(v)) return v.map(sansMarkdown) as T;
  if (estObjet(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sansMarkdown(x)])) as T;
  return v;
}
