// Inscription des testeurs NumEduc (page /testeur) et page d'administration (/admin).
//
// Deux profils :
//   - Éducation nationale (enseignant ou AESH) : adresse académique obligatoire ;
//   - APF France handicap : adresse APF obligatoire.
// Il faut d'abord un compte NumEduc (comptes.js) et être connecté : la fiche testeur s'ajoute au compte.
// Si l'adresse professionnelle est celle du compte, elle est déjà vérifiée et l'accès est immédiat. Sinon
// un lien y est envoyé ; tant que la personne n'a pas cliqué, sa fiche reste « en_attente ».
//
// Base de données : espace KV « numeduc-testeurs » (lien TESTEURS)
//   testeur:<email>   fiche complète (JSON), rangée sous l'adresse du compte ; emailPro = adresse professionnelle
//   verif:<jeton>     lien de confirmation, valable 48 h
//   envoi:<email>     anti-répétition : un mail toutes les 2 minutes au plus
//   ip:<adresse IP>   anti-abus : 10 demandes par heure au plus
//   utilisateur:<email>  compte NumEduc (voir comptes.js)
//   reglage:acces     "tous", "inscrits" ou "testeurs" (interrupteur)
//   reglage:secret    clé de signature du cookie (ne jamais l'afficher)

import { adressesDepart, validerFins } from "./adresses-pro.js";
import { sendMail, checkFormToken } from "./contact.js";
import { compteReconnu, fabriquerCookie, formationEnCours, modeAcces, fabriquerCookieAdmin, effacerCookieAdmin, adminConnecte } from "./acces-testeurs.js";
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
export const DUREE_COMPTE = 2 * 365 * 24 * HEURE; // fiche utilisateur:<email>

export function nettoie(v, max) {
  return String(v == null ? "" : v).replace(/[\r\n\0<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
/** « Bonjour Camille, » : seulement si le prénom ressemble à un prénom, pour ne jamais envoyer un lien ou une annonce à un tiers. */
export function bonjour(prenom) {
  return /^\p{L}[\p{L}\p{M}' ’.-]{0,29}$/u.test(prenom || "") && !/\.\p{L}/u.test(prenom) ? `Bonjour ${prenom},` : "Bonjour,";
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
/** Le reste de l'adresse est toujours retiré, sauf la formule choisie avant d'ouvrir son compte. */
function formuleChoisie(u) {
  const n = u.pathname === "/compte-etablissement" ? u.searchParams.get("personnes") : "";
  return /^[1-9]\d{0,2}$/.test(n || "") ? "?personnes=" + n : "";
}
export function retourValide(r) {
  try {
    const u = new URL(r);
    return u.protocol === "https:" && (u.hostname === "numeduc.fr" || u.hostname.endsWith(".numeduc.fr")) ? u.origin + u.pathname + formuleChoisie(u) : "";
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

// Brevo gratuit : 300 mails par jour. À MAILS_ALERTE, un message prévient l'administrateur (une fois par jour), pour réagir
// avant que les inscriptions ne s'arrêtent. Compte approché (KV) ; ni adresse ni contenu n'y sont gardés.
const MAILS_ALERTE = 200;
const jourDeParis = () => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
/** Mails que l'on peut encore envoyer aujourd'hui sans priver les autres de leur lien de connexion. */
export const mailsRestants = async (env) => Math.max(0, MAILS_ALERTE - (Number(await env.TESTEURS.get("mails:" + jourDeParis())) || 0));
export async function suivreMails(env, nouveaux = 1) {
  try {
    const jour = jourDeParis();
    const n = (Number(await env.TESTEURS.get("mails:" + jour)) || 0) + nouveaux;
    await env.TESTEURS.put("mails:" + jour, String(n), { expirationTtl: 3 * 24 * HEURE });
    if (n < MAILS_ALERTE || !env.CONTACT_TO || (await env.TESTEURS.get("mails-alerte:" + jour))) return;
    await env.TESTEURS.put("mails-alerte:" + jour, "1", { expirationTtl: 3 * 24 * HEURE });
    await sendMail(env, {
      to: env.CONTACT_TO,
      from: { email: env.CONTACT_FROM || "contact@numeduc.fr", name: "NumEduc" },
      subject: `NumEduc – ${n} mails envoyés aujourd'hui`,
      text: `Le site a déjà envoyé ${n} mails de connexion ou d'inscription aujourd'hui. L'offre gratuite de Brevo s'arrête à 300 par jour : au-delà, plus personne ne reçoit son lien.\n\nSi ce n'est pas une journée de formation, vérifiez les inscriptions sur https://numeduc.fr/admin/utilisateurs`,
    });
  } catch (e) {
    console.warn("mails", String(e));
  }
}

// Envoi des mails testeurs. Si le secret BREVO_API_KEY existe, passe par Brevo (envoi vers
// toutes les adresses) ; sinon par Cloudflare Email Sending (offre gratuite : adresses vérifiées
// du compte seulement). En cas d'échec, l'admin garde le bouton « Lien d'accès ».
// suivi: false pour un envoi groupé, compté en une fois par l'appelant (KV refuse deux écritures de la même clé dans la seconde).
export async function envoyerMail(env, message, { suivi = true } = {}) {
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
  if (suivi) await suivreMails(env);
}

// Lien d'accès à transmettre soi-même (quand le mail ne peut pas partir). Valable 48 h.
async function creerLienAcces(env, request, email) {
  const t = jeton();
  await env.TESTEURS.put("verif:" + t, JSON.stringify({ email }), { expirationTtl: 48 * HEURE });
  const lien = new URL("/testeur", request.url);
  lien.searchParams.set("confirmer", t);
  return lien.toString();
}

// Envoie un mail testeur. Renvoie false s'il n'est pas parti.
async function ecrire(env, to, prenom, subject, lignes) {
  try {
    await envoyerMail(env, {
      to, subject,
      from: { email: env.CONTACT_FROM || "contact@numeduc.fr", name: "NumEduc" },
      text: [bonjour(prenom), "", ...lignes, "", "NumEduc – https://numeduc.fr"].join("\n"),
    });
    return true;
  } catch (e) {
    console.error("testeur: envoi impossible", e && (e.code || e.message));
    return false;
  }
}

// Envoie à l'adresse professionnelle le lien qui la confirme. La fiche voyage avec le lien : une fiche
// déjà confirmée n'est remplacée qu'après le clic.
async function envoyerLien(env, request, fiche, retour) {
  if (await env.TESTEURS.get("envoi:" + fiche.emailPro)) return true; // le premier lien reste valable
  const t = jeton();
  await env.TESTEURS.put("verif:" + t, JSON.stringify({ email: fiche.email, fiche, retour }), { expirationTtl: 48 * HEURE });
  const lien = new URL("/testeur", request.url);
  lien.searchParams.set("confirmer", t);
  const parti = await ecrire(env, fiche.emailPro, fiche.prenom, "NumEduc – confirmez votre inscription de testeur", [
    "Merci de votre inscription comme testeur des applications NumEduc. Pour confirmer votre adresse professionnelle, ouvrez ce lien :",
    "",
    lien.toString(),
    "",
    "Le lien est valable 48 heures. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : rien ne sera activé.",
  ]);
  if (!parti) { await env.TESTEURS.delete("verif:" + t); return false; }
  await env.TESTEURS.put("envoi:" + fiche.emailPro, "1", { expirationTtl: 120 });
  return true;
}

const compteExiste = async (env, email) => !!(await env.TESTEURS.get("utilisateur:" + email));

async function confirmerFiche(env, fiche) {
  const maintenant = new Date().toISOString();
  await env.TESTEURS.put("testeur:" + fiche.email, JSON.stringify({ ...fiche, statut: "confirme", confirme: fiche.confirme || maintenant }));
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

  const retour = retourValide(nettoie(form.get("retour"), 500));
  const email = await compteReconnu(request, env.TESTEURS);
  if (!email || !(await compteExiste(env, email))) return vers(request, "compte", profil, { retour });
  const emailPro = nettoie(form.get("email"), 254).toLowerCase();
  const nom = nettoie(form.get("nom"), 100);
  const prenom = nettoie(form.get("prenom"), 100);
  if (!emailValide(emailPro) || !nom || !prenom || form.get("consentement") !== "oui" || form.get("developpement") !== "oui") return vers(request, "erreur", profil);

  // accepteDeveloppement : case « J’accepte d’utiliser un outil en cours de développement » (obligatoire).
  const fiche = { email, emailPro, profil, nom, prenom, accepteDeveloppement: true, statut: "en_attente", inscrit: new Date().toISOString(), confirme: null };
  if (profil === "educ-nat") {
    if (!domaineAccepte(emailPro, env.DOMAINES_EDUCNAT || DOMAINES_EDUCNAT_DEFAUT)) return vers(request, "domaine", profil);
    const statut = String(form.get("statut") || "");
    const matieres = form.getAll("matieres").map(String).filter((m) => MATIERES.includes(m));
    const classes = form.getAll("classes").map(String).filter((c) => CLASSES.includes(c));
    const departement = nettoie(form.get("departement"), 3).toUpperCase();
    if (!STATUTS[statut] || !matieres.length || !classes.length || !departementValide(departement)) return vers(request, "erreur", profil);
    Object.assign(fiche, { fonction: STATUTS[statut], matieres, classes, departement });
  } else {
    if (!domaineAccepte(emailPro, env.DOMAINES_APF || DOMAINES_APF_DEFAUT)) return vers(request, "domaine", profil);
    const structure = nettoie(form.get("structure"), 150);
    const ville = nettoie(form.get("ville"), 100);
    const metier = nettoie(form.get("metier"), 100);
    if (!structure || !ville || !metier) return vers(request, "erreur", profil);
    Object.assign(fiche, { structure, ville, metier });
  }

  const existante = await env.TESTEURS.get("testeur:" + email, { type: "json" });
  const dejaTesteur = !!existante && existante.statut === "confirme";
  if (dejaTesteur) Object.assign(fiche, { inscrit: existante.inscrit, confirme: existante.confirme });
  if (emailPro === email || (dejaTesteur && existante.emailPro === emailPro)) {
    await confirmerFiche(env, fiche); // adresse déjà vérifiée
    return vers(request, "confirme", "", { retour });
  }
  if (!dejaTesteur) await env.TESTEURS.put("testeur:" + email, JSON.stringify(fiche));
  if (!(await envoyerLien(env, request, fiche, retour))) return vers(request, "indisponible", profil);
  return vers(request, "envoye", profil, { a: emailPro });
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
  await env.TESTEURS.delete("verif:" + t);
  if (!(await compteExiste(env, v.email))) return vers(request, "lien"); // compte supprimé entre-temps
  if (v.fiche) {
    // Pas de connexion ici : la personne est connectée à son compte là où elle a rempli le formulaire.
    await confirmerFiche(env, v.fiche);
    return vers(request, "confirme", "", { retour: v.retour });
  }
  // Lien d'accès créé par l'administrateur : il connecte la personne à son compte.
  if (!(await env.TESTEURS.get("testeur:" + v.email))) return vers(request, "lien");
  await accueillirCompte(env, v.email);
  const res = vers(request, "confirme");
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
  // Accès testeur donné par l'administrateur à une personne déjà inscrite, quelle que soit son adresse (les
  // règles de domaine du formulaire public ne s'appliquent pas) : fiche directement « confirmée ».
  if (action === "/ajouter") {
    const email = nettoie(corps.email, 254).toLowerCase();
    if (!emailValide(email)) return json({ erreur: "email" }, 400);
    const compte = await env.TESTEURS.get("utilisateur:" + email, { type: "json" });
    if (!compte) return json({ erreur: "sans_compte" }, 409);
    const existante = await env.TESTEURS.get("testeur:" + email, { type: "json" });
    if (existante && existante.statut === "confirme") return json({ erreur: "existe" }, 409);
    const precision = nettoie(corps.precision, 150);
    await confirmerFiche(env, {
      profil: "autre", nom: compte.nom, prenom: compte.prenom, inscrit: new Date().toISOString(),
      ...existante, email, ajout: "manuel", ...(precision && { precision }),
    });
    const mail = corps.envoyer !== true ? "non" : (await ecrire(env, email, compte.prenom, "NumEduc – vous êtes testeur", [
      "NumEduc vous a donné l'accès testeur à ses applications en développement.",
      "Connectez-vous avec votre compte pour les ouvrir : https://numeduc.fr/creation-applications",
    ])) ? "ok" : "echec";
    return json({ ajoute: email, mail });
  }
  // Participant à une formation : crédits sans limite et accès à ExoEduc, jusqu'à la date choisie ("" = sans fin).
  if (action === "/formation") {
    const email = nettoie(corps.email, 254).toLowerCase(), jusqu = String(corps.jusqu || "");
    if (!emailValide(email)) return json({ erreur: "email" }, 400);
    if (jusqu && !(/^\d{4}-\d{2}-\d{2}$/.test(jusqu) && formationEnCours({ formation: { jusqu } }))) return json({ erreur: "date" }, 400);
    const compte = await env.TESTEURS.get("utilisateur:" + email, { type: "json" });
    if (!compte) return json({ erreur: "sans_compte" }, 409);
    if (corps.actif === true) compte.formation = { depuis: compte.formation?.depuis || new Date().toISOString(), jusqu };
    else delete compte.formation;
    await env.TESTEURS.put("utilisateur:" + email, JSON.stringify(compte), { expirationTtl: DUREE_COMPTE });
    return json({ email, formation: compte.formation || null });
  }
  // Compte établissement (école, institution, entreprise) : il donne un code à chaque enseignant (src/postes.js).
  if (action === "/etablissement") {
    const email = nettoie(corps.email, 254).toLowerCase(), jusqu = String(corps.jusqu || "");
    if (!emailValide(email)) return json({ erreur: "email" }, 400);
    // Dernier jour payé de l'abonnement, corrigé à la main (un paiement le repousse seul, src/offres.js) ; une date passée est permise, "" = sans fin.
    if (jusqu && (!/^\d{4}-\d{2}-\d{2}$/.test(jusqu) || Number.isNaN(Date.parse(jusqu)))) return json({ erreur: "date" }, 400);
    const compte = await env.TESTEURS.get("utilisateur:" + email, { type: "json" });
    if (!compte) return json({ erreur: "sans_compte" }, 409);
    const attente = compte.demande_etablissement; // faite par le directeur (etablissement.js)
    if (corps.actif === true) compte.etablissement = { depuis: new Date().toISOString(), ...(attente && { nom: attente.nom }), ...(compte.etablissement || adressesDepart(email, compte)), jusqu };
    else delete compte.etablissement;
    delete compte.demande_etablissement;
    await env.TESTEURS.put("utilisateur:" + email, JSON.stringify(compte), { expirationTtl: DUREE_COMPTE });
    return json({ email, etablissement: compte.etablissement || null });
  }
  // Fins d'adresse e-mail qui peuvent utiliser ses codes ; les ordinateurs déjà reliés le restent.
  if (action === "/etablissement/adresses") {
    const email = nettoie(corps.email, 254).toLowerCase(), adresses = validerFins(corps.adresses);
    if (!emailValide(email)) return json({ erreur: "email" }, 400);
    if (!adresses) return json({ erreur: "adresses" }, 400);
    const compte = await env.TESTEURS.get("utilisateur:" + email, { type: "json" });
    if (!compte || !compte.etablissement) return json({ erreur: "pas_etablissement" }, 409);
    compte.etablissement.adresses = adresses;
    await env.TESTEURS.put("utilisateur:" + email, JSON.stringify(compte), { expirationTtl: DUREE_COMPTE });
    return json({ email, etablissement: compte.etablissement });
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
    // L'accès testeur dépend du compte : il part avec lui, comme les crédits.
    await oublierCompte(env, email);
    await Promise.all([env.TESTEURS.delete("utilisateur:" + email), env.TESTEURS.delete("testeur:" + email)]);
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
  if (url.pathname === "/api/testeur/confirmer") return confirmer(request, env);
  return new Response("Not Found", { status: 404 });
}
