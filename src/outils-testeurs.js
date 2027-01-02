// EViC-Adapt et BCN, outils d'évaluation en développement : réservés aux testeurs (Arnaud, 02/01/2027).
// Entrent aussi, comme pour toute application réservée : l'administrateur, les participants à une formation et les
// comptes établissement (verifierAcces). Les autres sont envoyés vers « Devenir testeur ».
import { verifierAcces } from "./acces-testeurs.js";

export const estOutilTesteur = (pathname) => /^\/(evic-adapt|bcn)-app(\/|$)/.test(pathname);

/** null si l'accès est permis, sinon la réponse à renvoyer. */
export const verifierOutil = (request, env) => verifierAcces(request, { TESTEURS: env.TESTEURS, ACCES: "testeurs" });
