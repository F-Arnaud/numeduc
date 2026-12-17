/**
 * Étape OCR : POST /v1/ocr avec le modèle mistral-ocr-4-1, image JPEG en data URL base64.
 * Renvoie le texte brut (Markdown des pages concaténé, références d'images retirées).
 */
import { MISTRAL_OCR_MODEL } from "../config";
import { MistralError, postMistral } from "./client";

interface OcrResponse {
  pages?: Array<{ index?: number; markdown?: unknown }>;
}

/** Retire les références d'images Markdown (ex. ![img-0.jpeg](img-0.jpeg)) produites par l'OCR. */
export function cleanOcrMarkdown(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractOcrText(json: unknown): string {
  const pages = (json as OcrResponse | null)?.pages;
  if (!Array.isArray(pages)) throw new MistralError("bad_response");
  const parts = [...pages]
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => (typeof p.markdown === "string" ? cleanOcrMarkdown(p.markdown) : ""))
    .filter((t) => t.length > 0);
  return parts.join("\n\n");
}

/** Corps de la requête OCR (exporté pour le test réel). */
export function buildOcrRequest(jpeg: Buffer): Record<string, unknown> {
  return {
    model: MISTRAL_OCR_MODEL,
    document: { type: "image_url", image_url: `data:image/jpeg;base64,${jpeg.toString("base64")}` },
    include_image_base64: false,
  };
}

export async function runOcr(jpeg: Buffer, apiKey: string): Promise<string> {
  const json = await postMistral("/ocr", buildOcrRequest(jpeg), apiKey);
  return extractOcrText(json);
}
