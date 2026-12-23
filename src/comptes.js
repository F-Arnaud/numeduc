// Comptes NumEduc (pages /inscription et /mon-compte) : sans mot de passe, un lien reçu par mail,
// ou « Continuer avec Google » (adresses Gmail et Google Workspace).
//
// Un compte ouvre les applications quand l'interrupteur de /admin est sur « inscrits »
// (acces-testeurs.js). Les applications en développement restent réservées aux testeurs.
//
// Même espace KV que les testeurs (lien TESTEURS) :
//   verif-compte:<jeton>   demande en attente, valable 48 h : la fiche n'est créée qu'après le clic,
//                          donc rien n'est gardé d'une adresse jamais confirmée
//   utilisateur:<email>    fiche du compte, effacée d'elle-même après 2 ans sans connexion
//                          (le cookie dure 1 an : une personne active la renouvelle forcément)
//
// Google : actif seulement si GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET sont posés sur le Worker (secrets
// Cloudflare) ; sinon le bouton reste caché. Client OAuth « Application Web », adresse de retour :
// https://numeduc.fr/api/compte/google/retour (et https://test.numeduc.fr/... pour la préversion).
import { checkFormToken } from "./contact.js";
import { compteReconnu, COOKIE_TESTEUR, fabriquerCookie, testeurReconnu } from "./acces-testeurs.js";
import { cookieLocal, emailValide, envoyerMail, jeton, json, memeOrigine, nettoie, retourValide, tropDeDemandes } from "./testeurs.js";

const HEURE = 3600;
const DUREE_COMPTE = 2 * 365 * 24 * HEURE;
// Plus large que pour les testeurs : une salle de formation ou une école partage souvent une seule connexion.
const DEMANDES_PAR_HEURE = 60;

function vers(request, statut, extra = {}) {
  const url = new URL("/inscription", request.url);
  url.searchParams.set("statut", statut);
  for (const [k, v] of Object.entries(extra)) if (v) url.searchParams.set(k, v);
  return new Response(null, { status: 303, headers: { Location: url.pathname + url.search, "Cache-Control": "no-store" } });
}

const ficheTesteur = async (env, email) => {
  const f = await env.TESTEURS.get("testeur:" + email, { type: "json" });
  return f && f.statut === "confirme" ? f : null;
};

// Envoie le lien. Renvoie false si le mail n'est pas parti.
async function envoyerLien(env, request, demande, nouveau) {
  // Un mail toutes les 2 minutes au plus par adresse : le premier lien reste valable.
  if (await env.TESTEURS.get("envoi-compte:" + demande.email)) return true;
  const t = jeton();
  await env.TESTEURS.put("verif-compte:" + t, JSON.stringify(demande), { expirationTtl: 48 * HEURE });
  const lien = new URL("/inscription", request.url);
  lien.searchParams.set("confirmer", t);
  try {
    await envoyerMail(env, {
      to: demande.email,
      from: { email: env.CONTACT_FROM || "contact@numeduc.fr", name: "NumEduc" },
      subject: nouveau ? "NumEduc – confirmez votre compte" : "NumEduc – votre lien de connexion",
      text: [
        `Bonjour${demande.prenom ? " " + demande.prenom : ""},`,
        "",
        nouveau
          ? "Pour créer votre compte NumEduc et utiliser les applications, ouvrez ce lien :"
          : "Pour vous connecter à NumEduc sur cet appareil, ouvrez ce lien :",
        "",
        lien.toString(),
        "",
        "Le lien est valable 48 heures. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : rien ne sera activé.",
        "",
        "NumEduc – https://numeduc.fr",
      ].join("\n"),
    });
  } catch (e) {
    console.error("compte: envoi impossible", e && (e.code || e.message));
    await env.TESTEURS.delete("verif-compte:" + t);
    return false;
  }
  await env.TESTEURS.put("envoi-compte:" + demande.email, "1", { expirationTtl: 120 });
  return true;
}

// Inscription (prénom, nom, adresse) ou connexion (adresse seule). La réponse est la même que
// l'adresse soit connue ou non, pour ne pas révéler qui a un compte.
async function demander(request, env, connexion) {
  let form;
  try { form = await request.formData(); } catch { return vers(request, "erreur"); }
  if (nettoie(form.get("siteweb"), 200)) return vers(request, "envoye");
  const jt = await checkFormToken(env, form.get("jeton"));
  if (jt === "rapide") return vers(request, "rapide");
  if (jt !== "ok") return vers(request, "expire");
  if (await tropDeDemandes(env, request, "compte", DEMANDES_PAR_HEURE)) return vers(request, "trop");

  const email = nettoie(form.get("email"), 254).toLowerCase();
  const retour = retourValide(nettoie(form.get("retour"), 500));
  if (!emailValide(email)) return vers(request, "erreur", { retour });
  const connu = (await env.TESTEURS.get("utilisateur:" + email, { type: "json" })) || (await ficheTesteur(env, email));

  let demande;
  if (connexion) {
    if (!connu) return vers(request, "envoye", { a: email, retour });
    demande = { email, retour, prenom: connu.prenom };
  } else {
    const nom = nettoie(form.get("nom"), 100);
    const prenom = nettoie(form.get("prenom"), 100);
    if (!nom || !prenom || form.get("consentement") !== "oui") return vers(request, "erreur", { retour });
    // Adresse déjà connue : simple lien de connexion, la fiche existante n'est pas modifiée.
    demande = connu ? { email, retour, prenom: connu.prenom } : { email, retour, prenom, nom };
  }
  if (!(await envoyerLien(env, request, demande, !connu))) return vers(request, "indisponible", { retour });
  return vers(request, "envoye", { a: email, retour });
}

// Le lien du mail ouvre une page avec un bouton ; c'est ce POST qui confirme (les antivirus des
// messageries ouvrent les liens tout seuls).
async function confirmer(request, env) {
  let form;
  try { form = await request.formData(); } catch { return vers(request, "lien"); }
  const t = String(form.get("t") || "");
  if (!/^[a-f0-9]{48}$/.test(t)) return vers(request, "lien");
  const d = await env.TESTEURS.get("verif-compte:" + t, { type: "json" });
  if (!d) return vers(request, "lien");
  const maintenant = new Date().toISOString();
  const existant = await env.TESTEURS.get("utilisateur:" + d.email, { type: "json" });
  if (existant || d.nom) {
    const fiche = existant || { email: d.email, prenom: d.prenom, nom: d.nom, inscrit: maintenant };
    fiche.connexion = maintenant;
    await env.TESTEURS.put("utilisateur:" + d.email, JSON.stringify(fiche), { expirationTtl: DUREE_COMPTE });
  } else if (!(await ficheTesteur(env, d.email))) {
    return vers(request, "lien"); // compte supprimé entre-temps
  }
  await env.TESTEURS.delete("verif-compte:" + t);
  const res = vers(request, "confirme", { retour: d.retour });
  res.headers.append("Set-Cookie", cookieLocal(env, await fabriquerCookie(env.TESTEURS, d.email)));
  return res;
}

// ---------------------------------------------------------------- Continuer avec Google
const COOKIE_GOOGLE = "numeduc_google";
const CHEMIN_GOOGLE = "/api/compte/google";
// Coupé tant que GOOGLE_CONNEXION ne vaut pas "oui" : l'écran de Google affiche l'adresse d'assistance de
// l'application, qui ne doit pas être une adresse personnelle.
const googleActif = (env) => env.GOOGLE_CONNEXION === "oui" && Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const cookieGoogle = (valeur, duree) => `${COOKIE_GOOGLE}=${valeur}; Path=${CHEMIN_GOOGLE}; Max-Age=${duree}; Secure; HttpOnly; SameSite=Lax`;

function partirChezGoogle(env, url) {
  const etat = jeton(), nonce = jeton();
  const cible = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  cible.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: url.origin + CHEMIN_GOOGLE + "/retour",
    response_type: "code",
    scope: "openid email profile",
    state: etat,
    nonce,
    prompt: "select_account",
  }).toString();
  // État gardé dans le navigateur qui part : une réponse demandée par quelqu'un d'autre est refusée.
  const retour = encodeURIComponent(retourValide(url.searchParams.get("retour") || ""));
  return new Response(null, {
    status: 302,
    headers: { Location: cible.toString(), "Cache-Control": "no-store", "Set-Cookie": cookieGoogle([etat, nonce, retour].join("|"), 600) },
  });
}

function lireJetonGoogle(idToken) {
  const partie = String(idToken || "").split(".")[1] || "";
  const bin = atob(partie.replace(/-/g, "+").replace(/_/g, "/"));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
}

async function revenirDeGoogle(request, env, url) {
  const fin = (statut, extra) => {
    const res = vers(request, statut, extra);
    res.headers.append("Set-Cookie", cookieGoogle("", 0));
    return res;
  };
  const brut = (request.headers.get("Cookie") || "").split(/;\s*/).find((c) => c.startsWith(COOKIE_GOOGLE + "=")) || "";
  const [etat, nonce, r] = brut.slice(COOKIE_GOOGLE.length + 1).split("|");
  let retour = "";
  try { retour = retourValide(decodeURIComponent(r || "")); } catch { /* cookie abîmé : pas d'adresse de retour */ }
  if (!etat || etat !== url.searchParams.get("state")) return fin("google", { retour });
  const code = url.searchParams.get("code");
  if (!code) return fin("google", { retour }); // la personne a annulé
  let infos;
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: url.origin + CHEMIN_GOOGLE + "/retour",
        grant_type: "authorization_code",
      }),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    // Jeton reçu directement de Google en HTTPS : sa signature n'a pas besoin d'être revérifiée.
    infos = lireJetonGoogle((await res.json()).id_token);
  } catch (e) {
    console.error("compte: Google indisponible", e && e.message);
    return fin("google", { retour });
  }
  const emetteur = infos.iss === "https://accounts.google.com" || infos.iss === "accounts.google.com";
  if (!emetteur || infos.aud !== env.GOOGLE_CLIENT_ID || infos.nonce !== nonce || !(infos.exp * 1000 > Date.now())) return fin("google", { retour });
  const email = nettoie(infos.email, 254).toLowerCase();
  // Google ne garantit l'adresse que pour Gmail et les domaines Google Workspace (hd). Un compte Google
  // créé avec une adresse académique, par exemple, passe par le lien envoyé à cette adresse.
  if (!emailValide(email) || infos.email_verified !== true || !(email.endsWith("@gmail.com") || infos.hd)) return fin("google_autre", { retour });

  const maintenant = new Date().toISOString();
  const fiche = (await env.TESTEURS.get("utilisateur:" + email, { type: "json" })) || {
    email,
    prenom: nettoie(infos.given_name || infos.name, 100),
    nom: nettoie(infos.family_name, 100),
    inscrit: maintenant,
  };
  fiche.connexion = maintenant;
  await env.TESTEURS.put("utilisateur:" + email, JSON.stringify(fiche), { expirationTtl: DUREE_COMPTE });
  const res = fin("confirme", { retour });
  res.headers.append("Set-Cookie", cookieLocal(env, await fabriquerCookie(env.TESTEURS, email)));
  return res;
}

function deconnecter(env, corps) {
  const res = json(corps);
  res.headers.append("Set-Cookie", cookieLocal(env, `${COOKIE_TESTEUR}=; Domain=numeduc.fr; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`));
  return res;
}

export async function handleCompte(request, env, url) {
  if (!env.TESTEURS) return json({ erreur: "base_absente" }, 503);
  const action = url.pathname.slice("/api/compte".length);
  if (action === "" && request.method === "GET") {
    const email = await compteReconnu(request, env.TESTEURS);
    if (!email) return json({ connecte: false, google: googleActif(env) });
    const testeur = !!(await testeurReconnu(request, env.TESTEURS));
    const fiche = (await env.TESTEURS.get("utilisateur:" + email, { type: "json" })) || (await ficheTesteur(env, email)) || {};
    return json({ connecte: true, email, prenom: fiche.prenom || "", nom: fiche.nom || "", inscrit: fiche.inscrit || "", testeur });
  }
  if (action.startsWith("/google") && request.method === "GET") {
    if (!googleActif(env)) return vers(request, "google");
    if (action === "/google") return partirChezGoogle(env, url);
    if (action === "/google/retour") return revenirDeGoogle(request, env, url);
  }
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  if (!memeOrigine(request)) return new Response("Forbidden", { status: 403 });
  if (action === "") return demander(request, env, false);
  if (action === "/lien") return demander(request, env, true);
  if (action === "/confirmer") return confirmer(request, env);
  if (action === "/deconnexion") return deconnecter(env, { ok: true });
  if (action === "/supprimer") {
    const email = await compteReconnu(request, env.TESTEURS);
    if (!email) return json({ erreur: "non_connecte" }, 401);
    // Suppression complète : le compte et, s'il y en a une, la fiche testeur.
    await Promise.all([env.TESTEURS.delete("utilisateur:" + email), env.TESTEURS.delete("testeur:" + email)]);
    return deconnecter(env, { supprime: true });
  }
  return new Response("Not Found", { status: 404 });
}
