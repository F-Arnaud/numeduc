/**
 * Double lecture : lecture B (transcription directe de la photo) et arbitre des désaccords.
 * Les deux appels sont FACULTATIFS : en cas d'échec, la lecture A (OCR + correction) est gardée telle quelle.
 */
import { MISTRAL_ARBITER_MAX_TOKENS, MISTRAL_ARBITER_MODEL, MISTRAL_CORRECTION_MAX_TOKENS, MISTRAL_SECOND_READING_MODEL } from "../config";
import { postMistral } from "./client";
import { extractChatText } from "./correction";
import { formatSuspects, Suspect } from "./lexicon";
import {
  ARBITER_PROMPT,
  buildDirectReadingMessages,
  ChatMessage,
  DRAFT_TAG,
  HINTS_TAG,
  neutralizeOcrTags,
  vocabularyBlock,
} from "./prompt";
import { annotate, Choice, Disagreement, parseArbiter } from "./vote";

/** Délai de l'arbitre (pas de nouvel essai) : la durée totale reste sous TRANSCRIBE_TIMEOUT_SECONDS. */
export const ARBITER_TIMEOUT_MS = 30_000;

export function buildDirectReadingRequest(jpeg: Buffer, vocabulary: readonly string[] = []): Record<string, unknown> {
  return {
    model: MISTRAL_SECOND_READING_MODEL,
    temperature: 0,
    max_tokens: MISTRAL_CORRECTION_MAX_TOKENS,
    messages: buildDirectReadingMessages(jpeg, vocabulary),
  };
}

/** Lecture B, sans nouvel essai (elle n'est qu'un second avis). */
export async function runDirectReading(jpeg: Buffer, apiKey: string, vocabulary: readonly string[] = []): Promise<string> {
  const json = await postMistral("/chat/completions", buildDirectReadingRequest(jpeg, vocabulary), apiKey, { retries: 0 });
  return extractChatText(json);
}

/** Indices lexicaux limités aux mots des passages en désaccord. */
export function arbiterHints(items: Disagreement[], suspects: Suspect[]): string {
  const words = new Set(items.flatMap((d) => `${d.a} ${d.b}`.split(/[\s'’]+/)));
  return formatSuspects(suspects.filter((s) => words.has(s.token)));
}

export function buildArbiterMessages(textA: string, items: Disagreement[], jpeg: Buffer, hints = "", vocabulary: readonly string[] = []): ChatMessage[] {
  const parts = [`Lecture principale annotée :\n<${DRAFT_TAG}>\n${neutralizeOcrTags(annotate(textA, items))}\n</${DRAFT_TAG}>`];
  parts.push(`Passages à trancher : ${items.length} (#1 à #${items.length}).`);
  if (hints.trim().length > 0) parts.push(`Propositions du dictionnaire :\n<${HINTS_TAG}>\n${neutralizeOcrTags(hints.trim())}\n</${HINTS_TAG}>`);
  if (vocabulary.length > 0) parts.push(`Vocabulaire de l'utilisateur :\n${vocabularyBlock(vocabulary)}`);
  return [
    { role: "system", content: ARBITER_PROMPT },
    { role: "user", content: [{ type: "text", text: parts.join("\n\n") }, { type: "image_url", image_url: `data:image/jpeg;base64,${jpeg.toString("base64")}` }] },
  ];
}

export function buildArbiterRequest(textA: string, items: Disagreement[], jpeg: Buffer, hints = "", vocabulary: readonly string[] = []): Record<string, unknown> {
  return {
    model: MISTRAL_ARBITER_MODEL,
    temperature: 0,
    top_p: 1,
    max_tokens: MISTRAL_ARBITER_MAX_TOKENS,
    response_format: { type: "json_object" },
    messages: buildArbiterMessages(textA, items, jpeg, hints, vocabulary),
  };
}

export async function runArbiter(
  textA: string,
  items: Disagreement[],
  jpeg: Buffer,
  apiKey: string,
  hints = "",
  vocabulary: readonly string[] = [],
): Promise<Map<number, Choice>> {
  const json = await postMistral("/chat/completions", buildArbiterRequest(textA, items, jpeg, hints, vocabulary), apiKey, {
    retries: 0,
    timeoutMs: ARBITER_TIMEOUT_MS,
  });
  return parseArbiter(extractChatText(json), items);
}
