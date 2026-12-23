// Inscription des testeurs NumEduc (page /testeur) et page d'administration (/admin).
//
// Deux profils :
//   - Éducation nationale (enseignant ou AESH) : adresse académique obligatoire ;
//   - APF France handicap : adresse APF obligatoire.
// La personne reçoit un lien par mail ; tant qu'elle n'a pas cliqué, sa fiche reste « en_attente ».
// Après confirmation, un cookie lui ouvre les applications (voir acces-testeurs.js), y compris
// quand l'interrupteur de la page admin est sur « testeurs ».
//
// Base de données : espace KV « numeduc-testeurs » (lien TESTEURS)
//   testeur:<email>   fiche complète (JSON)
//   verif:<jeton>     lien de confirmation, valable 48 h
//   envoi:<email>     anti-répétition : un mail toutes les 2 minutes au plus
//   ip:<adresse IP>   anti-abus : 10 demandes par heure au plus
//   utilisateur:<email>  compte NumEduc (voir comptes.js)
//   reglage:acces     "tous", "inscrits" ou "testeurs" (interrupteur)
//   reglage:secret    clé de signature du cookie (ne jamais l'afficher)

import { sendMail, checkFormToken } from "./contact.js";
import { fabriquerCookie, modeAcces, fabriquerCookieAdmin, effacerCookieAdmin, adminConnecte } from "./acces-testeurs.js";
import { accueillirCompte, oublierCompte } from "./compte-unique.js";

// Domaines acceptés. Modifiables sans toucher au code avec les variables DOMAINES_EDUCNAT et
// DOMAINES_APF (liste séparée par des virgules ; « ac-* » = toutes les académies).
const DOMAINES_EDUCNAT_DEFAUT = "ac-*.fr,ac-*.pf,ac-*.nc,ac-*.wf,education.gouv.fr";
const DOMAINES_APF_DEFAUT = "apf.asso.fr";

export const MATIERES = [
  "Professeur des écoles (toutes matières)", "Français", "Mathématiques", "Histoire-géographie et EMC",
  "Sciences et SVT", "Physique-chimie", "Technologie", "Langues vivantes", "Arts plastiques",
  "Éducation musicale", "EPS", "Enseignement spécialisé (ULIS, SEGPA…)", "Enseignement professionnel", "Autre",
];
export const CLASSES = [
  "Maternelle", "CP", "CE1", "CE2", "CM1", "CM2", "6e", "5e", "4e", "3e", "Lycée", "Lycée professionnel", "ULIS", "SEGPA",
];
const STATUTS = { enseignant: "Enseignant", aesh: "AESH" };

const HEURE = 3600;

export function nettoie(v, max) {
  return String(v == null ? "" : v).replace(/[\r\n\0<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
export function emailValide(e) {
  return /^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e) && e.length <= 254;
}
function domaineAccepte(email, liste) {
  const domaine = email.split("@")[1] || "";
  return liste.split(",").map((d) => d.trim().toLowerCase()).filter(Boolean).some((motif) => {
    if (!motif.includes("*")) return domaine === motif;
    const re = new RegExp("^" + motif.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[a-z0-9-]+") + "$");
    return re.test(domaine);
  });
}
function departementValide(d) {
  return /^(0[1-9]|[1-8]\d|9[0-5]|2A|2B|97[1-6]|98[6-8])$/.test(d);
}
export function retourValide(r) {
  try {
    const u = new URL(r);
    return u.protocol === "https:" && (u.hostname === "numeduc.fr" || u.hostname.endsWith(".numeduc.fr")) ? u.origin + u.pathname : "";
  } catch { return ""; }
}
export function jeton() {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
function vers(request, statut, profil, extra = {}) {
  const url = new URL("/testeur", request.url);
  url.searchParams.set("statut", statut);
  for (const [k, v] of Object.entries(extra)) if (v) url.searchParams.set(k, v);
  return new Response(null, {
    status: 303,
    headers: { Location: url.pathname + url.search + (profil ? "#" + profil : ""), "Cache-Control": "no-store" },
  });
}
export function memeOrigine(request) {
  const o = request.headers.get("Origin");
  if (!o) return true;
  try { return new URL(o).host === new URL(request.url).host; } catch { return false; }
}
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function tropDeDemandes(env, request, genre = "testeur", max = 10) {
  const ip = request.headers.get("CF-Connecting-IP") || "inconnue";
  // Empreinte non réversible de l'adresse IP (l'adresse elle-même n'est jamais enregistrée).
  const emp = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(genre + "|" + ip));
  const cle = "ip:" + Array.from(new Uint8Array(emp).slice(0, 12), (x) => x.toString(16).padStart(2, "0")).join("");
  const n = Number(await env.TESTEURS.get(cle)) || 0;
  if (n >= max) return true;
  await env.TESTEURS.put(cle, String(n + 1), { expirationTtl: HEURE });
  return false;
}

// Envoi des mails testeurs. Si le secret BREVO_API_KEY existe, passe par Brevo (envoi vers
// toutes les adresses) ; sinon par Cloudflare Email Sending (offre gratuite : adresses vérifiées
// du compte seulement). En cas d'échec, l'admin garde le bouton « Lien d'accès ».
export async function envoyerMail(env, message) {
  if (!env.BREVO_API_KEY) return sendMail(env, message);
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { email: message.from.email, name: message.from.name },
      to: [{ email: message.to }],
      subject: message.subject,
      textContent: message.text,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw Object.assign(new Error("Brevo HTTP " + res.status), { code: "BREVO_" + res.status + " " + detail.slice(0, 200) });
  }
}

// Lien d'accès à transmettre soi-même (quand le mail ne peut pas partir). Valable 48 h.
async function creerLienAcces(env, request, email) {
  const t = jeton();
  await env.TESTEURS.put("verif:" + t, JSON.stringify({ email, retour: "" }), { expirationTtl: 48 * HEURE });
  const lien = new URL("/testeur", request.url);
  lien.searchParams.set("confirmer", t);
  return lien.toString();
}

// Envoie le lien de confirmation (ou de reconnexion). Renvoie "ok", "attendre" ou "indisponible".
async function envoyerLien(env, request, email, prenom, retour, reconnexion) {
  if (await env.TESTEURS.get("envoi:" + email)) return "attendre";
  const t = jeton();
  await env.TESTEURS.put("verif:" + t, JSON.stringify({ email, retour }), { expirationTtl: 48 * HEURE });
  const lien = new URL("/testeur", request.url);
  lien.searchParams.set("confirmer", t);
  const texte = [
    `Bonjour${prenom ? " " + prenom : ""},`,
    "",
    reconnexion === "ajout"
      ? "NumEduc vous a ajouté comme testeur de ses applications. Pour activer votre accès sur cet appareil, ouvrez ce lien :"
      : reconnexion
      ? "Voici votre lien pour retrouver l'accès testeur aux applications NumEduc sur cet appareil :"
      : "Merci de votre inscription comme testeur des applications NumEduc. Pour confirmer votre adresse, ouvrez ce lien :",
    "",
    lien.toString(),
    "",
    "Le lien est valable 48 heures. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : rien ne sera activé.",
    "",
    "NumEduc – https://numeduc.fr",
  ].join("\n");
  try {
    await envoyerMail(env, {
      to: email,
      from: { email: env.CONTACT_FROM || "contact@numeduc.fr", name: "NumEduc" },
      subject: reconnexion === "ajout" ? "NumEduc – votre accès testeur" : reconnexion ? "NumEduc – votre lien d'accès testeur" : "NumEduc – confirmez votre inscription de testeur",
      text: texte,
    });
  } catch (e) {
    console.error("testeur: envoi impossible", e && (e.code || e.message));
    await env.TESTEURS.delete("verif:" + t);
    return "indisponible";
  }
  await env.TESTEURS.put("envoi:" + email, "1", { expirationTtl: 120 });
  return "ok";
}

async function inscrire(request, env) {
  let form;
  try { form = await request.formData(); } catch { return vers(request, "erreur"); }
  const profil = form.get("profil") === "apf" ? "apf" : "educ-nat";
  if (nettoie(form.get("siteweb"), 200)) return vers(request, "envoye", profil);
  const jt = await checkFormToken(env, form.get("jeton"));
  if (jt === "rapide") return vers(request, "envoye", profil);
  if (jt !== "ok") return vers(request, "expire", profil);
  if (await tropDeDemandes(env, request)) return vers(request, "trop", profil);

  const email = nettoie(form.get("email"), 254).toLowerCase();
  const nom = nettoie(form.get("nom"), 100);
  const prenom = nettoie(form.get("prenom"), 100);
  const retour = retourValide(nettoie(form.get("retour"), 500));
  if (!emailValide(email) || !nom || !prenom || form.get("consentement") !== "oui" || form.get("developpement") !== "oui") return vers(request, "erreur", profil);

  // accepteDeveloppement : case « J’accepte d’utiliser un outil en cours de développement » (obligatoire).
  const fiche = { email, profil, nom, prenom, accepteDeveloppement: true, statut: "en_attente", inscrit: new Date().toISOString(), confirme: null };
  if (profil === "educ-nat") {
    if (!domaineAccepte(email, env.DOMAINES_EDUCNAT || DOMAINES_EDUCNAT_DEFAUT)) return vers(request, "domaine", profil);
    const statut = String(form.get("statut") || "");
    const matieres = form.getAll("matieres").map(String).filter((m) => MATIERES.includes(m));
    const classes = form.getAll("classes").map(String).filter((c) => CLASSES.includes(c));
    const departement = nettoie(form.get("departement"), 3).toUpperCase();
    if (!STATUTS[statut] || !matieres.length || !classes.length || !departementValide(departement)) return vers(request, "erreur", profil);
    Object.assign(fiche, { fonction: STATUTS[statut], matieres, classes, departement });
  } else {
    if (!domaineAccepte(email, env.DOMAINES_APF || DOMAINES_APF_DEFAUT)) return vers(request, "domaine", profil);
    const structure = nettoie(form.get("structure"), 150);
    const ville = nettoie(form.get("ville"), 100);
    const metier = nettoie(form.get("metier"), 100);
    if (!structure || !ville || !metier) return vers(request, "erreur", profil);
    Object.assign(fiche, { structure, ville, metier });
  }

  const existante = await env.TESTEURS.get("testeur:" + email, { type: "json" });
  if (existante && existante.statut === "confirme") {
    // Déjà confirmée : on met à jour les réponses et on renvoie un lien de connexion.
    Object.assign(fiche, { statut: "confirme", inscrit: existante.inscrit, confirme: existante.confirme });
  }
  await env.TESTEURS.put("testeur:" + email, JSON.stringify(fiche));
  const envoi = await envoyerLien(env, request, email, prenom, retour, fiche.statut === "confirme");
  if (envoi === "indisponible") return vers(request, "indisponible", profil);
  return vers(request, "envoye", profil, { a: email });
}

// « Déjà inscrit » : renvoie un lien si l'adresse est connue (réponse identique sinon, pour ne
// pas révéler qui est inscrit).
async function renvoyerLien(request, env) {
  let form;
  try { form = await request.formData(); } catch { return vers(request, "erreur", "deja"); }
  if (nettoie(form.get("siteweb"), 200)) return vers(request, "envoye", "deja");
  const jt = await checkFormToken(env, form.get("jeton"));
  if (jt === "rapide") return vers(request, "envoye", "deja");
  if (jt !== "ok") return vers(request, "expire", "deja");
  if (await tropDeDemandes(env, request)) return vers(request, "trop", "deja");
  const email = nettoie(form.get("email"), 254).toLowerCase();
  if (!emailValide(email)) return vers(request, "erreur", "deja");
  const retour = retourValide(nettoie(form.get("retour"), 500));
  const fiche = await env.TESTEURS.get("testeur:" + email, { type: "json" });
  if (fiche) {
    const envoi = await envoyerLien(env, request, email, fiche.prenom, retour, fiche.statut === "confirme");
    if (envoi === "indisponible") return vers(request, "indisponible", "deja");
  }
  return vers(request, "envoye", "deja", { a: email });
}

// Le lien du mail ouvre /testeur?confirmer=<jeton>, qui affiche un bouton « Confirmer » : la
// confirmation se fait par ce POST (les antivirus des messageries ouvrent les liens tout seuls).
async function confirmer(request, env) {
  let form;
  try { form = await request.formData(); } catch { return vers(request, "lien"); }
  const t = String(form.get("t") || "");
  if (!/^[a-f0-9]{48}$/.test(t)) return vers(request, "lien");
  const v = await env.TESTEURS.get("verif:" + t, { type: "json" });
  if (!v) return vers(request, "lien");
  const fiche = await env.TESTEURS.get("testeur:" + v.email, { type: "json" });
  if (!fiche) return vers(request, "lien");
  if (fiche.statut !== "confirme") {
    fiche.statut = "confirme";
    fiche.confirme = new Date().toISOString();
    await env.TESTEURS.put("testeur:" + v.email, JSON.stringify(fiche));
  }
  await env.TESTEURS.delete("verif:" + t);
  await accueillirCompte(env, v.email);
  const res = vers(request, "confirme", "", { retour: v.retour });
  res.headers.append("Set-Cookie", cookieLocal(env, await fabriquerCookie(env.TESTEURS, v.email)));
  return res;
}

// ---------------------------------------------------------------- Administration
function codeAdminOk(request, env) {
  const attendu = env.NUMEDUC_ADMIN || env.PICTOEDUC_ADMIN || "";
  const recu = request.headers.get("X-NumEduc-Admin") || "";
  if (!attendu || recu.length !== attendu.length) return false;
  let d = 0;
  for (let i = 0; i < attendu.length; i++) d |= attendu.charCodeAt(i) ^ recu.charCodeAt(i);
  return d === 0;
}

const ESSAIS_ADMIN_MAX = 5;
const ESSAIS_ADMIN_DUREE = 15 * 60; // secondes (minimum KV : 60)

async function cleEssaisAdmin(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "inconnue";
  const emp = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("admin|" + ip));
  return "essais-admin:" + Array.from(new Uint8Array(emp).slice(0, 12), (x) => x.toString(16).padStart(2, "0")).join("");
}

export async function listeFiches(kv, prefixe) {
  const cles = [];
  let curseur;
  do {
    const page = await kv.list({ prefix: prefixe, cursor: curseur });
    cles.push(...page.keys.map((k) => k.name));
    curseur = page.list_complete ? undefined : page.cursor;
  } while (curseur);
  const fiches = [];
  for (let i = 0; i < cles.length; i += 50) {
    const lot = await Promise.all(cles.slice(i, i + 50).map((c) => kv.get(c, { type: "json" })));
    fiches.push(...lot.filter(Boolean));
  }
  return fiches.sort((a, b) => String(b.inscrit).localeCompare(String(a.inscrit)));
}

// Préversion (test.numeduc.fr) : session (admin ou compte) limitée à son adresse, pour ne pas écraser
// celle de numeduc.fr (même nom de cookie, signé avec une autre clé).
export function cookieLocal(env, cookie) {
  return env.APERCU === "oui" ? cookie.replace("Domain=numeduc.fr; ", "") : cookie;
}

async function admin(request, env, url) {
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  const action = url.pathname.slice("/api/testeur/admin".length);
  if (action === "/deconnexion" && request.method === "POST") {
    const res = json({ ok: true });
    res.headers.append("Set-Cookie", cookieLocal(env, effacerCookieAdmin()));
    return res;
  }
  // Code tapé (connexion) ou session déjà ouverte (cookie numeduc_admin, valable aussi dans les applis).
  // Anti-essais : au plus 5 codes faux par 15 minutes et par connexion (empreinte de l'IP, jamais l'adresse).
  const codeTape = request.headers.has("X-NumEduc-Admin");
  const cleEssais = codeTape ? await cleEssaisAdmin(request) : "";
  if (codeTape && (Number(await env.TESTEURS.get(cleEssais)) || 0) >= ESSAIS_ADMIN_MAX) {
    return json({ erreur: "trop_essais" }, 429);
  }
  const parCode = codeAdminOk(request, env);
  if (codeTape && !parCode) {
    const n = (Number(await env.TESTEURS.get(cleEssais)) || 0) + 1;
    await env.TESTEURS.put(cleEssais, String(n), { expirationTtl: ESSAIS_ADMIN_DUREE });
  }
  if (!parCode && !(await adminConnecte(request, env.TESTEURS))) return json({ erreur: "code" }, 401);
  if (action === "" && request.method === "GET") {
    const res = json({ acces: await modeAcces(env.TESTEURS), testeurs: await listeFiches(env.TESTEURS, "testeur:"), comptes: await listeFiches(env.TESTEURS, "utilisateur:") });
    if (parCode) res.headers.append("Set-Cookie", cookieLocal(env, await fabriquerCookieAdmin(env.TESTEURS)));
    return res;
  }
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  let corps;
  try { corps = await request.json(); } catch { return json({ erreur: "json" }, 400); }
  if (action === "/acces") {
    if (!["tous", "inscrits", "testeurs"].includes(corps.acces)) return json({ erreur: "valeur" }, 400);
    await env.TESTEURS.put("reglage:acces", corps.acces);
    return json({ acces: corps.acces });
  }
  // Ajout à la main par l'administrateur : n'importe quelle adresse (les règles de domaine du
  // formulaire public ne s'appliquent pas), fiche directement « confirmée ».
  if (action === "/ajouter") {
    const email = nettoie(corps.email, 254).toLowerCase();
    const nom = nettoie(corps.nom, 100);
    const prenom = nettoie(corps.prenom, 100);
    const profil = ["educ-nat", "apf", "autre"].includes(corps.profil) ? corps.profil : "autre";
    const precision = nettoie(corps.precision, 150);
    if (!emailValide(email)) return json({ erreur: "email" }, 400);
    if (!nom || !prenom) return json({ erreur: "nom" }, 400);
    const existante = await env.TESTEURS.get("testeur:" + email, { type: "json" });
    if (existante && existante.statut === "confirme") return json({ erreur: "existe" }, 409);
    const maintenant = new Date().toISOString();
    const fiche = {
      ...(existante || {}),
      email, profil, nom, prenom,
      statut: "confirme", ajout: "manuel",
      inscrit: (existante && existante.inscrit) || maintenant, confirme: maintenant,
    };
    if (precision) fiche.precision = precision;
    await env.TESTEURS.put("testeur:" + email, JSON.stringify(fiche));
    await accueillirCompte(env, email);
    let mail = "non";
    if (corps.envoyer === true) {
      mail = await envoyerLien(env, request, email, prenom, "", "ajout");
    }
    const reponse = { ajoute: email, mail };
    if (mail !== "ok") reponse.lien = await creerLienAcces(env, request, email);
    return json(reponse);
  }
  if (action === "/lien") {
    const email = nettoie(corps.email, 254).toLowerCase();
    if (!emailValide(email)) return json({ erreur: "email" }, 400);
    const fiche = await env.TESTEURS.get("testeur:" + email, { type: "json" });
    if (!fiche) return json({ erreur: "inconnu" }, 404);
    if (fiche.statut !== "confirme") {
      fiche.statut = "confirme"; fiche.confirme = new Date().toISOString();
      await env.TESTEURS.put("testeur:" + email, JSON.stringify(fiche));
    }
    return json({ lien: await creerLienAcces(env, request, email) });
  }
  if (action === "/compte/supprimer") {
    const email = nettoie(corps.email, 254).toLowerCase();
    if (!emailValide(email)) return json({ erreur: "email" }, 400);
    await env.TESTEURS.delete("utilisateur:" + email);
    // Les crédits suivent l'adresse : effacés quand il ne reste ni compte ni fiche testeur.
    if (!(await env.TESTEURS.get("testeur:" + email))) await oublierCompte(env, email);
    return json({ supprime: email });
  }
  if (action === "/supprimer") {
    const email = nettoie(corps.email, 254).toLowerCase();
    if (!emailValide(email)) return json({ erreur: "email" }, 400);
    await env.TESTEURS.delete("testeur:" + email);
    if (!(await env.TESTEURS.get("utilisateur:" + email))) await oublierCompte(env, email);
    return json({ supprime: email });
  }
  return json({ erreur: "inconnu" }, 404);
}

export async function handleTesteur(request, env, url) {
  if (!env.TESTEURS) return json({ erreur: "base_absente" }, 503);
  if (url.pathname.startsWith("/api/testeur/admin")) return admin(request, env, url);
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  if (!memeOrigine(request)) return new Response("Forbidden", { status: 403 });
  if (url.pathname === "/api/testeur") return inscrire(request, env);
  if (url.pathname === "/api/testeur/lien") return renvoyerLien(request, env);
  if (url.pathname === "/api/testeur/confirmer") return confirmer(request, env);
  return new Response("Not Found", { status: 404 });
}
