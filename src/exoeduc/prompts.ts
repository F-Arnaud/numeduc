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
  /** « dates » : relier des dates et des événements. Un item = un seul couple, vérifié seul, puis réuni en tableaux. */
  variante?: "dates";
  nbItems: number;
  theme?: string;
  /** Leçon de manuel suivie (titre seulement : le contenu des manuels d'éditeurs n'est pas repris). */
  lecon?: LeconSuivie;
  difficulte: 1 | 2 | 3;
  choixMax: number;
  /** Thème précis ou document étudié, donné par l'enseignant. */
  orientation?: OrientationValide;
  /** Consignes très courtes, verbe d'action en tête (fiches allégées). */
  consignesCourtes?: boolean;
}

export interface OrientationValide {
  texte?: string;
  sujet?: string;
  periodeLieu?: string;
  document?: string;
  /** Lignes non vides de l'extrait, numérotées L1, L2… dans le prompt et dans la fiche. */
  lignes?: string[];
  /**
   * Faits tirés des documents de l'enseignant, à compléter par le programme et les connaissances du modèle.
   * Contrairement à l'extrait : pas imprimés sur la fiche, et les items peuvent aller au-delà.
   */
  faits?: string[];
}

/** Lignes du prompt pour l'orientation : thème précis, document, extrait numéroté et règle des faits permis. */
export function lignesOrientation(o: OrientationValide, avecLecon: boolean): string[] {
  const l: string[] = [];
  if (o.texte) l.push(`Thème précis donné par l'enseignant : ${o.texte}. Tous les items portent sur ce thème, dans les limites de la compétence.`);
  if (o.sujet) l.push(`Sujet étudié : ${o.sujet}.`);
  if (o.periodeLieu) l.push(`Période ou lieu : ${o.periodeLieu}.`);
  if (o.document) l.push(`Document étudié en classe : ${o.document}. Les questions sont centrées sur ce document.`);
  if (o.faits?.length) {
    l.push("Faits tirés des documents de l'enseignant (les élèves ne les ont PAS sous les yeux) :");
    o.faits.forEach((x) => l.push(`- ${x}`));
    l.push(
      "Appuie-toi d'abord sur ces faits : au moins deux items sur trois portent dessus, s'ils servent la compétence. Complète avec le programme et des connaissances exactes et sûres, sur le même sujet.",
      "Ne contredis pas ces faits. Si l'un d'eux est manifestement faux, ne l'utilise pas.",
      "Chaque question se comprend seule : n'écris jamais « d'après le document » ni « dans le texte ».",
    );
  }
  if (o.lignes?.length) {
    l.push("Extrait étudié, lignes numérotées (les élèves l'ont sous les yeux, imprimé sur la fiche) :");
    o.lignes.forEach((x, k) => l.push(`L${k + 1} : ${x}`));
    l.push(
      "Règle absolue : chaque item porte sur l'extrait. N'utilise QUE les faits, noms, dates et chiffres écrits dans l'extrait" +
        (avecLecon ? " ou annoncés par le titre de la leçon" : "") +
        ". N'ajoute aucune connaissance extérieure, même vraie.",
      "Chaque item a un champ \"source\" qui cite la ligne d'où vient la réponse, sous la forme « L3 : quelques mots de la ligne ».",
    );
  } else if (o.sujet || o.periodeLieu || o.document) {
    l.push(
      "N'utilise que des faits sûrs, ceux qu'un manuel du niveau donne sur ce sujet" +
        (avecLecon ? " et dans cette leçon" : "") +
        " : aucune date, aucun nom ni chiffre incertain.",
    );
  }
  return l;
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
    "La consigne dit le geste attendu sur une fiche papier (Coche, Entoure, Surligne, Barre, Colorie, Relie, Complète, Écris) : jamais « clique » ni « glisse ».",
  ].join("\n");
}

const FICHES: Record<TypeExercice, string> = {
  entourer: [
    "Type : entourer les bonnes réponses (fiche papier : l'élève entoure, il n'écrit pas).",
    'Item : { "id": "i1", "question": "Entoure les noms.", "choix": ["chat", "manger", "table", "vite"], "bonnes": [0, 2], "aide": "…", "explication": "…" }',
    "- 3 à 6 choix très courts (un mot, un nombre, une petite expression), imprimés côte à côte et bien espacés.",
    "- Une ou plusieurs bonnes réponses : \"bonnes\" donne leurs positions dans \"choix\", en comptant à partir de 0.",
    "- La question dit ce qu'il faut entourer. Chaque choix est nettement juste ou nettement faux : relis chaque choix seul (« les fleurs vertes » est un groupe nominal correct, ce n'est donc pas un distracteur pour « Entoure le groupe nominal correct »).",
    "- Pas de gras dans les choix.",
  ].join("\n"),
  surligner: [
    "Type : surligner dans une phrase les mots qui répondent à la consigne (ex. les verbes, les mots d'une même famille, les nombres pairs).",
    'Item : { "id": "i1", "segments": ["Le ", { "cible": "chat" }, " dort sur le ", { "cible": "canapé" }, "."], "aide": "…", "explication": "…" }',
    "- \"segments\" donne la phrase dans l'ordre de lecture : du texte (chaîne) et les mots à surligner (objet avec \"cible\").",
    "- 1 à 3 cibles par phrase. Tous les mots qui répondent à la consigne sont des cibles, et aucun autre : relis la phrase mot par mot (un nom en -er ou -ier comme « jardinier » n'est pas un verbe ; « courent » vient de courir, pas d'un verbe en -er).",
    "- L'explication nomme chaque cible et dit en quelques mots pourquoi elle répond à la consigne.",
    "- Pas de gras : rien ne doit trahir la réponse.",
    "- Mets les espaces et la ponctuation dans les chaînes de texte, jamais dans une cible. Une phrase courte et naturelle par item.",
  ].join("\n"),
  barrer_intrus: [
    "Type : barrer l'intrus.",
    'Item : { "id": "i1", "liste": ["chanter", "danser", "maison", "jouer"], "intrus": 2, "aide": "…", "explication": "…" }',
    "- 4 ou 5 éléments courts ; un seul n'appartient pas au groupe (\"intrus\" = sa position, en comptant à partir de 0).",
    "- Le point commun des autres est net et tient à la compétence ; l'explication le nomme.",
    "- Vérifie qu'aucun autre élément ne pourrait aussi passer pour l'intrus. Tous les éléments sont bien écrits (pas de faute volontaire) et sans gras.",
  ].join("\n"),
  colorier: [
    "Type : colorier selon un code couleur.",
    'Item : { "id": "i1", "code": [{ "couleur": "bleu", "categorie": "nom" }, { "couleur": "rouge", "categorie": "verbe" }], "elements": ["chien", "courir", "lune", "chanter", "pomme"], "reponses": [0, 1, 0, 1, 0], "aide": "…", "explication": "…" }',
    "- \"code\" : 2 ou 3 catégories de la compétence, chacune avec une couleur différente parmi rouge, bleu, vert, jaune, orange, violet.",
    "- \"elements\" : 4 à 8 mots ou nombres courts. \"reponses\" donne pour chacun la position de sa catégorie dans \"code\" (à partir de 0).",
    "- Chaque élément appartient à une seule catégorie, sans hésitation possible ; chaque catégorie a au moins un élément.",
  ].join("\n"),
  frise: [
    "Type : compléter une frise chronologique.",
    'Item : { "id": "i1", "consigne": "Place chaque événement sous sa date.", "couples": [["1789", "Prise de la Bastille"], ["1792", "Proclamation de la République"], ["1804", "Napoléon devient empereur"]], "aide": "…", "explication": "…" }',
    "- Un item = une frise : 3 à 5 couples [date, événement], des dates toutes différentes, écrites comme dans un manuel (« 1492 », « 52 av. J.-C. »).",
    "- Seulement des repères sûrs du programme (ou de l'extrait s'il y en a un). Événements en quelques mots.",
  ].join("\n"),
  legende: [
    "Type : légender un croquis, une carte ou un schéma (l'enseignant imprime son document numéroté à côté).",
    'Item : { "id": "i1", "consigne": "Écris le nom de chaque élément numéroté.", "couples": [["Le fleuve qui traverse Paris", "la Seine"], ["La mer au nord de la France", "la Manche"], ["La chaîne de montagnes au sud-ouest", "les Pyrénées"]], "aide": "…", "explication": "…" }',
    "- 3 à 6 couples [indication, nom à écrire]. L'indication permet de trouver le nom sans voir le croquis (élément 1, 2, 3… dans l'ordre).",
    "- Noms courts et exacts, vocabulaire du programme (légende, figurés, repères).",
  ].join("\n"),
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

/** Relier des dates et des événements (demande.variante = « dates »). */
const FICHE_DATES = [
  "Type : relier des dates à leurs événements. Tous les items seront réunis dans un même tableau à relier.",
  'Item : { "id": "i1", "couples": [["1789", "Prise de la Bastille"]], "explication": "…" }',
  "- Un item = UN SEUL couple [date, événement]. L'événement tient en quelques mots et ne contient pas sa date.",
  "- Prends les dates sûres de l'extrait, des faits ou de la leçon donnés ; à défaut, les repères du programme. Une date juste du cours convient toujours, même si elle s'éloigne un peu de la compétence.",
  "- Dates écrites comme dans un manuel (« 1492 », « 52 av. J.-C. », « VIIIe siècle av. J.-C. »), toujours avec « av. J.-C. » quand il le faut.",
  "- Chaque date et chaque événement ne servent qu'une fois. Une seule date possible par événement : pas une année et le siècle qui la contient (753 av. J.-C. et le VIIIe siècle av. J.-C.).",
  "- Date d'une légende ou d'une tradition : dis-le dans l'événement (« Fondation de Rome selon la légende »). N'invente jamais de date pour un récit qui n'en a pas.",
  "- S'il n'y a pas assez de dates sûres, produis moins d'items (2 au moins) plutôt qu'une date incertaine.",
].join("\n");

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

const CONSIGNE_COURTE =
  "Consigne très courte : 6 mots au plus, le verbe d'action en premier (Entoure les noms. Coche vrai ou faux.). Une seule action.";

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
    ...(d.orientation ? lignesOrientation(d.orientation, !!d.lecon) : []),
    `Difficulté : ${DIFFICULTES[d.difficulte]}`,
    d.theme
      ? `Thème des exemples : ${d.theme}. Utilise ce thème seulement s'il sert la notion.`
      : d.lecon
        ? "Thème des exemples : tire-le de la leçon suivie (son sujet, ses exemples typiques) ; si son titre n'en suggère pas, prends des situations variées de la vie des élèves."
        : null,
    "",
    d.variante === "dates" ? FICHE_DATES : FICHES[d.type],
    d.type === "qcm" ? `- ${d.choixMax} choix par question au plus.` : null,
    d.consignesCourtes ? CONSIGNE_COURTE : null,
    "",
    `Produis ${d.variante === "dates" ? "si possible" : "exactement"} ${d.nbItems} item(s), du plus simple au plus difficile. Reprends l'identifiant de notion « ${d.notionId} » dans "notion.id".`,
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
