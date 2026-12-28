// Adresses e-mail qui peuvent utiliser les codes d'un compte établissement (src/postes.js).
//
// Réglées pour chaque établissement dans /admin/utilisateurs : etablissement.adresses, une liste de fins d'adresse
// (« apf.asso.fr », sous-domaines compris) où « education » vaut pour toutes les académies. Liste vide : toute adresse
// professionnelle. L'adresse n'est pas vérifiée par un mail : c'est le code, personnel, qui protège les crédits.
import { adresseJetable } from "./adresses-jetables.js";

export const EDUCATION = "education";
// ac-lyon.fr, ac-nancy-metz.fr, ac-noumea.nc, ac-polynesie.pf, ac-wf.wf… et le ministère.
const ACADEMIES = /(?:^|\.)(?:ac-[a-z]+(?:-[a-z]+)*\.(?:fr|nc|pf|wf)|education\.gouv\.fr)$/;
// Messageries personnelles les plus courantes.
const PERSONNELLES = /^(?:(?:gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|icloud|me|mac|aol|gmx|proton|protonmail|mail)\.(?:com|fr|net|me|ch|be|co\.uk)|(?:orange|wanadoo|free|sfr|neuf|bbox|numericable|noos|aliceadsl|libertysurf|voila|club-internet|dbmail)\.(?:fr|com)|laposte\.net|cegetel\.net|pm\.me)$/;
const FIN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;
const domaine = (email) => email.slice(email.lastIndexOf("@") + 1);

/** Liste reçue de l'admin, « @ » compris ou non ; null si une fin d'adresse n'en est pas une. */
export function validerFins(liste) {
  if (!Array.isArray(liste) || liste.length > 20) return null;
  const fins = [...new Set(liste.map((f) => String(f).trim().toLowerCase().replace(/^@/, "")).filter(Boolean))];
  return fins.every((f) => f === EDUCATION || (f.length <= 100 && FIN.test(f))) ? fins : null;
}

export function adresseAdmise(adresse, fins, compte) {
  const d = domaine(adresse);
  if (fins && fins.length) return fins.some((f) => (f === EDUCATION ? ACADEMIES.test(d) : d === f || d.endsWith("." + f)));
  // Une petite structure dont le compte est lui-même chez Gmail ou Orange peut y avoir aussi ses collègues.
  return !adresseJetable(adresse) && (!PERSONNELLES.test(d) || d === domaine(compte));
}

/** « votre adresse de l’Éducation nationale ou votre adresse @apf.asso.fr » */
export const phraseAdresse = (fins) =>
  fins && fins.length ? fins.map((f) => (f === EDUCATION ? "votre adresse de l’Éducation nationale" : "votre adresse @" + f)).join(" ou ") : "votre adresse professionnelle";
