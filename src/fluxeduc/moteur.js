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
      function trousLecon(contenu, motsCles, a) {
        const echappeRe = (m2) => m2.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const mots = [...new Set(liste(motsCles).map(texte).map((m2) => m2.trim()).filter(Boolean))].sort((x, y) => y.length - x.length);
        if (!mots.length) return null;
        const motif = new RegExp(`(?<!\\p{L})(${mots.map(echappeRe).join("|")})(?!\\p{L})`, "giu");
        const morceaux = [];
        const vus = /* @__PURE__ */ new Set();
        let pos = 0;
        for (const m2 of contenu.matchAll(motif)) {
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
      const motsCliquables = (t) => t.split(/(\p{L}[\p{L}\p{M}'’-]*\p{L}|\p{L})/u).map((x, k) => k % 2 && x.length > 1 ? `<span class="mot" data-mot="${echapper(x)}">${echapper(x)}</span>` : echapper(x)).join("");
      function leconHtml(bloc, a, r, cle, choixMots) {
        const contenu = texte(bloc.contenu).trim();
        if (!contenu) return "";
        const trous = a.leconATrous ? trousLecon(contenu, bloc.motsCles, a) : null;
        const cliquable = choixMots && a.leconATrous;
        const morceaux = trous ? trous.morceaux : cliquable ? [{ texte: contenu }] : null;
        const attr = (m2) => cliquable ? ` data-mot="${echapper(m2.trou)}" title="Cliquer pour remontrer ce mot"` : "";
        const html = morceaux ? morceaux.map((m2) => m2.texte !== void 0 ? cliquable ? motsCliquables(m2.texte) : echapper(m2.texte) : r ? `<span class="trou rep"${attr(m2)}>${echapper(m2.trou)}</span>` : `<span class="trou${m2.indice ? " indice" : ""}" role="img" aria-label="à compléter"${attr(m2)}>${echapper(m2.indice)}</span>`).join("") : echapper(contenu);
        let n = 0;
        const corps = html.split(/\n\s*\n|\n/).filter((p) => p.trim()).map((p) => {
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
              paragraphes.forEach((p) => L("texte", p));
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
          "frise",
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
    var MODELE_LECON = process.env.MISTRAL_MODELE_LECON || "mistral-medium-latest";
    var EXOEDUC_URL = process.env.EXOEDUC_URL || process.env.EXOEDUC_API_URL || "https://numeduc.fr/api/exoeduc";
    var TEXTEDUC_URL = process.env.TEXTEDUC_URL || process.env.TEXTEDUC_API_URL || "https://texteduc.numeduc.fr";
    var SCAN_URL = process.env.SCAN_URL || process.env.SCAN_API_URL || "https://numeduc.fr/api/scan";
    var NOTIONS_INDEX = Object.fromEntries(require_notions().map((n) => [n.id, { matiere: n.matiere, niveau: n.niveau, titre: n.titre, types: n.types || [] }]));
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
      "Frise": "frise",
      "Colorier": "colorier",
      "Légende": "legende"
    };
    function extraireTexte(content) {
      if (typeof content === "string") return content;
      if (Array.isArray(content)) return content.map((part) => part.text || part.content || "").join("");
      return String(content || "");
    }
    var appelReseau = (...a) => fetch(...a);
    async function appelMistral(messages, timeout = 9e4, json = false, appeler = appelReseau) {
      const res = await appeler("https://api.mistral.ai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${cleMistral()}` },
        body: JSON.stringify({ model: MODELE_LECON, messages, ...json ? { response_format: { type: "json_object" } } : {} }),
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
      const type = TYPE_MAP[demande] || (codes.includes(demande) ? demande : null);
      const permis = notion && notion.types || [];
      if (permis.length && !permis.includes(type)) return permis[0];
      return type || "qcm";
    }
    async function outilGenererExercice(exo, orientation, appeler = appelReseau) {
      if (!exo || typeof exo !== "object") throw new Error("Exercice invalide dans le plan de l’agent");
      const notionInfo = NOTIONS_INDEX[exo.notionId];
      if (!notionInfo) throw new Error(`notion inconnue du programme : ${exo.notionId}`);
      const body = {
        niveau: notionInfo.niveau,
        matiere: notionInfo.matiere,
        notionId: exo.notionId,
        type: typeExercice(exo.type, notionInfo),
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
      const listeNotions = notions.map(libelleNotion).join(" ; ") || "non précisées";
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
      const lecon = avecLecon ? '"lecon": la leçon pour les élèves, claire et adaptée à la classe (8 à 15 lignes, phrases courtes, texte simple sans Markdown),' : '"lecon": "",';
      const consignes = {
        aucun: `Rédige la leçon sur ces notions du programme : ${listeNotions}. Utilise tes connaissances, exactes et conformes au programme de l'Éducation nationale. Réponds en JSON : { ${lecon} }`,
        seul: `Utilise UNIQUEMENT les documents fournis : n'ajoute aucun fait, aucune date, aucun nom qui n'y figure pas. Notions visées : ${listeNotions}.
Réponds en JSON : { ${lecon} "extrait": les faits essentiels des documents pour créer des exercices, une phrase courte par ligne, 1 400 caractères au maximum }`,
        mix: `Fais la fiche la plus équilibrée possible en combinant trois ressources : les documents fournis (en priorité), le programme officiel des notions (${listeNotions}) et tes connaissances, exactes et vérifiées. Tout ce qui vient des documents doit rester fidèle aux documents.
Réponds en JSON : { ${lecon} "theme": le thème précis des documents et ce qu'il faut travailler, en 280 caractères au maximum, "faits": les faits essentiels des documents pour créer des exercices (noms, dates, lieux, définitions, événements), répartis sur l'ensemble des documents, sans rien ajouter, une phrase courte et complète par ligne, 2 800 caractères au maximum }`
      };
      const contenu = await appelMistral([
        { role: "system", content: `Tu es un enseignant expert qui prépare une fiche de séance pour des élèves de ${niveau || "collège"}. Tu écris en français correct, sans Markdown. Tu réponds uniquement en JSON.` },
        { role: "user", content: consignes[mode] + (docs.length ? `

DOCUMENTS :
${documents}` : "") }
      ], 9e4, true, appeler);
      const r = JSON.parse(String(contenu).replace(/```json|```/g, "").trim());
      const lignes = (v) => {
        const t = Array.isArray(v) ? v.filter((x) => typeof x === "string").join("\n") : v;
        return typeof t === "string" && t.trim() ? texteSimple(t) : void 0;
      };
      return {
        lecon: avecLecon && typeof r.lecon === "string" ? texteSimple(r.lecon) : "",
        extrait: mode === "seul" ? lignes(r.extrait) : void 0,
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
