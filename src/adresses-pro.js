// Adresses e-mail qui peuvent utiliser les codes d'un compte établissement (src/postes.js).
//
// Réglées pour chaque établissement dans /admin/utilisateurs : etablissement.adresses, une liste de fins d'adresse
// (« apf.asso.fr », sous-domaines compris) où « education » vaut pour toutes les académies. Sans réglage : l'Éducation
// nationale seulement. Toute autre adresse est refusée (Arnaud, 28/12/2026). L'adresse n'est pas vérifiée par un mail :
// c'est le code, personnel, qui protège les crédits.
export const EDUCATION = "education";
// ac-lyon.fr, ac-nancy-metz.fr, ac-noumea.nc, ac-polynesie.pf, ac-wf.wf… et le ministère.
const ACADEMIES = /(?:^|\.)(?:ac-[a-z]+(?:-[a-z]+)*\.(?:fr|nc|pf|wf)|education\.gouv\.fr)$/;
const FIN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

/** Liste reçue de l'admin, « @ » compris ou non ; null si elle est vide ou si une fin d'adresse n'en est pas une. */
export function validerFins(liste) {
  if (!Array.isArray(liste) || liste.length > 20) return null;
  const fins = [...new Set(liste.map((f) => String(f).trim().toLowerCase().replace(/^@/, "")).filter(Boolean))];
  return fins.length && fins.every((f) => f === EDUCATION || (f.length <= 100 && FIN.test(f))) ? fins : null;
}

const finsDe = (etablissement) => (etablissement.adresses && etablissement.adresses.length ? etablissement.adresses : [EDUCATION]);

export function adresseAdmise(adresse, etablissement) {
  const d = adresse.slice(adresse.lastIndexOf("@") + 1);
  return finsDe(etablissement).some((f) => (f === EDUCATION ? ACADEMIES.test(d) : d === f || d.endsWith("." + f)));
}

/** « votre adresse de l’Éducation nationale ou votre adresse @apf.asso.fr » */
export const phraseAdresse = (etablissement) =>
  finsDe(etablissement).map((f) => (f === EDUCATION ? "votre adresse de l’Éducation nationale" : "votre adresse @" + f)).join(" ou ");
