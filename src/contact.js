// Formulaire de contact NumEduc : POST /api/contact -> e-mail, puis redirection 303 vers /contact?status=...
var JOURS_OK = /* @__PURE__ */ new Set(["", "lundi", "mardi", "mercredi", "jeudi", "vendredi"]);
var CRENEAUX_OK = /* @__PURE__ */ new Set(["", "matin", "apres-midi", "soir"]);
var SUJETS_OK = {
  formation: "Formation en groupe",
  application: "Application (acc\xE8s ou projet sur mesure)",
  autre: "Autre",
  etablissement: "Compte \xE9tablissement" // page /compte-etablissement
};
function redirectTo(request, status, page = "/contact") {
  const url = new URL(page, request.url);
  url.searchParams.set("status", status);
  return new Response(null, {
    status: 303,
    headers: { Location: url.pathname + url.search, "Cache-Control": "no-store" }
  });
}
function cleanLine(value, max) {
  return String(value == null ? "" : value).replace(/[\r\n\0]/g, "").trim().slice(0, max);
}
function cleanText(value, max) {
  return String(value == null ? "" : value).replace(/\0/g, "").replace(/\r\n?/g, "\n").trim().slice(0, max);
}
function isEmail(value) {
  return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(value);
}
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch (e) {
    return false;
  }
}
// ---------------------------------------------------------------- Antibot (sans clé ni service tiers)
// 1. Champ piège « siteweb » invisible : rempli => robot.
// 2. Jeton signé (HMAC) glissé dans le formulaire par le Worker à l'affichage de /contact :
//    un robot qui poste directement sur /api/contact n'en a pas ; un envoi en moins de
//    DELAI_MIN_MS après l'affichage est trop rapide pour un humain.
// 3. Trop de liens dans le message => refusé.
var DELAI_MIN_MS = 3e3;
var DUREE_MAX_MS = 24 * 3600e3;
var LIENS_MAX = 3;
function b64url(buf) {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function hmac(env, data) {
  const secret = env.FORM_SECRET || "numeduc-formulaire|" + (env.CONTACT_TO || "");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
}
export async function makeFormToken(env, now = Date.now()) {
  const ts = String(now);
  return ts + "." + await hmac(env, "contact|" + ts);
}
export async function checkFormToken(env, token, now = Date.now()) {
  const m = /^(\d{10,16})\.([A-Za-z0-9_-]{20,100})$/.exec(String(token || ""));
  if (!m) return "absent";
  const expected = await hmac(env, "contact|" + m[1]);
  if (expected.length !== m[2].length) return "absent";
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ m[2].charCodeAt(i);
  if (diff) return "absent";
  const age = now - Number(m[1]);
  if (age < DELAI_MIN_MS) return "rapide";
  if (age > DUREE_MAX_MS) return "expire";
  return "ok";
}
function countLinks(text) {
  return (text.match(/https?:\/\/|www\.|\[url|<a\s/gi) || []).length;
}
export async function sendMail(env, message) {
  if (env.EMAIL && typeof env.EMAIL.send === "function") {
    await env.EMAIL.send(message);
    return;
  }
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/email/sending/send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.CF_EMAIL_API_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        to: message.to,
        from: message.from,
        reply_to: message.replyTo,
        subject: message.subject,
        text: message.text
      })
    }
  );
  if (!res.ok) throw new Error(`Email Sending HTTP ${res.status}`);
}
function mailConfigured(env) {
  if (!env.CONTACT_TO || !env.CONTACT_FROM) return false;
  if (env.EMAIL && typeof env.EMAIL.send === "function") return true;
  return Boolean(env.CF_ACCOUNT_ID && env.CF_EMAIL_API_TOKEN);
}
export async function handleContact(request, env) {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  }
  if (!sameOrigin(request)) {
    return new Response("Forbidden", { status: 403 });
  }
  let form;
  try {
    form = await request.formData();
  } catch (e) {
    return redirectTo(request, "error");
  }
  const etab = cleanLine(form.get("sujet"), 40) === "etablissement";
  const revenir = (status) => redirectTo(request, status, etab ? "/compte-etablissement" : "/contact");
  if (cleanLine(form.get("siteweb"), 200)) {
    return revenir("success");
  }
  const jeton = await checkFormToken(env, form.get("jeton"));
  if (jeton === "rapide") {
    // Envoi quasi instantané : robot. On fait comme si tout allait bien.
    return revenir("success");
  }
  if (jeton !== "ok") {
    // Jeton absent, faux ou trop ancien : la personne recharge la page et renvoie
    // (son texte est restauré par contact-form.js).
    return revenir("expire");
  }
  const nom = cleanLine(form.get("nom"), 200);
  const email = cleanLine(form.get("email"), 254);
  const etablissement = cleanLine(form.get("etablissement"), 200);
  const personnes = cleanLine(form.get("personnes"), 4);
  const message = cleanText(form.get("message"), 5e3) || (etab ? "(aucun)" : "");
  const jour = cleanLine(form.get("jour"), 40);
  const creneau = cleanLine(form.get("creneau"), 40);
  const sujetCode = cleanLine(form.get("sujet"), 40);
  const consentement = String(form.get("consentement") || "");
  if (!nom || !email || !message || consentement !== "oui" || !isEmail(email)) {
    return revenir("error");
  }
  if (etab && (!etablissement || !/^[1-9]\d*$/.test(personnes))) {
    return revenir("error");
  }
  if (!JOURS_OK.has(jour) || !CRENEAUX_OK.has(creneau)) {
    return revenir("error");
  }
  if (!Object.prototype.hasOwnProperty.call(SUJETS_OK, sujetCode)) {
    return revenir("error");
  }
  if (countLinks(message) > LIENS_MAX) {
    return revenir("liens");
  }
  if (!mailConfigured(env)) {
    return revenir("unavailable");
  }
  const libelleSujet = SUJETS_OK[sujetCode];
  const text = [
    "Nouveau message depuis le formulaire NumEduc",
    "",
    `Demande : ${libelleSujet}`,
    ...(etab ? [`\xC9tablissement : ${etablissement}`, `Nombre de personnes : ${personnes}`] : []),
    `Nom : ${nom}`,
    `Email : ${email}`,
    "Consentement RGPD : oui",
    `Jour de rappel : ${jour || "non pr\xE9cis\xE9"}`,
    `Cr\xE9neau : ${creneau || "non pr\xE9cis\xE9"}`,
    "",
    "Message :",
    message
  ].join("\n");
  try {
    await sendMail(env, {
      to: env.CONTACT_TO,
      from: { email: env.CONTACT_FROM, name: "NumEduc" },
      replyTo: email,
      subject: `NumEduc \u2013 ${libelleSujet}`,
      text
    });
  } catch (e) {
    console.error("contact: envoi impossible", e && (e.code || e.message));
    return revenir("unavailable");
  }
  return revenir("success");
}
