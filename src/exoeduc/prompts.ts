/**
 * Prompts du générateur ExoEduc : un prompt système commun, une fiche par type d'exercice
 * (forme JSON exacte des items + règles pédagogiques) et une demande construite à partir de
 * DemandeGeneration. Règles de rédaction reprises de la PR 2 d'ExoEduc (charge cognitive faible,
 * une consigne = un verbe d'action, corrigé porté par chaque item).
 */
import { type Competence, type Etape, type TypeExercice, MATIERES } from "./format";

export interface DemandeValide {
  niveau: string;
  libelleNiveau: string;
  etape: Etape;
  age: string;
  matiere: string;
  notionId: string;
  /** Compétence trouvée dans le référentiel (absente si l'identifiant est inconnu du Worker). */
  competence?: Competence;
  type: TypeExercice;
  nbItems: number;
  theme?: string;
  /** Leçon de manuel suivie (titre seulement : le contenu des manuels d'éditeurs n'est pas repris). */
  lecon?: LeconSuivie;
  difficulte: 1 | 2 | 3;
  choixMax: number;
}

export interface LeconSuivie {
  titre: string;
  manuel: string;
  source?: string;
  url?: string;
}

/** Ligne de prompt qui relie l'exercice à la leçon choisie par l'enseignant. */
export function ligneLecon(l: LeconSuivie): string {
  return `Leçon suivie : « ${l.titre} » (${l.manuel}). L'exercice accompagne cette leçon : reprends les notions et le vocabulaire qu'annonce son titre, dans les limites de la compétence et du niveau. Si la leçon est plus large que la compétence, reste sur la compétence.`;
}

export function promptSysteme(): string {
  return [
    "Tu es un enseignant français expérimenté qui prépare des exercices conformes aux programmes officiels de l'Éducation nationale (du CP à la Terminale), pour toute la classe, y compris les élèves dys (dyslexie, dyspraxie, dyscalculie, troubles de l'attention).",
    "Tu réponds uniquement par un objet JSON valide, sans markdown ni texte autour.",
    "Règles d'accessibilité :",
    "- Charge cognitive faible : une consigne = un seul verbe d'action à l'impératif (Complète, Coche, Calcule, Relie, Écris), une seule tâche par item, pas de double négation, pas de piège.",
    "- Phrases courtes, syntaxe simple, vocabulaire du niveau demandé. Pas de mots rares inutiles, pas d'abréviations.",
    "- Exemples concrets, proches de la vie des élèves. Contenu neutre, bienveillant, sans stéréotype.",
    "- Tous les items travaillent exactement la compétence demandée (ex. pour les verbes en -er, seulement des verbes du 1er groupe).",
    "- Pas de markdown, sauf une exception : quand une question vise un mot précis (« Quelle est la nature du mot en gras ? »), entoure ce mot de **…** dans le texte de l'item. Ne parle jamais de mot souligné ou encadré : seul le gras existe. Pas de gras dans le titre ni dans la consigne.",
    "- Orthographe, accords et conjugaisons irréprochables dans TOUS les textes (énoncés, choix, colonnes, explications) : relis-les un par un.",
    "- Familles de mots : les mots d'une même famille partagent un radical visible à l'écrit et un lien de sens (terre, terrain, enterrer ; pas arbre et bois, ni feu et feuillage).",
    "- Les explications parlent de la notion, jamais de la fabrication de la fiche (pas de « chaque couple est vérifié »).",
    "- Exactitude absolue : orthographe, grammaire, calculs et faits vérifiés. Une seule bonne réponse sans ambiguïté, sauf si les variantes acceptées sont listées.",
    "- Avant de répondre, vérifie chaque item : la réponse attendue est juste, et aucune autre réponse proposée ou naturelle ne l'est aussi (sinon ajoute-la aux variantes ou change l'item).",
    "- Le corrigé n'est pas séparé : chaque item porte sa réponse et une « explication » courte (une phrase) qui dit pourquoi.",
    "Forme de l'objet :",
    "{",
    '  "titre": "titre court de l\'exercice",',
    '  "notion": { "id": "<identifiant donné>", "libelle": "nom clair de la notion", "domaine": "domaine du programme" },',
    '  "consigne": { "texte": "consigne en une phrase", "motsCles": ["verbe d\'action", "mot important"] },',
    '  "items": [ ... ]',
    "}",
    "Le titre et notion.libelle reprennent la compétence demandée, en mots simples.",
    "Pas d'exemple résolu dans la consigne : les items suffisent.",
    "Les items suivent exactement la forme décrite pour le type demandé. Chaque item a un champ \"id\" (\"i1\", \"i2\"…).",
  ].join("\n");
}

const FICHES: Record<TypeExercice, string> = {
  texte_a_trous: [
    "Type : texte à trous.",
    'Item : { "id": "i1", "segments": ["Nous chant", { "trou": "ons", "variantes": [] }, " une chanson."], "aide": "…", "explication": "…" }',
    "- segments est une liste dans l'ordre de lecture : du texte (chaîne) et des trous (objet avec la réponse dans \"trou\").",
    "- Un ou deux trous par item au plus. Le trou masque seulement le mot ou la terminaison travaillés, le reste de la phrase reste visible.",
    "- Mets les espaces et la ponctuation dans les chaînes de texte, jamais dans le trou.",
    "- \"variantes\" liste d'autres réponses justes (ex. avec ou sans majuscule) ; liste vide sinon.",
  ].join("\n"),
  qcm: [
    "Type : questionnaire à choix multiples.",
    'Item : { "id": "i1", "question": "…", "choix": ["…", "…", "…"], "bonnes": [1], "aide": "…", "explication": "…" }',
    "- \"bonnes\" donne la position des bonnes réponses dans \"choix\", en comptant à partir de 0.",
    "- Une seule bonne réponse par question, sauf si la question dit clairement « Coche toutes les bonnes réponses ».",
    "- Phrase à compléter : écris le trou ___ (trois tirets bas, jamais en gras) dans la question, une seule fois. Remets chaque choix dans la phrase et lis-la : un seul choix doit donner une phrase correcte et naturelle (ex. « ___ voiture » : « La » et « Leur » conviennent tous les deux, donc à éviter).",
    "- Distracteurs plausibles (erreurs fréquentes des élèves) mais nettement faux. Pas de « aucune de ces réponses ».",
    "- Relis chaque question avec chacun des choix : si un distracteur donne aussi une phrase correcte (ex. « les » et « des » devant « enfants »), remplace-le ou change la phrase.",
    "- Choix courts, de longueur proche. Place la bonne réponse à une position différente d'une question à l'autre.",
  ].join("\n"),
  calcul: [
    "Type : calcul.",
    'Item : { "id": "i1", "operation": "47 + 25", "reponse": "72", "pose": true, "etapes": ["7 + 5 = 12, je pose 2 et je retiens 1", "4 + 2 + 1 = 7"], "aide": "…", "explication": "…" }',
    "- \"operation\" s'écrit avec les signes usuels : +, −, ×, ÷, fractions a/b, puissances avec ^, racine avec √.",
    "- \"reponse\" est la valeur exacte, écrite comme un élève l'écrirait (virgule décimale française, fraction simplifiée).",
    "- \"pose\" vaut true seulement pour une addition, une soustraction ou une multiplication qui se pose en colonnes.",
    "- \"etapes\" détaille le raisonnement en 1 à 4 étapes courtes. Vérifie chaque résultat deux fois.",
  ].join("\n"),
  vrai_faux: [
    "Type : vrai ou faux.",
    'Item : { "id": "i1", "affirmation": "…", "reponse": true, "aide": "…", "explication": "…" }',
    "- Affirmations courtes, une seule idée, sans négation si possible et jamais de double négation.",
    "- Environ autant de vraies que de fausses (au moins un tiers de chaque), dans un ordre mélangé.",
    "- Une affirmation fausse contient une erreur typique d'élève sur la notion, dans une phrase par ailleurs naturelle.",
    "- L'explication d'une affirmation fausse donne la forme juste.",
  ].join("\n"),
  association: [
    "Type : association (relier).",
    'Item : { "id": "i1", "consigne": "Relie chaque date à son événement.", "couples": [["1492", "Découverte de l\'Amérique"], ["1789", "Révolution française"], ["1914", "Début de la Première Guerre mondiale"]], "aide": "…", "explication": "…" }',
    "- Un item est un tableau à relier : 3 à 5 couples [élément de gauche, élément de droite] qui vont ensemble, en texte, expressions brèves.",
    "- Écris chaque couple dans le bon sens : le mélange de la colonne de droite est fait automatiquement.",
    "- Chaque élément n'a qu'un seul partenaire possible : aucun élément de droite ne doit pouvoir aller avec deux éléments de gauche.",
    "- Vérifie chaque couple un par un (dates, siècles, définitions) avant de répondre.",
  ].join("\n"),
  reponse_courte: [
    "Type : réponse courte.",
    'Item : { "id": "i1", "question": "…", "reponse": "…", "variantes": ["…"], "aide": "…", "explication": "…" }',
    "- La réponse attendue tient en un mot, un nombre ou quelques mots.",
    "- \"variantes\" liste les autres formulations justes (synonyme, singulier ou pluriel accepté, avec ou sans article).",
  ].join("\n"),
};

const DIFFICULTES: Record<1 | 2 | 3, string> = {
  1: "Facile : en dessous des attentes du niveau, pour consolider. Items très courts et une « aide » utile dans chaque item.",
  2: "Attendu : ce qu'un élève du niveau doit savoir faire. Une « aide » courte dans chaque item.",
  3: "Approfondi : un peu au-delà des attentes, toujours une seule tâche par item. « aide » facultative.",
};

const ETAPES: Record<Etape, string> = {
  "cycle 2": "Cycle 2 (apprentissages fondamentaux) : lecteurs débutants. Phrases de 10 mots au plus, mots courants et décodables, nombres adaptés au niveau (CP : jusqu'à 100 ; CE1 : jusqu'à 1 000 ; CE2 : jusqu'à 10 000).",
  "cycle 3": "Cycle 3 (consolidation) : phrases simples, vocabulaire courant, introduire les termes du programme en les rendant clairs.",
  "cycle 4": "Cycle 4 (approfondissements) : vocabulaire disciplinaire attendu au collège, phrases simples malgré tout.",
  lycée: "Lycée : notions et vocabulaire du programme du lycée (voie générale et technologique), formulations précises mais sans lourdeur.",
};

export function promptDemande(d: DemandeValide): string {
  const c = d.competence;
  const notion = c
    ? [
        `Domaine : ${c.domaine}.`,
        `Compétence : ${c.titre}.`,
        `Description : ${c.description}`,
        c.notions.length ? `Notions clés : ${c.notions.join(", ")}.` : "",
        c.niveau !== d.niveau ? `Cette compétence est rattachée au niveau ${c.niveau} : adapte-la au niveau demandé.` : "",
      ].filter(Boolean).join("\n")
    : `Notion : identifiant du référentiel « ${d.notionId} ». Déduis-en la notion du programme (le libellé indique la matière, le cycle, le domaine puis la notion) et donne son nom clair dans "notion.libelle".`;
  const lignes = [
    `Niveau : ${d.libelleNiveau}, élèves de ${d.age}. ${ETAPES[d.etape]}`,
    `Matière : ${MATIERES[d.matiere] ?? d.matiere}.`,
    d.matiere === "anglais" ? "Items en anglais, consigne en français simple." : null,
    notion,
    d.lecon ? ligneLecon(d.lecon) : null,
    `Difficulté : ${DIFFICULTES[d.difficulte]}`,
    d.theme
      ? `Thème des exemples : ${d.theme}. Utilise ce thème seulement s'il sert la notion.`
      : d.lecon
        ? "Thème des exemples : tire-le de la leçon suivie (son sujet, ses exemples typiques) ; si son titre n'en suggère pas, prends des situations variées de la vie des élèves."
        : null,
    "",
    FICHES[d.type],
    d.type === "qcm" ? `- ${d.choixMax} choix par question au plus.` : null,
    "",
    `Produis exactement ${d.nbItems} item(s), du plus simple au plus difficile. Reprends l'identifiant de notion « ${d.notionId} » dans "notion.id".`,
  ];
  return lignes.filter((l) => l !== null).join("\n");
}

export function promptRemplacement(problemes: Map<string, string>): string {
  const liste = [...problemes].map(([id, pb]) => `- ${id} : ${pb}`).join("\n");
  return [
    "Un second enseignant a relu la fiche et a trouvé ces problèmes :",
    liste,
    "Remplace chacun de ces items par un NOUVEL item, juste et sans ambiguïté, qui travaille bien la compétence demandée (même id, même place).",
    "Garde les autres items tels quels. Vérifie aussi les explications. Renvoie l'objet JSON complet.",
  ].join("\n");
}

export function promptCorrection(erreurs: string[]): string {
  return `Ce JSON ne respecte pas la forme demandée : ${erreurs.slice(0, 8).join(" ; ")}. Renvoie l'objet JSON complet corrigé, sans autre texte.`;
}
