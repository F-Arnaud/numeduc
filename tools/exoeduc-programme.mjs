// Recopie le référentiel d'ExoEduc (shared/programme) dans src/exoeduc/programme.json pour /api/exoeduc.
// Usage : node tools/exoeduc-programme.mjs <chemin du dépôt ExoEduc, après npm ci>
// À relancer chaque fois que le référentiel change dans ExoEduc.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const depot = resolve(process.argv[2] || "../ExoEduc");
// esbuild : celui du dépôt ExoEduc s'il y en a un, sinon `npm i --no-save esbuild` ici.
const require_ = (p) => { try { return createRequire(resolve(p, "package.json"))("esbuild"); } catch { return null; } };
const esbuild = require_(depot) || require_(process.cwd());
if (!esbuild) throw new Error("esbuild introuvable : lancer « npm i --no-save esbuild » puis recommencer.");
const { outputFiles } = await esbuild.build({
  entryPoints: [resolve(depot, "shared/programme/index.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const url = "data:text/javascript;base64," + Buffer.from(outputFiles[0].text).toString("base64");
const { PROGRAMME, RETIREES, DOMAINES, LIBELLE_MATIERE } = await import(url);

const domaines = Object.fromEntries(DOMAINES.map((d) => [d.id, d.libelle]));
// « retiree » : la compétence n'est plus proposée, mais une fiche déjà enregistrée peut encore la demander.
const competences = Object.fromEntries(
  PROGRAMME.map((c) => [c.id, { matiere: c.matiere, niveau: c.niveau, domaine: domaines[c.domaineId] || "", titre: c.titre, description: c.description, notions: c.notions, ...(RETIREES.has(c.id) && { retiree: true }) }]),
);
const sortie = resolve(dirname(fileURLToPath(import.meta.url)), "../src/exoeduc/programme.json");
writeFileSync(sortie, JSON.stringify({ matieres: LIBELLE_MATIERE, competences }) + "\n");
console.log(`${Object.keys(competences).length} compétences écrites dans ${sortie}`);
