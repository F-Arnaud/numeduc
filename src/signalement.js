// Signaler un contenu créé par l'IA depuis l'application Android NumEduc, sans la quitter (règle de Google Play).
//   POST /api/compte/signaler { appli, titre, message } : un mail à l'administrateur, rien n'est enregistré sur le site.
import { compteReconnu } from "./acces-testeurs.js";
import { sendMail } from "./contact.js";
import { json, memeOrigine, nettoie, tropDeDemandes } from "./testeurs.js";

const APPLIS = { texteduc: "TextEduc", exoeduc: "ExoEduc", pictoeduc: "PictoEduc", fluxeduc: "FluxEduc" };
const PAR_HEURE = 10;

export async function handleSignalement(request, env) {
  if (!env.TESTEURS) return json({ erreur: "base_absente" }, 503);
  if (request.method !== "POST") return json({ erreur: "methode" }, 405);
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  const email = await compteReconnu(request, env.TESTEURS);
  if (!email) return json({ erreur: "non_connecte" }, 401);
  let corps;
  try { corps = await request.json(); } catch { corps = null; }
  const appli = corps && Object.hasOwn(APPLIS, corps.appli) ? APPLIS[corps.appli] : "";
  const message = String((corps && corps.message) || "").replace(/[^\S\n]+/g, " ").trim().slice(0, 2000);
  if (!appli || !message) return json({ erreur: "demande", message: "Décrivez le problème." }, 400);
  if (await tropDeDemandes(env, request, "signalement", PAR_HEURE)) return json({ erreur: "trop", message: "Trop de signalements. Réessayez dans une heure." }, 429);
  try {
    if (!env.CONTACT_TO) throw new Error("CONTACT_TO absent");
    await sendMail(env, {
      to: env.CONTACT_TO,
      from: { email: env.CONTACT_FROM || "contact@numeduc.fr", name: "NumEduc" },
      replyTo: email,
      subject: `NumEduc – contenu signalé dans ${appli}`,
      text: [`Un contenu créé par l'IA a été signalé depuis l'application Android.`, "", `Application : ${appli}`, `Titre : ${nettoie(corps.titre, 200) || "sans titre"}`, `Compte : ${email}`, "", message].join("\n"),
    });
  } catch (e) {
    console.error("signalement: envoi impossible", e && (e.code || e.message));
    return json({ erreur: "envoi", message: "Le signalement n’est pas parti. Réessayez dans un moment." }, 502);
  }
  return json({ ok: true });
}
