/**
 * Relecture d'un exercice par un second appel Mistral : le relecteur résout chaque item sans voir
 * la réponse attendue et signale les items ambigus, faux ou hors notion. On compare ensuite sa
 * réponse à celle de l'exercice : chaque désaccord devient un problème à corriger.
 */
import { egal, plier, valeur } from "./controle";
import { estObjet, type TypeExercice } from "./format";
import type { DemandeValide } from "./prompts";

type Objet = Record<string, unknown>;

/** L'item tel que l'élève le voit : sans réponse, sans aide ni explication. */
function copie(type: TypeExercice, it: Objet): Objet {
  switch (type) {
    case "texte_a_trous": {
      let n = 0;
      const texte = (it.segments as unknown[]).map((s) => (typeof s === "string" ? s : `[${++n}]`)).join("");
      return { id: it.id, texte, trous: n, explication: it.explication };
    }
    case "qcm": {
      const q = String(it.question);
      const trou = /_{2,}|…|\.{3}/;
      const choix = (it.choix as string[]).map((c, i) => (trou.test(q) ? `${i}. ${c}  →  phrase complétée : « ${q.replace(trou, c)} »` : `${i}. ${c}`));
      return { id: it.id, question: q, choix_a_juger: choix, explication: it.explication };
    }
    case "calcul":
      return { id: it.id, operation: it.operation, explication: it.explication };
    case "vrai_faux":
      return { id: it.id, affirmation: it.affirmation, explication: it.explication };
    case "association": {
      const g = it.gauche as string[];
      const d = it.droite as string[];
      return { id: it.id, consigne: it.consigne, couples_a_juger: (it.paires as [number, number][]).map(([a, b], i) => `${i}. ${g[a]} ↔ ${d[b]}`), explication: it.explication };
    }
    case "reponse_courte":
      return { id: it.id, question: it.question, explication: it.explication };
    case "entourer":
      return { id: it.id, question: it.question, choix_a_juger: (it.choix as string[]).map((c, i) => `${i}. ${c}`), explication: it.explication };
    case "surligner": {
      const phrase = (it.segments as unknown[]).map((x) => (typeof x === "string" ? x : String((x as Objet).cible))).join("");
      const cibles = (it.segments as unknown[]).filter(estObjet).map((x) => String(x.cible));
      return { id: it.id, phrase, cibles_proposees: cibles };
    }
    case "barrer_intrus":
      return { id: it.id, liste: it.liste, explication: it.explication };
    case "colorier":
      return { id: it.id, categories: (it.code as Objet[]).map((c) => c.categorie), elements: it.elements, explication: it.explication };
    case "frise":
    case "legende": {
      const g = it.gauche as string[];
      const d = it.droite as string[];
      return { id: it.id, consigne: it.consigne, couples_a_juger: (it.paires as [number, number][]).map(([a, b], i) => `${i}. ${g[a]} ↔ ${d[b]}`), explication: it.explication };
    }
  }
}

/** Avec un extrait : l'item et sa ligne citée, pour juger s'il sort du document. */
const avecSource = (type: TypeExercice, it: Objet) => ({ ...copie(type, it), ...(typeof it.source === "string" ? { source_citee: it.source } : {}) });

const FORME_REPONSE: Record<TypeExercice, string> = {
  texte_a_trous: 'liste des mots qui vont dans les trous [1], [2]…, dans l\'ordre, ex. ["ons"]',
  qcm: "une liste de true/false, un par choix, dans l'ordre : juge CHAQUE choix seul, sans le comparer aux autres. true si ce choix donne une réponse correcte, ou une phrase complétée correcte en français (grammaire, sens), même si ce n'est pas la réponse que l'auteur attendait et même si un autre choix est plus naturel. Ex. « ___ petit chat dort » : « Le » et « Un » sont tous deux true ; « Elle affirme qu'elle ___ demain » : « viendra » et « vient » sont tous deux true. Exemple de forme : [false, true, false]",
  calcul: 'le résultat, ex. "72"',
  vrai_faux: "true si l'affirmation est vraie, false sinon",
  association: "une liste de true/false, un par couple, dans l'ordre : true si les deux éléments vont vraiment ensemble (vérifie dates, siècles, définitions), ex. [true, false, true]",
  reponse_courte: 'la réponse la plus courte qui suffit, sans précision ni parenthèse, ex. "le verbe". Si plusieurs réponses différentes conviennent, donne-les toutes, séparées par des virgules, et mets reponse_unique_ok à false',
  entourer: "une liste de true/false, un par choix, dans l'ordre : juge CHAQUE choix seul, sans le comparer aux autres. true s'il répond juste à la question (ex. pour « Entoure le groupe nominal correct », tout groupe bien accordé est true, même s'il n'est pas celui que l'auteur attendait). Exemple de forme : [true, false, true, false]",
  surligner: 'la liste des mots de la phrase à surligner selon la consigne, dans l\'ordre. Examine CHAQUE mot de la phrase un par un et donne sa nature avant de décider (un nom en -ier n\'est pas un verbe). Ex. ["chat", "canapé"]',
  barrer_intrus: 'l\'élément intrus, tel qu\'il est écrit dans la liste, ex. "maison"',
  colorier: 'pour chaque élément, dans l\'ordre, le nom de sa catégorie, ex. ["nom", "verbe", "nom"]',
  frise: "une liste de true/false, un par couple, dans l'ordre : true si l'événement a bien eu lieu à cette date (vérifie chaque date)",
  legende: "une liste de true/false, un par couple, dans l'ordre : true si le nom correspond bien à l'indication, sans autre possibilité",
};

export function messagesRelecture(d: DemandeValide, consigne: string, items: Objet[]) {
  const c = d.competence;
  const systeme = [
    "Tu es un second enseignant, très rigoureux, qui relit une fiche d'exercices avant de la donner à des élèves.",
    "Sois sévère : un item douteux est remplacé, un item faux donné à un élève est grave.",
    "Pour chaque item : 1) résous-le toi-même, comme un excellent élève, sans lire l'explication ; 2) fais chacune des vérifications ci-dessous.",
    "Tu réponds uniquement par un objet JSON :",
    '{"items": [{"id": "i1", "reponse": …, "orthographe_ok": true, "competence_ok": true, "reponse_unique_ok": true, "explication_ok": true, "probleme": ""}]}',
    `Forme de "reponse" : ${FORME_REPONSE[d.type]}.`,
    "- orthographe_ok : chaque texte de l'item (énoncé, choix, colonnes, explication) est sans faute d'orthographe, d'accord ou de conjugaison, en dehors des erreurs voulues des distracteurs et des affirmations fausses.",
    d.variante === "dates"
      ? "- competence_ok : true si l'événement appartient au cours, à la période ou au lieu étudiés, ou s'il figure dans les faits, l'extrait ou la leçon donnés, même si la compétence ne le nomme pas. Ne refuse jamais une date juste parce qu'elle s'éloigne de la compétence ; false seulement si l'événement est sans rapport avec le cours ou incompréhensible à ce niveau."
      : "- competence_ok : l'item travaille exactement la compétence demandée, au niveau demandé (ex. faux si un verbe en -ir apparaît dans un exercice sur les verbes en -er, ou si un mot est classé avec son article, ou si deux mots donnés comme de la même famille n'ont pas de radical commun visible, comme arbre et bois). Si une leçon est indiquée, l'item doit aussi rester dans son sujet.",
    "- Pour un QCM à trou, lis la phrase complétée de CHAQUE choix et juge-la seule (« La chat » est faux, « L'a il est parti » est faux).",
    d.variante === "dates"
      ? "- reponse_unique_ok : les couples forment un même tableau, l'élève relie chaque date à son événement. false si l'événement peut aussi aller avec la date d'un autre item, ou si la date est ambiguë (« Ier siècle » sans dire avant ou après J.-C.). Une date de légende ou de tradition est juste si l'événement le dit."
      : "- reponse_unique_ok : une seule réponse possible et sans ambiguïté ; l'énoncé ne renvoie à rien d'absent (un « mot en gras » doit être marqué **ainsi**).",
    "- explication_ok : l'explication est juste et correspond à la réponse (ex. faux si elle donne « -es pour tu » alors que la réponse est « is »).",
    ...(d.orientation?.lignes?.length
      ? [
          '- source_ok (à ajouter pour chaque item) : true seulement si TOUS les faits de l\'item (noms, dates, chiffres, événements, réponse) sont écrits dans l\'extrait fourni' +
            (d.lecon ? " ou annoncés par le titre de la leçon" : "") +
            ", et si \"source_citee\" renvoie à la bonne ligne. false si l'item utilise une connaissance extérieure, même vraie.",
        ]
      : []),
    ...(d.type === "surligner"
      ? [
          '- cibles_ok (à ajouter pour chaque item) : donne d\'abord la nature de chaque mot de la phrase, puis true seulement si CHAQUE mot de "cibles_proposees" répond à la consigne et si aucun autre mot de la phrase n\'y répond. Ex. « jardin » est un nom, pas un verbe ; « souris » (sourire) et « courent » (courir) ne sont pas des verbes en -er.',
        ]
      : []),
    "- probleme : vide si tout est bon ; sinon une phrase courte qui dit précisément ce qui ne va pas et comment le corriger.",
  ].join("\n");
  const utilisateur = [
    `Niveau : ${d.libelleNiveau}.`,
    c ? `Compétence : ${c.titre}. ${c.description}` : `Notion : ${d.notionId}.`,
    d.lecon ? `Leçon suivie : « ${d.lecon.titre} » (${d.lecon.manuel}).` : null,
    d.orientation?.texte ? `Thème précis demandé : ${d.orientation.texte}.` : null,
    d.orientation?.sujet || d.orientation?.document
      ? `Sujet : ${[d.orientation.sujet, d.orientation.periodeLieu, d.orientation.document].filter(Boolean).join(" ; ")}.`
      : null,
    d.orientation?.lignes?.length ? `Extrait fourni aux élèves :\n${d.orientation.lignes.map((l, k) => `L${k + 1} : ${l}`).join("\n")}` : null,
    d.orientation?.faits?.length
      ? `Faits tirés des documents de l'enseignant :\n${d.orientation.faits.map((x) => `- ${x}`).join("\n")}\nLes items s'appuient d'abord sur ces faits, et peuvent aussi utiliser d'autres faits exacts du programme. Signale dans "probleme" un item qui contredit ces faits, ou qui reprend un fait faux.`
      : null,
    `Consigne de la fiche : ${consigne}`,
    "Items :",
    JSON.stringify(items.map((it) => (d.orientation?.lignes?.length ? avecSource(d.type, it) : copie(d.type, it))), null, 1),
  ]
    .filter((l) => l !== null)
    .join("\n");
  return [
    { role: "system" as const, content: systeme },
    { role: "user" as const, content: utilisateur },
  ];
}

const memeTexte = (a: unknown, attendus: unknown[]) => {
  const va = valeur(a as string);
  return attendus.some((x) => {
    const vx = valeur(x as string);
    return va !== null && vx !== null ? egal(va, vx) : plier(a) === plier(x);
  });
};

const MOIS = "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre";
const ARTICLE = /^(?:l'|(?:le|la|les|un|une|des|du|de la)\s)/;
/** Réponse sans ce qui ne change pas son sens : parenthèses, article, « av. » pour « avant ». */
const simplifier = (v: unknown) =>
  plier(String(v ?? "").replace(/\s*\((?!(?:[^)]*\s)?(?:ou|et|non|pas)\s)[^)]*\)/g, ""))
    .replace(/(^|\s)av\.?(?=\s)/g, "$1avant")
    .replace(/(^|\s)(?:ap|apr)\.?(?=\s)/g, "$1après")
    .replace(/j\.?\s*-?\s*c\.?/g, "jc")
    .replace(ARTICLE, "");

/**
 * Le relecteur donne la même réponse, avec plus de détails : « Mars (le dieu Mars) », « le 21 avril 753 av. J.-C. »
 * pour « 753 av. J.-C. », « des cabanes du VIIIe siècle » pour « des cabanes ». Une liste, un autre mot ou un
 * adjectif en plus (« un triangle rectangle » pour « un triangle ») restent un désaccord.
 */
export function memeReponsePrecisee(attendue: unknown, trouvee: unknown): boolean {
  const a = simplifier(attendue);
  let t = simplifier(trouvee);
  if (!a || !t) return false;
  if (a === t) return true;
  if (/^\d/.test(a) && !new RegExp(MOIS).test(a)) t = t.replace(new RegExp(`^\\d{1,2}(?:er)? (?:${MOIS}) (?=\\d)`), "");
  if (a === t) return true;
  if (!t.startsWith(a + " ") || /[,;/]|(?:^|\s)(?:et|ou|non|pas|ni)(?:\s|$)/.test(t)) return false;
  return /^(?:(?:du|de|des|sur|au|aux|en|dans)\s|d')/.test(t.slice(a.length + 1));
}

const affiche = (v: unknown) => (typeof v === "string" ? `« ${v} »` : JSON.stringify(v));

/** Compare la réponse du relecteur à celle de l'item ; renvoie le désaccord, ou null. */
export function desaccord(type: TypeExercice, it: Objet, rep: unknown): string | null {
  switch (type) {
    case "texte_a_trous": {
      const trous = (it.segments as unknown[]).filter(estObjet) as Objet[];
      if (!Array.isArray(rep) || rep.length !== trous.length) return null;
      for (let k = 0; k < trous.length; k++) {
        const ok = [trous[k].trou, ...(Array.isArray(trous[k].variantes) ? (trous[k].variantes as unknown[]) : [])];
        if (!memeTexte(rep[k], ok)) return `trou ${k + 1} : réponse attendue « ${trous[k].trou} », la relecture trouve ${affiche(rep[k])}`;
      }
      return null;
    }
    case "qcm": {
      const choix = it.choix as string[];
      let justes: number[];
      if (Array.isArray(rep) && rep.length === choix.length && rep.every((x) => typeof x === "boolean")) justes = rep.flatMap((x, k) => (x ? [k] : []));
      else if (Array.isArray(rep) && rep.every((x) => Number.isInteger(x))) justes = rep as number[];
      else return null;
      const a = [...new Set(it.bonnes as number[])].sort().join(",");
      const b = [...new Set(justes)].sort().join(",");
      const noms = (l: string) => l.split(",").filter(Boolean).map((i) => `« ${choix[Number(i)] ?? i} »`).join(" et ");
      return a === b ? null : `bonne(s) réponse(s) attendue(s) ${noms(a)}, mais la relecture juge corrects ${noms(b) || "aucun choix"} (une seule réponse doit être possible)`;
    }
    case "calcul":
      return rep === undefined || rep === null || memeTexte(String(rep), [it.reponse]) ? null : `réponse attendue « ${it.reponse} », la relecture trouve ${affiche(rep)}`;
    case "vrai_faux":
      return typeof rep !== "boolean" || rep === it.reponse ? null : `marqué ${it.reponse ? "vrai" : "faux"}, la relecture le trouve ${rep ? "vrai" : "faux"}`;
    case "association": {
      if (!Array.isArray(rep)) return null;
      const g = it.gauche as string[];
      const d = it.droite as string[];
      const paires = it.paires as [number, number][];
      if (rep.every((x) => typeof x === "boolean")) {
        const faux = paires.filter((_p, k) => rep[k] === false).map(([a, b]) => `« ${g[a]} ↔ ${d[b]} »`);
        return faux.length ? `couple(s) jugé(s) faux par la relecture : ${faux.join(", ")}` : null;
      }
      const cle = (l: unknown[]) => l.filter((p) => Array.isArray(p) && p.length === 2).map((p) => (p as number[]).join("-")).sort().join(",");
      return cle(paires) === cle(rep) ? null : "les paires attendues ne sont pas celles trouvées par la relecture";
    }
    case "reponse_courte": {
      const ok = [it.reponse, ...(Array.isArray(it.variantes) ? (it.variantes as unknown[]) : [])];
      return rep === undefined || rep === null || memeTexte(String(rep), ok) ? null : `réponse attendue « ${it.reponse} », la relecture trouve ${affiche(rep)} (si les deux conviennent, ajoute-la aux variantes)`;
    }
    case "entourer":
      return desaccord("qcm", it, rep)?.replace("une seule réponse doit être possible", "chaque choix doit être nettement juste ou faux") ?? null;
    case "surligner": {
      const mots: unknown = typeof rep === "string" ? rep.split(/[,;/]+/).map((x) => x.trim()).filter(Boolean) : rep;
      if (!Array.isArray(mots) || !mots.every((x) => typeof x === "string")) return null;
      const attendues = (it.segments as unknown[]).filter(estObjet).map((x) => plier(x.cible));
      const trouvees = (mots as string[]).map(plier);
      const a = [...new Set(attendues)].sort().join(" | ");
      const b = [...new Set(trouvees)].sort().join(" | ");
      return a === b ? null : `mots à surligner attendus « ${a} », la relecture trouve « ${b || "aucun"} »`;
    }
    case "barrer_intrus": {
      if (typeof rep !== "string") return null;
      const intrus = (it.liste as string[])[it.intrus as number];
      return plier(rep) === plier(intrus) ? null : `intrus attendu « ${intrus} », la relecture trouve ${affiche(rep)}`;
    }
    case "colorier": {
      if (!Array.isArray(rep)) return null;
      const code = it.code as Objet[];
      const elements = it.elements as string[];
      const faux = elements.filter((_e, k) => typeof rep[k] === "string" && plier(rep[k]) !== plier(code[(it.reponses as number[])[k]]?.categorie));
      return faux.length ? `catégorie contestée par la relecture pour : ${faux.map((x) => `« ${x} »`).join(", ")}` : null;
    }
    case "frise":
    case "legende":
      return desaccord("association", it, rep);
  }
}

/** Identifiants des items que le relecteur a vraiment jugés : avec une réponse. */
export function itemsJuges(relu: unknown): Set<string> {
  const liste = estObjet(relu) && Array.isArray(relu.items) ? relu.items : [];
  return new Set(liste.flatMap((r) => (estObjet(r) && typeof r.id === "string" && r.reponse !== undefined && r.reponse !== null ? [r.id] : [])));
}

/** Problèmes par identifiant d'item, d'après la réponse JSON du relecteur. */
export function problemes(type: TypeExercice, items: Objet[], relu: unknown): Map<string, string> {
  const out = new Map<string, string>();
  const liste = estObjet(relu) && Array.isArray(relu.items) ? relu.items : [];
  for (const r of liste) {
    if (!estObjet(r) || typeof r.id !== "string") continue;
    const it = items.find((x) => x.id === r.id);
    if (!it) continue;
    const verifs = [
      [r.orthographe_ok, "faute d'orthographe ou d'accord"],
      [r.competence_ok, "hors de la compétence ou du niveau"],
      [r.reponse_unique_ok, "réponse pas unique ou énoncé incomplet"],
      [r.explication_ok, "explication fausse"],
      [r.source_ok, "fait absent de l'extrait ou de la leçon (n'utilise que l'extrait)"],
      [r.cibles_ok, "mot à surligner faux ou oublié"],
    ].filter(([v]) => v === false).map(([, m]) => m as string);
    const remarque = typeof r.probleme === "string" && !!r.probleme.trim();
    // Le reste est jugé bon par le relecteur : une même réponse écrite autrement n'est pas une erreur.
    const reponses = type === "reponse_courte" ? [it.reponse, ...(Array.isArray(it.variantes) ? it.variantes : [])] : [];
    const memeSens = r.reponse_unique_ok === true && r.explication_ok === true && !verifs.length && !remarque && reponses.some((x) => memeReponsePrecisee(x, r.reponse));
    const motifs = [
      memeSens ? null : desaccord(type, it, r.reponse),
      verifs.length ? `relecture : ${verifs.join(", ")}` : null,
      remarque ? `relecture : ${String(r.probleme).trim().slice(0, 300)}` : null,
    ].filter(Boolean);
    if (motifs.length) out.set(r.id, motifs.join(" ; "));
  }
  return out;
}
