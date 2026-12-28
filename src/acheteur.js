// Coordonnées de facturation demandées avant un achat par carte : particulier (court) ou établissement (détaillé).
import { nettoie } from "./testeurs.js";

const CHAMPS = {
  particulier: { nom: 100, adresse: 150, complement: 150, cp: 12, ville: 100 },
  etablissement: { genre: 20, nom: 150, directeur: 100, attention: 100, adresse: 150, complement: 150, cp: 12, ville: 100, siret: 20, tva: 20, service: 100, engagement: 50, reference: 50, uai: 12, finess: 14 },
};
const OBLIGATOIRES = { particulier: ["nom"], etablissement: ["genre", "nom", "siret", "directeur", "adresse", "cp", "ville"] };
export const GENRES = { scolaire: "Établissement scolaire", medicosocial: "Établissement médico-social" };
const LIBELLES = { genre: "le type d’établissement", nom: "le nom", directeur: "le nom de la directrice ou du directeur", adresse: "l’adresse", cp: "le code postal", ville: "la ville", siret: "le SIRET" };

/** 14 chiffres avec la clé de contrôle ; les bureaux de La Poste suivent une autre règle. */
export function siretValide(s) {
  if (!/^\d{14}$/.test(s)) return false;
  const chiffres = [...s].map(Number);
  if (s.startsWith("356000000")) return chiffres.reduce((a, b) => a + b) % 5 === 0 || cle(chiffres);
  return cle(chiffres);
}
const cle = (chiffres) => chiffres.reduce((total, c, i) => { const v = i % 2 ? c : c * 2; return total + (v > 9 ? v - 9 : v); }, 0) % 10 === 0;

/** { acheteur } nettoyé, ou { champ, message } pour le premier champ à corriger. */
export function lireAcheteur(recu) {
  const type = recu && Object.hasOwn(CHAMPS, recu.type) ? recu.type : "";
  if (!type) return { champ: "type", message: "Indiquez si l’achat est pour vous ou pour un établissement." };
  const acheteur = { type };
  for (const [c, max] of Object.entries(CHAMPS[type])) {
    const v = nettoie(recu[c], max);
    if (v) acheteur[c] = v;
  }
  if (acheteur.siret) acheteur.siret = acheteur.siret.replace(/[\s.]/g, "");
  if (acheteur.tva) acheteur.tva = acheteur.tva.replace(/[\s.]/g, "").toUpperCase();
  if (acheteur.genre && !Object.hasOwn(GENRES, acheteur.genre)) delete acheteur.genre;
  // UAI : écoles, collèges, lycées. FINESS : établissements médico-sociaux. Facultatifs.
  if (acheteur.genre !== "scolaire") delete acheteur.uai;
  if (acheteur.genre !== "medicosocial") delete acheteur.finess;
  if (acheteur.uai) acheteur.uai = acheteur.uai.replace(/[\s.]/g, "").toUpperCase();
  if (acheteur.finess) acheteur.finess = acheteur.finess.replace(/[\s.]/g, "").toUpperCase();
  const manque = OBLIGATOIRES[type].find((c) => !acheteur[c]);
  if (manque) return { champ: manque, message: `Indiquez ${LIBELLES[manque]}.` };
  if (type === "etablissement" && !siretValide(acheteur.siret)) return { champ: "siret", message: "Ce SIRET n’est pas valable : il a 14 chiffres. Vérifiez-le auprès de votre secrétariat." };
  if (acheteur.tva && !/^[A-Z]{2}[A-Z0-9]{2,13}$/.test(acheteur.tva)) return { champ: "tva", message: "Ce numéro de TVA n’est pas valable. Laissez le champ vide si l’établissement n’en a pas." };
  if (acheteur.uai && !/^\d{7}[A-Z]$/.test(acheteur.uai)) return { champ: "uai", message: "Ce numéro UAI n’est pas valable : il a 7 chiffres puis une lettre. Laissez le champ vide si vous ne le connaissez pas." };
  if (acheteur.finess && !/^\d[0-9A-B]\d{7}$/.test(acheteur.finess)) return { champ: "finess", message: "Ce numéro FINESS n’est pas valable : il a 9 caractères. Laissez le champ vide si vous ne le connaissez pas." };
  if (type === "particulier" && (acheteur.adresse || acheteur.cp || acheteur.ville)) {
    const reste = ["adresse", "cp", "ville"].find((c) => !acheteur[c]);
    if (reste) return { champ: reste, message: `Complétez l’adresse : il manque ${LIBELLES[reste]}. Ou laissez l’adresse vide.` };
  }
  return { acheteur };
}
