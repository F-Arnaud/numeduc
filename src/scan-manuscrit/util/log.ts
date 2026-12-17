/** Journalisation SANS contenu (codes et nombres seulement), vers les journaux du Worker. */
type Primitive = string | number | boolean | null;
const SAFE_STRING = /^[A-Za-z0-9_.:\-/@]{0,128}$/;

function clean(fields: Record<string, unknown>): Record<string, Primitive> {
  const out: Record<string, Primitive> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v === null || typeof v === "number" || typeof v === "boolean") out[k] = v as Primitive;
    else if (typeof v === "string" && SAFE_STRING.test(v)) out[k] = v;
  }
  return out;
}
export function logInfo(event: string, fields: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ event, ...clean(fields) }));
}
export function logWarn(event: string, fields: Record<string, unknown> = {}): void {
  console.warn(JSON.stringify({ event, ...clean(fields) }));
}
