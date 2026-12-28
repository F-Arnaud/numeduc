// Compte établissement : un seul compte et un seul solde pour une école, une institution ou une entreprise, et un code par
// enseignant ou professionnel (logiciel PC, applis web et application Android NumEduc).
//
//   1. L'administrateur déclare le compte « établissement » dans /admin/utilisateurs.
//   2. Le directeur, connecté sur /mon-compte, tape les noms de ses collègues : chacun reçoit un code.
//   3. Le collègue tape son code et son adresse professionnelle (Éducation nationale…) dans le logiciel :
//      POST /api/compte/activation { code, adresse } lui donne sa session (« poste »), un an. Le même code marche sur chacun
//      de ses ordinateurs, avec la même adresse : la première fois, le code lui est attaché.
//      La même demande vient de la page « Créer mon compte » pour les applis web, et l'application Android passe par
//      compte-application.js.
//   4. Le directeur voit les crédits qui restent, et peut retirer un code : ses ordinateurs s'arrêtent.
//
// Qui dépense les crédits n'est ni montré ni enregistré (Arnaud, 28/12/2026).
//
// Un poste dépense les crédits du compte et ne peut rien gérer (voir posteReconnu dans acces-testeurs.js).
//
// Espace directeur du logiciel PC : sur un ordinateur relié, le même tableau s'ouvre avec un code que le directeur a choisi
// sur /mon-compte (en-tête X-NumEduc-Directeur, à chaque demande). Oublié, il en choisit un autre au même endroit.
// Seule son empreinte est gardée, dans la fiche du compte ; 10 essais par quart d'heure, comptés dans la base D1.
//
// Espace KV TESTEURS (tout disparaît avec le compte, ou après deux ans sans que le code soit tapé) :
//   poste:<email>:<id>   { id, nom, code, cree, relie, adresse, testeur } ; relie : dernière fois que le code a été tapé ;
//                        adresse : empreinte de l'adresse professionnelle, jamais l'adresse ;
//                        testeur : date où cette personne a accepté d'être testeur (FluxEduc), jamais montrée au directeur
//   code-poste:<code>    { email, id }
import { clePoste, compteReconnu, DELAI_ABONNEMENT_JOURS, etatAbonnement, fabriquerCookiePoste, posteReconnu } from "./acces-testeurs.js";
import { creditsDuCompte } from "./credits.js";
import { lireOffres } from "./offres.js";
import { adresseAdmise, phraseAdresse } from "./adresses-pro.js";
import { cookieLocal, DUREE_COMPTE, emailValide, json, memeOrigine, nettoie, tropDeDemandes } from "./testeurs.js";

const PERSONNES_MAX = 300;
const AJOUTS_MAX = 50; // noms par envoi
const ECHECS_PAR_HEURE = 60; // une école partage souvent une seule connexion
const LETTRES = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans I, L, O, 0 ni 1, faciles à confondre
const FORME = new RegExp(`^[${LETTRES}]{10}$`);

/** Dix signes tirés au hasard, sans favoriser les premières lettres. */
function nouveauCode() {
  let code = "";
  while (code.length < 10) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n < 256 - (256 % LETTRES.length)) code += LETTRES[n % LETTRES.length];
  }
  return code;
}
const presenter = (code) => code.slice(0, 5) + "-" + code.slice(5);
const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => x.toString(16).padStart(2, "0")).join("");

// ---- Code directeur
const DIRECTEUR_MIN = 6;
const ESSAIS_DIRECTEUR = 10;
const FENETRE_MS = 15 * 60 * 1000;

async function empreinte(kv, texte) {
  const secret = await kv.get("reglage:secret", { cacheTtl: 60 });
  if (!secret) throw new Error("reglage:secret absent");
  const octets = (t) => new TextEncoder().encode(t);
  const cle = await crypto.subtle.importKey("raw", octets(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", cle, octets(texte));
  return Array.from(new Uint8Array(s), (b) => b.toString(16).padStart(2, "0")).join("");
}

const empreinteDirecteur = (kv, email, code) => empreinte(kv, `directeur|${email}|${code}`);

/** L'essai est compté avant d'être vérifié, en une opération : des essais simultanés ne passent pas entre les mailles. */
async function ouvrirDirecteur(env, email, fiche, code) {
  const attendu = fiche.etablissement.directeur;
  if (!attendu) return { statut: 409, erreur: "sans_code", message: "Aucun code directeur n’est encore choisi. Le directeur le choisit sur numeduc.fr, page « Mon compte »." };
  const db = env.BUDGET, fenetre = Math.floor(Date.now() / FENETRE_MS);
  if (!db) return { statut: 503, erreur: "base_absente", message: "L’espace directeur est indisponible pour le moment." };
  await db.prepare("CREATE TABLE IF NOT EXISTS essais_directeur (compte TEXT PRIMARY KEY, fenetre INTEGER NOT NULL, n INTEGER NOT NULL)").run();
  await db.prepare(`INSERT INTO essais_directeur (compte, fenetre, n) VALUES (?1, ?2, 1)
    ON CONFLICT (compte) DO UPDATE SET n = CASE WHEN fenetre = ?2 THEN n + 1 ELSE 1 END, fenetre = ?2`).bind(email, fenetre).run();
  const { n } = await db.prepare("SELECT n FROM essais_directeur WHERE compte = ?").bind(email).first();
  if (n > ESSAIS_DIRECTEUR) return { statut: 429, erreur: "trop", message: "Trop d’essais. Réessayez dans un quart d’heure." };
  if ((await empreinteDirecteur(env.TESTEURS, email, code)) !== attendu) return { statut: 403, erreur: "code_directeur", message: "Ce n’est pas le bon code directeur. Oublié ? Choisissez-en un autre sur numeduc.fr, page « Mon compte »." };
  await db.prepare("DELETE FROM essais_directeur WHERE compte = ?").bind(email).run();
  return null;
}

async function lirePersonnes(kv, email) {
  const cles = [];
  let curseur;
  do {
    const page = await kv.list({ prefix: clePoste(email, ""), cursor: curseur });
    cles.push(...page.keys.map((k) => k.name));
    curseur = page.list_complete ? undefined : page.cursor;
  } while (curseur);
  return (await Promise.all(cles.map((c) => kv.get(c, { type: "json" })))).filter(Boolean);
}

const enregistrer = (kv, email, p) => Promise.all([
  kv.put(clePoste(email, p.id), JSON.stringify(p), { expirationTtl: DUREE_COMPTE }),
  kv.put("code-poste:" + p.code, JSON.stringify({ email, id: p.id }), { expirationTtl: DUREE_COMPTE }),
]);
const effacer = (kv, email, p) => Promise.all([kv.delete("code-poste:" + p.code), kv.delete(clePoste(email, p.id))]);

/** Avec le compte : tous les noms et tous les codes. */
export async function supprimerPostes(kv, email) {
  await Promise.all((await lirePersonnes(kv, email)).map((p) => effacer(kv, email, p)));
}

/** KV peut rendre pendant une minute ce qui vient de changer : les personnes ajoutées et celle retirée sont donc passées ici. */
async function tableau(env, email, etablissement, { ajoutees = [], retiree = "" } = {}) {
  const [lues, credits] = await Promise.all([lirePersonnes(env.TESTEURS, email), creditsDuCompte(env, email)]);
  const toutes = new Map([...lues, ...ajoutees].map((p) => [p.id, p]));
  toutes.delete(retiree);
  const personnes = [...toutes.values()].map((p) => ({ id: p.id, nom: p.nom, code: presenter(p.code), relie: !!p.relie }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true }));
  return {
    abonnement: etablissement.jusqu ? { jusqu: etablissement.jusqu, etat: etatAbonnement(etablissement), delai: DELAI_ABONNEMENT_JOURS } : null,
    adresse: phraseAdresse(etablissement),
    personnes_max: etablissement.personnes || PERSONNES_MAX,
    recharges: env.BUDGET ? (await lireOffres(env.BUDGET)).map((o) => ({ credits: o.credits, prix: o.recharge })) : [],
    nom: etablissement.nom || "", directeur: !!etablissement.directeur, personnes,
    credits: credits && { nom: credits.nom, reste: credits.reste, ...(credits.illimite && { illimite: true }) },
  };
}

/** Un nom par personne ; un nom déjà présent garde son code. */
async function ajouter(kv, email, recus, maximum) {
  const connus = new Set((await lirePersonnes(kv, email)).map((p) => p.nom.toLowerCase()));
  const avant = connus.size, personnes = [];
  for (const brut of recus) {
    const nom = nettoie(brut, 80);
    if (!nom || connus.has(nom.toLowerCase())) continue;
    connus.add(nom.toLowerCase());
    personnes.push({ id: nouvelId(), nom, code: nouveauCode(), cree: new Date().toISOString(), relie: "" });
  }
  if (personnes.length && avant + personnes.length > maximum) return null;
  await Promise.all(personnes.map((p) => enregistrer(kv, email, p)));
  return personnes;
}

/** Relie un ordinateur. Le même refus pour tout code qui ne marche pas, sans dire pourquoi. */
async function activer(request, env, corps) {
  const kv = env.TESTEURS;
  const code = String(corps.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const lu = FORME.test(code) ? await kv.get("code-poste:" + code, { type: "json" }) : null;
  const [fiche, personne] = lu ? await Promise.all([kv.get("utilisateur:" + lu.email, { type: "json" }), kv.get(clePoste(lu.email, lu.id), { type: "json" })]) : [];
  if (!fiche || !fiche.etablissement || !personne) {
    // Seuls les échecs sont comptés : relier 100 ordinateurs d'affilée reste possible.
    return (await tropDeDemandes(env, request, "activation", ECHECS_PAR_HEURE))
      ? json({ erreur: "trop", message: "Trop d’essais depuis cette connexion. Réessayez dans une heure." }, 429)
      : json({ erreur: "code_invalide", message: "Ce code n’est pas reconnu. Vérifiez-le, ou demandez-le au directeur de votre établissement." }, 400);
  }
  const recue = nettoie(corps.adresse, 254).toLowerCase();
  if (!emailValide(recue) || !adresseAdmise(recue, fiche.etablissement)) return json({ erreur: "adresse", message: `Ce code demande ${phraseAdresse(fiche.etablissement)}.` }, 400);
  const adresse = await empreinte(kv, `adresse|${lu.email}|${recue}`);
  if (personne.adresse && personne.adresse !== adresse) return json({ erreur: "autre_adresse", message: "Ce code est déjà utilisé avec une autre adresse. Vérifiez votre adresse, ou demandez un nouveau code à votre directeur." }, 409);
  await enregistrer(kv, lu.email, { ...personne, adresse, relie: new Date().toISOString() });
  // Le compte sert, même si son directeur ne se reconnecte jamais : sa fiche repart pour deux ans.
  await kv.put("utilisateur:" + lu.email, JSON.stringify(fiche), { expirationTtl: DUREE_COMPTE });
  const credits = await creditsDuCompte(env, lu.email);
  const res = json({ connecte: true, email: lu.email, prenom: "", nom: "", inscrit: "", testeur: !!personne.testeur, poste: { nom: personne.nom, etablissement: fiche.etablissement.nom || "", ...(etatAbonnement(fiche.etablissement) === "arret" && { arret: true }) }, credits: credits && { nom: credits.nom, reste: credits.reste, ...(credits.illimite && { illimite: true }) } });
  res.headers.append("Set-Cookie", cookieLocal(env, await fabriquerCookiePoste(kv, lu.email, personne.id)));
  return res;
}

/**
 * Le collègue connecté avec son code devient testeur, pour lui seul : ni le directeur ni les autres codes ne le deviennent.
 * Son code est déjà attaché à son adresse professionnelle, il n'y a donc ni compte à créer ni mail à confirmer.
 */
export async function devenirTesteur(request, env) {
  const kv = env.TESTEURS;
  const corps = await request.json().catch(() => null);
  const poste = await posteReconnu(request, kv);
  if (!poste) return json({ erreur: "non_connecte", message: "Entrez d’abord le code de votre établissement." }, 401);
  if (!corps || corps.accord !== true) return json({ erreur: "accord", message: "Cochez la case pour devenir testeur." }, 400);
  const personne = await kv.get(clePoste(poste.compte, poste.id), { type: "json" });
  if (!personne) return json({ erreur: "non_connecte", message: "Ce code a été retiré par votre établissement." }, 401);
  if (!personne.testeur) await enregistrer(kv, poste.compte, { ...personne, testeur: new Date().toISOString() });
  return json({ testeur: true });
}

export async function handlePostes(request, env, action) {
  const kv = env.TESTEURS;
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  let corps = {};
  if (request.method === "POST") {
    try { corps = await request.json(); } catch { corps = null; }
    if (!corps || typeof corps !== "object") return json({ erreur: "json" }, 400);
  }
  if (action === "/activation") return request.method === "POST" ? activer(request, env, corps) : json({ erreur: "methode" }, 405);

  // La suite est réservée au responsable : connecté au compte (compteReconnu refuse un poste), ou avec son code directeur.
  const titulaire = await compteReconnu(request, kv);
  const poste = titulaire ? null : await posteReconnu(request, kv);
  const recu = request.headers.get("X-NumEduc-Directeur") || "";
  const email = titulaire || (poste && recu ? poste.compte : "");
  if (!email) return json({ erreur: "non_connecte" }, 401);
  const fiche = await kv.get("utilisateur:" + email, { type: "json" });
  if (!fiche || !fiche.etablissement) return json({ erreur: "pas_etablissement" }, 403);
  if (!titulaire) {
    // Encodé par le logiciel : un en-tête n'accepte pas les accents.
    let code = "";
    try { code = decodeURIComponent(recu); } catch { /* refusé ci-dessous */ }
    const refus = await ouvrirDirecteur(env, email, fiche, code);
    if (refus) return json({ erreur: refus.erreur, message: refus.message }, refus.statut);
  }
  const change = {};
  if (request.method === "POST") {
    if (action === "/postes/ajouter") {
      if (!Array.isArray(corps.noms) || corps.noms.length > AJOUTS_MAX) return json({ erreur: "noms", message: `Ajoutez ${AJOUTS_MAX} noms à la fois au maximum.` }, 400);
      const maximum = fiche.etablissement.personnes || PERSONNES_MAX;
      const ajoutees = await ajouter(kv, email, corps.noms, maximum);
      if (!ajoutees) return json({ erreur: "complet", message: `Votre formule permet ${maximum} codes. Retirez-en, ou écrivez-nous pour changer de formule.` }, 409);
      change.ajoutees = ajoutees;
    } else if (action === "/postes/directeur") {
      // Choisi depuis le compte seulement : c'est lui qui prouve que la personne est le responsable.
      if (!titulaire) return json({ erreur: "non_connecte" }, 401);
      const choisi = String(corps.code || "").trim();
      if (choisi.length < DIRECTEUR_MIN || choisi.length > 100) return json({ erreur: "code_court" }, 400);
      fiche.etablissement.directeur = await empreinteDirecteur(kv, email, choisi);
      await kv.put("utilisateur:" + email, JSON.stringify(fiche), { expirationTtl: DUREE_COMPTE });
    } else if (action === "/postes/nom") {
      // Nom de l'établissement, affiché discrètement dans le logiciel des ordinateurs reliés ; vide : rien d'affiché.
      fiche.etablissement.nom = nettoie(corps.nom, 80);
      await kv.put("utilisateur:" + email, JSON.stringify(fiche), { expirationTtl: DUREE_COMPTE });
    } else if (action === "/postes/retirer") {
      if (!/^[0-9a-f]{16}$/.test(corps.id || "")) return json({ erreur: "id" }, 400);
      const personne = await kv.get(clePoste(email, corps.id), { type: "json" });
      if (personne) await effacer(kv, email, personne);
      change.retiree = corps.id;
    } else return json({ erreur: "inconnu" }, 404);
  } else if (request.method !== "GET" || action !== "/postes") return json({ erreur: "methode" }, 405);
  return json(await tableau(env, email, fiche.etablissement, change));
}
