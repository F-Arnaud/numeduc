/**
 * Vote entre deux lectures : alignement mot à mot (plus longue sous-suite commune), désaccords regroupés en passages,
 * application des choix de l'arbitre et calcul des mots incertains (positions dans le texte final).
 * Logique pure, sans appel réseau (testée unitairement).
 */
import { UNCERTAIN_MAX_ALTERNATIVES, UNCERTAIN_MAX_SPANS, VOTE_MAX_DISAGREEMENTS, VOTE_MAX_HUNK_WORDS } from "../config";

/** Mot incertain renvoyé au client : positions [start, end[ en unités UTF-16 du texte final (comme String Kotlin/JS). */
export interface UncertainSpan {
  start: number;
  end: number;
  /** 0 à 3 propositions différentes du texte affiché (0 : mot illisible, à saisir par l'utilisateur). */
  alternatives: string[];
}

export interface Token {
  /** Texte du mot sans la ponctuation de début et de fin (« maison. » → « maison »). */
  core: string;
  start: number;
  end: number;
  key: string;
}

const EDGE_PUNCT = /^[\s"'«»“”(),.;:!?…]+|[\s"'«»“”(),.;:!?…]+$/g;

/** Clé de comparaison : minuscules, apostrophes et flèches unifiées. Les accents comptent (é ≠ e). */
export function tokenKey(core: string): string {
  return core
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/^(=>|->|⇒|→)$/, "→");
}

export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  for (const m of text.matchAll(/\S+/g)) {
    const raw = m[0];
    const lead = raw.length - raw.replace(/^[\s"'«»“”(),.;:!?…]+/, "").length;
    const core = raw.replace(EDGE_PUNCT, "");
    if (core.length === 0) continue; // ponctuation seule (« : », « ? ») : ignorée pour le vote
    const start = m.index! + lead;
    const end = start + core.length;
    out.push({ core, start, end, key: tokenKey(core) });
  }
  return out;
}

export interface Hunk {
  /** Indices [aFrom, aTo[ dans les mots de A, [bFrom, bTo[ dans ceux de B. */
  aFrom: number;
  aTo: number;
  bFrom: number;
  bTo: number;
}

/** Alignement LCS (programmation dynamique, notes ≤ quelques centaines de mots) puis passages en désaccord. */
export function diffHunks(a: Token[], b: Token[]): Hunk[] {
  const n = a.length;
  const m = b.length;
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i].key === b[j].key ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const hunks: Hunk[] = [];
  let i = 0;
  let j = 0;
  let open: Hunk | null = null;
  const close = () => {
    if (open && (open.aTo > open.aFrom || open.bTo > open.bFrom)) hunks.push(open);
    open = null;
  };
  while (i < n || j < m) {
    if (i < n && j < m && a[i].key === b[j].key) {
      close();
      i++;
      j++;
      continue;
    }
    if (!open) open = { aFrom: i, aTo: i, bFrom: j, bTo: j };
    if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) {
      j++;
      open.bTo = j;
    } else {
      i++;
      open.aTo = i;
    }
  }
  close();
  return hunks;
}

export interface Disagreement {
  id: number;
  /** Plage [start, end[ dans le texte A remplacée par le choix (start === end : insertion). */
  start: number;
  end: number;
  a: string;
  b: string;
}

function slice(text: string, toks: Token[], from: number, to: number): string {
  if (to <= from) return "";
  return text.slice(toks[from].start, toks[to - 1].end).replace(/\s+/g, " ");
}

/** Désaccords soumis à l'arbitre : passages courts (≤ 4 mots par côté), sur une seule ligne de A. */
export function disagreements(textA: string, textB: string): { items: Disagreement[]; skipped: number } {
  const ta = tokenize(textA);
  const tb = tokenize(textB);
  const items: Disagreement[] = [];
  let skipped = 0;
  for (const h of diffHunks(ta, tb)) {
    const aLen = h.aTo - h.aFrom;
    const bLen = h.bTo - h.bFrom;
    if (aLen > VOTE_MAX_HUNK_WORDS || bLen > VOTE_MAX_HUNK_WORDS || items.length >= VOTE_MAX_DISAGREEMENTS) {
      skipped++;
      continue;
    }
    let start: number;
    let end: number;
    if (aLen > 0) {
      start = ta[h.aFrom].start;
      end = ta[h.aTo - 1].end;
      if (textA.slice(start, end).includes("\n")) {
        skipped++;
        continue;
      }
    } else {
      // insertion proposée par B : après le mot précédent de A (ou avant le premier)
      start = end = h.aFrom > 0 ? ta[h.aFrom - 1].end : ta.length > 0 ? ta[0].start : 0;
    }
    const a = slice(textA, ta, h.aFrom, h.aTo);
    const b = slice(textB, tb, h.bFrom, h.bTo);
    items.push({ id: items.length + 1, start, end, a, b });
  }
  return { items, skipped };
}

/** Texte A annoté pour l'arbitre : chaque désaccord devient [#n A=« … » | B=« … »]. */
export function annotate(textA: string, items: Disagreement[]): string {
  let out = "";
  let pos = 0;
  for (const d of items) {
    out += textA.slice(pos, d.start);
    const gapBefore = d.start === d.end && d.start > 0 && !/\s$/.test(out) ? " " : "";
    out += `${gapBefore}[#${d.id} A=« ${d.a} » | B=« ${d.b} »]`;
    pos = d.end;
  }
  return out + textA.slice(pos);
}

export type Certainty = "haute" | "basse";

export interface Choice {
  id: number;
  text: string;
  certainty: Certainty;
}

/** Lit la réponse JSON de l'arbitre ; entrées invalides ignorées (le passage garde alors A, signalé incertain). */
export function parseArbiter(raw: string, items: Disagreement[]): Map<number, Choice> {
  const out = new Map<number, Choice>();
  let json: unknown;
  try {
    const m = raw.match(/\{[\s\S]*\}/);
    json = JSON.parse(m ? m[0] : raw);
  } catch {
    return out;
  }
  const list = (json as { choix?: unknown })?.choix;
  if (!Array.isArray(list)) return out;
  const byId = new Map(items.map((d) => [d.id, d]));
  for (const e of list) {
    if (!e || typeof e !== "object") continue;
    const id = Number((e as { id?: unknown }).id);
    const d = byId.get(id);
    if (!d || out.has(id)) continue;
    const pick = String((e as { choix?: unknown }).choix ?? "").trim().toUpperCase();
    const certainty: Certainty = String((e as { certitude?: unknown }).certitude ?? "").toLowerCase().startsWith("h") ? "haute" : "basse";
    let text: string | null = null;
    if (pick === "A") text = d.a;
    else if (pick === "B") text = d.b;
    else if (pick === "AUTRE") {
      const t = (e as { texte?: unknown }).texte;
      // un « autre » mot reste court (même ordre de taille que les options) : pas de phrase ajoutée par l'arbitre
      if (typeof t === "string" && t.trim().length > 0 && t.length <= Math.max(d.a.length, d.b.length) * 2 + 10 && !/[\n<>]/.test(t)) {
        text = t.trim().replace(/\s+/g, " ");
      }
    }
    if (text !== null) out.set(id, { id, text, certainty });
  }
  return out;
}

function uniqueAlternatives(shown: string, options: string[]): string[] {
  const seen = new Set([shown.trim().toLowerCase()]);
  const out: string[] = [];
  for (const o of options) {
    const t = o.trim();
    const k = t.toLowerCase();
    if (t.length === 0 || seen.has(k)) continue;
    seen.add(k);
    out.push(t);
    if (out.length >= UNCERTAIN_MAX_ALTERNATIVES) break;
  }
  return out;
}

export interface VoteResult {
  text: string;
  uncertain: UncertainSpan[];
  /** Statistiques sans contenu (journal). */
  stats: { disagreements: number; skipped: number; fromB: number; other: number; uncertain: number };
}

/**
 * Applique les choix au texte A. Passage sans choix valide (arbitre absent ou réponse invalide) : A gardé, signalé incertain.
 * Choix à certitude basse : signalé incertain, les autres versions proposées. [illisible] : toujours signalé.
 * [extra] : propositions supplémentaires par passage (indices lexicaux).
 */
export function applyVote(
  textA: string,
  items: Disagreement[],
  choices: Map<number, Choice>,
  extra: (d: Disagreement) => string[] = () => [],
  skipped = 0,
): VoteResult {
  let text = "";
  let pos = 0;
  const uncertain: UncertainSpan[] = [];
  let fromB = 0;
  let other = 0;
  for (const d of items) {
    const choice = choices.get(d.id);
    const chosen = choice ? choice.text : d.a;
    if (choice && chosen === d.b && d.b !== d.a) fromB++;
    else if (choice && chosen !== d.a && chosen !== d.b) other++;
    let before = textA.slice(pos, d.start);
    let insert = chosen;
    if (d.start === d.end) {
      // insertion : ajoute un espace de séparation
      if (insert.length > 0) insert = before.length > 0 || text.length > 0 ? ` ${insert}` : `${insert} `;
    } else if (insert.length === 0) {
      // suppression : retire aussi un espace voisin
      if (/ $/.test(before)) before = before.slice(0, -1);
      else if (textA[d.end] === " ") pos = d.end + 1;
    }
    text += before;
    const spanStart = text.length + (chosen.length > 0 ? insert.indexOf(chosen) : 0);
    const spanEnd = spanStart + chosen.length;
    text += insert;
    if (pos < d.end) pos = d.end;
    const shown = text.slice(spanStart, spanEnd);
    if (shown.length > 0 && (!choice || choice.certainty === "basse")) {
      const alts = uniqueAlternatives(shown, [d.a, d.b, ...extra(d)]);
      if (alts.length > 0) uncertain.push({ start: spanStart, end: spanEnd, alternatives: alts });
    }
  }
  text += textA.slice(pos);
  return {
    text,
    uncertain: uncertain.slice(0, UNCERTAIN_MAX_SPANS),
    stats: { disagreements: items.length, skipped, fromB, other, uncertain: Math.min(uncertain.length, UNCERTAIN_MAX_SPANS) },
  };
}

/**
 * Ajoute les mots encore douteux d'après le lexique (mot inconnu avec propositions) et les [illisible],
 * sans recouvrir les spans existants. Renvoie la liste triée par position, plafonnée.
 */
export function mergeLexiconSpans(
  text: string,
  spans: UncertainSpan[],
  suggestions: (word: string) => string[],
): UncertainSpan[] {
  const out = [...spans];
  const overlaps = (s: number, e: number) => out.some((u) => s < u.end && e > u.start);
  for (const m of text.matchAll(/\[illisible\]/g)) {
    const s = m.index!;
    const e = s + m[0].length;
    if (!overlaps(s, e)) out.push({ start: s, end: e, alternatives: [] });
  }
  for (const t of tokenize(text)) {
    if (out.length >= UNCERTAIN_MAX_SPANS * 2) break;
    if (overlaps(t.start, t.end) || t.core.startsWith("[")) continue;
    const alts = uniqueAlternatives(t.core, suggestions(t.core));
    if (alts.length > 0) out.push({ start: t.start, end: t.end, alternatives: alts });
  }
  return out.sort((x, y) => x.start - y.start).slice(0, UNCERTAIN_MAX_SPANS);
}
