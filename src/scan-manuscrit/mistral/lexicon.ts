/**
 * Indices lexicaux pour la correction : repère dans le texte OCR les mots absents des listes de référence
 * (dictionnaire français, prénoms, noms de famille, communes, sigles courants) et propose, pour chacun,
 * quelques mots proches par la forme des lettres manuscrites (distance d'édition pondérée : a/o/e, u/n, m/n, l/t…).
 *
 * Les propositions sont des INDICES donnés au modèle de correction, qui ne les retient que si la photo
 * et le sens de la phrase les confirment. Rien n'est remplacé automatiquement ici.
 *
 * Données (dossier functions/data, voir data/README.md pour les sources et licences) :
 *   fr-mots.txt.gz          formes fléchies du français, triées par fréquence (Grammalecte, MPL 2.0)
 *   fr-prenoms.txt.gz       prénoms (INSEE, Licence Ouverte 2.0)
 *   fr-noms.txt.gz          noms de famille (INSEE, Licence Ouverte 2.0)
 *   fr-communes.txt.gz      communes (INSEE COG, Licence Ouverte 2.0)
 *   fr-abreviations.txt.gz  sigles et abréviations courants (liste maison)
 */
// Version Worker : les listes sont intégrées au Worker (règle « Data » de wrangler.jsonc) au lieu d'être lues sur disque.
import { gunzipSync } from "node:zlib";
import motsGz from "../data/fr-mots.txt.gz";
import prenomsGz from "../data/fr-prenoms.txt.gz";
import nomsGz from "../data/fr-noms.txt.gz";
import communesGz from "../data/fr-communes.txt.gz";
import abreviationsGz from "../data/fr-abreviations.txt.gz";

/** Nombre maximal de mots signalés par note (borne le temps de calcul et la taille du prompt). */
export const LEXICON_MAX_SUSPECTS = 40;
/** Budget de temps de la recherche (ms) : au-delà, les mots restants ne sont pas signalés (latence bornée). */
export const LEXICON_TIME_BUDGET_MS = 2500;
/** Nombre de propositions par mot signalé (mots courants), et de noms propres proposés en plus. */
export const LEXICON_MAX_CANDIDATES = 5;
export const LEXICON_MAX_NAMES = 3;
/** Distance maximale pour un mot courant / pour un nom propre ou un sigle (plus stricte). */
export const LEXICON_MAX_DISTANCE_WORD = 2;
export const LEXICON_MAX_DISTANCE_NAME = 1;
/** Distance maximale vers un mot courant pour un mot à majuscule initiale (début de phrase ou nom propre). */
export const LEXICON_MAX_DISTANCE_CAPITALIZED = 1.5;
/** Mot en minuscules : un nom propre n'est proposé que s'il est très proche (une lettre semblable) et plus proche que tout mot courant. */
export const LEXICON_MAX_DISTANCE_NAME_LOWERCASE = 0.5;
/** Rang de fréquence au-delà duquel un mot du dictionnaire est jugé rare (léger malus). */
const RARE_RANK = 60_000;

const VOWELS = /[aeiouyàâäéèêëîïôöùûüÿœæ]/i;
const TOKEN = /[A-Za-zÀ-ÖØ-öø-ÿŒœÆæ]+/g;

/** Retire les accents et la cédille (é → e, ç → c), ligatures développées, minuscules. */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .toLowerCase();
}

/** Groupes de lettres facilement confondues en écriture cursive : substitution à demi-coût. */
// Minuscules cursives, et majuscules cursives comparées en minuscules (C/L/E/G, I/J…).
const LOOKALIKE_GROUPS = ["aoe", "ec", "lte", "li", "ur", "nu", "mn", "il", "ij", "bl", "hk", "vu", "rs", "gq", "fl", "ce", "oa", "yg", "cl", "cg"];
const LOOKALIKE = new Set<string>();
for (const g of LOOKALIKE_GROUPS) for (const a of g) for (const b of g) if (a !== b) LOOKALIKE.add(a + b);

const INDEL = 0.8;

/**
 * Distance d'édition pondérée entre deux mots (comparés sans accents), avec abandon dès que `max` est dépassé.
 * Lettres semblables : 0,5 ; autre substitution : 1 ; insertion/suppression : 0,8 ; différence d'accent seule : 0,2.
 */
export function shapeDistance(a: string, b: string, max = Infinity): number {
  return foldedDistance(a, fold(a), b, fold(b), max);
}

function foldedDistance(a: string, fa: string, b: string, fb: string, max: number): number {
  if (fa === fb) return a.toLowerCase() === b.toLowerCase() ? 0 : 0.2;
  const n = fa.length;
  const m = fb.length;
  if (Math.abs(n - m) * INDEL > max) return Infinity;
  let prev = new Float64Array(m + 1);
  let cur = new Float64Array(m + 1);
  for (let j = 0; j <= m; j++) prev[j] = j * INDEL;
  for (let i = 1; i <= n; i++) {
    cur[0] = i * INDEL;
    let best = cur[0];
    const x = fa.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      const y = fb.charCodeAt(j - 1);
      const sub = x === y ? 0 : LOOKALIKE.has(fa[i - 1] + fb[j - 1]) ? 0.5 : 1;
      const v = Math.min(prev[j] + INDEL, cur[j - 1] + INDEL, prev[j - 1] + sub);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return Infinity;
    [prev, cur] = [cur, prev];
  }
  return prev[m];
}

interface Entry {
  word: string;
  folded: string;
  rank: number;
}

/** Index par longueur (forme sans accents) pour ne comparer qu'aux mots de longueur voisine. */
class LengthIndex {
  private readonly byLength = new Map<number, Entry[]>();
  constructor(words: string[]) {
    words.forEach((word, rank) => {
      const folded = fold(word);
      const list = this.byLength.get(folded.length) ?? [];
      list.push({ word, folded, rank });
      this.byLength.set(folded.length, list);
    });
  }
  nearest(token: string, maxDistance: number, rarePenalty: boolean): Array<{ word: string; d: number; rank: number }> {
    const folded = fold(token);
    const len = folded.length;
    const span = Math.floor(maxDistance / INDEL);
    const out: Array<{ word: string; d: number; rank: number }> = [];
    for (let L = Math.max(1, len - span); L <= len + span; L++) {
      for (const e of this.byLength.get(L) ?? []) {
        const d = foldedDistance(token, folded, e.word, e.folded, maxDistance);
        if (d <= maxDistance) out.push({ word: e.word, d: d + (rarePenalty && e.rank > RARE_RANK ? 0.3 : 0), rank: e.rank });
      }
    }
    return out;
  }
}

export interface Lexicon {
  words: Set<string>; // minuscules, avec accents
  names: Set<string>; // forme sans accents, minuscules (prénoms, noms, communes)
  abbreviations: Set<string>; // majuscules
  wordIndex: LengthIndex;
  nameIndex: LengthIndex;
  abbreviationIndex: LengthIndex;
}

const DONNEES: Record<string, ArrayBuffer> = {
  "fr-mots.txt.gz": motsGz,
  "fr-prenoms.txt.gz": prenomsGz,
  "fr-noms.txt.gz": nomsGz,
  "fr-communes.txt.gz": communesGz,
  "fr-abreviations.txt.gz": abreviationsGz,
};

function readList(file: string): string[] {
  return gunzipSync(new Uint8Array(DONNEES[file]))
    .toString("utf8")
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Le chargement coûte environ 250 ms de calcul et 60 Mo de mémoire par instance : il n'est possible
 * qu'avec l'offre Workers payante. Activé par la variable SCAN_LEXIQUE = "oui" (voir scan.js) ;
 * sinon les indices lexicaux sont simplement omis (lexicalSuspects renvoie une liste vide).
 */
export const lexiconSettings = { enabled: false };

let cached: Lexicon | null = null;

export function loadLexicon(): Lexicon {
  if (!lexiconSettings.enabled) throw new Error("lexicon_disabled");
  if (cached) return cached;
  const words = readList("fr-mots.txt.gz");
  const names = [...readList("fr-prenoms.txt.gz"), ...readList("fr-noms.txt.gz"), ...readList("fr-communes.txt.gz")];
  // Les noms composés (Jean-Pierre, Saint-Étienne) sont aussi indexés par morceau.
  const nameParts = [...new Set(names.flatMap((n) => n.split(/[-' ]+/)).filter((p) => p.length >= 2))];
  const abbreviations = readList("fr-abreviations.txt.gz").map((s) => s.toUpperCase());
  cached = {
    words: new Set(words),
    names: new Set(nameParts.map(fold)),
    abbreviations: new Set(abbreviations),
    wordIndex: new LengthIndex(words),
    nameIndex: new LengthIndex(nameParts),
    abbreviationIndex: new LengthIndex(abbreviations),
  };
  return cached;
}

export type SuspectKind = "mot" | "nom" | "sigle";

export interface Suspect {
  token: string;
  kind: SuspectKind;
  /** Mots courants proches (ou sigles proches pour un sigle). */
  candidates: string[];
  /** Prénoms, noms ou communes proches : un mot mal lu peut être un nom propre. */
  names: string[];
  /** Entrées proches du vocabulaire personnel de l'utilisateur (prioritaires). */
  personal?: string[];
}

/** Distance maximale pour proposer une entrée du vocabulaire personnel (plus large : ce sont des mots que l'utilisateur emploie). */
export const LEXICON_MAX_DISTANCE_PERSONAL = 2;
export const LEXICON_MAX_PERSONAL = 3;

/** Mots du vocabulaire personnel (entrées de plusieurs mots découpées), repliés pour la comparaison. */
export function personalTokens(vocabulary: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const entry of vocabulary) for (const m of entry.matchAll(TOKEN)) if (m[0].length >= 2) out.set(fold(m[0]), m[0]);
  return out;
}

function nearestPersonal(token: string, personal: Map<string, string>): string[] {
  if (personal.size === 0) return [];
  const list: Array<{ word: string; d: number; rank: number }> = [];
  let rank = 0;
  for (const word of personal.values()) {
    const d = shapeDistance(token.toLowerCase(), word.toLowerCase(), LEXICON_MAX_DISTANCE_PERSONAL);
    if (d <= LEXICON_MAX_DISTANCE_PERSONAL) list.push({ word, d, rank: rank++ });
  }
  return list
    .sort((a, b) => a.d - b.d || a.rank - b.rank)
    .map((c) => c.word)
    .filter((w) => w !== token)
    .slice(0, LEXICON_MAX_PERSONAL);
}

function isKnown(token: string, lex: Lexicon): boolean {
  const lower = token.toLowerCase();
  if (lex.words.has(lower)) return true;
  if (/[A-ZÀ-ÖØ-ÞŒÆ]/.test(token) && lex.names.has(fold(token))) return true;
  if (lex.abbreviations.has(token.toUpperCase())) return true; // RDV, rdv, Mme…
  return false;
}

/** Recopie la casse du mot lu (Majuscule initiale) sur la proposition. */
function matchCase(candidate: string, token: string): string {
  if (/^[A-ZÀ-ÖØ-ÞŒÆ]/.test(token) && !/^[A-ZÀ-ÖØ-ÞŒÆ]/.test(candidate)) return candidate[0].toUpperCase() + candidate.slice(1);
  return candidate;
}

/**
 * Classe un mot inconnu :
 * - chiffres, mots de moins de 3 lettres, abréviations sans voyelle (tps, pbl) : jamais signalés ;
 * - TOUT EN MAJUSCULES (2 à 6 lettres) : sigle, comparé à la liste des sigles seulement ;
 * - Majuscule initiale : nom propre possible, comparé aux noms (strict) et aux mots courants ;
 * - sinon : mot courant, comparé au dictionnaire.
 */
function classify(token: string): SuspectKind | null {
  if (/\d/.test(token)) return null;
  if (token.length >= 2 && token.length <= 6 && token === token.toUpperCase() && /[A-Z]/.test(fold(token).toUpperCase())) return "sigle";
  if (token.length < 3) return null;
  if (!VOWELS.test(token)) return null;
  if (/[A-ZÀ-ÖØ-ÞŒÆ]/.test(token.slice(1))) return null; // casse mélangée (ex. « COVkiné ») : laissé au modèle
  return /^[A-ZÀ-ÖØ-ÞŒÆ]/.test(token) ? "nom" : "mot";
}

function rankCandidates(list: Array<{ word: string; d: number; rank: number }>, token: string, limit: number): string[] {
  const seen = new Set<string>();
  return list
    .sort((a, b) => a.d - b.d || a.rank - b.rank)
    .map((c) => matchCase(c.word, token))
    .filter((w) => w !== token && !seen.has(w) && (seen.add(w), true))
    .slice(0, limit);
}

/** Prénoms et noms bien lus ailleurs dans la note (Majuscule, absents du dictionnaire courant) : proposés en premier. */
function namesInNote(text: string, lex: Lexicon): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(TOKEN)) {
    const t = m[0];
    if (t.length >= 3 && /^[A-ZÀ-ÖØ-ÞŒÆ][a-zà-öø-ÿœæ]+$/.test(t) && !lex.words.has(t.toLowerCase()) && lex.names.has(fold(t))) out.add(t);
  }
  return [...out];
}

function nearestNames(token: string, lex: Lexicon, noteNames: string[], maxDistance = LEXICON_MAX_DISTANCE_NAME): string[] {
  const fromNote = noteNames
    .map((word, rank) => ({ word, d: shapeDistance(token, word, LEXICON_MAX_DISTANCE_CAPITALIZED), rank: -1000 + rank }))
    .filter((c) => c.d <= Math.max(maxDistance, LEXICON_MAX_DISTANCE_NAME))
    .map((c) => ({ ...c, d: c.d - 1 })); // un nom déjà présent dans la note passe devant
  const capitalized = token[0].toUpperCase() + token.slice(1);
  return rankCandidates([...fromNote, ...lex.nameIndex.nearest(token, maxDistance, false)], capitalized, LEXICON_MAX_NAMES).filter(
    (w) => w.toLowerCase() !== token.toLowerCase(),
  );
}

export function findSuspects(
  text: string,
  lex: Lexicon = loadLexicon(),
  budgetMs = LEXICON_TIME_BUDGET_MS,
  vocabulary: readonly string[] = [],
): Suspect[] {
  const deadline = Date.now() + budgetMs;
  const personal = personalTokens(vocabulary);
  const out: Suspect[] = [];
  const done = new Set<string>();
  const noteNames = namesInNote(text, lex);
  for (const m of text.matchAll(TOKEN)) {
    const token = m[0];
    if (done.has(token)) continue;
    done.add(token);
    const kind = classify(token);
    if (!kind || isKnown(token, lex) || personal.has(fold(token))) continue;
    let candidates: string[];
    let names: string[] = [];
    if (kind === "sigle") {
      candidates = rankCandidates(lex.abbreviationIndex.nearest(token, LEXICON_MAX_DISTANCE_NAME, false), token, LEXICON_MAX_CANDIDATES);
    } else if (kind === "nom") {
      names = nearestNames(token, lex, noteNames);
      candidates = rankCandidates(lex.wordIndex.nearest(token.toLowerCase(), LEXICON_MAX_DISTANCE_CAPITALIZED, true), token, LEXICON_MAX_CANDIDATES);
    } else {
      const words = lex.wordIndex.nearest(token, LEXICON_MAX_DISTANCE_WORD, true);
      candidates = rankCandidates([...words], token, LEXICON_MAX_CANDIDATES);
      const bestWord = Math.min(Infinity, ...words.map((w) => w.d));
      // un mot courant mal lu peut être un prénom écrit sans majuscule apparente (« lindy » pour « Cindy »)
      if (bestWord > LEXICON_MAX_DISTANCE_NAME_LOWERCASE) names = nearestNames(token, lex, noteNames, LEXICON_MAX_DISTANCE_NAME_LOWERCASE);
    }
    const mine = nearestPersonal(token, personal);
    const taken = new Set(mine.map((c) => c.toLowerCase()));
    candidates = candidates.filter((c) => !taken.has(c.toLowerCase()));
    candidates.forEach((c) => taken.add(c.toLowerCase()));
    names = names.filter((n) => !taken.has(n.toLowerCase()));
    if (candidates.length > 0 || names.length > 0 || mine.length > 0) {
      out.push(mine.length > 0 ? { token, kind, candidates, names, personal: mine } : { token, kind, candidates, names });
    }
    if (out.length >= LEXICON_MAX_SUSPECTS || Date.now() > deadline) break;
  }
  return out;
}

const KIND_LABEL: Record<SuspectKind, string> = {
  mot: "mot",
  nom: "nom propre possible",
  sigle: "sigle possible",
};

/** Bloc texte ajouté à la demande de correction (vide si aucun mot suspect). */
export function formatSuspects(suspects: Suspect[]): string {
  return suspects
    .map((s) => {
      const parts: string[] = [];
      if ((s.personal ?? []).length > 0) parts.push(`vocabulaire de l'utilisateur : ${s.personal!.join(", ")}`);
      if (s.candidates.length > 0) parts.push(s.candidates.join(", "));
      if ((s.names ?? []).length > 0) parts.push(`noms propres : ${s.names.join(", ")}`);
      return `- « ${s.token} » (${KIND_LABEL[s.kind]}) : ${parts.join(" ; ")}`;
    })
    .join("\n");
}
