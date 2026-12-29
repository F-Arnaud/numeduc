// Page /conditions-de-vente : prix et médiateur (s'il y en a un) ajoutés au moment de servir la page.
// L'adresse complète et le téléphone ne sont jamais écrits ici : seulement sur les devis et les factures (Arnaud, 29/12/2026).
// Tout vient de l'admin, sauf le médiateur (secret Cloudflare MEDIATEUR).
import { lireReglagesCredits, preparerCredits } from "./credits.js";
import { euros } from "./factures.js";
import { lireOffres, lirePacks } from "./offres.js";

const APPLIS = { exoeduc: "ExoEduc, une fiche d’exercices", texteduc: "TextEduc, un document (par tranche de 5 pages pour un PDF)", grammaire: "TextEduc, l’analyse de grammaire d’une page (500 mots)", pictoeduc: "PictoEduc, une image", fluxeduc: "FluxEduc, une fiche", scan: "Scan Manuscrit, une page" };
const proteger = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const lignes = (v) => proteger(v).split(/\s*[|\n]\s*/).join("<br>");
const liste = (elements) => elements.map((e) => `<li>${proteger(e)}</li>`).join("");

export async function completerConditions(res, env) {
  await preparerCredits(env.BUDGET);
  const [{ prix, nom }, packs, offres] = await Promise.all([lireReglagesCredits(env.BUDGET), lirePacks(env.BUDGET), lireOffres(env.BUDGET)]);
  const compter = (n) => `${n} ${nom[n > 1 ? 1 : 0]}`;
  const contenus = {
    "cgv-usages": liste(Object.entries(APPLIS).map(([a, texte]) => `${texte} : ${compter(prix[a])}`)),
    "cgv-packs": liste(packs.map((p) => `${compter(p.credits)} : ${euros(p.centimes)}`)),
    "cgv-annees": liste(offres.map((o) => `jusqu’à ${o.personnes} personnes, ${compter(o.credits)} compris : ${euros(Math.round(o.prix * 100))}`)),
    "cgv-recharges": liste(offres.map((o) => `${compter(o.credits)} : ${euros(Math.round(o.recharge * 100))}`)),
    ...(env.MEDIATEUR && { "cgv-mediateur": lignes(env.MEDIATEUR) }),
  };
  // Rien n'est annoncé qui n'existe pas : sans médiateur ou sans virement, la phrase disparaît.
  const absents = [...(env.MEDIATEUR ? [] : ["cgv-mediation", "cgv-mediateur"]), ...(env.VIREMENT === "oui" ? [] : ["cgv-virement"])];
  let reecriture = new HTMLRewriter();
  for (const id of absents) reecriture = reecriture.on("#" + id, { element(el) { el.remove(); } });
  for (const [id, html] of Object.entries(contenus)) reecriture = reecriture.on("#" + id, { element(el) { el.setInnerContent(html, { html: true }); } });
  const page = new Response(reecriture.transform(res).body, res);
  page.headers.set("Cache-Control", "no-store");
  page.headers.delete("ETag");
  return page;
}
