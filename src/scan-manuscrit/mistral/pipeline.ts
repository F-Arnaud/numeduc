/**
 * Pipeline invisible. Lecture A : OCR puis correction multimodale (photo + OCR + indices lexicaux + vocabulaire personnel).
 * Double lecture (READING_MODE) : lecture B directe de la photo lancée en parallèle dès le début, alignement mot à mot ;
 * désaccords proposés en mots incertains ("alternatives") ou tranchés par un arbitre ("vote"). Le texte OCR brut et les lectures intermédiaires ne sont ni renvoyés, ni stockés, ni journalisés.
 */
import { ReadingMode } from "../config";
import { deps } from "../deps";
import { MistralError } from "./client";
import { formatSuspects } from "./lexicon";
import { lexicalSuspects, runCorrection } from "./correction";
import { runOcr } from "./ocr";
import { arbiterHints, runArbiter, runDirectReading } from "./reading";
import { applyVote, Choice, Disagreement, disagreements, mergeLexiconSpans, UncertainSpan, VoteResult } from "./vote";

export type PipelineStage = "ocr" | "correction";

export class PipelineError extends Error {
  constructor(
    readonly stage: PipelineStage,
    readonly kind: string,
  ) {
    super(`${stage}_${kind}`);
    this.name = "PipelineError";
  }
}

function wrap(stage: PipelineStage, err: unknown): PipelineError {
  if (err instanceof PipelineError) return err;
  if (err instanceof MistralError) return new PipelineError(stage, err.kind);
  return new PipelineError(stage, "error");
}

/** Écart de longueur relatif au-delà duquel la correction est jugée suspecte (ajout, résumé, réponse hors sujet). */
export const CORRECTION_MAX_LENGTH_DELTA = 0.4;
/** Tolérance absolue (caractères) pour les notes très courtes, où quelques accents ou signes dépassent vite 40 %. */
export const CORRECTION_LENGTH_SLACK_CHARS = 8;

export type CorrectionFallback = "empty" | "length";

/** Texte OCR rendu présentable sans modèle : marques Markdown de l'OCR retirées (titres, gras), texte conservé. */
export function plainOcrText(ocrText: string): string {
  return ocrText
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/__([^_\n]+)__/g, "$1")
    .trim();
}

/**
 * Garde-fou : la correction ne doit ni être vide ni s'écarter de plus de 40 % de la longueur du texte OCR.
 * Sinon on garde le texte OCR (nettoyé) : mieux vaut quelques fautes qu'un texte inventé ou amputé.
 */
export function chooseFinalText(ocrText: string, corrected: string): { text: string; fallback: CorrectionFallback | null } {
  const reference = plainOcrText(ocrText);
  const out = corrected.trim();
  if (out.length === 0) return { text: reference, fallback: "empty" };
  const delta = Math.abs(out.length - reference.length);
  if (delta > Math.max(CORRECTION_MAX_LENGTH_DELTA * reference.length, CORRECTION_LENGTH_SLACK_CHARS)) {
    return { text: reference, fallback: "length" };
  }
  return { text: out, fallback: null };
}

export type StepStatus = "ok" | "failed" | "off" | "none";

/** Statistiques sans contenu (journal). */
export interface TranscriptionStats {
  readingB: StepStatus;
  arbiter: StepStatus;
  disagreements: number;
  skipped: number;
  fromB: number;
  other: number;
  uncertain: number;
  vocabulary: number;
  voteRejected: boolean;
}

export interface TranscriptionResult {
  text: string;
  /** null = correction utilisée ; sinon raison du repli sur le texte OCR (journalisée, sans contenu). */
  correctionFallback: CorrectionFallback | null;
  /** Mots incertains du texte final, avec propositions (positions UTF-16). */
  uncertain: UncertainSpan[];
  stats: TranscriptionStats;
}

export interface TranscriptionOptions {
  /** Vocabulaire personnel déjà filtré (sanitizeVocabulary). */
  vocabulary?: readonly string[];
  /** Mode de lecture (par défaut deps.readingMode = READING_MODE). */
  mode?: ReadingMode;
}

/** Désaccord utile à proposer : des lettres de chaque côté (pas une simple ponctuation, un nombre ou un mot omis). */
export function isWordDisagreement(d: Disagreement): boolean {
  if (!/\p{L}/u.test(d.a) || !/\p{L}/u.test(d.b)) return false;
  const squash = (t: string) => t.replace(/\s+/g, "").toLocaleLowerCase("fr");
  return squash(d.a) !== squash(d.b);
}

/** Le vote ne doit pas changer la longueur de plus de 40 % (même garde-fou que la correction). */
function voteAccepted(textA: string, voted: string): boolean {
  return voted.trim().length > 0 && Math.abs(voted.length - textA.length) <= Math.max(CORRECTION_MAX_LENGTH_DELTA * textA.length, CORRECTION_LENGTH_SLACK_CHARS);
}

export async function transcribeImage(jpeg: Buffer, apiKey: string, options: TranscriptionOptions = {}): Promise<TranscriptionResult> {
  const vocabulary = options.vocabulary ?? [];
  const mode = options.mode ?? deps.readingMode;
  const double = mode !== "single";
  // Lecture B lancée tout de suite, en parallèle de l'OCR et de la correction ; son échec n'est jamais bloquant.
  const readingB: Promise<string | null> = double ? runDirectReading(jpeg, apiKey, vocabulary).catch(() => null) : Promise.resolve(null);
  let ocrText: string;
  try {
    ocrText = await runOcr(jpeg, apiKey);
  } catch (e) {
    await readingB;
    throw wrap("ocr", e);
  }
  if (ocrText.trim().length === 0) {
    await readingB;
    throw new PipelineError("ocr", "empty");
  }
  const suspects = lexicalSuspects(ocrText, vocabulary);
  let corrected: string;
  try {
    corrected = await runCorrection(ocrText, jpeg, apiKey, vocabulary, formatSuspects(suspects));
  } catch (e) {
    await readingB;
    throw wrap("correction", e);
  }
  const final = chooseFinalText(ocrText, corrected);
  const textA = final.text;

  const suggestions = new Map<string, string[]>();
  for (const s of suspects) suggestions.set(s.token, [...(s.personal ?? []), ...s.names, ...s.candidates]);
  const suggestFor = (fragment: string) => fragment.split(/[\s'’]+/).flatMap((w) => suggestions.get(w) ?? []);

  const stats: TranscriptionStats = {
    readingB: double ? "failed" : "off",
    arbiter: "none",
    disagreements: 0,
    skipped: 0,
    fromB: 0,
    other: 0,
    uncertain: 0,
    vocabulary: vocabulary.length,
    voteRejected: false,
  };
  let vote: VoteResult = { text: textA, uncertain: [], stats: { disagreements: 0, skipped: 0, fromB: 0, other: 0, uncertain: 0 } };
  const textB = await readingB;
  if (textB !== null && textB.trim().length > 0) {
    stats.readingB = "ok";
    const found = disagreements(textA, textB);
    const skipped = found.skipped;
    // Mode "alternatives" : seuls les désaccords portant sur des mots (lettres des deux côtés) sont proposés.
    const items = mode === "vote" ? found.items : found.items.filter(isWordDisagreement);
    if (items.length > 0 && mode === "alternatives") {
      vote = applyVote(textA, items, new Map(), (d) => suggestFor(d.a), skipped);
    } else if (items.length > 0) {
      let choices = new Map<number, Choice>();
      try {
        choices = await runArbiter(textA, items, jpeg, apiKey, arbiterHints(items, suspects), vocabulary);
        stats.arbiter = "ok";
      } catch {
        stats.arbiter = "failed"; // lecture A gardée, désaccords signalés incertains
      }
      const voted = applyVote(textA, items, choices, (d) => suggestFor(d.a), skipped);
      if (voteAccepted(textA, voted.text)) vote = voted;
      else stats.voteRejected = true;
    }
    stats.skipped = skipped;
  }
  Object.assign(stats, { disagreements: vote.stats.disagreements, fromB: vote.stats.fromB, other: vote.stats.other });
  const uncertain = mergeLexiconSpans(vote.text, vote.uncertain, (w) => suggestions.get(w) ?? []);
  stats.uncertain = uncertain.length;
  return { text: vote.text, correctionFallback: final.fallback, uncertain, stats };
}

/** Code court de remboursement (journal + note), sans contenu. Ex. "ocr_timeout", "correction_empty". */
export function failureReason(err: unknown): string {
  return err instanceof PipelineError ? err.message : "pipeline_error";
}
