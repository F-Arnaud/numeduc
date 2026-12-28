// Comptes NumEduc (pages /inscription, /connexion et /mon-compte) : sans mot de passe, un lien reçu par mail.
//
// Un compte ouvre les applications quand l'interrupteur de /admin est sur « inscrits »
// (acces-testeurs.js). Les applications en développement restent réservées aux testeurs.
//
// Même espace KV que les testeurs (lien TESTEURS) :
//   verif-compte:<jeton>   demande en attente, valable 48 h : la fiche n'est créée qu'après le clic,
//                          donc rien n'est gardé d'une adresse jamais confirmée
//   utilisateur:<email>    fiche du compte, effacée d'elle-même après 2 ans sans connexion
//                          (le cookie dure 1 an : une personne active la renouvelle forcément)
import { checkFormToken } from "./contact.js";
import { compteReconnu, COOKIE_TESTEUR, fabriquerCookie, formationEnCours, posteReconnu, testeurReconnu } from "./acces-testeurs.js";
import { bonjour, cookieLocal, emailValide, envoyerMail, jeton, json, memeOrigine, nettoie, retourValide, tropDeDemandes, DUREE_COMPTE } from "./testeurs.js";
import { adresseJetable } from "./adresses-jetables.js";
import { accueillirCompte, compteDeLaBoite, oublierCompte } from "./compte-unique.js";
import { handlePostes } from "./postes.js";
import { handleEtablissement, handleLogiciel } from "./etablissement.js";
import { creditsDuCompte, lireReglagesCredits, preparerCredits } from "./credits.js";

const HEURE = 3600;
// Plus large que pour les testeurs : une salle de formation ou une école partage souvent une seule connexion.
const DEMANDES_PAR_HEURE = 60;
// Mails vers une même adresse sur 24 heures : personne ne peut remplir la boîte de quelqu'un d'autre.
const MAILS_PAR_ADRESSE = 10;

// Chaque demande revient sur sa page : /inscription pour ouvrir un compte, /connexion pour le reste.
const versInscription = (request, statut, extra) => vers(request, statut, extra, "/inscription");

function vers(request, statut, extra = {}, page = "/connexion") {
  const url = new URL(page, request.url);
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
  const recus = Number(await env.TESTEURS.get("envois-compte:" + demande.email)) || 0;
  if (recus >= MAILS_PAR_ADRESSE) return true;
  const t = jeton();
  await env.TESTEURS.put("verif-compte:" + t, JSON.stringify(demande), { expirationTtl: 48 * HEURE });
  const lien = new URL(nouveau ? "/inscription" : "/connexion", request.url);
  lien.searchParams.set("confirmer", t);
  try {
    await envoyerMail(env, {
      to: demande.email,
      from: { email: env.CONTACT_FROM || "contact@numeduc.fr", name: "NumEduc" },
      subject: nouveau ? "NumEduc – confirmez votre compte" : "NumEduc – votre lien de connexion",
      text: [
        bonjour(demande.prenom),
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
  await env.TESTEURS.put("envois-compte:" + demande.email, String(recus + 1), { expirationTtl: 24 * HEURE });
  return true;
}

// Inscription (prénom, nom, adresse) ou connexion (adresse seule). La réponse est la même que
// l'adresse soit connue ou non, pour ne pas révéler qui a un compte.
async function demander(request, env, connexion) {
  const revenir = connexion ? vers : versInscription;
  let form;
  try { form = await request.formData(); } catch { return revenir(request, "erreur"); }
  if (nettoie(form.get("siteweb"), 200)) return revenir(request, "envoye");
  const jt = await checkFormToken(env, form.get("jeton"));
  if (jt === "rapide") return revenir(request, "rapide");
  if (jt !== "ok") return revenir(request, "expire");
  if (await tropDeDemandes(env, request, "compte", DEMANDES_PAR_HEURE)) return revenir(request, "trop");

  const saisie = nettoie(form.get("email"), 254).toLowerCase();
  const retour = retourValide(nettoie(form.get("retour"), 500));
  if (!emailValide(saisie)) return revenir(request, "erreur", { retour });
  // Variante Gmail d'un compte existant : même boîte mail, donc lien vers ce compte.
  const email = await compteDeLaBoite(env, saisie);
  const connu = (await env.TESTEURS.get("utilisateur:" + email, { type: "json" })) || (await ficheTesteur(env, email));

  // Seulement pour ouvrir un compte : une personne qui en a déjà un continue de se connecter.
  if (!connexion && !connu && adresseJetable(email)) return revenir(request, "jetable", { retour });

  let demande;
  if (connexion) {
    if (!connu) return revenir(request, "envoye", { a: saisie, retour });
    demande = { email, retour, prenom: connu.prenom };
  } else {
    const nom = nettoie(form.get("nom"), 100);
    const prenom = nettoie(form.get("prenom"), 100);
    if (!nom || !prenom || form.get("consentement") !== "oui") return revenir(request, "erreur", { retour });
    // Adresse déjà connue : simple lien de connexion, la fiche existante n'est pas modifiée.
    demande = connu ? { email, retour, prenom: connu.prenom } : { email, retour, prenom, nom };
  }
  if (!(await envoyerLien(env, request, demande, !connu))) return revenir(request, "indisponible", { retour });
  return revenir(request, "envoye", { a: saisie, retour });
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
  const email = await compteDeLaBoite(env, d.email); // compte ouvert avec une autre variante depuis l'envoi du lien
  const existant = await env.TESTEURS.get("utilisateur:" + email, { type: "json" });
  const testeur = existant || d.nom ? null : await ficheTesteur(env, email); // fiche de compte expirée : on la recrée
  if (existant || d.nom || testeur) {
    const { prenom, nom } = testeur || d;
    const fiche = existant || { email, prenom, nom, inscrit: maintenant };
    fiche.connexion = maintenant;
    await env.TESTEURS.put("utilisateur:" + email, JSON.stringify(fiche), { expirationTtl: DUREE_COMPTE });
  } else {
    return vers(request, "lien"); // compte supprimé entre-temps
  }
  await env.TESTEURS.delete("verif-compte:" + t);
  await accueillirCompte(env, email);
  const res = vers(request, "confirme", { retour: d.retour });
  res.headers.append("Set-Cookie", cookieLocal(env, await fabriquerCookie(env.TESTEURS, email)));
  return res;
}

function deconnecter(env, corps) {
  const res = json(corps);
  res.headers.append("Set-Cookie", cookieLocal(env, `${COOKIE_TESTEUR}=; Domain=numeduc.fr; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`));
  return res;
}

/** La personne ne voit que son total de crédits : le nombre de générations et l'usage du mois restent dans l'admin. */
async function creditsVisibles(env, email) {
  const credits = await creditsDuCompte(env, email);
  return credits && { nom: credits.nom, reste: credits.reste, ...(credits.illimite && { illimite: true }) };
}

/** Phrase de la page d'inscription, d'après le nombre réglé dans l'admin ; vide si rien n'est offert ou si le réglage est illisible. */
export async function phraseCreditsOfferts(env) {
  if (!env.BUDGET) return "";
  try {
    await preparerCredits(env.BUDGET);
    const { inscription: n, nom } = await lireReglagesCredits(env.BUDGET);
    if (!n) return "";
    return n > 1 ? `${n} ${nom[1]} vous sont offerts à l’ouverture de votre compte.` : `1 ${nom[0]} vous est offert à l’ouverture de votre compte.`;
  } catch (e) {
    console.warn("credits offerts", String(e));
    return "";
  }
}

export async function handleCompte(request, env, url) {
  if (!env.TESTEURS) return json({ erreur: "base_absente" }, 503);
  const action = url.pathname.slice("/api/compte".length);
  if (action === "" && request.method === "GET") {
    const email = await compteReconnu(request, env.TESTEURS);
    if (!email) {
      // Ordinateur relié à un compte établissement : le solde, sans rien de la personne qui tient le compte.
      const poste = await posteReconnu(request, env.TESTEURS);
      if (poste) return json({ connecte: true, email: poste.compte, prenom: "", nom: "", inscrit: "", testeur: true, poste: { nom: poste.nom, etablissement: poste.etablissement, ...(poste.arret && { arret: true }) }, credits: await creditsVisibles(env, poste.compte) });
      return json({ connecte: false });
    }
    const testeur = !!(await testeurReconnu(request, env.TESTEURS));
    const fiche = (await env.TESTEURS.get("utilisateur:" + email, { type: "json" })) || (await ficheTesteur(env, email)) || {};
    return json({ connecte: true, email, prenom: fiche.prenom || "", nom: fiche.nom || "", inscrit: fiche.inscrit || "", testeur, ...(formationEnCours(fiche) && { formation: { jusqu: fiche.formation.jusqu } }), ...(fiche.etablissement && { etablissement: true }), credits: await creditsVisibles(env, email) });
  }
  if (action === "/etablissement") return handleEtablissement(request, env);
  if (action === "/logiciel") return handleLogiciel(request, env);
  if (action === "/activation" || action === "/postes" || action.startsWith("/postes/")) return handlePostes(request, env, action);
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  if (!memeOrigine(request)) return new Response("Forbidden", { status: 403 });
  if (action === "") return demander(request, env, false);
  if (action === "/lien") return demander(request, env, true);
  if (action === "/confirmer") return confirmer(request, env);
  if (action === "/deconnexion") return deconnecter(env, { ok: true });
  if (action === "/supprimer") {
    const email = await compteReconnu(request, env.TESTEURS);
    if (!email) return json({ erreur: "non_connecte" }, 401);
    // Suppression complète : les crédits et leur historique, le compte et, s'il y en a une, la fiche testeur.
    // Seule reste, pendant 2 ans, l'empreinte des crédits gratuits déjà pris (compte-unique.js).
    await oublierCompte(env, email);
    await Promise.all([env.TESTEURS.delete("utilisateur:" + email), env.TESTEURS.delete("testeur:" + email)]);
    return deconnecter(env, { supprime: true });
  }
  return new Response("Not Found", { status: 404 });
}
