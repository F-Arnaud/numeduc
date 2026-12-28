// Accès des examinateurs de Google Play à l'application NumEduc : ils ne peuvent pas recevoir le lien de connexion par mail.
//
// Page /acces-examen : le code transmis à Google dans la Play Console (« Accès à l'application ») connecte le navigateur à un
// compte d'essai, avec les mêmes droits qu'un testeur et des crédits ordinaires. L'examinateur revient ensuite dans
// l'application et touche « Se connecter ».
// Le code est le secret Cloudflare EXAMEN_CODE (16 caractères au moins). Sans lui, la page n'existe pas.
import { fabriquerCookie } from "./acces-testeurs.js";
import { accueillirCompte } from "./compte-unique.js";
import { cookieLocal, memeOrigine, tropDeDemandes } from "./testeurs.js";

const COMPTE = "examen-google-play@numeduc.fr";
const ESSAIS_PAR_HEURE = 10;

const page = (corps, statut = 200) => new Response(
  `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>App review access – NumEduc</title><link rel="stylesheet" href="/style.css"></head><body class="warm"><main class="container" style="padding:3rem 1.25rem"><h1>App review access</h1>${corps}</main></body></html>`,
  { status: statut, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } },
);
const formulaire = (message = "") => `${message && `<p role="alert"><strong>${message}</strong></p>`}<form method="post" action="/acces-examen"><p><label>Access code<br><input name="code" type="password" autocomplete="off" required style="font-size:1.1rem;padding:.6rem;width:100%;max-width:24rem"></label></p><p><button class="btn" type="submit">Sign in</button></p></form>`;

async function egal(a, b) {
  const h = (t) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  const [x, y] = (await Promise.all([h(a), h(b)])).map((t) => new Uint8Array(t));
  return x.reduce((d, o, i) => d | (o ^ y[i]), 0) === 0;
}

/** null si l'accès n'est pas ouvert : la page est alors introuvable, comme n'importe quelle autre. */
export async function handleExamen(request, env) {
  const code = String(env.EXAMEN_CODE || "");
  if (code.length < 16 || !env.TESTEURS) return null;
  if (request.method === "GET") return page(formulaire());
  if (request.method !== "POST" || !memeOrigine(request)) return page(formulaire(), 405);
  const saisi = String((await request.formData().catch(() => new FormData())).get("code") || "").trim();
  if (!(await egal(saisi, code))) {
    const trop = await tropDeDemandes(env, request, "examen", ESSAIS_PAR_HEURE);
    return page(formulaire(trop ? "Too many attempts. Try again in one hour." : "Wrong code."), trop ? 429 : 403);
  }
  const maintenant = new Date().toISOString();
  const identite = { email: COMPTE, prenom: "Google Play", nom: "Examen" };
  if (!(await env.TESTEURS.get("utilisateur:" + COMPTE))) await env.TESTEURS.put("utilisateur:" + COMPTE, JSON.stringify({ ...identite, inscrit: maintenant, connexion: maintenant }));
  // Fiche testeur : ExoEduc et FluxEduc leur sont réservés.
  if (!(await env.TESTEURS.get("testeur:" + COMPTE))) await env.TESTEURS.put("testeur:" + COMPTE, JSON.stringify({ ...identite, emailPro: "", profil: "autre", statut: "confirme", inscrit: maintenant, confirme: maintenant }));
  await accueillirCompte(env, COMPTE);
  const res = page("<p>You are signed in. Go back to the NumEduc app, tap “Se connecter”, then “Relier l’application”.</p>");
  res.headers.append("Set-Cookie", cookieLocal(env, await fabriquerCookie(env.TESTEURS, COMPTE, 30)));
  return res;
}
