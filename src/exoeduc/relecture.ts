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
      return { id: it.id, texte, trous: n };
    }
    case "qcm":
      return { id: it.id, question: it.question, choix_a_juger: (it.choix as string[]).map((c, i) => `${i}. ${c}`) };
    case "calcul":
      return { id: it.id, operation: it.operation };
    case "vrai_faux":
      return { id: it.id, affirmation: it.affirmation };
    case "association": {
      const g = it.gauche as string[];
      const d = it.droite as string[];
      return { id: it.id, consigne: it.consigne, couples_a_juger: (it.paires as [number, number][]).map(([a, b], i) => `${i}. ${g[a]} ↔ ${d[b]}`) };
    }
    case "reponse_courte":
      return { id: it.id, question: it.question };
  }
}

const FORME_REPONSE: Record<TypeExercice, string> = {
  texte_a_trous: 'liste des mots qui vont dans les trous [1], [2]…, dans l\'ordre, ex. ["ons"]',
  qcm: "une liste de true/false, un par choix, dans l'ordre : juge CHAQUE choix seul, sans le comparer aux autres. true si ce choix, mis à la place de la réponse, donne une réponse correcte (même si un autre choix est aussi correct ou plus naturel), ex. [false, true, false]",
  calcul: 'le résultat, ex. "72"',
  vrai_faux: "true si l'affirmation est vraie, false sinon",
  association: "une liste de true/false, un par couple, dans l'ordre : true si les deux éléments vont vraiment ensemble (vérifie dates, siècles, définitions), ex. [true, false, true]",
  reponse_courte: 'la réponse, ex. "le verbe"',
};

export function messagesRelecture(d: DemandeValide, consigne: string, items: Objet[]) {
  const c = d.competence;
  const systeme = [
    "Tu es un second enseignant, très rigoureux, qui relit une fiche d'exercices avant de la donner à des élèves.",
    "Pour chaque item, résous-le toi-même avec soin, comme un excellent élève, puis vérifie l'item.",
    "Sois sévère : un item douteux est remplacé, un item faux donné à un élève est grave.",
    "Tu réponds uniquement par un objet JSON : {\"items\": [{\"id\": \"i1\", \"reponse\": …, \"probleme\": \"\"}]}.",
    `Forme de "reponse" : ${FORME_REPONSE[d.type]}.`,
    "\"probleme\" reste vide si l'item est bon. Sinon, une phrase courte qui dit ce qui ne va pas :",
    "- plusieurs réponses justes possibles, ou aucune ; énoncé ambigu ;",
    "- faute de français, erreur de calcul ou erreur sur les faits dans l'énoncé ;",
    "- item qui ne travaille pas la compétence demandée (ex. un verbe en -ir dans un exercice sur les verbes en -er), ou hors du niveau.",
  ].join("\n");
  const utilisateur = [
    `Niveau : ${d.libelleNiveau}.`,
    c ? `Compétence : ${c.titre}. ${c.description}` : `Notion : ${d.notionId}.`,
    `Consigne de la fiche : ${consigne}`,
    "Items :",
    JSON.stringify(items.map((it) => copie(d.type, it)), null, 1),
  ].join("\n");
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
  }
}

/** Problèmes par identifiant d'item, d'après la réponse JSON du relecteur. */
export function problemes(type: TypeExercice, items: Objet[], relu: unknown): Map<string, string> {
  const out = new Map<string, string>();
  const liste = estObjet(relu) && Array.isArray(relu.items) ? relu.items : [];
  for (const r of liste) {
    if (!estObjet(r) || typeof r.id !== "string") continue;
    const it = items.find((x) => x.id === r.id);
    if (!it) continue;
    const motifs = [desaccord(type, it, r.reponse), typeof r.probleme === "string" && r.probleme.trim() ? `relecture : ${r.probleme.trim().slice(0, 300)}` : null].filter(Boolean);
    if (motifs.length) out.set(r.id, motifs.join(" ; "));
  }
  return out;
}
