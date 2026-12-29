// GET /api/annuaire?siret=… : nom et adresse d'un établissement, lus dans l'annuaire public des entreprises
// (recherche-entreprises.api.gouv.fr, sans clé). Sert à remplir le formulaire du compte établissement ; tout y reste modifiable.
// La demande part du serveur : l'annuaire ne reçoit que le SIRET, rien sur la personne. Réservé aux personnes connectées.
import { compteReconnu } from "./acces-testeurs.js";
import { siretValide } from "./acheteur.js";
import { json, memeOrigine } from "./testeurs.js";

const ANNUAIRE = "https://recherche-entreprises.api.gouv.fr/search";

/** { trouve: false }, ou { trouve, ferme, nom, adresse, complement, cp, ville, uai, finess } (uai et finess : seulement s'il n'y en a qu'un). */
export function lireFiche(reponse, siret) {
  for (const r of reponse.results || []) {
    const siege = r.siege && r.siege.siret === siret ? r.siege : null;
    const e = (r.matching_etablissements || []).find((x) => x.siret === siret) || siege;
    // Certains établissements ont demandé que leurs informations ne soient pas diffusées.
    if (!e || r.statut_diffusion !== "O" || (e.statut_diffusion_etablissement || "O") !== "O") continue;
    const [, voie, cp, ville] = /^(.*)\b(\d{5}) (.+)$/.exec(e.adresse || "") || ["", "", "", ""];
    const complement = (siege && siege.complement_adresse) || "";
    const separe = complement && voie.startsWith(complement + " ") ? complement : "";
    const societe = r.nom_raison_sociale || r.nom_complet || "";
    const seul = (liste) => (liste && liste.length === 1 ? liste[0] : "");
    return {
      trouve: true, ferme: e.etat_administratif === "F",
      // Une école publique dépend de sa commune : son propre nom est l'enseigne.
      nom: siege ? societe : (e.liste_enseignes && e.liste_enseignes[0]) || societe,
      adresse: voie.slice(separe.length).trim(), complement: separe, cp, ville,
      uai: seul(e.liste_uai), finess: seul(e.liste_finess),
    };
  }
  return { trouve: false };
}

export async function handleAnnuaire(request, env, url) {
  if (request.method !== "GET") return json({ erreur: "methode" }, 405);
  if (!memeOrigine(request)) return json({ erreur: "origine" }, 403);
  if (!(await compteReconnu(request, env.TESTEURS))) return json({ erreur: "non_connecte" }, 401);
  const siret = (url.searchParams.get("siret") || "").replace(/\s/g, "");
  if (!siretValide(siret)) return json({ erreur: "siret" }, 400);
  try {
    const r = await fetch(`${ANNUAIRE}?q=${siret}&per_page=1`, { signal: AbortSignal.timeout(5000), cf: { cacheTtl: 3600 } });
    if (!r.ok) throw new Error(String(r.status));
    return json(lireFiche(await r.json(), siret));
  } catch (e) {
    console.error("annuaire des entreprises", String(e));
    return json({ erreur: "indisponible" }, 502);
  }
}
