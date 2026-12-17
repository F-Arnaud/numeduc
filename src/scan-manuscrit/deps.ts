/**
 * Dépendances du pipeline (version Worker Cloudflare) : même forme que functions/src/deps.ts de
 * F-Arnaud/scan-manuscrit, sans Firebase (ni compte, ni crédits, ni stockage).
 */
import { MISTRAL_RETRY_DELAY_MS, MISTRAL_TIMEOUT_MS, READING_MODE, ReadingMode } from "./config";

export type FetchFn = typeof fetch;

interface Deps {
  fetch: FetchFn;
  mistralTimeoutMs: number;
  mistralRetryDelayMs: number;
  readingMode: ReadingMode;
}

export const deps: Deps = {
  fetch: (...args) => fetch(...args),
  mistralTimeoutMs: MISTRAL_TIMEOUT_MS,
  mistralRetryDelayMs: MISTRAL_RETRY_DELAY_MS,
  readingMode: READING_MODE,
};
