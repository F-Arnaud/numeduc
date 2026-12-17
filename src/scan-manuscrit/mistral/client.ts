/**
 * Client HTTP Mistral minimal : délai par appel (AbortController) + 1 nouvel essai sur erreur transitoire.
 * La clé API est passée par l'appelant (Secret Manager) et n'est jamais journalisée.
 */
import { MISTRAL_API_BASE, MISTRAL_RETRIES } from "../config";
import { deps } from "../deps";
import { logWarn } from "../util/log";

export type MistralErrorKind = "timeout" | "network" | "rate_limited" | "server_error" | "client_error" | "bad_response";

export class MistralError extends Error {
  readonly kind: MistralErrorKind;
  readonly status: number | null;

  constructor(kind: MistralErrorKind, status: number | null = null) {
    super(`mistral_${kind}`);
    this.name = "MistralError";
    this.kind = kind;
    this.status = status;
  }

  get transient(): boolean {
    return this.kind === "timeout" || this.kind === "network" || this.kind === "rate_limited" || this.kind === "server_error";
  }
}

export interface PostOptions {
  /** Délai de cet appel (par défaut deps.mistralTimeoutMs). */
  timeoutMs?: number;
  /** Nouvel(s) essai(s) sur erreur transitoire (par défaut MISTRAL_RETRIES). */
  retries?: number;
}

async function attempt(path: string, body: unknown, apiKey: string, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let res: Response;
    try {
      res = await deps.fetch(`${MISTRAL_API_BASE}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (e) {
      throw new MistralError(controller.signal.aborted ? "timeout" : "network");
    }
    if (res.status === 429) throw new MistralError("rate_limited", 429);
    if (res.status >= 500) throw new MistralError("server_error", res.status);
    if (res.status >= 400) throw new MistralError("client_error", res.status);
    try {
      return await res.json();
    } catch {
      throw new MistralError(controller.signal.aborted ? "timeout" : "bad_response", res.status);
    }
  } finally {
    clearTimeout(timer);
  }
}

/** POST JSON vers l'API Mistral avec nouvel essai sur erreur transitoire. */
export async function postMistral(path: string, body: unknown, apiKey: string, options: PostOptions = {}): Promise<unknown> {
  let lastError: MistralError | null = null;
  const retries = options.retries ?? MISTRAL_RETRIES;
  for (let i = 0; i <= retries; i++) {
    try {
      return await attempt(path, body, apiKey, options.timeoutMs ?? deps.mistralTimeoutMs);
    } catch (e) {
      const err = e instanceof MistralError ? e : new MistralError("network");
      lastError = err;
      if (!err.transient || i === retries) break;
      logWarn("mistral_retry", { path, kind: err.kind, status: err.status });
      await new Promise((r) => setTimeout(r, deps.mistralRetryDelayMs));
    }
  }
  throw lastError ?? new MistralError("network");
}
