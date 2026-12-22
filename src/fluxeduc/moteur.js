// Fichier produit par le dépôt FluxEduc (npm run build:numeduc) : ne pas modifier ici.

var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// public/rendu.js
var require_rendu = __commonJS({
  "public/rendu.js"(exports, module) {
    (function(racine, fabrique) {
      if (typeof module === "object" && module.exports) module.exports = fabrique();
      else racine.Rendu = fabrique();
    })(typeof self !== "undefined" ? self : exports, function() {
      const POLICES = {
        arial: { libelle: "Arial", css: "Arial, Helvetica, sans-serif" }
      };
      const REGLAGES_DEFAUT = {
        police: "arial",
        taille: 14,
        interligne: 1.8,
        espaceLettres: 0.05,
        espaceMots: 0.2,
        espaceParagraphes: 0.8,
        alternerCouleurs: false,
        fondDoux: true,
        consigneGras: true,
        // Texte à trous de la leçon
        leconATrous: false,
        nbMotsCles: 12,
        banqueDeMots: true,
        premiereLettre: false,
        unTrouParMot: false
      };
      const CHOIX_MAX = 4;
      const COULEURS_ALTERNEES = ["#1f3d7a", "#a0341b"];
      const borne = (v, min, max, defaut) => typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : defaut;
      function normaliser(r) {
        const a = { ...REGLAGES_DEFAUT, ...r || {} };
        const n = (v, min, max, cle) => borne(Number(v), min, max, REGLAGES_DEFAUT[cle]);
        return {
          police: Object.prototype.hasOwnProperty.call(POLICES, a.police) ? a.police : REGLAGES_DEFAUT.police,
          taille: n(a.taille, 10, 24, "taille"),
          interligne: n(a.interligne, 1, 3, "interligne"),
          espaceLettres: n(a.espaceLettres, 0, 0.3, "espaceLettres"),
          espaceMots: n(a.espaceMots, 0, 1, "espaceMots"),
          espaceParagraphes: n(a.espaceParagraphes, 0, 2.5, "espaceParagraphes"),
          alternerCouleurs: !!a.alternerCouleurs,
          fondDoux: !!a.fondDoux,
          consigneGras: !!a.consigneGras,
          leconATrous: !!a.leconATrous,
          nbMotsCles: Math.round(n(a.nbMotsCles, 3, 40, "nbMotsCles")),
          banqueDeMots: !!a.banqueDeMots,
          premiereLettre: !!a.premiereLettre,
          unTrouParMot: !!a.unTrouParMot
        };
      }
      const liste = (v) => Array.isArray(v) ? v : [];
      const texte = (v) => typeof v === "string" ? v : v == null ? "" : String(v);
      const lettre = (i) => String.fromCharCode(65 + i);
      const echapper = (t) => texte(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const decouperGras = (t) => texte(t).split(/\*\*(?=\S)(.+?)\*\*/g);
      const sansGras = (t) => decouperGras(t).join("");
      const texteHtml = (t) => decouperGras(t).map((x, i) => i % 2 ? `<b>${echapper(x)}</b>` : echapper(x)).join("");
      const FRACTIONS_UNICODE = { "½": [1, 2], "⅓": [1, 3], "⅔": [2, 3], "¼": [1, 4], "¾": [3, 4], "⅕": [1, 5], "⅖": [2, 5], "⅗": [3, 5], "⅘": [4, 5], "⅙": [1, 6], "⅚": [5, 6], "⅛": [1, 8], "⅜": [3, 8], "⅝": [5, 8], "⅞": [7, 8] };
      const MOTIF_FRACTION = /(?<![\d/.,])(\d+)\s?\/\s?(\d+)(?![\d/]|[.,]\d)|([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/gu;
      function decouperFractions(t) {
        const src = texte(t);
        const sortie = [];
        let pos = 0;
        for (const m2 of src.matchAll(MOTIF_FRACTION)) {
          let num, den;
          if (m2[3]) [num, den] = FRACTIONS_UNICODE[m2[3]].map(String);
          else {
            [num, den] = [m2[1], m2[2]];
            if (num.length === 4 && den.length === 4) continue;
          }
          if (m2.index > pos) sortie.push({ texte: src.slice(pos, m2.index) });
          sortie.push({ num, den });
          pos = m2.index + m2[0].length;
        }
        if (pos < src.length) sortie.push({ texte: src.slice(pos) });
        return sortie;
      }
      function fractionsHtml(html) {
        return texte(html).split(/(<[^>]*>)/).map((x) => x.startsWith("<") ? x : decouperFractions(x).map((m2) => m2.num !== void 0 ? `<span class="frac" role="math" aria-label="${m2.num} sur ${m2.den}"><span>${m2.num}</span><span>${m2.den}</span></span>` : m2.texte).join("")).join("");
      }
      function melanger(l, graine) {
        let h = 2166136261;
        for (const c of texte(graine)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
        const r = [...l];
        for (let i = r.length - 1; i > 0; i--) {
          h = Math.imul(h ^ h >>> 15, 2246822519) + 1013904223;
          const j = (h >>> 0) % (i + 1);
          [r[i], r[j]] = [r[j], r[i]];
        }
        return r;
      }
      const idEx = (ex) => texte(ex.id || ex.titre);
      const idItem = (it, i) => texte(it.id || `i${i + 1}`);
      function bonnesIndices(it) {
        const choix = liste(it && it.choix);
        const norm = (t) => texte(t).trim().toLowerCase();
        const brutes = [...liste(it && it.bonnes), ...Array.isArray(it && it.bonnes) && it.bonnes.length ? [] : [it && (it.reponse ?? it.bonne ?? it.correct)]].filter((v) => v !== void 0 && v !== null && v !== "");
        const indices = /* @__PURE__ */ new Set();
        for (const b of brutes) {
          const k = typeof b === "string" ? choix.findIndex((c) => norm(c) === norm(b)) : -1;
          if (Number.isInteger(b) && b >= 0 && b < choix.length) indices.add(b);
          else if (k >= 0) indices.add(k);
          else if (typeof b === "string" && /^\d+$/.test(b.trim()) && Number(b) < choix.length) indices.add(Number(b));
          else if (typeof b === "string" && /^[A-Fa-f]$/.test(b.trim())) indices.add(b.trim().toUpperCase().charCodeAt(0) - 65);
        }
        return [...indices].filter((k) => k < choix.length).sort((x, y) => x - y);
      }
      function choixAffiches(ex, i) {
        const it = ex.items[i];
        const bonnes = bonnesIndices(it);
        const tous = liste(it.choix).map((t, origine) => ({ texte: t, origine, bonne: bonnes.includes(origine) }));
        return melanger(tous, `${idEx(ex)}:${idItem(it, i)}:${it.question}`);
      }
      function limiterChoix(it, max = CHOIX_MAX) {
        if (!it || !Array.isArray(it.choix)) return it;
        const bonnes = bonnesIndices(it);
        let place = Math.max(0, max - bonnes.length);
        const gardes = it.choix.map((t, k) => ({ t, k })).filter((c) => bonnes.includes(c.k) || place-- > 0);
        it.choix = gardes.map((c) => c.t);
        it.bonnes = gardes.map((c, j) => bonnes.includes(c.k) ? j : -1).filter((j) => j >= 0);
        return it;
      }
      function choixEntourer(ex, i) {
        const it = ex.items[i];
        return melanger(liste(it.choix).map((t, origine) => ({ texte: t, origine })), `${idEx(ex)}:${idItem(it, i)}:${it.question}`);
      }
      function listeIntrus(ex, i) {
        const it = ex.items[i];
        return melanger(liste(it.liste).map((t, origine) => ({ texte: t, origine })), `${idEx(ex)}:${idItem(it, i)}`);
      }
      function colonneDroite(ex, i) {
        const parTexte = /* @__PURE__ */ new Map();
        liste(ex.items[i].droite).forEach((t, k) => {
          const cle = texte(t).trim();
          parTexte.set(cle, [...parTexte.get(cle) || [], k]);
        });
        return melanger([...parTexte].map(([t, origines]) => ({ texte: t, origines })), `${idEx(ex)}:${i}`).map((x, k) => ({ ...x, lettre: lettre(k) }));
      }
      function anneeDe(date) {
        const t = texte(date).replace(/\s+/g, " ");
        const avant = /av(\.|ant)?\s*J/i.test(t);
        const n = /(-?\d{1,4})/.exec(t);
        if (n) return Number(n[1]) * (avant ? -1 : 1);
        const r = /\b([IVXL]+)e/.exec(t);
        if (!r) return null;
        const v = { I: 1, V: 5, X: 10, L: 50 };
        let total = 0;
        for (let k = 0; k < r[1].length; k++) {
          const x = v[r[1][k]];
          total += x < (v[r[1][k + 1]] || 0) ? -x : x;
        }
        return (total * 100 - 50) * (avant ? -1 : 1);
      }
      function datesFrise(ex, i) {
        const dates = liste(ex.items[i].gauche).map((t, origine) => ({ texte: t, origine, annee: anneeDe(t) }));
        if (dates.some((d) => d.annee === null)) return dates;
        return [...dates].sort((a, b) => a.annee - b.annee);
      }
      function banqueDeMots(ex) {
        const mots = liste(ex.items).flatMap((it) => liste(it.segments).filter((s) => s && typeof s === "object").map((s) => texte(s.trou)));
        return melanger(mots, idEx(ex));
      }
      const consigneDe = (ex) => typeof ex.consigne === "string" ? ex.consigne : texte(ex.consigne && ex.consigne.texte);
      const VERBES = "Complète Complétez Choisis Choisissez Coche Cochez Relie Reliez Écris Écrivez Lis Lisez Entoure Entourez Réponds Répondez Calcule Calculez Pose Transforme Transformez Souligne Soulignez Associe Associez Range Rangez Surligne Surlignez Barre Barrez Colorie Coloriez Place Placez Légende Légendez Découpe Découpez Colle Collez".split(" ");
      function consigneHtml(ex, gras) {
        const t = consigneDe(ex);
        if (!gras) return texteHtml(t);
        const mots = (ex.consigne && liste(ex.consigne.motsCles).length ? ex.consigne.motsCles : VERBES).filter(Boolean);
        const motif = [...mots].sort((x, y) => y.length - x.length).map((m2) => texte(m2).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
        return t.split(new RegExp(`(?<!\\p{L})(${motif})(?!\\p{L})`, "gu")).map((m2, k) => k % 2 ? `<strong>${texteHtml(m2)}</strong>` : texteHtml(m2)).join("");
      }
      const phrases = (p) => p.split(/(?<=[.!?…»])(?<!(?:^|[\s(])(?:av|apr|M|Mme|Mlle|Dr|St|Ste|cf|p|ex|env|vol|ch|n°)\.)\s+(?=(?:<span[^>]*>)?[A-ZÀ-ÖØ-Ý«"(0-9])/u);
      const PICTO = {
        texte_a_trous: "✏️",
        qcm: "☑️",
        calcul: "🧮",
        vrai_faux: "☑️",
        association: "🔗",
        reponse_courte: "✏️",
        entourer: "⭕",
        surligner: "🖍️",
        barrer_intrus: "❌",
        colorier: "🎨",
        frise: "✏️",
        legende: "✏️"
      };
      const TEINTES = { rouge: "#d62828", bleu: "#1d5fc4", vert: "#2a9d3f", jaune: "#f4d000", orange: "#f07c00", violet: "#7b3fb5" };
      function exercicesDe(fiche) {
        return liste(fiche.blocs).flatMap((b) => liste(b.resultats).filter((r) => r && r.exercise).map((r) => r.exercise));
      }
      function corrigeTexte(ex) {
        return liste(ex.items).map((it, i) => {
          switch (ex.type) {
            case "texte_a_trous":
              return liste(it.segments).filter((s) => s && typeof s === "object").map((s) => texte(s.trou)).join(" ; ");
            case "qcm":
            case "entourer":
              return liste(it.choix).filter((_, k) => bonnesIndices(it).includes(k)).join(" ; ");
            case "calcul":
              return `${texte(it.operation)} = ${texte(it.reponse)}`;
            case "vrai_faux":
              return it.reponse === true ? "Vrai" : it.reponse === false ? "Faux" : "";
            case "reponse_courte":
              return texte(it.reponse);
            case "association": {
              const d = colonneDroite(ex, i);
              return liste(it.paires).map(([g, dr]) => `${g + 1} → ${(d.find((x) => x.origines.includes(dr)) || {}).lettre || "?"}`).join(" ; ");
            }
            case "frise": {
              const d = colonneDroite(ex, i);
              return datesFrise(ex, i).map((dt) => {
                const p = liste(it.paires).find(([g]) => g === dt.origine);
                const x = p && d.find((e) => e.origines.includes(p[1]));
                return x ? `${dt.texte} → ${x.lettre} (${x.texte})` : dt.texte;
              }).join(" ; ");
            }
            case "legende":
              return liste(it.paires).map(([g, dr]) => `${g + 1} → ${texte(liste(it.droite)[dr])}`).join(" ; ");
            case "surligner":
              return liste(it.segments).filter((s) => s && typeof s === "object").map((s) => texte(s.cible)).join(" ; ");
            case "barrer_intrus":
              return `Intrus : ${texte(liste(it.liste)[it.intrus])}`;
            case "colorier":
              return liste(it.code).map((c, k) => {
                const el = liste(it.elements).filter((_, e) => liste(it.reponses)[e] === k);
                return `${c.couleur} (${c.categorie}) : ${el.join(", ") || "—"}`;
              }).join(" ; ");
            default:
              return texte(it.reponse);
          }
        });
      }
      const CASE = '<span class="case" aria-hidden="true"></span>';
      const TROU = '<span class="trou" role="img" aria-label="à compléter"></span>';
      const POINT = '<span class="point-relier" aria-hidden="true">●</span>';
      const trouRempli = (t) => `<span class="trou rep">${texteHtml(t)}</span>`;
      const caseDe = (cochee) => cochee ? '<span class="case coche" aria-label="coché"></span>' : CASE;
      function itemHtml(ex, i, a, r) {
        const it = ex.items[i] || {};
        switch (ex.type) {
          case "texte_a_trous":
            return liste(it.segments).map((s) => typeof s === "string" ? texteHtml(s) : r ? trouRempli(s.trou) : TROU).join("");
          case "qcm":
            return texteHtml(it.question) + choixAffiches(ex, i).map((c) => `<p>${caseDe(r && c.bonne)}${r && c.bonne ? `<span class="rep">${texteHtml(c.texte)}</span>` : texteHtml(c.texte)}</p>`).join("");
          case "calcul":
            return `${texteHtml(it.operation)} = ${r ? trouRempli(it.reponse) : TROU}${it.pose ? '<div class="pose"></div>' : ""}`;
          case "vrai_faux": {
            const v = it.reponse;
            return `${texteHtml(it.affirmation)}<p><span class="vf">${caseDe(r && v === true)}Vrai</span><span class="vf">${caseDe(r && v === false)}Faux</span></p>`;
          }
          case "association": {
            const droite = colonneDroite(ex, i);
            const g = liste(it.gauche);
            const n = Math.max(g.length, droite.length);
            const paires = liste(it.paires).map(([x, d]) => [x, droite.findIndex((e) => e.origines.includes(d))]).filter(([x, k]) => g[x] !== void 0 && k >= 0);
            let cellules = "";
            for (let k = 0; k < n; k++) {
              const lettres = r ? paires.filter(([x]) => x === k).map(([, d]) => droite[d].lettre) : [];
              cellules += g[k] !== void 0 ? `<div class="rg"><span><b>${k + 1}.</b> ${texteHtml(g[k])}${lettres.length ? ` <span class="rep">→ ${lettres.join(", ")}</span>` : ""}</span><span class="point-relier" data-g="${k}">●</span></div>` : "<div></div>";
              cellules += "<div></div>";
              cellules += droite[k] ? `<div class="rd"><span class="point-relier" data-d="${k}">●</span><span><b>${droite[k].lettre}.</b> ${texteHtml(droite[k].texte)}</span></div>` : "<div></div>";
            }
            const attr = r ? ` data-paires="${paires.map((p) => p.join("-")).join(",")}"` : "";
            return `${it.consigne ? `<p>${texteHtml(it.consigne)}</p>` : ""}<div class="relier"${attr}>${cellules}</div>`;
          }
          case "reponse_courte":
            return `${texteHtml(it.question)}${r ? `<div class="ligne rep">${texteHtml(it.reponse)}</div>` : '<div class="ligne"></div>'}`;
          case "entourer":
            return `${texteHtml(it.question)}<p class="espaces">${choixEntourer(ex, i).map((c) => `<span${r && bonnesIndices(it).includes(c.origine) ? ' class="entoure"' : ""}>${texteHtml(c.texte)}</span>`).join("")}</p>`;
          case "surligner":
            return `<span class="surligner">${liste(it.segments).map((s) => typeof s === "string" ? texteHtml(s) : r ? `<mark class="surligne">${texteHtml(s.cible)}</mark>` : texteHtml(s.cible)).join("")}</span>`;
          case "barrer_intrus":
            return `<p class="espaces">${listeIntrus(ex, i).map((c) => `<span${r && c.origine === it.intrus ? ' class="barre"' : ""}>${texteHtml(c.texte)}</span>`).join("")}</p>`;
          case "colorier": {
            const code = liste(it.code).map((c) => `<span><span class="pastille" style="background:${TEINTES[c.couleur] || "#ccc"}"></span><b>${echapper(c.couleur)}</b> : ${texteHtml(c.categorie)}</span>`).join("");
            const fond = (e) => {
              const c = r && liste(it.code)[liste(it.reponses)[e]];
              return c ? ` style="background:${TEINTES[c.couleur] || "#ccc"}66"` : "";
            };
            return `<p class="code">${code}</p><p class="espaces">${liste(it.elements).map((e, k) => `<span class="a-colorier"${fond(k)}>${texteHtml(e)}</span>`).join("")}</p>`;
          }
          case "frise": {
            const dates = datesFrise(ex, i);
            const ev = colonneDroite(ex, i);
            const frise = `<div class="frise" style="grid-template-columns:repeat(${dates.length},1fr)">${dates.map((d) => {
              const p = r ? liste(it.paires).find(([g]) => g === d.origine) : null;
              const x = p && ev.find((e) => e.origines.includes(p[1]));
              return `<div><div class="date">${texteHtml(d.texte)}</div>${x ? `<div class="boite rep">${x.lettre}</div>` : '<div class="boite"></div>'}</div>`;
            }).join("")}</div>`;
            return `<p>${texteHtml(it.consigne || "Écris la lettre de chaque événement sous sa date.")}</p>${frise}${ev.map((x) => `<p><b>${x.lettre}.</b> ${texteHtml(x.texte)}</p>`).join("")}`;
          }
          case "legende": {
            const noms = colonneDroite(ex, i).map((x) => x.texte);
            const nom = (k) => liste(it.paires).filter(([g]) => g === k).map(([, d]) => liste(it.droite)[d]).join(", ");
            const lignes = liste(it.gauche).map((g, k) => `<p><b>${k + 1}.</b> ${texteHtml(g)} : ${r && nom(k) ? trouRempli(nom(k)) : TROU}</p>`).join("");
            return `<p>${texteHtml(it.consigne || "Écris le nom de chaque élément numéroté.")}</p><div class="croquis">Colle ou dessine ici le croquis, la carte ou le document, avec ses numéros.</div>${lignes}<div class="banque"><p>${noms.map((m2) => `<span>${texteHtml(m2)}</span>`).join(" ")}</p></div>`;
          }
          default:
            return texteHtml(it.question || it.affirmation || it.operation || "") + (r && it.reponse ? ` <span class="rep">${texteHtml(it.reponse)}</span>` : "");
        }
      }
      const TITRE_PARTIE = /^\s*#{1,6}\s+(?=\S)/;
      function partiesLecon(contenu) {
        const parties = [];
        texte(contenu).split(/\r?\n/).forEach((l) => {
          if (TITRE_PARTIE.test(l)) parties.push({ titre: l.replace(TITRE_PARTIE, "").trim(), texte: "" });
          else if (parties.length) parties[parties.length - 1].texte += `${l}
`;
          else parties.push({ titre: null, texte: `${l}
` });
        });
        return parties.map((p) => ({ ...p, texte: p.texte.trim() })).filter((p) => p.titre !== null || p.texte);
      }
      const assemblerParties = (parties) => parties.map((p) => [
        texte(p.titre).trim() ? `# ${texte(p.titre).replace(/\s+/g, " ").trim()}` : "",
        texte(p.texte).trim()
      ].filter(Boolean).join("\n")).filter(Boolean).join("\n\n");
      function trouverPassage(contenu, cite) {
        const plier = (t) => {
          const signes2 = [];
          const places2 = [];
          [...texte(t)].reduce((pos, c) => {
            const x = c === "\n" ? c : /\s/.test(c) ? " " : /[’‘`]/.test(c) ? "'" : /[«»“”"]/.test(c) ? "" : /[‐‑–—]/.test(c) ? "-" : c.toLowerCase();
            if (x && !(x === " " && signes2[signes2.length - 1] === " ")) {
              signes2.push(x);
              places2.push([pos, pos + c.length]);
            }
            return pos + c.length;
          }, 0);
          return { signes: signes2, places: places2 };
        };
        const { signes, places } = plier(contenu);
        const cherche = plier(cite).signes.join("").trim();
        for (const c of [cherche, cherche.replace(/[\s.…]+$/, "")]) {
          const voulu = [...c];
          if (voulu.length < 4) continue;
          const i = signes.findIndex((_, k) => voulu.every((x, j) => signes[k + j] === x));
          if (i >= 0) return contenu.slice(places[i][0], places[i + voulu.length - 1][1]);
        }
        return "";
      }
      const PARTIE_MOTS = /mots à connaître/i;
      const sansTitres = (t) => texte(t).split("\n").filter((l) => !TITRE_PARTIE.test(l)).join("\n");
      function trousLecon(contenu, motsCles, a) {
        const echappeRe = (m2) => m2.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const mots = [...new Set(liste(motsCles).map(texte).map((m2) => m2.trim()).filter(Boolean))].sort((x, y) => y.length - x.length);
        if (!mots.length) return null;
        const motif = new RegExp(`(?<!\\p{L})(${mots.map(echappeRe).join("|")})(?!\\p{L})`, "giu");
        const morceaux = [];
        const vus = /* @__PURE__ */ new Set();
        let pos = 0;
        for (const m2 of contenu.matchAll(motif)) {
          if (TITRE_PARTIE.test(contenu.slice(contenu.lastIndexOf("\n", m2.index) + 1))) continue;
          const cle = m2[0].toLowerCase();
          if (a.unTrouParMot && vus.has(cle)) continue;
          vus.add(cle);
          if (m2.index > pos) morceaux.push({ texte: contenu.slice(pos, m2.index) });
          morceaux.push({ trou: m2[0], indice: a.premiereLettre ? m2[0].charAt(0) : "" });
          pos = m2.index + m2[0].length;
        }
        if (pos < contenu.length) morceaux.push({ texte: contenu.slice(pos) });
        return { morceaux, mots: [...vus].map((c) => mots.find((m2) => m2.toLowerCase() === c) || c) };
      }
      function alternerPhrases(html, depart) {
        let n = depart;
        const sortie = phrases(html).filter((x) => x.trim()).map((x) => `<span style="color:${COULEURS_ALTERNEES[n++ % 2]}">${x}</span>`).join(" ");
        return { html: sortie, suivant: n };
      }
      const motsCliquables = (t) => t.split("\n").map((l) => TITRE_PARTIE.test(l) ? echapper(l) : l.split(/(\p{L}[\p{L}\p{M}'’-]*\p{L}|\p{L})/u).map((x, k) => k % 2 && x.length > 1 ? `<span class="mot" data-mot="${echapper(x)}">${echapper(x)}</span>` : echapper(x)).join("")).join("\n");
      function leconHtml(bloc, a, r, cle, choixMots) {
        const contenu = texte(bloc.contenu).trim();
        if (!contenu) return "";
        const trous = a.leconATrous ? trousLecon(contenu, bloc.motsCles, a) : null;
        const cliquable = choixMots && a.leconATrous;
        const morceaux = trous ? trous.morceaux : cliquable ? [{ texte: contenu }] : null;
        const attr = (m2) => cliquable ? ` data-mot="${echapper(m2.trou)}" title="Cliquer pour remontrer ce mot"` : "";
        const html = morceaux ? morceaux.map((m2) => m2.texte !== void 0 ? cliquable ? motsCliquables(m2.texte) : echapper(m2.texte) : r ? `<span class="trou rep"${attr(m2)}>${echapper(m2.trou)}</span>` : `<span class="trou${m2.indice ? " indice" : ""}" role="img" aria-label="à compléter"${attr(m2)}>${echapper(m2.indice)}</span>`).join("") : echapper(contenu);
        let n = 0;
        let mots = false;
        const corps = html.split(/\n\s*\n|\n/).filter((p) => p.trim()).map((p) => {
          if (TITRE_PARTIE.test(p)) {
            mots = PARTIE_MOTS.test(p);
            return `<h3>${p.replace(TITRE_PARTIE, "")}</h3>`;
          }
          if (mots) p = p.replace(/^(.{1,200}?)(\s:\s)/, "<strong>$1</strong>$2");
          if (!a.alternerCouleurs) return `<p>${p}</p>`;
          const x = alternerPhrases(p, n);
          n = x.suivant;
          return `<p>${x.html}</p>`;
        }).join("");
        const banque = trous && a.banqueDeMots ? `<div class="banque"><p>${melanger(trous.mots, contenu).map((m2) => `<span>${echapper(m2)}</span>`).join(" ")}</p></div>` : "";
        const consigne = trous ? `<div class="consigne"><p>✏️ <strong>Complète</strong> la leçon${a.banqueDeMots ? " avec les mots de la liste" : ""}.</p></div>` : "";
        return `<section class="lecon" data-edit="lecon-${cle}"><h2>${echapper(bloc.titre || "Leçon")}</h2>${consigne}${banque}<div class="texte-lecon">${corps}</div></section>`;
      }
      const refSource = (source) => {
        const m2 = /^\s*(L\d+(?:\s*(?:[-–,à]|et)\s*L?\d+)*)/.exec(texte(source));
        return m2 ? m2[1].replace(/\s+/g, " ") : "";
      };
      function documentHtml(ex) {
        const o = ex.orientation;
        if (!o || !o.extrait) return "";
        const lignes = texte(o.extrait).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        return `<div class="document"><h3>📄 ${texteHtml(o.document || "Document")}</h3><ol>${lignes.map((l) => `<li>${texteHtml(l)}</li>`).join("")}</ol></div>`;
      }
      function exerciceHtml(ex, numero, total, a, o) {
        const titre = total > 1 ? `<h3>Exercice ${numero} · ${texteHtml(sansGras(ex.titre || ""))}</h3>` : "";
        const banque = ex.type === "texte_a_trous" && a.banqueDeMots ? `<div class="banque"><p>${banqueDeMots(ex).map((m2) => `<span>${texteHtml(m2)}</span>`).join(" ")}</p></div>` : "";
        const items = liste(ex.items).map((it, i) => {
          const aide = o.aides && it.aide ? `<p class="aide">💡 ${texteHtml(it.aide)}</p>` : "";
          const ref = o.corrige && refSource(it.source) ? ` <span class="rep source-rep">(${echapper(refSource(it.source))})</span>` : "";
          return `<li data-edit="it-${o.cle}-${i}">${itemHtml(ex, i, a, o.corrige)}${ref}${aide}</li>`;
        }).join("\n");
        const consigne = consigneDe(ex);
        return `<section class="exercice" data-edit="ex-${o.cle}">${titre}${o.document !== false ? documentHtml(ex) : ""}${consigne ? `<div class="consigne"><p><span aria-hidden="true">${PICTO[ex.type] || ""}</span> ${consigneHtml(ex, a.consigneGras)}</p></div>` : ""}${banque}<ol class="items">${items}</ol></section>`;
      }
      function style(a) {
        const fond = a.fondDoux ? "#fbf7ee" : "#ffffff";
        return `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: ${fond}; }
  body { font-family: ${POLICES[a.police].css}; font-size: ${a.taille}pt; line-height: ${a.interligne};
    letter-spacing: ${a.espaceLettres}em; word-spacing: ${a.espaceMots}em;
    color: #1b2430; hyphens: none; text-align: left; }
  main { max-width: 210mm; margin: 0 auto; padding: 10mm; }
  h1, h2, h3 { color: #2f5d8a; line-height: 1.3; margin: 0 0 .4em; font-size: 1.3em; }
  h2 { font-size: 1.15em; margin-top: 1em; }
  h3 { font-size: 1.1em; margin-top: 1.2em; }
  h1, h2, h3, .consigne { break-after: avoid; }
  .consigne, .banque, .code, .frise { break-inside: avoid; }
  .meta { font-size: .85em; margin: 0 0 .6em; }
  .consigne { border: 2px solid #2f5d8a; border-radius: 6px; padding: .5em .8em; margin: 1em 0; }
  .consigne p, .banque p { margin: 0; }
  .banque { border: 2px dashed #5b6878; border-radius: 6px; padding: .5em .8em; margin: 1em 0; }
  .banque span { display: inline-block; margin-right: 1.4em; }
  .texte-lecon h3:first-child { margin-top: 0; }
  .texte-lecon p { margin: 0 0 ${a.espaceParagraphes}em; }
  ${a.alternerCouleurs ? `.items > li:nth-child(odd) { color: ${COULEURS_ALTERNEES[0]}; } .items > li:nth-child(even) { color: ${COULEURS_ALTERNEES[1]}; }` : ""}
  .frac { display: inline-flex; flex-direction: column; align-items: stretch; vertical-align: middle; text-align: center; line-height: 1.15; font-size: .92em; margin: 0 .12em; letter-spacing: 0; }
  .frac > span:first-child { border-bottom: .09em solid currentColor; padding: 0 .2em .05em; }
  .frac > span:last-child { padding: .05em .2em 0; }
  @media screen {
    .mot[data-mot] { cursor: pointer; border-radius: 3px; }
    .mot[data-mot]:hover { background: #e0e7ff; box-shadow: 0 0 0 2px #e0e7ff; }
    .trou[data-mot] { cursor: pointer; }
    .trou[data-mot]:hover { outline: 2px solid #7a4a1e; outline-offset: 1px; }
  }
  .trou.indice { height: auto; min-height: 1em; vertical-align: baseline; line-height: 1.1; padding-left: .15em; font-weight: bold; }
  @media screen {
    [data-edit] { cursor: pointer; border-radius: 4px; }
    [data-edit]:hover:not(:has([data-edit]:hover)) { outline: 2px dashed #bd9468; outline-offset: 3px; }
    [data-edit].en-edition { outline: 3px solid #7a4a1e; outline-offset: 3px; background: rgba(122, 74, 30, .06); }
  }
  .lecon { margin-bottom: 1.5em; }
  ol { margin: 0; padding-left: 2em; }
  li { margin: 0 0 ${Math.max(0.3, a.espaceParagraphes)}em; padding: .2em .4em; break-inside: avoid; }
  li p { margin: .25em 0; }
  .trou { display: inline-block; min-width: 5em; height: 1em; border-bottom: 2px solid currentColor; margin: 0 .2em; }
  .case { display: inline-block; width: .85em; height: .85em; border: 2px solid currentColor; margin-right: .5em; vertical-align: -.08em; }
  .vf { display: inline-block; margin-right: 2em; }
  .aide { font-size: .9em; }
  .pose { height: 7em; border: 1px solid #9aa5b1; margin: .4em 0; max-width: 14em; background: #fff; }
  .ligne { border-bottom: 2px solid #9aa5b1; height: 2em; }
  .relier { position: relative; display: grid; grid-template-columns: 1fr 6em 1fr; row-gap: .7em; align-items: center; margin: .5em 0; break-inside: avoid; }
  .relier .rg { display: flex; justify-content: space-between; align-items: center; gap: .8em; }
  .relier .rd { display: flex; align-items: center; gap: .8em; }
  .point-relier { font-size: .9em; line-height: 1; }
  .relier svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
  .relier line { stroke: #1e7d32; stroke-width: 2.5; stroke-linecap: round; }
  .espaces { display: flex; flex-wrap: wrap; gap: .6em 2.6em; margin: .5em 0 .3em; }
  .espaces span { padding: .15em .35em; }
  .surligner { word-spacing: .5em; line-height: ${Math.max(a.interligne, 1.8)}; }
  .code { display: flex; flex-wrap: wrap; gap: .3em 1.6em; margin: .3em 0; }
  .pastille { display: inline-block; width: 1em; height: 1em; border-radius: 50%; border: 1px solid #1b2430; vertical-align: -.12em; margin-right: .35em; }
  .a-colorier { display: inline-block; border: 2px solid #1b2430; border-radius: .5em; padding: .35em .8em; background: #fff; }
  .frise { display: grid; gap: 0; margin: .6em 0; }
  .frise .date { border-top: 3px solid #1b2430; padding: .3em .3em 0; text-align: center; font-weight: bold; position: relative; }
  .frise .date::before { content: ""; position: absolute; left: 50%; top: -.55em; height: .8em; border-left: 3px solid #1b2430; }
  .frise .boite { border: 2px solid #5b6878; height: 2em; margin: .3em auto 0; width: 2.6em; background: #fff; }
  .croquis { border: 2px dashed #9aa5b1; height: 9em; display: flex; align-items: center; justify-content: center; color: #5b6878; font-size: .85em; margin: .4em 0; text-align: center; padding: .5em; }
  .document { border: 2px solid #5b6878; border-radius: 6px; padding: .5em .8em; margin: 1em 0; break-inside: avoid; }
  .document h3 { margin: 0 0 .3em; color: #1b2430; }
  .document ol { list-style: none; padding: 0; margin: 0; counter-reset: ligne; }
  .document li { margin: 0; padding: 0 0 0 2.6em; position: relative; counter-increment: ligne; }
  .document li::before { content: "L" counter(ligne); position: absolute; left: 0; font-size: .75em; color: #5b6878; top: .3em; }
  .source-rep { font-size: .8em; }
  .rep { color: #1e7d32; font-weight: bold; }
  .trou.rep { height: auto; min-width: 0; text-align: center; padding: 0 .3em; }
  .case.coche { position: relative; border-color: #1e7d32; }
  .case.coche::after { content: "✔"; position: absolute; left: -.05em; top: -.5em; font-size: 1.35em; line-height: 1; color: #1e7d32; }
  .entoure { outline: 3px solid #1e7d32; outline-offset: 1px; border-radius: 1em; }
  .surligne { background: #ffe14d; color: inherit; padding: 0 .1em; }
  .barre { text-decoration: line-through #1e7d32 3px; }
  .ligne.rep { height: auto; min-height: 2em; display: flex; align-items: flex-end; padding: 0 .3em; }
  .boite.rep { height: auto; min-height: 2em; display: flex; align-items: center; justify-content: center; }
  h1 .rep { font-size: .8em; }
  @page { size: A4; margin: 0; }
  @media print {
    html, body { background: ${fond}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    main { max-width: none; padding: 14mm 15mm; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  }`;
      }
      function ficheHtml(fiche, options, reglages, base) {
        const a = normaliser(reglages);
        const o = { corrige: false, aides: false, ...options || {} };
        const exos = exercicesDe(fiche);
        let numero = 0;
        const avecLecon = liste(fiche.blocs).some((b) => b.type === "lecon" && texte(b.contenu).trim());
        const extraitsVus = /* @__PURE__ */ new Set();
        const corps = liste(fiche.blocs).map((b, bi) => {
          if (b.type === "lecon") return leconHtml(b, a, o.corrige, bi, o.choixMots);
          if (b.type !== "exercices") return "";
          return liste(b.resultats).map((r, ri) => {
            if (!r || !r.exercise) return "";
            const extrait = texte(r.exercise.orientation && r.exercise.orientation.extrait);
            const montrer = !!extrait && !avecLecon && !extraitsVus.has(extrait);
            extraitsVus.add(extrait);
            return exerciceHtml(r.exercise, ++numero, exos.length, a, { ...o, document: montrer, cle: `${bi}-${ri}` });
          }).join("\n");
        }).join("\n");
        const meta = [fiche.niveau, fiche.matiere].filter(Boolean).map(echapper).join(" · ");
        return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${echapper(fiche.titre)}${o.corrige ? " (corrigé)" : ""}</title>
<style>${style(a)}</style>
</head>
<body><main>
<p class="meta">Nom : ________________ &nbsp; Prénom : ________________<br>Classe : __________ &nbsp; Date : ____________</p>
<h1>${fractionsHtml(echapper(fiche.titre))}${o.corrige ? ' <span class="rep">· Corrigé</span>' : ""}</h1>
${meta ? `<p class="meta">${meta}</p>` : ""}
${fractionsHtml(corps)}
</main>${o.corrige ? `<script>${TRACER_TRAITS}</script>` : ""}</body>
</html>
`;
      }
      const TRACER_TRAITS = `(function(){
  function tracer(){document.querySelectorAll('.relier[data-paires]').forEach(function(r){
    var ancien=r.querySelector('svg');if(ancien)ancien.remove();
    var b=r.getBoundingClientRect(),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    r.getAttribute('data-paires').split(',').filter(Boolean).forEach(function(p){
      var x=p.split('-'),a=r.querySelector('[data-g="'+x[0]+'"]'),c=r.querySelector('[data-d="'+x[1]+'"]');if(!a||!c)return;
      var ra=a.getBoundingClientRect(),rc=c.getBoundingClientRect(),l=document.createElementNS(ns,'line');
      l.setAttribute('x1',ra.left+ra.width/2-b.left);l.setAttribute('y1',ra.top+ra.height/2-b.top);
      l.setAttribute('x2',rc.left+rc.width/2-b.left);l.setAttribute('y2',rc.top+rc.height/2-b.top);svg.appendChild(l);});
    r.appendChild(svg);});}
  tracer();window.addEventListener('resize',tracer);window.addEventListener('beforeprint',tracer);
  if(document.fonts)document.fonts.ready.then(tracer);
})();`;
      const VERT = "1E7D32";
      const sg = (t, extra) => ({ t: texte(t), ...extra || {} });
      const rep = (t) => sg(t, { c: VERT, g: true });
      const sgGras = (t, extra) => decouperGras(t).map((x, k) => sg(x, k % 2 ? { ...extra, g: true } : extra)).filter((m2) => m2.t);
      const TR = "________";
      function itemLignes(ex, i, a, r) {
        const it = ex.items[i] || {};
        const case_ = (coche) => coche ? rep("☑ ") : sg("☐ ");
        switch (ex.type) {
          case "texte_a_trous":
            return [liste(it.segments).flatMap((x) => typeof x === "string" ? sgGras(x) : [r ? rep(x.trou) : sg(TR)])];
          case "qcm":
            return [sgGras(it.question), ...choixAffiches(ex, i).map((c) => [case_(r && c.bonne), ...r && c.bonne ? [rep(sansGras(c.texte))] : sgGras(c.texte)])];
          case "calcul":
            return [[...sgGras(it.operation), sg(" = "), r ? rep(it.reponse) : sg(TR)]];
          case "vrai_faux": {
            const v = it.reponse;
            return [sgGras(it.affirmation), [case_(r && v === true), sg("Vrai", r && v === true ? { c: VERT, g: true } : {}), sg("        "), case_(r && v === false), sg("Faux", r && v === false ? { c: VERT, g: true } : {})]];
          }
          case "reponse_courte":
            return [sgGras(it.question), [r ? rep(it.reponse) : sg(TR + TR + TR + TR)]];
          case "entourer": {
            const bonnes = bonnesIndices(it);
            return [sgGras(it.question), choixEntourer(ex, i).flatMap((c, k) => [...k ? [sg("      ")] : [], r && bonnes.includes(c.origine) ? rep(`( ${sansGras(c.texte)} )`) : sg(sansGras(c.texte))])];
          }
          case "surligner":
            return [liste(it.segments).flatMap((x) => typeof x === "string" ? sgGras(x) : [sg(x.cible, r ? { surligne: true } : {})])];
          case "barrer_intrus":
            return [listeIntrus(ex, i).flatMap((c, k) => [...k ? [sg("      ")] : [], r && c.origine === it.intrus ? sg(c.texte, { barre: true, c: VERT, g: true }) : sg(c.texte)])];
          case "colorier": {
            const code = liste(it.code);
            return [
              code.flatMap((c, k) => [...k ? [sg("   ;   ")] : [], sg(c.couleur, { g: true, c: (TEINTES[c.couleur] || "#000000").slice(1) }), sg(` = ${texte(c.categorie)}`)]),
              liste(it.elements).flatMap((e, k) => {
                const c = code[liste(it.reponses)[k]];
                return [...k ? [sg("      ")] : [], r && c ? sg(`${e} (${c.couleur})`, { g: true, c: (TEINTES[c.couleur] || "#1E7D32").slice(1) }) : sg(`[ ${e} ]`)];
              })
            ];
          }
          case "association": {
            const d = colonneDroite(ex, i);
            const n = Math.max(liste(it.gauche).length, d.length);
            const lettreDe = (g) => {
              const p = liste(it.paires).find(([x2]) => x2 === g);
              const x = p && d.find((e) => e.origines.includes(p[1]));
              return x ? x.lettre : "";
            };
            return [...it.consigne ? [sgGras(it.consigne)] : [], {
              relier: Array.from({ length: n }, (_, k) => ({
                g: liste(it.gauche)[k] !== void 0 ? `${k + 1}. ${sansGras(liste(it.gauche)[k])}` : "",
                gRep: r && liste(it.gauche)[k] !== void 0 ? lettreDe(k) : "",
                d: d[k] ? `${d[k].lettre}. ${sansGras(d[k].texte)}` : ""
              }))
            }];
          }
          case "frise": {
            const ev = colonneDroite(ex, i);
            const dates = datesFrise(ex, i);
            return [
              sgGras(it.consigne || "Écris la lettre de chaque événement sous sa date."),
              dates.flatMap((dt, k) => {
                const p = liste(it.paires).find(([g]) => g === dt.origine);
                const x = p && ev.find((e) => e.origines.includes(p[1]));
                return [...k ? [sg("      ")] : [], sg(`${dt.texte} : `, { g: true }), r && x ? rep(x.lettre) : sg("___")];
              }),
              ...ev.map((x) => [sg(`${x.lettre}. `, { g: true }), ...sgGras(x.texte)])
            ];
          }
          case "legende":
            return [
              sgGras(it.consigne || "Écris le nom de chaque élément numéroté."),
              ...liste(it.gauche).map((g, k) => {
                const p = liste(it.paires).find(([x]) => x === k);
                return [sg(`${k + 1}. ${sansGras(g)} : `), r && p ? rep(liste(it.droite)[p[1]]) : sg(TR)];
              }),
              [sg("Noms : ", { g: true }), sg(colonneDroite(ex, i).map((x) => x.texte).join("   ·   "))]
            ];
          default:
            return [sgGras(it.question || it.affirmation || it.operation || "")];
        }
      }
      function consigneMorceaux(ex, a) {
        const t = sansGras(consigneDe(ex));
        if (!a.consigneGras) return [sg(t)];
        const mots = (ex.consigne && liste(ex.consigne.motsCles).length ? ex.consigne.motsCles : VERBES).filter(Boolean);
        const motif = [...mots].sort((x, y) => y.length - x.length).map((m2) => texte(m2).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
        return t.split(new RegExp(`(?<!\\p{L})(${motif})(?!\\p{L})`, "gu")).map((m2, k) => sg(m2, k % 2 ? { g: true } : {})).filter((m2) => m2.t);
      }
      function leconLignes(b, a, r) {
        const contenu = texte(b.contenu).trim();
        const trous = a.leconATrous ? trousLecon(contenu, b.motsCles, a) : null;
        const morceaux = trous ? trous.morceaux : [{ texte: contenu }];
        const paragraphes = [[]];
        let n = 0;
        const couleur = () => a.alternerCouleurs ? { c: COULEURS_ALTERNEES[n % 2].slice(1) } : {};
        for (const m2 of morceaux) {
          if (m2.texte === void 0) {
            paragraphes[paragraphes.length - 1].push(r ? rep(m2.trou) : sg(`${m2.indice}${TR}`, { ...couleur(), g: !!m2.indice }));
            continue;
          }
          m2.texte.split(/(\n+)/).forEach((bout) => {
            if (/^\n+$/.test(bout)) {
              paragraphes.push([]);
              return;
            }
            const ici = paragraphes[paragraphes.length - 1];
            if (!ici.length && TITRE_PARTIE.test(bout)) {
              ici.push(sg(bout.replace(TITRE_PARTIE, "").trim()));
              ici.titre = true;
              return;
            }
            bout.split(/(?<=[.!?…»])(?<!(?:^|[\s(])(?:av|apr|M|Mme|Mlle|Dr|St|Ste|cf|p|ex|env|vol|ch|n°)\.)(\s+)(?=[A-ZÀ-ÖØ-Ý«"(0-9])/u).forEach((x, k) => {
              if (k % 2) {
                paragraphes[paragraphes.length - 1].push(sg(x));
                n++;
                return;
              }
              if (x) paragraphes[paragraphes.length - 1].push(sg(x, couleur()));
            });
          });
        }
        let mots = false;
        paragraphes.forEach((p) => {
          if (p.titre) {
            mots = PARTIE_MOTS.test(p.map((m2) => m2.t).join(""));
            return;
          }
          const k = mots ? p.findIndex((m2) => /\s:\s/.test(m2.t)) : -1;
          if (k < 0) return;
          const i = p[k].t.search(/\s:\s/);
          p.splice(0, k + 1, ...p.slice(0, k).map((m2) => ({ ...m2, g: true })), ...i ? [{ ...p[k], t: p[k].t.slice(0, i), g: true }] : [], { ...p[k], t: p[k].t.slice(i) });
        });
        return { trous, paragraphes: paragraphes.filter((p) => p.some((m2) => m2.t.trim())) };
      }
      function ficheVersLignes(fiche, options, reglages) {
        const a = normaliser(reglages);
        const o = { corrige: true, aides: false, ...options || {} };
        const lignes = [];
        const L = (style2, segs, extra) => lignes.push({ style: style2, segs: Array.isArray(segs) ? segs : [sg(segs)], ...extra || {} });
        const exos = exercicesDe(fiche);
        const avecLecon = liste(fiche.blocs).some((b) => b.type === "lecon" && texte(b.contenu).trim());
        const meta = [fiche.niveau, fiche.matiere].filter(Boolean).join(" · ");
        const version = (r) => {
          L("meta", "Nom : ________________     Prénom : ________________", r ? { sautDePage: true } : {});
          L("meta", "Classe : __________     Date : ____________");
          L("titre", [sg(fiche.titre), ...r ? [sg("  · Corrigé", { c: VERT })] : []]);
          if (meta) L("meta", meta);
          let numero = 0;
          const extraitsVus = /* @__PURE__ */ new Set();
          for (const b of liste(fiche.blocs)) {
            if (b.type === "lecon" && texte(b.contenu).trim()) {
              L("titre2", texte(b.titre || "Leçon"));
              const { trous, paragraphes } = leconLignes(b, a, r);
              if (trous) {
                L("consigne", [sg("✏️ "), sg("Complète", { g: true }), sg(` la leçon${a.banqueDeMots ? " avec les mots de la liste" : ""}.`)]);
                if (a.banqueDeMots) L("banque", melanger(trous.mots, texte(b.contenu).trim()).join("      "));
              }
              paragraphes.forEach((p) => L(p.titre ? "titre3" : "texte", p));
              continue;
            }
            liste(b.resultats).forEach((res) => {
              if (!res || !res.exercise) return;
              const ex = res.exercise;
              numero++;
              if (exos.length > 1) L("titre3", `Exercice ${numero} · ${sansGras(ex.titre || "")}`);
              const extrait = texte(ex.orientation && ex.orientation.extrait);
              if (extrait && !avecLecon && !extraitsVus.has(extrait)) {
                L("document", [sg("📄 " + texte(ex.orientation.document || "Document"), { g: true })]);
                extrait.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l, k) => L("document", [sg(`L${k + 1}   `, { c: "5B6878" }), sg(l)]));
              }
              extraitsVus.add(extrait);
              if (consigneDe(ex)) L("consigne", [sg(`${PICTO[ex.type] || ""} `), ...consigneMorceaux(ex, a)]);
              if (ex.type === "texte_a_trous" && a.banqueDeMots) L("banque", banqueDeMots(ex).map(sansGras).join("      "));
              liste(ex.items).forEach((it, i) => {
                const couleur = a.alternerCouleurs ? COULEURS_ALTERNEES[i % 2].slice(1) : void 0;
                const ref = r && refSource(it.source) ? [sg(`  (${refSource(it.source)})`, { c: VERT })] : [];
                itemLignes(ex, i, a, r).forEach((l, j) => {
                  if (l && l.relier) {
                    if (j === 0) L("question", `${i + 1}.`, { couleur });
                    L("relier", [], { rangees: l.relier, couleur });
                  } else {
                    L(j === 0 ? "question" : "texte", [...j === 0 ? [sg(`${i + 1}. `, { g: true })] : [], ...l, ...j === 0 ? ref : []], { couleur, retrait: j > 0 });
                  }
                });
                if (o.aides && it.aide) L("aide", `💡 ${sansGras(it.aide)}`);
              });
            });
          }
        };
        version(false);
        if (o.corrige) version(true);
        return lignes;
      }
      return {
        POLICES,
        REGLAGES_DEFAUT,
        CHOIX_MAX,
        decouperFractions,
        fractionsHtml,
        COULEURS_ALTERNEES,
        normaliser,
        melanger,
        choixAffiches,
        limiterChoix,
        trousLecon,
        sansTitres,
        partiesLecon,
        assemblerParties,
        trouverPassage,
        colonneDroite,
        datesFrise,
        anneeDe,
        corrigeTexte,
        ficheHtml,
        ficheVersLignes,
        consigneDe,
        exercicesDe,
        bonnesIndices,
        COULEURS: Object.keys(TEINTES)
      };
    });
  }
});

// en-ligne/sans-lecture.js
var require_sans_lecture = __commonJS({
  "en-ligne/sans-lecture.js"(exports, module) {
    async function lireDocument() {
      throw new Error("fichier non lu par le navigateur");
    }
    module.exports = { lireDocument };
  }
});

// notions.json
var require_notions = __commonJS({
  "notions.json"(exports, module) {
    module.exports = [
      {
        id: "fr-cp-conj-etre-avoir",
        matiere: "francais",
        niveau: "CP",
        domaine: "Conjugaison",
        titre: "Être et avoir au présent",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-gram-phrase",
        matiere: "francais",
        niveau: "CP",
        domaine: "Grammaire",
        titre: "Reconnaître une phrase",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-gram-nom-verbe",
        matiere: "francais",
        niveau: "CP",
        domaine: "Grammaire",
        titre: "Distinguer le nom et le verbe",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-orth-majuscule",
        matiere: "francais",
        niveau: "CP",
        domaine: "Orthographe",
        titre: "La majuscule",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-orth-sons",
        matiere: "francais",
        niveau: "CP",
        domaine: "Orthographe",
        titre: "Encoder une syllabe simple",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-comp-info",
        matiere: "francais",
        niveau: "CP",
        domaine: "Compréhension",
        titre: "Trouver une information explicite",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cp-comp-personnage",
        matiere: "francais",
        niveau: "CP",
        domaine: "Compréhension",
        titre: "Identifier le personnage",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cp-lex-famille",
        matiere: "francais",
        niveau: "CP",
        domaine: "Lexique",
        titre: "Mots de la même famille",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cp-ecr-phrase",
        matiere: "francais",
        niveau: "CP",
        domaine: "Écriture",
        titre: "Écrire une phrase simple",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce1-conj-present-er",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Conjugaison",
        titre: "Présent des verbes en -er",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-conj-etre-avoir-aller",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Conjugaison",
        titre: "Être et avoir au présent",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-conj-passe-compose",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Conjugaison",
        titre: "Passé composé des verbes en -er avec avoir",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-gram-sujet",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Grammaire",
        titre: "Identifier le sujet",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-gram-phrases",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Grammaire",
        titre: "Types de phrases",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-gram-determinants",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Grammaire",
        titre: "Les déterminants le, la, un, une, des",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-ce1-orth-gn",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Orthographe",
        titre: "Accord dans le groupe nominal",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-orth-a-et",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Orthographe",
        titre: "a / à et et / est",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-orth-muettes",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Orthographe",
        titre: "Lettres muettes fréquentes",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-comp-recit",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Compréhension",
        titre: "Personnages, lieu et moment",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce1-comp-inference",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Compréhension",
        titre: "Une inférence simple",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce1-lex-ordre",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Lexique",
        titre: "Ordre alphabétique",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce1-lex-contraires",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Lexique",
        titre: "Mots de sens contraire",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce1-ecr-lignes",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Écriture",
        titre: "Écrire trois à cinq phrases",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce2-conj-present",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Conjugaison",
        titre: "Présent : verbes en -er et verbes fréquents",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-conj-imparfait",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Conjugaison",
        titre: "Imparfait des verbes en -er",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-conj-futur",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Conjugaison",
        titre: "Futur des verbes en -er",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-conj-passe-compose",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Conjugaison",
        titre: "Passé composé avec avoir ou être",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-gram-nature",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Grammaire",
        titre: "Nom, verbe, adjectif",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-gram-adjectif",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Grammaire",
        titre: "L'adjectif qualificatif",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-gram-pronoms",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Grammaire",
        titre: "Pronoms personnels sujets",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-ce2-orth-homophones",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Orthographe",
        titre: "Homophones a/à, et/est, on/ont, son/sont",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-orth-sv",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Orthographe",
        titre: "Accord du verbe avec le sujet",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-orth-gn",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Orthographe",
        titre: "Accords dans un groupe nominal plus long",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-comp-schema",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Compréhension",
        titre: "Situation initiale et situation finale",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce2-comp-connecteurs",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Compréhension",
        titre: "Connecteurs de temps",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce2-lex-prefixes",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Lexique",
        titre: "Préfixes dé-, re-, in-",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce2-lex-dictionnaire",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Lexique",
        titre: "Chercher un mot dans le dictionnaire",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce2-ecr-recit",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Écriture",
        titre: "Un récit court avec connecteurs",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm1-conj-present",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Conjugaison",
        titre: "Présent des trois groupes",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-conj-imparfait",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Conjugaison",
        titre: "Former l'imparfait",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-conj-futur",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Conjugaison",
        titre: "Futur de être, avoir, aller, faire",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-conj-pc-accord",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Conjugaison",
        titre: "Accord du participe avec être",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-gram-cod",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Repérer le COD",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-gram-cc",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Repérer un complément circonstanciel",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-gram-classes",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Classes de mots de la phrase",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-orth-pp-etre",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Orthographe",
        titre: "Participe passé avec être",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-orth-homophones",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Orthographe",
        titre: "ce/se, ces/ses, c'est/s'est, on/ont",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-orth-pluriels",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Orthographe",
        titre: "Pluriels particuliers fréquents",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-comp-implicite",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Compréhension",
        titre: "Explicite et implicite",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm1-comp-narrateur",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Compréhension",
        titre: "Qui raconte ?",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm1-lex-figure",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Lexique",
        titre: "Sens propre et sens figuré",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm1-lex-synonymes",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Lexique",
        titre: "Choisir un synonyme",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm1-ecr-paragraphe",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Écriture",
        titre: "Un paragraphe avec une idée",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm2-conj-imparfait-pc",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Conjugaison",
        titre: "Imparfait et passé composé dans un récit",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-conj-pqp",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Conjugaison",
        titre: "Le plus-que-parfait",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-conj-conditionnel",
        matiere: "francais",
        niveau: "6e",
        domaine: "Conjugaison",
        titre: "Conditionnel présent des verbes en -er",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-conj-imperatif",
        matiere: "francais",
        niveau: "6e",
        domaine: "Conjugaison",
        titre: "Impératif présent",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-gram-cod-coi",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "COD et COI",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-gram-verbes",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Phrase simple et phrase complexe",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-gram-relative",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "La proposition relative en qui ou que",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-orth-pp-avoir",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Orthographe",
        titre: "Participe passé avec avoir",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-orth-homophones",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Orthographe",
        titre: "leur/leurs, ou/où, la/l'a/là",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-orth-sujet-eloigne",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Orthographe",
        titre: "Accord quand le sujet est éloigné",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-comp-documentaire",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Compréhension",
        titre: "Lire un texte documentaire court",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm2-comp-point-de-vue",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Compréhension",
        titre: "Le point de vue d'un personnage",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm2-lex-racines",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Lexique",
        titre: "Racines fréquentes",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm2-lex-registres",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Lexique",
        titre: "Familier, courant, soutenu",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm2-ecr-texte",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Écriture",
        titre: "Un texte en trois temps",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-6e-conj-systeme",
        matiere: "francais",
        niveau: "6e",
        domaine: "Conjugaison",
        titre: "Système de l'indicatif",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-conj-valeurs",
        matiere: "francais",
        niveau: "6e",
        domaine: "Conjugaison",
        titre: "Valeurs de l'imparfait et du passé composé",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-gram-fonctions",
        matiere: "francais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Fonctions autour du verbe",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-gram-classes",
        matiere: "francais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Classes grammaticales",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-gram-coordination",
        matiere: "francais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Juxtaposition et coordination",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-6e-orth-pp",
        matiere: "francais",
        niveau: "6e",
        domaine: "Orthographe",
        titre: "Accord du participe passé",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-orth-homophones",
        matiere: "francais",
        niveau: "6e",
        domaine: "Orthographe",
        titre: "Homophones grammaticaux fréquents",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-comp-schema",
        matiere: "francais",
        niveau: "6e",
        domaine: "Compréhension",
        titre: "Schéma narratif d'un extrait",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-6e-comp-consigne",
        matiere: "francais",
        niveau: "6e",
        domaine: "Compréhension",
        titre: "Comprendre une consigne",
        types: [
          "qcm",
          "reponse_courte"
        ]
      },
      {
        id: "fr-6e-lex-formation",
        matiere: "francais",
        niveau: "6e",
        domaine: "Lexique",
        titre: "Préfixe, suffixe, composition",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-6e-lex-contexte",
        matiere: "francais",
        niveau: "6e",
        domaine: "Lexique",
        titre: "Sens d'un mot en contexte",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-6e-ecr-paragraphe",
        matiere: "francais",
        niveau: "6e",
        domaine: "Écriture",
        titre: "Paragraphe de récit ou d'explication",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-6e-oral-lecture",
        matiere: "francais",
        niveau: "6e",
        domaine: "Oral",
        titre: "Lire en respectant la ponctuation",
        types: [
          "qcm",
          "reponse_courte"
        ]
      },
      {
        id: "fr-5e-conj-subjonctif",
        matiere: "francais",
        niveau: "4e",
        domaine: "Conjugaison",
        titre: "Subjonctif présent des verbes fréquents",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-conj-passive",
        matiere: "francais",
        niveau: "4e",
        domaine: "Conjugaison",
        titre: "Voix passive au présent",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-5e-gram-expansions",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Expansions du nom",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-gram-discours",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Paroles au discours direct",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-orth-pp",
        matiere: "francais",
        niveau: "5e",
        domaine: "Orthographe",
        titre: "Participe passé et COD antéposé",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-orth-terminaisons",
        matiere: "francais",
        niveau: "5e",
        domaine: "Orthographe",
        titre: "Ne pas confondre -é, -er, -ais, -ait",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-comp-indice",
        matiere: "francais",
        niveau: "5e",
        domaine: "Compréhension",
        titre: "Justifier une inférence",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-5e-comp-genre",
        matiere: "francais",
        niveau: "5e",
        domaine: "Compréhension",
        titre: "Indices d'un récit",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-5e-lex-figures",
        matiere: "francais",
        niveau: "5e",
        domaine: "Lexique",
        titre: "Comparaison et métaphore",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-5e-ecr-dialogue",
        matiere: "francais",
        niveau: "5e",
        domaine: "Écriture",
        titre: "Insérer un court dialogue",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-4e-conj-conditionnel",
        matiere: "francais",
        niveau: "4e",
        domaine: "Conjugaison",
        titre: "Valeurs du conditionnel",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-conj-subjonctif",
        matiere: "francais",
        niveau: "4e",
        domaine: "Conjugaison",
        titre: "Emplois du subjonctif",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-gram-subordonnees",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Repérer une subordonnée",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-gram-negation",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "La négation",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-orth-accords",
        matiere: "francais",
        niveau: "4e",
        domaine: "Orthographe",
        titre: "Accords dans la phrase complexe",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-orth-homophones",
        matiere: "francais",
        niveau: "4e",
        domaine: "Orthographe",
        titre: "quelque / quel que, quand / quant",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-comp-these",
        matiere: "francais",
        niveau: "4e",
        domaine: "Compréhension",
        titre: "Thèse et argument",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-4e-comp-enonciation",
        matiere: "francais",
        niveau: "4e",
        domaine: "Compréhension",
        titre: "Qui parle, et à qui ?",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-4e-lex-nuance",
        matiere: "francais",
        niveau: "4e",
        domaine: "Lexique",
        titre: "Nuance et connotation",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-4e-ecr-opinion",
        matiere: "francais",
        niveau: "4e",
        domaine: "Écriture",
        titre: "Un texte d'opinion court",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-conj-modes",
        matiere: "francais",
        niveau: "3e",
        domaine: "Conjugaison",
        titre: "Mode et intention",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-conj-pqp",
        matiere: "francais",
        niveau: "3e",
        domaine: "Conjugaison",
        titre: "Antériorité au passé",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-gram-analyse",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Principale et subordonnée",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-gram-indirect",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Discours indirect",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-3e-orth-revision",
        matiere: "francais",
        niveau: "3e",
        domaine: "Orthographe",
        titre: "Révision des accords majeurs",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-orth-participes",
        matiere: "francais",
        niveau: "3e",
        domaine: "Orthographe",
        titre: "Participes irréguliers fréquents",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-comp-corpus",
        matiere: "francais",
        niveau: "3e",
        domaine: "Compréhension",
        titre: "Lire un corpus court",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-lex-reformuler",
        matiere: "francais",
        niveau: "3e",
        domaine: "Lexique",
        titre: "Reformuler sans répéter",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-ecr-redaction",
        matiere: "francais",
        niveau: "3e",
        domaine: "Écriture",
        titre: "Un texte structuré pour le brevet",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-oral-expose",
        matiere: "francais",
        niveau: "3e",
        domaine: "Oral",
        titre: "Annoncer le plan d'un exposé",
        types: [
          "qcm",
          "reponse_courte"
        ]
      },
      {
        id: "fr-2nde-conj-recit",
        matiere: "francais",
        niveau: "2de",
        domaine: "Conjugaison",
        titre: "Temps du récit littéraire",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-2nde-gram-subordonnees",
        matiere: "francais",
        niveau: "2de",
        domaine: "Grammaire",
        titre: "Subordonnée relative ou conjonctive",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-2nde-gram-modalisation",
        matiere: "francais",
        niveau: "2de",
        domaine: "Grammaire",
        titre: "Repérer la modalisation",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-2nde-orth-accords",
        matiere: "francais",
        niveau: "2de",
        domaine: "Orthographe",
        titre: "Accords dans une phrase littéraire",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-2nde-comp-idee",
        matiere: "francais",
        niveau: "2de",
        domaine: "Compréhension",
        titre: "Idée directrice d'un extrait",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-2nde-comp-genres",
        matiere: "francais",
        niveau: "2de",
        domaine: "Compréhension",
        titre: "Roman, théâtre, poésie",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-2nde-lex-registres",
        matiere: "francais",
        niveau: "2de",
        domaine: "Lexique",
        titre: "Registres littéraires",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-2nde-ecr-analyse",
        matiere: "francais",
        niveau: "2de",
        domaine: "Écriture",
        titre: "Paragraphe d'analyse",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-2nde-oral-lecture",
        matiere: "francais",
        niveau: "2de",
        domaine: "Oral",
        titre: "Justifier une lecture à voix haute",
        types: [
          "qcm",
          "reponse_courte"
        ]
      },
      {
        id: "fr-1ere-comp-commentaire",
        matiere: "francais",
        niveau: "1re",
        domaine: "Compréhension",
        titre: "Mouvements d'un texte",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-1ere-comp-dissertation",
        matiere: "francais",
        niveau: "1re",
        domaine: "Compréhension",
        titre: "Lire un sujet de dissertation",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-1ere-gram-style",
        matiere: "francais",
        niveau: "1re",
        domaine: "Grammaire",
        titre: "Un fait de langue utile à l'analyse",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-1ere-gram-circonstancielles",
        matiere: "francais",
        niveau: "1re",
        domaine: "Grammaire",
        titre: "Subordonnées circonstancielles",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-1ere-conj-valeurs",
        matiere: "francais",
        niveau: "1re",
        domaine: "Conjugaison",
        titre: "Valeurs des temps dans un texte",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-1ere-orth-developpement",
        matiere: "francais",
        niveau: "1re",
        domaine: "Orthographe",
        titre: "Tenir les accords dans un développement",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-1ere-lex-figures",
        matiere: "francais",
        niveau: "1re",
        domaine: "Lexique",
        titre: "Figures et effet produit",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-1ere-ecr-introduction",
        matiere: "francais",
        niveau: "1re",
        domaine: "Écriture",
        titre: "Introduction de commentaire ou de dissertation",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-1ere-oral-explication",
        matiere: "francais",
        niveau: "1re",
        domaine: "Oral",
        titre: "Entrer dans une explication linéaire",
        types: [
          "qcm",
          "reponse_courte"
        ]
      },
      {
        id: "fr-tle-ecr-dissertation",
        matiere: "francais",
        niveau: "Tle",
        domaine: "Écriture",
        titre: "Méthode : structurer une dissertation",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-tle-ecr-synthese",
        matiere: "francais",
        niveau: "Tle",
        domaine: "Écriture",
        titre: "Méthode : synthétiser un document",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-tle-gram-phrase",
        matiere: "francais",
        niveau: "Tle",
        domaine: "Grammaire",
        titre: "Méthode : lire une phrase longue",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-tle-conj-concordance",
        matiere: "francais",
        niveau: "Tle",
        domaine: "Conjugaison",
        titre: "Méthode : concordance des temps",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-tle-orth-relecture",
        matiere: "francais",
        niveau: "Tle",
        domaine: "Orthographe",
        titre: "Méthode : grille de relecture",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-tle-comp-argument",
        matiere: "francais",
        niveau: "Tle",
        domaine: "Compréhension",
        titre: "Méthode : argument, exemple, implication",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-tle-lex-precision",
        matiere: "francais",
        niveau: "Tle",
        domaine: "Lexique",
        titre: "Méthode : un lexique précis",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-tle-oral-plan",
        matiere: "francais",
        niveau: "Tle",
        domaine: "Oral",
        titre: "Méthode : annoncer un plan à l'oral",
        types: [
          "qcm",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cp-gram-types",
        matiere: "francais",
        niveau: "CP",
        domaine: "Grammaire",
        titre: "Phrase qui raconte, question ou ordre",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-gram-formes",
        matiere: "francais",
        niveau: "CP",
        domaine: "Grammaire",
        titre: "Phrases négatives et exclamatives",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-cp-gram-classes",
        matiere: "francais",
        niveau: "CP",
        domaine: "Grammaire",
        titre: "Trier les mots : noms, verbes, déterminants, adjectifs",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-gram-ordre",
        matiere: "francais",
        niveau: "CP",
        domaine: "Grammaire",
        titre: "Remettre les mots dans l’ordre",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-cp-gram-pronoms",
        matiere: "francais",
        niveau: "CP",
        domaine: "Grammaire",
        titre: "Remplacer un nom par il, elle, ils ou elles",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-cp-orth-genre",
        matiere: "francais",
        niveau: "CP",
        domaine: "Orthographe",
        titre: "Masculin et féminin",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-orth-nombre",
        matiere: "francais",
        niveau: "CP",
        domaine: "Orthographe",
        titre: "Singulier et pluriel",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-orth-finale-muette",
        matiere: "francais",
        niveau: "CP",
        domaine: "Orthographe",
        titre: "Trouver la lettre muette finale",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-orth-lettre-c-g-s",
        matiere: "francais",
        niveau: "CP",
        domaine: "Orthographe",
        titre: "Les lettres c, g et s",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-orth-m-devant-mbp",
        matiere: "francais",
        niveau: "CP",
        domaine: "Orthographe",
        titre: "m devant m, b et p",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-orth-accents",
        matiere: "francais",
        niveau: "CP",
        domaine: "Orthographe",
        titre: "Les accents sur la lettre e",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-orth-graphemes",
        matiere: "francais",
        niveau: "CP",
        domaine: "Orthographe",
        titre: "Les sons à plusieurs lettres",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cp-lex-contraires",
        matiere: "francais",
        niveau: "CP",
        domaine: "Lexique",
        titre: "Trouver le contraire d’un mot",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cp-lex-synonymes",
        matiere: "francais",
        niveau: "CP",
        domaine: "Lexique",
        titre: "Trouver un mot de même sens",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cp-lex-categories",
        matiere: "francais",
        niveau: "CP",
        domaine: "Lexique",
        titre: "Ranger des mots par thème",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cp-lex-alphabet",
        matiere: "francais",
        niveau: "CP",
        domaine: "Lexique",
        titre: "L’ordre alphabétique",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cp-comp-reprise",
        matiere: "francais",
        niveau: "CP",
        domaine: "Compréhension",
        titre: "Savoir de qui on parle",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cp-comp-ordre",
        matiere: "francais",
        niveau: "CP",
        domaine: "Compréhension",
        titre: "Remettre une histoire dans l’ordre",
        types: [
          "qcm",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cp-comp-inference",
        matiere: "francais",
        niveau: "CP",
        domaine: "Compréhension",
        titre: "Deviner ce que le texte ne dit pas",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cp-comp-consigne",
        matiere: "francais",
        niveau: "CP",
        domaine: "Compréhension",
        titre: "Suivre une consigne ou une recette",
        types: [
          "qcm",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce1-gram-groupes",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Grammaire",
        titre: "Groupe sujet, verbe et compléments",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-gram-formes",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Grammaire",
        titre: "Passer à la forme négative ou exclamative",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-ce1-gram-classes",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Grammaire",
        titre: "Les principales classes de mots",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-gram-pronoms",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Grammaire",
        titre: "Remplacer le sujet par un pronom",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-ce1-gram-verbe",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Grammaire",
        titre: "Trouver le verbe et son infinitif",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-conj-radical",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Conjugaison",
        titre: "Radical et terminaison",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-conj-imparfait",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Conjugaison",
        titre: "Imparfait des verbes en -er",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-conj-futur",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Conjugaison",
        titre: "Futur des verbes en -er",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-conj-etre-avoir-temps",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Conjugaison",
        titre: "Être et avoir à l’imparfait et au futur",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-conj-passe-present-futur",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Conjugaison",
        titre: "Passé, présent ou futur ?",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-orth-sv",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Orthographe",
        titre: "Le verbe au pluriel en -nt",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-orth-feminin",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Orthographe",
        titre: "Mettre un nom ou un adjectif au féminin",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-orth-pluriel",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Orthographe",
        titre: "Mettre un groupe nominal au pluriel",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-orth-valeur-s-c-g",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Orthographe",
        titre: "s ou ss, c ou ç, g ou ge",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-orth-ponctuation",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Orthographe",
        titre: "Choisir la ponctuation",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce1-lex-familles",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Lexique",
        titre: "Familles de mots, préfixes et suffixes",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce1-lex-generique",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Lexique",
        titre: "Mots étiquettes",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce1-lex-synonymes",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Lexique",
        titre: "Mots de même sens",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce1-lex-figure",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Lexique",
        titre: "Sens propre et sens figuré",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce1-lex-niveaux",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Lexique",
        titre: "Familier, courant ou soutenu",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce1-comp-reprises",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Compréhension",
        titre: "Suivre un personnage dans le texte",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce1-comp-mot-inconnu",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Compréhension",
        titre: "Comprendre un mot inconnu",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce1-comp-prescriptif",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Compréhension",
        titre: "Lire une recette ou une règle du jeu",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce1-ecr-transformer",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Écriture",
        titre: "Écrire à la manière d’une phrase modèle",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce1-ecr-connecteurs",
        matiere: "francais",
        niveau: "CE1",
        domaine: "Écriture",
        titre: "Relier des phrases avec des petits mots",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce2-gram-groupes",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Grammaire",
        titre: "Sujet, verbe et compléments",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-gram-types",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Grammaire",
        titre: "Les trois types de phrases",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-gram-formes",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Grammaire",
        titre: "Formes négative et exclamative",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-ce2-gram-adverbe",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Grammaire",
        titre: "Reconnaître un adverbe",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-gram-determinants",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Grammaire",
        titre: "Déterminants et noms",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-ce2-gram-paroles",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Grammaire",
        titre: "Ponctuation de fin de phrase et guillemets",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-conj-infinitif",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Conjugaison",
        titre: "Radical, terminaison et infinitif",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-conj-etre-avoir",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Conjugaison",
        titre: "Être et avoir à tous les temps appris",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-conj-irreguliers-present",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Conjugaison",
        titre: "Présent de faire, aller, dire, venir, pouvoir, voir, vouloir, prendre",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-conj-irreguliers-imparfait-futur",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Conjugaison",
        titre: "Imparfait et futur des verbes irréguliers fréquents",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-conj-choisir-temps",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Conjugaison",
        titre: "Choisir le temps qui convient",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-orth-feminins",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Orthographe",
        titre: "Former le féminin",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-orth-pluriels",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Orthographe",
        titre: "Former le pluriel",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-orth-accents",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Orthographe",
        titre: "Placer les accents",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-orth-muettes",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Orthographe",
        titre: "Lettre finale muette",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-orth-invariables",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Orthographe",
        titre: "Mots invariables fréquents",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-ce2-lex-suffixes",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Lexique",
        titre: "Les suffixes",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce2-lex-synonymes-contraires",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Lexique",
        titre: "Synonymes et contraires",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce2-lex-figure",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Lexique",
        titre: "Sens propre et sens figuré",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce2-lex-polysemie",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Lexique",
        titre: "Un mot, plusieurs sens",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce2-lex-niveaux",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Lexique",
        titre: "Les niveaux de langue",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce2-lex-generique",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Lexique",
        titre: "Termes génériques et mots précis",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-ce2-comp-types",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Compréhension",
        titre: "Récit, documentaire ou mode d’emploi ?",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce2-comp-reprises",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Compréhension",
        titre: "Les mots qui remplacent un personnage",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce2-comp-inference",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Compréhension",
        titre: "Lire entre les lignes",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-ce2-ecr-phrases",
        matiere: "francais",
        niveau: "CE2",
        domaine: "Écriture",
        titre: "Écrire des phrases avec une contrainte",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm1-gram-types-formes",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Types et formes de phrases",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-cm1-gram-interrogation",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Poser une question de plusieurs façons",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-cm1-gram-sujet",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Les différents sujets",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-gram-co-cc",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Complément d’objet ou complément circonstanciel ?",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-gram-cod-coi",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "COD et COI dans des phrases simples",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-gram-determinants",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Articles, possessifs et démonstratifs",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-cm1-gram-pronoms",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Pronoms sujets et pronoms compléments",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-cm1-gram-coordination",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Les conjonctions de coordination",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-cm1-gram-adverbes",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Les adverbes fréquents",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-gram-gn",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Le groupe nominal et son nom noyau",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-gram-nature-fonction",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "Nature ou fonction ?",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-conj-marques",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Conjugaison",
        titre: "Marque de temps et marque de personne",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-conj-radicaux",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Conjugaison",
        titre: "Verbes en -cer, -ger, -yer, -eler, -eter",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-conj-deuxieme-groupe",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Conjugaison",
        titre: "Les verbes du deuxième groupe",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-conj-passe-compose",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Conjugaison",
        titre: "Former le passé composé",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-conj-pc-negatif",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Conjugaison",
        titre: "Le passé composé à la forme négative",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-cm1-orth-sv",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Orthographe",
        titre: "Accorder le verbe avec son sujet",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-orth-gn",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Orthographe",
        titre: "Accorder tout le groupe nominal",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-orth-nom-verbe",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Orthographe",
        titre: "Ne pas confondre le nom et le verbe",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-orth-feminins",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Orthographe",
        titre: "Féminins des noms et des adjectifs",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm1-lex-familles",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Lexique",
        titre: "Familles de mots et dérivation",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm1-lex-antonymes",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Lexique",
        titre: "Trouver un antonyme",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm1-lex-contexte",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Lexique",
        titre: "Comprendre un mot avec le contexte",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm1-lex-polysemie",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Lexique",
        titre: "Mots à plusieurs sens selon la matière",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm1-comp-genres",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Compréhension",
        titre: "Théâtre, poème ou récit ?",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm1-comp-document",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Compréhension",
        titre: "Chercher dans un document",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm1-ecr-suite",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Écriture",
        titre: "Imaginer la suite d’un texte",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm1-ecr-avis",
        matiere: "francais",
        niveau: "CM1",
        domaine: "Écriture",
        titre: "Donner son avis",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm2-gram-attribut",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Attribut du sujet ou complément d’objet ?",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-gram-sujet-inverse",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Le sujet inversé",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-gram-cc",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Compléments de temps, de lieu et de cause",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-gram-complement-nom",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Le complément du nom",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-gram-epithete-attribut",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Adjectif épithète ou attribut",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-gram-prepositions",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Les prépositions",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-cm2-gram-conjonctions",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Les conjonctions de subordination",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-cm2-gram-pronoms",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Les pronoms personnels compléments",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-cm2-gram-nature-fonction",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Nature et fonction",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-gram-types-formes",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Types et formes de phrases",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-cm2-conj-passe-simple",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Conjugaison",
        titre: "Le passé simple",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-conj-temps-composes",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Conjugaison",
        titre: "Passé composé et plus-que-parfait",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-conj-negation-composes",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Conjugaison",
        titre: "La négation aux temps composés",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-cm2-conj-marques",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Conjugaison",
        titre: "Reconnaître un temps à ses marques",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-orth-attribut",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Orthographe",
        titre: "Accorder l’attribut du sujet",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-orth-pp-etre",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Orthographe",
        titre: "Participe passé avec être",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-orth-gn",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Orthographe",
        titre: "Accords dans le groupe nominal",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-orth-er-e",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Orthographe",
        titre: "Infinitif en -er ou participe en -é",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-cm2-lex-polysemie",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Lexique",
        titre: "Les sens d’un mot",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm2-lex-formation",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Lexique",
        titre: "Préfixes et suffixes",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm2-lex-dictionnaire",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Lexique",
        titre: "Lire un article de dictionnaire",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm2-lex-synonymes",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Lexique",
        titre: "Choisir le mot précis",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-cm2-comp-implicite",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Compréhension",
        titre: "Expliquer ce qui est sous-entendu",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm2-comp-genres",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Compréhension",
        titre: "Reconnaître le genre d’un texte",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm2-comp-croiser",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Compréhension",
        titre: "Croiser deux documents",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm2-ecr-portrait",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Écriture",
        titre: "Décrire un lieu ou un personnage",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-cm2-ecr-dialogue",
        matiere: "francais",
        niveau: "CM2",
        domaine: "Écriture",
        titre: "Écrire un court dialogue",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-6e-gram-attribut-cod",
        matiere: "francais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Attribut du sujet ou COD",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-gram-pronoms",
        matiere: "francais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Fonction et antécédent des pronoms personnels",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-6e-gram-gn",
        matiere: "francais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Épithète et complément du nom",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-gram-propositions",
        matiere: "francais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "La proposition, la phrase simple et la phrase complexe",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-gram-subordination",
        matiere: "francais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Coordination ou subordination ?",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-gram-manipulations",
        matiere: "francais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Manipuler pour trouver une fonction",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-conj-passe-simple",
        matiere: "francais",
        niveau: "6e",
        domaine: "Conjugaison",
        titre: "Le passé simple dans un récit",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-conj-conditionnel",
        matiere: "francais",
        niveau: "6e",
        domaine: "Conjugaison",
        titre: "Conditionnel présent : être, avoir et verbes irréguliers",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-conj-futur-conditionnel",
        matiere: "francais",
        niveau: "6e",
        domaine: "Conjugaison",
        titre: "Futur ou conditionnel ?",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-conj-temps-composes",
        matiere: "francais",
        niveau: "6e",
        domaine: "Conjugaison",
        titre: "Les temps composés",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-conj-temps-recit",
        matiere: "francais",
        niveau: "6e",
        domaine: "Conjugaison",
        titre: "Temps du récit et temps du discours",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-orth-sv",
        matiere: "francais",
        niveau: "6e",
        domaine: "Orthographe",
        titre: "Accord sujet-verbe",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-orth-gn",
        matiere: "francais",
        niveau: "6e",
        domaine: "Orthographe",
        titre: "Chaîne d’accords du groupe nominal",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-6e-lex-derives-composes",
        matiere: "francais",
        niveau: "6e",
        domaine: "Lexique",
        titre: "Mots simples, dérivés et composés",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-6e-lex-synonymes-antonymes",
        matiere: "francais",
        niveau: "6e",
        domaine: "Lexique",
        titre: "Synonymes et antonymes de même classe",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-6e-lex-etymologie",
        matiere: "francais",
        niveau: "6e",
        domaine: "Lexique",
        titre: "L’origine des mots",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-6e-comp-genre",
        matiere: "francais",
        niveau: "6e",
        domaine: "Compréhension",
        titre: "Rattacher un texte à un genre",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-6e-comp-implicite",
        matiere: "francais",
        niveau: "6e",
        domaine: "Compréhension",
        titre: "Explicite, implicite et reprises",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-6e-comp-documents",
        matiere: "francais",
        niveau: "6e",
        domaine: "Compréhension",
        titre: "Nature, source et comparaison de documents",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-6e-ecr-resumer",
        matiere: "francais",
        niveau: "6e",
        domaine: "Écriture",
        titre: "Résumer un texte court",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-6e-ecr-justifier",
        matiere: "francais",
        niveau: "6e",
        domaine: "Écriture",
        titre: "Donner et justifier un avis",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-5e-gram-ponctuation",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Le rôle de la ponctuation",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-gram-types-formes",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Types et formes de phrases",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-5e-gram-phrases",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Phrase simple, complexe ou non verbale",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-gram-propositions",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Juxtaposition, coordination, subordination",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-gram-fonctions",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Sujet, COD, COI et attribut",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-gram-cc",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Compléments circonstanciels",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-gram-determinants-pronoms",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Déterminant ou pronom ?",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-gram-pronoms",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Pronoms personnels, démonstratifs et indéfinis",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-5e-gram-mots-liens",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Prépositions, adverbes et mots de liaison",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-gram-paroles-indirectes",
        matiere: "francais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Discours direct ou indirect",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-conj-formes",
        matiere: "francais",
        niveau: "5e",
        domaine: "Conjugaison",
        titre: "Décomposer une forme verbale",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-conj-temps-simples",
        matiere: "francais",
        niveau: "5e",
        domaine: "Conjugaison",
        titre: "Les temps simples",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-conj-temps-composes",
        matiere: "francais",
        niveau: "5e",
        domaine: "Conjugaison",
        titre: "Les temps composés",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-conj-valeurs",
        matiere: "francais",
        niveau: "5e",
        domaine: "Conjugaison",
        titre: "Valeurs des temps",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-orth-sv",
        matiere: "francais",
        niveau: "5e",
        domaine: "Orthographe",
        titre: "Accord sujet-verbe difficile",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-orth-attribut",
        matiere: "francais",
        niveau: "5e",
        domaine: "Orthographe",
        titre: "Accord de l’attribut du sujet",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-orth-gn",
        matiere: "francais",
        niveau: "5e",
        domaine: "Orthographe",
        titre: "Accords du groupe nominal étendu",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-5e-lex-sens",
        matiere: "francais",
        niveau: "5e",
        domaine: "Lexique",
        titre: "Relations de sens entre les mots",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-5e-lex-formation",
        matiere: "francais",
        niveau: "5e",
        domaine: "Lexique",
        titre: "Comprendre un mot par sa formation",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-5e-lex-racines",
        matiere: "francais",
        niveau: "5e",
        domaine: "Lexique",
        titre: "Racines latines et grecques",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-5e-lex-registres",
        matiere: "francais",
        niveau: "5e",
        domaine: "Lexique",
        titre: "Les registres de langue",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-5e-lex-neologismes",
        matiere: "francais",
        niveau: "5e",
        domaine: "Lexique",
        titre: "Les mots nouveaux",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-5e-comp-personnage",
        matiere: "francais",
        niveau: "5e",
        domaine: "Compréhension",
        titre: "Le parcours d’un personnage",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-5e-comp-poesie",
        matiere: "francais",
        niveau: "5e",
        domaine: "Compréhension",
        titre: "Lire un poème",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-5e-comp-theatre",
        matiere: "francais",
        niveau: "5e",
        domaine: "Compréhension",
        titre: "Lire une scène de théâtre",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-5e-ecr-argumenter",
        matiere: "francais",
        niveau: "5e",
        domaine: "Écriture",
        titre: "Un court texte argumenté",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-5e-ecr-recit",
        matiere: "francais",
        niveau: "5e",
        domaine: "Écriture",
        titre: "Récit et description",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-4e-gram-cod-coi",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "COD, COI et attribut du COD",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-gram-cc",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Compléments circonstanciels",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-gram-apposition",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Épithète, complément du nom et apposition",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-gram-relative",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "La proposition relative",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-gram-conjonctive",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "La proposition conjonctive",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-gram-interrogative-indirecte",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "L’interrogation indirecte",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-4e-gram-determinants",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Tous les déterminants",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-4e-gram-pronoms",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Tous les pronoms",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-4e-gram-impersonnelle",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "La forme impersonnelle",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-gram-discours-indirect",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Du discours direct au discours indirect",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-4e-gram-degres",
        matiere: "francais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Comparatif et superlatif",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-conj-temps-composes",
        matiere: "francais",
        niveau: "4e",
        domaine: "Conjugaison",
        titre: "Temps composés de l’indicatif",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-conj-participes",
        matiere: "francais",
        niveau: "4e",
        domaine: "Conjugaison",
        titre: "Les participes passés",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-conj-passe-simple",
        matiere: "francais",
        niveau: "4e",
        domaine: "Conjugaison",
        titre: "Passé simple des verbes fréquents",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-conj-passif-temps",
        matiere: "francais",
        niveau: "4e",
        domaine: "Conjugaison",
        titre: "Le passif à plusieurs temps",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "fr-4e-conj-pronominaux",
        matiere: "francais",
        niveau: "4e",
        domaine: "Conjugaison",
        titre: "Les verbes pronominaux",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-orth-sv",
        matiere: "francais",
        niveau: "4e",
        domaine: "Orthographe",
        titre: "Accords sujet-verbe complexes",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-orth-pp",
        matiere: "francais",
        niveau: "4e",
        domaine: "Orthographe",
        titre: "Participe passé avec être et avoir",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-orth-tout-leur",
        matiere: "francais",
        niveau: "4e",
        domaine: "Orthographe",
        titre: "Tout, chaque, leur, même",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-4e-lex-polysemie",
        matiere: "francais",
        niveau: "4e",
        domaine: "Lexique",
        titre: "Polysémie et homonymie",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-4e-lex-formation",
        matiere: "francais",
        niveau: "4e",
        domaine: "Lexique",
        titre: "Dérivation et composition",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-4e-lex-intensite",
        matiere: "francais",
        niveau: "4e",
        domaine: "Lexique",
        titre: "Classer des mots par intensité",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-4e-lex-figures",
        matiere: "francais",
        niveau: "4e",
        domaine: "Lexique",
        titre: "Figures de style",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-4e-comp-fantastique",
        matiere: "francais",
        niveau: "4e",
        domaine: "Compréhension",
        titre: "Le récit fantastique",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-4e-comp-presse",
        matiere: "francais",
        niveau: "4e",
        domaine: "Compréhension",
        titre: "Lire un article de presse",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-4e-comp-point-de-vue",
        matiere: "francais",
        niveau: "4e",
        domaine: "Compréhension",
        titre: "Le point de vue du narrateur",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-4e-ecr-inserer-paroles",
        matiere: "francais",
        niveau: "4e",
        domaine: "Écriture",
        titre: "Récit, description et paroles",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-4e-ecr-lettre",
        matiere: "francais",
        niveau: "4e",
        domaine: "Écriture",
        titre: "Écrire une lettre",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-gram-fonctions",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Les fonctions dans la phrase",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-gram-classes",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Les classes grammaticales",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-gram-relative",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Relative et fonction du pronom relatif",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-gram-circonstancielles",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Les subordonnées circonstancielles",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-gram-infinitive-participiale",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Propositions infinitive et participiale",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-gram-emphase",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "La mise en relief",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-gram-indirect-libre",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Les trois discours rapportés",
        types: [
          "qcm",
          "surligner",
          "entourer",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-gram-connecteurs",
        matiere: "francais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Les connecteurs logiques",
        types: [
          "qcm",
          "texte_a_trous",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "fr-3e-conj-subjonctif",
        matiere: "francais",
        niveau: "3e",
        domaine: "Conjugaison",
        titre: "Subjonctif présent et passé",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-conj-conditionnel",
        matiere: "francais",
        niveau: "3e",
        domaine: "Conjugaison",
        titre: "Les emplois du conditionnel",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-conj-hypothese",
        matiere: "francais",
        niveau: "3e",
        domaine: "Conjugaison",
        titre: "Les phrases avec si",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-conj-valeurs",
        matiere: "francais",
        niveau: "3e",
        domaine: "Conjugaison",
        titre: "Valeurs des temps dans un récit",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-conj-reecriture",
        matiere: "francais",
        niveau: "3e",
        domaine: "Conjugaison",
        titre: "Réécrire en changeant le temps ou la personne",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-conj-modes-impersonnels",
        matiere: "francais",
        niveau: "3e",
        domaine: "Conjugaison",
        titre: "Infinitif, participe et gérondif",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "surligner",
          "reponse_courte",
          "association",
          "vrai_faux",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-orth-pp",
        matiere: "francais",
        niveau: "3e",
        domaine: "Orthographe",
        titre: "Accord du participe passé",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-orth-sv",
        matiere: "francais",
        niveau: "3e",
        domaine: "Orthographe",
        titre: "Accord du verbe dans les cas complexes",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-orth-adjectif",
        matiere: "francais",
        niveau: "3e",
        domaine: "Orthographe",
        titre: "Accord de l’adjectif",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-orth-homophones",
        matiere: "francais",
        niveau: "3e",
        domaine: "Orthographe",
        titre: "Homophones grammaticaux et lexicaux",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte",
          "barrer_intrus"
        ]
      },
      {
        id: "fr-3e-lex-connotation",
        matiere: "francais",
        niveau: "3e",
        domaine: "Lexique",
        titre: "Dénotation et connotation",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-3e-lex-figures",
        matiere: "francais",
        niveau: "3e",
        domaine: "Lexique",
        titre: "Figures de style et effets",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-3e-lex-formation",
        matiere: "francais",
        niveau: "3e",
        domaine: "Lexique",
        titre: "Formation et sens des mots",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-3e-lex-argumentation",
        matiere: "francais",
        niveau: "3e",
        domaine: "Lexique",
        titre: "Le vocabulaire de l’argumentation",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "entourer",
          "reponse_courte",
          "texte_a_trous"
        ]
      },
      {
        id: "fr-3e-comp-interpretation",
        matiere: "francais",
        niveau: "3e",
        domaine: "Compréhension",
        titre: "Justifier une interprétation",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-comp-autobiographie",
        matiere: "francais",
        niveau: "3e",
        domaine: "Compréhension",
        titre: "Le récit de soi",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-comp-satire",
        matiere: "francais",
        niveau: "3e",
        domaine: "Compréhension",
        titre: "Critique et ironie",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-comp-image",
        matiere: "francais",
        niveau: "3e",
        domaine: "Compréhension",
        titre: "Décrire et interpréter une image",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-ecr-argumenter",
        matiere: "francais",
        niveau: "3e",
        domaine: "Écriture",
        titre: "Développer un argument",
        types: [
          "reponse_courte"
        ]
      },
      {
        id: "fr-3e-oral-argumenter",
        matiere: "francais",
        niveau: "3e",
        domaine: "Oral",
        titre: "Préparer ses arguments pour un débat",
        types: [
          "qcm",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-num-20",
        matiere: "maths",
        niveau: "CP",
        domaine: "Numération",
        titre: "Les nombres jusqu'à 20",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-num-100",
        matiere: "maths",
        niveau: "CP",
        domaine: "Numération",
        titre: "Dizaines et unités jusqu'à 99",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-calc-complements",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Compléments à 10",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-calc-addition",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Additions dont le résultat est au plus 20",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-calc-soustraction",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Soustractions simples",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-geo-formes",
        matiere: "maths",
        niveau: "CP",
        domaine: "Géométrie",
        titre: "Reconnaître des formes planes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-geo-espace",
        matiere: "maths",
        niveau: "CP",
        domaine: "Géométrie",
        titre: "Se repérer dans l'espace proche",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-mes-longueurs",
        matiere: "maths",
        niveau: "CP",
        domaine: "Grandeurs et mesures",
        titre: "Comparer des longueurs",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cp-pb-additif",
        matiere: "maths",
        niveau: "CP",
        domaine: "Problèmes",
        titre: "Problème additif en une étape",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-ce1-num-999",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Numération",
        titre: "Les nombres jusqu'à 999",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-num-droite",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Numération",
        titre: "Placer un nombre sur une droite",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-calc-posees",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Addition et soustraction posées",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce1-calc-doubles",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Doubles et moitiés",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce1-calc-multiplication",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Sens de la multiplication",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce1-geo-polygones",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Géométrie",
        titre: "Côtés et sommets",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-geo-symetrie",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Géométrie",
        titre: "Axe de symétrie",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-mes-heure",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Grandeurs et mesures",
        titre: "Lire l'heure pile et la demie",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce1-mes-euros",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Grandeurs et mesures",
        titre: "Euros et centimes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce1-pb-etape",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Problèmes",
        titre: "Choisir l'opération",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-ce2-num-9999",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Numération",
        titre: "Les nombres jusqu'à 9 999",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-num-fractions",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Numération",
        titre: "Fractions comme parts",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-calc-tables",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Tables de multiplication",
        types: [
          "calcul",
          "texte_a_trous",
          "association",
          "qcm"
        ]
      },
      {
        id: "ma-ce2-calc-mult-posee",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Multiplication posée par un ou deux chiffres",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce2-calc-partage",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Partager ou grouper",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce2-geo-angle-droit",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Géométrie",
        titre: "Angle droit, droite et segment",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-geo-cercle",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Géométrie",
        titre: "Cercle, centre et rayon",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-mes-longueurs",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Grandeurs et mesures",
        titre: "mm, cm, dm, m et km",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce2-mes-masse",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Grandeurs et mesures",
        titre: "Grammes et kilogrammes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce2-donnees-tableau",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Données et probabilités",
        titre: "Lire un tableau simple",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-ce2-pb-deux-donnees",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Problèmes",
        titre: "Problème en une étape avec des nombres plus grands",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cm1-num-million",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Les nombres jusqu'au million",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-decimaux",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Fractions décimales et virgule",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-droite",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Placer un nombre décimal",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-calc-decimaux",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Calcul",
        titre: "Additionner et soustraire des décimaux",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm1-calc-mult",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Calcul",
        titre: "Multiplication par un nombre à deux chiffres",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm1-calc-division",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Calcul",
        titre: "Division posée par un chiffre",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm1-geo-paralleles",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Géométrie",
        titre: "Droites parallèles et perpendiculaires",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-geo-triangles",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Géométrie",
        titre: "Triangles particuliers",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-mes-perimetre",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Grandeurs et mesures",
        titre: "Périmètre du carré et du rectangle",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm1-mes-aire",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Grandeurs et mesures",
        titre: "Comparer des aires",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm1-donnees-barres",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Données et probabilités",
        titre: "Lire un graphique en barres",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-cm1-pb-etapes",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Problèmes",
        titre: "Problème à deux étapes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cm2-num-grands",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Grands nombres jusqu'à 999 999 999",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-fractions",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Comparer des fractions simples",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-decimaux-10",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Multiplier ou diviser un décimal par 10, 100, 1 000",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-calc-quatre",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Calcul",
        titre: "Les quatre opérations sur les décimaux",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm2-calc-divisibilite",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Calcul",
        titre: "Divisibilité par 2, 5 et 10",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-cm2-calc-proportion",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Calcul",
        titre: "Reconnaître une proportionnalité",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-cm2-geo-parallelogramme",
        matiere: "maths",
        niveau: "5e",
        domaine: "Géométrie",
        titre: "Parallélogramme et losange",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-geo-solides",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Géométrie",
        titre: "Reconnaître des solides",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-mes-aires",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Grandeurs et mesures",
        titre: "Aire du carré et du rectangle",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm2-mes-volumes",
        matiere: "maths",
        niveau: "6e",
        domaine: "Grandeurs et mesures",
        titre: "Volume en centimètres cubes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm2-donnees-moyenne",
        matiere: "maths",
        niveau: "5e",
        domaine: "Données et probabilités",
        titre: "La moyenne",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-cm2-pb-proportion",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Problèmes",
        titre: "Problème de proportionnalité simple",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-6e-num-fractions",
        matiere: "maths",
        niveau: "6e",
        domaine: "Numération",
        titre: "Fractions : somme et fraction d'une quantité",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-num-decimaux",
        matiere: "maths",
        niveau: "6e",
        domaine: "Numération",
        titre: "Comparer et arrondir des décimaux",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-calc-divisibilite",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Critères de divisibilité",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-6e-calc-priorites",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Priorités opératoires",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-6e-calc-proportion",
        matiere: "maths",
        niveau: "6e",
        domaine: "Calcul",
        titre: "Proportionnalité et pourcentage simple",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-6e-geo-symetrie",
        matiere: "maths",
        niveau: "6e",
        domaine: "Géométrie",
        titre: "Symétrique d'un point et d'un segment",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-geo-angles",
        matiere: "maths",
        niveau: "6e",
        domaine: "Géométrie",
        titre: "Mesurer un angle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-geo-triangles",
        matiere: "maths",
        niveau: "6e",
        domaine: "Géométrie",
        titre: "Construire un triangle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-mes-durees",
        matiere: "maths",
        niveau: "6e",
        domaine: "Grandeurs et mesures",
        titre: "Calculer une durée",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-6e-mes-aires",
        matiere: "maths",
        niveau: "6e",
        domaine: "Grandeurs et mesures",
        titre: "Périmètre et aire",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-6e-donnees-pourcent",
        matiere: "maths",
        niveau: "6e",
        domaine: "Données et probabilités",
        titre: "Lire un diagramme",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-6e-algo-sequence",
        matiere: "maths",
        niveau: "6e",
        domaine: "Algorithmique",
        titre: "Une suite d'instructions",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-5e-num-relatifs",
        matiere: "maths",
        niveau: "5e",
        domaine: "Numération",
        titre: "Nombres relatifs : ordre et somme",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-num-fractions",
        matiere: "maths",
        niveau: "5e",
        domaine: "Numération",
        titre: "Additionner des fractions",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-calc-signes",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Produit de deux relatifs",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-5e-calc-enchainement",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Enchaînement avec des relatifs",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-5e-calc-pourcentage",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Pourcentage et échelle",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-5e-geo-angles",
        matiere: "maths",
        niveau: "5e",
        domaine: "Géométrie",
        titre: "Angles et droites parallèles",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-geo-triangle",
        matiere: "maths",
        niveau: "5e",
        domaine: "Géométrie",
        titre: "Somme des angles d'un triangle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-geo-prisme",
        matiere: "maths",
        niveau: "5e",
        domaine: "Géométrie",
        titre: "Prisme droit et cylindre",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-mes-disque",
        matiere: "maths",
        niveau: "5e",
        domaine: "Grandeurs et mesures",
        titre: "Aire du parallélogramme et du disque",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-5e-donnees-frequence",
        matiere: "maths",
        niveau: "5e",
        domaine: "Données et probabilités",
        titre: "Effectif et fréquence",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-5e-algo-boucle",
        matiere: "maths",
        niveau: "5e",
        domaine: "Algorithmique",
        titre: "Boucle simple",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-4e-num-puissances",
        matiere: "maths",
        niveau: "4e",
        domaine: "Numération",
        titre: "Puissances de 10 et notation scientifique",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-calc-relatifs",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Les quatre opérations sur les relatifs",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-4e-algebre-expression",
        matiere: "maths",
        niveau: "4e",
        domaine: "Algèbre",
        titre: "Produire et réduire une expression",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-4e-algebre-equation",
        matiere: "maths",
        niveau: "4e",
        domaine: "Algèbre",
        titre: "Équation du premier degré",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-4e-algebre-distributivite",
        matiere: "maths",
        niveau: "4e",
        domaine: "Algèbre",
        titre: "Développer et factoriser un facteur commun",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-4e-calc-evolution",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Coefficient d'évolution",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-4e-geo-pythagore",
        matiere: "maths",
        niveau: "4e",
        domaine: "Géométrie",
        titre: "Théorème de Pythagore",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-geo-cosinus",
        matiere: "maths",
        niveau: "4e",
        domaine: "Géométrie",
        titre: "Cosinus d'un angle aigu",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-geo-translation",
        matiere: "maths",
        niveau: "4e",
        domaine: "Géométrie",
        titre: "Translation",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-geo-pyramide",
        matiere: "maths",
        niveau: "4e",
        domaine: "Géométrie",
        titre: "Pyramide et cône",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-donnees-moyenne",
        matiere: "maths",
        niveau: "4e",
        domaine: "Données et probabilités",
        titre: "Moyenne pondérée",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-4e-algo-variable",
        matiere: "maths",
        niveau: "4e",
        domaine: "Algorithmique",
        titre: "Variable dans un script",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-num-premiers",
        matiere: "maths",
        niveau: "3e",
        domaine: "Numération",
        titre: "Facteurs premiers et fraction irréductible",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-calc-puissances",
        matiere: "maths",
        niveau: "3e",
        domaine: "Calcul",
        titre: "Puissances d'exposant entier",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-3e-algebre-identites",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algèbre",
        titre: "Identité a² − b²",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-algebre-equations",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algèbre",
        titre: "Équation produit",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-algebre-fonctions",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algèbre",
        titre: "Fonctions linéaires et affines",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-geo-thales",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Théorème de Thalès",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-geo-trigonometrie",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Sinus, cosinus et tangente",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-geo-homothetie",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Agrandissement et réduction",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-geo-sphere",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Sphère et boule : section et volume",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-donnees-proba",
        matiere: "maths",
        niveau: "3e",
        domaine: "Données et probabilités",
        titre: "Probabilité d'une issue",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-3e-donnees-mediane",
        matiere: "maths",
        niveau: "3e",
        domaine: "Données et probabilités",
        titre: "Étendue et médiane",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-3e-algo-condition",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algorithmique",
        titre: "Condition et boucle",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-2nde-calc-fractions",
        matiere: "maths",
        niveau: "2de",
        domaine: "Calcul",
        titre: "Calculer avec des fractions",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-2nde-nombres-intervalles",
        matiere: "maths",
        niveau: "2de",
        domaine: "Numération",
        titre: "Intervalles et valeur absolue",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-2nde-algebre-factoriser",
        matiere: "maths",
        niveau: "2de",
        domaine: "Algèbre",
        titre: "Factoriser une expression",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-2nde-algebre-equations",
        matiere: "maths",
        niveau: "2de",
        domaine: "Algèbre",
        titre: "Équations et inéquations du premier degré",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-2nde-algebre-fonctions",
        matiere: "maths",
        niveau: "2de",
        domaine: "Algèbre",
        titre: "Image, antécédent et courbe",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-2nde-algebre-affines",
        matiere: "maths",
        niveau: "2de",
        domaine: "Algèbre",
        titre: "Fonctions affines",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-2nde-algebre-carre",
        matiere: "maths",
        niveau: "2de",
        domaine: "Algèbre",
        titre: "Fonction carré",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-2nde-geo-reperage",
        matiere: "maths",
        niveau: "2de",
        domaine: "Géométrie",
        titre: "Repère du plan",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-2nde-geo-droites",
        matiere: "maths",
        niveau: "2de",
        domaine: "Géométrie",
        titre: "Équation réduite d'une droite",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-2nde-geo-vecteurs",
        matiere: "maths",
        niveau: "2de",
        domaine: "Géométrie",
        titre: "Vecteurs colinéaires",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-2nde-donnees-evolution",
        matiere: "maths",
        niveau: "2de",
        domaine: "Données et probabilités",
        titre: "Taux d'évolution",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-2nde-donnees-indicateurs",
        matiere: "maths",
        niveau: "2de",
        domaine: "Données et probabilités",
        titre: "Moyenne et médiane",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-2nde-algo-python",
        matiere: "maths",
        niveau: "2de",
        domaine: "Algorithmique",
        titre: "Lire un script très court",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-2nde-pb-mise-en-equation",
        matiere: "maths",
        niveau: "2de",
        domaine: "Problèmes",
        titre: "Mettre en équation",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-1ere-algebre-second",
        matiere: "maths",
        niveau: "1re",
        domaine: "Algèbre",
        titre: "Second degré",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-1ere-analyse-derivee",
        matiere: "maths",
        niveau: "1re",
        domaine: "Analyse",
        titre: "Nombre dérivé et fonction dérivée",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-1ere-analyse-variations",
        matiere: "maths",
        niveau: "1re",
        domaine: "Analyse",
        titre: "Signe de la dérivée et variations",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-1ere-analyse-exp",
        matiere: "maths",
        niveau: "1re",
        domaine: "Analyse",
        titre: "Fonction exponentielle",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-1ere-analyse-suites",
        matiere: "maths",
        niveau: "1re",
        domaine: "Analyse",
        titre: "Suites arithmétiques et géométriques",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-1ere-donnees-conditionnelle",
        matiere: "maths",
        niveau: "1re",
        domaine: "Données et probabilités",
        titre: "Probabilité conditionnelle",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-1ere-donnees-esperance",
        matiere: "maths",
        niveau: "1re",
        domaine: "Données et probabilités",
        titre: "Espérance d'une variable aléatoire",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-1ere-geo-scalaire",
        matiere: "maths",
        niveau: "1re",
        domaine: "Géométrie",
        titre: "Produit scalaire",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-1ere-geo-cercle",
        matiere: "maths",
        niveau: "1re",
        domaine: "Géométrie",
        titre: "Équation d'un cercle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-1ere-algo-suite",
        matiere: "maths",
        niveau: "1re",
        domaine: "Algorithmique",
        titre: "Algorithme de suite",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-tle-analyse-limites",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Analyse",
        titre: "Limites usuelles",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-tle-analyse-tvi",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Analyse",
        titre: "Théorème des valeurs intermédiaires",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-tle-analyse-convexite",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Analyse",
        titre: "Convexité",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-tle-analyse-ln",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Analyse",
        titre: "Logarithme népérien",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-tle-analyse-integrale",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Analyse",
        titre: "Intégrale et primitive",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-tle-analyse-suite",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Analyse",
        titre: "Limite d'une suite géométrique",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-tle-algebre-combinatoire",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Algèbre",
        titre: "Combinaisons",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-tle-donnees-binomiale",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Données et probabilités",
        titre: "Loi binomiale",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-tle-donnees-grands-nombres",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Données et probabilités",
        titre: "Loi des grands nombres et concentration",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-tle-geo-espace",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Géométrie",
        titre: "Droites et plans de l'espace",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-tle-analyse-equadiff",
        matiere: "maths",
        niveau: "Tle",
        domaine: "Analyse",
        titre: "Équation différentielle y' = ay + b",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cp-num-comparer",
        matiere: "maths",
        niveau: "CP",
        domaine: "Numération",
        titre: "Comparer des nombres jusqu’à 100",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-num-ranger",
        matiere: "maths",
        niveau: "CP",
        domaine: "Numération",
        titre: "Ranger des nombres jusqu’à 100",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-num-encadrer",
        matiere: "maths",
        niveau: "CP",
        domaine: "Numération",
        titre: "Nombre d’avant, nombre d’après",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-num-lettres",
        matiere: "maths",
        niveau: "CP",
        domaine: "Numération",
        titre: "Lire et écrire les nombres en lettres",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-num-ordinaux",
        matiere: "maths",
        niveau: "CP",
        domaine: "Numération",
        titre: "Premier, deuxième… vingtième",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-num-suites",
        matiere: "maths",
        niveau: "CP",
        domaine: "Numération",
        titre: "Compter de 2 en 2, de 5 en 5, de 10 en 10",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-calc-tables-addition",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Les tables d’addition",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-calc-doubles",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Doubles et moitiés",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-calc-plus-dix",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Ajouter ou enlever 10",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-calc-dizaines",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Ajouter ou enlever des dizaines entières",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-calc-ajouter-9",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Ajouter 9",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-calc-dizaine-superieure",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Aller à la dizaine supérieure",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-calc-posee",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Poser une addition",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-calc-multiplication-sens",
        matiere: "maths",
        niveau: "CP",
        domaine: "Calcul",
        titre: "Répéter la même quantité",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cp-pb-deux-etapes",
        matiere: "maths",
        niveau: "CP",
        domaine: "Problèmes",
        titre: "Problème en deux étapes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cp-pb-multiplicatif",
        matiere: "maths",
        niveau: "CP",
        domaine: "Problèmes",
        titre: "Problème de groupes égaux",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cp-mes-cm-m",
        matiere: "maths",
        niveau: "CP",
        domaine: "Grandeurs et mesures",
        titre: "Centimètre et mètre",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cp-mes-monnaie",
        matiere: "maths",
        niveau: "CP",
        domaine: "Grandeurs et mesures",
        titre: "Compter des euros",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cp-mes-rendre",
        matiere: "maths",
        niveau: "CP",
        domaine: "Grandeurs et mesures",
        titre: "Rendre la monnaie",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cp-mes-temps",
        matiere: "maths",
        niveau: "CP",
        domaine: "Grandeurs et mesures",
        titre: "Les jours, les mois et les heures",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cp-geo-description",
        matiere: "maths",
        niveau: "CP",
        domaine: "Géométrie",
        titre: "Décrire une forme",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-geo-solides",
        matiere: "maths",
        niveau: "CP",
        domaine: "Géométrie",
        titre: "Cube, pavé et boule",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cp-donnees-tableau",
        matiere: "maths",
        niveau: "CP",
        domaine: "Données et probabilités",
        titre: "Lire et compléter un tableau",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-ce1-num-comparer",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Numération",
        titre: "Comparer et ranger jusqu’à 1 000",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-num-lettres",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Numération",
        titre: "Nombres en chiffres et en lettres",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-num-suites",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Numération",
        titre: "Compléter une suite de nombres",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-num-ordinaux",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Numération",
        titre: "Le rang dans une file",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-num-fractions",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Numération",
        titre: "Premières fractions d’un tout",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-num-fractions-comparer",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Numération",
        titre: "Comparer des fractions",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-num-fractions-somme",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Numération",
        titre: "Additionner des fractions de même dénominateur",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-calc-tables",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Les tables de multiplication",
        types: [
          "calcul",
          "texte_a_trous",
          "association",
          "qcm"
        ]
      },
      {
        id: "ma-ce1-calc-dizaines-centaines",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Ajouter ou enlever des dizaines et des centaines",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce1-calc-fois-dix",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Multiplier par 10",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce1-calc-ajouter-9-19",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Ajouter 9, 19 ou 29, soustraire 9",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce1-calc-complements",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Compléments à la dizaine et à 100",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce1-calc-decomposer-produit",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Décomposer pour multiplier",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce1-calc-commutativite",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Calcul",
        titre: "Changer l’ordre des facteurs",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-ce1-pb-comparaison",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Problèmes",
        titre: "De plus que, de moins que",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-ce1-pb-multiplicatif",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Problèmes",
        titre: "Problème de groupes égaux et de partage",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-ce1-pb-deux-etapes",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Problèmes",
        titre: "Problème en deux étapes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-ce1-mes-longueurs",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Grandeurs et mesures",
        titre: "Mètre, centimètre et kilomètre",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce1-mes-masses",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Grandeurs et mesures",
        titre: "Gramme et kilogramme",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce1-mes-monnaie",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Grandeurs et mesures",
        titre: "Payer et rendre la monnaie",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce1-mes-durees",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Grandeurs et mesures",
        titre: "Comparer et calculer des durées",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce1-geo-carre-rectangle",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Géométrie",
        titre: "Propriétés du carré et du rectangle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-geo-solides",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Géométrie",
        titre: "Faces, sommets et arêtes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-geo-deplacement",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Géométrie",
        titre: "Coder un déplacement",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce1-donnees-tableau",
        matiere: "maths",
        niveau: "CE1",
        domaine: "Données et probabilités",
        titre: "Lire un tableau à double entrée",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-ce2-num-comparer",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Numération",
        titre: "Comparer et ranger jusqu’à 10 000",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-num-relations",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Numération",
        titre: "Milliers, centaines, dizaines, unités",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-num-position",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Numération",
        titre: "Chiffre des… ou nombre de…",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-num-suites",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Numération",
        titre: "Compléter une suite jusqu’à 10 000",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-num-fractions-comparer",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Numération",
        titre: "Comparer des fractions inférieures à 1",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-num-fractions-egales",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Numération",
        titre: "Fractions égales",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-num-fractions-somme",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Numération",
        titre: "Additionner et soustraire des fractions",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-calc-posees",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Additions et soustractions posées",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce2-calc-fois-dix-cent",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Multiplier par 10 ou par 100",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce2-calc-fois-quatre-huit",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Multiplier par 4 ou par 8",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce2-calc-fois-dizaines",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Multiplier par des dizaines entières",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce2-calc-decomposer-produit",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Multiplier en décomposant",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce2-calc-division",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Diviser avec les tables",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce2-calc-vocabulaire",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Facteur, produit, multiple",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-ce2-calc-ajouter-soustraire",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Calcul",
        titre: "Ajouter ou soustraire 9, 19, 29…",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-ce2-pb-comparaison",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Problèmes",
        titre: "Trois fois plus, deux fois moins",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-ce2-pb-etapes",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Problèmes",
        titre: "Problème en deux ou trois étapes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-ce2-pb-partage",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Problèmes",
        titre: "Problème de partage ou de groupement",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-ce2-pb-combinaisons",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Problèmes",
        titre: "Combien de possibilités ?",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-ce2-mes-perimetre",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Grandeurs et mesures",
        titre: "Périmètre d’un polygone",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce2-mes-contenances",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Grandeurs et mesures",
        titre: "Litre, décilitre et centilitre",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce2-mes-tonne",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Grandeurs et mesures",
        titre: "Gramme, kilogramme et tonne",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce2-mes-monnaie",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Grandeurs et mesures",
        titre: "Additionner et rendre des euros",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce2-mes-heure",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Grandeurs et mesures",
        titre: "Heures et minutes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce2-mes-durees",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Grandeurs et mesures",
        titre: "Calculer une durée",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-ce2-geo-figures",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Géométrie",
        titre: "Carré, rectangle, losange, triangle rectangle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-ce2-geo-solides",
        matiere: "maths",
        niveau: "CE2",
        domaine: "Géométrie",
        titre: "Décrire un solide",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-comparer",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Comparer et encadrer de grands nombres",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-position",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Valeur des chiffres dans un grand nombre",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-multiples",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Multiples et diviseurs",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-fractions-entier",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Fraction et nombre entier",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-fractions-comparer",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Comparer des fractions",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-fractions-somme",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Additionner et soustraire des fractions",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-fraction-quantite",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Fraction d’une quantité",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-decimaux-comparer",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Comparer des nombres décimaux",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-decimaux-decomposer",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Unités, dixièmes et centièmes",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-num-arrondi",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Numération",
        titre: "Partie entière et arrondi",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-calc-tables",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Calcul",
        titre: "Automatiser les tables",
        types: [
          "calcul",
          "texte_a_trous",
          "association",
          "qcm"
        ]
      },
      {
        id: "ma-cm1-calc-dix-cent-mille",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Calcul",
        titre: "Multiplier un entier par 10, 100 ou 1 000",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm1-calc-mental",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Calcul",
        titre: "Procédures de calcul mental",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm1-calc-distributivite",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Calcul",
        titre: "Décomposer pour multiplier",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm1-calc-parentheses",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Calcul",
        titre: "Calculer avec des parenthèses",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm1-calc-estimer",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Calcul",
        titre: "Estimer un résultat",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-cm1-algebre-trous",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Algèbre",
        titre: "Égalités à trous",
        types: [
          "texte_a_trous",
          "qcm",
          "calcul"
        ]
      },
      {
        id: "ma-cm1-algebre-inconnu",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Algèbre",
        titre: "Trouver un nombre inconnu",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-cm1-algebre-suites",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Algèbre",
        titre: "Suites de nombres et de motifs",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-cm1-algebre-programme",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Algèbre",
        titre: "Exécuter un programme de calcul",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-cm1-pb-comparaison",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Problèmes",
        titre: "Problèmes de comparaison",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cm1-pb-proportionnalite",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Problèmes",
        titre: "Problème de proportionnalité",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cm1-pb-denombrement",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Problèmes",
        titre: "Dénombrer des possibilités",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cm1-mes-longueurs",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Grandeurs et mesures",
        titre: "Unités de longueur",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm1-mes-masses-contenances",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Grandeurs et mesures",
        titre: "Masses et contenances",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm1-mes-durees",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Grandeurs et mesures",
        titre: "Problèmes de durées",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm1-geo-vocabulaire",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Géométrie",
        titre: "Vocabulaire de la géométrie",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-geo-quadrilateres",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Géométrie",
        titre: "Carré, rectangle et losange",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-geo-cercle",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Géométrie",
        titre: "Cercle et disque",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-geo-angles",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Géométrie",
        titre: "Angles aigus, droits et obtus",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-geo-solides",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Géométrie",
        titre: "Les solides et leurs faces",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm1-donnees-tableau",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Données et probabilités",
        titre: "Lire un tableau pour résoudre un problème",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-cm1-donnees-hasard",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Données et probabilités",
        titre: "Possible, impossible, certain",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-cm1-algo-deplacement",
        matiere: "maths",
        niveau: "CM1",
        domaine: "Algorithmique",
        titre: "Programmer un déplacement",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-cm2-num-comparer",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Comparer et ranger de grands nombres",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-multiples-communs",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Diviseurs et multiples communs",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-fractions-entier",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Fractions supérieures à 1",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-fractions-somme",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Additionner et soustraire des fractions",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-fractions-produit",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Multiplier une fraction par un entier",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-fraction-quantite",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Fraction d’une quantité",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-decimaux-comparer",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Comparer et ranger des décimaux",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-ecritures",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Fraction décimale ou nombre à virgule",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-fractions-usuelles",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Écriture décimale des fractions usuelles",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-num-arrondi",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Numération",
        titre: "Arrondir un nombre décimal",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-calc-mental-decimaux",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Calcul",
        titre: "Calcul mental avec des décimaux",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm2-calc-mult-decimal",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Calcul",
        titre: "Multiplier un décimal par un entier",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm2-calc-division-decimale",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Calcul",
        titre: "La division décimale",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm2-calc-parentheses",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Calcul",
        titre: "Calculer avec des parenthèses",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm2-calc-distributivite",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Calcul",
        titre: "Décomposer pour calculer",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-cm2-calc-estimer",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Calcul",
        titre: "Ordre de grandeur",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-cm2-algebre-trous",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Algèbre",
        titre: "Égalités à trous",
        types: [
          "texte_a_trous",
          "qcm",
          "calcul"
        ]
      },
      {
        id: "ma-cm2-algebre-problemes",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Algèbre",
        titre: "Problèmes avec des nombres inconnus",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-cm2-algebre-suites",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Algèbre",
        titre: "Suites de nombres et de motifs",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-cm2-algebre-programme",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Algèbre",
        titre: "Programmes de calcul",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-cm2-pb-etapes",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Problèmes",
        titre: "Problèmes à plusieurs étapes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cm2-pb-comparaison",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Problèmes",
        titre: "Problèmes de comparaison multiplicative",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cm2-pb-denombrement",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Problèmes",
        titre: "Dénombrement et optimisation",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-cm2-mes-conversions-aires",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Grandeurs et mesures",
        titre: "Convertir des aires",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm2-mes-aire-perimetre",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Grandeurs et mesures",
        titre: "Ne pas confondre aire et périmètre",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm2-mes-durees",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Grandeurs et mesures",
        titre: "Calculer avec des durées",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-cm2-geo-figures",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Géométrie",
        titre: "Triangles et quadrilatères",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-geo-polygones",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Géométrie",
        titre: "Pentagone, hexagone et autres polygones",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-geo-droites",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Géométrie",
        titre: "Perpendiculaires et parallèles",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-geo-programme",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Géométrie",
        titre: "Lire un programme de construction",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-geo-angles",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Géométrie",
        titre: "Les angles et l’angle droit de 90°",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-cm2-donnees-tableaux",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Données et probabilités",
        titre: "Tableaux et diagrammes",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-cm2-donnees-probabilites",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Données et probabilités",
        titre: "Probabilités simples",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-cm2-algo-instructions",
        matiere: "maths",
        niveau: "CM2",
        domaine: "Algorithmique",
        titre: "Suite d’instructions",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-6e-num-position",
        matiere: "maths",
        niveau: "6e",
        domaine: "Numération",
        titre: "Valeur des chiffres d’un nombre décimal",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-num-grands-nombres",
        matiere: "maths",
        niveau: "6e",
        domaine: "Numération",
        titre: "Grands nombres entiers",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-num-ecritures",
        matiere: "maths",
        niveau: "6e",
        domaine: "Numération",
        titre: "Plusieurs écritures d’un même nombre",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-num-encadrer",
        matiere: "maths",
        niveau: "6e",
        domaine: "Numération",
        titre: "Encadrer et intercaler des décimaux",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-num-quotient",
        matiere: "maths",
        niveau: "6e",
        domaine: "Numération",
        titre: "La fraction est un quotient",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-num-fractions-egales",
        matiere: "maths",
        niveau: "6e",
        domaine: "Numération",
        titre: "Fractions égales",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-num-fractions-comparer",
        matiere: "maths",
        niveau: "6e",
        domaine: "Numération",
        titre: "Comparer et ranger des fractions",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-calc-fraction-nombre",
        matiere: "maths",
        niveau: "6e",
        domaine: "Calcul",
        titre: "Multiplier une fraction par un entier",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-6e-calc-somme-decimaux",
        matiere: "maths",
        niveau: "6e",
        domaine: "Calcul",
        titre: "Additionner et soustraire des décimaux",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-6e-calc-produit-decimaux",
        matiere: "maths",
        niveau: "6e",
        domaine: "Calcul",
        titre: "Multiplier deux nombres décimaux",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-6e-calc-dixieme",
        matiere: "maths",
        niveau: "6e",
        domaine: "Calcul",
        titre: "Multiplier par 0,1, 0,01 ou 0,001",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-6e-calc-division-decimale",
        matiere: "maths",
        niveau: "6e",
        domaine: "Calcul",
        titre: "Diviser un décimal par un entier",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-6e-calc-division-euclidienne",
        matiere: "maths",
        niveau: "6e",
        domaine: "Calcul",
        titre: "La division euclidienne",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-6e-calc-ordre-grandeur",
        matiere: "maths",
        niveau: "6e",
        domaine: "Calcul",
        titre: "Contrôler avec un ordre de grandeur",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-6e-pb-operations",
        matiere: "maths",
        niveau: "6e",
        domaine: "Problèmes",
        titre: "Problèmes sur les décimaux",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-6e-pb-fractions",
        matiere: "maths",
        niveau: "6e",
        domaine: "Problèmes",
        titre: "Problèmes avec des fractions",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-6e-pb-proportionnalite",
        matiere: "maths",
        niveau: "6e",
        domaine: "Problèmes",
        titre: "Problèmes de proportionnalité",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-6e-pb-echelles",
        matiere: "maths",
        niveau: "6e",
        domaine: "Problèmes",
        titre: "Premiers problèmes d’échelle",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-6e-calc-pourcentages",
        matiere: "maths",
        niveau: "6e",
        domaine: "Calcul",
        titre: "Calculer un pourcentage",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-6e-algebre-inconnues",
        matiere: "maths",
        niveau: "6e",
        domaine: "Algèbre",
        titre: "Nombres inconnus",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-6e-algebre-motifs",
        matiere: "maths",
        niveau: "6e",
        domaine: "Algèbre",
        titre: "Motifs évolutifs",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-6e-mes-perimetre-disque",
        matiere: "maths",
        niveau: "6e",
        domaine: "Grandeurs et mesures",
        titre: "Longueur d’un cercle",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-6e-mes-conversions",
        matiere: "maths",
        niveau: "6e",
        domaine: "Grandeurs et mesures",
        titre: "Convertir des aires et des durées",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-6e-geo-cercle",
        matiere: "maths",
        niveau: "6e",
        domaine: "Géométrie",
        titre: "Cercle, disque, rayon, corde",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-geo-mediatrice",
        matiere: "maths",
        niveau: "6e",
        domaine: "Géométrie",
        titre: "Médiatrice d’un segment",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-geo-vocabulaire-angles",
        matiere: "maths",
        niveau: "6e",
        domaine: "Géométrie",
        titre: "Vocabulaire des angles",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-geo-somme-angles",
        matiere: "maths",
        niveau: "6e",
        domaine: "Géométrie",
        titre: "Angles d’un triangle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-geo-symetrie-proprietes",
        matiere: "maths",
        niveau: "6e",
        domaine: "Géométrie",
        titre: "Propriétés de la symétrie axiale",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-6e-donnees-tableau",
        matiere: "maths",
        niveau: "6e",
        domaine: "Données et probabilités",
        titre: "Organiser des données dans un tableau",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-6e-donnees-probabilites",
        matiere: "maths",
        niveau: "6e",
        domaine: "Données et probabilités",
        titre: "Calculer une probabilité simple",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-5e-calc-vocabulaire",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Somme, différence, produit, quotient",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-5e-calc-diviser-decimal",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Diviser par un nombre décimal",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-5e-calc-distributivite",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Distributivité sur des nombres",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-5e-calc-multiples",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Multiples et diviseurs",
        types: [
          "qcm",
          "vrai_faux",
          "reponse_courte",
          "association"
        ]
      },
      {
        id: "ma-5e-calc-relatifs-somme",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Additionner et soustraire des relatifs",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-5e-calc-relatifs-enchainer",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Enchaîner additions et soustractions de relatifs",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-5e-calc-fractions-difference",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Soustraire des fractions",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-5e-calc-carres-cubes",
        matiere: "maths",
        niveau: "5e",
        domaine: "Calcul",
        titre: "Carrés et cubes",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-5e-num-relatifs-comparer",
        matiere: "maths",
        niveau: "5e",
        domaine: "Numération",
        titre: "Comparer et ranger des relatifs",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-num-relatifs-vocabulaire",
        matiere: "maths",
        niveau: "5e",
        domaine: "Numération",
        titre: "Opposé et valeur absolue",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-num-fractions-comparer",
        matiere: "maths",
        niveau: "5e",
        domaine: "Numération",
        titre: "Comparer des fractions",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-algebre-substituer",
        matiere: "maths",
        niveau: "5e",
        domaine: "Algèbre",
        titre: "Calculer avec une lettre",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-5e-algebre-formules",
        matiere: "maths",
        niveau: "5e",
        domaine: "Algèbre",
        titre: "Produire une formule",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-5e-algebre-reduire",
        matiere: "maths",
        niveau: "5e",
        domaine: "Algèbre",
        titre: "Réduire une expression",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-5e-algebre-developper",
        matiere: "maths",
        niveau: "5e",
        domaine: "Algèbre",
        titre: "Développer et factoriser avec k(a + b)",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-5e-algebre-tester",
        matiere: "maths",
        niveau: "5e",
        domaine: "Algèbre",
        titre: "Tester une égalité",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-5e-algebre-equations",
        matiere: "maths",
        niveau: "5e",
        domaine: "Algèbre",
        titre: "Équations ax = c et x + b = c",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-5e-pb-relatifs",
        matiere: "maths",
        niveau: "5e",
        domaine: "Problèmes",
        titre: "Problèmes avec des relatifs",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-5e-pb-fractions",
        matiere: "maths",
        niveau: "5e",
        domaine: "Problèmes",
        titre: "Problèmes avec des fractions",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-5e-pb-proportionnalite",
        matiere: "maths",
        niveau: "5e",
        domaine: "Problèmes",
        titre: "Proportionnalité, vitesse et prix",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-5e-analyse-formule",
        matiere: "maths",
        niveau: "5e",
        domaine: "Analyse",
        titre: "Une grandeur en fonction d’une autre",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-5e-mes-volumes",
        matiere: "maths",
        niveau: "5e",
        domaine: "Grandeurs et mesures",
        titre: "Volumes du pavé, du prisme et du cylindre",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-5e-mes-conversions",
        matiere: "maths",
        niveau: "5e",
        domaine: "Grandeurs et mesures",
        titre: "Volumes et contenances",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-5e-mes-aire-triangle",
        matiere: "maths",
        niveau: "5e",
        domaine: "Grandeurs et mesures",
        titre: "Aire d’un triangle",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-5e-geo-droites-remarquables",
        matiere: "maths",
        niveau: "5e",
        domaine: "Géométrie",
        titre: "Médiatrices, hauteurs et médianes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-geo-parallelogrammes",
        matiere: "maths",
        niveau: "5e",
        domaine: "Géométrie",
        titre: "Propriétés du parallélogramme",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-geo-parallelogrammes-particuliers",
        matiere: "maths",
        niveau: "5e",
        domaine: "Géométrie",
        titre: "Rectangle, losange ou carré ?",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-geo-symetrie-centrale",
        matiere: "maths",
        niveau: "5e",
        domaine: "Géométrie",
        titre: "Symétrie centrale",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-geo-reperage",
        matiere: "maths",
        niveau: "5e",
        domaine: "Géométrie",
        titre: "Repérage dans le plan",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-5e-donnees-probabilites",
        matiere: "maths",
        niveau: "5e",
        domaine: "Données et probabilités",
        titre: "Probabilités simples",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-5e-algo-expression",
        matiere: "maths",
        niveau: "5e",
        domaine: "Algorithmique",
        titre: "Prévoir le résultat d’un programme",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-4e-num-puissances-definition",
        matiere: "maths",
        niveau: "4e",
        domaine: "Numération",
        titre: "Définition d’une puissance",
        types: [
          "calcul",
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-num-prefixes",
        matiere: "maths",
        niveau: "4e",
        domaine: "Numération",
        titre: "Préfixes et ordres de grandeur",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-num-racine-carree",
        matiere: "maths",
        niveau: "4e",
        domaine: "Numération",
        titre: "Racine carrée et carrés parfaits",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-num-fractions-egales",
        matiere: "maths",
        niveau: "4e",
        domaine: "Numération",
        titre: "Fractions égales et simplification",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-num-premiers",
        matiere: "maths",
        niveau: "4e",
        domaine: "Numération",
        titre: "Nombres premiers",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-calc-fractions-produit",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Multiplier des fractions",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-4e-calc-fractions-quotient",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Inverse et division de fractions",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-4e-calc-fractions-priorites",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Calculs enchaînés avec des fractions",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-4e-calc-fractions-somme",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Somme de fractions",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-4e-algebre-substituer",
        matiere: "maths",
        niveau: "4e",
        domaine: "Algèbre",
        titre: "Valeur d’une expression littérale",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-4e-algebre-programme",
        matiere: "maths",
        niveau: "4e",
        domaine: "Algèbre",
        titre: "Programme de calcul et expression",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-4e-algebre-preuve",
        matiere: "maths",
        niveau: "4e",
        domaine: "Algèbre",
        titre: "Démontrer avec le calcul littéral",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-4e-algebre-mise-en-equation",
        matiere: "maths",
        niveau: "4e",
        domaine: "Algèbre",
        titre: "Mettre un problème en équation",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-4e-pb-ratio",
        matiere: "maths",
        niveau: "4e",
        domaine: "Problèmes",
        titre: "Partager selon un ratio",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-4e-pb-vitesse",
        matiere: "maths",
        niveau: "4e",
        domaine: "Problèmes",
        titre: "Vitesse, distance, durée",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-4e-calc-quatrieme",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Quatrième proportionnelle",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-4e-calc-pourcentages",
        matiere: "maths",
        niveau: "4e",
        domaine: "Calcul",
        titre: "Calculer avec des pourcentages",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-4e-analyse-dependance",
        matiere: "maths",
        niveau: "4e",
        domaine: "Analyse",
        titre: "Dépendance entre deux grandeurs",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-4e-geo-reciproque-pythagore",
        matiere: "maths",
        niveau: "4e",
        domaine: "Géométrie",
        titre: "Le triangle est-il rectangle ?",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-geo-milieux",
        matiere: "maths",
        niveau: "4e",
        domaine: "Géométrie",
        titre: "Parallèles dans un triangle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-geo-triangles-egaux",
        matiere: "maths",
        niveau: "4e",
        domaine: "Géométrie",
        titre: "Triangles égaux et triangles semblables",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-geo-inegalite",
        matiere: "maths",
        niveau: "4e",
        domaine: "Géométrie",
        titre: "Inégalité triangulaire",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-geo-transformations",
        matiere: "maths",
        niveau: "4e",
        domaine: "Géométrie",
        titre: "Symétries, translation et rotation",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-4e-mes-volumes",
        matiere: "maths",
        niveau: "4e",
        domaine: "Grandeurs et mesures",
        titre: "Volumes de la pyramide et du cône",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-4e-mes-conversions",
        matiere: "maths",
        niveau: "4e",
        domaine: "Grandeurs et mesures",
        titre: "Conversions d’aires et de volumes",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-4e-donnees-mediane",
        matiere: "maths",
        niveau: "4e",
        domaine: "Données et probabilités",
        titre: "Médiane et étendue",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-4e-donnees-frequences",
        matiere: "maths",
        niveau: "4e",
        domaine: "Données et probabilités",
        titre: "Effectifs et fréquences",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-4e-donnees-probabilites",
        matiere: "maths",
        niveau: "4e",
        domaine: "Données et probabilités",
        titre: "Probabilité d’un évènement et de son contraire",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-4e-algo-condition",
        matiere: "maths",
        niveau: "4e",
        domaine: "Algorithmique",
        titre: "Instruction conditionnelle",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-num-diviseurs",
        matiere: "maths",
        niveau: "3e",
        domaine: "Numération",
        titre: "Divisibilité et problèmes d’arithmétique",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-num-notation-scientifique",
        matiere: "maths",
        niveau: "3e",
        domaine: "Numération",
        titre: "Notation scientifique",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-num-ecritures",
        matiere: "maths",
        niveau: "3e",
        domaine: "Numération",
        titre: "Écritures d’un nombre",
        types: [
          "qcm",
          "texte_a_trous",
          "entourer",
          "association",
          "vrai_faux",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-calc-fractions",
        matiere: "maths",
        niveau: "3e",
        domaine: "Calcul",
        titre: "Les quatre opérations sur les fractions",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-3e-calc-racine",
        matiere: "maths",
        niveau: "3e",
        domaine: "Calcul",
        titre: "Utiliser la racine carrée",
        types: [
          "calcul",
          "qcm",
          "entourer",
          "association",
          "vrai_faux",
          "texte_a_trous",
          "barrer_intrus"
        ]
      },
      {
        id: "ma-3e-algebre-double-distributivite",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algèbre",
        titre: "Double distributivité",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-algebre-factoriser",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algèbre",
        titre: "Factoriser",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-algebre-equation-premier-degre",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algèbre",
        titre: "Équations du premier degré",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-algebre-x2",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algèbre",
        titre: "Équations x² = a",
        types: [
          "calcul",
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-algebre-mise-en-equation",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algèbre",
        titre: "Mettre un problème en équation",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-algebre-preuve",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algèbre",
        titre: "Démontrer avec le calcul littéral",
        types: [
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-analyse-image-antecedent",
        matiere: "maths",
        niveau: "3e",
        domaine: "Analyse",
        titre: "Image et antécédent",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-3e-analyse-lineaire",
        matiere: "maths",
        niveau: "3e",
        domaine: "Analyse",
        titre: "Fonction linéaire et proportionnalité",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-3e-analyse-affine",
        matiere: "maths",
        niveau: "3e",
        domaine: "Analyse",
        titre: "Fonction affine",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-3e-pb-pourcentages",
        matiere: "maths",
        niveau: "3e",
        domaine: "Problèmes",
        titre: "Évolutions en pourcentage",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-3e-pb-ratio-echelle",
        matiere: "maths",
        niveau: "3e",
        domaine: "Problèmes",
        titre: "Ratio, échelle et proportionnalité",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-3e-pb-grandeurs",
        matiere: "maths",
        niveau: "3e",
        domaine: "Problèmes",
        titre: "Vitesse, débit, masse volumique",
        types: [
          "reponse_courte",
          "qcm",
          "entourer"
        ]
      },
      {
        id: "ma-3e-geo-pythagore",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Pythagore et sa réciproque",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-geo-reciproque-thales",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Réciproque de Thalès",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-geo-angle-trigonometrie",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Calculer un angle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-geo-triangles-semblables",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Triangles semblables",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-geo-transformations",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Transformations du plan",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-geo-sphere-terre",
        matiere: "maths",
        niveau: "3e",
        domaine: "Géométrie",
        titre: "Se repérer sur la Terre",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "ma-3e-mes-agrandissement",
        matiere: "maths",
        niveau: "3e",
        domaine: "Grandeurs et mesures",
        titre: "Effet d’un agrandissement",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-3e-mes-volumes",
        matiere: "maths",
        niveau: "3e",
        domaine: "Grandeurs et mesures",
        titre: "Volumes des solides usuels",
        types: [
          "reponse_courte",
          "qcm",
          "entourer",
          "texte_a_trous",
          "vrai_faux",
          "association"
        ]
      },
      {
        id: "ma-3e-donnees-moyenne",
        matiere: "maths",
        niveau: "3e",
        domaine: "Données et probabilités",
        titre: "Moyenne, médiane et étendue",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-3e-donnees-deux-epreuves",
        matiere: "maths",
        niveau: "3e",
        domaine: "Données et probabilités",
        titre: "Expérience à deux épreuves",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-3e-donnees-frequence-probabilite",
        matiere: "maths",
        niveau: "3e",
        domaine: "Données et probabilités",
        titre: "Fréquence et probabilité",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "ma-3e-algo-variables",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algorithmique",
        titre: "Variables dans un programme",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "ma-3e-algo-figure",
        matiere: "maths",
        niveau: "3e",
        domaine: "Algorithmique",
        titre: "Programme qui trace une figure",
        types: [
          "qcm",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "qdm-cp-temps",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le temps",
        titre: "Se repérer dans la journée",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-espace",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "L'espace",
        titre: "Lire un plan très simple",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "qdm-ce2-vivant",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le vivant et la santé",
        titre: "Le cycle de vie d'une plante",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-frise",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "Frise chronologique",
        types: [
          "dates",
          "qcm",
          "association",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "pc-cm2-energie",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "L'énergie et les objets",
        titre: "Sources d'énergie du quotidien",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-cite",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "La cité athénienne",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-geo-habiter",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Géographie",
        titre: "Habiter une métropole",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-hist-medieval",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Histoire",
        titre: "Seigneurs et paysans",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-geo-ressources",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Géographie",
        titre: "Ressources et alimentation",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-hist-1789",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Histoire",
        titre: "La Révolution française",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-geo-villes",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Géographie",
        titre: "Des villes inégalement connectées",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "hg-3e-hist-guerres",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Repères des guerres mondiales",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-geo-ue",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Géographie",
        titre: "La France dans l'Union européenne",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-2nde-hist-humanisme",
        matiere: "histoire_geo",
        niveau: "2de",
        domaine: "Histoire",
        titre: "Humanisme et Renaissance",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-2nde-geo-developpement",
        matiere: "histoire_geo",
        niveau: "2de",
        domaine: "Géographie",
        titre: "Développement et transition",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-1ere-hist-republique",
        matiere: "histoire_geo",
        niveau: "1re",
        domaine: "Histoire",
        titre: "La IIIe République et l'école",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-1ere-geo-metropole",
        matiere: "histoire_geo",
        niveau: "1re",
        domaine: "Géographie",
        titre: "Métropolisation",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm1-classer",
        matiere: "svt",
        niveau: "CM1",
        domaine: "Le vivant",
        titre: "Classer le vivant",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm2-chaine",
        matiere: "svt",
        niveau: "CM2",
        domaine: "Le vivant",
        titre: "Chaîne alimentaire",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-plante",
        matiere: "svt",
        niveau: "6e",
        domaine: "Le vivant",
        titre: "Besoins des végétaux chlorophylliens",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-respiration",
        matiere: "svt",
        niveau: "5e",
        domaine: "Le corps humain et la santé",
        titre: "Respiration et circulation",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-reproduction",
        matiere: "svt",
        niveau: "4e",
        domaine: "Le corps humain et la santé",
        titre: "Puberté et reproduction humaine",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-genetique",
        matiere: "svt",
        niveau: "3e",
        domaine: "Le vivant",
        titre: "Information génétique",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-2nde-cellule",
        matiere: "svt",
        niveau: "2de",
        domaine: "Le vivant",
        titre: "La cellule",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-1ere-immunite",
        matiere: "svt",
        niveau: "1re",
        domaine: "Le vivant",
        titre: "Réaction immunitaire innée",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-tle-evolution",
        matiere: "svt",
        niveau: "Tle",
        domaine: "Le vivant",
        titre: "Sélection naturelle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-etats",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "La matière",
        titre: "États de l'eau",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm2-melanges",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "La matière",
        titre: "Mélanges et solutions",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-circuit",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "Lumière, son et signaux",
        titre: "Circuit électrique simple",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-eau",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "La matière",
        titre: "Mélanges aqueux",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-4e-atome",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "La matière",
        titre: "Atome et molécule",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-transformation",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "La matière",
        titre: "Transformation chimique",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-2nde-mole",
        matiere: "physique_chimie",
        niveau: "1re",
        domaine: "La matière",
        titre: "Masse molaire et quantité de matière",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-2nde-quantite",
        matiere: "physique_chimie",
        niveau: "2de",
        domaine: "La matière",
        titre: "Quantité de matière et nombre d'entités",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-1ere-vitesse",
        matiere: "physique_chimie",
        niveau: "2de",
        domaine: "Mouvement et interactions",
        titre: "Vitesse et référentiel",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-1ere-forces",
        matiere: "physique_chimie",
        niveau: "1re",
        domaine: "Mouvement et interactions",
        titre: "Somme des forces et variation du vecteur vitesse",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-tle-ph",
        matiere: "physique_chimie",
        niveau: "Tle",
        domaine: "La matière",
        titre: "pH et force d'un acide",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-presenter",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Communication et culture",
        titre: "Se présenter",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-5e-routine",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Une routine au present simple",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-past",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Past simple des verbes réguliers",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-opinion",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Communication et culture",
        titre: "Donner un avis",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-2nde-linkers",
        matiere: "anglais",
        niveau: "2de",
        domaine: "Communication et culture",
        titre: "Relier deux idées",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-1ere-main-idea",
        matiere: "anglais",
        niveau: "1re",
        domaine: "Communication et culture",
        titre: "Idée principale d'un paragraphe",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-tle-nuance",
        matiere: "anglais",
        niveau: "Tle",
        domaine: "Communication et culture",
        titre: "Nuancer un propos",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "emc-ce2-regles",
        matiere: "emc",
        niveau: "CE2",
        domaine: "Vivre ensemble",
        titre: "Les règles de la classe",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm2-egalite",
        matiere: "emc",
        niveau: "CM2",
        domaine: "Vivre ensemble",
        titre: "Filles et garçons, mêmes droits",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-6e-laicite",
        matiere: "emc",
        niveau: "6e",
        domaine: "La République et ses institutions",
        titre: "La laïcité à l'école",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-3e-loi",
        matiere: "emc",
        niveau: "3e",
        domaine: "La République et ses institutions",
        titre: "La loi et la règle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-2nde-etat-droit",
        matiere: "emc",
        niveau: "2de",
        domaine: "La République et ses institutions",
        titre: "L'État de droit et les libertés",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-tle-expression",
        matiere: "emc",
        niveau: "2de",
        domaine: "Vivre ensemble",
        titre: "Liberté d'expression et limites",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-tle-debat",
        matiere: "emc",
        niveau: "Tle",
        domaine: "Vivre ensemble",
        titre: "Débattre et délibérer en démocratie",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ses-2nde-marche",
        matiere: "ses",
        niveau: "2de",
        domaine: "Économie et société",
        titre: "Offre, demande et prix",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ses-2nde-socialisation",
        matiere: "ses",
        niveau: "1re",
        domaine: "Économie et société",
        titre: "Socialisation primaire et secondaire",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ses-2nde-instances",
        matiere: "ses",
        niveau: "2de",
        domaine: "Économie et société",
        titre: "Socialisation : famille, école, pairs, médias",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ses-1ere-chomage",
        matiere: "ses",
        niveau: "Tle",
        domaine: "Économie et société",
        titre: "Définir le chômage",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "ses-tle-inegalites",
        matiere: "ses",
        niveau: "Tle",
        domaine: "Économie et société",
        titre: "Revenu et patrimoine",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "philo-tle-conscience",
        matiere: "philosophie",
        niveau: "Tle",
        domaine: "Notions",
        titre: "Conscience de soi et conscience morale",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "philo-tle-liberte",
        matiere: "philosophie",
        niveau: "Tle",
        domaine: "Notions",
        titre: "Liberté et contrainte",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "philo-tle-verite",
        matiere: "philosophie",
        niveau: "Tle",
        domaine: "Notions",
        titre: "Opinion, croyance et savoir",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "philo-tle-etat",
        matiere: "philosophie",
        niveau: "Tle",
        domaine: "Notions",
        titre: "À quoi sert une loi ?",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-jours",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le temps",
        titre: "Les jours de la semaine",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-mois-saisons",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le temps",
        titre: "Les mois et les saisons",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-jour-nuit",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le temps",
        titre: "Le jour et la nuit",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-passe-futur",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le temps",
        titre: "Passé, présent, futur",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-mesurer-temps",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le temps",
        titre: "Mesurer le temps",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-generations",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le temps",
        titre: "Les générations d’une famille",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-reperes-espace",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "L'espace",
        titre: "Se repérer dans l’espace",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-lieux-ecole",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "L'espace",
        titre: "Les lieux de l’école et du quartier",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-continents",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "L'espace",
        titre: "Continents et océans",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-vivant-non-vivant",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le vivant et la santé",
        titre: "Vivant ou non vivant",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-milieux",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le vivant et la santé",
        titre: "Les êtres vivants et leur milieu",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-proteger",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le vivant et la santé",
        titre: "Protéger la nature",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-aliments",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le vivant et la santé",
        titre: "Les familles d’aliments",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-corps",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le vivant et la santé",
        titre: "Les parties du corps et les articulations",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-hygiene",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "Le vivant et la santé",
        titre: "Prendre soin de son corps",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-eau-etats",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "La matière et les objets",
        titre: "L’eau solide et l’eau liquide",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-masse-temperature",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "La matière et les objets",
        titre: "Lourd, léger, chaud, froid",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-cp-objets",
        matiere: "questionner_le_monde",
        niveau: "CP",
        domaine: "La matière et les objets",
        titre: "Les objets techniques",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-calendrier",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "Le temps",
        titre: "Lire un calendrier",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-unites-temps",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "Le temps",
        titre: "Les unités de temps",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-ordre-evenements",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "Le temps",
        titre: "Avant, après, en même temps",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-modes-de-vie",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "Le temps",
        titre: "La vie d’autrefois et d’aujourd’hui",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-position-deplacement",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "L'espace",
        titre: "Décrire une position et un déplacement",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-continents-oceans",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "L'espace",
        titre: "La Terre, les continents et les océans",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-ville-campagne",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "L'espace",
        titre: "Ville et campagne",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "qdm-ce1-animaux-regime",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "Le vivant et la santé",
        titre: "Ce que mangent les animaux",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-plante-besoins",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "Le vivant et la santé",
        titre: "Les besoins des plantes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-cycle-animal",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "Le vivant et la santé",
        titre: "Le cycle de vie d’un animal",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-dents",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "Le vivant et la santé",
        titre: "Les dents",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-equilibre",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "Le vivant et la santé",
        titre: "Un repas équilibré",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-eau-changements",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "La matière et les objets",
        titre: "L’eau gèle, la glace fond",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-electricite",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "La matière et les objets",
        titre: "Avec ou sans électricité",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-circuit",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "La matière et les objets",
        titre: "Le circuit électrique",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce1-objets-metiers",
        matiere: "questionner_le_monde",
        niveau: "CE1",
        domaine: "La matière et les objets",
        titre: "Objets, outils et métiers",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-periodes",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le temps",
        titre: "Les grandes périodes de l’histoire",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-siecles",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le temps",
        titre: "Année, siècle, millénaire",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-prehistoire",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le temps",
        titre: "La vie à la Préhistoire",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-personnages",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le temps",
        titre: "Quelques personnages et dates",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-modes-de-vie",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le temps",
        titre: "Les modes de vie à travers le temps",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-carte",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "L'espace",
        titre: "Les éléments d’une carte",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "qdm-ce2-points-cardinaux",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "L'espace",
        titre: "Les points cardinaux",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-paysages",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "L'espace",
        titre: "Reconnaître des paysages",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "qdm-ce2-systeme-solaire",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "L'espace",
        titre: "La Terre, la Lune et le Soleil",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-france-villes",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "L'espace",
        titre: "La France et ses villes",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-chaine",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le vivant et la santé",
        titre: "Les chaînes alimentaires",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-croissance",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le vivant et la santé",
        titre: "Grandir avec ou sans métamorphose",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-deplacements",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le vivant et la santé",
        titre: "Les déplacements des animaux",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-mouvement",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le vivant et la santé",
        titre: "Muscles et articulations",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-sante",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "Le vivant et la santé",
        titre: "Les effets de l’activité physique",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-trois-etats",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "La matière et les objets",
        titre: "Les trois états de la matière",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-changements-etat",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "La matière et les objets",
        titre: "Les changements d’état de l’eau",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-air",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "La matière et les objets",
        titre: "L’air existe",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-conducteurs",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "La matière et les objets",
        titre: "Conducteurs et isolants",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "qdm-ce2-ordinateur",
        matiere: "questionner_le_monde",
        niveau: "CE2",
        domaine: "La matière et les objets",
        titre: "L’ordinateur et ses éléments",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-seigneurie",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "La seigneurie au Moyen Âge",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-eglise",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "L’Église au Moyen Âge",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-villes",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "Les villes au Moyen Âge",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-francois-ier",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "François Ier et la Renaissance",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-henri-iv",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "Henri IV et l’édit de Nantes",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-louis-xiv",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "Louis XIV, un roi absolu",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-ordres",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "Les trois ordres",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-explorations",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "Les grandes explorations",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-esclavage",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "La traite et l’esclavage",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-hist-1789",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Histoire",
        titre: "L’année 1789",
        types: [
          "dates",
          "qcm",
          "association",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "hg-cm1-geo-nourrir",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Géographie",
        titre: "Se nourrir dans le monde",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-geo-inegalites",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Géographie",
        titre: "Les inégalités dans le monde",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-geo-deplacer",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Géographie",
        titre: "Se déplacer",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm1-geo-internet",
        matiere: "histoire_geo",
        niveau: "CM1",
        domaine: "Géographie",
        titre: "Communiquer avec Internet",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-hist-republique",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Histoire",
        titre: "Le temps de la République",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-hist-jules-ferry",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Histoire",
        titre: "L’école de Jules Ferry",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-hist-droits",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Histoire",
        titre: "Les droits conquis",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-hist-industrie",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Histoire",
        titre: "L’âge industriel",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-hist-ville-industrielle",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Histoire",
        titre: "La ville et la campagne au XIXe siècle",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-hist-grande-guerre",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Histoire",
        titre: "La Première Guerre mondiale",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-hist-seconde-guerre",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Histoire",
        titre: "La Seconde Guerre mondiale",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-hist-genocide",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Histoire",
        titre: "Le génocide des Juifs",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-hist-europe",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Histoire",
        titre: "La construction européenne",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-geo-deplacer",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Géographie",
        titre: "Se déplacer au quotidien",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-geo-durable",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Géographie",
        titre: "Déplacements et développement durable",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-geo-internet",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Géographie",
        titre: "Un monde de réseaux",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-cm2-geo-mieux-habiter",
        matiere: "histoire_geo",
        niveau: "CM2",
        domaine: "Géographie",
        titre: "Mieux habiter",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-humanite",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "Les débuts de l’humanité",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-neolithique",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "La révolution néolithique",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-ecriture",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "Premiers États, premières écritures",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-grecs",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "Le monde des cités grecques",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-rome",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "Rome, du mythe à l’histoire",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-monotheisme",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "La naissance du monothéisme juif",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-empire-romain",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "L’Empire romain",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-chretiens",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "Les débuts du christianisme",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-hist-route-soie",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Histoire",
        titre: "La route de la soie et la Chine des Han",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-geo-metropole-demain",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Géographie",
        titre: "La ville de demain",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-geo-contraintes",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Géographie",
        titre: "Habiter un espace à fortes contraintes",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-geo-agricole",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Géographie",
        titre: "Habiter un espace agricole",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-geo-littoraux",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Géographie",
        titre: "Habiter les littoraux",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-6e-geo-population",
        matiere: "histoire_geo",
        niveau: "6e",
        domaine: "Géographie",
        titre: "La répartition de la population mondiale",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-hist-byzance",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Histoire",
        titre: "Byzance et l’Europe carolingienne",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-hist-islam",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Histoire",
        titre: "La naissance de l’islam",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-hist-villes",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Histoire",
        titre: "La nouvelle société urbaine",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-hist-capetiens",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Histoire",
        titre: "Les rois capétiens et valois",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-hist-charles-quint",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Histoire",
        titre: "Charles Quint et Soliman",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-hist-humanisme",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Histoire",
        titre: "Humanisme et Renaissance",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-hist-reformes",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Histoire",
        titre: "Les réformes et les guerres de religion",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-hist-roi-absolu",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Histoire",
        titre: "De la Renaissance au roi absolu",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-geo-demographie",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Géographie",
        titre: "La croissance démographique",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-geo-richesse",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Géographie",
        titre: "Richesse et pauvreté dans le monde",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-geo-energie-eau",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Géographie",
        titre: "L’énergie et l’eau",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-geo-climat",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Géographie",
        titre: "Le changement climatique",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-5e-geo-risques",
        matiere: "histoire_geo",
        niveau: "5e",
        domaine: "Géographie",
        titre: "Prévenir les risques",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-hist-traites",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Histoire",
        titre: "Négoce, traites et esclavage",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-hist-lumieres",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Histoire",
        titre: "L’Europe des Lumières",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-hist-empire",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Histoire",
        titre: "Napoléon Bonaparte et l’Empire",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-hist-industrie",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Histoire",
        titre: "L’Europe de la révolution industrielle",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-hist-colonies",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Histoire",
        titre: "Conquêtes et sociétés coloniales",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-hist-vote",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Histoire",
        titre: "Voter de 1815 à 1870",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-hist-troisieme",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Histoire",
        titre: "La Troisième République",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-hist-femmes",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Histoire",
        titre: "Les femmes au XIXe siècle",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-geo-urbanisation",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Géographie",
        titre: "Espaces et paysages de l’urbanisation",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer"
        ]
      },
      {
        id: "hg-4e-geo-migrants",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Géographie",
        titre: "Un monde de migrants",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-geo-tourisme",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Géographie",
        titre: "Le tourisme et ses espaces",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-geo-mers",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Géographie",
        titre: "Mers et océans",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-geo-etats-unis",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Géographie",
        titre: "Les États-Unis et la mondialisation",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-4e-geo-afrique",
        matiere: "histoire_geo",
        niveau: "4e",
        domaine: "Géographie",
        titre: "Un grand ensemble africain",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-premiere-guerre",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Civils et militaires, 1914-1918",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-totalitarismes",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Les régimes totalitaires",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-front-populaire",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "La France des années 1930",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-aneantissement",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Une guerre d’anéantissement",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-vichy",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Vichy, collaboration et Résistance",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-decolonisation",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Indépendances et nouveaux États",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-guerre-froide",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Le monde au temps de la guerre froide",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-europe",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Le projet européen",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-apres-1989",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Le monde après 1989",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-refonder",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Refonder la République, 1944-1947",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-cinquieme",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "La Ve République",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-hist-societe",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Histoire",
        titre: "Femmes et hommes, 1950-1980",
        types: [
          "qcm",
          "dates",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-geo-aires-urbaines",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Géographie",
        titre: "Les aires urbaines en France",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-geo-espaces-productifs",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Géographie",
        titre: "Les espaces productifs",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-geo-faible-densite",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Géographie",
        titre: "Les espaces de faible densité",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-geo-amenager",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Géographie",
        titre: "Aménager le territoire",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-geo-ultramarins",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Géographie",
        titre: "Les territoires ultramarins",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "hg-3e-geo-france-monde",
        matiere: "histoire_geo",
        niveau: "3e",
        domaine: "Géographie",
        titre: "La France et l’Europe dans le monde",
        types: [
          "qcm",
          "association",
          "vrai_faux",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm1-espece",
        matiere: "svt",
        niveau: "CM1",
        domaine: "Le vivant",
        titre: "Espèce et parenté",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm1-developpement",
        matiere: "svt",
        niveau: "CM1",
        domaine: "Le vivant",
        titre: "De l’œuf à l’adulte",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm1-ecosysteme",
        matiere: "svt",
        niveau: "CM1",
        domaine: "Le vivant",
        titre: "Un écosystème",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm1-reseau",
        matiere: "svt",
        niveau: "CM1",
        domaine: "Le vivant",
        titre: "Les réseaux alimentaires",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm1-vegetaux",
        matiere: "svt",
        niveau: "CM1",
        domaine: "Le vivant",
        titre: "Les besoins des végétaux",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm1-meteo",
        matiere: "svt",
        niveau: "CM1",
        domaine: "La Terre et l'environnement",
        titre: "Les mesures de la météo",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm1-cerveau",
        matiere: "svt",
        niveau: "CM1",
        domaine: "Le corps humain et la santé",
        titre: "Le cerveau",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm1-puberte",
        matiere: "svt",
        niveau: "CM1",
        domaine: "Le corps humain et la santé",
        titre: "Le corps change à la puberté",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm2-organisation",
        matiere: "svt",
        niveau: "CM2",
        domaine: "Le vivant",
        titre: "Organisme, appareil, organe",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm2-classification",
        matiere: "svt",
        niveau: "CM2",
        domaine: "Le vivant",
        titre: "Classer en groupes emboîtés",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm2-fossiles",
        matiere: "svt",
        niveau: "CM2",
        domaine: "La Terre et l'environnement",
        titre: "Les fossiles et le temps long",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm2-digestion",
        matiere: "svt",
        niveau: "CM2",
        domaine: "Le corps humain et la santé",
        titre: "Le trajet des aliments",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm2-besoins",
        matiere: "svt",
        niveau: "CM2",
        domaine: "Le corps humain et la santé",
        titre: "Les besoins alimentaires",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm2-sang",
        matiere: "svt",
        niveau: "CM2",
        domaine: "Le corps humain et la santé",
        titre: "La circulation du sang",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm2-cycle-vie",
        matiere: "svt",
        niveau: "CM2",
        domaine: "Le vivant",
        titre: "Les cycles de vie",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-cm2-aliments-transformes",
        matiere: "svt",
        niveau: "CM2",
        domaine: "Le vivant",
        titre: "Fabriquer du pain ou du yaourt",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-cellule",
        matiere: "svt",
        niveau: "6e",
        domaine: "Le vivant",
        titre: "La cellule",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-parente",
        matiere: "svt",
        niveau: "6e",
        domaine: "Le vivant",
        titre: "Classer et lire un arbre de parenté",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-biodiversite",
        matiere: "svt",
        niveau: "6e",
        domaine: "Le vivant",
        titre: "Biodiversité actuelle et passée",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-pollinisation",
        matiere: "svt",
        niveau: "6e",
        domaine: "Le vivant",
        titre: "La pollinisation",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-conservation",
        matiere: "svt",
        niveau: "6e",
        domaine: "Le vivant",
        titre: "Conserver les aliments",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-reproduction",
        matiere: "svt",
        niveau: "6e",
        domaine: "Le corps humain et la santé",
        titre: "Puberté et reproduction humaine",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-decomposeurs",
        matiere: "svt",
        niveau: "6e",
        domaine: "Le vivant",
        titre: "Les décomposeurs du sol",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-terre-vie",
        matiere: "svt",
        niveau: "6e",
        domaine: "La Terre et l'environnement",
        titre: "La Terre, une planète habitée",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-6e-risques",
        matiere: "svt",
        niveau: "6e",
        domaine: "La Terre et l'environnement",
        titre: "Phénomènes naturels et risques",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-effort",
        matiere: "svt",
        niveau: "5e",
        domaine: "Le corps humain et la santé",
        titre: "Le corps pendant l’effort",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-digestion",
        matiere: "svt",
        niveau: "5e",
        domaine: "Le corps humain et la santé",
        titre: "La digestion",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-alimentation",
        matiere: "svt",
        niveau: "5e",
        domaine: "Le corps humain et la santé",
        titre: "Besoins nutritionnels",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-respirer-milieux",
        matiere: "svt",
        niveau: "5e",
        domaine: "Le vivant",
        titre: "Respirer dans différents milieux",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-reproduction",
        matiere: "svt",
        niveau: "5e",
        domaine: "Le vivant",
        titre: "Reproduction sexuée et asexuée",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-ecosystemes",
        matiere: "svt",
        niveau: "5e",
        domaine: "Le vivant",
        titre: "L’être humain et les écosystèmes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-meteo-climat",
        matiere: "svt",
        niveau: "5e",
        domaine: "La Terre et l'environnement",
        titre: "Météo et climat",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-erosion",
        matiere: "svt",
        niveau: "5e",
        domaine: "La Terre et l'environnement",
        titre: "L’eau et les paysages",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-5e-ressources",
        matiere: "svt",
        niveau: "5e",
        domaine: "La Terre et l'environnement",
        titre: "Exploiter une ressource naturelle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-seismes",
        matiere: "svt",
        niveau: "4e",
        domaine: "La Terre et l'environnement",
        titre: "Les séismes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-volcans",
        matiere: "svt",
        niveau: "4e",
        domaine: "La Terre et l'environnement",
        titre: "Les volcans",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-plaques",
        matiere: "svt",
        niveau: "4e",
        domaine: "La Terre et l'environnement",
        titre: "La tectonique des plaques",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-risque",
        matiere: "svt",
        niveau: "4e",
        domaine: "La Terre et l'environnement",
        titre: "Aléa, enjeu et risque",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-systeme-nerveux",
        matiere: "svt",
        niveau: "4e",
        domaine: "Le corps humain et la santé",
        titre: "Le système nerveux",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-hygiene-cerveau",
        matiere: "svt",
        niveau: "4e",
        domaine: "Le corps humain et la santé",
        titre: "Protéger son cerveau",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-contraception",
        matiere: "svt",
        niveau: "4e",
        domaine: "Le corps humain et la santé",
        titre: "Grossesse et contraception",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-populations",
        matiere: "svt",
        niveau: "4e",
        domaine: "Le vivant",
        titre: "La dynamique des populations",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-4e-plante-nutrition",
        matiere: "svt",
        niveau: "4e",
        domaine: "Le vivant",
        titre: "La nutrition des plantes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-adn",
        matiere: "svt",
        niveau: "3e",
        domaine: "Le vivant",
        titre: "ADN, gènes et allèles",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-phenotype",
        matiere: "svt",
        niveau: "3e",
        domaine: "Le vivant",
        titre: "Génotype, phénotype, environnement",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-meiose",
        matiere: "svt",
        niveau: "3e",
        domaine: "Le vivant",
        titre: "Méiose et fécondation",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-evolution",
        matiere: "svt",
        niveau: "3e",
        domaine: "Le vivant",
        titre: "L’évolution et la sélection naturelle",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-parente",
        matiere: "svt",
        niveau: "3e",
        domaine: "Le vivant",
        titre: "La parenté entre espèces",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-microbes",
        matiere: "svt",
        niveau: "3e",
        domaine: "Le corps humain et la santé",
        titre: "Le monde microbien",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-immunite",
        matiere: "svt",
        niveau: "3e",
        domaine: "Le corps humain et la santé",
        titre: "Les défenses de l’organisme",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-vaccins",
        matiere: "svt",
        niveau: "3e",
        domaine: "Le corps humain et la santé",
        titre: "Vaccins, antibiotiques, antiseptiques",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-climat",
        matiere: "svt",
        niveau: "3e",
        domaine: "La Terre et l'environnement",
        titre: "Le changement climatique",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "svt-3e-ressources",
        matiere: "svt",
        niveau: "3e",
        domaine: "La Terre et l'environnement",
        titre: "Énergies fossiles et renouvelables",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-melanges",
        matiere: "physique_chimie",
        niveau: "CM1",
        domaine: "La matière",
        titre: "Mélanges homogènes et hétérogènes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-dissolution",
        matiere: "physique_chimie",
        niveau: "CM1",
        domaine: "La matière",
        titre: "Dissoudre un solide dans l’eau",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-masse",
        matiere: "physique_chimie",
        niveau: "CM1",
        domaine: "La matière",
        titre: "Mesurer une masse",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-deplacement",
        matiere: "physique_chimie",
        niveau: "CM1",
        domaine: "Mouvement et interactions",
        titre: "Mesurer une distance et une durée",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-ombres",
        matiere: "physique_chimie",
        niveau: "CM1",
        domaine: "Lumière, son et signaux",
        titre: "Lumière et ombres",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-lune",
        matiere: "physique_chimie",
        niveau: "CM1",
        domaine: "Lumière, son et signaux",
        titre: "Les phases de la Lune",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-objets",
        matiere: "physique_chimie",
        niveau: "CM1",
        domaine: "L'énergie et les objets",
        titre: "Objets techniques et besoins",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-evolution-objets",
        matiere: "physique_chimie",
        niveau: "CM1",
        domaine: "L'énergie et les objets",
        titre: "L’évolution des objets",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm1-programme",
        matiere: "physique_chimie",
        niveau: "CM1",
        domaine: "L'énergie et les objets",
        titre: "Un programme simple",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm2-etats",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "La matière",
        titre: "Solide, liquide ou gaz",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm2-materiaux",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "La matière",
        titre: "Naturel ou fabriqué",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm2-masse-volume",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "La matière",
        titre: "Masse et volume",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm2-mouvements",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "Mouvement et interactions",
        titre: "Décrire un mouvement",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm2-formes-energie",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "L'énergie et les objets",
        titre: "Les formes d’énergie",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm2-circuit",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "Lumière, son et signaux",
        titre: "Le circuit électrique",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm2-ombres",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "Lumière, son et signaux",
        titre: "Ombre propre, ombre portée",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-cm2-objets",
        matiere: "physique_chimie",
        niveau: "CM2",
        domaine: "L'énergie et les objets",
        titre: "L’évolution d’un objet technique",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-materiaux",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "La matière",
        titre: "Trier des matériaux",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-changement-etat",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "La matière",
        titre: "Températures de changement d’état",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-masse-volume",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "La matière",
        titre: "Masse et volume",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-melanges",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "La matière",
        titre: "Mélanges et saturation",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-securite",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "La matière",
        titre: "Les pictogrammes de sécurité",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-vitesse",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "Mouvement et interactions",
        titre: "Calculer une vitesse",
        types: [
          "calcul",
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "pc-6e-terre-soleil",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "Mouvement et interactions",
        titre: "Le jour et l’année",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-energies",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "L'énergie et les objets",
        titre: "Formes et conversions d’énergie",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-ressources",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "L'énergie et les objets",
        titre: "Énergies renouvelables ou non",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-6e-signaux",
        matiere: "physique_chimie",
        niveau: "6e",
        domaine: "Lumière, son et signaux",
        titre: "Transmettre une information",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-changements-etat",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "La matière",
        titre: "Changements d’état",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-particules",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "La matière",
        titre: "Décrire la matière par des particules",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-solubilite",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "La matière",
        titre: "Solubilité et miscibilité",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-corps-pur",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "La matière",
        titre: "Corps pur ou mélange",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-mouvement",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "Mouvement et interactions",
        titre: "Décrire un mouvement",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-vitesse",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "Mouvement et interactions",
        titre: "Vitesse, distance, durée",
        types: [
          "calcul",
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "pc-5e-energie",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "L'énergie et les objets",
        titre: "Sources et formes d’énergie",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-circuits",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "L'énergie et les objets",
        titre: "Circuits en série et en dérivation",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-lumiere",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "Lumière, son et signaux",
        titre: "Sources de lumière et ombres",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-5e-son",
        matiere: "physique_chimie",
        niveau: "5e",
        domaine: "Lumière, son et signaux",
        titre: "Les signaux sonores",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-4e-masse-volumique",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "La matière",
        titre: "La masse volumique",
        types: [
          "calcul",
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "pc-4e-formules",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "La matière",
        titre: "Lire une formule chimique",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-4e-combustions",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "La matière",
        titre: "Les combustions",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-4e-equations",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "La matière",
        titre: "Équations de réaction simples",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-4e-air",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "La matière",
        titre: "La composition de l’air",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-4e-forces",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "Mouvement et interactions",
        titre: "Actions et forces",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-4e-mouvement",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "Mouvement et interactions",
        titre: "Caractériser un mouvement",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-4e-tension-intensite",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "L'énergie et les objets",
        titre: "Tension et intensité",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-4e-ohm",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "L'énergie et les objets",
        titre: "La loi d’Ohm",
        types: [
          "calcul",
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "pc-4e-annee-lumiere",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "Lumière, son et signaux",
        titre: "La vitesse de la lumière",
        types: [
          "calcul",
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "pc-4e-son",
        matiere: "physique_chimie",
        niveau: "4e",
        domaine: "Lumière, son et signaux",
        titre: "Vitesse et fréquence du son",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-atome",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "La matière",
        titre: "La structure de l’atome",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-ions",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "La matière",
        titre: "Les ions",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-ph",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "La matière",
        titre: "pH, acide ou basique",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-acide-metal",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "La matière",
        titre: "Réaction entre un acide et un métal",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-univers",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "La matière",
        titre: "L’Univers et le système solaire",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-poids-masse",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "Mouvement et interactions",
        titre: "Poids et masse",
        types: [
          "calcul",
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "pc-3e-gravitation",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "Mouvement et interactions",
        titre: "La gravitation",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-energie-cinetique",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "L'énergie et les objets",
        titre: "L’énergie cinétique",
        types: [
          "calcul",
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "pc-3e-conservation",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "L'énergie et les objets",
        titre: "Conservation de l’énergie",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-puissance",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "L'énergie et les objets",
        titre: "Puissance et énergie électriques",
        types: [
          "calcul",
          "reponse_courte",
          "qcm",
          "vrai_faux"
        ]
      },
      {
        id: "pc-3e-lois-circuit",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "L'énergie et les objets",
        titre: "Les lois de l’électricité",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "pc-3e-signaux",
        matiere: "physique_chimie",
        niveau: "3e",
        domaine: "Lumière, son et signaux",
        titre: "Signaux et distances",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "en-ce2-couleurs",
        matiere: "anglais",
        niveau: "CE2",
        domaine: "Vocabulaire",
        titre: "Les couleurs et les nombres",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-ce2-animaux",
        matiere: "anglais",
        niveau: "CE2",
        domaine: "Vocabulaire",
        titre: "Les animaux",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-ce2-famille",
        matiere: "anglais",
        niveau: "CE2",
        domaine: "Vocabulaire",
        titre: "La famille",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-ce2-saluer",
        matiere: "anglais",
        niveau: "CE2",
        domaine: "Communication et culture",
        titre: "Saluer et se présenter",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-ce2-jours",
        matiere: "anglais",
        niveau: "CE2",
        domaine: "Vocabulaire",
        titre: "Les jours de la semaine",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm1-classe",
        matiere: "anglais",
        niveau: "CM1",
        domaine: "Vocabulaire",
        titre: "Le matériel et les consignes de classe",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm1-corps",
        matiere: "anglais",
        niveau: "CM1",
        domaine: "Vocabulaire",
        titre: "Le corps et les vêtements",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm1-nourriture",
        matiere: "anglais",
        niveau: "CM1",
        domaine: "Vocabulaire",
        titre: "Les aliments",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm1-date",
        matiere: "anglais",
        niveau: "CM1",
        domaine: "Vocabulaire",
        titre: "Les mois, les saisons et la météo",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm1-nombres",
        matiere: "anglais",
        niveau: "CM1",
        domaine: "Vocabulaire",
        titre: "Les nombres jusqu’à 50",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm1-have-got",
        matiere: "anglais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "I am, I have",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm1-can",
        matiere: "anglais",
        niveau: "CM1",
        domaine: "Grammaire",
        titre: "I can, I can’t",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm1-quotidien",
        matiere: "anglais",
        niveau: "CM1",
        domaine: "Vocabulaire",
        titre: "Les activités quotidiennes",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm1-questions",
        matiere: "anglais",
        niveau: "CM1",
        domaine: "Communication et culture",
        titre: "Questions et réponses simples",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-cm2-portrait",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Vocabulaire",
        titre: "Décrire une personne",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm2-maison",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Vocabulaire",
        titre: "La maison et les prépositions",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm2-ville",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Vocabulaire",
        titre: "La ville et les transports",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm2-nombres-heure",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Vocabulaire",
        titre: "Les nombres jusqu’à 100 et l’heure",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm2-loisirs",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Vocabulaire",
        titre: "Les loisirs et les sports",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm2-be",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Le verbe be",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm2-pluriel",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Le pluriel des noms",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm2-negation",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Phrase affirmative, négative, interrogative",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm2-imperatif",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Grammaire",
        titre: "Donner une consigne",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-cm2-lire",
        matiere: "anglais",
        niveau: "CM2",
        domaine: "Communication et culture",
        titre: "Comprendre un court message",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-6e-famille",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Vocabulaire",
        titre: "La famille et les nationalités",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-portrait",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Vocabulaire",
        titre: "L’apparence et le caractère",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-quotidien",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Vocabulaire",
        titre: "La vie quotidienne et la maison",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-paysages",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Vocabulaire",
        titre: "Pays et paysages",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-contes",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Vocabulaire",
        titre: "Contes et légendes",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-emotions",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Vocabulaire",
        titre: "Les émotions",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-be-have",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Be et have au présent",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-present-simple",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Le présent simple",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-can-must",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Can, can’t, must, mustn’t",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-possessifs",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Possessifs et génitif",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-pronoms",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Pronoms sujets et compléments",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-pluriels",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Articles, démonstratifs et pluriels irréguliers",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-prepositions",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Les prépositions de lieu et de temps",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-questions",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Grammaire",
        titre: "Les mots interrogatifs",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-6e-lire",
        matiere: "anglais",
        niveau: "6e",
        domaine: "Communication et culture",
        titre: "Comprendre un texte court",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-5e-ecole",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Vocabulaire",
        titre: "L’école et les loisirs",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-saisons",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Vocabulaire",
        titre: "Paysages, temps et saisons",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-cuisine",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Vocabulaire",
        titre: "Les traditions culinaires",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-voyage",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Vocabulaire",
        titre: "Transports et déplacements",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-royaume-uni",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Communication et culture",
        titre: "Le Royaume-Uni",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-5e-present-ing",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Present simple ou be + -ing",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-preterit",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Le prétérit",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-futur",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Parler du futur",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-modaux",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Can, must, should",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-comparatifs",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Comparatifs et superlatifs",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-quantifieurs",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Much, many, some",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-frequence",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Les adverbes de fréquence",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-connecteurs",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Grammaire",
        titre: "Relier des phrases",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-5e-lire",
        matiere: "anglais",
        niveau: "5e",
        domaine: "Communication et culture",
        titre: "Comprendre un texte",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-4e-sport",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Vocabulaire",
        titre: "Le sport",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-ville",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Vocabulaire",
        titre: "Villes et quartiers",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-inventions",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Vocabulaire",
        titre: "Sciences et inventions",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-present-ing",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Present simple ou be + -ing",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-irreguliers",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Les verbes irréguliers au prétérit",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-preterit-question",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Prétérit : négation et question",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-preterit-ing",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Prétérit simple ou be + -ing",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-present-perfect",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Le present perfect",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-futur",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Exprimer le futur",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-conditionnel",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Le conditionnel avec would",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-modaux",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Can, may, must",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-comparatifs",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Comparatifs et superlatifs",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-relatives",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Grammaire",
        titre: "Who ou which",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-4e-lire",
        matiere: "anglais",
        niveau: "4e",
        domaine: "Communication et culture",
        titre: "Comprendre un récit ou un article",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "en-3e-travail",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Vocabulaire",
        titre: "Le monde du travail",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-engagement",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Vocabulaire",
        titre: "S’engager",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-medias",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Vocabulaire",
        titre: "Langages et médias",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-caractere",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Vocabulaire",
        titre: "Décrire une personnalité",
        types: [
          "association",
          "qcm",
          "barrer_intrus",
          "texte_a_trous",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-preterit",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Les temps du passé",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-futur",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Parler de l’avenir",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-hypothese",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Exprimer une hypothèse",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-modaux",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Should, could, might",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-passif",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "La voix passive",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-comparatifs",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Comparatifs et superlatifs",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-relatives",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Les propositions relatives",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-discours",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Le discours indirect",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-connecteurs",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Grammaire",
        titre: "Les mots de liaison",
        types: [
          "texte_a_trous",
          "qcm",
          "entourer",
          "reponse_courte"
        ]
      },
      {
        id: "en-3e-lire",
        matiere: "anglais",
        niveau: "3e",
        domaine: "Communication et culture",
        titre: "Comprendre un document",
        types: [
          "qcm",
          "association",
          "reponse_courte",
          "vrai_faux"
        ]
      },
      {
        id: "emc-cp-emotions",
        matiere: "emc",
        niveau: "CP",
        domaine: "Vivre ensemble",
        titre: "Reconnaître ses émotions",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cp-regles",
        matiere: "emc",
        niveau: "CP",
        domaine: "Vivre ensemble",
        titre: "Les règles de l’école",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cp-adultes",
        matiere: "emc",
        niveau: "CP",
        domaine: "Vivre ensemble",
        titre: "Les adultes de l’école",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cp-dangers",
        matiere: "emc",
        niveau: "CP",
        domaine: "Vivre ensemble",
        titre: "Reconnaître un danger",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cp-droits-enfant",
        matiere: "emc",
        niveau: "CP",
        domaine: "La République et ses institutions",
        titre: "Les droits de l’enfant",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cp-symboles",
        matiere: "emc",
        niveau: "CP",
        domaine: "La République et ses institutions",
        titre: "Le drapeau et la Marseillaise",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce1-empathie",
        matiere: "emc",
        niveau: "CE1",
        domaine: "Vivre ensemble",
        titre: "Comprendre les émotions des autres",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce1-entraide",
        matiere: "emc",
        niveau: "CE1",
        domaine: "Vivre ensemble",
        titre: "S’entraider et partager",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce1-harcelement",
        matiere: "emc",
        niveau: "CE1",
        domaine: "Vivre ensemble",
        titre: "Reconnaître le harcèlement",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce1-civilite",
        matiere: "emc",
        niveau: "CE1",
        domaine: "Vivre ensemble",
        titre: "La politesse et la civilité",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce1-alerter",
        matiere: "emc",
        niveau: "CE1",
        domaine: "Vivre ensemble",
        titre: "Donner l’alerte",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce1-devise",
        matiere: "emc",
        niveau: "CE1",
        domaine: "La République et ses institutions",
        titre: "La devise et les symboles",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce1-laicite",
        matiere: "emc",
        niveau: "CE1",
        domaine: "La République et ses institutions",
        titre: "Croire ou ne pas croire",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce2-bien-commun",
        matiere: "emc",
        niveau: "CE2",
        domaine: "Vivre ensemble",
        titre: "Le bien commun",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce2-services",
        matiere: "emc",
        niveau: "CE2",
        domaine: "Vivre ensemble",
        titre: "Au service de tous",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce2-ecogestes",
        matiere: "emc",
        niveau: "CE2",
        domaine: "Vivre ensemble",
        titre: "Les écogestes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce2-president",
        matiere: "emc",
        niveau: "CE2",
        domaine: "La République et ses institutions",
        titre: "Le président de la République",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce2-maire",
        matiere: "emc",
        niveau: "CE2",
        domaine: "La République et ses institutions",
        titre: "Le maire et la commune",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-ce2-devise",
        matiere: "emc",
        niveau: "CE2",
        domaine: "La République et ses institutions",
        titre: "Comprendre la devise",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm1-civisme",
        matiere: "emc",
        niveau: "CM1",
        domaine: "Vivre ensemble",
        titre: "Le civisme",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm1-numerique",
        matiere: "emc",
        niveau: "CM1",
        domaine: "Vivre ensemble",
        titre: "Être responsable en ligne",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm1-dignite",
        matiere: "emc",
        niveau: "CM1",
        domaine: "Vivre ensemble",
        titre: "Égalité et dignité",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm1-fraternite",
        matiere: "emc",
        niveau: "CM1",
        domaine: "Vivre ensemble",
        titre: "La fraternité",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm1-democratie",
        matiere: "emc",
        niveau: "CM1",
        domaine: "La République et ses institutions",
        titre: "La démocratie et le vote",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm2-citoyen",
        matiere: "emc",
        niveau: "CM2",
        domaine: "La République et ses institutions",
        titre: "Être citoyen",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm2-devoirs",
        matiere: "emc",
        niveau: "CM2",
        domaine: "La République et ses institutions",
        titre: "Les devoirs du citoyen",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm2-symboles",
        matiere: "emc",
        niveau: "CM2",
        domaine: "La République et ses institutions",
        titre: "Les symboles de la République et de l’Europe",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm2-libertes",
        matiere: "emc",
        niveau: "CM2",
        domaine: "La République et ses institutions",
        titre: "Les libertés fondamentales",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm2-laicite",
        matiere: "emc",
        niveau: "CM2",
        domaine: "La République et ses institutions",
        titre: "La laïcité à l’école",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-cm2-discriminations",
        matiere: "emc",
        niveau: "CM2",
        domaine: "Vivre ensemble",
        titre: "Lutter contre les discriminations",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-6e-representants",
        matiere: "emc",
        niveau: "6e",
        domaine: "La République et ses institutions",
        titre: "Élire des représentants",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-6e-echelles",
        matiere: "emc",
        niveau: "6e",
        domaine: "La République et ses institutions",
        titre: "Commune, département, région, État",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-6e-interet-general",
        matiere: "emc",
        niveau: "6e",
        domaine: "Vivre ensemble",
        titre: "L’intérêt général",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-6e-vie-privee",
        matiere: "emc",
        niveau: "6e",
        domaine: "Vivre ensemble",
        titre: "La vie privée et les données personnelles",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-5e-egalite-femmes-hommes",
        matiere: "emc",
        niveau: "5e",
        domaine: "Vivre ensemble",
        titre: "L’égalité entre les femmes et les hommes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-5e-discrimination",
        matiere: "emc",
        niveau: "5e",
        domaine: "Vivre ensemble",
        titre: "La discrimination est un délit",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-5e-harcelement",
        matiere: "emc",
        niveau: "5e",
        domaine: "Vivre ensemble",
        titre: "Harcèlement et cyberharcèlement",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-5e-solidarite",
        matiere: "emc",
        niveau: "5e",
        domaine: "Vivre ensemble",
        titre: "La solidarité",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-4e-libertes",
        matiere: "emc",
        niveau: "4e",
        domaine: "La République et ses institutions",
        titre: "Libertés individuelles et collectives",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-4e-limites",
        matiere: "emc",
        niveau: "4e",
        domaine: "La République et ses institutions",
        titre: "Les limites des libertés",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-4e-justice",
        matiere: "emc",
        niveau: "4e",
        domaine: "La République et ses institutions",
        titre: "L’organisation de la justice",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-4e-defense",
        matiere: "emc",
        niveau: "4e",
        domaine: "La République et ses institutions",
        titre: "Sécurité et défense",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-3e-constitution",
        matiere: "emc",
        niveau: "3e",
        domaine: "La République et ses institutions",
        titre: "La Constitution et les pouvoirs",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-3e-parcours-loi",
        matiere: "emc",
        niveau: "3e",
        domaine: "La République et ses institutions",
        titre: "Le parcours d’une loi",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-3e-europe",
        matiere: "emc",
        niveau: "3e",
        domaine: "La République et ses institutions",
        titre: "Les institutions européennes",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-3e-information",
        matiere: "emc",
        niveau: "3e",
        domaine: "Vivre ensemble",
        titre: "Information et désinformation",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      },
      {
        id: "emc-3e-engagement",
        matiere: "emc",
        niveau: "3e",
        domaine: "Vivre ensemble",
        titre: "Voter et s’engager",
        types: [
          "qcm",
          "vrai_faux",
          "association",
          "entourer",
          "texte_a_trous",
          "barrer_intrus",
          "reponse_courte"
        ]
      }
    ];
  }
});

// orchestrator/relecture-lecon.js
var require_relecture_lecon = __commonJS({
  "orchestrator/relecture-lecon.js"(exports, module) {
    var { trouverPassage } = require_rendu();
    var TITRE = /^\s*#{1,6}\s+/;
    var MOTIFS_MAX = 12;
    var plier = (t) => String(t || "").normalize("NFC").toLowerCase().replace(/[’‘]/g, "'").replace(/[«»“”"]/g, "").replace(/[–—]/g, "-").replace(/j\.\s*-?\s*c\.?/g, "jc").replace(/\s+/g, " ").trim();
    var citeDans = (extrait, source) => plier(extrait).length > 5 && plier(source).includes(plier(extrait).replace(/[.…]+$/, ""));
    function messagesRelecture({ lecon, faits, documents, mode, niveau, programme }) {
      const avecDocs = !!documents;
      const lignes = (faits || "").split("\n").filter((l) => l.trim());
      const systeme = [
        "Tu es un second enseignant, très rigoureux, qui relit une leçon avant de la donner à des élèves. Une erreur donnée à un élève est grave.",
        "Relis chaque phrase, chaque définition et « Je retiens », un par un.",
        mode === "seul" ? "- La leçon doit dire uniquement ce que disent les documents. Pour chaque affirmation, cherche la phrase du document qui la justifie. Signale toute affirmation, comparaison ou conclusion que le document n’écrit pas, même si elle te paraît vraie. Une définition simple d’un mot courant est permise si elle est exacte." : avecDocs ? "- Ce qui vient des documents doit leur être fidèle. Le reste vient du programme et doit être exact. Signale aussi un passage qui reprend une erreur des documents." : "- Chaque affirmation doit être exacte et conforme au programme.",
        "- Vérifie les dates et les siècles : 753 av. J.-C. est dans le VIIIe siècle av. J.-C., donc des traces du VIIIe siècle ne sont pas forcément « plus anciennes » que 753.",
        "- Vérifie les liens entre les personnes (père, fils, ancêtre), les lieux, les auteurs des actions, les causes, les règles, les calculs et les exemples, ainsi que l’orthographe.",
        "- Signale une phrase ambiguë qui peut faire comprendre une chose fausse. Une erreur répétée est signalée à chaque endroit. Ne signale ni le style, ni un simple résumé fidèle.",
        "Tu réponds uniquement par un objet JSON :",
        '{"problemes": [{"passage": "…", "raison": "…", "document": "…", "sur": true, "correction": "…"}], "faits_faux": [{"numero": 1, "raison": "…"}]}',
        "- passage : la phrase entière de la leçon, recopiée exactement, sur une seule ligne, sans la reformuler.",
        "- raison : une phrase courte et simple, pour l’enseignant, qui dit ce qui est faux ou douteux et pourquoi.",
        `- document : ${avecDocs ? 'la phrase du document qui le montre, recopiée exactement, ou "" si aucune n’en parle' : '""'}.`,
        "- sur : true seulement si tu es certain que le passage est faux ; false s’il y a un doute.",
        '- correction : la phrase qui remplace le passage, juste, simple et adaptée aux élèves ; "" si tu n’en as pas.',
        lignes.length ? "- faits_faux : les faits numérotés qui sont faux ou que les documents ne disent pas, [] si tous sont justes." : "- faits_faux : [].",
        'Si tout est juste : {"problemes": [], "faits_faux": []}.'
      ].join("\n");
      const utilisateur = [
        `Classe : ${niveau || "collège"}.`,
        programme,
        lecon ? `LEÇON À RELIRE :
${lecon}` : "",
        lignes.length ? `FAITS À RELIRE (ils servent à créer les exercices) :
${lignes.map((l, k) => `${k + 1}. ${l}`).join("\n")}` : "",
        avecDocs ? `DOCUMENTS :
${documents}` : ""
      ].filter(Boolean).join("\n\n");
      return [{ role: "system", content: systeme }, { role: "user", content: utilisateur }];
    }
    function appliquerRelecture(r, { lecon, faits, documents, mode, dateInconnue = () => false }) {
      if (!r || !Array.isArray(r.problemes)) throw new Error("réponse inattendue");
      const texte = (v) => typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
      const corriges = [];
      const doutes = [];
      for (const p of r.problemes.slice(0, MOTIFS_MAX)) {
        if (!p || !texte(p.raison)) continue;
        const cite = texte(p.passage).replace(TITRE, "");
        const passage = trouverPassage(lecon, cite);
        const correction = texte(p.correction).replace(TITRE, "").replace(/(\p{L})'(?=\p{L})/gu, "$1’");
        const extrait = citeDans(p.document, documents) ? texte(p.document) : "";
        const point = { raison: texte(p.raison), ...extrait ? { document: extrait } : {} };
        const present = !!passage;
        if (present && p.sur === true && correction && correction !== passage && (mode !== "seul" || extrait && !dateInconnue(correction))) {
          lecon = lecon.replace(passage, () => correction);
          corriges.push({ ...point, passage: correction, avant: passage });
        } else doutes.push({ ...point, passage, ...present ? {} : { cite }, ...correction && correction !== passage ? { proposition: correction } : {} });
      }
      const faux = new Set((Array.isArray(r.faits_faux) ? r.faits_faux : []).map((f) => Number(f && typeof f === "object" ? f.numero : f)));
      const lignes = (faits || "").split("\n").filter((l) => l.trim());
      const gardes = lignes.filter((l, k) => !faux.has(k + 1));
      return {
        lecon,
        faits: faits === void 0 ? void 0 : gardes.join("\n"),
        faitsRetires: lignes.length - gardes.length,
        relecture: { complete: true, corriges, doutes }
      };
    }
    module.exports = { messagesRelecture, appliquerRelecture };
  }
});

// orchestrator/competences.json
var require_competences = __commonJS({
  "orchestrator/competences.json"(exports, module) {
    module.exports = {
      "fr-cp-conj-etre-avoir": { description: "Reconnaître et écrire suis, es, est et ai, as, a dans une phrase très courte.", mots: ["être", "avoir", "suis", "ai"] },
      "fr-cp-gram-phrase": { description: "Repérer une phrase : elle commence par une majuscule et se termine par un point.", mots: ["majuscule", "point", "phrase"] },
      "fr-cp-gram-nom-verbe": { description: "Dans une phrase courte, désigner le mot qui dit l'action et le mot qui nomme.", mots: ["nom", "verbe d'action", "phrase courte"] },
      "fr-cp-orth-majuscule": { description: "Mettre une majuscule au début de la phrase et au prénom.", mots: ["majuscule", "début de phrase", "prénom"] },
      "fr-cp-orth-sons": { description: "Choisir le graphème fréquent qui correspond à un son simple (a, i, o, ou, ch).", mots: ["graphème", "syllabe", "sons simples"] },
      "fr-cp-comp-info": { description: "Répondre à une question dont la réponse est écrite dans une phrase ou un texte de trois lignes.", mots: ["information explicite", "question", "texte court"] },
      "fr-cp-comp-personnage": { description: "Dire qui agit dans un récit de quelques phrases.", mots: ["personnage", "qui", "récit très court"] },
      "fr-cp-lex-famille": { description: "Regrouper deux mots très proches (chant / chanter, lait / laitier).", mots: ["famille de mots", "radical commun"] },
      "fr-cp-ecr-phrase": { description: "Produire une phrase pour dire ce que l'on voit, avec majuscule et point.", mots: ["phrase simple", "majuscule", "point"] },
      "fr-ce1-conj-present-er": { description: "Écrire la terminaison du présent pour toutes les personnes, sur un verbe du premier groupe.", mots: ["-e", "-es", "-ons", "-ez", "-ent", "radical"] },
      "fr-ce1-conj-etre-avoir-aller": { description: "Produire les formes du présent de être et avoir, y compris nous et vous.", mots: ["être", "avoir", "présent"] },
      "fr-ce1-conj-passe-compose": { description: "Former le passé composé : avoir au présent et participe en -é.", mots: ["auxiliaire avoir", "participe passé", "terminaison -é"] },
      "fr-ce1-gram-sujet": { description: "Trouver le groupe qui fait l'action en posant la question « qui est-ce qui ? ».", mots: ["sujet", "verbe", "qui est-ce qui"] },
      "fr-ce1-gram-phrases": { description: "Reconnaître une phrase déclarative, interrogative ou impérative, en s'aidant de la ponctuation.", mots: ["déclarative", "interrogative", "impérative", "ponctuation"] },
      "fr-ce1-gram-determinants": { description: "Choisir le déterminant qui accompagne le nom selon le genre et le nombre.", mots: ["déterminant", "masculin", "féminin", "singulier", "pluriel"] },
      "fr-ce1-orth-gn": { description: "Accorder le déterminant et l'adjectif avec le nom (le petit chat, les petites filles).", mots: ["genre", "nombre", "groupe nominal"] },
      "fr-ce1-orth-a-et": { description: "Choisir entre a et à, et entre et et est, dans une phrase guidée.", mots: ["a / à", "et / est", "homophones"] },
      "fr-ce1-orth-muettes": { description: "Repérer la lettre muette finale de mots fréquents (lait, chat, nid, grand).", mots: ["lettre muette", "féminin", "mot de la même famille"] },
      "fr-ce1-comp-recit": { description: "Prélever qui, où et quand dans un récit d'une dizaine de lignes.", mots: ["personnage", "lieu", "moment"] },
      "fr-ce1-comp-inference": { description: "Dire pourquoi un personnage est content ou triste à partir d'un indice du texte.", mots: ["indice", "sentiment", "pourquoi"] },
      "fr-ce1-lex-ordre": { description: "Ranger des mots selon la première lettre, puis la deuxième.", mots: ["alphabet", "première lettre", "dictionnaire"] },
      "fr-ce1-lex-contraires": { description: "Associer un mot fréquent à son contraire (grand / petit, jour / nuit).", mots: ["contraire", "sens", "vocabulaire courant"] },
      "fr-ce1-ecr-lignes": { description: "Raconter un moment vécu en quelques phrases qui se suivent.", mots: ["phrases liées", "majuscule", "point"] },
      "fr-ce2-conj-present": { description: "Choisir la terminaison du présent pour un verbe en -er, et pour faire, aller, dire, venir.", mots: ["terminaisons du présent", "verbes en -er", "faire", "aller"] },
      "fr-ce2-conj-imparfait": { description: "Écrire les terminaisons de l'imparfait : -ais, -ais, -ait, -ions, -iez, -aient.", mots: ["imparfait", "-ais", "-ait", "-ions", "-aient"] },
      "fr-ce2-conj-futur": { description: "Écrire les terminaisons du futur : -ai, -as, -a, -ons, -ez, -ont.", mots: ["futur", "-ai", "-as", "-ons", "-ont"] },
      "fr-ce2-conj-passe-compose": { description: "Choisir l'auxiliaire et accorder le participe passé employé avec être.", mots: ["avoir", "être", "participe passé", "accord avec être"] },
      "fr-ce2-gram-nature": { description: "Donner la classe d'un mot souligné : nom, verbe ou adjectif.", mots: ["nom", "verbe", "adjectif", "classe de mots"] },
      "fr-ce2-gram-adjectif": { description: "Repérer l'adjectif et l'accorder en genre et en nombre avec le nom.", mots: ["adjectif", "accord", "genre", "nombre"] },
      "fr-ce2-gram-pronoms": { description: "Remplacer un groupe sujet par je, tu, il, elle, nous, vous, ils ou elles.", mots: ["pronom personnel", "sujet", "remplacement"] },
      "fr-ce2-orth-homophones": { description: "Choisir l'homophone en testant la substitution (avait, et puis, ils ont).", mots: ["a / à", "et / est", "on / ont", "son / sont"] },
      "fr-ce2-orth-sv": { description: "Accorder le verbe avec un sujet nom ou pronom, y compris un sujet au pluriel.", mots: ["sujet", "verbe", "singulier", "pluriel"] },
      "fr-ce2-orth-gn": { description: "Accorder plusieurs adjectifs avec le nom dans un groupe nominal.", mots: ["déterminant", "adjectif", "nom", "chaîne d'accords"] },
      "fr-ce2-comp-schema": { description: "Distinguer le début et la fin d'un récit court.", mots: ["situation initiale", "situation finale", "récit"] },
      "fr-ce2-comp-connecteurs": { description: "Repérer d'abord, puis, ensuite et enfin pour suivre l'ordre des actions.", mots: ["d'abord", "puis", "enfin", "ordre"] },
      "fr-ce2-lex-prefixes": { description: "Comprendre qu'un préfixe change le sens d'un mot connu (refaire, défaire).", mots: ["préfixe", "re-", "dé-", "sens"] },
      "fr-ce2-lex-dictionnaire": { description: "Utiliser l'ordre alphabétique pour trouver un mot et lire une définition courte.", mots: ["dictionnaire", "ordre alphabétique", "définition"] },
      "fr-ce2-ecr-recit": { description: "Rédiger un petit récit qui commence, enchaîne et se termine.", mots: ["connecteurs", "début", "fin", "phrases"] },
      "fr-cm1-conj-present": { description: "Conjuguer au présent des verbes réguliers et des verbes fréquents (prendre, venir, dire).", mots: ["1er groupe", "2e groupe", "3e groupe", "présent"] },
      "fr-cm1-conj-imparfait": { description: "Construire l'imparfait à partir du radical de nous au présent et des terminaisons.", mots: ["radical du nous", "imparfait", "terminaisons -ais, -ait, -ions"] },
      "fr-cm1-conj-futur": { description: "Écrire le futur des verbes fréquents, y compris les radicaux irréguliers.", mots: ["futur", "être", "avoir", "aller", "faire"] },
      "fr-cm1-conj-pc-accord": { description: "Au passé composé avec être, accorder le participe avec le sujet.", mots: ["passé composé", "être", "accord du participe"] },
      "fr-cm1-gram-cod": { description: "Trouver le complément d'objet direct en posant « quoi ? » ou « qui ? » après le verbe.", mots: ["COD", "verbe", "quoi", "qui"] },
      "fr-cm1-gram-cc": { description: "Repérer un complément circonstanciel et le distinguer d'un complément d'objet, sans dire s'il indique le temps, le lieu ou la cause.", mots: ["complément circonstanciel", "complément d'objet", "groupe déplaçable"] },
      "fr-cm1-gram-classes": { description: "Classer un mot : déterminant, nom, adjectif, verbe, pronom ou adverbe.", mots: ["déterminant", "nom", "adjectif", "verbe", "pronom", "adverbe"] },
      "fr-cm1-orth-pp-etre": { description: "Écrire l'accord du participe passé employé avec être (parties, arrivés).", mots: ["participe passé", "auxiliaire être", "genre", "nombre"] },
      "fr-cm1-orth-homophones": { description: "Choisir l'homophone grâce à une substitution ou au sens de la phrase.", mots: ["ce / se", "ces / ses", "c'est / s'est", "on / ont"] },
      "fr-cm1-orth-pluriels": { description: "Former des pluriels en -s, -x et -aux sur des noms fréquents.", mots: ["pluriel", "-s", "-x", "-aux"] },
      "fr-cm1-comp-implicite": { description: "Dire si une information est écrite dans le texte ou si on la déduit.", mots: ["explicite", "implicite", "indice"] },
      "fr-cm1-comp-narrateur": { description: "Repérer si le récit est en « je » ou en « il / elle ».", mots: ["narrateur", "je", "il"] },
      "fr-cm1-lex-figure": { description: "Distinguer le sens propre et le sens figuré d'une expression courte.", mots: ["sens propre", "sens figuré", "expression"] },
      "fr-cm1-lex-synonymes": { description: "Remplacer un mot par un synonyme qui garde le sens de la phrase.", mots: ["synonyme", "contexte", "sens"] },
      "fr-cm1-ecr-paragraphe": { description: "Rédiger un paragraphe : une idée, puis un exemple ou une phrase qui précise.", mots: ["paragraphe", "idée", "exemple"] },
      "fr-cm2-conj-imparfait-pc": { description: "Choisir l'imparfait pour la description ou l'habitude, et le passé composé pour l'action.", mots: ["imparfait", "passé composé", "description", "action"] },
      "fr-cm2-conj-pqp": { description: "Reconnaître le plus-que-parfait : auxiliaire à l'imparfait et participe passé.", mots: ["plus-que-parfait", "auxiliaire à l'imparfait", "antériorité"] },
      "fr-cm2-conj-conditionnel": { description: "Écrire les terminaisons du conditionnel : -rais, -rais, -rait, -rions, -riez, -raient.", mots: ["conditionnel", "-rais", "-rait", "-raient"] },
      "fr-cm2-conj-imperatif": { description: "Former l'impératif à la deuxième personne, à nous et à vous, y compris la négation.", mots: ["impératif", "2e personne", "ne… pas"] },
      "fr-cm2-gram-cod-coi": { description: "Distinguer le complément d'objet direct et le complément d'objet indirect.", mots: ["COD", "COI", "à", "de"] },
      "fr-cm2-gram-verbes": { description: "Compter les verbes conjugués pour repérer une phrase complexe.", mots: ["verbe conjugué", "phrase simple", "phrase complexe"] },
      "fr-cm2-gram-relative": { description: "Repérer une relative introduite par qui ou que et le nom qu'elle complète.", mots: ["qui", "que", "proposition relative", "nom"] },
      "fr-cm2-orth-pp-avoir": { description: "Ne pas accorder le participe avec le sujet quand l'auxiliaire est avoir ; accorder avec le COD placé avant dans les cas guidés (que, l').", mots: ["avoir", "COD placé avant", "pas d'accord avec le sujet"] },
      "fr-cm2-orth-homophones": { description: "Choisir l'homophone selon la classe du mot et le sens.", mots: ["leur / leurs", "ou / où", "la / l'a / là"] },
      "fr-cm2-orth-sujet-eloigne": { description: "Retrouver le sujet même s'il est séparé du verbe, puis accorder.", mots: ["sujet éloigné", "donneur d'accord", "verbe"] },
      "fr-cm2-comp-documentaire": { description: "Prélever deux informations dans un paragraphe documentaire et les reformuler.", mots: ["texte documentaire", "information", "reformulation"] },
      "fr-cm2-comp-point-de-vue": { description: "Dire ce que pense ou ressent un personnage en s'appuyant sur une phrase du texte.", mots: ["point de vue", "personnage", "indice"] },
      "fr-cm2-lex-racines": { description: "Utiliser des éléments grecs ou latins très fréquents (bio, géo, aqua, phon) pour comprendre un mot.", mots: ["racine", "bio", "géo", "aqua"] },
      "fr-cm2-lex-registres": { description: "Classer un mot ou une tournure dans un registre.", mots: ["familier", "courant", "soutenu"] },
      "fr-cm2-ecr-texte": { description: "Organiser un court texte : une entrée en matière, deux ou trois phrases, une phrase de fin.", mots: ["introduction", "développement", "conclusion"] },
      "fr-6e-conj-systeme": { description: "Former le présent, l'imparfait, le passé composé, le futur et le plus-que-parfait des verbes fréquents.", mots: ["indicatif", "présent", "imparfait", "futur", "plus-que-parfait"] },
      "fr-6e-conj-valeurs": { description: "Relier l'imparfait à la description ou à l'habitude, et le passé composé à l'événement.", mots: ["valeur de l'imparfait", "valeur du passé composé", "récit"] },
      "fr-6e-gram-fonctions": { description: "Identifier sujet, COD, COI, complément circonstanciel et attribut du sujet.", mots: ["sujet", "COD", "COI", "attribut du sujet", "CC"] },
      "fr-6e-gram-classes": { description: "Justifier la classe d'un mot par son sens et par sa place dans la phrase.", mots: ["classe grammaticale", "nature", "manipulation"] },
      "fr-6e-gram-coordination": { description: "Repérer mais, ou, et, donc, or, ni, car et la virgule qui juxtapose.", mots: ["coordination", "juxtaposition", "mais", "donc", "car"] },
      "fr-6e-orth-pp": { description: "Appliquer l'accord avec être, et avec avoir lorsque le COD est un pronom placé avant.", mots: ["participe passé", "être", "avoir", "COD antéposé"] },
      "fr-6e-orth-homophones": { description: "Choisir parmi ce/se, c'est/s'est, ces/ses, on/ont, ont/on dans une phrase.", mots: ["homophones", "substitution", "classe du mot"] },
      "fr-6e-comp-schema": { description: "Repérer la situation initiale, l'élément perturbateur et les personnages dans un extrait court.", mots: ["schéma narratif", "personnage", "extrait"] },
      "fr-6e-comp-consigne": { description: "Reformuler ce qu'il faut faire : le verbe de la consigne et l'objet du travail.", mots: ["consigne", "verbe d'action", "reformulation"] },
      "fr-6e-lex-formation": { description: "Décomposer un mot pour en approcher le sens.", mots: ["préfixe", "suffixe", "mot composé"] },
      "fr-6e-lex-contexte": { description: "Choisir la définition qui convient dans la phrase, parmi deux sens possibles.", mots: ["contexte", "polysémie", "définition"] },
      "fr-6e-ecr-paragraphe": { description: "Rédiger un paragraphe relié par deux connecteurs, sans changer de sujet.", mots: ["paragraphe", "connecteurs", "unité du propos"] },
      "fr-6e-oral-lecture": { description: "Préparer une lecture à voix haute : groupes de souffle, point et virgule.", mots: ["ponctuation", "groupe de souffle", "lecture à voix haute"] },
      "fr-5e-conj-subjonctif": { description: "Former le subjonctif présent de être, avoir, aller, faire et des verbes en -er.", mots: ["subjonctif", "que je sois", "que j'aie", "verbes en -er"] },
      "fr-5e-conj-passive": { description: "Transformer une phrase active courte en phrase passive, ou l'inverse, au présent.", mots: ["voix passive", "auxiliaire être", "complément d'agent"] },
      "fr-5e-gram-expansions": { description: "Distinguer adjectif, complément du nom et relative qui enrichissent un nom.", mots: ["adjectif", "complément du nom", "relative"] },
      "fr-5e-gram-discours": { description: "Ponctuer une réplique : deux-points, tiret ou guillemets, point.", mots: ["discours direct", "guillemets", "tiret", "ponctuation"] },
      "fr-5e-orth-pp": { description: "Accorder le participe avec le COD « que », « l' » ou « les » placé avant le verbe.", mots: ["que", "l'", "les", "accord du participe"] },
      "fr-5e-orth-terminaisons": { description: "Choisir la terminaison en remplaçant par un verbe du 3e groupe (prend, prendre, prenait).", mots: ["infinitif", "participe", "imparfait", "substitution"] },
      "fr-5e-comp-indice": { description: "Citer un indice précis du texte pour justifier une réponse.", mots: ["indice", "citation", "inférence"] },
      "fr-5e-comp-genre": { description: "Repérer deux caractéristiques d'un récit d'aventure ou d'un conte dans un extrait bref.", mots: ["genre", "indices formels", "extrait"] },
      "fr-5e-lex-figures": { description: "Distinguer une comparaison (mot-outil) et une métaphore.", mots: ["comparaison", "comme", "métaphore"] },
      "fr-5e-ecr-dialogue": { description: "Écrire deux répliques correctement ponctuées dans un récit de quelques lignes.", mots: ["dialogue", "réplique", "ponctuation"] },
      "fr-4e-conj-conditionnel": { description: "Reconnaître un conditionnel qui exprime un fait imaginé ou une information incertaine.", mots: ["conditionnel", "fait imaginé", "information incertaine"] },
      "fr-4e-conj-subjonctif": { description: "Repérer le subjonctif après il faut que, vouloir que ou bien que.", mots: ["subjonctif", "il faut que", "bien que", "vouloir que"] },
      "fr-4e-gram-subordonnees": { description: "Identifier une relative ou une conjonctive et le mot qui l'introduit.", mots: ["subordonnée", "relative", "conjonctive", "mot subordonnant"] },
      "fr-4e-gram-negation": { description: "Repérer ne… pas, ne… jamais, ne… plus et ne… personne, et le mot nié.", mots: ["ne… pas", "ne… jamais", "ne… plus", "ne… personne"] },
      "fr-4e-orth-accords": { description: "Accorder le verbe avec son sujet, y compris avec le pronom relatif qui.", mots: ["sujet", "qui", "accord", "phrase complexe"] },
      "fr-4e-orth-homophones": { description: "Distinguer ces homophones dans des phrases guidées.", mots: ["quelque", "quel que", "quand", "quant"] },
      "fr-4e-comp-these": { description: "Dans un texte court, distinguer l'idée défendue et un argument qui l'appuie.", mots: ["thèse", "argument", "texte argumentatif"] },
      "fr-4e-comp-enonciation": { description: "Repérer les marques de la personne et de l'adresse dans un extrait.", mots: ["énonciation", "je", "tu", "destinataire"] },
      "fr-4e-lex-nuance": { description: "Choisir entre deux mots proches celui qui convient au ton de la phrase.", mots: ["nuance", "connotation", "synonymes"] },
      "fr-4e-ecr-opinion": { description: "Rédiger une idée, deux raisons et un exemple, en les reliant.", mots: ["thèse", "argument", "exemple", "connecteurs"] },
      "fr-3e-conj-modes": { description: "Relier indicatif, subjonctif, conditionnel et impératif à l'intention de la phrase.", mots: ["indicatif", "subjonctif", "conditionnel", "impératif"] },
      "fr-3e-conj-pqp": { description: "Employer le plus-que-parfait pour une action antérieure à un passé composé ou un passé simple.", mots: ["plus-que-parfait", "antériorité", "passé simple"] },
      "fr-3e-gram-analyse": { description: "Découper une phrase complexe en proposition principale et subordonnée.", mots: ["proposition principale", "subordonnée", "verbe conjugué"] },
      "fr-3e-gram-indirect": { description: "Transformer une réplique au discours direct en discours indirect guidé.", mots: ["discours direct", "discours indirect", "que", "temps"] },
      "fr-3e-orth-revision": { description: "Corriger les accords dans le groupe nominal, entre sujet et verbe, et au participe passé.", mots: ["groupe nominal", "sujet-verbe", "participe passé"] },
      "fr-3e-orth-participes": { description: "Écrire pris, écrit, ouvert, mis, fait, vu dans une phrase au passé composé.", mots: ["pris", "écrit", "ouvert", "mis"] },
      "fr-3e-comp-corpus": { description: "Dégager le thème commun de deux extraits brefs et un point de vue.", mots: ["corpus", "thème", "point de vue"] },
      "fr-3e-lex-reformuler": { description: "Remplacer une répétition par un synonyme ou un pronom adapté.", mots: ["reprise", "synonyme", "pronom"] },
      "fr-3e-ecr-redaction": { description: "Suivre un plan simple pour un récit ou un texte d'opinion d'une quarantaine de lignes cibles, ici en format court.", mots: ["plan", "récit", "argumentation", "paragraphes"] },
      "fr-3e-oral-expose": { description: "Formuler une introduction orale : sujet, question, deux parties.", mots: ["exposé", "plan", "introduction orale"] },
      "fr-2nde-conj-recit": { description: "Repérer passé simple, imparfait et plus-que-parfait et leur rôle dans un extrait.", mots: ["passé simple", "imparfait", "plus-que-parfait", "récit"] },
      "fr-2nde-gram-subordonnees": { description: "Distinguer une subordonnée relative et une subordonnée conjonctive, et dire ce que la relative complète.", mots: ["relative", "conjonctive", "antécédent", "fonction"] },
      "fr-2nde-gram-modalisation": { description: "Relever un mot ou un mode qui montre le doute, la certitude ou le jugement.", mots: ["modalisation", "peut-être", "sembler", "conditionnel"] },
      "fr-2nde-orth-accords": { description: "Retrouver les donneurs d'accord dans une phrase un peu longue et corriger.", mots: ["donneur d'accord", "receveur", "relecture"] },
      "fr-2nde-comp-idee": { description: "Formuler en une phrase ce que montre un extrait, puis citer un procédé visible.", mots: ["idée directrice", "procédé", "extrait"] },
      "fr-2nde-comp-genres": { description: "Identifier le genre d'un texte court à partir d'indices formels.", mots: ["roman", "théâtre", "poésie", "indices formels"] },
      "fr-2nde-lex-registres": { description: "Reconnaître un registre lyrique, comique, tragique ou polémique dans un passage bref.", mots: ["lyrique", "comique", "tragique", "polémique"] },
      "fr-2nde-ecr-analyse": { description: "Rédiger une idée, une courte citation et une phrase d'interprétation.", mots: ["idée", "citation", "interprétation"] },
      "fr-2nde-oral-lecture": { description: "Choisir un ton et un débit, puis expliquer ce choix en une phrase.", mots: ["ton", "débit", "intention de lecture"] },
      "fr-1ere-comp-commentaire": { description: "Découper un extrait en deux ou trois mouvements et nommer ce qui change.", mots: ["commentaire", "mouvement", "extrait"] },
      "fr-1ere-comp-dissertation": { description: "Repérer les mots clés du sujet et reformuler la question posée.", mots: ["sujet", "mots clés", "problématique"] },
      "fr-1ere-gram-style": { description: "Repérer une phrase longue, une ellipse, une négation ou une reprise, et dire son effet simple.", mots: ["fait de langue", "phrase", "effet"] },
      "fr-1ere-gram-circonstancielles": { description: "Reconnaître une subordonnée de cause, de conséquence, de but, de condition ou de concession.", mots: ["cause", "conséquence", "but", "condition", "concession"] },
      "fr-1ere-conj-valeurs": { description: "Commenter le présent de narration, l'imparfait ou le passé simple dans un extrait.", mots: ["présent de narration", "imparfait", "passé simple"] },
      "fr-1ere-orth-developpement": { description: "Relire un paragraphe en contrôlant les chaînes d'accord et les homophones.", mots: ["relecture", "accords", "homophones"] },
      "fr-1ere-lex-figures": { description: "Nommer métaphore, anaphore, antithèse ou gradation, puis dire l'effet en une phrase.", mots: ["métaphore", "anaphore", "antithèse", "gradation"] },
      "fr-1ere-ecr-introduction": { description: "Rédiger une accroche brève, une présentation du texte ou du sujet, et une annonce de plan.", mots: ["accroche", "présentation", "annonce de plan"] },
      "fr-1ere-oral-explication": { description: "Formuler une problématique et annoncer le passage lu.", mots: ["explication linéaire", "problématique", "lecture"] },
      "fr-tle-ecr-dissertation": { description: "Organiser introduction, deux parties et conclusion pour une question de réflexion.", mots: ["introduction", "parties", "conclusion", "plan"] },
      "fr-tle-ecr-synthese": { description: "Reformuler l'idée principale d'un texte en un paragraphe neutre, sans ajouter d'avis.", mots: ["synthèse", "idée principale", "neutralité"] },
      "fr-tle-gram-phrase": { description: "Repérer les propositions et les articulateurs logiques (mais, donc, car, si).", mots: ["proposition", "articulateur", "mais", "donc"] },
      "fr-tle-conj-concordance": { description: "Maintenir une concordance simple dans un développement au présent ou au passé.", mots: ["concordance", "présent", "passé", "subordonnée"] },
      "fr-tle-orth-relecture": { description: "Contrôler accords, homophones et ponctuation sur un paragraphe déjà écrit.", mots: ["accords", "homophones", "ponctuation", "relecture"] },
      "fr-tle-comp-argument": { description: "Distinguer dans un passage ce qui est affirmé, illustré ou seulement suggéré.", mots: ["argument", "exemple", "implicite"] },
      "fr-tle-lex-precision": { description: "Remplacer une formule vague (chose, problème, il y a) par un mot plus juste.", mots: ["précision", "nom", "verbe"] },
      "fr-tle-oral-plan": { description: "Définir un terme clé puis annoncer deux étapes, comme pour un oral de bac.", mots: ["définition", "plan", "oral"] },
      "fr-cp-gram-types": { description: "S'appuyer sur la ponctuation et le sens pour reconnaître une phrase déclarative, interrogative ou impérative.", mots: ["point", "point d'interrogation", "question", "ordre"] },
      "fr-cp-gram-formes": { description: "Reconnaître une phrase négative (ne… pas) et une phrase exclamative.", mots: ["négation", "ne… pas", "point d'exclamation"] },
      "fr-cp-gram-classes": { description: "Classer des mots courants selon leur classe : nom, verbe, déterminant, adjectif, pronom personnel.", mots: ["nom", "verbe", "déterminant", "adjectif", "pronom"] },
      "fr-cp-gram-ordre": { description: "Remettre dans l’ordre les mots d’une phrase simple pour qu’elle ait du sens.", mots: ["phrase", "ordre des mots", "sens"] },
      "fr-cp-gram-pronoms": { description: "Choisir le pronom personnel qui remplace une personne, un animal ou un objet.", mots: ["il", "elle", "ils", "elles"] },
      "fr-cp-orth-genre": { description: "Distinguer un nom masculin d’un nom féminin en s’aidant de un ou une, le ou la.", mots: ["masculin", "féminin", "un", "une"] },
      "fr-cp-orth-nombre": { description: "Distinguer un et plusieurs, et ajouter le s du pluriel à un nom régulier.", mots: ["singulier", "pluriel", "les", "des", "s"] },
      "fr-cp-orth-finale-muette": { description: "Trouver la lettre muette à la fin d’un mot grâce à un mot de la même famille : chat, chaton.", mots: ["lettre muette", "famille de mots"] },
      "fr-cp-orth-lettre-c-g-s": { description: "Choisir le son que fait c, g ou s selon la lettre qui suit, dans des mots fréquents.", mots: ["c", "g", "s", "ss"] },
      "fr-cp-orth-m-devant-mbp": { description: "Choisir an ou am, en ou em, on ou om, in ou im selon la lettre qui suit.", mots: ["an", "am", "on", "om", "m, b, p"] },
      "fr-cp-orth-accents": { description: "Nommer et choisir l’accent : é, è ou ê, dans des mots fréquents.", mots: ["accent aigu", "accent grave", "accent circonflexe"] },
      "fr-cp-orth-graphemes": { description: "Compléter un mot fréquent avec ou, on, an, in, oi, ch, eau, au, ai ou ei.", mots: ["ou", "on", "an", "in", "oi", "ch"] },
      "fr-cp-lex-contraires": { description: "Associer un mot courant à son contraire : grand et petit, ouvrir et fermer.", mots: ["contraire", "antonyme"] },
      "fr-cp-lex-synonymes": { description: "Associer deux mots courants qui veulent dire presque la même chose.", mots: ["synonyme", "même sens"] },
      "fr-cp-lex-categories": { description: "Regrouper des mots par catégorie (animaux, vêtements, métiers) et trouver l’intrus.", mots: ["catégorie", "intrus", "thème"] },
      "fr-cp-lex-alphabet": { description: "Ranger des lettres puis des mots selon leur première lettre.", mots: ["alphabet", "première lettre"] },
      "fr-cp-comp-reprise": { description: "Dire quel personnage est désigné par il, elle ou un autre nom dans un texte très court.", mots: ["il", "elle", "personnage"] },
      "fr-cp-comp-ordre": { description: "Remettre dans l’ordre trois ou quatre actions d’une histoire très courte.", mots: ["d’abord", "ensuite", "à la fin"] },
      "fr-cp-comp-inference": { description: "Trouver une information non écrite à partir d’un indice simple : un lieu, un moment, une émotion.", mots: ["indice", "deviner", "émotion"] },
      "fr-cp-comp-consigne": { description: "Lire un texte court qui dit quoi faire et retrouver les étapes ou le matériel.", mots: ["consigne", "étape", "recette"] },
      "fr-ce1-gram-groupes": { description: "Identifier dans une phrase simple le groupe sujet, le verbe et les compléments, sans les distinguer.", mots: ["groupe sujet", "verbe", "complément"] },
      "fr-ce1-gram-formes": { description: "Transformer une phrase affirmative en phrase négative, ou en phrase exclamative.", mots: ["négation", "exclamation", "transformation"] },
      "fr-ce1-gram-classes": { description: "Nommer la classe d’un mot : déterminant, nom commun, nom propre, adjectif, verbe, pronom personnel sujet.", mots: ["nom commun", "nom propre", "adjectif", "verbe", "pronom"] },
      "fr-ce1-gram-pronoms": { description: "Remplacer un groupe sujet par il, elle, ils, elles, nous ou vous.", mots: ["pronom personnel", "groupe sujet"] },
      "fr-ce1-gram-verbe": { description: "Repérer le verbe conjugué d’une phrase simple en changeant le temps, puis donner son infinitif.", mots: ["verbe conjugué", "infinitif"] },
      "fr-ce1-conj-radical": { description: "Séparer le radical et la terminaison d’un verbe du premier groupe conjugué.", mots: ["radical", "terminaison", "premier groupe"] },
      "fr-ce1-conj-imparfait": { description: "Conjuguer un verbe du premier groupe à l’imparfait.", mots: ["imparfait", "-ais", "-ait", "-ions", "-aient"] },
      "fr-ce1-conj-futur": { description: "Conjuguer un verbe du premier groupe au futur.", mots: ["futur", "-rai", "-ras", "-ra", "-ront"] },
      "fr-ce1-conj-etre-avoir-temps": { description: "Conjuguer être et avoir à l’imparfait et au futur de l’indicatif.", mots: ["j’étais", "j’avais", "je serai", "j’aurai"] },
      "fr-ce1-conj-passe-present-futur": { description: "Dire si une phrase se passe hier, aujourd’hui ou demain grâce au verbe et aux mots de temps.", mots: ["passé", "présent", "futur", "hier", "demain"] },
      "fr-ce1-orth-sv": { description: "Accorder un verbe en -er avec un sujet singulier ou pluriel : il joue, ils jouent.", mots: ["accord sujet-verbe", "-e", "-ent"] },
      "fr-ce1-orth-feminin": { description: "Former le féminin régulier d’un nom ou d’un adjectif avec un e.", mots: ["féminin", "e", "adjectif"] },
      "fr-ce1-orth-pluriel": { description: "Mettre au pluriel le déterminant, le nom et l’adjectif dans les cas réguliers.", mots: ["pluriel", "s", "déterminant", "chaîne d’accords"] },
      "fr-ce1-orth-valeur-s-c-g": { description: "Choisir la bonne graphie selon le son voulu : s ou ss, c ou ç, g, gu ou ge.", mots: ["ss", "ç", "gu", "ge"] },
      "fr-ce1-orth-ponctuation": { description: "Terminer une phrase par un point, un point d’interrogation ou un point d’exclamation.", mots: ["point", "point d’interrogation", "point d’exclamation"] },
      "fr-ce1-lex-familles": { description: "Trier des mots et leurs dérivés : dent, dentiste, dentaire ; faire, défaire, refaire.", mots: ["famille de mots", "préfixe", "suffixe"] },
      "fr-ce1-lex-generique": { description: "Trouver le mot générique d’une liste (fruit, outil, meuble) ou donner des mots de cette catégorie.", mots: ["mot générique", "catégorie"] },
      "fr-ce1-lex-synonymes": { description: "Remplacer un mot par un synonyme courant dans une phrase.", mots: ["synonyme", "même sens"] },
      "fr-ce1-lex-figure": { description: "Distinguer une expression à prendre au pied de la lettre d’une expression imagée.", mots: ["sens propre", "sens figuré", "expression"] },
      "fr-ce1-lex-niveaux": { description: "Reconnaître le niveau de langue d’un mot très courant : bagnole, voiture, automobile.", mots: ["familier", "courant", "soutenu"] },
      "fr-ce1-comp-reprises": { description: "Relier un personnage aux pronoms et aux noms qui le désignent dans un texte court.", mots: ["pronom", "reprise", "personnage"] },
      "fr-ce1-comp-mot-inconnu": { description: "Trouver le sens d’un mot inconnu avec le contexte ou la famille de mots.", mots: ["contexte", "mot inconnu"] },
      "fr-ce1-comp-prescriptif": { description: "Retrouver le matériel, l’ordre des étapes et les actions dans un texte qui dit comment faire.", mots: ["étapes", "matériel", "règle du jeu"] },
      "fr-ce1-ecr-transformer": { description: "Écrire une phrase en changeant un puis plusieurs mots d’une phrase modèle.", mots: ["phrase modèle", "changer un mot"] },
      "fr-ce1-ecr-connecteurs": { description: "Ajouter d’abord, ensuite, puis, alors ou enfin pour enchaîner plusieurs phrases.", mots: ["d’abord", "ensuite", "enfin", "connecteur"] },
      "fr-ce2-gram-groupes": { description: "Identifier le groupe sujet, le verbe et les compléments d’une phrase simple, sans distinguer les compléments.", mots: ["groupe sujet", "verbe", "compléments"] },
      "fr-ce2-gram-types": { description: "Reconnaître et produire une phrase déclarative, interrogative ou impérative.", mots: ["déclarative", "interrogative", "impérative"] },
      "fr-ce2-gram-formes": { description: "Transformer une phrase avec ne… pas, ne… plus, ne… jamais, ou en phrase exclamative.", mots: ["négative", "exclamative", "ne… jamais"] },
      "fr-ce2-gram-adverbe": { description: "Repérer dans une phrase un adverbe fréquent et savoir qu’il ne change pas : vite, souvent, lentement.", mots: ["adverbe", "invariable", "-ment"] },
      "fr-ce2-gram-determinants": { description: "Repérer le déterminant et le nom commun ou propre dans un groupe nominal.", mots: ["déterminant", "nom commun", "nom propre", "groupe nominal"] },
      "fr-ce2-gram-paroles": { description: "Placer le bon signe en fin de phrase et reconnaître les guillemets qui encadrent des paroles.", mots: ["point", "guillemets", "paroles"] },
      "fr-ce2-conj-infinitif": { description: "Trouver l’infinitif d’un verbe conjugué et séparer son radical de sa terminaison.", mots: ["infinitif", "radical", "terminaison"] },
      "fr-ce2-conj-etre-avoir": { description: "Conjuguer être et avoir au présent, à l’imparfait, au futur et au passé composé.", mots: ["être", "avoir", "imparfait", "futur", "passé composé"] },
      "fr-ce2-conj-irreguliers-present": { description: "Conjuguer au présent les verbes irréguliers fréquents du troisième groupe.", mots: ["faire", "aller", "dire", "venir", "pouvoir", "voir", "vouloir", "prendre"] },
      "fr-ce2-conj-irreguliers-imparfait-futur": { description: "Conjuguer faire, aller, dire, venir, pouvoir, voir, vouloir et prendre à l’imparfait et au futur.", mots: ["imparfait", "futur", "je ferai", "j’irai", "je verrai"] },
      "fr-ce2-conj-choisir-temps": { description: "Choisir entre passé, présent et futur selon les mots de temps de la phrase.", mots: ["hier", "aujourd’hui", "demain", "temps"] },
      "fr-ce2-orth-feminins": { description: "Mettre au féminin un nom ou un adjectif courant, y compris avec doublement de consonne ou -eux, -euse.", mots: ["féminin", "-euse", "consonne double"] },
      "fr-ce2-orth-pluriels": { description: "Mettre au pluriel un nom ou un adjectif courant : -s, mots en -eau ou -al.", mots: ["pluriel", "-s", "-x", "-aux"] },
      "fr-ce2-orth-accents": { description: "Placer ou choisir l’accent qui convient sur la lettre e dans des mots fréquents.", mots: ["é", "è", "ê", "consonne double"] },
      "fr-ce2-orth-muettes": { description: "Trouver la lettre finale muette grâce au féminin ou à un mot de la même famille.", mots: ["lettre muette", "famille", "féminin"] },
      "fr-ce2-orth-invariables": { description: "Écrire les mots invariables les plus courants : toujours, beaucoup, dans, avec, pendant.", mots: ["mot invariable", "toujours", "beaucoup"] },
      "fr-ce2-lex-suffixes": { description: "Former un mot avec un suffixe (-eur, -ette, -age, -ment) et dire ce qu’il apporte au sens.", mots: ["suffixe", "dérivé", "radical"] },
      "fr-ce2-lex-synonymes-contraires": { description: "Trouver un synonyme ou un contraire de même classe pour un mot de la phrase.", mots: ["synonyme", "contraire"] },
      "fr-ce2-lex-figure": { description: "Expliquer une expression imagée fréquente et la distinguer du sens propre.", mots: ["sens propre", "sens figuré"] },
      "fr-ce2-lex-polysemie": { description: "Choisir le sens d’un mot qui en a plusieurs selon la phrase : glace, feuille, pièce.", mots: ["polysémie", "contexte", "sens"] },
      "fr-ce2-lex-niveaux": { description: "Passer du familier au courant, ou du courant au soutenu, pour un mot ou une phrase courte.", mots: ["familier", "courant", "soutenu"] },
      "fr-ce2-lex-generique": { description: "Classer des mots du plus général au plus précis : animal, chien, caniche.", mots: ["terme générique", "mot précis"] },
      "fr-ce2-comp-types": { description: "Reconnaître un texte qui raconte, un texte qui informe et un texte qui dit comment faire.", mots: ["narratif", "informatif", "prescriptif"] },
      "fr-ce2-comp-reprises": { description: "Retrouver qui est désigné par un pronom ou par un autre nom dans un texte d’une dizaine de lignes.", mots: ["pronom", "reprise", "désigner"] },
      "fr-ce2-comp-inference": { description: "Déduire une information non écrite en s’appuyant sur des indices du texte et sur ses connaissances.", mots: ["indice", "implicite", "déduire"] },
      "fr-ce2-ecr-phrases": { description: "Écrire quelques phrases qui utilisent un temps, des mots imposés ou une forme de phrase apprise.", mots: ["contrainte", "mots imposés", "ponctuation"] },
      "fr-cm1-gram-types-formes": { description: "Identifier le type (déclaratif, interrogatif, impératif) et la forme (négative, exclamative) d’une phrase, puis la transformer.", mots: ["type", "forme", "transformer"] },
      "fr-cm1-gram-interrogation": { description: "Poser la même question avec est-ce que, avec l’inversion du sujet ou par l’intonation.", mots: ["est-ce que", "inversion du sujet", "question"] },
      "fr-cm1-gram-sujet": { description: "Identifier le sujet d’un verbe : pronom personnel, groupe nominal ou plusieurs noms.", mots: ["sujet", "pronom personnel", "groupe nominal"] },
      "fr-cm1-gram-co-cc": { description: "Distinguer le complément d’objet, qu’on ne peut pas supprimer, du complément circonstanciel, qu’on peut déplacer ou supprimer.", mots: ["complément d’objet", "complément circonstanciel", "déplacer", "supprimer"] },
      "fr-cm1-gram-cod-coi": { description: "Différencier complément d’objet direct et complément d’objet indirect dans des phrases sans ambiguïté.", mots: ["COD", "COI", "préposition"] },
      "fr-cm1-gram-determinants": { description: "Nommer les déterminants : articles définis et indéfinis, déterminants possessifs et démonstratifs.", mots: ["article défini", "article indéfini", "possessif", "démonstratif"] },
      "fr-cm1-gram-pronoms": { description: "Distinguer un pronom personnel sujet d’un pronom complément et remplacer un groupe nominal par le bon pronom.", mots: ["pronom sujet", "pronom complément", "le", "la", "les", "lui"] },
      "fr-cm1-gram-coordination": { description: "Reconnaître et employer mais, ou, et, donc, or, ni, car.", mots: ["conjonction de coordination", "mais", "car", "donc"] },
      "fr-cm1-gram-adverbes": { description: "Identifier les adverbes fréquents d’une phrase et savoir qu’ils sont invariables.", mots: ["adverbe", "invariable"] },
      "fr-cm1-gram-gn": { description: "Repérer un groupe nominal, son nom noyau, son déterminant et son adjectif épithète.", mots: ["groupe nominal", "nom noyau", "épithète"] },
      "fr-cm1-gram-nature-fonction": { description: "Distinguer la nature d’un mot (nom, verbe, adjectif) de sa fonction dans la phrase (sujet, complément).", mots: ["nature", "classe grammaticale", "fonction"] },
      "fr-cm1-conj-marques": { description: "Décomposer une forme verbale : radical, marque de temps (-ai-, -i-, -r-) et marque de personne.", mots: ["radical", "marque de temps", "marque de personne"] },
      "fr-cm1-conj-radicaux": { description: "Écrire les verbes du premier groupe dont le radical change : nous mangeons, je nettoie, j’appelle.", mots: ["-cer", "-ger", "-yer", "-eler", "-eter"] },
      "fr-cm1-conj-deuxieme-groupe": { description: "Conjuguer finir, grandir ou choisir au présent, à l’imparfait, au futur et au passé composé.", mots: ["deuxième groupe", "-issons", "finir"] },
      "fr-cm1-conj-passe-compose": { description: "Former le passé composé avec être ou avoir et le participe passé des verbes étudiés.", mots: ["auxiliaire", "participe passé", "passé composé"] },
      "fr-cm1-conj-pc-negatif": { description: "Placer ne… pas, ne… jamais ou ne… plus autour de l’auxiliaire.", mots: ["négation", "auxiliaire", "passé composé"] },
      "fr-cm1-orth-sv": { description: "Accorder le verbe avec son sujet en repérant le nom noyau, y compris avec plusieurs noms.", mots: ["accord", "nom noyau", "sujet"] },
      "fr-cm1-orth-gn": { description: "Faire varier en genre et en nombre un groupe nominal et toutes ses marques d’accord.", mots: ["genre", "nombre", "chaîne d’accords"] },
      "fr-cm1-orth-nom-verbe": { description: "Choisir la bonne terminaison entre un nom et un verbe qui se ressemblent : des élèves, tu élèves.", mots: ["-s", "-es", "-ent", "nom", "verbe"] },
      "fr-cm1-orth-feminins": { description: "Former des féminins courants : -eur et -euse, -teur et -trice, -f et -ve, consonne double.", mots: ["féminin", "-trice", "-ve"] },
      "fr-cm1-lex-familles": { description: "Former et comprendre des mots avec un préfixe ou un suffixe à partir d’un radical.", mots: ["radical", "préfixe", "suffixe"] },
      "fr-cm1-lex-antonymes": { description: "Donner le contraire d’un mot, avec un autre mot ou avec un préfixe : in-, im-, dé-, mal-.", mots: ["antonyme", "préfixe de sens contraire"] },
      "fr-cm1-lex-contexte": { description: "Trouver le sens d’un mot inconnu grâce à la phrase et à sa formation.", mots: ["contexte", "morphologie"] },
      "fr-cm1-lex-polysemie": { description: "Choisir le sens d’un mot selon le contexte ou la discipline : racine, produit, figure.", mots: ["polysémie", "contexte", "discipline"] },
      "fr-cm1-comp-genres": { description: "Distinguer un extrait de théâtre, un poème et un texte narratif à leur présentation.", mots: ["réplique", "vers", "strophe", "récit"] },
      "fr-cm1-comp-document": { description: "Donner la nature d’un document simple et y trouver la réponse à une question.", mots: ["nature", "source", "information"] },
      "fr-cm1-ecr-suite": { description: "Écrire quelques phrases qui continuent une histoire en gardant les personnages et le temps.", mots: ["suite", "cohérence", "personnages"] },
      "fr-cm1-ecr-avis": { description: "Écrire quelques phrases pour donner son avis et l’expliquer avec parce que ou car.", mots: ["avis", "parce que", "car"] },
      "fr-cm2-gram-attribut": { description: "Différencier l’attribut du sujet, après être, sembler, devenir ou rester, du complément d’objet.", mots: ["attribut du sujet", "verbe d’état", "complément d’objet"] },
      "fr-cm2-gram-sujet-inverse": { description: "Trouver le sujet placé après le verbe dans des cas simples.", mots: ["sujet inversé", "verbe"] },
      "fr-cm2-gram-cc": { description: "Identifier un complément circonstanciel et dire s’il indique le temps, le lieu ou la cause.", mots: ["temps", "lieu", "cause", "complément circonstanciel"] },
      "fr-cm2-gram-complement-nom": { description: "Repérer les expansions du nom : adjectif épithète et complément du nom introduit par une préposition.", mots: ["complément du nom", "épithète", "expansion"] },
      "fr-cm2-gram-epithete-attribut": { description: "Dire si un adjectif est épithète du nom ou attribut du sujet.", mots: ["épithète", "attribut", "adjectif"] },
      "fr-cm2-gram-prepositions": { description: "Identifier et employer les prépositions courantes : à, de, dans, par, pour, en, vers, avec, sans, sous, sur.", mots: ["préposition", "invariable"] },
      "fr-cm2-gram-conjonctions": { description: "Identifier une conjonction de subordination fréquente : quand, comme, parce que, si, que.", mots: ["conjonction de subordination", "parce que", "quand"] },
      "fr-cm2-gram-pronoms": { description: "Identifier un pronom complément d’objet et le mot qu’il remplace.", mots: ["pronom complément", "le", "lui", "leur", "en", "y"] },
      "fr-cm2-gram-nature-fonction": { description: "Donner la nature et la fonction d’un mot ou d’un groupe dans une phrase simple.", mots: ["nature", "fonction", "groupe"] },
      "fr-cm2-gram-types-formes": { description: "Identifier le type et la forme de phrases plus longues et les transformer.", mots: ["interrogative", "impérative", "négative", "exclamative"] },
      "fr-cm2-conj-passe-simple": { description: "Reconnaître et écrire le passé simple de être, avoir, des verbes des deux premiers groupes et des verbes irréguliers fréquents.", mots: ["passé simple", "-a", "-èrent", "-it", "-irent", "fut", "eut"] },
      "fr-cm2-conj-temps-composes": { description: "Distinguer et former ces deux temps composés : auxiliaire au présent ou à l’imparfait, et participe passé.", mots: ["auxiliaire", "participe passé", "temps composé"] },
      "fr-cm2-conj-negation-composes": { description: "Placer les mots de la négation autour de l’auxiliaire.", mots: ["négation", "auxiliaire"] },
      "fr-cm2-conj-marques": { description: "Retrouver la marque de temps et la marque de personne d’un verbe pour nommer son temps.", mots: ["marque de temps", "marque de personne"] },
      "fr-cm2-orth-attribut": { description: "Accorder l’adjectif attribut avec le sujet en genre et en nombre.", mots: ["attribut", "accord", "sujet"] },
      "fr-cm2-orth-pp-etre": { description: "Accorder le participe passé avec le sujet aux temps composés formés avec être.", mots: ["participe passé", "être", "accord"] },
      "fr-cm2-orth-gn": { description: "Accorder tous les mots du groupe nominal, y compris avec deux adjectifs ou un complément du nom.", mots: ["groupe nominal", "accord", "nom noyau"] },
      "fr-cm2-orth-er-e": { description: "Choisir entre -er et -é en remplaçant par un verbe du troisième groupe.", mots: ["-er", "-é", "infinitif", "participe passé"] },
      "fr-cm2-lex-polysemie": { description: "Choisir ou employer le sens d’un mot polysémique selon le contexte, y compris au sens figuré.", mots: ["polysémie", "sens figuré"] },
      "fr-cm2-lex-formation": { description: "Décomposer un mot et expliquer le sens de son préfixe ou de son suffixe.", mots: ["préfixe", "suffixe", "radical"] },
      "fr-cm2-lex-dictionnaire": { description: "Retrouver dans un article la classe, les sens, les exemples et les synonymes d’un mot.", mots: ["définition", "abréviation", "exemple"] },
      "fr-cm2-lex-synonymes": { description: "Remplacer un mot passe-partout (faire, dire, chose, il y a) par un mot précis.", mots: ["synonyme", "mot précis"] },
      "fr-cm2-comp-implicite": { description: "Restituer l’essentiel d’un texte et expliquer une information implicite avec un passage du texte.", mots: ["implicite", "justifier", "passage"] },
      "fr-cm2-comp-genres": { description: "Nommer le genre d’un extrait (conte, fable, roman, théâtre, poésie) et donner un indice.", mots: ["conte", "fable", "roman", "théâtre", "poésie"] },
      "fr-cm2-comp-croiser": { description: "Combiner les informations de deux documents courts pour répondre à une question.", mots: ["comparer", "compléter", "document"] },
      "fr-cm2-ecr-portrait": { description: "Écrire une courte description organisée avec des adjectifs et des compléments du nom.", mots: ["description", "adjectif", "détail"] },
      "fr-cm2-ecr-dialogue": { description: "Écrire quelques répliques avec guillemets, tirets et verbes de parole.", mots: ["guillemets", "tiret", "verbe de parole"] },
      "fr-6e-gram-attribut-cod": { description: "Opposer l’attribut du sujet et le complément d’objet direct en observant le verbe.", mots: ["attribut du sujet", "COD", "verbe attributif"] },
      "fr-6e-gram-pronoms": { description: "Donner la fonction d’un pronom personnel et retrouver le mot qu’il remplace.", mots: ["pronom personnel", "antécédent", "fonction"] },
      "fr-6e-gram-gn": { description: "Analyser un groupe nominal : adjectif épithète et groupe prépositionnel complément du nom.", mots: ["épithète", "complément du nom", "groupe nominal"] },
      "fr-6e-gram-propositions": { description: "Délimiter les propositions à partir des verbes conjugués et dire si la phrase est simple ou complexe.", mots: ["proposition", "verbe conjugué", "phrase complexe"] },
      "fr-6e-gram-subordination": { description: "Distinguer une conjonction de coordination d’une conjonction de subordination et leur rôle.", mots: ["conjonction de coordination", "conjonction de subordination", "subordonnée"] },
      "fr-6e-gram-manipulations": { description: "Utiliser le déplacement, la suppression, le remplacement et l’encadrement pour identifier une fonction.", mots: ["déplacement", "suppression", "remplacement", "c’est… qui"] },
      "fr-6e-conj-passe-simple": { description: "Conjuguer au passé simple les verbes étudiés au cours moyen, surtout à la 3e personne.", mots: ["passé simple", "3e personne", "récit"] },
      "fr-6e-conj-conditionnel": { description: "Conjuguer au conditionnel présent être, avoir, faire, aller, dire, venir, pouvoir, voir, vouloir et prendre.", mots: ["conditionnel présent", "-r-", "-ais"] },
      "fr-6e-conj-futur-conditionnel": { description: "Choisir entre -rai et -rais selon le sens ou en changeant de personne.", mots: ["futur", "conditionnel", "-rai", "-rais"] },
      "fr-6e-conj-temps-composes": { description: "Former et reconnaître le passé composé et le plus-que-parfait.", mots: ["auxiliaire", "participe passé", "plus-que-parfait"] },
      "fr-6e-conj-temps-recit": { description: "Observer les temps d’un texte et dire s’il est ancré dans le présent de celui qui parle ou raconté au passé.", mots: ["récit", "discours", "valeur des temps"] },
      "fr-6e-orth-sv": { description: "Accorder le verbe avec son sujet et justifier l’accord, même si le sujet est éloigné ou inversé.", mots: ["accord", "sujet éloigné", "sujet inversé"] },
      "fr-6e-orth-gn": { description: "Accorder le groupe nominal étendu et justifier chaque marque.", mots: ["genre", "nombre", "nom noyau"] },
      "fr-6e-lex-derives-composes": { description: "Différencier les mots simples, dérivés et composés.", mots: ["mot simple", "mot dérivé", "mot composé"] },
      "fr-6e-lex-synonymes-antonymes": { description: "Donner un synonyme ou un antonyme qui garde la classe grammaticale du mot.", mots: ["synonyme", "antonyme", "classe grammaticale"] },
      "fr-6e-lex-etymologie": { description: "Relier des mots français à une racine latine ou grecque fréquente et à son sens.", mots: ["étymologie", "latin", "grec", "racine"] },
      "fr-6e-comp-genre": { description: "Repérer les caractéristiques d’un extrait (récit, poésie, théâtre) et le rattacher à un genre.", mots: ["genre", "récit", "poésie", "théâtre"] },
      "fr-6e-comp-implicite": { description: "Repérer les informations explicites et implicites, les liens logiques et les reprises nominales.", mots: ["implicite", "lien logique", "reprise nominale"] },
      "fr-6e-comp-documents": { description: "Identifier la nature et la source de documents et relever ce qui les rapproche ou les distingue.", mots: ["nature", "source", "comparer"] },
      "fr-6e-ecr-resumer": { description: "Garder les idées essentielles d’un texte court et les reformuler en quelques phrases.", mots: ["résumer", "idée essentielle", "reformuler"] },
      "fr-6e-ecr-justifier": { description: "Écrire un avis personnel avec au moins une raison et un exemple.", mots: ["avis", "raison", "exemple"] },
      "fr-5e-gram-ponctuation": { description: "Choisir et expliquer les signes de ponctuation selon les constituants de la phrase.", mots: ["virgule", "deux-points", "point-virgule", "ponctuation"] },
      "fr-5e-gram-types-formes": { description: "Identifier les types de phrases, les formes exclamative et négative, et leur effet dans un texte.", mots: ["type", "forme", "effet"] },
      "fr-5e-gram-phrases": { description: "Distinguer phrase simple, phrase complexe et phrase non verbale.", mots: ["phrase simple", "phrase complexe", "phrase non verbale"] },
      "fr-5e-gram-propositions": { description: "Identifier la relation entre deux propositions et l’effet de sens produit.", mots: ["juxtaposition", "coordination", "subordination"] },
      "fr-5e-gram-fonctions": { description: "Identifier le sujet, les compléments d’objet et l’attribut du sujet en utilisant des manipulations.", mots: ["sujet", "COD", "COI", "attribut du sujet"] },
      "fr-5e-gram-cc": { description: "Identifier les compléments circonstanciels de lieu, de temps, de cause et de manière.", mots: ["lieu", "temps", "cause", "manière"] },
      "fr-5e-gram-determinants-pronoms": { description: "Distinguer un déterminant d’un pronom : le, la, les, leur, certains.", mots: ["déterminant", "pronom"] },
      "fr-5e-gram-pronoms": { description: "Identifier ces pronoms et retrouver ce qu’ils remplacent.", mots: ["personnel", "démonstratif", "indéfini", "celui-ci", "chacun"] },
      "fr-5e-gram-mots-liens": { description: "Identifier les prépositions, les adverbes, les mots coordonnants et les mots subordonnants.", mots: ["préposition", "adverbe", "coordonnant", "subordonnant"] },
      "fr-5e-gram-paroles-indirectes": { description: "Reconnaître des paroles rapportées directement ou indirectement.", mots: ["discours direct", "discours indirect", "que"] },
      "fr-5e-conj-formes": { description: "Retrouver le radical, la marque de temps et la marque de personne pour nommer un temps simple.", mots: ["radical", "marque de temps", "marque de personne"] },
      "fr-5e-conj-temps-simples": { description: "Conjuguer au présent, au futur, à l’imparfait, au passé simple, au conditionnel présent et à l’impératif.", mots: ["présent", "futur", "imparfait", "passé simple", "conditionnel", "impératif"] },
      "fr-5e-conj-temps-composes": { description: "Conjuguer au passé composé et au plus-que-parfait, et découvrir le futur antérieur et le passé antérieur.", mots: ["passé composé", "plus-que-parfait", "futur antérieur", "passé antérieur"] },
      "fr-5e-conj-valeurs": { description: "Expliquer l’emploi de l’imparfait, du passé simple et du présent dans un texte.", mots: ["premier plan", "arrière-plan", "habitude", "vérité générale"] },
      "fr-5e-orth-sv": { description: "Accorder le verbe avec un sujet séparé par un complément ou composé de plusieurs noms.", mots: ["sujet éloigné", "plusieurs sujets", "écran"] },
      "fr-5e-orth-attribut": { description: "Accorder l’attribut avec le sujet et justifier l’accord.", mots: ["attribut", "verbe attributif", "accord"] },
      "fr-5e-orth-gn": { description: "Accorder un groupe nominal étendu et justifier chaque accord.", mots: ["groupe nominal", "chaîne d’accords"] },
      "fr-5e-lex-sens": { description: "Nommer la relation entre deux mots : synonymie, antonymie, homonymie, terme générique.", mots: ["synonyme", "antonyme", "homonyme", "générique"] },
      "fr-5e-lex-formation": { description: "Déduire le sens d’un mot de son préfixe, de son radical et de son suffixe.", mots: ["préfixe", "radical", "suffixe"] },
      "fr-5e-lex-racines": { description: "Associer des éléments latins ou grecs fréquents à leur sens et à des mots français.", mots: ["latin", "grec", "emprunt", "étymologie"] },
      "fr-5e-lex-registres": { description: "Distinguer familier, courant et soutenu, et choisir selon la situation.", mots: ["familier", "courant", "soutenu"] },
      "fr-5e-lex-neologismes": { description: "Comprendre comment se forme un mot nouveau, par sa forme ou par un nouveau sens.", mots: ["néologisme", "dérivation", "emprunt"] },
      "fr-5e-comp-personnage": { description: "Comprendre les actions, les qualités et l’évolution d’un personnage dans un extrait.", mots: ["héros", "qualité", "évolution"] },
      "fr-5e-comp-poesie": { description: "Repérer vers, strophes, rimes et images dans un poème court.", mots: ["vers", "strophe", "rime", "image"] },
      "fr-5e-comp-theatre": { description: "Distinguer réplique, tirade et didascalie, et comprendre le comique d’une scène.", mots: ["réplique", "didascalie", "comique"] },
      "fr-5e-ecr-argumenter": { description: "Écrire un court texte qui défend une idée avec un argument.", mots: ["idée", "argument", "connecteur"] },
      "fr-5e-ecr-recit": { description: "Écrire un récit court qui contient un passage descriptif.", mots: ["récit", "description", "temps du passé"] },
      "fr-4e-gram-cod-coi": { description: "Identifier les compléments d’objet et l’attribut du COD.", mots: ["COD", "COI", "attribut du COD"] },
      "fr-4e-gram-cc": { description: "Identifier les compléments circonstanciels, y compris de but, de conséquence, de condition et d’opposition.", mots: ["but", "conséquence", "condition", "opposition"] },
      "fr-4e-gram-apposition": { description: "Distinguer les expansions du nom : épithète, complément du nom et apposition.", mots: ["épithète", "complément du nom", "apposition"] },
      "fr-4e-gram-relative": { description: "Repérer une relative, son antécédent et la fonction simple de qui, que, dont, où.", mots: ["relative", "antécédent", "pronom relatif"] },
      "fr-4e-gram-conjonctive": { description: "Repérer une subordonnée introduite par que ou une autre conjonction et donner sa fonction.", mots: ["conjonctive", "conjonction de subordination", "fonction"] },
      "fr-4e-gram-interrogative-indirecte": { description: "Transformer une question directe en interrogation indirecte : Je me demande si…", mots: ["interrogative indirecte", "si", "question"] },
      "fr-4e-gram-determinants": { description: "Nommer articles, possessifs, démonstratifs, interrogatifs, exclamatifs, indéfinis et numéraux.", mots: ["partitif", "indéfini", "numéral", "exclamatif"] },
      "fr-4e-gram-pronoms": { description: "Identifier les pronoms personnels, possessifs, démonstratifs, indéfinis, interrogatifs et relatifs.", mots: ["possessif", "démonstratif", "relatif", "indéfini"] },
      "fr-4e-gram-impersonnelle": { description: "Reconnaître une tournure impersonnelle et trouver le sujet logique : il manque deux pages.", mots: ["il impersonnel", "sujet logique"] },
      "fr-4e-gram-discours-indirect": { description: "Transposer des paroles en changeant pronoms, temps et repères de temps.", mots: ["discours direct", "discours indirect", "concordance des temps"] },
      "fr-4e-gram-degres": { description: "Former et reconnaître le comparatif et le superlatif de l’adjectif.", mots: ["comparatif", "superlatif", "aussi… que"] },
      "fr-4e-conj-temps-composes": { description: "Former le plus-que-parfait, le passé antérieur, le futur antérieur et le conditionnel passé.", mots: ["futur antérieur", "passé antérieur", "conditionnel passé"] },
      "fr-4e-conj-participes": { description: "Écrire les participes en -é, -i, -u ou à consonne finale muette : pris, mis, écrit, ouvert.", mots: ["participe passé", "consonne muette", "féminin"] },
      "fr-4e-conj-passe-simple": { description: "Conjuguer au passé simple, surtout à la 3e personne, en repérant les terminaisons en a, i, u, in.", mots: ["passé simple", "-it", "-ut", "-int"] },
      "fr-4e-conj-passif-temps": { description: "Passer de l’actif au passif en gardant le temps du verbe.", mots: ["passif", "actif", "auxiliaire être", "complément d’agent"] },
      "fr-4e-conj-pronominaux": { description: "Reconnaître et conjuguer un verbe pronominal aux temps simples et au passé composé.", mots: ["se", "pronominal", "auxiliaire être"] },
      "fr-4e-orth-sv": { description: "Accorder le verbe avec un sujet à plusieurs personnes, avec qui, ou avec un pronom placé devant lui.", mots: ["toi et moi", "qui", "pronom écran"] },
      "fr-4e-orth-pp": { description: "Accorder le participe passé avec le sujet, ou avec le COD placé avant l’auxiliaire avoir.", mots: ["être", "avoir", "COD antéposé"] },
      "fr-4e-orth-tout-leur": { description: "Accorder un groupe nominal introduit par un déterminant indéfini ou par leur.", mots: ["tout", "chaque", "leur", "aucun"] },
      "fr-4e-lex-polysemie": { description: "Analyser les sens d’un mot en contexte et distinguer polysémie et homonymie.", mots: ["polysémie", "homonymie", "contexte"] },
      "fr-4e-lex-formation": { description: "Expliquer la formation d’un mot et le sens de ses préfixes et suffixes.", mots: ["dérivation", "composition", "affixe"] },
      "fr-4e-lex-intensite": { description: "Ranger des mots du plus faible au plus fort, ou du plus général au plus précis.", mots: ["intensité", "généralité", "gradation"] },
      "fr-4e-lex-figures": { description: "Reconnaître comparaison, métaphore, personnification, hyperbole, antithèse et accumulation.", mots: ["métaphore", "personnification", "hyperbole", "antithèse"] },
      "fr-4e-comp-fantastique": { description: "Repérer dans un extrait ce qui fait hésiter entre explication réelle et surnaturelle.", mots: ["fantastique", "doute", "surnaturel"] },
      "fr-4e-comp-presse": { description: "Repérer titre, chapô, source, faits et avis dans un article court.", mots: ["chapô", "source", "fait", "opinion"] },
      "fr-4e-comp-point-de-vue": { description: "Identifier un point de vue interne, externe ou omniscient.", mots: ["interne", "externe", "omniscient"] },
      "fr-4e-ecr-inserer-paroles": { description: "Écrire un récit qui mêle narration, description et paroles rapportées.", mots: ["narration", "description", "paroles rapportées"] },
      "fr-4e-ecr-lettre": { description: "Écrire une lettre à un destinataire précis, avec les formules et le registre adaptés.", mots: ["destinataire", "formule", "registre"] },
      "fr-3e-gram-fonctions": { description: "Donner la fonction d’un mot ou d’un groupe : sujet, COD, COI, attribut, complément circonstanciel, complément du nom, épithète, apposition.", mots: ["fonction", "groupe", "apposition"] },
      "fr-3e-gram-classes": { description: "Donner la classe grammaticale précise d’un mot ou d’un groupe de mots.", mots: ["classe grammaticale", "pronom", "déterminant", "conjonction"] },
      "fr-3e-gram-relative": { description: "Délimiter une relative et donner la fonction du pronom relatif.", mots: ["qui", "que", "dont", "lequel"] },
      "fr-3e-gram-circonstancielles": { description: "Identifier le sens d’une circonstancielle : temps, cause, conséquence, but, condition, concession.", mots: ["cause", "conséquence", "but", "concession"] },
      "fr-3e-gram-infinitive-participiale": { description: "Reconnaître une proposition subordonnée infinitive ou participiale et son sujet propre.", mots: ["infinitive", "participiale", "sujet propre"] },
      "fr-3e-gram-emphase": { description: "Reconnaître et produire une phrase emphatique : C’est lui qui…, Ce livre, je l’ai lu.", mots: ["emphase", "c’est… qui", "reprise"] },
      "fr-3e-gram-indirect-libre": { description: "Distinguer discours direct, indirect et indirect libre.", mots: ["direct", "indirect", "indirect libre"] },
      "fr-3e-gram-connecteurs": { description: "Choisir un connecteur selon le lien : cause, conséquence, opposition, concession, addition.", mots: ["car", "donc", "cependant", "bien que"] },
      "fr-3e-conj-subjonctif": { description: "Conjuguer et employer le subjonctif présent et passé après il faut que, bien que, pour que.", mots: ["subjonctif présent", "subjonctif passé", "pour que"] },
      "fr-3e-conj-conditionnel": { description: "Distinguer futur dans le passé, hypothèse, politesse et information non confirmée.", mots: ["hypothèse", "politesse", "futur dans le passé"] },
      "fr-3e-conj-hypothese": { description: "Employer les bons temps dans une phrase avec si : présent et futur, imparfait et conditionnel.", mots: ["si", "imparfait", "conditionnel"] },
      "fr-3e-conj-valeurs": { description: "Expliquer l’emploi du présent, de l’imparfait, du passé simple et du plus-que-parfait.", mots: ["valeur", "aspect", "vérité générale", "antériorité"] },
      "fr-3e-conj-reecriture": { description: "Réécrire un court passage en changeant le temps, la personne ou le nombre et tous les accords.", mots: ["réécriture", "temps", "personne", "accord"] },
      "fr-3e-conj-modes-impersonnels": { description: "Reconnaître et former l’infinitif, les participes présent et passé, et le gérondif.", mots: ["infinitif", "participe présent", "gérondif"] },
      "fr-3e-orth-pp": { description: "Accorder le participe passé avec être, et avec avoir quand le COD est un pronom placé avant.", mots: ["que", "COD antéposé", "être"] },
      "fr-3e-orth-sv": { description: "Accorder le verbe avec un collectif, chacun, la plupart, ou un groupe nominal long.", mots: ["collectif", "la plupart", "chacun"] },
      "fr-3e-orth-adjectif": { description: "Accorder l’adjectif épithète, attribut ou en apposition.", mots: ["épithète", "attribut", "apposition"] },
      "fr-3e-orth-homophones": { description: "Choisir le bon homophone : quel ou qu’elle, sans ou s’en, davantage ou d’avantage, voix ou voie.", mots: ["homophone", "qu’elle", "s’en"] },
      "fr-3e-lex-connotation": { description: "Distinguer le sens d’un mot et ce qu’il évoque de positif ou de négatif.", mots: ["dénotation", "connotation", "mélioratif", "péjoratif"] },
      "fr-3e-lex-figures": { description: "Nommer une figure de style et expliquer l’effet produit.", mots: ["métaphore", "anaphore", "oxymore", "antithèse"] },
      "fr-3e-lex-formation": { description: "Expliquer un mot par sa formation et trouver des mots de la même famille.", mots: ["radical", "préfixe", "suffixe", "famille"] },
      "fr-3e-lex-argumentation": { description: "Employer les mots thèse, argument, exemple, convaincre, persuader, objection.", mots: ["thèse", "argument", "convaincre", "persuader"] },
      "fr-3e-comp-interpretation": { description: "Interpréter un passage et le justifier par une citation et un procédé d’écriture.", mots: ["citation", "procédé", "interprétation"] },
      "fr-3e-comp-autobiographie": { description: "Distinguer auteur, narrateur et personnage dans un récit autobiographique.", mots: ["auteur", "narrateur", "autobiographie"] },
      "fr-3e-comp-satire": { description: "Repérer l’ironie ou la critique de la société dans un texte ou un dessin décrit.", mots: ["ironie", "satire", "dénoncer"] },
      "fr-3e-comp-image": { description: "Utiliser les mots de l’analyse d’image : premier plan, cadrage, couleurs, intention.", mots: ["premier plan", "cadrage", "intention"] },
      "fr-3e-ecr-argumenter": { description: "Écrire un paragraphe argumenté : idée, argument, exemple précis et conclusion.", mots: ["idée", "argument", "exemple", "conclusion"] },
      "fr-3e-oral-argumenter": { description: "Trouver et classer des arguments pour et contre, et répondre à une objection.", mots: ["pour", "contre", "objection"] },
      "ma-cp-num-20": { description: "Lire, écrire et ordonner les nombres jusqu'à 20.", mots: ["écriture chiffrée", "comparaison", "file numérique"] },
      "ma-cp-num-100": { description: "Décomposer un nombre à deux chiffres en dizaines et unités.", mots: ["dizaine", "unité", "décomposition"] },
      "ma-cp-calc-complements": { description: "Trouver ce qui manque pour faire 10.", mots: ["complément", "10", "addition"] },
      "ma-cp-calc-addition": { description: "Calculer une addition simple, en ligne, avec un résultat inférieur ou égal à 20.", mots: ["addition", "somme", "en ligne"] },
      "ma-cp-calc-soustraction": { description: "Retirer une petite quantité ou reculer sur la file des nombres.", mots: ["soustraction", "retirer", "file numérique"] },
      "ma-cp-geo-formes": { description: "Nommer le carré, le rectangle, le triangle et le cercle.", mots: ["carré", "rectangle", "triangle", "cercle"] },
      "ma-cp-geo-espace": { description: "Utiliser gauche, droite, dessus et dessous pour situer un objet.", mots: ["gauche", "droite", "dessus", "dessous"] },
      "ma-cp-mes-longueurs": { description: "Dire quel objet est plus long ou plus court, sans mesure conventionnelle.", mots: ["plus long", "plus court", "comparer"] },
      "ma-cp-pb-additif": { description: "Résoudre un petit problème d'ajout ou de réunion, avec des nombres jusqu'à 20.", mots: ["ajout", "réunion", "une étape"] },
      "ma-ce1-num-999": { description: "Lire, écrire et décomposer un nombre en centaines, dizaines et unités.", mots: ["centaine", "dizaine", "unité", "999"] },
      "ma-ce1-num-droite": { description: "Situer un nombre jusqu'à 100 sur une droite graduée de 1 en 1 ou de 10 en 10.", mots: ["droite graduée", "repérage", "ordre"] },
      "ma-ce1-calc-posees": { description: "Poser une addition ou une soustraction, d'abord sans retenue puis avec une retenue.", mots: ["addition posée", "soustraction posée", "retenue"] },
      "ma-ce1-calc-doubles": { description: "Donner le double ou la moitié d'un nombre usuel.", mots: ["double", "moitié", "fait numérique"] },
      "ma-ce1-calc-multiplication": { description: "Comprendre la multiplication comme une addition réitérée, et utiliser les tables de 2 et de 5.", mots: ["addition réitérée", "fois", "table de 2", "table de 5"] },
      "ma-ce1-geo-polygones": { description: "Décrire un carré, un rectangle ou un triangle par ses côtés et ses sommets.", mots: ["côté", "sommet", "polygone"] },
      "ma-ce1-geo-symetrie": { description: "Reconnaître un axe de symétrie sur une figure simple, par pliage ou par observation.", mots: ["axe de symétrie", "pliage", "moitié"] },
      "ma-ce1-mes-heure": { description: "Lire une horloge à aiguilles : heure pile et demi-heure.", mots: ["heure", "demi-heure", "aiguille"] },
      "ma-ce1-mes-euros": { description: "Compter une petite somme en euros et en centimes.", mots: ["euro", "centime", "somme"] },
      "ma-ce1-pb-etape": { description: "Dans un problème en une étape, choisir l'addition, la soustraction ou une multiplication simple.", mots: ["addition", "soustraction", "fois", "énoncé"] },
      "ma-ce2-num-9999": { description: "Lire, écrire, décomposer et comparer les nombres jusqu'à 9 999.", mots: ["millier", "centaine", "comparaison", "décomposition"] },
      "ma-ce2-num-fractions": { description: "Comprendre une fraction inférieure ou égale à 1 comme des parts d'une unité, avec un dénominateur jusqu'à 12.", mots: ["dénominateur", "numérateur", "part", "fraction"] },
      "ma-ce2-calc-tables": { description: "Utiliser toutes les tables de multiplication, dans les deux sens.", mots: ["table", "produit", "mémorisation"] },
      "ma-ce2-calc-mult-posee": { description: "Poser la multiplication d'un nombre à deux ou trois chiffres par un nombre à un ou deux chiffres.", mots: ["multiplication posée", "un chiffre", "deux chiffres", "retenue"] },
      "ma-ce2-calc-partage": { description: "Résoudre un partage ou un groupement sans poser systématiquement la division.", mots: ["partage", "groupement", "division"] },
      "ma-ce2-geo-angle-droit": { description: "Reconnaître un angle droit à l'équerre, et distinguer droite et segment.", mots: ["angle droit", "équerre", "segment", "droite"] },
      "ma-ce2-geo-cercle": { description: "Nommer le centre et le rayon, et relier le rayon au tracé au compas.", mots: ["cercle", "centre", "rayon", "compas"] },
      "ma-ce2-mes-longueurs": { description: "Choisir une unité de longueur et convertir les cas simples, notamment 1 m = 10 dm = 100 cm.", mots: ["mètre", "décimètre", "centimètre", "kilomètre", "conversion"] },
      "ma-ce2-mes-masse": { description: "Utiliser g et kg, et savoir que 1 kg = 1 000 g.", mots: ["gramme", "kilogramme", "masse"] },
      "ma-ce2-donnees-tableau": { description: "Prélever une information dans un tableau à double entrée.", mots: ["tableau", "ligne", "colonne"] },
      "ma-ce2-pb-deux-donnees": { description: "Choisir l'opération et calculer avec des nombres jusqu'à 9 999 ou une multiplication simple.", mots: ["énoncé", "opération", "une étape"] },
      "ma-cm1-num-million": { description: "Lire, écrire et décomposer un grand nombre, y compris avec des classes.", mots: ["million", "classe des mille", "décomposition"] },
      "ma-cm1-num-decimaux": { description: "Relier 1/10 et 0,1, puis 1/100 et 0,01.", mots: ["dixième", "centième", "écriture à virgule"] },
      "ma-cm1-num-droite": { description: "Intercaler et placer un nombre décimal au dixième sur une droite graduée.", mots: ["droite graduée", "dixième", "intercaler"] },
      "ma-cm1-calc-decimaux": { description: "Poser une addition ou une soustraction de nombres décimaux en alignant la virgule.", mots: ["virgule", "addition", "soustraction", "décimal"] },
      "ma-cm1-calc-mult": { description: "Poser une multiplication d'entiers par un nombre à deux chiffres.", mots: ["multiplication posée", "deux chiffres", "produit partiel"] },
      "ma-cm1-calc-division": { description: "Poser une division euclidienne par un entier à un chiffre.", mots: ["dividende", "diviseur", "quotient", "reste"] },
      "ma-cm1-geo-paralleles": { description: "Reconnaître et décrire des droites parallèles ou perpendiculaires.", mots: ["parallèles", "perpendiculaires", "angle droit"] },
      "ma-cm1-geo-triangles": { description: "Reconnaître un triangle rectangle, isocèle ou équilatéral.", mots: ["triangle rectangle", "isocèle", "équilatéral"] },
      "ma-cm1-mes-perimetre": { description: "Calculer le périmètre en ajoutant les côtés, ou avec la formule du rectangle.", mots: ["périmètre", "carré", "rectangle"] },
      "ma-cm1-mes-aire": { description: "Comparer des surfaces par découpage ou pavage, et utiliser le cm².", mots: ["aire", "pavage", "centimètre carré"] },
      "ma-cm1-donnees-barres": { description: "Lire une valeur et comparer deux barres.", mots: ["graphique", "barre", "légende"] },
      "ma-cm1-pb-etapes": { description: "Repérer les deux calculs successifs d'un problème court.", mots: ["deux étapes", "étape intermédiaire", "opération"] },
      "ma-cm2-num-grands": { description: "Lire, écrire et décomposer un nombre entier jusqu'à 999 999 999.", mots: ["million", "classe des millions", "décomposition"] },
      "ma-cm2-num-fractions": { description: "Comparer des fractions de même dénominateur et les placer sur une droite.", mots: ["numérateur", "dénominateur", "droite graduée"] },
      "ma-cm2-num-decimaux-10": { description: "Déplacer la virgule quand on multiplie ou divise par 10, 100 ou 1 000.", mots: ["virgule", "× 10", "× 100", "× 1 000"] },
      "ma-cm2-calc-quatre": { description: "Calculer avec des décimaux, y compris une multiplication et une division décimale simple.", mots: ["décimal", "multiplication", "division décimale"] },
      "ma-cm2-calc-divisibilite": { description: "Dire si un nombre est divisible par 2, par 5 ou par 10.", mots: ["pair", "divisible", "chiffre des unités"] },
      "ma-cm2-calc-proportion": { description: "Compléter un tableau de proportionnalité très simple.", mots: ["proportionnalité", "tableau", "coefficient"] },
      "ma-cm2-geo-parallelogramme": { description: "Utiliser les propriétés des côtés du parallélogramme et du losange.", mots: ["parallélogramme", "losange", "côtés opposés"] },
      "ma-cm2-geo-solides": { description: "Nommer le cube, le pavé droit, le cylindre, le cône et la pyramide.", mots: ["cube", "pavé", "cylindre", "pyramide"] },
      "ma-cm2-mes-aires": { description: "Utiliser les formules d'aire dans des cas numériques simples.", mots: ["aire", "longueur × largeur", "centimètre carré"] },
      "ma-cm2-mes-volumes": { description: "Déterminer un volume en comptant des cubes de 1 cm³ et comparer des volumes, sans formule.", mots: ["volume", "cm³", "cube unité", "comparer"] },
      "ma-cm2-donnees-moyenne": { description: "Calculer la moyenne d'une petite série de nombres.", mots: ["moyenne", "somme", "nombre de valeurs"] },
      "ma-cm2-pb-proportion": { description: "Résoudre un problème de prix, de recette ou de distance à vitesse constante, en une ou deux étapes.", mots: ["proportionnalité", "prix", "deux étapes"] },
      "ma-6e-num-fractions": { description: "Additionner des fractions de même dénominateur et calculer une fraction simple d'une quantité.", mots: ["même dénominateur", "fraction d'une quantité", "numérateur"] },
      "ma-6e-num-decimaux": { description: "Comparer, intercaler et arrondir un nombre décimal au dixième ou à l'unité.", mots: ["comparer", "arrondi", "dixième"] },
      "ma-6e-calc-divisibilite": { description: "Utiliser les critères de divisibilité par 2, 3, 5, 9 et 10.", mots: ["divisible par 2", "par 3", "par 5", "par 9"] },
      "ma-6e-calc-priorites": { description: "Calculer une expression avec parenthèses, multiplications et additions.", mots: ["parenthèses", "priorité", "multiplication avant addition"] },
      "ma-6e-calc-proportion": { description: "Utiliser un coefficient de proportionnalité et calculer 10 %, 25 % ou 50 %.", mots: ["coefficient", "pourcentage", "tableau"] },
      "ma-6e-geo-symetrie": { description: "Construire le symétrique d'un point ou d'un segment par rapport à une droite.", mots: ["symétrie axiale", "droite", "image"] },
      "ma-6e-geo-angles": { description: "Mesurer ou comparer un angle aigu, droit ou obtus.", mots: ["angle aigu", "angle droit", "angle obtus", "rapporteur"] },
      "ma-6e-geo-triangles": { description: "Construire un triangle à partir de trois longueurs et constater que ce n'est pas toujours possible.", mots: ["triangle", "côtés", "compas", "construction"] },
      "ma-6e-mes-durees": { description: "Convertir des durées simples et calculer un écart d'horaires.", mots: ["heure", "minute", "durée", "conversion"] },
      "ma-6e-mes-aires": { description: "Calculer le périmètre et l'aire d'un carré ou d'un rectangle.", mots: ["périmètre", "aire", "unités"] },
      "ma-6e-donnees-pourcent": { description: "Lire un diagramme en barres ou circulaire très simple et en tirer un pourcentage annoncé.", mots: ["diagramme", "effectif", "pourcentage"] },
      "ma-6e-algo-sequence": { description: "Lire une séquence de déplacements et dire où arrive le personnage.", mots: ["instruction", "séquence", "déplacement"] },
      "ma-5e-num-relatifs": { description: "Repérer, comparer, additionner et soustraire des nombres relatifs.", mots: ["relatif", "opposé", "droite graduée", "somme"] },
      "ma-5e-num-fractions": { description: "Additionner ou soustraire des fractions dans des cas simples, y compris avec des dénominateurs différents faciles.", mots: ["dénominateur", "fraction", "somme"] },
      "ma-5e-calc-signes": { description: "Appliquer la règle des signes pour une multiplication.", mots: ["règle des signes", "produit", "négatif"] },
      "ma-5e-calc-enchainement": { description: "Calculer une expression courte qui mélange sommes et produits de relatifs.", mots: ["priorités", "relatifs", "expression"] },
      "ma-5e-calc-pourcentage": { description: "Calculer un pourcentage simple et utiliser une échelle donnée.", mots: ["pourcentage", "échelle", "coefficient"] },
      "ma-5e-geo-angles": { description: "Utiliser des angles égaux formés par deux droites parallèles et une sécante, dans un cas direct.", mots: ["parallèles", "sécante", "angles alternes-internes"] },
      "ma-5e-geo-triangle": { description: "Calculer un angle manquant en utilisant la somme de 180°.", mots: ["180°", "triangle", "angle manquant"] },
      "ma-5e-geo-prisme": { description: "Reconnaître un prisme droit ou un cylindre et décrire ses faces ou ses bases.", mots: ["prisme", "cylindre", "base", "patron"] },
      "ma-5e-mes-disque": { description: "Utiliser l'aire du parallélogramme et la formule π × r × r avec une valeur de π donnée.", mots: ["aire", "parallélogramme", "disque", "rayon"] },
      "ma-5e-donnees-frequence": { description: "Calculer une fréquence simple et la lire sur un diagramme.", mots: ["effectif", "fréquence", "total"] },
      "ma-5e-algo-boucle": { description: "Dire ce que fait un programme court qui répète une suite d'instructions un nombre de fois donné.", mots: ["répéter", "boucle", "programme"] },
      "ma-4e-num-puissances": { description: "Écrire un nombre en notation scientifique simple et utiliser des puissances de 10.", mots: ["puissance de 10", "notation scientifique", "ordre de grandeur"] },
      "ma-4e-calc-relatifs": { description: "Additionner, soustraire, multiplier et diviser des relatifs dans des calculs courts.", mots: ["relatifs", "quotient", "signe"] },
      "ma-4e-algebre-expression": { description: "Écrire une expression littérale et réduire une somme du type ax + b.", mots: ["expression littérale", "réduire", "terme en x"] },
      "ma-4e-algebre-equation": { description: "Résoudre une équation du type ax + b = c, puis un cas simple ax + b = cx + d.", mots: ["équation", "solution", "premier degré"] },
      "ma-4e-algebre-distributivite": { description: "Développer k(a + b) et factoriser un facteur commun évident.", mots: ["distributivité", "développer", "facteur commun"] },
      "ma-4e-calc-evolution": { description: "Relier une augmentation ou une diminution en pourcentage à un coefficient multiplicateur.", mots: ["pourcentage", "coefficient", "augmentation"] },
      "ma-4e-geo-pythagore": { description: "Calculer une longueur dans un triangle rectangle, dans le cas direct.", mots: ["triangle rectangle", "hypoténuse", "Pythagore"] },
      "ma-4e-geo-cosinus": { description: "Utiliser le cosinus dans un triangle rectangle pour un côté ou pour reconnaître un rapport.", mots: ["cosinus", "adjacent", "hypoténuse"] },
      "ma-4e-geo-translation": { description: "Construire l'image d'un point ou d'un segment par une translation donnée.", mots: ["translation", "vecteur", "image"] },
      "ma-4e-geo-pyramide": { description: "Nommer le sommet, la base et la hauteur d'une pyramide ou d'un cône.", mots: ["pyramide", "cône", "hauteur", "base"] },
      "ma-4e-donnees-moyenne": { description: "Calculer une moyenne avec des coefficients simples.", mots: ["moyenne pondérée", "coefficient", "série"] },
      "ma-4e-algo-variable": { description: "Suivre la valeur d'une variable dans un script de quelques lignes.", mots: ["variable", "affectation", "script"] },
      "ma-3e-num-premiers": { description: "Décomposer un entier simple en facteurs premiers et simplifier une fraction.", mots: ["facteur premier", "fraction irréductible", "PGCD"] },
      "ma-3e-calc-puissances": { description: "Appliquer les règles de produit et de quotient de puissances de même base.", mots: ["exposant", "produit de puissances", "exposant négatif"] },
      "ma-3e-algebre-identites": { description: "Factoriser a² − b² et développer (a + b)(a − b).", mots: ["a² − b²", "(a + b)(a − b)", "factoriser"] },
      "ma-3e-algebre-equations": { description: "Résoudre une équation produit simple.", mots: ["équation produit", "facteur nul", "solution"] },
      "ma-3e-algebre-fonctions": { description: "Calculer une image ou un antécédent, et lire le coefficient directeur.", mots: ["fonction linéaire", "fonction affine", "image", "coefficient directeur"] },
      "ma-3e-geo-thales": { description: "Calculer une longueur dans la configuration du triangle, avec des droites parallèles.", mots: ["Thalès", "parallèles", "rapport"] },
      "ma-3e-geo-trigonometrie": { description: "Choisir le bon rapport trigonométrique dans un triangle rectangle.", mots: ["sinus", "cosinus", "tangente", "triangle rectangle"] },
      "ma-3e-geo-homothetie": { description: "Utiliser un rapport d'homothétie ou d'échelle pour une longueur.", mots: ["rapport", "agrandissement", "réduction"] },
      "ma-3e-geo-sphere": { description: "Reconnaître la section d'une sphère par un plan et calculer le volume d'une boule avec la formule donnée.", mots: ["sphère", "boule", "section", "rayon", "volume"] },
      "ma-3e-donnees-proba": { description: "Calculer une probabilité dans une expérience à une épreuve, en situation d'équiprobabilité.", mots: ["issue", "équiprobabilité", "probabilité"] },
      "ma-3e-donnees-mediane": { description: "Calculer l'étendue et la médiane d'une petite série ordonnée.", mots: ["étendue", "médiane", "série ordonnée"] },
      "ma-3e-algo-condition": { description: "Prédire le résultat d'un algorithme court avec un test et une boucle.", mots: ["si alors", "boucle", "résultat"] },
      "ma-2nde-calc-fractions": { description: "Additionner deux fractions dans un cas simple et simplifier le résultat si c'est immédiat.", mots: ["dénominateur commun", "fraction", "simplifier"] },
      "ma-2nde-nombres-intervalles": { description: "Lire un intervalle et interpréter une valeur absolue comme une distance à zéro.", mots: ["intervalle", "crochet", "valeur absolue", "distance"] },
      "ma-2nde-algebre-factoriser": { description: "Factoriser par un facteur commun ou avec une identité remarquable.", mots: ["facteur commun", "identité remarquable", "forme factorisée"] },
      "ma-2nde-algebre-equations": { description: "Résoudre une équation ou une inéquation du premier degré et présenter l'ensemble solution.", mots: ["équation", "inéquation", "ensemble solution"] },
      "ma-2nde-algebre-fonctions": { description: "Lire une image ou un antécédent sur une courbe ou un tableau de valeurs.", mots: ["image", "antécédent", "courbe", "ensemble de définition"] },
      "ma-2nde-algebre-affines": { description: "Déterminer le sens de variation d'une fonction affine et son coefficient directeur.", mots: ["fonction affine", "coefficient directeur", "variation"] },
      "ma-2nde-algebre-carre": { description: "Utiliser la parité et les variations de la fonction carré sur un intervalle simple.", mots: ["fonction carré", "parabole", "parité", "variation"] },
      "ma-2nde-geo-reperage": { description: "Calculer les coordonnées du milieu d'un segment et la distance entre deux points.", mots: ["coordonnées", "milieu", "distance"] },
      "ma-2nde-geo-droites": { description: "Lire ou écrire y = mx + p et reconnaître deux droites parallèles.", mots: ["coefficient directeur", "ordonnée à l'origine", "parallèles"] },
      "ma-2nde-geo-vecteurs": { description: "Utiliser les coordonnées pour dire si deux vecteurs sont colinéaires.", mots: ["vecteur", "colinéaire", "coordonnées"] },
      "ma-2nde-donnees-evolution": { description: "Calculer un taux d'évolution et un coefficient multiplicateur.", mots: ["taux", "coefficient multiplicateur", "évolution"] },
      "ma-2nde-donnees-indicateurs": { description: "Interpréter la moyenne et la médiane d'une série dans un contexte court.", mots: ["moyenne", "médiane", "série"] },
      "ma-2nde-algo-python": { description: "Prédire la valeur affichée par un script avec affectation, test ou boucle bornée.", mots: ["affectation", "test", "boucle", "Python"] },
      "ma-2nde-pb-mise-en-equation": { description: "Traduire une situation courte par une équation du premier degré, puis la résoudre.", mots: ["mise en équation", "inconnue", "solution"] },
      "ma-1ere-algebre-second": { description: "Calculer le discriminant, les racines éventuelles, et lire le signe d'un trinôme simple.", mots: ["discriminant", "racines", "trinôme", "signe"] },
      "ma-1ere-analyse-derivee": { description: "Utiliser les dérivées usuelles de x², x³, 1/x et √x sur leur ensemble de définition.", mots: ["nombre dérivé", "dérivée", "x²", "1/x"] },
      "ma-1ere-analyse-variations": { description: "Dresser un tableau de variations à partir du signe de f' sur un intervalle.", mots: ["signe de f'", "variations", "tableau"] },
      "ma-1ere-analyse-exp": { description: "Utiliser exp(a + b) = exp(a) × exp(b) et le sens de variation de l'exponentielle.", mots: ["exponentielle", "exp(a+b)", "croissance"] },
      "ma-1ere-analyse-suites": { description: "Écrire le terme général d'une suite arithmétique ou géométrique et comparer deux termes.", mots: ["suite arithmétique", "suite géométrique", "raison", "terme général"] },
      "ma-1ere-donnees-conditionnelle": { description: "Lire une probabilité sur un arbre pondéré à deux niveaux.", mots: ["probabilité conditionnelle", "arbre", "branche"] },
      "ma-1ere-donnees-esperance": { description: "Calculer l'espérance d'une loi donnée par un tableau de deux ou trois issues.", mots: ["variable aléatoire", "loi", "espérance"] },
      "ma-1ere-geo-scalaire": { description: "Calculer un produit scalaire en coordonnées et conclure à une orthogonalité.", mots: ["produit scalaire", "orthogonal", "coordonnées"] },
      "ma-1ere-geo-cercle": { description: "Reconnaître le centre et le rayon à partir d'une équation de cercle donnée sous forme canonique.", mots: ["cercle", "centre", "rayon", "équation"] },
      "ma-1ere-algo-suite": { description: "Lire un algorithme qui calcule les premiers termes d'une suite et dire ce qu'il affiche.", mots: ["suite", "boucle", "terme"] },
      "ma-tle-analyse-limites": { description: "Déterminer une limite simple de suite ou de fonction à partir d'une forme usuelle.", mots: ["limite", "infini", "suite", "fonction"] },
      "ma-tle-analyse-tvi": { description: "Justifier l'existence d'une solution d'une équation f(x) = k sur un intervalle, pour une fonction continue et strictement monotone.", mots: ["continuité", "valeurs intermédiaires", "solution"] },
      "ma-tle-analyse-convexite": { description: "Relier le signe de f'' à la convexité ou à la concavité sur un intervalle.", mots: ["convexité", "dérivée seconde", "point d'inflexion"] },
      "ma-tle-analyse-ln": { description: "Utiliser les propriétés algébriques de ln et sa dérivée.", mots: ["ln", "ln(ab)", "dérivée de ln"] },
      "ma-tle-analyse-integrale": { description: "Calculer une intégrale simple à l'aide d'une primitive, et l'interpréter comme une aire lorsque la fonction est positive.", mots: ["primitive", "intégrale", "aire"] },
      "ma-tle-analyse-suite": { description: "Conclure sur la limite d'une suite géométrique selon la raison, et reconnaître une récurrence simple.", mots: ["suite géométrique", "raison", "limite", "récurrence"] },
      "ma-tle-algebre-combinatoire": { description: "Calculer un nombre de combinaisons « k parmi n » dans une situation courte.", mots: ["combinaison", "k parmi n", "dénombrement"] },
      "ma-tle-donnees-binomiale": { description: "Reconnaître un schéma de Bernoulli et calculer une probabilité ou une espérance simples.", mots: ["Bernoulli", "loi binomiale", "espérance"] },
      "ma-tle-donnees-grands-nombres": { description: "Majorer la probabilité d'un écart à l'espérance avec l'inégalité de Bienaymé-Tchebychev et interpréter la loi des grands nombres.", mots: ["Bienaymé-Tchebychev", "concentration", "loi des grands nombres", "échantillon"] },
      "ma-tle-geo-espace": { description: "Lire une représentation paramétrique de droite et dire si deux vecteurs de l'espace sont orthogonaux.", mots: ["espace", "représentation paramétrique", "orthogonalité"] },
      "ma-tle-analyse-equadiff": { description: "Reconnaître les solutions d'une équation y' = ay ou y' = ay + b, avec une condition initiale simple.", mots: ["équation différentielle", "y' = ay", "condition initiale"] },
      "ma-cp-num-comparer": { description: "Comparer deux nombres jusqu’à 100 avec les signes <, > et =.", mots: ["plus petit", "plus grand", "<", ">"] },
      "ma-cp-num-ranger": { description: "Ranger des nombres jusqu’à 100 du plus petit au plus grand, ou du plus grand au plus petit.", mots: ["ordre croissant", "ordre décroissant"] },
      "ma-cp-num-encadrer": { description: "Trouver le nombre juste avant et le nombre juste après un nombre jusqu’à 100.", mots: ["avant", "après", "encadrer"] },
      "ma-cp-num-lettres": { description: "Passer du nombre écrit en chiffres au nombre écrit en lettres, jusqu’à 100.", mots: ["chiffres", "lettres", "soixante-dix", "quatre-vingts"] },
      "ma-cp-num-ordinaux": { description: "Utiliser les nombres ordinaux pour donner un rang dans une file ou une liste.", mots: ["premier", "dernier", "rang"] },
      "ma-cp-num-suites": { description: "Compléter une suite régulière de nombres jusqu’à 100.", mots: ["suite", "de 2 en 2", "de 10 en 10"] },
      "ma-cp-calc-tables-addition": { description: "Compléter dans les deux sens les tables d’addition jusqu’à 10 + 10 : 4 + … = 12, 5 + 3 = …", mots: ["table d’addition", "égalité à trou"] },
      "ma-cp-calc-doubles": { description: "Connaître les doubles des nombres jusqu’à 10 et les moitiés des nombres pairs jusqu’à 20.", mots: ["double", "moitié"] },
      "ma-cp-calc-plus-dix": { description: "Ajouter ou soustraire 10 à un nombre à deux chiffres.", mots: ["ajouter 10", "enlever 10", "dizaine"] },
      "ma-cp-calc-dizaines": { description: "Ajouter ou soustraire 20, 30, 40… à un nombre, avec un résultat jusqu’à 100.", mots: ["dizaines entières", "calcul mental"] },
      "ma-cp-calc-ajouter-9": { description: "Ajouter 9 à un nombre en ajoutant 10 puis en enlevant 1.", mots: ["ajouter 9", "calcul mental"] },
      "ma-cp-calc-dizaine-superieure": { description: "Trouver le complément d’un nombre à la dizaine supérieure : de 37 à 40.", mots: ["complément", "dizaine supérieure"] },
      "ma-cp-calc-posee": { description: "Poser et calculer une addition de nombres à deux chiffres, avec ou sans retenue.", mots: ["addition posée", "retenue"] },
      "ma-cp-calc-multiplication-sens": { description: "Traduire 4 fois 5 par 5 + 5 + 5 + 5 et trouver le résultat.", mots: ["fois", "addition répétée"] },
      "ma-cp-pb-deux-etapes": { description: "Résoudre un problème d’ajout et de retrait en deux étapes, avec des nombres jusqu’à 30.", mots: ["ajouter", "enlever", "deux étapes"] },
      "ma-cp-pb-multiplicatif": { description: "Trouver le total de plusieurs paquets égaux ou le nombre de paquets, avec des nombres jusqu’à 30.", mots: ["paquets", "partage", "fois"] },
      "ma-cp-mes-cm-m": { description: "Choisir le centimètre ou le mètre pour une longueur courante et savoir que 1 m vaut 100 cm.", mots: ["cm", "m", "longueur"] },
      "ma-cp-mes-monnaie": { description: "Trouver la valeur d’un ensemble de pièces et de billets, ou payer une somme.", mots: ["euro", "pièce", "billet"] },
      "ma-cp-mes-rendre": { description: "Calculer combien on rend pour un petit achat en euros entiers.", mots: ["rendre la monnaie", "achat"] },
      "ma-cp-mes-temps": { description: "Ordonner les jours et les mois, et associer une heure entière à un moment de la journée.", mots: ["jour", "semaine", "mois", "heure"] },
      "ma-cp-geo-description": { description: "Reconnaître carré, rectangle, triangle ou disque à partir du nombre de côtés et de sommets.", mots: ["côté", "sommet", "carré", "triangle"] },
      "ma-cp-geo-solides": { description: "Nommer un cube, un pavé ou une boule à partir d’un objet courant ou du nombre de faces.", mots: ["cube", "pavé", "boule", "face"] },
      "ma-cp-donnees-tableau": { description: "Compléter un tableau simple ou répondre à une question avec ses données.", mots: ["tableau", "ligne", "colonne"] },
      "ma-ce1-num-comparer": { description: "Comparer, encadrer et ranger des nombres jusqu’à 1 000 avec <, > et =.", mots: ["<", ">", "croissant", "encadrer"] },
      "ma-ce1-num-lettres": { description: "Passer de l’écriture en chiffres à l’écriture en lettres jusqu’à 1 000.", mots: ["chiffres", "lettres", "cent"] },
      "ma-ce1-num-suites": { description: "Compter de 10 en 10, de 50 en 50 ou de 100 en 100 jusqu’à 1 000.", mots: ["suite", "de 10 en 10", "de 100 en 100"] },
      "ma-ce1-num-ordinaux": { description: "Faire le lien entre un rang et le nombre d’éléments placés avant.", mots: ["rang", "avant", "après"] },
      "ma-ce1-num-fractions": { description: "Nommer et écrire une part d’un tout : 1/2, 1/3, 1/4, 1/5, 1/6, 1/8, 1/10, puis 3/4 ou 5/8.", mots: ["moitié", "tiers", "quart", "part égale"] },
      "ma-ce1-num-fractions-comparer": { description: "Comparer deux fractions de même dénominateur, ou deux fractions de numérateur 1.", mots: ["même dénominateur", "comparer"] },
      "ma-ce1-num-fractions-somme": { description: "Additionner ou soustraire deux fractions de même dénominateur, avec un résultat jusqu’à 1.", mots: ["addition", "même dénominateur"] },
      "ma-ce1-calc-tables": { description: "Compléter dans les deux sens les tables jusqu’à 10 : 4 × … = 12, 5 × 3 = …", mots: ["table", "produit", "fois"] },
      "ma-ce1-calc-dizaines-centaines": { description: "Ajouter ou soustraire un nombre entier de dizaines ou de centaines.", mots: ["dizaines entières", "centaines entières"] },
      "ma-ce1-calc-fois-dix": { description: "Multiplier par 10 un nombre inférieur à 100.", mots: ["multiplier par 10", "dizaine"] },
      "ma-ce1-calc-ajouter-9-19": { description: "Ajouter 9, 19 ou 29 en passant par la dizaine, ou soustraire 9.", mots: ["ajouter 9", "ajouter 19", "calcul mental"] },
      "ma-ce1-calc-complements": { description: "Trouver ce qui manque pour aller à la dizaine supérieure ou à 100.", mots: ["complément", "100"] },
      "ma-ce1-calc-decomposer-produit": { description: "Calculer 13 × 7 en faisant 10 × 7 puis 3 × 7.", mots: ["décomposer", "produit", "dizaines et unités"] },
      "ma-ce1-calc-commutativite": { description: "Utiliser 3 × 8 = 8 × 3 pour calculer plus facilement.", mots: ["facteurs", "ordre", "commutativité"] },
      "ma-ce1-pb-comparaison": { description: "Résoudre un problème de comparaison en une étape : combien de plus, combien de moins.", mots: ["de plus", "de moins", "écart"] },
      "ma-ce1-pb-multiplicatif": { description: "Trouver un total, une part ou un nombre de parts en une étape.", mots: ["fois", "partager", "grouper"] },
      "ma-ce1-pb-deux-etapes": { description: "Résoudre un problème en deux étapes, dont une multiplication et une addition ou une soustraction.", mots: ["deux étapes", "multiplication", "addition"] },
      "ma-ce1-mes-longueurs": { description: "Choisir l’unité et convertir entre m et cm, ou entre km et m.", mots: ["m", "cm", "km", "conversion"] },
      "ma-ce1-mes-masses": { description: "Choisir entre g et kg, comparer des masses et savoir que 1 kg = 1 000 g.", mots: ["g", "kg", "masse"] },
      "ma-ce1-mes-monnaie": { description: "Calculer une somme ou la monnaie rendue en euros et en centimes.", mots: ["euro", "centime", "rendre"] },
      "ma-ce1-mes-durees": { description: "Calculer une durée entre deux horaires donnés en heures, demi-heures ou quarts d’heure.", mots: ["heure", "minute", "quart d’heure", "durée"] },
      "ma-ce1-geo-carre-rectangle": { description: "Utiliser les angles droits et les côtés égaux pour reconnaître un carré ou un rectangle.", mots: ["angle droit", "côtés égaux", "carré", "rectangle"] },
      "ma-ce1-geo-solides": { description: "Décrire un cube, un pavé ou une pyramide avec ses faces, ses sommets et ses arêtes.", mots: ["face", "sommet", "arête", "pyramide"] },
      "ma-ce1-geo-deplacement": { description: "Lire ou compléter une suite d’instructions : avance, tourne à droite, tourne à gauche.", mots: ["avancer", "tourner", "instruction"] },
      "ma-ce1-donnees-tableau": { description: "Trouver une donnée dans un tableau à double entrée ou dans les données d’un diagramme en barres.", mots: ["tableau", "ligne", "colonne", "barres"] },
      "ma-ce2-num-comparer": { description: "Comparer, encadrer et ranger des nombres jusqu’à 10 000.", mots: ["<", ">", "encadrer", "croissant"] },
      "ma-ce2-num-relations": { description: "Utiliser les relations entre unités de numération : 1 millier = 10 centaines = 100 dizaines.", mots: ["millier", "centaine", "dizaine", "échange"] },
      "ma-ce2-num-position": { description: "Distinguer le chiffre des dizaines et le nombre de dizaines dans un nombre.", mots: ["chiffre", "nombre de dizaines", "position"] },
      "ma-ce2-num-suites": { description: "Poursuivre une suite régulière de nombres et trouver un nombre manquant.", mots: ["suite", "règle", "nombre manquant"] },
      "ma-ce2-num-fractions-comparer": { description: "Comparer des fractions de même dénominateur, de même numérateur, ou dont un dénominateur est multiple de l’autre.", mots: ["dénominateur", "numérateur", "comparer"] },
      "ma-ce2-num-fractions-egales": { description: "Reconnaître des fractions égales simples : 1/2 = 2/4 = 5/10.", mots: ["fractions égales", "moitié", "dixième"] },
      "ma-ce2-num-fractions-somme": { description: "Additionner ou soustraire des fractions de même dénominateur ou de dénominateurs multiples, dans des cas simples.", mots: ["addition", "soustraction", "dénominateur"] },
      "ma-ce2-calc-posees": { description: "Poser et calculer des additions et des soustractions de nombres jusqu’à 10 000.", mots: ["retenue", "addition posée", "soustraction posée"] },
      "ma-ce2-calc-fois-dix-cent": { description: "Multiplier un nombre entier par 10 ou par 100.", mots: ["× 10", "× 100", "position des chiffres"] },
      "ma-ce2-calc-fois-quatre-huit": { description: "Multiplier par 4 ou par 8 en doublant deux ou trois fois.", mots: ["double", "× 4", "× 8"] },
      "ma-ce2-calc-fois-dizaines": { description: "Calculer 7 × 40 à partir de 7 × 4.", mots: ["dizaines entières", "table"] },
      "ma-ce2-calc-decomposer-produit": { description: "Calculer 23 × 7 en faisant 20 × 7 puis 3 × 7.", mots: ["décomposer", "distributivité"] },
      "ma-ce2-calc-division": { description: "Utiliser le signe ÷ et les tables pour trouver un quotient.", mots: ["÷", "quotient", "table"] },
      "ma-ce2-calc-vocabulaire": { description: "Utiliser les mots facteur, produit et multiple à propos d’une multiplication.", mots: ["facteur", "produit", "multiple"] },
      "ma-ce2-calc-ajouter-soustraire": { description: "Ajouter ou soustraire un nombre proche d’une dizaine en passant par la dizaine.", mots: ["calcul mental", "dizaine", "ajouter 19"] },
      "ma-ce2-pb-comparaison": { description: "Résoudre un problème de comparaison avec « fois plus » ou « fois moins ».", mots: ["fois plus", "fois moins"] },
      "ma-ce2-pb-etapes": { description: "Résoudre un problème qui mêle addition, soustraction et multiplication.", mots: ["étapes", "choisir l’opération"] },
      "ma-ce2-pb-partage": { description: "Trouver la valeur d’une part ou le nombre de parts.", mots: ["partage", "groupement", "division"] },
      "ma-ce2-pb-combinaisons": { description: "Compter toutes les combinaisons possibles : 3 pulls et 4 pantalons.", mots: ["combinaison", "tableau", "produit"] },
      "ma-ce2-mes-perimetre": { description: "Calculer le périmètre d’un polygone dont on connaît les côtés.", mots: ["périmètre", "côté", "somme"] },
      "ma-ce2-mes-contenances": { description: "Comparer des contenances et convertir entre L, dL et cL.", mots: ["litre", "dL", "cL", "contenance"] },
      "ma-ce2-mes-tonne": { description: "Choisir l’unité de masse et convertir entre g, kg et t.", mots: ["g", "kg", "t"] },
      "ma-ce2-mes-monnaie": { description: "Calculer un total ou une monnaie rendue avec des prix écrits avec une virgule.", mots: ["euro", "centime", "virgule"] },
      "ma-ce2-mes-heure": { description: "Dire l’heure du matin et de l’après-midi, et passer de « moins le quart » à l’écriture en heures et minutes.", mots: ["heure", "minute", "et quart", "moins le quart"] },
      "ma-ce2-mes-durees": { description: "Calculer une durée, une heure de début ou de fin dans une même journée.", mots: ["durée", "début", "fin"] },
      "ma-ce2-geo-figures": { description: "Reconnaître une figure à partir de ses côtés et de ses angles droits.", mots: ["losange", "triangle rectangle", "angle droit", "côtés égaux"] },
      "ma-ce2-geo-solides": { description: "Donner le nombre et la nature des faces d’un cube, d’un pavé ou d’une pyramide.", mots: ["cube", "pavé", "pyramide", "face", "arête"] },
      "ma-cm1-num-comparer": { description: "Comparer, ranger et encadrer des nombres entiers jusqu’à 999 999.", mots: ["encadrer", "ranger", "millier"] },
      "ma-cm1-num-position": { description: "Donner la valeur d’un chiffre ou le nombre de centaines, de milliers dans un nombre jusqu’à 999 999.", mots: ["position", "nombre de centaines", "dizaine de mille"] },
      "ma-cm1-num-multiples": { description: "Reconnaître les multiples de 2, 5 et 10, et dire si un nombre est multiple ou diviseur d’un autre.", mots: ["multiple", "diviseur", "pair"] },
      "ma-cm1-num-fractions-entier": { description: "Écrire une fraction supérieure à 1 comme un entier plus une fraction, et l’encadrer par deux entiers.", mots: ["fraction", "entier", "encadrer"] },
      "ma-cm1-num-fractions-comparer": { description: "Comparer deux fractions simples, ou une fraction et 1.", mots: ["comparer", "dénominateur", "numérateur"] },
      "ma-cm1-num-fractions-somme": { description: "Additionner ou soustraire deux fractions de même dénominateur ou de dénominateurs multiples.", mots: ["addition", "soustraction", "même dénominateur"] },
      "ma-cm1-num-fraction-quantite": { description: "Calculer la moitié, le tiers, les trois quarts d’une quantité.", mots: ["fraction d’une quantité", "trois quarts"] },
      "ma-cm1-num-decimaux-comparer": { description: "Comparer, ranger et encadrer des décimaux qui ont au plus deux chiffres après la virgule.", mots: ["dixième", "centième", "comparer"] },
      "ma-cm1-num-decimaux-decomposer": { description: "Décomposer un nombre décimal et donner la valeur de chaque chiffre.", mots: ["unité", "dixième", "centième", "décomposer"] },
      "ma-cm1-num-arrondi": { description: "Donner la partie entière d’un nombre décimal et son arrondi à l’entier.", mots: ["partie entière", "arrondi"] },
      "ma-cm1-calc-tables": { description: "Utiliser les tables de 2 à 9 dans les deux sens : 7 × 8 = 56, dans 56 combien de fois 8 ?", mots: ["table", "produit", "quotient"] },
      "ma-cm1-calc-dix-cent-mille": { description: "Multiplier un nombre entier par 10, 100 ou 1 000, et un décimal par 10.", mots: ["× 10", "× 100", "× 1 000"] },
      "ma-cm1-calc-mental": { description: "Ajouter ou soustraire 8, 9, 18, 19, 28, 29, et multiplier par 4, par 5 ou par 8.", mots: ["calcul mental", "multiplier par 5", "ajouter 19"] },
      "ma-cm1-calc-distributivite": { description: "Calculer 12 × 15 en faisant 10 × 15 et 2 × 15.", mots: ["distributivité", "décomposer"] },
      "ma-cm1-calc-parentheses": { description: "Effectuer un calcul qui contient des parenthèses.", mots: ["parenthèses", "ordre des calculs"] },
      "ma-cm1-calc-estimer": { description: "Choisir ou donner un ordre de grandeur du résultat d’une opération.", mots: ["ordre de grandeur", "estimer"] },
      "ma-cm1-algebre-trous": { description: "Trouver le nombre manquant dans une égalité : 25 + … = 60, 7 × … = 42.", mots: ["égalité", "nombre manquant"] },
      "ma-cm1-algebre-inconnu": { description: "Trouver la valeur d’un symbole ou d’une lettre dans une situation simple.", mots: ["inconnue", "symbole"] },
      "ma-cm1-algebre-suites": { description: "Trouver la règle d’une suite et la poursuivre.", mots: ["suite", "règle", "motif"] },
      "ma-cm1-algebre-programme": { description: "Appliquer une suite d’opérations à un nombre de départ.", mots: ["programme de calcul", "nombre de départ"] },
      "ma-cm1-pb-comparaison": { description: "Résoudre un problème avec « de plus », « de moins », « fois plus » ou « fois moins ».", mots: ["de plus", "fois plus", "fois moins"] },
      "ma-cm1-pb-proportionnalite": { description: "Trouver un prix ou une quantité en doublant, en additionnant ou en passant par un.", mots: ["proportionnel", "prix", "recette"] },
      "ma-cm1-pb-denombrement": { description: "Compter toutes les possibilités avec une liste organisée, un arbre ou un tableau.", mots: ["possibilités", "arbre", "tableau"] },
      "ma-cm1-mes-longueurs": { description: "Choisir l’unité et convertir des longueurs du millimètre au kilomètre.", mots: ["mm", "cm", "dm", "m", "km"] },
      "ma-cm1-mes-masses-contenances": { description: "Choisir l’unité et convertir des masses (mg, g, kg, t) et des contenances (mL, cL, dL, L, hL).", mots: ["g", "kg", "t", "L", "cL", "mL"] },
      "ma-cm1-mes-durees": { description: "Calculer une durée ou un horaire en heures et minutes.", mots: ["durée", "horaire", "minute"] },
      "ma-cm1-geo-vocabulaire": { description: "Utiliser les mots point, segment, droite, milieu, côté, sommet, diagonale et angle droit.", mots: ["segment", "droite", "milieu", "diagonale"] },
      "ma-cm1-geo-quadrilateres": { description: "Reconnaître un quadrilatère particulier à partir de ses côtés et de ses angles.", mots: ["quadrilatère", "losange", "côtés parallèles"] },
      "ma-cm1-geo-cercle": { description: "Utiliser centre, rayon et diamètre, et savoir que tous les points du cercle sont à la même distance du centre.", mots: ["centre", "rayon", "diamètre", "distance"] },
      "ma-cm1-geo-angles": { description: "Comparer un angle à un angle droit et utiliser les mots aigu, droit, obtus.", mots: ["aigu", "obtus", "angle droit"] },
      "ma-cm1-geo-solides": { description: "Décrire un cube, un pavé, une pyramide ou un prisme droit par ses faces, ses arêtes et ses sommets.", mots: ["prisme droit", "pyramide", "face", "arête"] },
      "ma-cm1-donnees-tableau": { description: "Utiliser les données d’un tableau à double entrée pour répondre à des questions.", mots: ["tableau", "données"] },
      "ma-cm1-donnees-hasard": { description: "Utiliser le vocabulaire du hasard et comparer les chances de deux résultats.", mots: ["impossible", "certain", "probable", "une chance sur deux"] },
      "ma-cm1-algo-deplacement": { description: "Lire, compléter ou corriger une suite d’instructions qui décrit un déplacement.", mots: ["instruction", "avancer", "tourner"] },
      "ma-cm2-num-comparer": { description: "Comparer, encadrer et ranger des nombres entiers jusqu’à 999 999 999.", mots: ["million", "encadrer", "ranger"] },
      "ma-cm2-num-multiples-communs": { description: "Trouver les diviseurs d’un nombre, des diviseurs communs ou des multiples communs à deux petits nombres.", mots: ["diviseur commun", "multiple commun"] },
      "ma-cm2-num-fractions-entier": { description: "Écrire une fraction comme un entier plus une fraction, et l’encadrer entre deux entiers.", mots: ["nombre mixte", "encadrer"] },
      "ma-cm2-num-fractions-somme": { description: "Additionner ou soustraire deux fractions dont un dénominateur est multiple de l’autre.", mots: ["addition", "soustraction", "dénominateur commun"] },
      "ma-cm2-num-fractions-produit": { description: "Calculer le produit d’un nombre entier et d’une fraction.", mots: ["produit", "fraction", "entier"] },
      "ma-cm2-num-fraction-quantite": { description: "Calculer deux tiers de 12 € ou trois quarts de 100 m.", mots: ["fraction d’une quantité", "opérateur"] },
      "ma-cm2-num-decimaux-comparer": { description: "Comparer, ranger et intercaler des nombres décimaux jusqu’aux millièmes.", mots: ["millième", "intercaler", "comparer"] },
      "ma-cm2-num-ecritures": { description: "Passer d’une fraction décimale à une écriture à virgule, et inversement.", mots: ["dixième", "centième", "millième"] },
      "ma-cm2-num-fractions-usuelles": { description: "Connaître 1/2 = 0,5, 1/4 = 0,25, 3/4 = 0,75, 1/5 = 0,2 et 1/10 = 0,1.", mots: ["0,5", "0,25", "0,75"] },
      "ma-cm2-num-arrondi": { description: "Donner la partie entière et l’arrondi à l’entier d’un nombre décimal.", mots: ["partie entière", "arrondi"] },
      "ma-cm2-calc-mental-decimaux": { description: "Ajouter, doubler ou prendre la moitié de nombres décimaux simples, et multiplier par 5 ou par 50.", mots: ["double", "moitié", "calcul mental"] },
      "ma-cm2-calc-mult-decimal": { description: "Poser et calculer la multiplication d’un nombre décimal par un nombre entier.", mots: ["multiplication posée", "virgule"] },
      "ma-cm2-calc-division-decimale": { description: "Poser et calculer une division par un nombre à un chiffre, avec un quotient décimal.", mots: ["division", "quotient décimal"] },
      "ma-cm2-calc-parentheses": { description: "Effectuer un calcul qui contient une ou deux paires de parenthèses.", mots: ["parenthèses", "ordre des calculs"] },
      "ma-cm2-calc-distributivite": { description: "Utiliser 99 × 12 = 100 × 12 − 12 ou 25 × 14 = 25 × 10 + 25 × 4.", mots: ["distributivité", "calcul astucieux"] },
      "ma-cm2-calc-estimer": { description: "Estimer un résultat pour vérifier s’il est vraisemblable.", mots: ["ordre de grandeur", "vraisemblable"] },
      "ma-cm2-algebre-trous": { description: "Trouver le nombre manquant dans une égalité, avec des entiers ou des décimaux.", mots: ["nombre manquant", "opération inverse"] },
      "ma-cm2-algebre-problemes": { description: "Trouver deux nombres inconnus à partir de deux informations, avec un schéma en barres ou des essais.", mots: ["inconnue", "schéma en barres"] },
      "ma-cm2-algebre-suites": { description: "Trouver la règle d’une suite et le nombre d’éléments à une étape donnée.", mots: ["suite", "étape", "règle"] },
      "ma-cm2-algebre-programme": { description: "Exécuter ou écrire un programme de calcul.", mots: ["programme de calcul", "étape"] },
      "ma-cm2-pb-etapes": { description: "Résoudre un problème qui demande plusieurs opérations avec des entiers ou des décimaux.", mots: ["étapes", "opérations"] },
      "ma-cm2-pb-comparaison": { description: "Résoudre un problème avec « fois plus » ou « fois moins » en trouvant la bonne opération.", mots: ["fois plus", "fois moins"] },
      "ma-cm2-pb-denombrement": { description: "Compter toutes les possibilités ou trouver la meilleure solution.", mots: ["possibilités", "meilleur choix"] },
      "ma-cm2-mes-conversions-aires": { description: "Convertir entre cm², dm² et m².", mots: ["cm²", "dm²", "m²"] },
      "ma-cm2-mes-aire-perimetre": { description: "Choisir et calculer l’aire ou le périmètre d’un carré ou d’un rectangle selon la question.", mots: ["aire", "périmètre"] },
      "ma-cm2-mes-durees": { description: "Calculer des durées et des horaires en heures, minutes et secondes.", mots: ["durée", "seconde", "minute", "heure"] },
      "ma-cm2-geo-figures": { description: "Reconnaître triangles particuliers, carré, rectangle, losange et trapèze à partir de leurs propriétés.", mots: ["trapèze", "losange", "isocèle", "équilatéral"] },
      "ma-cm2-geo-polygones": { description: "Nommer un polygone d’après son nombre de côtés et utiliser le mot diagonale.", mots: ["pentagone", "hexagone", "polygone", "diagonale"] },
      "ma-cm2-geo-droites": { description: "Utiliser la relation entre droites perpendiculaires et parallèles et les notations ⊥ et //.", mots: ["perpendiculaire", "parallèle", "⊥", "//"] },
      "ma-cm2-geo-programme": { description: "Remettre dans l’ordre ou compléter les étapes d’un programme de construction.", mots: ["programme de construction", "étape", "notation"] },
      "ma-cm2-geo-angles": { description: "Comparer des angles, utiliser aigu, droit, obtus, et savoir qu’un angle droit mesure 90°.", mots: ["90°", "aigu", "obtus"] },
      "ma-cm2-donnees-tableaux": { description: "Répondre à des questions à partir des données d’un tableau ou d’un diagramme décrit.", mots: ["tableau", "diagramme en barres", "diagramme circulaire"] },
      "ma-cm2-donnees-probabilites": { description: "Exprimer une probabilité sous la forme « 2 chances sur 6 » et comparer deux probabilités.", mots: ["chances sur", "équiprobable", "issue"] },
      "ma-cm2-algo-instructions": { description: "Lire, compléter ou corriger une suite d’instructions, y compris avec une répétition.", mots: ["instruction", "répéter", "erreur"] },
      "ma-6e-num-position": { description: "Donner la valeur d’un chiffre selon son rang et utiliser les liens entre dizaine, unité, dixième, centième et millième.", mots: ["rang", "dixième", "centième", "millième"] },
      "ma-6e-num-grands-nombres": { description: "Lire, écrire et comparer de grands nombres entiers, jusqu’aux milliards.", mots: ["million", "milliard"] },
      "ma-6e-num-ecritures": { description: "Associer écriture à virgule, fraction, nombre mixte et pourcentage.", mots: ["écriture décimale", "nombre mixte", "pourcentage"] },
      "ma-6e-num-encadrer": { description: "Encadrer un nombre décimal ou intercaler un nombre entre deux décimaux.", mots: ["encadrer", "intercaler"] },
      "ma-6e-num-quotient": { description: "Savoir que a/b est le nombre qui, multiplié par b, donne a, et compléter 3 × … = 7.", mots: ["quotient", "numérateur", "dénominateur"] },
      "ma-6e-num-fractions-egales": { description: "Compléter et reconnaître des égalités de fractions.", mots: ["fractions égales", "multiplier", "diviser"] },
      "ma-6e-num-fractions-comparer": { description: "Comparer, encadrer et ranger des fractions et des nombres mixtes.", mots: ["comparer", "dénominateur commun", "nombre mixte"] },
      "ma-6e-calc-fraction-nombre": { description: "Calculer le produit d’une fraction et d’un entier, et appliquer une fraction à un nombre.", mots: ["fraction", "produit", "fraction d’un nombre"] },
      "ma-6e-calc-somme-decimaux": { description: "Calculer une somme ou une différence de nombres décimaux, posée ou en ligne.", mots: ["somme", "différence", "virgule"] },
      "ma-6e-calc-produit-decimaux": { description: "Calculer le produit de deux décimaux et placer la virgule avec un ordre de grandeur.", mots: ["produit", "virgule", "ordre de grandeur"] },
      "ma-6e-calc-dixieme": { description: "Multiplier par 0,1, 0,01 ou 0,001, et faire le lien avec la division par 10, 100 ou 1 000.", mots: ["0,1", "0,01", "diviser par 10"] },
      "ma-6e-calc-division-decimale": { description: "Diviser un nombre décimal par un nombre entier inférieur à 10.", mots: ["division décimale", "quotient"] },
      "ma-6e-calc-division-euclidienne": { description: "Calculer le quotient et le reste d’une division par un entier inférieur à 100, et vérifier le résultat.", mots: ["quotient", "reste", "dividende", "diviseur"] },
      "ma-6e-calc-ordre-grandeur": { description: "Choisir un ordre de grandeur pour vérifier un résultat.", mots: ["ordre de grandeur", "vraisemblable"] },
      "ma-6e-pb-operations": { description: "Résoudre un problème avec des multiplications ou des divisions de nombres décimaux.", mots: ["problème", "prix", "mesure"] },
      "ma-6e-pb-fractions": { description: "Résoudre un problème qui demande une somme de fractions ou une fraction d’une quantité.", mots: ["fraction", "part", "reste"] },
      "ma-6e-pb-proportionnalite": { description: "Reconnaître une situation proportionnelle et la résoudre par linéarité ou par retour à l’unité.", mots: ["linéarité", "retour à l’unité", "tableau"] },
      "ma-6e-pb-echelles": { description: "Calculer une distance réelle ou une distance sur un plan à partir d’une échelle simple.", mots: ["échelle", "plan", "distance"] },
      "ma-6e-calc-pourcentages": { description: "Appliquer 10 %, 25 %, 50 % ou un autre pourcentage à un nombre, et exprimer une proportion en pourcentage.", mots: ["%", "proportion", "moitié", "quart"] },
      "ma-6e-algebre-inconnues": { description: "Trouver un nombre inconnu avec un schéma en barres ou une égalité à trous.", mots: ["inconnue", "schéma en barres"] },
      "ma-6e-algebre-motifs": { description: "Repérer la régularité d’une suite de motifs et prévoir une étape plus lointaine.", mots: ["motif", "régularité", "étape"] },
      "ma-6e-mes-perimetre-disque": { description: "Calculer la longueur d’un cercle avec π × diamètre, pour une valeur de π donnée.", mots: ["π", "diamètre", "rayon"] },
      "ma-6e-mes-conversions": { description: "Convertir des unités d’aire et des durées entre jours, heures, minutes et secondes.", mots: ["m²", "cm²", "heure", "minute"] },
      "ma-6e-geo-cercle": { description: "Utiliser les définitions du cercle, du disque, du rayon, du diamètre et de la corde.", mots: ["cercle", "disque", "corde", "ensemble de points"] },
      "ma-6e-geo-mediatrice": { description: "Connaître la définition de la médiatrice et sa propriété d’équidistance.", mots: ["médiatrice", "milieu", "équidistant"] },
      "ma-6e-geo-vocabulaire-angles": { description: "Utiliser aigu, obtus, plat, opposés par le sommet, adjacents, supplémentaires et bissectrice.", mots: ["supplémentaires", "adjacents", "bissectrice"] },
      "ma-6e-geo-somme-angles": { description: "Calculer un angle d’un triangle avec la somme de 180°, y compris dans un triangle isocèle ou rectangle.", mots: ["180°", "isocèle", "équilatéral", "rectangle"] },
      "ma-6e-geo-symetrie-proprietes": { description: "Savoir que la symétrie axiale conserve les longueurs, les angles et l’alignement, et utiliser la médiatrice.", mots: ["axe", "symétrique", "conserver"] },
      "ma-6e-donnees-tableau": { description: "Construire, compléter ou filtrer un tableau selon un critère.", mots: ["tableau", "critère", "effectif"] },
      "ma-6e-donnees-probabilites": { description: "Calculer une probabilité entre 0 et 1 dans une situation d’équiprobabilité.", mots: ["probabilité", "équiprobabilité", "issue"] },
      "ma-5e-calc-vocabulaire": { description: "Nommer un calcul, ses termes ou ses facteurs, et traduire une phrase par une expression.", mots: ["terme", "facteur", "somme", "produit"] },
      "ma-5e-calc-diviser-decimal": { description: "Diviser par un nombre décimal en se ramenant à un diviseur entier.", mots: ["division", "diviseur entier"] },
      "ma-5e-calc-distributivite": { description: "Utiliser k × (a + b) = k × a + k × b pour calculer mentalement.", mots: ["distributivité", "calcul mental"] },
      "ma-5e-calc-multiples": { description: "Trouver des multiples et des diviseurs, et écrire un nombre comme un produit.", mots: ["multiple", "diviseur"] },
      "ma-5e-calc-relatifs-somme": { description: "Calculer une somme ou une différence de nombres décimaux relatifs.", mots: ["somme", "opposé", "soustraire"] },
      "ma-5e-calc-relatifs-enchainer": { description: "Simplifier l’écriture et calculer une suite d’additions et de soustractions de relatifs.", mots: ["simplifier", "parenthèses", "relatif"] },
      "ma-5e-calc-fractions-difference": { description: "Soustraire deux fractions de dénominateurs différents.", mots: ["dénominateur commun", "soustraction"] },
      "ma-5e-calc-carres-cubes": { description: "Calculer un carré ou un cube et connaître les carrés des entiers de 0 à 12.", mots: ["carré", "cube", "exposant"] },
      "ma-5e-num-relatifs-comparer": { description: "Comparer et ranger des nombres relatifs, y compris décimaux.", mots: ["positif", "négatif", "ordre"] },
      "ma-5e-num-relatifs-vocabulaire": { description: "Donner l’opposé et la valeur absolue d’un nombre relatif.", mots: ["opposé", "valeur absolue", "distance à zéro"] },
      "ma-5e-num-fractions-comparer": { description: "Comparer deux fractions en les mettant au même dénominateur.", mots: ["même dénominateur", "comparer"] },
      "ma-5e-algebre-substituer": { description: "Calculer la valeur d’une expression littérale pour une valeur de la lettre.", mots: ["expression littérale", "remplacer", "substitution"] },
      "ma-5e-algebre-formules": { description: "Écrire une expression pour le double, le triple, le carré, un périmètre ou une aire.", mots: ["formule", "double", "carré"] },
      "ma-5e-algebre-reduire": { description: "Réduire une expression comme 3x + 5 + 2x.", mots: ["réduire", "termes en x"] },
      "ma-5e-algebre-developper": { description: "Développer ou factoriser une expression simple avec la distributivité.", mots: ["développer", "factoriser", "facteur commun"] },
      "ma-5e-algebre-tester": { description: "Dire si une égalité est vraie pour une valeur donnée de la lettre.", mots: ["tester", "égalité", "membre"] },
      "ma-5e-algebre-equations": { description: "Trouver l’inconnue avec l’opération inverse.", mots: ["équation", "inconnue", "opération inverse"] },
      "ma-5e-pb-relatifs": { description: "Résoudre un problème de température, d’altitude ou de dates avec des nombres relatifs.", mots: ["température", "altitude", "écart"] },
      "ma-5e-pb-fractions": { description: "Résoudre un problème avec des sommes et des différences de fractions.", mots: ["fraction", "reste", "part"] },
      "ma-5e-pb-proportionnalite": { description: "Utiliser un coefficient de proportionnalité : prix unitaire, vitesse moyenne, échelle.", mots: ["coefficient", "vitesse", "prix unitaire"] },
      "ma-5e-analyse-formule": { description: "Compléter ou lire un tableau de valeurs à partir d’une formule.", mots: ["en fonction de", "tableau de valeurs", "formule"] },
      "ma-5e-mes-volumes": { description: "Calculer le volume d’un pavé droit, d’un prisme droit ou d’un cylindre.", mots: ["aire de base", "hauteur", "volume"] },
      "ma-5e-mes-conversions": { description: "Convertir des volumes et des contenances : 1 L = 1 dm³, 1 m³ = 1 000 L.", mots: ["dm³", "litre", "m³"] },
      "ma-5e-mes-aire-triangle": { description: "Calculer l’aire d’un triangle avec la base et la hauteur.", mots: ["base", "hauteur", "aire"] },
      "ma-5e-geo-droites-remarquables": { description: "Définir et distinguer les droites remarquables d’un triangle.", mots: ["médiatrice", "hauteur", "médiane", "cercle circonscrit"] },
      "ma-5e-geo-parallelogrammes": { description: "Utiliser les propriétés des côtés, des angles et des diagonales d’un parallélogramme.", mots: ["diagonales", "milieu", "côtés opposés"] },
      "ma-5e-geo-parallelogrammes-particuliers": { description: "Donner la nature d’un quadrilatère à partir de ses diagonales ou de ses côtés.", mots: ["rectangle", "losange", "carré", "diagonales"] },
      "ma-5e-geo-symetrie-centrale": { description: "Connaître la symétrie centrale (demi-tour) et ce qu’elle conserve.", mots: ["demi-tour", "centre", "conserver"] },
      "ma-5e-geo-reperage": { description: "Lire ou donner l’abscisse et l’ordonnée d’un point.", mots: ["abscisse", "ordonnée", "coordonnées"] },
      "ma-5e-donnees-probabilites": { description: "Utiliser expérience aléatoire, issue et évènement, et calculer une probabilité.", mots: ["issue", "évènement", "probabilité"] },
      "ma-5e-algo-expression": { description: "Identifier les entrées et les sorties d’un programme par blocs et prévoir son résultat.", mots: ["entrée", "sortie", "instruction"] },
      "ma-4e-num-puissances-definition": { description: "Écrire un produit répété sous forme de puissance et calculer une puissance d’exposant positif.", mots: ["exposant", "puissance", "produit"] },
      "ma-4e-num-prefixes": { description: "Associer kilo, méga, giga, milli, micro et nano à une puissance de 10.", mots: ["kilo", "méga", "milli", "nano"] },
      "ma-4e-num-racine-carree": { description: "Donner la racine carrée d’un carré parfait jusqu’à 144 et encadrer une racine par deux entiers.", mots: ["racine carrée", "carré parfait", "encadrer"] },
      "ma-4e-num-fractions-egales": { description: "Simplifier une fraction et reconnaître deux fractions égales avec le produit en croix.", mots: ["simplifier", "produit en croix"] },
      "ma-4e-num-premiers": { description: "Reconnaître les nombres premiers jusqu’à 30 et décomposer un petit nombre en facteurs premiers.", mots: ["nombre premier", "décomposition"] },
      "ma-4e-calc-fractions-produit": { description: "Calculer un produit de fractions et une fraction d’une fraction.", mots: ["numérateurs", "dénominateurs", "simplifier"] },
      "ma-4e-calc-fractions-quotient": { description: "Donner l’inverse d’un nombre et diviser par une fraction en multipliant par son inverse.", mots: ["inverse", "diviser", "fraction"] },
      "ma-4e-calc-fractions-priorites": { description: "Calculer une expression avec plusieurs opérations sur des fractions, en respectant les priorités.", mots: ["priorité", "fraction"] },
      "ma-4e-calc-fractions-somme": { description: "Additionner ou soustraire des fractions de dénominateurs quelconques, positives ou négatives.", mots: ["dénominateur commun", "relatif"] },
      "ma-4e-algebre-substituer": { description: "Calculer une expression littérale pour une valeur positive ou négative de la lettre.", mots: ["substitution", "expression"] },
      "ma-4e-algebre-programme": { description: "Traduire un programme de calcul par une expression et retrouver le nombre de départ.", mots: ["programme de calcul", "expression", "remonter"] },
      "ma-4e-algebre-preuve": { description: "Prouver une propriété des nombres ou donner un contre-exemple.", mots: ["démontrer", "pair", "contre-exemple"] },
      "ma-4e-algebre-mise-en-equation": { description: "Choisir l’inconnue, écrire l’équation et interpréter la solution.", mots: ["inconnue", "équation", "solution"] },
      "ma-4e-pb-ratio": { description: "Partager une quantité en deux ou trois parts selon un ratio.", mots: ["ratio", "partage", "parts"] },
      "ma-4e-pb-vitesse": { description: "Calculer une vitesse moyenne, une distance ou une durée, et changer d’unité.", mots: ["km/h", "vitesse moyenne", "durée"] },
      "ma-4e-calc-quatrieme": { description: "Calculer un nombre manquant dans un tableau de proportionnalité.", mots: ["produit en croix", "coefficient", "tableau"] },
      "ma-4e-calc-pourcentages": { description: "Appliquer ou trouver un pourcentage, une augmentation ou une réduction.", mots: ["%", "augmentation", "réduction"] },
      "ma-4e-analyse-dependance": { description: "Exprimer une grandeur en fonction d’une autre par une formule ou un tableau de valeurs.", mots: ["en fonction de", "formule", "tableau"] },
      "ma-4e-geo-reciproque-pythagore": { description: "Utiliser la réciproque ou la contraposée du théorème de Pythagore.", mots: ["réciproque", "contraposée", "hypoténuse"] },
      "ma-4e-geo-milieux": { description: "Calculer une longueur dans un triangle coupé par une parallèle à un côté.", mots: ["parallèle", "proportionnel", "triangle"] },
      "ma-4e-geo-triangles-egaux": { description: "Reconnaître deux triangles égaux ou semblables à partir de leurs côtés ou de leurs angles.", mots: ["égaux", "semblables", "angles"] },
      "ma-4e-geo-inegalite": { description: "Dire si on peut construire un triangle avec trois longueurs données.", mots: ["inégalité triangulaire", "longueur"] },
      "ma-4e-geo-transformations": { description: "Reconnaître une transformation et dire ce qu’elle conserve.", mots: ["symétrie", "translation", "rotation", "conserver"] },
      "ma-4e-mes-volumes": { description: "Calculer le volume d’une pyramide ou d’un cône.", mots: ["aire de base", "hauteur", "un tiers"] },
      "ma-4e-mes-conversions": { description: "Convertir des aires, des volumes et des contenances.", mots: ["m²", "m³", "litre"] },
      "ma-4e-donnees-mediane": { description: "Déterminer la médiane et l’étendue d’une petite série et les interpréter.", mots: ["médiane", "étendue", "série"] },
      "ma-4e-donnees-frequences": { description: "Calculer un effectif ou une fréquence en fraction, en décimal ou en pourcentage.", mots: ["effectif", "fréquence", "pourcentage"] },
      "ma-4e-donnees-probabilites": { description: "Calculer la probabilité d’un évènement et celle de l’évènement contraire.", mots: ["évènement contraire", "issue", "probabilité"] },
      "ma-4e-algo-condition": { description: "Prévoir ou corriger un programme par blocs qui contient si… alors… sinon.", mots: ["si", "alors", "sinon", "condition"] },
      "ma-3e-num-diviseurs": { description: "Utiliser diviseurs, multiples et critères de divisibilité pour résoudre un problème de partage ou de rencontre.", mots: ["diviseur commun", "multiple commun", "engrenage"] },
      "ma-3e-num-notation-scientifique": { description: "Écrire un nombre en notation scientifique et comparer des ordres de grandeur.", mots: ["notation scientifique", "ordre de grandeur", "10ⁿ"] },
      "ma-3e-num-ecritures": { description: "Passer d’une écriture décimale à une fraction, un pourcentage ou une notation scientifique.", mots: ["fraction", "décimal", "pourcentage"] },
      "ma-3e-calc-fractions": { description: "Calculer et donner un résultat sous forme de fraction irréductible.", mots: ["irréductible", "priorité", "inverse"] },
      "ma-3e-calc-racine": { description: "Calculer ou encadrer une racine carrée et donner une valeur arrondie.", mots: ["racine carrée", "arrondi", "valeur exacte"] },
      "ma-3e-algebre-double-distributivite": { description: "Développer et réduire une expression comme (x + 3)(2x − 1).", mots: ["développer", "réduire", "double distributivité"] },
      "ma-3e-algebre-factoriser": { description: "Factoriser avec un facteur commun ou avec a² − b².", mots: ["facteur commun", "différence de deux carrés"] },
      "ma-3e-algebre-equation-premier-degre": { description: "Résoudre une équation du type ax + b = cx + d.", mots: ["équation", "solution", "membre"] },
      "ma-3e-algebre-x2": { description: "Résoudre une équation du type x² = a.", mots: ["x² = a", "deux solutions", "racine carrée"] },
      "ma-3e-algebre-mise-en-equation": { description: "Traduire un problème par une équation, la résoudre et conclure.", mots: ["inconnue", "équation", "conclure"] },
      "ma-3e-algebre-preuve": { description: "Prouver ou réfuter une affirmation sur des nombres ou un programme de calcul.", mots: ["démontrer", "contre-exemple", "programme de calcul"] },
      "ma-3e-analyse-image-antecedent": { description: "Calculer une image ou un antécédent à partir d’une formule ou d’un tableau.", mots: ["image", "antécédent", "f(x)"] },
      "ma-3e-analyse-lineaire": { description: "Associer une situation de proportionnalité ou un pourcentage d’évolution à une fonction linéaire.", mots: ["f(x) = ax", "coefficient", "proportionnalité"] },
      "ma-3e-analyse-affine": { description: "Reconnaître une fonction affine, son coefficient directeur et son ordonnée à l’origine.", mots: ["f(x) = ax + b", "coefficient directeur", "ordonnée à l’origine"] },
      "ma-3e-pb-pourcentages": { description: "Calculer une hausse, une baisse ou un taux avec un coefficient multiplicateur.", mots: ["coefficient multiplicateur", "hausse", "baisse"] },
      "ma-3e-pb-ratio-echelle": { description: "Résoudre un problème de partage selon un ratio, d’échelle ou de recette.", mots: ["ratio", "échelle", "partage"] },
      "ma-3e-pb-grandeurs": { description: "Calculer avec une grandeur quotient et changer d’unité.", mots: ["km/h", "m/s", "débit", "masse volumique"] },
      "ma-3e-geo-pythagore": { description: "Calculer une longueur dans un triangle rectangle ou prouver qu’un triangle est rectangle.", mots: ["hypoténuse", "réciproque"] },
      "ma-3e-geo-reciproque-thales": { description: "Prouver que deux droites sont parallèles ou non en comparant des rapports.", mots: ["réciproque", "rapports égaux", "parallèles"] },
      "ma-3e-geo-angle-trigonometrie": { description: "Calculer la mesure d’un angle aigu avec cosinus, sinus ou tangente.", mots: ["cosinus", "sinus", "tangente", "arrondi"] },
      "ma-3e-geo-triangles-semblables": { description: "Reconnaître des triangles semblables et calculer une longueur.", mots: ["semblables", "rapport", "angles égaux"] },
      "ma-3e-geo-transformations": { description: "Reconnaître symétrie, translation, rotation et homothétie, et leurs effets.", mots: ["homothétie", "rotation", "translation"] },
      "ma-3e-geo-sphere-terre": { description: "Utiliser la latitude et la longitude pour repérer un lieu.", mots: ["latitude", "longitude", "équateur"] },
      "ma-3e-mes-agrandissement": { description: "Calculer une longueur, une aire ou un volume après un agrandissement de rapport k.", mots: ["k", "k²", "k³"] },
      "ma-3e-mes-volumes": { description: "Calculer le volume d’un prisme, d’un cylindre, d’une pyramide, d’un cône ou d’une boule.", mots: ["volume", "formule", "cm³"] },
      "ma-3e-donnees-moyenne": { description: "Calculer et interpréter la moyenne, la médiane et l’étendue pour comparer deux séries.", mots: ["moyenne", "médiane", "étendue", "comparer"] },
      "ma-3e-donnees-deux-epreuves": { description: "Calculer une probabilité avec un tableau ou un arbre pour deux épreuves simples.", mots: ["tableau", "arbre", "deux épreuves"] },
      "ma-3e-donnees-frequence-probabilite": { description: "Faire le lien entre la fréquence observée sur un grand nombre d’essais et la probabilité.", mots: ["fréquence", "simulation", "probabilité"] },
      "ma-3e-algo-variables": { description: "Suivre la valeur d’une variable pas à pas dans un programme par blocs.", mots: ["variable", "ajouter à", "répéter"] },
      "ma-3e-algo-figure": { description: "Compléter un script qui trace un polygone régulier avec une boucle.", mots: ["répéter", "avancer", "tourner", "angle"] },
      "qdm-cp-temps": { description: "Ordonner matin, midi, après-midi et soir, et nommer hier et demain.", mots: ["matin", "soir", "hier", "demain"] },
      "qdm-ce1-espace": { description: "Repérer un lieu sur un plan de la classe ou de l'école grâce à une légende courte.", mots: ["plan", "légende", "lieu"] },
      "qdm-ce2-vivant": { description: "Ordonner graine, germination, croissance et nouvelle graine.", mots: ["graine", "germination", "croissance"] },
      "hg-cm1-frise": { description: "Placer trois dates sur une frise et dire laquelle est la plus ancienne.", mots: ["frise", "date", "avant", "après"] },
      "pc-cm2-energie": { description: "Distinguer une source d'énergie et un usage (se chauffer, s'éclairer, se déplacer).", mots: ["source d'énergie", "usage", "électricité"] },
      "hg-6e-hist-cite": { description: "Relier Athènes, le citoyen et la démocratie antique dans un repère simple.", mots: ["Athènes", "citoyen", "démocratie"] },
      "hg-6e-geo-habiter": { description: "Distinguer centre, banlieue et déplacement domicile-travail sur un exemple.", mots: ["métropole", "centre", "banlieue", "mobilité"] },
      "hg-5e-hist-medieval": { description: "Décrire le lien entre le seigneur, la seigneurie et les paysans au Moyen Âge.", mots: ["seigneurie", "paysans", "Moyen Âge"] },
      "hg-5e-geo-ressources": { description: "Relier une ressource, un usage et une inégalité d'accès dans le monde.", mots: ["ressource", "alimentation", "inégalité"] },
      "hg-4e-hist-1789": { description: "Situer 1789 et la Déclaration des droits de l'homme et du citoyen.", mots: ["1789", "Déclaration des droits", "Révolution"] },
      "hg-4e-geo-villes": { description: "Lire une carte simple des échanges et distinguer une ville bien reliée d'une ville en marge.", mots: ["connexion", "échange", "marge"] },
      "hg-3e-hist-guerres": { description: "Placer 1914-1918 et 1939-1945 et distinguer les deux conflits.", mots: ["1914-1918", "1939-1945", "guerre mondiale"] },
      "hg-3e-geo-ue": { description: "Citer le rôle de l'Union européenne et situer la France parmi ses membres.", mots: ["Union européenne", "frontière", "membre"] },
      "hg-2nde-hist-humanisme": { description: "Associer l'humanisme au retour aux textes antiques et à une nouvelle place de l'être humain.", mots: ["humanisme", "Renaissance", "textes antiques"] },
      "hg-2nde-geo-developpement": { description: "Distinguer croissance et développement à partir de deux indicateurs.", mots: ["développement", "indicateur", "inégalités"] },
      "hg-1ere-hist-republique": { description: "Relier lois scolaires, laïcité et citoyenneté sous la IIIe République.", mots: ["IIIe République", "école", "laïcité"] },
      "hg-1ere-geo-metropole": { description: "Définir une métropole et un effet de la métropolisation sur un territoire.", mots: ["métropole", "métropolisation", "commandement"] },
      "svt-cm1-classer": { description: "Utiliser un critère visible pour ranger des animaux (vertébré ou non, présence de pattes).", mots: ["critère", "vertébré", "classification"] },
      "svt-cm2-chaine": { description: "Ordonner producteur, consommateur et décomposeur dans un exemple court.", mots: ["producteur", "consommateur", "décomposeur"] },
      "svt-6e-plante": { description: "Relier la croissance d'une plante à l'eau, à la lumière et aux sels minéraux.", mots: ["eau", "lumière", "sels minéraux", "plante"] },
      "svt-5e-respiration": { description: "Suivre le trajet de l'air et le rôle du sang dans un schéma simple.", mots: ["poumons", "sang", "dioxygène"] },
      "svt-4e-reproduction": { description: "Associer les organes reproducteurs à leur rôle, avec un vocabulaire scientifique sobre.", mots: ["puberté", "ovaire", "testicule", "fécondation"] },
      "svt-3e-genetique": { description: "Distinguer chromosome, gène et allèle dans une définition courte.", mots: ["chromosome", "gène", "allèle"] },
      "svt-2nde-cellule": { description: "Nommer membrane, cytoplasme, noyau et situer l'ADN.", mots: ["membrane", "cytoplasme", "noyau", "ADN"] },
      "svt-1ere-immunite": { description: "Décrire la phagocytose comme une réaction rapide face à un élément étranger.", mots: ["phagocytose", "soi", "non-soi"] },
      "svt-tle-evolution": { description: "Expliquer, sur un exemple court, qu'un caractère avantageux peut devenir plus fréquent.", mots: ["sélection naturelle", "caractère", "population"] },
      "pc-cm1-etats": { description: "Nommer solide, liquide et gaz, et les changements fusion et vaporisation.", mots: ["solide", "liquide", "gaz", "fusion"] },
      "pc-cm2-melanges": { description: "Distinguer un solide soluble et un solide insoluble dans l'eau.", mots: ["soluble", "insoluble", "solution"] },
      "pc-6e-circuit": { description: "Dire si une lampe brille selon que le circuit est fermé ou ouvert.", mots: ["pile", "lampe", "interrupteur", "circuit fermé"] },
      "pc-5e-eau": { description: "Distinguer une eau limpide et une eau chargée, et le rôle d'une décantation ou d'une filtration.", mots: ["décantation", "filtration", "mélange"] },
      "pc-4e-atome": { description: "Décrire l'atome (noyau, électrons) et lire les formules H2O et CO2.", mots: ["noyau", "électron", "molécule", "formule"] },
      "pc-3e-transformation": { description: "Distinguer réactifs et produits, et rappeler que la masse se conserve.", mots: ["réactifs", "produits", "conservation de la masse"] },
      "pc-2nde-mole": { description: "Utiliser n = m / M sur un exemple numérique guidé.", mots: ["mole", "masse molaire", "quantité de matière"] },
      "pc-2nde-quantite": { description: "Relier le nombre d'entités d'un échantillon et la quantité de matière en moles, avec la définition de la mole.", mots: ["mole", "nombre d'entités", "quantité de matière"] },
      "pc-1ere-vitesse": { description: "Dire si un objet est au repos ou en mouvement selon le référentiel, et lire une vitesse.", mots: ["référentiel", "trajectoire", "vitesse"] },
      "pc-1ere-forces": { description: "Relier la somme des forces appliquées à un système et la variation de son vecteur vitesse.", mots: ["somme des forces", "vecteur vitesse", "variation", "masse"] },
      "pc-tle-ph": { description: "Calculer un pH avec pH = −log([H3O+]/c°) et distinguer un acide fort et un acide faible.", mots: ["pH", "ion oxonium", "acide fort", "acide faible"] },
      "en-6e-presenter": { description: "Comprendre et produire une présentation très courte avec to be (name, age).", mots: ["to be", "My name is", "I am"] },
      "en-5e-routine": { description: "Associer une activité quotidienne et une phrase au present simple.", mots: ["present simple", "every day", "he / she"] },
      "en-4e-past": { description: "Repérer la terminaison -ed et le sens passé d'une phrase courte.", mots: ["past simple", "-ed", "yesterday"] },
      "en-3e-opinion": { description: "Relier I think, I prefer et because dans une phrase d'opinion.", mots: ["I think", "because", "opinion"] },
      "en-2nde-linkers": { description: "Choisir because, so ou however pour relier deux propositions courtes.", mots: ["because", "so", "however"] },
      "en-1ere-main-idea": { description: "Choisir la phrase qui résume un paragraphe anglais de quatre à six lignes.", mots: ["main idea", "paragraph", "summary"] },
      "en-tle-nuance": { description: "Distinguer however, although et whereas dans des phrases brèves.", mots: ["however", "although", "whereas"] },
      "emc-ce2-regles": { description: "Distinguer une règle qui permet de vivre ensemble et un souhait personnel.", mots: ["règle", "respect", "collectif"] },
      "emc-cm2-egalite": { description: "Reconnaître une situation d'égalité ou d'inégalité de traitement.", mots: ["égalité", "droit", "discrimination"] },
      "emc-6e-laicite": { description: "Expliquer que chacun peut croire ou ne pas croire, dans le respect de la loi et des autres.", mots: ["laïcité", "liberté de conscience", "respect"] },
      "emc-3e-loi": { description: "Distinguer une règle de vie (classe, jeu) et une loi qui s'applique à toutes et tous.", mots: ["loi", "règle", "République"] },
      "emc-2nde-etat-droit": { description: "Expliquer que la loi protège les libertés et s'impose à toutes et tous, y compris à l'État.", mots: ["État de droit", "libertés", "hiérarchie des normes"] },
      "emc-tle-expression": { description: "Relier la liberté d'expression au respect de la loi et à la dignité des personnes.", mots: ["liberté d'expression", "loi", "dignité"] },
      "emc-tle-debat": { description: "Distinguer débattre, délibérer et décider, et repérer une règle qui rend un débat loyal.", mots: ["débat", "délibération", "décision", "majorité"] },
      "ses-2nde-marche": { description: "Dire, dans un exemple simple, comment l'offre et la demande jouent sur le prix.", mots: ["offre", "demande", "prix"] },
      "ses-2nde-socialisation": { description: "Distinguer la socialisation de l'enfance (primaire) et celle de l'âge adulte (secondaire) : travail, couple, engagement politique.", mots: ["socialisation primaire", "socialisation secondaire", "normes"] },
      "ses-2nde-instances": { description: "Repérer le rôle de la famille, de l'école, des pairs et des médias dans l'apprentissage des normes.", mots: ["socialisation", "famille", "école", "pairs", "médias"] },
      "ses-1ere-chomage": { description: "Reconnaître une personne au chômage : sans emploi, disponible, en recherche.", mots: ["chômage", "population active", "recherche d'emploi"] },
      "ses-tle-inegalites": { description: "Distinguer ce que l'on gagne (revenu) et ce que l'on possède (patrimoine).", mots: ["revenu", "patrimoine", "inégalités"] },
      "philo-tle-conscience": { description: "Distinguer se savoir soi-même et juger qu'une action est juste ou injuste.", mots: ["conscience", "conscience morale", "jugement"] },
      "philo-tle-liberte": { description: "Proposer un exemple de choix libre et un exemple de contrainte.", mots: ["liberté", "contrainte", "choix"] },
      "philo-tle-verite": { description: "Distinguer une opinion, une croyance et une affirmation que l'on peut justifier.", mots: ["opinion", "croyance", "vérité", "justification"] },
      "philo-tle-etat": { description: "Formuler deux fonctions d'une loi : protéger les personnes et organiser la vie commune.", mots: ["loi", "État", "vie commune"] },
      "qdm-cp-jours": { description: "Nommer et ordonner les sept jours, trouver le jour d’avant et le jour d’après.", mots: ["semaine", "hier", "demain"] },
      "qdm-cp-mois-saisons": { description: "Ordonner les douze mois et associer une saison à ses caractéristiques.", mots: ["mois", "saison", "année"] },
      "qdm-cp-jour-nuit": { description: "Savoir que le jour et la nuit alternent et que la Terre tourne sur elle-même.", mots: ["jour", "nuit", "rotation"] },
      "qdm-cp-passe-futur": { description: "Classer des évènements selon qu’ils sont passés, présents ou futurs.", mots: ["hier", "aujourd’hui", "demain"] },
      "qdm-cp-mesurer-temps": { description: "Associer sablier, pendule, montre, réveil et calendrier à leur usage.", mots: ["montre", "sablier", "calendrier"] },
      "qdm-cp-generations": { description: "Se repérer entre enfants, parents et grands-parents.", mots: ["génération", "parents", "grands-parents"] },
      "qdm-cp-reperes-espace": { description: "Utiliser à gauche, à droite, devant, derrière, au-dessus, en dessous, à côté.", mots: ["gauche", "droite", "devant", "derrière"] },
      "qdm-cp-lieux-ecole": { description: "Associer un lieu de l’école ou du quartier à son usage.", mots: ["cour", "classe", "mairie", "trajet"] },
      "qdm-cp-continents": { description: "Nommer les continents et les océans, et distinguer terre et mer.", mots: ["continent", "océan", "planisphère", "globe"] },
      "qdm-cp-vivant-non-vivant": { description: "Trier ce qui est vivant, non vivant ou fabriqué par un être vivant.", mots: ["vivant", "non vivant", "naître", "grandir"] },
      "qdm-cp-milieux": { description: "Associer un animal ou une plante proche à son lieu de vie.", mots: ["mare", "forêt", "sol", "milieu"] },
      "qdm-cp-proteger": { description: "Reconnaître les gestes simples qui protègent l’environnement.", mots: ["trier", "eau", "déchet"] },
      "qdm-cp-aliments": { description: "Classer des aliments par famille et selon leur origine animale ou végétale.", mots: ["fruit", "légume", "féculent", "produit laitier"] },
      "qdm-cp-corps": { description: "Nommer les parties du corps et les articulations qui permettent de bouger.", mots: ["coude", "genou", "épaule", "squelette"] },
      "qdm-cp-hygiene": { description: "Associer une habitude d’hygiène à son effet sur la santé.", mots: ["sommeil", "dents", "se laver les mains"] },
      "qdm-cp-eau-etats": { description: "Dire si l’eau est solide ou liquide : pluie, neige, glace, rivière.", mots: ["solide", "liquide", "glace"] },
      "qdm-cp-masse-temperature": { description: "Comparer des objets du plus léger au plus lourd et lire une température en degrés.", mots: ["lourd", "léger", "température", "degré"] },
      "qdm-cp-objets": { description: "Distinguer un objet fabriqué d’un élément naturel et dire à quoi il sert.", mots: ["objet", "besoin", "matériau"] },
      "qdm-ce1-calendrier": { description: "Utiliser un calendrier pour trouver une date ou calculer une durée en jours et en semaines.", mots: ["date", "jour", "semaine", "mois"] },
      "qdm-ce1-unites-temps": { description: "Connaître les liens entre jour, heure, minute, semaine, mois et année.", mots: ["24 heures", "60 minutes", "12 mois"] },
      "qdm-ce1-ordre-evenements": { description: "Remettre des évènements dans l’ordre et utiliser avant, après, pendant.", mots: ["avant", "après", "pendant"] },
      "qdm-ce1-modes-de-vie": { description: "Comparer la vie des parents, des grands-parents et des arrière-grands-parents.", mots: ["autrefois", "aujourd’hui", "école", "objets"] },
      "qdm-ce1-position-deplacement": { description: "Utiliser les mots de position et de déplacement pour se situer.", mots: ["avancer", "tourner", "près", "loin"] },
      "qdm-ce1-continents-oceans": { description: "Nommer les continents et les océans, et situer la France en Europe.", mots: ["continent", "océan", "Europe", "France"] },
      "qdm-ce1-ville-campagne": { description: "Comparer la vie et les paysages en ville et à la campagne.", mots: ["ville", "village", "campagne", "transport"] },
      "qdm-ce1-animaux-regime": { description: "Classer des animaux en carnivores, herbivores et omnivores.", mots: ["carnivore", "herbivore", "omnivore"] },
      "qdm-ce1-plante-besoins": { description: "Savoir qu’une plante a besoin d’eau et de lumière, et nommer racine, tige, feuille.", mots: ["racine", "tige", "feuille", "lumière"] },
      "qdm-ce1-cycle-animal": { description: "Ordonner naissance, croissance, reproduction et mort d’un animal.", mots: ["naissance", "croissance", "œuf", "adulte"] },
      "qdm-ce1-dents": { description: "Distinguer dents de lait et dents définitives, et connaître les règles du brossage.", mots: ["dent de lait", "incisive", "canine", "molaire"] },
      "qdm-ce1-equilibre": { description: "Reconnaître les apports des aliments et composer un repas équilibré.", mots: ["équilibré", "énergie", "famille d’aliments"] },
      "qdm-ce1-eau-changements": { description: "Nommer la solidification et la fusion, et dire quand elles se produisent.", mots: ["fusion", "solidification", "0 °C"] },
      "qdm-ce1-electricite": { description: "Trier des objets selon qu’ils marchent à pile, sur secteur ou sans électricité.", mots: ["pile", "secteur", "danger"] },
      "qdm-ce1-circuit": { description: "Connaître le rôle de la pile, de l’ampoule et de l’interrupteur dans un circuit.", mots: ["circuit ouvert", "circuit fermé", "interrupteur"] },
      "qdm-ce1-objets-metiers": { description: "Associer un outil ou un objet à son usage et à un métier.", mots: ["outil", "métier", "fonction"] },
      "qdm-ce2-periodes": { description: "Ordonner Préhistoire, Antiquité, Moyen Âge, Temps modernes et époque contemporaine.", mots: ["Préhistoire", "Antiquité", "Moyen Âge"] },
      "qdm-ce2-siecles": { description: "Utiliser les mots décennie, siècle et millénaire et trouver le siècle d’une date.", mots: ["siècle", "millénaire", "décennie"] },
      "qdm-ce2-prehistoire": { description: "Décrire la vie des chasseurs-cueilleurs puis des premiers agriculteurs.", mots: ["nomade", "sédentaire", "grotte", "agriculture"] },
      "qdm-ce2-personnages": { description: "Associer un grand personnage ou une grande date à sa période.", mots: ["Vercingétorix", "Charlemagne", "Louis XIV", "1789"] },
      "qdm-ce2-modes-de-vie": { description: "Comparer l’habitat, les vêtements, les outils ou les transports à deux époques.", mots: ["habitat", "vêtement", "outil", "époque"] },
      "qdm-ce2-carte": { description: "Connaître le rôle du titre, de la légende, de l’échelle et de l’orientation.", mots: ["titre", "légende", "échelle", "nord"] },
      "qdm-ce2-points-cardinaux": { description: "Utiliser nord, sud, est et ouest pour situer un lieu.", mots: ["nord", "sud", "est", "ouest"] },
      "qdm-ce2-paysages": { description: "Associer un paysage à sa description : littoral, montagne, campagne, ville, désert.", mots: ["littoral", "montagne", "campagne", "désert"] },
      "qdm-ce2-systeme-solaire": { description: "Savoir que la Terre tourne sur elle-même et autour du Soleil, et que la Lune tourne autour de la Terre.", mots: ["Terre", "Lune", "Soleil", "saisons"] },
      "qdm-ce2-france-villes": { description: "Nommer de grandes villes et expliquer le rôle de la mairie, des habitants et des commerces.", mots: ["ville", "mairie", "quartier"] },
      "qdm-ce2-chaine": { description: "Compléter une chaîne alimentaire courte avec « est mangé par ».", mots: ["proie", "prédateur", "végétal"] },
      "qdm-ce2-croissance": { description: "Distinguer les animaux qui changent de forme en grandissant et les autres.", mots: ["larve", "chenille", "têtard", "métamorphose"] },
      "qdm-ce2-deplacements": { description: "Associer un organe à un mode de déplacement : aile, patte, nageoire.", mots: ["voler", "nager", "sauter", "ramper"] },
      "qdm-ce2-mouvement": { description: "Savoir que les muscles tirent sur les os et que les articulations permettent de plier.", mots: ["muscle", "articulation", "biceps", "triceps"] },
      "qdm-ce2-sante": { description: "Reconnaître les effets d’un effort sur le cœur et la respiration.", mots: ["pouls", "respiration", "effort"] },
      "qdm-ce2-trois-etats": { description: "Reconnaître solide, liquide et gaz, et leurs propriétés simples.", mots: ["solide", "liquide", "gaz"] },
      "qdm-ce2-changements-etat": { description: "Nommer fusion, solidification, évaporation et condensation dans la vie courante.", mots: ["évaporation", "condensation", "vapeur d’eau"] },
      "qdm-ce2-air": { description: "Savoir que l’air occupe de la place, qu’il se déplace et que le vent est de l’air en mouvement.", mots: ["air", "vent", "gaz"] },
      "qdm-ce2-conducteurs": { description: "Trier des matériaux selon qu’ils laissent ou non passer le courant, et connaître les règles de sécurité.", mots: ["conducteur", "isolant", "métal", "plastique"] },
      "qdm-ce2-ordinateur": { description: "Associer clavier, souris, écran, imprimante et unité centrale à leur fonction.", mots: ["clavier", "écran", "saisir", "enregistrer"] },
      "hg-cm1-hist-seigneurie": { description: "Décrire le rôle du seigneur, du château et les obligations des paysans.", mots: ["seigneur", "château", "corvée", "paysan"] },
      "hg-cm1-hist-eglise": { description: "Décrire le rôle de l’Église et distinguer art roman et art gothique.", mots: ["clergé", "paroisse", "cathédrale", "dîme"] },
      "hg-cm1-hist-villes": { description: "Décrire les activités des villes : marchés, foires, artisanat.", mots: ["foire", "artisan", "marché"] },
      "hg-cm1-hist-francois-ier": { description: "Expliquer le rôle d’un roi mécène avec François Ier et Léonard de Vinci.", mots: ["mécène", "Renaissance", "Léonard de Vinci", "1516"] },
      "hg-cm1-hist-henri-iv": { description: "Expliquer comment Henri IV ramène la paix après les guerres de religion.", mots: ["catholique", "protestant", "1598"] },
      "hg-cm1-hist-louis-xiv": { description: "Expliquer le pouvoir absolu du roi et le rôle de Versailles.", mots: ["monarchie absolue", "Versailles", "1643-1715"] },
      "hg-cm1-hist-ordres": { description: "Connaître le clergé, la noblesse et le tiers état, et leurs privilèges.", mots: ["clergé", "noblesse", "tiers état"] },
      "hg-cm1-hist-explorations": { description: "Connaître Christophe Colomb, Magellan et les inventions qui ont aidé les marins.", mots: ["1492", "boussole", "caravelle"] },
      "hg-cm1-hist-esclavage": { description: "Décrire la traite entre l’Afrique et l’Amérique et la vie dans les plantations.", mots: ["traite", "plantation", "Code noir", "commerce triangulaire"] },
      "hg-cm1-hist-1789": { description: "Ordonner les évènements de 1789 et citer des droits de la Déclaration.", mots: ["14 juillet", "privilèges", "Déclaration des droits"] },
      "hg-cm1-geo-nourrir": { description: "Comparer l’alimentation entre pays et distinguer produit agricole et produit transformé.", mots: ["sous-nutrition", "produit agricole", "produit transformé"] },
      "hg-cm1-geo-inegalites": { description: "Décrire l’inégal accès à l’eau, à la santé ou à l’école.", mots: ["inégalité", "accès à l’eau", "éducation"] },
      "hg-cm1-geo-deplacer": { description: "Associer un mode de transport à son infrastructure et à la distance.", mots: ["gare", "aéroport", "port", "distance"] },
      "hg-cm1-geo-internet": { description: "Expliquer le rôle des câbles et des satellites, et l’accès inégal à Internet.", mots: ["réseau", "câble sous-marin", "satellite"] },
      "hg-cm2-hist-republique": { description: "Ordonner les étapes de la République, de 1792 à la IIIe République, et nommer ses symboles.", mots: ["République", "1848", "1870", "Marianne"] },
      "hg-cm2-hist-jules-ferry": { description: "Savoir que l’école devient gratuite, laïque et obligatoire, et la comparer à l’école actuelle.", mots: ["gratuite", "laïque", "obligatoire", "1881-1882"] },
      "hg-cm2-hist-droits": { description: "Associer une liberté ou un droit à sa conquête, dont le vote des femmes en 1944.", mots: ["droit de vote", "1944", "liberté"] },
      "hg-cm2-hist-industrie": { description: "Décrire le travail à la mine et à l’usine, les machines et les énergies.", mots: ["charbon", "machine à vapeur", "usine", "mine"] },
      "hg-cm2-hist-ville-industrielle": { description: "Décrire les changements des villes et du monde rural pendant l’industrialisation.", mots: ["exode rural", "grand magasin", "ouvrier"] },
      "hg-cm2-hist-grande-guerre": { description: "Connaître les dates, les tranchées, les poilus et le 11 novembre.", mots: ["1914-1918", "tranchée", "poilu", "armistice"] },
      "hg-cm2-hist-seconde-guerre": { description: "Connaître les dates, l’Occupation, la Résistance et la Libération.", mots: ["1939-1945", "Résistance", "collaboration", "débarquement"] },
      "hg-cm2-hist-genocide": { description: "Savoir ce que fut l’extermination des Juifs d’Europe par les nazis.", mots: ["génocide", "nazisme", "déportation"] },
      "hg-cm2-hist-europe": { description: "Comprendre pourquoi des pays autrefois ennemis se sont unis.", mots: ["Union européenne", "paix", "euro"] },
      "hg-cm2-geo-deplacer": { description: "Comparer des modes et des réseaux de transport, en France et ailleurs.", mots: ["transport en commun", "réseau", "mobilité"] },
      "hg-cm2-geo-durable": { description: "Distinguer les transports selon leur effet sur l’environnement.", mots: ["pollution", "covoiturage", "développement durable"] },
      "hg-cm2-geo-internet": { description: "Expliquer à quoi sert Internet, comment il fonctionne et qui n’y a pas accès.", mots: ["réseau", "serveur", "inégalité d’accès"] },
      "hg-cm2-geo-mieux-habiter": { description: "Décrire un écoquartier, le recyclage et la place de la nature en ville.", mots: ["écoquartier", "recycler", "espace vert"] },
      "hg-6e-hist-humanite": { description: "Connaître les grandes étapes de la Préhistoire et les migrations humaines.", mots: ["Homo sapiens", "Paléolithique", "migration"] },
      "hg-6e-hist-neolithique": { description: "Expliquer le passage à l’agriculture, à l’élevage et à la vie sédentaire.", mots: ["Néolithique", "agriculture", "sédentaire"] },
      "hg-6e-hist-ecriture": { description: "Situer l’Orient ancien et expliquer à quoi sert l’écriture.", mots: ["Mésopotamie", "Égypte", "cunéiforme", "hiéroglyphe"] },
      "hg-6e-hist-grecs": { description: "Connaître ce qui unit les Grecs : dieux, langue, Jeux olympiques, mythes.", mots: ["cité", "polythéisme", "Olympie", "mythe"] },
      "hg-6e-hist-rome": { description: "Distinguer le récit de la fondation de Rome et ce que dit l’archéologie.", mots: ["Romulus", "753 av. J.-C.", "archéologie"] },
      "hg-6e-hist-monotheisme": { description: "Connaître l’origine du judaïsme et de la Bible hébraïque.", mots: ["monothéisme", "Bible hébraïque", "Jérusalem"] },
      "hg-6e-hist-empire-romain": { description: "Décrire les conquêtes, la paix romaine et la romanisation.", mots: ["empereur", "romanisation", "citoyen", "province"] },
      "hg-6e-hist-chretiens": { description: "Décrire la naissance et la diffusion du christianisme dans l’Empire.", mots: ["Jésus", "christianisme", "persécution", "Constantin"] },
      "hg-6e-hist-route-soie": { description: "Expliquer les échanges entre l’Empire romain et la Chine.", mots: ["soie", "Han", "commerce"] },
      "hg-6e-geo-metropole-demain": { description: "Associer un problème de la ville à une solution possible.", mots: ["transport", "énergie", "ville durable"] },
      "hg-6e-geo-contraintes": { description: "Expliquer comment on vit dans un désert, une haute montagne ou une zone froide.", mots: ["contrainte", "densité", "s’adapter"] },
      "hg-6e-geo-agricole": { description: "Comparer deux espaces agricoles de faible densité.", mots: ["faible densité", "agriculture", "exploitation"] },
      "hg-6e-geo-littoraux": { description: "Distinguer littoral touristique et littoral industriel et portuaire.", mots: ["littoral", "port", "tourisme"] },
      "hg-6e-geo-population": { description: "Nommer les grands foyers de population et expliquer les espaces peu peuplés.", mots: ["foyer de population", "densité", "peuplement"] },
      "hg-5e-hist-byzance": { description: "Comparer les deux empires, leurs souverains et leur religion.", mots: ["basileus", "Charlemagne", "800", "orthodoxe"] },
      "hg-5e-hist-islam": { description: "Connaître l’origine de l’islam, la conquête et le rôle du calife.", mots: ["Mahomet", "Coran", "622", "calife"] },
      "hg-5e-hist-villes": { description: "Expliquer l’essor des villes au Moyen Âge et le rôle des marchands et des métiers.", mots: ["bourgeois", "commune", "foire", "métier"] },
      "hg-5e-hist-capetiens": { description: "Expliquer comment les rois renforcent leur pouvoir.", mots: ["domaine royal", "sacre", "Philippe Auguste", "guerre de Cent Ans"] },
      "hg-5e-hist-charles-quint": { description: "Comparer deux grands empires au XVIe siècle et décrire les grandes découvertes.", mots: ["empire", "Ottomans", "grandes découvertes", "Méditerranée"] },
      "hg-5e-hist-humanisme": { description: "Définir l’humanisme et associer un artiste ou un savant à son œuvre.", mots: ["humanisme", "imprimerie", "Érasme", "perspective"] },
      "hg-5e-hist-reformes": { description: "Distinguer catholiques et protestants et expliquer les conflits religieux.", mots: ["Luther", "Réforme", "édit de Nantes"] },
      "hg-5e-hist-roi-absolu": { description: "Décrire l’évolution du pouvoir royal de François Ier à Louis XIV.", mots: ["François Ier", "Henri IV", "Louis XIV", "absolutisme"] },
      "hg-5e-geo-demographie": { description: "Expliquer la croissance de la population et ses effets.", mots: ["croissance démographique", "natalité", "mortalité"] },
      "hg-5e-geo-richesse": { description: "Décrire la répartition inégale des richesses avec l’IDH.", mots: ["IDH", "inégalité", "développement"] },
      "hg-5e-geo-energie-eau": { description: "Expliquer pourquoi ces ressources sont à ménager et à partager.", mots: ["énergie fossile", "renouvelable", "stress hydrique"] },
      "hg-5e-geo-climat": { description: "Décrire les principaux effets du changement climatique selon les régions.", mots: ["réchauffement", "gaz à effet de serre", "niveau des mers"] },
      "hg-5e-geo-risques": { description: "Distinguer aléa, enjeu et risque, et donner des moyens de prévention.", mots: ["aléa", "vulnérabilité", "prévention", "catastrophe"] },
      "hg-4e-hist-traites": { description: "Décrire le commerce des ports européens, la traite atlantique et les plantations.", mots: ["traite négrière", "armateur", "plantation"] },
      "hg-4e-hist-lumieres": { description: "Associer un philosophe à ses idées et expliquer la circulation des idées.", mots: ["Voltaire", "Encyclopédie", "tolérance", "despote éclairé"] },
      "hg-4e-hist-empire": { description: "Décrire les réformes du Consulat et de l’Empire et leurs effets en Europe.", mots: ["Code civil", "préfet", "1804", "Waterloo"] },
      "hg-4e-hist-industrie": { description: "Expliquer les nouvelles façons de produire et leurs effets sur la société.", mots: ["machine à vapeur", "usine", "ouvrier", "bourgeoisie"] },
      "hg-4e-hist-colonies": { description: "Décrire une société coloniale et la domination des colonisés.", mots: ["colonisation", "empire colonial", "indigène", "abolition 1848"] },
      "hg-4e-hist-vote": { description: "Distinguer suffrage censitaire et suffrage universel masculin, et ordonner les régimes.", mots: ["suffrage censitaire", "1848", "suffrage universel"] },
      "hg-4e-hist-troisieme": { description: "Connaître les lois de la République : école, libertés, laïcité.", mots: ["Jules Ferry", "affaire Dreyfus", "1905"] },
      "hg-4e-hist-femmes": { description: "Décrire la condition des femmes et leurs premières revendications.", mots: ["Code civil", "ouvrière", "suffragette"] },
      "hg-4e-geo-urbanisation": { description: "Distinguer centre et périphérie et décrire l’étalement urbain.", mots: ["centre", "périphérie", "étalement urbain", "bidonville"] },
      "hg-4e-geo-migrants": { description: "Distinguer les causes, les trajets et les effets des migrations.", mots: ["migrant", "réfugié", "remise", "frontière"] },
      "hg-4e-geo-tourisme": { description: "Décrire les espaces touristiques et les effets du tourisme.", mots: ["tourisme de masse", "flux", "aménagement"] },
      "hg-4e-geo-mers": { description: "Expliquer le rôle du transport maritime dans la mondialisation.", mots: ["conteneur", "détroit", "façade maritime", "ZEE"] },
      "hg-4e-geo-etats-unis": { description: "Décrire l’organisation du territoire des États-Unis.", mots: ["mégalopole", "Sun Belt", "interface"] },
      "hg-4e-geo-afrique": { description: "Décrire les dynamiques et les inégalités d’une région d’Afrique.", mots: ["développement", "ressources", "urbanisation"] },
      "hg-3e-hist-premiere-guerre": { description: "Décrire la violence de la guerre pour les soldats et les civils.", mots: ["tranchée", "guerre totale", "Verdun", "génocide arménien"] },
      "hg-3e-hist-totalitarismes": { description: "Comparer l’URSS de Staline et l’Allemagne nazie.", mots: ["propagande", "parti unique", "Staline", "Hitler"] },
      "hg-3e-hist-front-populaire": { description: "Expliquer la crise et les mesures du Front populaire.", mots: ["1936", "congés payés", "crise"] },
      "hg-3e-hist-aneantissement": { description: "Définir le génocide des Juifs et des Tsiganes et ses étapes.", mots: ["Shoah", "Einsatzgruppen", "centre de mise à mort"] },
      "hg-3e-hist-vichy": { description: "Distinguer le régime de Vichy, la collaboration et la Résistance.", mots: ["Pétain", "de Gaulle", "18 juin 1940", "Jean Moulin"] },
      "hg-3e-hist-decolonisation": { description: "Expliquer la fin des empires coloniaux et les formes des indépendances.", mots: ["décolonisation", "Algérie", "1962", "tiers-monde"] },
      "hg-3e-hist-guerre-froide": { description: "Opposer les deux blocs et connaître des crises.", mots: ["bloc", "mur de Berlin", "Cuba", "1947-1991"] },
      "hg-3e-hist-europe": { description: "Ordonner les étapes de la construction européenne.", mots: ["1957", "Maastricht", "euro", "élargissement"] },
      "hg-3e-hist-apres-1989": { description: "Caractériser les conflits et les enjeux du monde actuel.", mots: ["terrorisme", "ONU", "puissance", "11 septembre 2001"] },
      "hg-3e-hist-refonder": { description: "Connaître les réformes de la Libération.", mots: ["vote des femmes", "Sécurité sociale", "IVe République"] },
      "hg-3e-hist-cinquieme": { description: "Décrire les pouvoirs du président et l’alternance.", mots: ["1958", "de Gaulle", "alternance", "cohabitation"] },
      "hg-3e-hist-societe": { description: "Associer une évolution de la société à une loi.", mots: ["loi Veil", "contraception", "immigration", "Mai 68"] },
      "hg-3e-geo-aires-urbaines": { description: "Distinguer ville-centre, banlieue et couronne périurbaine.", mots: ["aire urbaine", "métropolisation", "périurbain"] },
      "hg-3e-geo-espaces-productifs": { description: "Décrire l’évolution des espaces industriels, agricoles et de services.", mots: ["industrie", "agriculture", "services", "technopôle"] },
      "hg-3e-geo-faible-densite": { description: "Décrire les atouts et les difficultés des espaces ruraux et de montagne.", mots: ["rural", "montagne", "tourisme vert"] },
      "hg-3e-geo-amenager": { description: "Identifier les acteurs et les buts d’un aménagement.", mots: ["région", "État", "inégalité", "aménagement"] },
      "hg-3e-geo-ultramarins": { description: "Situer et caractériser les territoires français d’outre-mer.", mots: ["outre-mer", "insularité", "DROM", "COM"] },
      "hg-3e-geo-france-monde": { description: "Donner des éléments de l’influence française et européenne.", mots: ["francophonie", "puissance", "ONU", "influence"] },
      "svt-cm1-espece": { description: "Définir une espèce et dire qui est le plus proche de qui à partir d’attributs.", mots: ["espèce", "attribut", "groupe emboîté"] },
      "svt-cm1-developpement": { description: "Distinguer ovipare et vivipare et ordonner les étapes du développement.", mots: ["ovipare", "vivipare", "fécondation", "éclosion"] },
      "svt-cm1-ecosysteme": { description: "Définir un écosystème : des êtres vivants, un milieu, des relations.", mots: ["milieu", "prédation", "coopération"] },
      "svt-cm1-reseau": { description: "Lire un réseau alimentaire et prévoir l’effet de la disparition d’une espèce.", mots: ["producteur", "prédateur", "flèche « est mangé par »"] },
      "svt-cm1-vegetaux": { description: "Exploiter les résultats d’une expérience sur l’eau et la lumière.", mots: ["lumière", "eau", "sels minéraux", "hypothèse"] },
      "svt-cm1-meteo": { description: "Associer thermomètre, pluviomètre et anémomètre à leur mesure, et lire des relevés.", mots: ["température", "précipitations", "vent"] },
      "svt-cm1-cerveau": { description: "Connaître les grandes fonctions du cerveau et des façons de mieux mémoriser.", mots: ["sens", "mémoire", "attention", "mouvement"] },
      "svt-cm1-puberte": { description: "Connaître les principaux changements du corps et savoir que l’âge varie.", mots: ["puberté", "croissance", "adolescence"] },
      "svt-cm2-organisation": { description: "Distinguer les niveaux d’organisation d’un être vivant.", mots: ["organisme", "appareil", "organe"] },
      "svt-cm2-classification": { description: "Classer quelques espèces selon les attributs qu’elles possèdent.", mots: ["attribut", "vertébré", "groupe"] },
      "svt-cm2-fossiles": { description: "Savoir que les espèces ont changé au cours de l’histoire de la Terre.", mots: ["fossile", "dinosaure", "temps géologiques"] },
      "svt-cm2-digestion": { description: "Ordonner les organes de la digestion et dire leur rôle.", mots: ["bouche", "estomac", "intestin", "digestion"] },
      "svt-cm2-besoins": { description: "Relier les besoins à l’âge et à l’activité, et reconnaître une alimentation équilibrée.", mots: ["énergie", "croissance", "équilibre"] },
      "svt-cm2-sang": { description: "Savoir que le sang transporte ce dont les organes ont besoin.", mots: ["cœur", "sang", "organe"] },
      "svt-cm2-cycle-vie": { description: "Ordonner les étapes du cycle de vie d’une plante ou d’un animal.", mots: ["graine", "larve", "adulte", "reproduction"] },
      "svt-cm2-aliments-transformes": { description: "Connaître le rôle des levures et des ferments.", mots: ["levure", "ferment", "transformation"] },
      "svt-6e-cellule": { description: "Savoir que tous les êtres vivants sont faits de cellules et nommer leurs parties.", mots: ["cellule", "noyau", "membrane", "unicellulaire"] },
      "svt-6e-parente": { description: "Utiliser des attributs pour établir des parentés.", mots: ["attribut", "arbre de parenté", "groupe"] },
      "svt-6e-biodiversite": { description: "Comparer la biodiversité à deux époques et citer une crise biologique.", mots: ["biodiversité", "fossile", "crise biologique"] },
      "svt-6e-pollinisation": { description: "Expliquer le passage de la fleur au fruit et le rôle des insectes.", mots: ["pollen", "ovule", "graine", "pollinisateur"] },
      "svt-6e-conservation": { description: "Associer un procédé de conservation à son effet sur les microorganismes.", mots: ["microorganisme", "froid", "stérilisation", "salaison"] },
      "svt-6e-reproduction": { description: "Associer les organes reproducteurs à leurs fonctions et ordonner les étapes jusqu’à la naissance.", mots: ["fécondation", "utérus", "embryon", "puberté"] },
      "svt-6e-decomposeurs": { description: "Expliquer le devenir de la matière organique dans le sol.", mots: ["décomposeur", "matière organique", "sol"] },
      "svt-6e-terre-vie": { description: "Savoir ce qui rend la vie possible sur Terre.", mots: ["eau liquide", "atmosphère", "distance au Soleil"] },
      "svt-6e-risques": { description: "Associer un séisme, un volcan, une tempête ou une inondation à des mesures de protection.", mots: ["séisme", "volcan", "inondation", "prévention"] },
      "svt-5e-effort": { description: "Relier l’effort, le rythme cardiaque et le rythme respiratoire.", mots: ["rythme cardiaque", "rythme respiratoire", "muscle", "dioxygène"] },
      "svt-5e-digestion": { description: "Expliquer le passage des aliments aux nutriments et leur absorption.", mots: ["nutriment", "enzyme", "intestin grêle", "absorption"] },
      "svt-5e-alimentation": { description: "Comparer des apports et des besoins selon la personne.", mots: ["apport", "besoin", "groupe d’aliments"] },
      "svt-5e-respirer-milieux": { description: "Associer branchies, poumons, trachées ou peau à un animal et à son milieu.", mots: ["branchie", "poumon", "trachée", "milieu"] },
      "svt-5e-reproduction": { description: "Distinguer les deux modes de reproduction et la rencontre des gamètes.", mots: ["gamète", "fécondation", "bouture", "dissémination"] },
      "svt-5e-ecosystemes": { description: "Relier une activité humaine à ses effets sur la biodiversité.", mots: ["écosystème", "déforestation", "espèce protégée"] },
      "svt-5e-meteo-climat": { description: "Distinguer météo et climat et nommer les grandes zones climatiques.", mots: ["météo", "climat", "zone climatique"] },
      "svt-5e-erosion": { description: "Ordonner érosion, transport et dépôt.", mots: ["érosion", "transport", "sédiment"] },
      "svt-5e-ressources": { description: "Expliquer l’exploitation d’une ressource et ses effets.", mots: ["eau", "sol", "ressource", "gestion durable"] },
      "svt-4e-seismes": { description: "Expliquer l’origine d’un séisme et utiliser foyer, épicentre et faille.", mots: ["foyer", "épicentre", "faille", "onde sismique"] },
      "svt-4e-volcans": { description: "Distinguer éruption effusive et éruption explosive.", mots: ["magma", "lave", "effusif", "explosif"] },
      "svt-4e-plaques": { description: "Relier séismes, volcans et mouvements des plaques.", mots: ["plaque", "dorsale", "subduction", "lithosphère"] },
      "svt-4e-risque": { description: "Distinguer aléa et risque et proposer une prévention.", mots: ["aléa", "enjeu", "prévision", "protection"] },
      "svt-4e-systeme-nerveux": { description: "Ordonner le trajet d’un message nerveux, du récepteur au muscle.", mots: ["récepteur", "nerf", "cerveau", "neurone"] },
      "svt-4e-hygiene-cerveau": { description: "Relier sommeil, bruit, alcool ou drogues à leurs effets sur le système nerveux.", mots: ["sommeil", "alcool", "réflexe", "addiction"] },
      "svt-4e-contraception": { description: "Associer une méthode de contraception à son mode d’action et savoir laquelle protège des IST.", mots: ["contraception", "préservatif", "pilule", "IST"] },
      "svt-4e-populations": { description: "Relier reproduction, milieu et évolution d’une population.", mots: ["population", "survie", "migration"] },
      "svt-4e-plante-nutrition": { description: "Connaître les échanges d’une plante verte et la circulation de la sève.", mots: ["photosynthèse", "sève", "dioxyde de carbone", "stomate"] },
      "svt-3e-adn": { description: "Utiliser chromosome, gène, allèle et ADN pour expliquer un caractère.", mots: ["chromosome", "allèle", "dominant", "récessif"] },
      "svt-3e-phenotype": { description: "Distinguer caractère héréditaire et effet de l’environnement.", mots: ["génotype", "phénotype", "héréditaire"] },
      "svt-3e-meiose": { description: "Expliquer la diversité des individus par le brassage des chromosomes.", mots: ["méiose", "gamète", "brassage", "23 chromosomes"] },
      "svt-3e-evolution": { description: "Expliquer l’évolution d’une population par le hasard et la sélection naturelle.", mots: ["sélection naturelle", "mutation", "hasard"] },
      "svt-3e-parente": { description: "Lire un arbre de parenté et situer l’être humain.", mots: ["ancêtre commun", "caractère partagé", "Homo sapiens"] },
      "svt-3e-microbes": { description: "Distinguer bactérie et virus, contamination et infection.", mots: ["bactérie", "virus", "contamination", "microbiote"] },
      "svt-3e-immunite": { description: "Décrire la phagocytose, les anticorps et les lymphocytes.", mots: ["phagocytose", "anticorps", "antigène", "lymphocyte"] },
      "svt-3e-vaccins": { description: "Associer un moyen de lutte à son action.", mots: ["vaccin", "antibiotique", "antiseptique", "résistance"] },
      "svt-3e-climat": { description: "Relier activités humaines, gaz à effet de serre et conséquences.", mots: ["effet de serre", "dioxyde de carbone", "atténuation", "adaptation"] },
      "svt-3e-ressources": { description: "Comparer des ressources et justifier un choix de gestion.", mots: ["fossile", "renouvelable", "épuisable"] },
      "pc-cm1-melanges": { description: "Distinguer les mélanges et choisir tamisage, décantation ou filtration.", mots: ["homogène", "hétérogène", "filtration", "décantation"] },
      "pc-cm1-dissolution": { description: "Trier les solides solubles ou non et connaître la saturation.", mots: ["soluble", "dissolution", "saturation"] },
      "pc-cm1-masse": { description: "Calculer la masse d’un contenu à partir du récipient plein et du récipient vide.", mots: ["masse", "tare", "balance", "gramme"] },
      "pc-cm1-deplacement": { description: "Calculer la distance et la durée d’un déplacement.", mots: ["distance", "durée", "chronomètre"] },
      "pc-cm1-ombres": { description: "Classer transparent, translucide et opaque, et expliquer la place d’une ombre.", mots: ["opaque", "transparent", "translucide", "ombre"] },
      "pc-cm1-lune": { description: "Nommer et ordonner les phases de la Lune.", mots: ["pleine lune", "nouvelle lune", "quartier", "croissant"] },
      "pc-cm1-objets": { description: "Associer un objet à un besoin et chaque partie à sa fonction.", mots: ["besoin", "fonction", "matériau"] },
      "pc-cm1-evolution-objets": { description: "Remettre dans l’ordre les étapes de l’évolution d’un objet.", mots: ["invention", "évolution", "usage"] },
      "pc-cm1-programme": { description: "Associer une instruction à son effet sur un robot.", mots: ["instruction", "robot", "programme"] },
      "pc-cm2-etats": { description: "Distinguer les états par leur forme et leur volume.", mots: ["forme propre", "volume propre", "gaz"] },
      "pc-cm2-materiaux": { description: "Distinguer les matériaux naturels de ceux qui sont transformés.", mots: ["matériau", "plastique", "métal", "bois"] },
      "pc-cm2-masse-volume": { description: "Convertir des unités de masse et savoir que la masse se conserve dans un mélange.", mots: ["masse", "volume", "kilogramme", "conservation"] },
      "pc-cm2-mouvements": { description: "Reconnaître un mouvement rectiligne ou circulaire selon le point de vue.", mots: ["rectiligne", "circulaire", "point de vue"] },
      "pc-cm2-formes-energie": { description: "Reconnaître énergie de pesanteur, énergie cinétique et énergie électrique.", mots: ["énergie cinétique", "pesanteur", "éolienne", "barrage"] },
      "pc-cm2-circuit": { description: "Connaître les éléments d’un circuit et les règles de sécurité.", mots: ["pile", "interrupteur", "lampe", "boucle"] },
      "pc-cm2-ombres": { description: "Distinguer les deux ombres et prévoir la place de l’ombre.", mots: ["ombre propre", "ombre portée", "source de lumière"] },
      "pc-cm2-objets": { description: "Comparer un objet à différentes époques et les besoins auxquels il répond.", mots: ["besoin", "innovation", "contexte"] },
      "pc-6e-materiaux": { description: "Trier des matériaux selon qu’ils conduisent la chaleur ou l’électricité, ou sont attirés par un aimant.", mots: ["conductivité", "aimant", "isolant"] },
      "pc-6e-changement-etat": { description: "Lire des relevés de température et reconnaître un palier.", mots: ["palier", "fusion", "ébullition", "100 °C"] },
      "pc-6e-masse-volume": { description: "Convertir des unités et utiliser la proportionnalité entre masse et volume.", mots: ["proportionnalité", "litre", "gramme"] },
      "pc-6e-melanges": { description: "Reconnaître un mélange, une dissolution, une solution saturée et la composition de l’air.", mots: ["saturation", "miscible", "diazote", "dioxygène"] },
      "pc-6e-securite": { description: "Associer un pictogramme décrit par son nom à un danger et à une précaution.", mots: ["corrosif", "inflammable", "toxique"] },
      "pc-6e-vitesse": { description: "Calculer une vitesse dans un mouvement uniforme à partir de la distance et de la durée.", mots: ["vitesse", "km/h", "mouvement uniforme"] },
      "pc-6e-terre-soleil": { description: "Relier la durée du jour à la rotation de la Terre et celle de l’année à sa révolution.", mots: ["rotation", "révolution", "axe des pôles", "saisons"] },
      "pc-6e-energies": { description: "Reconnaître les formes d’énergie et compléter une chaîne énergétique.", mots: ["chimique", "thermique", "électrique", "chaîne énergétique"] },
      "pc-6e-ressources": { description: "Classer des ressources en énergie et décrire leurs effets sur l’environnement.", mots: ["renouvelable", "pétrole", "Soleil", "uranium"] },
      "pc-6e-signaux": { description: "Reconnaître un signal sonore, lumineux ou électrique et l’information transmise.", mots: ["signal", "information", "feu de signalisation"] },
      "pc-5e-changements-etat": { description: "Nommer les changements d’état et dire ce que deviennent la masse et le volume.", mots: ["vaporisation", "liquéfaction", "sublimation", "masse conservée"] },
      "pc-5e-particules": { description: "Associer solide, liquide et gaz à la disposition des particules.", mots: ["compact", "ordonné", "dispersé"] },
      "pc-5e-solubilite": { description: "Utiliser soluté, solvant, soluble et miscible, et calculer une masse dissoute.", mots: ["soluté", "solvant", "miscible", "saturé"] },
      "pc-5e-corps-pur": { description: "Reconnaître un corps pur ou un mélange, par exemple avec un palier de température.", mots: ["corps pur", "mélange", "palier"] },
      "pc-5e-mouvement": { description: "Utiliser trajectoire, vitesse et point de vue.", mots: ["trajectoire", "uniforme", "accéléré", "ralenti"] },
      "pc-5e-vitesse": { description: "Calculer une vitesse, une distance ou une durée.", mots: ["v = d / t", "km/h", "m/s"] },
      "pc-5e-energie": { description: "Distinguer source et forme d’énergie et compléter une conversion.", mots: ["source", "forme", "conversion"] },
      "pc-5e-circuits": { description: "Distinguer les deux montages et prévoir l’effet d’une lampe dévissée.", mots: ["série", "dérivation", "boucle", "court-circuit"] },
      "pc-5e-lumiere": { description: "Distinguer source primaire et objet diffusant, et utiliser le rayon de lumière.", mots: ["source primaire", "objet diffusant", "rayon", "propagation rectiligne"] },
      "pc-5e-son": { description: "Savoir que le son a besoin de matière et connaître sa vitesse dans l’air.", mots: ["vibration", "propagation", "340 m/s"] },
      "pc-4e-masse-volumique": { description: "Calculer une masse volumique et identifier un matériau.", mots: ["ρ = m / V", "kg/m³", "g/mL"] },
      "pc-4e-formules": { description: "Donner la composition d’une molécule à partir de sa formule.", mots: ["H₂O", "CO₂", "O₂", "atome"] },
      "pc-4e-combustions": { description: "Reconnaître combustible, comburant et produits d’une combustion.", mots: ["combustible", "dioxygène", "réactif", "produit"] },
      "pc-4e-equations": { description: "Vérifier ou compléter une équation de réaction simple.", mots: ["équation", "réactif", "conservation des atomes"] },
      "pc-4e-air": { description: "Connaître la part de diazote et de dioxygène dans l’air.", mots: ["78 %", "21 %", "diazote", "gaz à effet de serre"] },
      "pc-4e-forces": { description: "Distinguer action de contact et action à distance et donner les caractéristiques d’une force.", mots: ["contact", "distance", "direction", "sens", "newton"] },
      "pc-4e-mouvement": { description: "Relier trajectoire et évolution de la vitesse selon l’observateur.", mots: ["rectiligne uniforme", "circulaire", "relativité"] },
      "pc-4e-tension-intensite": { description: "Utiliser les unités, les appareils de mesure et les lois dans un circuit.", mots: ["volt", "ampère", "voltmètre", "additivité"] },
      "pc-4e-ohm": { description: "Calculer une tension, une intensité ou une résistance avec U = R × I.", mots: ["U = R × I", "ohm", "résistance"] },
      "pc-4e-annee-lumiere": { description: "Utiliser la vitesse de la lumière et l’année-lumière pour une distance.", mots: ["300 000 km/s", "année-lumière"] },
      "pc-4e-son": { description: "Calculer une distance avec un écho et distinguer infrasons, sons audibles et ultrasons.", mots: ["hertz", "ultrason", "sonar"] },
      "pc-3e-atome": { description: "Donner le nombre de protons, de neutrons et d’électrons.", mots: ["proton", "neutron", "électron", "noyau"] },
      "pc-3e-ions": { description: "Distinguer atome et ion et associer un nom à une formule.", mots: ["cation", "anion", "Na⁺", "Cl⁻"] },
      "pc-3e-ph": { description: "Reconnaître une solution acide, neutre ou basique avec son pH.", mots: ["pH", "acide", "basique", "H⁺", "HO⁻"] },
      "pc-3e-acide-metal": { description: "Reconnaître les réactifs et les produits, dont le dihydrogène.", mots: ["dihydrogène", "fer", "réactif", "produit"] },
      "pc-3e-univers": { description: "Ordonner des objets et des distances, de l’atome à la galaxie.", mots: ["galaxie", "année-lumière", "puissance de 10"] },
      "pc-3e-poids-masse": { description: "Distinguer poids et masse et calculer avec P = m × g.", mots: ["P = m × g", "newton", "kilogramme"] },
      "pc-3e-gravitation": { description: "Décrire l’attraction entre deux corps et utiliser la loi fournie.", mots: ["interaction", "attraction", "à distance"] },
      "pc-3e-energie-cinetique": { description: "Calculer une énergie cinétique et relier vitesse et distance de freinage.", mots: ["Ec = ½ × m × v²", "joule", "sécurité routière"] },
      "pc-3e-conservation": { description: "Compléter un bilan d’énergie et reconnaître les conversions.", mots: ["énergie potentielle", "énergie mécanique", "bilan"] },
      "pc-3e-puissance": { description: "Calculer avec P = U × I et E = P × t.", mots: ["watt", "kilowattheure", "P = U × I", "E = P × t"] },
      "pc-3e-lois-circuit": { description: "Appliquer les lois des tensions et des intensités en série et en dérivation.", mots: ["maille", "nœud", "additivité"] },
      "pc-3e-signaux": { description: "Calculer une distance à partir de la durée d’un signal lumineux ou sonore.", mots: ["sonar", "aller-retour", "vitesse de propagation"] },
      "en-ce2-couleurs": { description: "Associer les couleurs et les nombres jusqu’à 12 à leur traduction.", mots: ["red", "blue", "one", "twelve"] },
      "en-ce2-animaux": { description: "Reconnaître le nom d’animaux familiers.", mots: ["dog", "cat", "bird", "horse"] },
      "en-ce2-famille": { description: "Reconnaître les mots de la famille.", mots: ["mother", "father", "sister", "brother"] },
      "en-ce2-saluer": { description: "Associer une question très simple à sa réponse.", mots: ["Hello", "What’s your name?", "My name is"] },
      "en-ce2-jours": { description: "Reconnaître et ordonner les jours en anglais.", mots: ["Monday", "Sunday", "today"] },
      "en-cm1-classe": { description: "Comprendre les mots de la classe et les consignes courantes.", mots: ["pencil", "book", "Open", "Listen"] },
      "en-cm1-corps": { description: "Associer les parties du corps et les vêtements à leur traduction.", mots: ["head", "hand", "shoes", "T-shirt"] },
      "en-cm1-nourriture": { description: "Reconnaître des aliments et dire ce qu’on aime.", mots: ["apple", "bread", "I like", "I don’t like"] },
      "en-cm1-date": { description: "Reconnaître les mois, les saisons et le temps qu’il fait.", mots: ["January", "summer", "It’s raining"] },
      "en-cm1-nombres": { description: "Passer du nombre en chiffres au nombre en lettres.", mots: ["thirteen", "thirty", "forty"] },
      "en-cm1-have-got": { description: "Choisir am, is, are, have ou has dans une phrase simple.", mots: ["I am", "he is", "I have"] },
      "en-cm1-can": { description: "Dire ce qu’on sait faire ou non.", mots: ["can", "can’t", "swim", "ride a bike"] },
      "en-cm1-quotidien": { description: "Reconnaître les verbes de la journée.", mots: ["get up", "eat", "go to school", "sleep"] },
      "en-cm1-questions": { description: "Associer une question à la bonne réponse.", mots: ["How old are you?", "Where do you live?"] },
      "en-cm2-portrait": { description: "Utiliser les mots de l’apparence et du caractère.", mots: ["tall", "small", "kind", "funny"] },
      "en-cm2-maison": { description: "Dire où se trouve un objet dans la maison.", mots: ["kitchen", "bedroom", "in", "on", "under"] },
      "en-cm2-ville": { description: "Reconnaître les lieux de la ville et les moyens de transport.", mots: ["shop", "school", "bus", "by train"] },
      "en-cm2-nombres-heure": { description: "Lire un nombre ou une heure en anglais.", mots: ["half past", "o’clock", "hundred"] },
      "en-cm2-loisirs": { description: "Associer un loisir à sa traduction et parler de ses goûts.", mots: ["play football", "read", "I love", "I hate"] },
      "en-cm2-be": { description: "Compléter avec am, is ou are, à la forme affirmative ou négative.", mots: ["am", "is", "are", "isn’t"] },
      "en-cm2-pluriel": { description: "Former le pluriel avec -s et utiliser a ou an.", mots: ["-s", "a", "an", "two cats"] },
      "en-cm2-negation": { description: "Reconnaître et transformer une phrase simple.", mots: ["don’t", "Do you", "not"] },
      "en-cm2-imperatif": { description: "Comprendre l’impératif, affirmatif ou négatif.", mots: ["Stop", "Don’t run", "Turn left"] },
      "en-cm2-lire": { description: "Lire une carte postale ou un message de quelques phrases et répondre.", mots: ["postcard", "message", "information"] },
      "en-6e-famille": { description: "Utiliser les mots de la famille et les nationalités anglophones.", mots: ["cousin", "aunt", "Scottish", "Irish"] },
      "en-6e-portrait": { description: "Décrire une personne avec des adjectifs.", mots: ["curly hair", "shy", "friendly"] },
      "en-6e-quotidien": { description: "Utiliser les mots des habitudes et de la maison.", mots: ["wake up", "have breakfast", "living-room"] },
      "en-6e-paysages": { description: "Utiliser les mots de la géographie et du paysage.", mots: ["island", "mountain", "coast", "river"] },
      "en-6e-contes": { description: "Reconnaître les mots des contes.", mots: ["once upon a time", "witch", "castle", "dragon"] },
      "en-6e-emotions": { description: "Associer une émotion à une situation.", mots: ["happy", "scared", "angry", "tired"] },
      "en-6e-be-have": { description: "Conjuguer be et have dans des phrases simples.", mots: ["am", "is", "are", "has"] },
      "en-6e-present-simple": { description: "Ajouter -s à la 3e personne et utiliser don’t ou doesn’t.", mots: ["he sleeps", "she goes", "doesn’t"] },
      "en-6e-can-must": { description: "Exprimer une capacité, une obligation ou une interdiction.", mots: ["can", "must", "mustn’t"] },
      "en-6e-possessifs": { description: "Choisir my, your, his, her… et utiliser ’s.", mots: ["his", "her", "their", "Greg’s friend"] },
      "en-6e-pronoms": { description: "Remplacer un nom par le bon pronom.", mots: ["he", "him", "they", "them"] },
      "en-6e-pluriels": { description: "Choisir a, the, this, these… et former un pluriel irrégulier.", mots: ["children", "feet", "this", "these", "there are"] },
      "en-6e-prepositions": { description: "Choisir on, in, under, between, at…", mots: ["in December", "on Saturday", "under"] },
      "en-6e-questions": { description: "Choisir who, what, where, when, why ou how.", mots: ["who", "where", "when", "how old"] },
      "en-6e-lire": { description: "Lire un texte simple et répondre à des questions.", mots: ["information", "texte", "repérer"] },
      "en-5e-ecole": { description: "Utiliser les mots de l’emploi du temps et des clubs.", mots: ["timetable", "subject", "club", "hobby"] },
      "en-5e-saisons": { description: "Utiliser les mots de la météo et de la nature.", mots: ["weather", "season", "forest", "hill"] },
      "en-5e-cuisine": { description: "Utiliser les mots de la cuisine et des repas.", mots: ["recipe", "dish", "fork", "ingredients"] },
      "en-5e-voyage": { description: "Utiliser les mots du voyage.", mots: ["trip", "coach", "underground", "journey"] },
      "en-5e-royaume-uni": { description: "Connaître les quatre nations, leurs capitales et quelques symboles.", mots: ["England", "Scotland", "Wales", "Northern Ireland"] },
      "en-5e-present-ing": { description: "Choisir entre une habitude et une action en cours.", mots: ["every day", "now", "is wearing"] },
      "en-5e-preterit": { description: "Utiliser was, were et les verbes réguliers et irréguliers courants.", mots: ["was", "watched", "went", "saw"] },
      "en-5e-futur": { description: "Utiliser will et be going to.", mots: ["will", "be going to", "tomorrow"] },
      "en-5e-modaux": { description: "Choisir le modal qui convient : capacité, obligation, conseil.", mots: ["can", "must", "should", "could"] },
      "en-5e-comparatifs": { description: "Comparer avec -er than, more… than, as… as, the best.", mots: ["longer than", "more famous than", "the best"] },
      "en-5e-quantifieurs": { description: "Choisir le quantifieur selon le nom.", mots: ["much", "many", "some"] },
      "en-5e-frequence": { description: "Placer always, often, sometimes ou never.", mots: ["always", "often", "never"] },
      "en-5e-connecteurs": { description: "Choisir and, but, or, so, first, then.", mots: ["but", "so", "then", "because"] },
      "en-5e-lire": { description: "Lire un texte court et retrouver les informations importantes.", mots: ["qui", "où", "quand", "quoi"] },
      "en-4e-sport": { description: "Utiliser les mots du sport et des compétitions.", mots: ["team", "coach", "pitch", "goal"] },
      "en-4e-ville": { description: "Décrire un lieu urbain ou rural.", mots: ["suburbs", "downtown", "neighbourhood", "countryside"] },
      "en-4e-inventions": { description: "Utiliser les mots de l’innovation.", mots: ["inventor", "discover", "improve", "create"] },
      "en-4e-present-ing": { description: "Choisir le présent qui convient.", mots: ["usually", "at the moment", "-ing"] },
      "en-4e-irreguliers": { description: "Donner le prétérit des verbes irréguliers courants.", mots: ["went", "took", "bought", "found"] },
      "en-4e-preterit-question": { description: "Utiliser did et didn’t.", mots: ["did", "didn’t", "Did you"] },
      "en-4e-preterit-ing": { description: "Distinguer une action qui durait et une action soudaine.", mots: ["was playing", "when", "while"] },
      "en-4e-present-perfect": { description: "Relier le passé au présent avec for, since, ever et never.", mots: ["have", "since", "for", "ever"] },
      "en-4e-futur": { description: "Choisir will, be going to ou be + -ing.", mots: ["will", "going to", "tonight"] },
      "en-4e-conditionnel": { description: "Compléter une phrase avec If et would.", mots: ["would", "if", "If I were"] },
      "en-4e-modaux": { description: "Exprimer la probabilité, l’obligation ou la permission.", mots: ["may", "must", "can"] },
      "en-4e-comparatifs": { description: "Utiliser le comparatif et le superlatif, réguliers ou non.", mots: ["taller than", "the most", "better", "worse"] },
      "en-4e-relatives": { description: "Relier deux phrases avec le bon pronom relatif.", mots: ["who", "which", "proposition relative"] },
      "en-4e-lire": { description: "Lire un texte et justifier une réponse.", mots: ["récit", "article", "justifier"] },
      "en-3e-travail": { description: "Utiliser les mots des métiers et de la candidature.", mots: ["job interview", "apply for", "earn", "work experience"] },
      "en-3e-engagement": { description: "Utiliser les mots de l’engagement et des causes.", mots: ["support", "protest", "fight for", "environment"] },
      "en-3e-medias": { description: "Utiliser les mots de l’information et de la publicité.", mots: ["fake news", "newspaper", "ad", "influence"] },
      "en-3e-caractere": { description: "Utiliser des adjectifs de caractère précis et leurs contraires.", mots: ["reliable", "selfish", "hard-working", "sensitive"] },
      "en-3e-preterit": { description: "Choisir prétérit simple, prétérit en be + -ing ou present perfect.", mots: ["did", "was -ing", "have done"] },
      "en-3e-futur": { description: "Choisir entre will et be going to.", mots: ["will", "be going to"] },
      "en-3e-hypothese": { description: "Compléter If + présent… will et If + prétérit… would.", mots: ["if", "will", "would"] },
      "en-3e-modaux": { description: "Donner un conseil ou exprimer une possibilité.", mots: ["should", "could", "might"] },
      "en-3e-passif": { description: "Reconnaître et former le passif au présent et au prétérit.", mots: ["is made", "was built", "by"] },
      "en-3e-comparatifs": { description: "Comparer avec précision.", mots: ["as… as", "less", "the most", "the best"] },
      "en-3e-relatives": { description: "Choisir who, which, that, where ou whose.", mots: ["who", "which", "that"] },
      "en-3e-discours": { description: "Rapporter des paroles avec say, tell ou ask.", mots: ["said", "told", "asked if"] },
      "en-3e-connecteurs": { description: "Choisir but, however, whereas, so, because, although.", mots: ["however", "whereas", "although"] },
      "en-3e-lire": { description: "Lire un texte et retrouver l’essentiel et l’implicite.", mots: ["idée principale", "implicite", "point de vue"] },
      "emc-cp-emotions": { description: "Nommer joie, tristesse, peur, colère, dégoût et surprise dans une situation.", mots: ["joie", "colère", "peur", "tristesse"] },
      "emc-cp-regles": { description: "Dire ce qui est permis ou interdit et pourquoi la règle protège.", mots: ["règle", "droit", "devoir"] },
      "emc-cp-adultes": { description: "Associer chaque adulte de l’école à son rôle.", mots: ["directeur", "enseignant", "cantine"] },
      "emc-cp-dangers": { description: "Choisir le bon comportement face à un danger, à l’école ou dans la rue.", mots: ["danger", "piéton", "prudence"] },
      "emc-cp-droits-enfant": { description: "Connaître quelques droits de l’enfant.", mots: ["école", "être soigné", "être protégé"] },
      "emc-cp-symboles": { description: "Reconnaître le drapeau français et l’hymne national.", mots: ["drapeau", "bleu blanc rouge", "Marseillaise"] },
      "emc-ce1-empathie": { description: "Choisir une réponse adaptée à ce que ressent l’autre.", mots: ["empathie", "écouter", "consoler"] },
      "emc-ce1-entraide": { description: "Reconnaître des gestes d’entraide et de solidarité.", mots: ["entraide", "solidarité", "fraternité"] },
      "emc-ce1-harcelement": { description: "Distinguer auteur, cible et témoin, et savoir à qui en parler.", mots: ["témoin", "cible", "en parler"] },
      "emc-ce1-civilite": { description: "Choisir les mots et les gestes qui conviennent.", mots: ["bonjour", "merci", "respect"] },
      "emc-ce1-alerter": { description: "Connaître les numéros d’urgence et savoir quoi dire.", mots: ["15", "17", "18", "112"] },
      "emc-ce1-devise": { description: "Connaître Liberté, Égalité, Fraternité et les symboles de la République.", mots: ["liberté", "égalité", "fraternité", "Marianne"] },
      "emc-ce1-laicite": { description: "Savoir que chacun est libre de croire ou de ne pas croire.", mots: ["laïcité", "liberté", "respect"] },
      "emc-ce2-bien-commun": { description: "Distinguer l’intérêt d’une personne et l’intérêt de tous.", mots: ["bien commun", "intérêt général"] },
      "emc-ce2-services": { description: "Associer un service ou une association à son rôle.", mots: ["pompier", "hôpital", "association"] },
      "emc-ce2-ecogestes": { description: "Choisir un geste qui protège l’environnement.", mots: ["trier", "économiser", "biodiversité"] },
      "emc-ce2-president": { description: "Savoir qui est le chef de l’État et comment il est élu.", mots: ["président", "élection", "vote"] },
      "emc-ce2-maire": { description: "Connaître le rôle du maire et de la mairie.", mots: ["maire", "commune", "état civil"] },
      "emc-ce2-devise": { description: "Associer liberté, égalité et fraternité à des situations.", mots: ["liberté", "égalité", "fraternité"] },
      "emc-cm1-civisme": { description: "Reconnaître un comportement civique ou une incivilité.", mots: ["civisme", "incivilité", "respect"] },
      "emc-cm1-numerique": { description: "Choisir un bon comportement sur Internet et reconnaître une source.", mots: ["source", "cyberviolence", "mot de passe"] },
      "emc-cm1-dignite": { description: "Repérer une situation de discrimination.", mots: ["égalité", "dignité", "discrimination"] },
      "emc-cm1-fraternite": { description: "Distinguer égoïsme et altruisme et tenir compte de l’avis des autres.", mots: ["fraternité", "altruisme", "égoïsme"] },
      "emc-cm1-democratie": { description: "Définir démocratie et suffrage direct.", mots: ["démocratie", "suffrage", "citoyen"] },
      "emc-cm2-citoyen": { description: "Distinguer droits civils et droits politiques, et connaître la majorité.", mots: ["citoyen", "nationalité", "droit de vote", "18 ans"] },
      "emc-cm2-devoirs": { description: "Connaître des devoirs : respecter la loi, payer l’impôt.", mots: ["impôt", "loi", "devoir"] },
      "emc-cm2-symboles": { description: "Associer un symbole à la République ou à l’Union européenne.", mots: ["Marianne", "14 juillet", "drapeau européen"] },
      "emc-cm2-libertes": { description: "Connaître des libertés et leurs limites.", mots: ["liberté d’expression", "Déclaration de 1789", "loi"] },
      "emc-cm2-laicite": { description: "Distinguer ce que la laïcité permet et interdit.", mots: ["croyance", "liberté de conscience", "neutralité"] },
      "emc-cm2-discriminations": { description: "Reconnaître stéréotype, préjugé, racisme, antisémitisme, sexisme et harcèlement.", mots: ["stéréotype", "préjugé", "racisme"] },
      "emc-6e-representants": { description: "Connaître le rôle d’un délégué et d’un élu.", mots: ["délégué", "vote", "représentant"] },
      "emc-6e-echelles": { description: "Associer un échelon à ses missions.", mots: ["commune", "département", "région", "État"] },
      "emc-6e-interet-general": { description: "Distinguer intérêt général et intérêt particulier.", mots: ["intérêt général", "générations futures"] },
      "emc-6e-vie-privee": { description: "Reconnaître une donnée personnelle et protéger sa vie privée en ligne.", mots: ["donnée personnelle", "trace numérique", "intimité"] },
      "emc-5e-egalite-femmes-hommes": { description: "Connaître des droits conquis et des inégalités qui demeurent.", mots: ["1944", "parité", "stéréotype de genre"] },
      "emc-5e-discrimination": { description: "Reconnaître une discrimination au sens de la loi.", mots: ["délit", "handicap", "racisme", "antisémitisme"] },
      "emc-5e-harcelement": { description: "Reconnaître un harcèlement et savoir réagir.", mots: ["harcèlement", "témoin", "3018"] },
      "emc-5e-solidarite": { description: "Distinguer solidarité entre personnes, solidarité nationale et solidarité internationale.", mots: ["association", "Sécurité sociale", "ONG"] },
      "emc-4e-libertes": { description: "Classer des libertés et leur donner un exemple.", mots: ["liberté de la presse", "réunion", "association"] },
      "emc-4e-limites": { description: "Expliquer pourquoi la loi encadre les libertés.", mots: ["ordre public", "injure", "liberté des autres"] },
      "emc-4e-justice": { description: "Associer un tribunal ou un acteur à son rôle.", mots: ["juge", "avocat", "tribunal", "appel"] },
      "emc-4e-defense": { description: "Associer police, gendarmerie, pompiers et armée à leurs missions.", mots: ["sûreté", "armée", "cyberdéfense"] },
      "emc-3e-constitution": { description: "Distinguer pouvoir exécutif, législatif et judiciaire.", mots: ["exécutif", "législatif", "judiciaire", "Parlement"] },
      "emc-3e-parcours-loi": { description: "Ordonner les étapes du vote d’une loi.", mots: ["projet de loi", "Assemblée nationale", "Sénat", "promulgation"] },
      "emc-3e-europe": { description: "Connaître le Parlement, la Commission et la citoyenneté européenne.", mots: ["Parlement européen", "Commission", "citoyenneté"] },
      "emc-3e-information": { description: "Distinguer fait, opinion, croyance et fausse information.", mots: ["source", "complotisme", "sondage"] },
      "emc-3e-engagement": { description: "Distinguer les élections et les formes d’engagement.", mots: ["élection", "syndicat", "association", "manifestation"] }
    };
  }
});

// orchestrator/agent.js
var require_agent = __commonJS({
  "orchestrator/agent.js"(exports, module) {
    var { bonnesIndices, limiterChoix } = require_rendu();
    var { lireDocument } = require_sans_lecture();
    function normaliserExercice(ex) {
      if (!ex || !Array.isArray(ex.items) || !["qcm", "entourer"].includes(ex.type)) return ex;
      return { ...ex, items: ex.items.map((it) => {
        if (!it || !Array.isArray(it.choix)) return it;
        const item = { ...it, bonnes: bonnesIndices(it) };
        return ex.type === "qcm" ? limiterChoix(item) : item;
      }) };
    }
    var estTexte = (v) => typeof v === "string" && v.trim() !== "";
    var textes = (v) => Array.isArray(v) && v.length > 0 && v.every(estTexte);
    var indexOk = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
    var choixOk = (it) => estTexte(it.question) && textes(it.choix) && it.choix.length >= 2 && Array.isArray(it.bonnes) && it.bonnes.length > 0 && it.bonnes.every((b) => indexOk(b, it.choix.length));
    var pairesOk = (it) => textes(it.gauche) && textes(it.droite) && Array.isArray(it.paires) && it.paires.length > 0 && it.paires.every((p) => Array.isArray(p) && p.length === 2 && indexOk(p[0], it.gauche.length) && indexOk(p[1], it.droite.length));
    var segmentsOk = (s, cle) => Array.isArray(s) && s.length > 0 && s.every((x) => typeof x === "string" || x && estTexte(x[cle])) && s.some((x) => x && typeof x === "object");
    var VERIF_ITEM = {
      texte_a_trous: (it) => segmentsOk(it.segments, "trou"),
      qcm: choixOk,
      entourer: choixOk,
      calcul: (it) => estTexte(it.operation) && estTexte(it.reponse),
      vrai_faux: (it) => estTexte(it.affirmation) && typeof it.reponse === "boolean",
      association: pairesOk,
      frise: pairesOk,
      legende: pairesOk,
      reponse_courte: (it) => estTexte(it.question) && estTexte(it.reponse),
      surligner: (it) => segmentsOk(it.segments, "cible"),
      barrer_intrus: (it) => textes(it.liste) && it.liste.length >= 3 && indexOk(it.intrus, it.liste.length),
      colorier: (it) => Array.isArray(it.code) && it.code.length >= 2 && textes(it.elements) && Array.isArray(it.reponses) && it.reponses.length === it.elements.length && it.reponses.every((x) => indexOk(x, it.code.length))
    };
    function itemValide(type, it) {
      const verif = VERIF_ITEM[type];
      return !!(it && typeof it === "object" && (!verif || verif(it)));
    }
    function texteSimple(t) {
      return String(t || "").replace(/^\s{0,3}#{1,6}\s*/gm, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|[^*])\*(?!\s)([^*\n]+?)\*(?!\*)/g, "$1$2").replace(/^\s*[-*]\s+/gm, "• ").replace(/\n{3,}/g, "\n\n").trim();
    }
    var cleMistral = () => process.env.MISTRAL_API_KEY || "";
    var MODELE_RELECTURE = process.env.MISTRAL_MODELE_RELECTURE || "mistral-large-latest";
    var JETONS_RELECTURE = 16e3;
    var DUREE_RELECTURE_MS = 2e5;
    var MODELE_LECON = process.env.MISTRAL_MODELE_LECON || "mistral-medium-latest";
    var EXOEDUC_URL = process.env.EXOEDUC_URL || process.env.EXOEDUC_API_URL || "https://numeduc.fr/api/exoeduc";
    var TEXTEDUC_URL = process.env.TEXTEDUC_URL || process.env.TEXTEDUC_API_URL || "https://texteduc.numeduc.fr";
    var SCAN_URL = process.env.SCAN_URL || process.env.SCAN_API_URL || "https://numeduc.fr/api/scan";
    var NOTIONS_INDEX = Object.fromEntries(require_notions().map((n) => [n.id, { matiere: n.matiere, niveau: n.niveau, titre: n.titre, types: n.types || [] }]));
    var { messagesRelecture, appliquerRelecture } = require_relecture_lecon();
    var COMPETENCES = require_competences();
    var TYPE_MAP = {
      "Texte à trous": "texte_a_trous",
      "QCM": "qcm",
      "Calcul": "calcul",
      "Vrai ou faux": "vrai_faux",
      "Relier": "association",
      "Réponse courte": "reponse_courte",
      "Entourer": "entourer",
      "Surligner": "surligner",
      "Barrer l'intrus": "barrer_intrus",
      "Relier les dates et les événements": "dates",
      "Colorier": "colorier",
      "Légende": "legende"
    };
    var LECON_PAR_CLASSE = {
      CP: "1 ou 2 parties, 4 à 6 phrases en tout, de 8 mots au plus, avec des mots que l’élève sait lire. Pas de question de départ. 1 ou 2 mots expliqués",
      CE1: "2 parties, 6 à 8 phrases en tout, de 10 mots au plus, vocabulaire de tous les jours. 1 ou 2 mots expliqués",
      CE2: "2 parties, 8 à 10 phrases courtes en tout, vocabulaire simple. 2 ou 3 mots expliqués",
      CM1: "2 ou 3 parties, 10 à 14 phrases courtes en tout. 2 à 4 mots expliqués",
      CM2: "2 ou 3 parties, 12 à 16 phrases courtes en tout. 3 ou 4 mots expliqués",
      "6e": "3 parties, 14 à 18 phrases courtes en tout. 3 à 5 mots expliqués",
      "5e": "3 parties, 15 à 20 phrases en tout. 3 à 5 mots expliqués",
      "4e": "3 parties, 16 à 22 phrases en tout. 4 à 6 mots expliqués",
      "3e": "3 parties, 18 à 24 phrases en tout. 4 à 6 mots expliqués",
      "2de": "3 ou 4 parties, 20 à 28 phrases en tout, vocabulaire précis de la matière. 4 à 6 mots expliqués",
      "1re": "3 ou 4 parties, 22 à 30 phrases en tout, vocabulaire précis de la matière. 4 à 6 mots expliqués",
      Tle: "3 ou 4 parties, 24 à 32 phrases en tout, vocabulaire précis de la matière. 4 à 6 mots expliqués"
    };
    var programmeDe = (notions) => notions.map((n) => {
      const c = COMPETENCES[n.id] || {};
      return `- ${libelleNotion(n)}${c.description ? ` : ${c.description}` : ""}${(c.mots || []).length ? ` Mots clés : ${c.mots.join(", ")}.` : ""}`;
    }).join("\n");
    function consignesLecon(niveau, mode) {
      return `"lecon": {"question": "la question à laquelle la leçon répond", "parties": [{"titre": "…", "texte": "…"}], "mots": [{"mot": "…", "definition": "…"}], "retiens": "…"}
Règles de la leçon :
- Elle est écrite pour l'élève, pas pour l'enseignant. Classe de ${niveau || "collège"} : ${LECON_PAR_CLASSE[niveau] || LECON_PAR_CLASSE["6e"]}.
- Elle traite chaque notion choisie et fait acquérir ce que le programme en attend (voir la liste), car les exercices portent dessus. ${mode === "seul" ? "Si les documents ne permettent pas de traiter une notion, ne la traite pas." : "Si une notion demande de distinguer ou de comparer, fais des parties séparées pour chaque élément."}
- Titres courts et clairs, sans numéro. Phrases reliées entre elles (d'abord, ensuite, car, donc) : une explication suivie, pas une liste de faits.
- Un événement ou une idée s'explique (qui, pourquoi, conséquence) ou ne se cite pas. Aucune phrase ambiguë.
- En maths, en français et en langue : la règle, puis un exemple traité pas à pas.
- "mots" : les mots difficiles réellement employés dans la leçon, avec une définition simple${mode === "aucun" ? "" : ", reprise des documents quand ils la donnent"}.
- "retiens" : 1 à 3 phrases qui répondent à la question.
- Texte simple, sans Markdown.`;
    }
    function assemblerLecon(l) {
      if (typeof l === "string") return texteSimple(l);
      if (!l || typeof l !== "object") return "";
      const t = (v) => typeof v === "string" ? texteSimple(v) : Array.isArray(v) ? texteSimple(v.filter((x) => typeof x === "string").join("\n")) : "";
      const uneLigne = (v) => t(v).replace(/\s+/g, " ");
      const parties = (Array.isArray(l.parties) ? l.parties : []).filter((p) => p && t(p.texte));
      const mots = (Array.isArray(l.mots) ? l.mots : []).filter((m2) => m2 && t(m2.mot) && t(m2.definition));
      if (!parties.length) return t(l.texte) || t(l.retiens);
      return [
        uneLigne(l.question),
        ...parties.map((p, i) => {
          const titre = uneLigne(p.titre).replace(/^\d+\s*[.)]\s*/, "");
          return `${titre ? `# ${parties.length > 1 ? `${i + 1}. ` : ""}${titre}
` : ""}${t(p.texte)}`;
        }),
        mots.length ? `# Les mots à connaître
${mots.map((m2) => `${uneLigne(m2.mot)} : ${uneLigne(m2.definition)}`).join("\n")}` : "",
        t(l.retiens) ? `# Je retiens
${t(l.retiens)}` : ""
      ].filter(Boolean).join("\n\n");
    }
    function datesAbsentes(texte, source) {
      const trouver = (t) => [
        ...[...String(t).matchAll(/(?<=(?:^|[^\p{L}])(?:en|vers|depuis|dès)\s)\d{3,4}(?![\d,.]*\d)|(?<!\d)\d{1,4}(?=\s+(?:av|avant|ap|apr|après)\.?\s+J)/giu)].map((m2) => m2[0]),
        ...[...String(t).matchAll(/(?<!\p{L})([IVX]+)(?:er|e|ème)\s+siècle/giu)].map((m2) => `${m2[1].toUpperCase()}e siècle`)
      ];
      const nombres = new Set(String(source).match(/\d+/g) || []);
      const siecles = new Set([...String(source).matchAll(/(?<!\p{L})([IVX]+)(?:er|e|ème)(?!\p{L})/giu)].map((m2) => `${m2[1].toUpperCase()}e siècle`));
      return [...new Set(trouver(texte))].filter((d) => /^\d/.test(d) ? !nombres.has(d) : !siecles.has(d));
    }
    function extraireTexte(content) {
      if (typeof content === "string") return content;
      if (Array.isArray(content)) return content.map((part) => part.text || part.content || "").join("");
      return String(content || "");
    }
    var appelReseau = (...a) => fetch(...a);
    async function appelMistral(messages, timeout = 9e4, json = false, appeler = appelReseau, options = {}) {
      const res = await appeler("https://api.mistral.ai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${cleMistral()}` },
        body: JSON.stringify({ model: MODELE_LECON, messages, ...options, ...json ? { response_format: { type: "json_object" } } : {} }),
        signal: AbortSignal.timeout(timeout)
      });
      if (!res.ok) throw new Error(`l’IA n’a pas répondu (erreur ${res.status})`);
      const data = await res.json();
      return extraireTexte(data.choices[0].message.content);
    }
    async function outilScan(imageBase64, appeler = appelReseau) {
      const res = await appeler(SCAN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: imageBase64 }),
        signal: AbortSignal.timeout(12e4)
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error?.message || `lecture de la photo impossible (erreur ${res.status})`);
      return data.texte;
    }
    async function outilAdapterTexte2(texte, kind, options, appeler = appelReseau) {
      const res = await appeler(`${TEXTEDUC_URL}/api/adapt`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Origin": TEXTEDUC_URL, "Referer": TEXTEDUC_URL + "/" },
        body: JSON.stringify({ kind, text: texte, ...options ? { options } : {} }),
        signal: AbortSignal.timeout(9e4)
      });
      if (!res.ok) throw new Error(`TextEduc : erreur HTTP ${res.status}`);
      return res.json();
    }
    function orientationDocument(prepa, demande) {
      if (!prepa) return void 0;
      const titre = String(demande.documents && demande.documents.titre || "").slice(0, 150) || void 0;
      if (prepa.theme || prepa.faits) return { ...titre ? { document: titre } : {}, ...prepa.theme ? { texte: couper(prepa.theme, 300) } : {}, ...prepa.faits ? { faits: couper(prepa.faits, 3e3) } : {} };
      if (prepa.extrait) return { ...titre ? { document: titre } : {}, extrait: couper(prepa.extrait, 1500) };
      return void 0;
    }
    function couper(t, max) {
      const x = String(t || "").trim();
      if (x.length <= max) return x;
      const bout = x.slice(0, max);
      const fin = Math.max(bout.lastIndexOf(". "), bout.lastIndexOf("\n"), bout.lastIndexOf("."));
      return (fin > max / 3 ? bout.slice(0, fin + 1) : bout).trim();
    }
    function typeExercice(demande, notion) {
      const codes = Object.values(TYPE_MAP);
      if (/^frise$/i.test(demande)) demande = "dates";
      const type = TYPE_MAP[demande] || (codes.includes(demande) ? demande : null);
      const permis = notion && notion.types || [];
      if (permis.length && !permis.includes(type)) return permis[0];
      return type || "qcm";
    }
    async function outilGenererExercice(exo, orientation, appeler = appelReseau) {
      if (!exo || typeof exo !== "object") throw new Error("Exercice invalide dans le plan de l’agent");
      const notionInfo = NOTIONS_INDEX[exo.notionId];
      if (!notionInfo) throw new Error(`notion inconnue du programme : ${exo.notionId}`);
      const type = typeExercice(exo.type, notionInfo);
      const body = {
        niveau: notionInfo.niveau,
        matiere: notionInfo.matiere,
        notionId: exo.notionId,
        ...type === "dates" ? { type: "association", variante: "dates" } : { type },
        nbItems: Math.min(exo.nbQuestions || 5, 15),
        ...orientation ? { orientation } : {}
      };
      const res = await appeler(EXOEDUC_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // La relecture des questions peut durer plusieurs minutes (370 s au plus côté ExoEduc)
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(39e4)
      });
      const data = await res.json();
      if (!res.ok || data.erreur) throw new Error(data.erreur || `création de l’exercice impossible (erreur ${res.status})`);
      return { exercice: data.exercice, relecture: data.relecture };
    }
    var LIMITE_DOCUMENTS = 6e4;
    function texteDesFichiers(demande) {
      return (demande.documents && demande.documents.fichiers || []).filter((f) => f.contenuBase64 && /\.(txt|csv|md)$/i.test(f.nom || "")).map((f) => Buffer.from(f.contenuBase64, "base64").toString("utf-8").trim()).filter(Boolean).join("\n");
    }
    function texteInitial(demande) {
      return [demande.documents && demande.documents.texte, texteDesFichiers(demande)].filter(Boolean).join("\n");
    }
    async function lireDocuments(demande, logs, appeler) {
      const docs = [];
      const d = demande.documents || {};
      if (d.texte && String(d.texte).trim()) docs.push({ nom: "Texte collé", texte: String(d.texte).trim() });
      for (const f of d.fichiers || []) {
        try {
          if (f.erreur) throw new Error(f.erreur);
          if (typeof f.texte === "string") {
            docs.push({ nom: f.nom || "Document", texte: f.texte.trim() });
            logs.push(`Document lu : ${f.nom}`);
          } else if (f.imageBase64) {
            docs.push({ nom: f.nom || "Photo", texte: String(await outilScan(f.imageBase64, appeler) || "").trim() });
            logs.push(`Photo lue : ${f.nom}`);
          } else if (f.contenuBase64) {
            docs.push({ nom: f.nom || "Document", texte: await lireDocument(f.nom, f.contenuBase64) });
            logs.push(`Document lu : ${f.nom}`);
          }
        } catch (e) {
          logs.push(`Échec de lecture de ${f.nom} : ${e.message}`);
        }
      }
      return docs.filter((x) => x.texte);
    }
    function documentsPourIA(docs) {
      let reste = LIMITE_DOCUMENTS;
      let coupe = false;
      const parties = docs.map((x) => {
        const t = x.texte.slice(0, Math.max(0, reste));
        if (t.length < x.texte.length) coupe = true;
        reste -= t.length;
        return t ? `=== Document : ${x.nom} ===
${t}` : "";
      }).filter(Boolean);
      return { texte: parties.join("\n\n"), coupe };
    }
    function notionsDe(demande) {
      const o = demande.options || {};
      const ids = [...Array.isArray(o.notions) ? o.notions : [], o.notion, ...(demande.exercices || []).map((e) => e.notionId)].filter((id) => id && NOTIONS_INDEX[id]);
      return [...new Set(ids)].slice(0, 6).map((id) => ({ id, ...NOTIONS_INDEX[id] }));
    }
    var MATIERES_LIBELLES = {
      francais: "Français",
      maths: "Mathématiques",
      questionner_le_monde: "Questionner le monde",
      histoire_geo: "Histoire-géographie",
      svt: "SVT",
      physique_chimie: "Physique-chimie",
      emc: "EMC",
      ses: "SES",
      philosophie: "Philosophie",
      anglais: "Anglais"
    };
    var libelleNotion = (n) => `${n.titre} (${MATIERES_LIBELLES[n.matiere] || n.matiere}, ${n.niveau})`;
    async function preparer(demande, docs, notions, logs, appeler) {
      const avecLecon = /lecon/.test(demande.production || "");
      const mode = !docs.length ? "aucun" : demande.documents.mode === "mix" ? "mix" : "seul";
      if (mode === "aucun" && !avecLecon) return null;
      const niveau = notions[0] && notions[0].niveau || demande.options && demande.options.niveau || "";
      const programme = `Notions choisies et attendus du programme :
${programmeDe(notions) || "- non précisées"}`;
      if (!cleMistral()) {
        if (mode === "aucun") {
          logs.push("Leçon non rédigée : IA non configurée");
          return null;
        }
        const tout = docs.map((x) => x.texte).join("\n\n");
        return mode === "mix" ? { lecon: avecLecon ? tout : "", theme: couper(tout.replace(/\s+/g, " "), 300), faits: couper(tout, 3e3), mode } : { lecon: avecLecon ? tout : "", extrait: couper(tout, 1500), mode };
      }
      const { texte: documents, coupe } = documentsPourIA(docs);
      if (coupe) logs.push(`Documents très longs : seuls les ${LIMITE_DOCUMENTS.toLocaleString("fr")} premiers caractères ont été lus`);
      const lecon = avecLecon ? consignesLecon(niveau, mode) : '"lecon": ""';
      const absentes = notions.length ? '\n- "notions_absentes": les numéros des notions choisies (1 pour la première de la liste) que les documents ne traitent pas du tout, [] si toutes sont traitées' : "";
      const consignes = {
        aucun: `Rédige la leçon avec tes connaissances, exactes et conformes au programme de l'Éducation nationale.
${programme}

Réponds en JSON, avec ce champ :
- ${lecon}`,
        seul: `Utilise UNIQUEMENT les documents fournis : n'ajoute aucun fait, aucune date, aucun nom qui n'y figure pas. Les notions servent à choisir et à ordonner ce que disent les documents, jamais à les compléter.
Règles de fidélité, pour la leçon, les mots expliqués, « Je retiens » et l'extrait :
- Aucune déduction : n'écris une comparaison, une cause ou une conclusion que si un document l'écrit.
- Dates et siècles : recopie-les tels quels, sans dire qu'un fait est plus ancien ou plus récent qu'un autre si le document ne le dit pas. Une année appartient à son siècle : 753 av. J.-C. est dans le VIIIe siècle av. J.-C., donc « VIIIe siècle » ne veut pas dire « avant 753 ».
- Liens entre les personnes (père, fils, ancêtre), lieux et auteurs d'une action : exactement ceux du document.
- Si les documents ne répondent pas à une question, ne réponds pas à leur place : dis seulement ce qu'ils disent.
- N'oublie pas les dates et les événements que les documents présentent comme importants pour ces notions.
- Avant de répondre, retrouve dans les documents la phrase qui justifie chaque affirmation ; retire celles qui n'en ont pas.
${programme}

Réponds en JSON, avec ces champs :
- ${lecon}
- "extrait": les faits essentiels des documents pour créer des exercices sur ces notions${avecLecon ? ", tous expliqués dans la leçon" : ""}, une phrase courte par ligne, 1 400 caractères au maximum${absentes}`,
        mix: `Fais la fiche la plus équilibrée possible en combinant trois ressources : les documents fournis (en priorité), le programme officiel des notions et tes connaissances, exactes et vérifiées. Tout ce qui vient des documents doit rester fidèle aux documents (dates, siècles, liens de parenté) ; n'en reprends pas une erreur manifeste, et n'en tire pas de déduction hasardeuse : « VIIIe siècle av. J.-C. » ne veut pas dire « avant 753 av. J.-C. ».
${programme}

Réponds en JSON, avec ces champs :
- ${lecon}
- "theme": le thème précis des documents et ce qu'il faut travailler, en 280 caractères au maximum
- "faits": les faits essentiels des documents pour créer des exercices sur ces notions (noms, dates, lieux, définitions, événements)${avecLecon ? ", d’abord ceux que la leçon explique" : ""}, répartis sur l'ensemble des documents, sans rien ajouter, une phrase courte et complète par ligne, 2 800 caractères au maximum`
      };
      const contenu = await appelMistral([
        { role: "system", content: `Tu es un enseignant expert qui prépare une fiche de séance pour des élèves de ${niveau || "collège"}. Tu écris en français correct, sans Markdown. Tu réponds uniquement en JSON.` },
        { role: "user", content: consignes[mode] + (docs.length ? `

DOCUMENTS :
${documents}` : "") }
      ], 9e4, true, appeler);
      const r = JSON.parse(String(contenu).replace(/```json|```/g, "").trim());
      if (mode === "seul" && Array.isArray(r.notions_absentes)) {
        const noms = [...new Set(r.notions_absentes.map(Number))].map((k) => notions[k - 1]).filter(Boolean).map((n) => `« ${n.titre} »`);
        if (noms.length) logs.push(`Avertissement : tes documents ne traitent pas ${noms.join(" ni ")}. ${noms.length > 1 ? "Ces notions ne sont" : "Cette notion n’est"} donc pas dans la leçon.`);
      }
      const lignes = (v) => {
        const t = Array.isArray(v) ? v.filter((x) => typeof x === "string").join("\n") : v;
        return typeof t === "string" && t.trim() ? texteSimple(t) : void 0;
      };
      const texteLecon = avecLecon ? assemblerLecon(r.lecon) : "";
      let extrait = mode === "seul" ? lignes(r.extrait) : void 0;
      if (mode === "seul") {
        const source = docs.map((x) => x.texte).join("\n");
        if (extrait) extrait = extrait.split("\n").filter((l) => !datesAbsentes(l, source).length).join("\n") || extrait;
      }
      return {
        lecon: texteLecon,
        extrait,
        aRelire: { documents, programme, niveau },
        theme: mode === "mix" && typeof r.theme === "string" ? texteSimple(r.theme) : void 0,
        faits: mode === "mix" ? lignes(r.faits) : void 0,
        mode
      };
    }
    function planifierRegles(demande) {
      const taches = [];
      if (["exercices", "lecon+exercices", "evaluation"].includes(demande.production)) {
        (demande.exercices || []).forEach((exo) => taches.push({ outil: "genererExercice", exo }));
      }
      return { taches };
    }
    function demandePourLLM(demande) {
      const docs = demande.documents || {};
      return {
        ...demande,
        documents: {
          titre: docs.titre,
          texte: texteInitial(demande),
          fichiers: (docs.fichiers || []).map((f) => ({ nom: f.nom, type: f.type, photo: !!f.imageBase64 }))
        }
      };
    }
    function sourcesDe(demande, docs, notions, prepa, resultats) {
      const sources = docs.map((x) => ({ type: "document", texte: x.nom === "Texte collé" ? "Texte collé par l’enseignant" : x.nom }));
      const mode = prepa ? prepa.mode : docs.length ? "seul" : "aucun";
      const exos = resultats.exercices.filter((e) => e.exercise).length;
      if (mode !== "seul" && (exos || resultats.lecon && cleMistral())) {
        notions.forEach((n) => sources.push({ type: "programme", texte: `Programmes officiels de l’Éducation nationale (Bulletin officiel, Éduscol), d’après la liste de notions de FluxEduc : ${libelleNotion(n)}` }));
      }
      if (resultats.lecon && cleMistral()) {
        sources.push({
          type: "ia",
          texte: mode === "seul" ? "Leçon rédigée par une IA à partir des documents ci-dessus uniquement : à relire" : mode === "mix" ? "Leçon rédigée par une IA à partir des documents, du programme et de ses connaissances : à vérifier" : "Leçon rédigée par une IA à partir de ses connaissances, sans source externe : à vérifier"
        });
      }
      if (exos) sources.push({ type: "ia", texte: mode === "seul" ? "Exercices créés par une IA à partir des documents uniquement : à relire" : "Exercices créés par une IA d’après le programme officiel : à relire" });
      return sources;
    }
    function verifierRegles(demande, resultats) {
      const problemes = [];
      if (/lecon/.test(demande.production || "") && !resultats.lecon) problemes.push("Leçon demandée mais non produite");
      const attendus = ["exercices", "lecon+exercices", "evaluation"].includes(demande.production) ? (demande.exercices || []).length : 0;
      if (resultats.exercices.filter((e) => e.exercise).length < attendus) problemes.push(`${resultats.exercices.filter((e) => e.exercise).length}/${attendus} exercices créés`);
      return problemes;
    }
    async function relireLecon(prepa, docs, logs, appeler) {
      const cle = prepa.mode === "seul" ? "extrait" : "faits";
      const source = docs.map((x) => x.texte).join("\n");
      const inconnues = (t) => prepa.mode === "seul" ? datesAbsentes(t, source) : [];
      const contexte = { lecon: prepa.lecon, faits: prepa[cle], mode: prepa.mode, ...prepa.aRelire };
      let relecture = { complete: false, corriges: [], doutes: [] };
      if (!contexte.lecon && !contexte.faits) return relecture;
      try {
        const brut = await appelMistral(messagesRelecture(contexte), DUREE_RELECTURE_MS, true, appeler, { model: MODELE_RELECTURE, temperature: 0, max_tokens: JETONS_RELECTURE });
        const r = appliquerRelecture(JSON.parse(String(brut).replace(/```json|```/g, "").trim()), { ...contexte, documents: source, dateInconnue: (t) => inconnues(t).length > 0 });
        relecture = r.relecture;
        prepa.lecon = r.lecon;
        if (r.faits) prepa[cle] = r.faits;
        if (r.faitsRetires) logs.push(r.faits ? `Relecture : ${r.faitsRetires} fait(s) douteux écarté(s) avant de créer les exercices` : "Avertissement : les faits donnés aux exercices sont douteux, relis bien les exercices");
        relecture.corriges.forEach((c) => logs.push(`Relecture de la leçon, corrigé : ${c.raison}`));
      } catch (e) {
        logs.push(`Vérification incomplète pour la leçon : ${e.message}`);
      }
      for (const phrase of (prepa.lecon || "").split("\n").flatMap((l) => l.replace(/^#+\s+/, "").split(/(?<=[.!?])\s+(?=\p{Lu})(?<!\b(?:av|apr?)\.\s)/u))) {
        const d = inconnues(phrase);
        if (d.length && !relecture.doutes.some((x) => x.passage.includes(phrase))) relecture.doutes.push({ passage: phrase, raison: `${d.join(", ")} : ${d.length > 1 ? "ces dates ne sont" : "cette date n’est"} pas dans tes documents.` });
      }
      return relecture;
    }
    function noterRelecture(ex, relecture, logs) {
      if (!relecture) return;
      const nom = ex.titre || "Exercice";
      if (relecture.complete === false) logs.push(`Vérification incomplète pour « ${nom} » : relis bien ses questions`);
      (Array.isArray(relecture.motifs) ? relecture.motifs : []).forEach((m2) => logs.push(`Relecture de « ${nom} » : ${m2}`));
    }
    async function agentUnique(demande, { appeler } = {}) {
      demande.documents = demande.documents || {};
      const logs = [];
      const docs = await lireDocuments(demande, logs, appeler);
      const notions = notionsDe(demande);
      const resultats = { lecon: null, exercices: [] };
      let prepa = null;
      try {
        prepa = await preparer(demande, docs, notions, logs, appeler);
        if (prepa && prepa.lecon) resultats.lecon = { type: "lecon", contenu: prepa.lecon, source: prepa.mode };
      } catch (e) {
        logs.push(`Échec de la préparation de la leçon : ${e.message}`);
        if (docs.length) {
          const tout = docs.map((x) => x.texte).join("\n");
          prepa = demande.documents.mode === "mix" ? { theme: couper(tout, 300), faits: couper(tout, 3e3), mode: "mix" } : { extrait: couper(tout, 1500), mode: "seul" };
        }
      }
      if (prepa && prepa.aRelire) {
        const relecture = await relireLecon(prepa, docs, logs, appeler);
        if (resultats.lecon) Object.assign(resultats.lecon, { contenu: prepa.lecon, relecture });
      }
      const orientation = orientationDocument(prepa, demande);
      const plan = planifierRegles(demande);
      await Promise.all(plan.taches.map(async (tache) => {
        try {
          const { exercice, relecture } = await outilGenererExercice(tache.exo, orientation, appeler);
          const ex = normaliserExercice(exercice);
          resultats.exercices.push({ exercise: ex, ...relecture ? { relecture } : {} });
          noterRelecture(ex, relecture, logs);
        } catch (e) {
          resultats.exercices.push({ erreur: e.message });
          logs.push(`Échec de création d’un exercice : ${e.message}`);
        }
      }));
      const problemes = verifierRegles(demande, resultats);
      if (problemes.length) logs.push(`Avertissements : ${problemes.join(" ; ")}`);
      return { resultats, logs, sources: sourcesDe(demande, docs, notions, prepa, resultats), valide: !problemes.length, tours: 1 };
    }
    module.exports = {
      agentUnique,
      outilAdapterTexte: outilAdapterTexte2,
      LIMITE_DOCUMENTS,
      // Exposés pour les tests
      extraireTexte,
      normaliserExercice,
      typeExercice,
      planifierRegles,
      demandePourLLM,
      itemValide,
      texteSimple,
      assemblerLecon,
      LECON_PAR_CLASSE,
      datesAbsentes,
      orientationDocument,
      verifierRegles,
      texteInitial,
      notionsDe,
      couper,
      TYPE_MAP
    };
  }
});

// orchestrator/generate.js
var require_generate = __commonJS({
  "orchestrator/generate.js"(exports, module) {
    var { agentUnique } = require_agent();
    async function generateFiche2(demandeBrute, outils) {
      const demande = { ...demandeBrute || {} };
      demande.documents = demande.documents && typeof demande.documents === "object" ? demande.documents : {};
      const { documents, production, source } = demande;
      const titre = documents && documents.titre ? documents.titre : "Ma séance";
      const nbDocs = (documents && documents.fichiers ? documents.fichiers.length : 0) + (documents && documents.texte ? 1 : 0);
      const agent = await agentUnique(demande, outils);
      const { resultats, logs, valide, tours, sources } = agent;
      const blocs = [];
      if (resultats.lecon) {
        blocs.push({
          type: "lecon",
          titre: "Leçon",
          contenu: resultats.lecon.contenu || "",
          ...resultats.lecon.relecture ? { relecture: resultats.lecon.relecture } : {},
          ...resultats.lecon.motsCles && resultats.lecon.motsCles.length ? { motsCles: resultats.lecon.motsCles } : {}
        });
      }
      if (resultats.exercices && resultats.exercices.length) {
        blocs.push({
          type: "exercices",
          titre: production === "evaluation" ? "Support d’évaluation" : "Exercices",
          resultats: resultats.exercices.map((r) => r.exercise ? { exercise: r.exercise, ...r.relecture ? { relecture: r.relecture } : {} } : { titre: "Exercice (échec génération)", simulation: "API injoignable ou erreur" })
        });
      }
      if (!blocs.length) {
        blocs.push({ type: "info", titre: "Aucun résultat", contenu: "La génération n’a produit aucun bloc." });
      }
      return {
        titre: `Fiche de séance — ${titre}`,
        source,
        documentsCount: nbDocs,
        blocs,
        // Sources réellement utilisées (documents, programme officiel, part de l'IA), affichées sur la fiche
        sources: sources || [],
        logs,
        valide,
        tours,
        exporteLe: (/* @__PURE__ */ new Date()).toISOString(),
        note: valide ? `Fiche validée par l’agent en ${tours} tour(s).` : `Fiche produite avec réserves après ${tours} tours — vérifier les logs.`
      };
    }
    module.exports = { generateFiche: generateFiche2 };
  }
});

// orchestrator/suggestion.js
var require_suggestion = __commonJS({
  "orchestrator/suggestion.js"(exports, module) {
    var cleMistral = () => process.env.MISTRAL_API_KEY || "";
    var MISTRAL_MODEL = process.env.MISTRAL_MODEL || "mistral-5-nano";
    var NOTIONS_LIST = require_notions();
    var NOTIONS_INDEX = Object.fromEntries(NOTIONS_LIST.map((n) => [n.id, n]));
    function extraireTexte(content) {
      if (typeof content === "string") return content;
      if (Array.isArray(content)) return content.map((p) => p.text || p.content || "").join("");
      return String(content || "");
    }
    async function suggererNotion2(demande, { appeler = (...a) => fetch(...a) } = {}) {
      if (!cleMistral()) return null;
      const matiere = demande.options?.matiere || "";
      const niveau = demande.options?.niveau || "";
      let candidates = NOTIONS_LIST.filter((n) => n.matiere !== "en" && n.matiere !== "anglais");
      if (matiere) candidates = candidates.filter((n) => n.matiere === matiere);
      if (niveau) candidates = candidates.filter((n) => n.niveau === niveau);
      if (!candidates.length) candidates = NOTIONS_LIST.filter((n) => n.matiere !== "en" && n.matiere !== "anglais");
      const listeCompact = candidates.slice(0, 200).map((n) => `${n.id} | ${n.matiere} | ${n.niveau} | ${n.titre}`);
      const res = await appeler("https://api.mistral.ai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${cleMistral()}` },
        body: JSON.stringify({
          model: MISTRAL_MODEL,
          messages: [
            { role: "system", content: `Tu suggestions une notion du programme scolaire a partir de la demande d'un enseignant. Reponds UNIQUEMENT en JSON : {"notionId":"...","raison":"..."}. Le notionId doit etre exactement l'un de ceux de la liste fournie.` },
            { role: "user", content: `Demande : ${JSON.stringify({ titre: demande.documents?.titre, texte: (demande.documents?.texte || "").slice(0, 500) })}.
Notions candidates :
${listeCompact.join("\n")}` }
          ]
        }),
        signal: AbortSignal.timeout(6e4)
      });
      if (!res.ok) return null;
      const data = await res.json();
      const parsed = JSON.parse(extraireTexte(data.choices[0].message.content).replace(/```json|```/g, "").trim());
      const notion = NOTIONS_INDEX[parsed.notionId];
      if (!notion) return null;
      return { notionId: notion.id, titre: notion.titre, matiere: notion.matiere, niveau: notion.niveau, raison: parsed.raison || "" };
    }
    module.exports = { suggererNotion: suggererNotion2 };
  }
});

// en-ligne/moteur.js
var require_moteur = __commonJS({
  "en-ligne/moteur.js"(exports, module) {
    var { generateFiche: generateFiche2 } = require_generate();
    var { suggererNotion: suggererNotion2 } = require_suggestion();
    var { outilAdapterTexte: outilAdapterTexte2 } = require_agent();
    module.exports = { generateFiche: generateFiche2, suggererNotion: suggererNotion2, outilAdapterTexte: outilAdapterTexte2 };
  }
});

// <stdin>
var import_moteur = __toESM(require_moteur());
var { generateFiche, suggererNotion, outilAdapterTexte } = import_moteur.default;
export {
  generateFiche,
  outilAdapterTexte,
  suggererNotion
};
