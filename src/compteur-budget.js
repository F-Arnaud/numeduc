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
// FluxEduc compte une fiche entière (« fluxeduc-generation ») : ses exercices passent par ExoEduc
// avec COMPTER_GENERATION = "non" et leurs jetons vont à la clé fluxeduc-web.
export async function compterGeneration(env, modele = "exoeduc-generation") {
  if (env && env.COMPTER_GENERATION === "non") return;
  await ecrire(env, modele, 1, 0, 0, 0);
}

// Photo lue par Scan Manuscrit pour une autre appli (FluxEduc) : une page d'OCR, sans jetons
// (le service de lecture ne renvoie pas sa consommation).
export async function compterPhoto(env, modele = "mistral-ocr-4-1") {
  await ecrire(env, modele, 0, 0, 0, 1);
}

export async function compterMistral(env, modeleDemande, reponse) {
  if (!reponse || typeof reponse !== "object") return;
  const usage = reponse.usage || {};
  const pages = reponse.usage_info ? reponse.usage_info.pages_processed || 0 : 0;
  // Génération en cours d'un compte (src/credits.js) : même consommation, notée aussi pour son coût par compte.
  if (env && env.GENERATION) env.GENERATION.noter("mistral", modeleDemande || reponse.model || "inconnu", usage.prompt_tokens, usage.completion_tokens, pages);
  await ecrire(env, String(modeleDemande || reponse.model || "inconnu"), 0, usage.prompt_tokens, usage.completion_tokens, pages);
}

async function ecrire(env, modeleBrut, requetes, entree, sortie, unites = 0) {
  const base = env && env.CONSO;
  const cle = String((env && env.COMPTEUR_CLE) || "").slice(0, 80);
  if (!base || !cle) return;
  const n = (v) => Math.max(0, Math.round(Number(v) || 0));
  const modele = String(modeleBrut).slice(0, 80);
  try {
    await base
      .prepare(
        `INSERT INTO conso (jour, source, projet, modele, requetes, tokens_entree, tokens_sortie, unites, maj)
         VALUES (?, 'mistral', ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (jour, source, projet, modele) DO UPDATE SET requetes = requetes + excluded.requetes,
           tokens_entree = tokens_entree + excluded.tokens_entree, tokens_sortie = tokens_sortie + excluded.tokens_sortie,
           unites = unites + excluded.unites, maj = excluded.maj`,
      )
      .bind(jourParis(), cle, modele, requetes, n(entree), n(sortie), n(unites), new Date().toISOString())
      .run();
  } catch (e) {
    console.warn("compteur_budget", String(e));
  }
}
