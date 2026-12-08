var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/contact.js
var JOURS_OK = /* @__PURE__ */ new Set(["", "lundi", "mardi", "mercredi", "jeudi", "vendredi"]);
var CRENEAUX_OK = /* @__PURE__ */ new Set(["", "matin", "apres-midi", "soir"]);
var SUJETS_OK = {
  formation: "Accompagnement / formation",
  application: "Cr\xE9ation d'application",
  autre: "Autre"
};
function redirectTo(request, status) {
  const url = new URL("/contact", request.url);
  url.searchParams.set("status", status);
  return new Response(null, {
    status: 303,
    headers: { Location: url.pathname + url.search, "Cache-Control": "no-store" }
  });
}
__name(redirectTo, "redirectTo");
function cleanLine(value, max) {
  return String(value == null ? "" : value).replace(/[\r\n\0]/g, "").trim().slice(0, max);
}
__name(cleanLine, "cleanLine");
function cleanText(value, max) {
  return String(value == null ? "" : value).replace(/\0/g, "").replace(/\r\n?/g, "\n").trim().slice(0, max);
}
__name(cleanText, "cleanText");
function isEmail(value) {
  return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(value);
}
__name(isEmail, "isEmail");
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch (e) {
    return false;
  }
}
__name(sameOrigin, "sameOrigin");
async function sendMail(env, message) {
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
__name(sendMail, "sendMail");
function mailConfigured(env) {
  if (!env.CONTACT_TO || !env.CONTACT_FROM) return false;
  if (env.EMAIL && typeof env.EMAIL.send === "function") return true;
  return Boolean(env.CF_ACCOUNT_ID && env.CF_EMAIL_API_TOKEN);
}
__name(mailConfigured, "mailConfigured");
async function handleContact(request, env) {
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
  if (cleanLine(form.get("siteweb"), 200)) {
    return redirectTo(request, "success");
  }
  const nom = cleanLine(form.get("nom"), 200);
  const email = cleanLine(form.get("email"), 254);
  const message = cleanText(form.get("message"), 5e3);
  const jour = cleanLine(form.get("jour"), 40);
  const creneau = cleanLine(form.get("creneau"), 40);
  const sujetCode = cleanLine(form.get("sujet"), 40);
  const consentement = String(form.get("consentement") || "");
  if (!nom || !email || !message || consentement !== "oui" || !isEmail(email)) {
    return redirectTo(request, "error");
  }
  if (!JOURS_OK.has(jour) || !CRENEAUX_OK.has(creneau)) {
    return redirectTo(request, "error");
  }
  if (!Object.prototype.hasOwnProperty.call(SUJETS_OK, sujetCode)) {
    return redirectTo(request, "error");
  }
  if (!mailConfigured(env)) {
    return redirectTo(request, "unavailable");
  }
  const libelleSujet = SUJETS_OK[sujetCode];
  const text = [
    "Nouveau message depuis le formulaire NumEduc",
    "",
    `Demande : ${libelleSujet}`,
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
    return redirectTo(request, "unavailable");
  }
  return redirectTo(request, "success");
}
__name(handleContact, "handleContact");

// src/worker.js
var worker_default = {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/contact") {
      return handleContact(request, env);
    }
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not Found", { status: 404 });
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
