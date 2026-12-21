// Compteur de consommation Mistral d'ExoEduc servi par ce Worker (numeduc.fr/api/exoeduc et test.numeduc.fr),
// pour le tableau de bord Budget (/admin/budget).
//
// Après chaque réponse réussie de Mistral, ajoute ses jetons à la ligne du jour de la table « conso »
// de la base D1 de production « numeduc-budget » (binding CONSO), sous la clé COMPTEUR_CLE.
// La préversion écrit aussi dans la base de production : ses générations sont réelles et payées.
// Sans binding CONSO ou sans clé, ne fait rien. Une erreur d'écriture ne bloque jamais l'appli.
// Même principe que le compteur d'ExoEduc, de TextEduc et de PictoEduc ; table décrite dans src/budget.js.

function jourParis() {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

// Une génération d'exercice fait plusieurs appels (rédaction, relecture, parfois un 2e essai) :
// chaque appel ajoute ses jetons sans compter de requête (requetes = 0), et la génération réussie
// est comptée une seule fois par compterGeneration (ligne « exoeduc-generation », sans jetons).
export async function compterGeneration(env) {
  await ecrire(env, "exoeduc-generation", 1, 0, 0);
}

export async function compterMistral(env, modeleDemande, reponse) {
  if (!reponse || typeof reponse !== "object") return;
  const usage = reponse.usage || {};
  await ecrire(env, String(modeleDemande || reponse.model || "inconnu"), 0, usage.prompt_tokens, usage.completion_tokens);
}

async function ecrire(env, modeleBrut, requetes, entree, sortie) {
  const base = env && env.CONSO;
  const cle = String((env && env.COMPTEUR_CLE) || "").slice(0, 80);
  if (!base || !cle) return;
  const n = (v) => Math.max(0, Math.round(Number(v) || 0));
  const modele = String(modeleBrut).slice(0, 80);
  try {
    await base
      .prepare(
        `INSERT INTO conso (jour, source, projet, modele, requetes, tokens_entree, tokens_sortie, unites, maj)
         VALUES (?, 'mistral', ?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT (jour, source, projet, modele) DO UPDATE SET requetes = requetes + excluded.requetes,
           tokens_entree = tokens_entree + excluded.tokens_entree, tokens_sortie = tokens_sortie + excluded.tokens_sortie,
           maj = excluded.maj`,
      )
      .bind(jourParis(), cle, modele, requetes, n(entree), n(sortie), new Date().toISOString())
      .run();
  } catch (e) {
    console.warn("compteur_budget", String(e));
  }
}
