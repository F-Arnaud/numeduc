import { totalGenerations } from "./total-generations.js";

// Compteur public de l'accueil et de la page Applications : GET /api/generations -> { total, depuis }.
//
// Simple copie du total de l'espace admin (décision d'Arnaud, 23/12/2026) : aucun calcul ici, la règle de comptage
// et les créations d'avant les compteurs sont dans src/total-generations.js.
// Seuls ce nombre et la date de début sont publics : ni détail par appli, ni jetons, ni coût.

// La base est lue au plus une fois toutes les 15 secondes par instance du Worker, quel que soit le nombre de visiteurs.
const DUREE = 15000;
let memoire = null;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff" },
  });
}

export async function handleGenerations(request, env) {
  if (request.method !== "GET") return json({ erreur: "methode" }, 405);
  if (!env.CONSO) return json({ erreur: "indisponible" }, 503);
  if (memoire && Date.now() - memoire.ts < DUREE) return json(memoire.corps);
  try {
    const { total, depuis } = await totalGenerations(env);
    memoire = { corps: { total, depuis }, ts: Date.now() };
    return json(memoire.corps);
  } catch (e) {
    console.warn("generations", String(e));
    return json({ erreur: "indisponible" }, 503);
  }
}
