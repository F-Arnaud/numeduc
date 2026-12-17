/**
 * Vocabulaire personnel envoyé par l'application avec chaque demande (prénoms d'élèves, noms, mots que l'utilisateur
 * corrige souvent). Il sert uniquement à cette transcription : jamais stocké, jamais journalisé (seul le NOMBRE
 * d'entrées peut l'être). Les entrées sont des DONNÉES : filtrage strict des caractères, longueur et nombre bornés.
 */
import { VOCABULARY_MAX_ENTRIES, VOCABULARY_MAX_ENTRY_CHARS } from "../config";

/** Lettres (accents compris), chiffres, espace, apostrophe, trait d'union, point. Rien d'autre (ni <, ni >, ni retour à la ligne). */
const ALLOWED = /^[\p{L}\p{N}][\p{L}\p{N} '’.\-]*$/u;

/** Nettoie la liste reçue : entrées invalides ignorées, doublons (casse ignorée) retirés, au plus 200 entrées. */
export function sanitizeVocabulary(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of input.slice(0, VOCABULARY_MAX_ENTRIES * 5)) {
    if (out.length >= VOCABULARY_MAX_ENTRIES) break;
    if (typeof raw !== "string") continue;
    const entry = raw.normalize("NFC").replace(/\s+/g, " ").trim();
    if (entry.length < 2 || entry.length > VOCABULARY_MAX_ENTRY_CHARS || !ALLOWED.test(entry)) continue;
    const key = entry.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
  }
  return out;
}
