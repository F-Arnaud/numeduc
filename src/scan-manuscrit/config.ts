/**
 * Constantes du pipeline de lecture, reprises telles quelles de F-Arnaud/scan-manuscrit (functions/src/config.ts).
 */
/** Délai par appel HTTP Mistral (millisecondes). */
export const MISTRAL_TIMEOUT_MS = 45_000;

/** Nombre de nouvel(s) essai(s) après un échec transitoire (timeout, réseau, 429, 5xx). */
export const MISTRAL_RETRIES = 1;

/** Pause avant le nouvel essai (millisecondes). */
export const MISTRAL_RETRY_DELAY_MS = 1_000;

export const MISTRAL_API_BASE = "https://api.mistral.ai/v1";
export const MISTRAL_OCR_MODEL = "mistral-ocr-4-1";
/**
 * Correction multimodale : le modèle voit la photo + la lecture OCR + les mots suspects.
 * Mesure du 4 novembre 2026 (note cursive réelle, 26 lignes) : environ 0,7 cent $ de correction
 * (≈ 3 500 jetons en entrée dont l'image, ≈ 300 en sortie), 3 à 5 s.
 * Option moins chère (≈ 0,05 cent $) mais moins précise : "mistral-small-latest".
 */
export const MISTRAL_CORRECTION_MODEL = "mistral-medium-latest";
/** Plafond de jetons générés par la correction (une page dense ≈ 300 à 600 jetons). */
export const MISTRAL_CORRECTION_MAX_TOKENS = 4096;

/**
 * Double lecture (v6). Lecture A : OCR + indices lexicaux + correction multimodale (texte rendu).
 * Lecture B, lancée en parallèle : transcription directe de la photo par le modèle de vision, sans OCR.
 * Les deux lectures sont alignées mot à mot.
 * - "single" : lecture A seule (v5) ; mots incertains issus du lexique seulement.
 * - "alternatives" (défaut) : le texte reste celui de A ; chaque désaccord A/B devient un mot incertain
 *   dont la lecture B est proposée en alternative. Pas d'arbitre : coût ≈ +0,8 c, latence ≈ v5.
 * - "vote" : un arbitre (photo + options) tranche les désaccords et peut changer le texte.
 *   Mesuré en v6 : pas de gain de WER (note réelle 5,9 % → 7,0 % en moyenne sur 3 passes, +5 à 7 s), donc désactivé.
 */
export type ReadingMode = "single" | "alternatives" | "vote";
export const READING_MODE: ReadingMode = "alternatives";
export const MISTRAL_SECOND_READING_MODEL = "mistral-medium-latest";
export const MISTRAL_ARBITER_MODEL = "mistral-large-latest";
/** Plafond de jetons de l'arbitre (réponse JSON courte, une entrée par désaccord). */
export const MISTRAL_ARBITER_MAX_TOKENS = 2048;
/** Désaccords au-delà de cette taille (mots par côté) : lignes trop différentes, la lecture A est gardée sans arbitrage. */
export const VOTE_MAX_HUNK_WORDS = 4;
/** Nombre maximal de désaccords soumis à l'arbitre (les suivants gardent la lecture A et sont signalés incertains). */
export const VOTE_MAX_DISAGREEMENTS = 60;
/** Mots incertains renvoyés au client (au plus) et propositions par mot. */
export const UNCERTAIN_MAX_SPANS = 30;
export const UNCERTAIN_MAX_ALTERNATIVES = 3;

/** Vocabulaire personnel envoyé par l'application (jamais stocké ni journalisé côté serveur). */
export const VOCABULARY_MAX_ENTRIES = 200;
export const VOCABULARY_MAX_ENTRY_CHARS = 40;

