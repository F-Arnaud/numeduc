/**
 * Étape correction : POST /v1/chat/completions avec un modèle multimodal (MISTRAL_CORRECTION_MODEL), temperature 0.
 * Le modèle voit la photo, la lecture OCR et les mots suspects (indices lexicaux calculés localement).
 */
import { MISTRAL_CORRECTION_MAX_TOKENS, MISTRAL_CORRECTION_MODEL } from "../config";
import { MistralError, postMistral } from "./client";
import { formatSuspects, findSuspects, LEXICON_TIME_BUDGET_MS, Suspect } from "./lexicon";
import { logWarn } from "../util/log";
import { OCR_TAG, buildCorrectionMessages } from "./prompt";

interface ChatResponse {
  choices?: Array<{ message?: { content?: unknown } }>;
}

/** Le contenu peut être une chaîne ou une liste de morceaux {type:"text", text}. */
export function extractChatText(json: unknown): string {
  const content = (json as ChatResponse | null)?.choices?.[0]?.message?.content;
  let text: string;
  if (typeof content === "string") {
    text = content;
  } else if (Array.isArray(content)) {
    text = content
      .map((c) => (c && typeof c === "object" && typeof (c as { text?: unknown }).text === "string" ? (c as { text: string }).text : ""))
      .join("");
  } else {
    throw new MistralError("bad_response");
  }
  return stripOcrTags(stripCodeFence(text)).trim();
}

/** Retire les balises <texte_ocr> si le modèle les a recopiées malgré la consigne. */
export function stripOcrTags(text: string): string {
  const m = text.trim().match(new RegExp(`^<${OCR_TAG}>\\s*([\\s\\S]*?)\\s*</${OCR_TAG}>$`));
  return m ? m[1] : text;
}

/** Retire une éventuelle clôture ``` ajoutée par le modèle malgré la consigne. */
export function stripCodeFence(text: string): string {
  const m = text.trim().match(/^```[a-zA-Z]*\n([\s\S]*?)\n```$/);
  return m ? m[1] : text;
}

export function buildCorrectionRequest(ocrText: string, jpeg: Buffer, hints = "", vocabulary: readonly string[] = []): Record<string, unknown> {
  return {
    model: MISTRAL_CORRECTION_MODEL,
    temperature: 0,
    max_tokens: MISTRAL_CORRECTION_MAX_TOKENS,
    messages: buildCorrectionMessages(ocrText, jpeg, hints, vocabulary),
  };
}

/** Mots suspects de l'OCR (vocabulaire personnel prioritaire) ; en cas d'erreur (données absentes…), aucun. */
export function lexicalSuspects(ocrText: string, vocabulary: readonly string[] = []): Suspect[] {
  try {
    return findSuspects(ocrText, undefined, LEXICON_TIME_BUDGET_MS, vocabulary);
  } catch {
    logWarn("lexicon_unavailable", {});
    return [];
  }
}

/** Indices lexicaux : en cas d'erreur (données absentes…), la correction continue sans indices. */
export function lexicalHints(ocrText: string, vocabulary: readonly string[] = []): string {
  return formatSuspects(lexicalSuspects(ocrText, vocabulary));
}

export async function runCorrection(
  ocrText: string,
  jpeg: Buffer,
  apiKey: string,
  vocabulary: readonly string[] = [],
  hints: string = lexicalHints(ocrText, vocabulary),
): Promise<string> {
  const json = await postMistral("/chat/completions", buildCorrectionRequest(ocrText, jpeg, hints, vocabulary), apiKey);
  return extractChatText(json);
}
