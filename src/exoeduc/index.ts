/**
 * ExoEduc : POST /api/exoeduc, générateur d'exercices adaptés (Mistral).
 *
 * Entrée : DemandeGeneration (F-Arnaud/ExoEduc, shared/exercice.ts), en JSON. Le notionId est cherché
 *   dans le référentiel recopié (programme.json) : titre, description et notions vont dans le prompt.
 *   Identifiant inconnu : 400 (recopier le référentiel avec tools/exoeduc-programme.mjs s'il a changé).
 * Fiabilité : contrôles déterministes (controle.ts), puis relecture par un second appel Mistral qui
 *   résout les items sans voir les réponses (relecture.ts) ; les items en désaccord sont remplacés une
 *   fois, et ceux qui restent douteux sont retirés.
 * Sortie : ReponseGeneration, soit { exercice } (format vérifié comme shared/valider.ts),
 *   avec { relecture } (complete: false si des items n'ont pas pu être relus),
 *   soit { erreur } avec un code HTTP adapté.
 *
 * Secret Cloudflare : MISTRAL_API_KEY (le même que Scan Manuscrit).
 * Limite : EXOEDUC_PAR_JOUR générations par jour et par connexion (empreinte de l'adresse IP
 * dans le KV BIBLIO, effacée après 2 jours). Rien d'autre n'est stocké.
 */
import { MistralError, postMistral } from "../scan-manuscrit/mistral/client";
import { logInfo, logWarn } from "../scan-manuscrit/util/log";
import { compterGeneration, compterMistral } from "../compteur-budget.js";
import { ouvrirGeneration } from "../credits.js";
import {
  ADAPTATIONS_PAR_DEFAUT,
  EN_COUPLES,
  MATIERES,
  TYPES_EXERCICE,
  VERSION_FORMAT,
  estObjet,
  estTexte,
  infoNiveau,
  trouverCompetence,
  verifItem,
  type TypeExercice,
} from "./format";
import { controlerItem, depuisCouples, doublonDeDate, nettoyerExercice } from "./controle";
import { type DemandeValide, type LeconSuivie, type OrientationValide, promptCorrection, promptDemande, promptRemplacement, promptSysteme } from "./prompts";
import { itemsJuges, messagesRelecture, problemes } from "./relecture";

interface Env {
  MISTRAL_API_KEY?: string;
  EXOEDUC_PAR_JOUR?: string;
  EXOEDUC_MODELE?: string;
  EXOEDUC_RELECTEUR?: string;
  /** "oui" sur la préversion : les messages d'erreur donnent le détail, pour les essais. */
  APERCU?: string;
  BIBLIO?: KVNamespace;
  /** Tableau de bord Budget : base D1 de production et clé du compteur (src/compteur-budget.js). */
  CONSO?: D1Database;
  COMPTEUR_CLE?: string;
  /** "non" quand FluxEduc appelle ExoEduc : la fiche entière est comptée par FluxEduc. */
  COMPTER_GENERATION?: string;
  /** Génération en cours, comptée dans les crédits du compte (src/credits.js) ; celle de la fiche pour FluxEduc. */
  GENERATION?: { noter(source: string, modele: string, entree?: number, sortie?: number, unites?: number): void };
}

const MAX_BODY = 16 * 1024;
const PAR_JOUR_DEFAUT = 40;
const MODELE_DEFAUT = "mistral-medium-latest";
const RELECTEUR_DEFAUT = "mistral-large-latest";
export const NB_ITEMS_MAX = 15;
const TIMEOUT_MS = 60_000;
const JETONS_REDACTION = 6000;
/**
 * Relecture : le relecteur (Mistral Large) réfléchit par écrit avant de répondre, et sa réflexion compte dans
 * max_tokens. Avec 6 000 jetons, la réponse était coupée avant d'arriver (mesuré le 22/12/2026).
 * 12 000 jetons prennent environ 100 s : au-delà, la connexion à Mistral pourrait être coupée avant la réponse.
 * S'il faut plus de place, relire() partage les items en deux.
 */
const JETONS_RELECTURE = 12_000;
const TIMEOUT_RELECTURE_MS = 200_000;
/** Au-delà, les items sont relus en deux moitiés dès le premier essai. */
const ITEMS_PAR_RELECTURE = 8;
/** Durée totale d'une génération : le navigateur perd la connexion après 400 s sans réponse. */
const DUREE_MAX_MS = 370_000;
/** Temps qu'il faut garder pour réécrire des items (deux essais au plus). */
const DUREE_REMPLACEMENT_MS = 125_000;

type Objet = Record<string, unknown>;

function json(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
const erreur = (status: number, message: string) => json(status, { erreur: message });

async function empreinte(texte: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function quotaDepasse(request: Request, env: Env): Promise<boolean> {
  if (!env.BIBLIO) return false;
  const max = Number(env.EXOEDUC_PAR_JOUR) > 0 ? Number(env.EXOEDUC_PAR_JOUR) : PAR_JOUR_DEFAUT;
  const jour = new Date().toISOString().slice(0, 10);
  const ip = request.headers.get("CF-Connecting-IP") || "inconnue";
  const cle = `exoeduc:${jour}:${await empreinte(jour + ip)}`;
  const n = Number(await env.BIBLIO.get(cle)) || 0;
  if (n >= max) return true;
  await env.BIBLIO.put(cle, String(n + 1), { expirationTtl: 2 * 24 * 3600 });
  return false;
}

const texteCourt = (v: unknown, max: number) =>
  estTexte(v) ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : undefined;

/** Leçon choisie dans l'app : titre et manuel obligatoires, lien https seulement. Absente si mal formée. */
function lireLecon(v: unknown): LeconSuivie | undefined {
  if (!estObjet(v)) return undefined;
  const titre = texteCourt(v.titre, 200);
  const manuel = texteCourt(v.manuel, 120);
  if (!titre || !manuel) return undefined;
  const source = texteCourt(v.source, 60);
  const url = typeof v.url === "string" && /^https:\/\/[^\s"<>]{3,300}$/.test(v.url) ? v.url : undefined;
  return { titre, manuel, ...(source ? { source } : {}), ...(url ? { url } : {}) };
}

/**
 * Lignes de l'extrait, numérotées ensuite L1, L2… dans le prompt et sur la fiche. Une ligne trop longue
 * (un paragraphe collé d'un bloc) est coupée entre deux phrases, pour que le corrigé cite une ligne précise.
 */
export function decouperExtrait(extrait: string, max = 40): string[] {
  const lignes: string[] = [];
  for (const brute of extrait.replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").split(/\r?\n/)) {
    const l = brute.replace(/\s+/g, " ").trim();
    if (!l) continue;
    if (l.length <= 180) {
      lignes.push(l);
      continue;
    }
    let courante = "";
    for (const phrase of l.split(/(?<=[.!?;:»])\s+/)) {
      if (courante && (courante + " " + phrase).length > 160) {
        lignes.push(courante);
        courante = phrase;
      } else courante = courante ? `${courante} ${phrase}` : phrase;
    }
    if (courante) lignes.push(courante);
  }
  return lignes.slice(0, max);
}

/** Orientation donnée par l'enseignant (thème précis, document, extrait), bornée. Absente si vide. */
export function lireOrientation(v: unknown): OrientationValide | undefined {
  if (!estObjet(v)) return undefined;
  const o: OrientationValide = {
    texte: texteCourt(v.texte, 300),
    sujet: texteCourt(v.sujet, 100),
    periodeLieu: texteCourt(v.periodeLieu, 100),
    document: texteCourt(v.document, 150),
    lignes: estTexte(v.extrait) ? decouperExtrait(v.extrait.slice(0, 1500)) : undefined,
  };
  // L'extrait (seule source permise) l'emporte sur les faits à compléter.
  if (!o.lignes?.length) {
    delete o.lignes;
    if (estTexte(v.faits)) o.faits = decouperExtrait(v.faits.slice(0, 3000), 60).map((l) => l.replace(/^[•*-]\s*/, ""));
  }
  for (const k of Object.keys(o) as (keyof OrientationValide)[]) if (o[k] === undefined) delete o[k];
  return Object.keys(o).length ? o : undefined;
}

/** Vérifie la demande ; renvoie un message d'erreur ou la demande prête pour les prompts. */
export function lireDemande(c: unknown): DemandeValide | string {
  if (!estObjet(c)) return "Demande illisible.";
  const niv = infoNiveau(c.niveau);
  if (!niv) return "Niveau inconnu (du CP à la Terminale).";
  if (typeof c.matiere !== "string" || !(c.matiere in MATIERES)) return "Matière inconnue.";
  if (typeof c.notionId !== "string" || !/^[a-z0-9][a-z0-9_-]{1,79}$/i.test(c.notionId)) return "Notion manquante ou invalide.";
  const competence = trouverCompetence(c.notionId);
  if (!competence) return "Cette compétence n'est pas encore connue du générateur.";
  if (competence.matiere !== c.matiere) return "Cette compétence n'appartient pas à la matière choisie.";
  if (!TYPES_EXERCICE.includes(c.type as TypeExercice)) return "Type d'exercice inconnu.";
  const nb = Number(c.nbItems);
  if (!Number.isInteger(nb) || nb < 1 || nb > NB_ITEMS_MAX) return `Nombre d'items entre 1 et ${NB_ITEMS_MAX}.`;
  const diff = c.difficulte === undefined ? 2 : Number(c.difficulte);
  if (diff !== 1 && diff !== 2 && diff !== 3) return "Difficulté entre 1 et 3.";
  const adapt = estObjet(c.adaptations) ? c.adaptations : {};
  const choixMax = Number.isInteger(adapt.choixMax) && (adapt.choixMax as number) >= 2 ? Math.min(adapt.choixMax as number, 6) : 4;
  return {
    niveau: c.niveau as string,
    libelleNiveau: niv.libelle,
    etape: niv.etape,
    age: niv.age,
    matiere: c.matiere,
    notionId: c.notionId,
    competence,
    type: c.type as TypeExercice,
    ...(c.type === "association" && c.variante === "dates" ? { variante: "dates" as const } : {}),
    nbItems: nb,
    theme: texteCourt(c.theme, 200),
    lecon: lireLecon(c.lecon),
    difficulte: diff,
    choixMax,
    orientation: lireOrientation(c.orientation),
    consignesCourtes: adapt.consignesCourtes === true,
  };
}

function extraireJson(brut: string): unknown {
  let t = brut.trim();
  if (t.startsWith("```")) t = t.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const debut = t.indexOf("{");
  const fin = t.lastIndexOf("}");
  if (debut < 0 || fin <= debut) throw new Error("pas de JSON");
  return JSON.parse(t.slice(debut, fin + 1));
}

/**
 * Vérifie la réponse du modèle et la complète en exercice au format ExoEduc.
 * Niveau, matière, type et identifiant de notion viennent de la demande, pas du modèle.
 */
export function construireExercice(brut: unknown, d: DemandeValide, adaptations: Objet): { exercice: Objet } | { erreurs: string[] } {
  const erreurs: string[] = [];
  const data = nettoyerExercice(brut);
  if (!estObjet(data)) return { erreurs: ["la réponse n'est pas un objet"] };
  if (!estTexte(data.titre)) erreurs.push("titre manquant");
  const notion = estObjet(data.notion) ? data.notion : {};
  const libelle = d.competence?.titre ?? (estTexte(notion.libelle) ? notion.libelle : undefined);
  if (!libelle) erreurs.push("notion.libelle manquant");
  if (!estObjet(data.consigne) || !estTexte(data.consigne.texte)) erreurs.push("consigne.texte manquant");
  const items = (Array.isArray(data.items) ? data.items : []).map((it) =>
    EN_COUPLES.includes(d.type) && estObjet(it) ? depuisCouples(it, Math.random, d.type !== "association") : it,
  );
  if (items.length === 0) erreurs.push("aucun item");
  else if (items.length < (d.variante === "dates" ? Math.min(2, d.nbItems) : d.nbItems)) erreurs.push(`${d.nbItems} items attendus, ${items.length} reçus`);
  items.slice(0, d.nbItems).forEach((it, i) => {
    const pb = estObjet(it) ? verifItem[d.type](it) ?? controlerItem(d.type, it) : "pas un objet";
    if (pb) erreurs.push(`item ${i + 1} : ${pb}`);
  });
  if (!erreurs.length && d.variante === "dates") {
    const couples = items.slice(0, d.nbItems) as Objet[];
    couples.forEach((it, i) => {
      const pb = (it.paires as unknown[]).length !== 1 ? "un seul couple [date, événement] par item" : null;
      if (pb) erreurs.push(`item ${i + 1} : ${pb}`);
    });
    if (!erreurs.length)
      couples.forEach((_it, i) => {
        const pb = doublonDeDate(couples, i);
        if (pb) erreurs.push(`item ${i + 1} : ${pb}`);
      });
  }
  if (!erreurs.length && d.type === "vrai_faux" && d.nbItems >= 4) {
    const vrais = (items.slice(0, d.nbItems) as Objet[]).filter((it) => it.reponse === true).length;
    const minimum = Math.floor(d.nbItems / 3);
    if (vrais < minimum || d.nbItems - vrais < minimum)
      erreurs.push(`${vrais} affirmations vraies sur ${d.nbItems} : mélange environ moitié vraies, moitié fausses`);
  }
  if (erreurs.length) return { erreurs };

  const consigne = data.consigne as Objet;
  // Types papier : le gras trahirait la réponse (mot à surligner, intrus, choix à entourer).
  const sansGras = (v: unknown): unknown =>
    typeof v === "string" ? v.replace(/\*\*/g, "") : Array.isArray(v) ? v.map(sansGras) : estObjet(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sansGras(x)])) : v;
  const SANS_GRAS: Partial<Record<TypeExercice, string[]>> = { entourer: ["choix"], surligner: ["segments"], barrer_intrus: ["liste"], colorier: ["elements"] };
  const champsSansGras = SANS_GRAS[d.type] ?? [];
  const domaine = d.competence?.domaine || (estTexte(notion.domaine) ? notion.domaine : undefined);
  return {
    exercice: {
      version: VERSION_FORMAT,
      id: crypto.randomUUID(),
      titre: (data.titre as string).trim(),
      niveau: d.niveau,
      matiere: d.matiere,
      type: d.type,
      ...(d.variante ? { variante: d.variante } : {}),
      notion: { id: d.notionId, libelle, ...(domaine ? { domaine } : {}) },
      ...(d.lecon ? { lecon: d.lecon } : {}),
      ...(d.orientation ? { orientation: orientationRendue(d.orientation) } : {}),
      consigne: {
        texte: d.variante === "dates" ? CONSIGNE_DATES : consigne.texte,
        ...(d.variante === "dates" ? { motsCles: ["Relie"] } : Array.isArray(consigne.motsCles) ? { motsCles: consigne.motsCles.filter(estTexte) } : {}),
        // Pas d'exemple résolu (décision d'Arnaud du 18/12 : trop souvent faux) : jamais renvoyé.
      },
      items: (items.slice(0, d.nbItems) as Objet[]).map((it, i) => ({
        ...it,
        ...Object.fromEntries(champsSansGras.map((k) => [k, sansGras(it[k])])),
        id: `i${i + 1}`,
      })),
      adaptations: { ...ADAPTATIONS_PAR_DEFAUT, ...adaptations },
      creeLe: new Date().toISOString(),
      source: "ia",
    },
  };
}

/** Orientation renvoyée dans l'exercice, sans les faits des documents : l'extrait garde le découpage en lignes cité par le corrigé. */
function orientationRendue(o: OrientationValide): Objet {
  const { lignes, faits: _faits, ...reste } = o;
  return { ...reste, ...(lignes?.length ? { extrait: lignes.join("\n") } : {}) };
}

type Message = { role: "system" | "user" | "assistant"; content: string };

/** Texte de la réponse : une chaîne, ou une liste de morceaux dont la réflexion (« thinking ») est ignorée. */
export function texteReponse(contenu: unknown): string {
  if (typeof contenu === "string") return contenu;
  if (!Array.isArray(contenu)) return "";
  return contenu.map((m) => (estObjet(m) && m.type === "text" && typeof m.text === "string" ? m.text : "")).join("");
}

interface OptionsAppel {
  modele?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  retries?: number;
}

async function appelerMistral(messages: Message[], env: Env, options: OptionsAppel = {}): Promise<string> {
  const { modele = env.EXOEDUC_MODELE || MODELE_DEFAUT, temperature = 0.3, maxTokens = JETONS_REDACTION, timeoutMs = TIMEOUT_MS, retries } = options;
  const r = await postMistral(
    "/chat/completions",
    { model: modele, temperature, max_tokens: maxTokens, response_format: { type: "json_object" }, messages },
    env.MISTRAL_API_KEY as string,
    { timeoutMs, retries },
  );
  await compterMistral(env, modele, r);
  const choix = (r as { choices?: { finish_reason?: unknown; message?: { content?: unknown } }[] })?.choices?.[0];
  const contenu = texteReponse(choix?.message?.content);
  if (choix?.finish_reason === "length") logWarn("exoeduc_reponse_coupee", { modele, max: maxTokens });
  if (!contenu.trim()) throw new MistralError("bad_response");
  return contenu;
}

/** Demande au modèle (conversation en cours) et vérifie ; redemande une fois avec la liste des erreurs. */
async function produire(messages: Message[], d: DemandeValide, adaptations: Objet, env: Env): Promise<{ exercice: Objet } | { erreurs: string[] }> {
  let erreurs: string[] = [];
  let data: unknown = null;
  for (let essai = 1; essai <= 2; essai++) {
    const brut = await appelerMistral(messages, env);
    messages.push({ role: "assistant", content: brut.slice(0, 12000) });
    let r: { exercice: Objet } | { erreurs: string[] };
    try {
      data = extraireJson(brut);
      r = construireExercice(data, d, adaptations);
    } catch {
      data = null;
      r = { erreurs: ["JSON illisible"] };
    }
    if ("exercice" in r) return r;
    erreurs = r.erreurs;
    if (essai < 2) messages.push({ role: "user", content: promptCorrection(erreurs) });
  }
  // Toujours faux après correction : si seuls quelques items posent problème, on les retire
  // plutôt que de faire échouer toute la génération (il en faut au moins la moitié).
  const fautifs = erreurs.map((e) => /^item (\d+) :/.exec(e)).filter((m): m is RegExpExecArray => m !== null);
  if (data && estObjet(data) && Array.isArray(data.items) && fautifs.length === erreurs.length) {
    const exclus = new Set(fautifs.map((m) => Number(m[1]) - 1));
    const restants = data.items.slice(0, d.nbItems).filter((_it, i) => !exclus.has(i));
    if (restants.length >= Math.max(1, Math.ceil(d.nbItems / 2))) {
      const r = construireExercice({ ...data, items: restants }, { ...d, nbItems: restants.length }, adaptations);
      if ("exercice" in r) {
        logWarn("exoeduc_items_retires", { nb: exclus.size });
        return r;
      }
    }
  }
  return { erreurs };
}

const CONSIGNE_DATES = "Relie chaque date à son événement.";
const DATES_PAR_TABLEAU = 5;

/** Couples vérifiés un par un -> tableaux à relier de 5 dates au plus, avec les couples à contrôler de chaque tableau. */
export function reunirDates(couples: Objet[], aVerifier: string[], raisons: Record<string, string>, hasard: () => number = Math.random) {
  const nb = Math.max(1, Math.ceil(couples.length / DATES_PAR_TABLEAU));
  const raisonsTableaux: Record<string, string> = {};
  const items = Array.from({ length: nb }, (_, t): Objet => {
    const lot = couples.slice(Math.round((t * couples.length) / nb), Math.round(((t + 1) * couples.length) / nb));
    const id = `i${t + 1}`;
    const date = (it: Objet) => (it.gauche as string[])[0];
    const points = lot.filter((it) => aVerifier.includes(it.id as string)).map((it) => `« ${date(it)} » : ${raisons[it.id as string] ?? "pas relu, à contrôler"}`);
    if (points.length) raisonsTableaux[id] = points.join(" ");
    const joindre = (champ: string, entre: string) => lot.map((it) => it[champ]).filter(estTexte).join(entre);
    const explication = joindre("explication", " ");
    const source = joindre("source", " ; ");
    return {
      ...depuisCouples({ id, couples: lot.map((it) => [date(it), (it.droite as string[])[0]]) }, hasard),
      ...(explication ? { explication } : {}),
      ...(source ? { source } : {}),
    };
  });
  return { items, aVerifier: Object.keys(raisonsTableaux), raisons: raisonsTableaux };
}

interface Relecture {
  /** Problème par identifiant d'item. */
  problemes: Map<string, string>;
  /** Items que le relecteur n'a pas pu juger. */
  nonRelus: Set<string>;
}

const moities = (items: Objet[]) => {
  const m = Math.ceil(items.length / 2);
  return [items.slice(0, m), items.slice(m)].filter((l) => l.length);
};

/** Fait relire un lot. Réponse coupée, absente ou incomplète : second essai avec deux fois moins d'items à la fois. */
async function relireLot(d: DemandeValide, consigne: string, items: Objet[], env: Env, limite: number, dernierEssai = false): Promise<Relecture> {
  let restants = items;
  let trouves = new Map<string, string>();
  const temps = Math.min(TIMEOUT_RELECTURE_MS, limite - Date.now());
  if (temps > 10_000) {
    try {
      const brut = await appelerMistral(messagesRelecture(d, consigne, items), env, {
        modele: env.EXOEDUC_RELECTEUR || RELECTEUR_DEFAUT,
        temperature: 0,
        maxTokens: JETONS_RELECTURE,
        timeoutMs: temps,
        retries: 0, // le second essai est fait ici, avec moins d'items
      });
      const relu = extraireJson(brut);
      trouves = problemes(d.type, items, relu);
      const juges = itemsJuges(relu);
      restants = items.filter((it) => !juges.has(it.id as string));
    } catch (e) {
      logWarn("exoeduc_relecture_echec", { kind: e instanceof MistralError ? e.kind : "json", nb: items.length, dernier: dernierEssai });
    }
  }
  if (restants.length && !dernierEssai && limite - Date.now() > 10_000) {
    const suite = await Promise.all(moities(restants).map((lot) => relireLot(d, consigne, lot, env, limite, true)));
    return { problemes: new Map([trouves, ...suite.map((x) => x.problemes)].flatMap((m) => [...m])), nonRelus: new Set(suite.flatMap((x) => [...x.nonRelus])) };
  }
  return { problemes: trouves, nonRelus: new Set(restants.map((it) => it.id as string)) };
}

/** Relit les items par un second modèle ; une panne du relecteur ne bloque pas la génération, mais elle est signalée. */
async function relire(d: DemandeValide, exercice: Objet, ids: Set<string> | null, env: Env, limite: number): Promise<Relecture> {
  const items = (exercice.items as Objet[]).filter((it) => !ids || ids.has(it.id as string));
  const consigne = String((exercice.consigne as Objet).texte);
  const lots = items.length > ITEMS_PAR_RELECTURE ? moities(items) : items.length ? [items] : [];
  const r = await Promise.all(lots.map((lot) => relireLot(d, consigne, lot, env, limite)));
  return { problemes: new Map(r.flatMap((x) => [...x.problemes])), nonRelus: new Set(r.flatMap((x) => [...x.nonRelus])) };
}

export interface Bilan {
  essais: number;
  signales: number;
  retires: number;
  /** Items gardés sans avoir pu être relus : l'application prévient l'enseignant. */
  nonRelus: number;
  /** Identifiants des items à contrôler par l'enseignant : non relus, réécrits après la relecture ou douteux. */
  aVerifier?: string[];
  /** Pourquoi, par identifiant (absent pour un item simplement non relu). */
  raisons?: Record<string, string>;
  /** Dates demandées mais pas proposées, faute de dates sûres dans le cours. */
  manquants?: number;
  /** Ce que la relecture a signalé, tour par tour, pour l'enseignant (jamais dans les journaux). */
  motifs: string[];
}

/**
 * Génère, vérifie, fait relire une seule fois, puis fait réécrire les items signalés.
 * Les items réécrits, restés douteux ou non relus sont indiqués à l'enseignant.
 */
export async function generer(d: DemandeValide, adaptations: Objet, env: Env): Promise<({ exercice: Objet } & Bilan) | { erreurs: string[] }> {
  const r = await genererItems(d, adaptations, env);
  if ("erreurs" in r || d.variante !== "dates") return r;
  const couples = r.exercice.items as Objet[];
  if (couples.length < 2) return { erreurs: ["pas assez de dates sûres"] };
  const { items, aVerifier, raisons } = reunirDates(couples, r.aVerifier ?? [], r.raisons ?? {});
  return { ...r, exercice: { ...r.exercice, items }, aVerifier, raisons, manquants: Math.max(0, d.nbItems - couples.length - r.retires) };
}

async function genererItems(d: DemandeValide, adaptations: Objet, env: Env): Promise<({ exercice: Objet } & Bilan) | { erreurs: string[] }> {
  const debut = Date.now();
  const messages: Message[] = [
    { role: "system", content: promptSysteme() },
    { role: "user", content: promptDemande(d) },
  ];
  const premier = await produire(messages, d, adaptations, env);
  if ("erreurs" in premier) return premier;
  let exercice = premier.exercice;

  const limite = debut + DUREE_MAX_MS;
  const motifs: string[] = [];
  const noter = (ex: Objet, pb: Map<string, string>) => {
    for (const it of ex.items as Objet[]) if (pb.has(it.id as string)) motifs.push(`question ${String(it.id).slice(1)}, ${pb.get(it.id as string)}`);
  };
  const premiere = await relire(d, exercice, null, env, limite);
  const nonRelus = premiere.nonRelus;
  noter(exercice, premiere.problemes);
  if (premiere.problemes.size === 0) return { exercice, essais: 1, signales: 0, retires: 0, nonRelus: nonRelus.size, aVerifier: [...nonRelus], motifs };

  // Les questions signalées sont réécrites une fois, sans nouvelle relecture (demande d'Arnaud, 22/12/2026) :
  // l'enseignant les contrôle lui-même (« aVerifier » et « raisons »). Les autres questions ne changent pas.
  const signales = premiere.problemes;
  let reecrits: Objet[] | null = null;
  if (limite - Date.now() > DUREE_REMPLACEMENT_MS) {
    messages.push({ role: "user", content: promptRemplacement(signales) });
    try {
      const suivant = await produire(messages, d, adaptations, env);
      // Une question en moins décalerait les identifiants : on garde alors la première version, signalée.
      if ("exercice" in suivant && (suivant.exercice.items as Objet[]).length === (exercice.items as Objet[]).length) reecrits = suivant.exercice.items as Objet[];
    } catch (e) {
      logWarn("exoeduc_remplacement_echec", { kind: e instanceof MistralError ? e.kind : "inconnu" });
    }
  }
  const raisons: Record<string, string> = {};
  let items = (exercice.items as Objet[]).map((it, k) => {
    const id = it.id as string;
    const pb = signales.get(id)?.replace(/(^| ; )relecture : /g, "$1");
    if (!pb) return it;
    const nouveau = reecrits?.[k];
    const change = !!nouveau && JSON.stringify(nouveau) !== JSON.stringify(it);
    raisons[id] = change ? `Réécrit par l'IA après la relecture, à contrôler. Problème de la première version : ${pb}` : `La relecture a un doute : ${pb}`;
    return change ? nouveau : it;
  });
  let retires = 0;
  if (d.variante === "dates") {
    // Une date réécrite peut répéter une date déjà présente : elle est retirée
    const avant = items.length;
    for (const id of signales.keys()) {
      const autres = items.filter((it) => it.id !== id);
      if (doublonDeDate([...autres, ...items.filter((it) => it.id === id)], autres.length)) items = autres;
    }
    retires = avant - items.length;
  }
  exercice = { ...exercice, items };
  const aVerifier = items.map((it) => it.id as string).filter((id) => nonRelus.has(id) || raisons[id]);
  return { exercice, essais: reecrits ? 2 : 1, signales: signales.size, retires, nonRelus: nonRelus.size, aVerifier, raisons, motifs };
}

export async function handleExoeduc(request: Request, env: Env, url: URL): Promise<Response> {
  if (request.method !== "POST") return erreur(405, "Méthode non autorisée.");
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return erreur(403, "Origine non autorisée.");
  if (!env.MISTRAL_API_KEY) return erreur(503, "Le générateur n'est pas encore configuré.");
  const brut = await request.arrayBuffer();
  if (brut.byteLength > MAX_BODY) return erreur(413, "Demande trop longue.");

  let corps: unknown;
  try {
    corps = JSON.parse(new TextDecoder().decode(brut));
  } catch {
    return erreur(400, "Demande illisible.");
  }
  const d = lireDemande(corps);
  if (typeof d === "string") return erreur(400, d);

  if (await quotaDepasse(request, env)) {
    return erreur(429, "Limite du jour atteinte pour cette connexion. Réessayez demain.");
  }

  // Crédits du compte : réservés ici, rendus si la génération échoue. Une fiche FluxEduc est déjà comptée en entier.
  const credits = env.COMPTER_GENERATION === "non" ? null : await ouvrirGeneration(request, env, "exoeduc");
  if (credits?.refus) return erreur(429, credits.refus);
  const reponse = await genererReponse(d, corps as Objet, credits ? { ...env, GENERATION: credits } : env);
  await credits?.fin(reponse.ok);
  return reponse;
}

async function genererReponse(d: DemandeValide, corps: Objet, env: Env): Promise<Response> {
  const adaptations = estObjet(corps.adaptations) ? corps.adaptations : {};
  const debut = Date.now();
  try {
    const r = await generer(d, adaptations, env);
    if ("erreurs" in r) {
      logWarn("exoeduc_format", { type: d.type, nb: d.nbItems, erreurs: r.erreurs.length, ms: Date.now() - debut });
      if (d.variante === "dates") return erreur(502, "Pas assez de dates sûres pour cet exercice. Choisis un autre type d'exercice, ou un document avec plus de dates.");
      const detail = env.APERCU === "oui" ? ` (préversion : ${r.erreurs.slice(0, 5).join(" ; ")})` : "";
      return erreur(502, "L'exercice produit était incomplet. Relancez la génération." + detail);
    }
    logInfo("exoeduc_ok", { type: d.type, matiere: d.matiere, nb: d.nbItems, signales: r.signales, retires: r.retires, nonRelus: r.nonRelus, ms: Date.now() - debut });
    await compterGeneration(env);
    const relecture = { complete: r.nonRelus === 0, signales: r.signales, retires: r.retires, nonRelus: r.nonRelus, aVerifier: r.aVerifier, raisons: r.raisons, motifs: r.motifs, ...(r.manquants ? { manquants: r.manquants } : {}) };
    return json(200, { exercice: r.exercice, relecture });
  } catch (e) {
    const kind = e instanceof MistralError ? e.kind : "inconnu";
    logWarn("exoeduc_echec", { kind, ms: Date.now() - debut });
    if (kind === "rate_limited") return erreur(429, "Service très demandé : réessayez dans une minute.");
    if (kind === "timeout") return erreur(504, "La génération a pris trop de temps. Réessayez avec moins d'items.");
    return erreur(502, "La génération n'a pas abouti.");
  }
}
