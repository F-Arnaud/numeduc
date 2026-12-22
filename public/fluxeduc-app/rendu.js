// Rendu de la fiche FluxEduc, partagé entre le navigateur (aperçu A4, impression/PDF)
// et le serveur (exports Word et OpenOffice).
//
// Repris du rendu d'ExoEduc (F-Arnaud/ExoEduc, src/rendu/commun.ts et html.ts) pour que
// les exercices aient exactement la même présentation que dans ExoEduc :
// - choix de QCM limités (réglage « choix affichés ») et MÉLANGÉS de façon stable
//   (ExoEduc renvoie la bonne réponse souvent en premier, c'est l'affichage qui mélange) ;
// - cases à cocher, colonnes à relier, frises, lignes d'écriture ;
// - corrigé = la même fiche, réponses écrites en vert à leur place ;
// - en-tête Nom / Prénom / Classe / Date, consigne encadrée, police Arial.

(function (racine, fabrique) {
  if (typeof module === 'object' && module.exports) module.exports = fabrique();
  else racine.Rendu = fabrique();
})(typeof self !== 'undefined' ? self : this, function () {
  // ---------- Réglages ----------

  // Une seule police, Arial : présente sur tous les ordinateurs, donc identique à l'écran,
  // à l'impression, dans Word, LibreOffice et Google Docs
  const POLICES = {
    arial: { libelle: 'Arial', css: 'Arial, Helvetica, sans-serif' },
  };

  // Mêmes valeurs par défaut que TextEduc (« Revenir aux réglages conseillés »)
  const REGLAGES_DEFAUT = {
    police: 'arial',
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
    unTrouParMot: false,
  };

  /** Nombre maximal de choix d'un QCM (3 ou 4 sur la fiche). */
  const CHOIX_MAX = 4;
  /** Deux couleurs alternées, comme TextEduc. */
  const COULEURS_ALTERNEES = ['#1f3d7a', '#a0341b'];

  const borne = (v, min, max, defaut) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : defaut);

  function normaliser(r) {
    const a = { ...REGLAGES_DEFAUT, ...(r || {}) };
    const n = (v, min, max, cle) => borne(Number(v), min, max, REGLAGES_DEFAUT[cle]);
    return {
      police: Object.prototype.hasOwnProperty.call(POLICES, a.police) ? a.police : REGLAGES_DEFAUT.police,
      taille: n(a.taille, 10, 24, 'taille'),
      interligne: n(a.interligne, 1, 3, 'interligne'),
      espaceLettres: n(a.espaceLettres, 0, 0.3, 'espaceLettres'),
      espaceMots: n(a.espaceMots, 0, 1, 'espaceMots'),
      espaceParagraphes: n(a.espaceParagraphes, 0, 2.5, 'espaceParagraphes'),
      alternerCouleurs: !!a.alternerCouleurs,
      fondDoux: !!a.fondDoux,
      consigneGras: !!a.consigneGras,
      leconATrous: !!a.leconATrous,
      nbMotsCles: Math.round(n(a.nbMotsCles, 3, 40, 'nbMotsCles')),
      banqueDeMots: !!a.banqueDeMots,
      premiereLettre: !!a.premiereLettre,
      unTrouParMot: !!a.unTrouParMot,
    };
  }

  // ---------- Outils ----------

  const liste = v => (Array.isArray(v) ? v : []);
  const texte = v => (typeof v === 'string' ? v : v == null ? '' : String(v));
  const lettre = i => String.fromCharCode(65 + i);
  const echapper = t => texte(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // Gras écrit **ainsi** par ExoEduc
  const decouperGras = t => texte(t).split(/\*\*(?=\S)(.+?)\*\*/g);
  const sansGras = t => decouperGras(t).join('');
  const texteHtml = t => decouperGras(t).map((x, i) => (i % 2 ? `<b>${echapper(x)}</b>` : echapper(x))).join('');

  // ---------- Fractions écrites empilées (numérateur, barre, dénominateur) ----------
  // « 3/4 » ou « ¾ » ; pas les dates (12/05/2024), ni deux années (1939/1945), ni « et/ou ».
  const FRACTIONS_UNICODE = { '½': [1, 2], '⅓': [1, 3], '⅔': [2, 3], '¼': [1, 4], '¾': [3, 4], '⅕': [1, 5], '⅖': [2, 5], '⅗': [3, 5], '⅘': [4, 5], '⅙': [1, 6], '⅚': [5, 6], '⅛': [1, 8], '⅜': [3, 8], '⅝': [5, 8], '⅞': [7, 8] };
  const MOTIF_FRACTION = /(?<![\d/.,])(\d+)\s?\/\s?(\d+)(?![\d/]|[.,]\d)|([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/gu;

  /** Découpe un texte en morceaux : { texte } ou { num, den }. */
  function decouperFractions(t) {
    const src = texte(t);
    const sortie = [];
    let pos = 0;
    for (const m of src.matchAll(MOTIF_FRACTION)) {
      let num, den;
      if (m[3]) [num, den] = FRACTIONS_UNICODE[m[3]].map(String);
      else {
        [num, den] = [m[1], m[2]];
        if (num.length === 4 && den.length === 4) continue; // deux années
      }
      if (m.index > pos) sortie.push({ texte: src.slice(pos, m.index) });
      sortie.push({ num, den });
      pos = m.index + m[0].length;
    }
    if (pos < src.length) sortie.push({ texte: src.slice(pos) });
    return sortie;
  }

  /** Fractions empilées dans du HTML (le texte seulement, jamais l'intérieur des balises). */
  function fractionsHtml(html) {
    return texte(html).split(/(<[^>]*>)/).map(x => (x.startsWith('<') ? x
      : decouperFractions(x).map(m => (m.num !== undefined
        ? `<span class="frac" role="math" aria-label="${m.num} sur ${m.den}"><span>${m.num}</span><span>${m.den}</span></span>`
        : m.texte)).join(''))).join('');
  }

  /** Mélange stable : le même exercice donne toujours le même ordre (aperçu, impression, Word). */
  function melanger(l, graine) {
    let h = 2166136261;
    for (const c of texte(graine)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    const r = [...l];
    for (let i = r.length - 1; i > 0; i--) {
      h = Math.imul(h ^ (h >>> 15), 2246822519) + 1013904223;
      const j = (h >>> 0) % (i + 1);
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }

  const idEx = ex => texte(ex.id || ex.titre);
  const idItem = (it, i) => texte(it.id || `i${i + 1}`);

  /**
   * Index des bonnes réponses d'un QCM. ExoEduc donne des index (0, 1…), mais une correction
   * par le LLM ou une ancienne fiche peut donner le texte du choix, un index en chaîne,
   * ou un champ « reponse » : on accepte tout, pour que le corrigé ne soit jamais vide.
   */
  function bonnesIndices(it) {
    const choix = liste(it && it.choix);
    const norm = t => texte(t).trim().toLowerCase();
    const brutes = [...liste(it && it.bonnes), ...(Array.isArray(it && it.bonnes) && it.bonnes.length ? [] : [it && (it.reponse ?? it.bonne ?? it.correct)])]
      .filter(v => v !== undefined && v !== null && v !== '');
    const indices = new Set();
    for (const b of brutes) {
      const k = typeof b === 'string' ? choix.findIndex(c => norm(c) === norm(b)) : -1;
      if (Number.isInteger(b) && b >= 0 && b < choix.length) indices.add(b);
      else if (k >= 0) indices.add(k);
      else if (typeof b === 'string' && /^\d+$/.test(b.trim()) && Number(b) < choix.length) indices.add(Number(b));
      else if (typeof b === 'string' && /^[A-Fa-f]$/.test(b.trim())) indices.add(b.trim().toUpperCase().charCodeAt(0) - 65);
    }
    return [...indices].filter(k => k < choix.length).sort((x, y) => x - y);
  }

  /** Choix d'un QCM, mélangés de façon stable. Tous les choix de l'item sont affichés (un choix ajouté apparaît). */
  function choixAffiches(ex, i) {
    const it = ex.items[i];
    const bonnes = bonnesIndices(it);
    const tous = liste(it.choix).map((t, origine) => ({ texte: t, origine, bonne: bonnes.includes(origine) }));
    return melanger(tous, `${idEx(ex)}:${idItem(it, i)}:${it.question}`);
  }

  /**
   * Ramène un QCM à `max` choix au plus (les bonnes réponses d'abord gardées, puis les premières erreurs),
   * en gardant l'ordre d'origine. Modifie l'item et le renvoie.
   */
  function limiterChoix(it, max = CHOIX_MAX) {
    if (!it || !Array.isArray(it.choix)) return it;
    const bonnes = bonnesIndices(it);
    let place = Math.max(0, max - bonnes.length);
    const gardes = it.choix.map((t, k) => ({ t, k })).filter(c => bonnes.includes(c.k) || place-- > 0);
    it.choix = gardes.map(c => c.t);
    it.bonnes = gardes.map((c, j) => (bonnes.includes(c.k) ? j : -1)).filter(j => j >= 0);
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

  /** Colonne de droite mélangée, une lettre par élément (doublons fusionnés). */
  function colonneDroite(ex, i) {
    const parTexte = new Map();
    liste(ex.items[i].droite).forEach((t, k) => {
      const cle = texte(t).trim();
      parTexte.set(cle, [...(parTexte.get(cle) || []), k]);
    });
    return melanger([...parTexte].map(([t, origines]) => ({ texte: t, origines })), `${idEx(ex)}:${i}`)
      .map((x, k) => ({ ...x, lettre: lettre(k) }));
  }

  function anneeDe(date) {
    const t = texte(date).replace(/\s+/g, ' ');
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
    if (dates.some(d => d.annee === null)) return dates;
    return [...dates].sort((a, b) => a.annee - b.annee);
  }

  function banqueDeMots(ex) {
    const mots = liste(ex.items).flatMap(it => liste(it.segments).filter(s => s && typeof s === 'object').map(s => texte(s.trou)));
    return melanger(mots, idEx(ex));
  }

  const consigneDe = ex => (typeof ex.consigne === 'string' ? ex.consigne : texte(ex.consigne && ex.consigne.texte));

  const VERBES = 'Complète Complétez Choisis Choisissez Coche Cochez Relie Reliez Écris Écrivez Lis Lisez Entoure Entourez Réponds Répondez Calcule Calculez Pose Transforme Transformez Souligne Soulignez Associe Associez Range Rangez Surligne Surlignez Barre Barrez Colorie Coloriez Place Placez Légende Légendez Découpe Découpez Colle Collez'.split(' ');

  /** Consigne en HTML, mots-clés (ou verbes d'action) en gras si le réglage est coché. */
  function consigneHtml(ex, gras) {
    const t = consigneDe(ex);
    if (!gras) return texteHtml(t);
    const mots = (ex.consigne && liste(ex.consigne.motsCles).length ? ex.consigne.motsCles : VERBES).filter(Boolean);
    const motif = [...mots].sort((x, y) => y.length - x.length).map(m => texte(m).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    return t.split(new RegExp(`(?<!\\p{L})(${motif})(?!\\p{L})`, 'gu')).map((m, k) => (k % 2 ? `<strong>${texteHtml(m)}</strong>` : texteHtml(m))).join('');
  }

  /** Découpe un paragraphe en phrases (une phrase par ligne). */
  // Coupe après . ! ? … suivi d'une majuscule, sauf abréviations (« av. J.-C. », « M. Dupont »)
  const phrases = p => p.split(/(?<=[.!?…»])(?<!(?:^|[\s(])(?:av|apr|M|Mme|Mlle|Dr|St|Ste|cf|p|ex|env|vol|ch|n°)\.)\s+(?=(?:<span[^>]*>)?[A-ZÀ-ÖØ-Ý«"(0-9])/u);

  const PICTO = {
    texte_a_trous: '✏️', qcm: '☑️', calcul: '🧮', vrai_faux: '☑️', association: '🔗', reponse_courte: '✏️',
    entourer: '⭕', surligner: '🖍️', barrer_intrus: '❌', colorier: '🎨', frise: '✏️', legende: '✏️',
  };
  const TEINTES = { rouge: '#d62828', bleu: '#1d5fc4', vert: '#2a9d3f', jaune: '#f4d000', orange: '#f07c00', violet: '#7b3fb5' };

  /** Exercices réussis de la fiche, dans l'ordre, avec leur bloc. */
  function exercicesDe(fiche) {
    return liste(fiche.blocs).flatMap(b => liste(b.resultats).filter(r => r && r.exercise).map(r => r.exercise));
  }

  // ---------- Corrigé (texte) ----------

  /** Réponse attendue de chaque item, en texte, dans l'ordre de la fiche. */
  function corrigeTexte(ex) {
    return liste(ex.items).map((it, i) => {
      switch (ex.type) {
        case 'texte_a_trous': return liste(it.segments).filter(s => s && typeof s === 'object').map(s => texte(s.trou)).join(' ; ');
        case 'qcm':
        case 'entourer': return liste(it.choix).filter((_, k) => bonnesIndices(it).includes(k)).join(' ; ');
        case 'calcul': return `${texte(it.operation)} = ${texte(it.reponse)}`;
        case 'vrai_faux': return it.reponse === true ? 'Vrai' : it.reponse === false ? 'Faux' : '';
        case 'reponse_courte': return texte(it.reponse);
        case 'association': {
          const d = colonneDroite(ex, i);
          return liste(it.paires).map(([g, dr]) => `${g + 1} → ${(d.find(x => x.origines.includes(dr)) || {}).lettre || '?'}`).join(' ; ');
        }
        case 'frise': {
          const d = colonneDroite(ex, i);
          return datesFrise(ex, i).map(dt => {
            const p = liste(it.paires).find(([g]) => g === dt.origine);
            const x = p && d.find(e => e.origines.includes(p[1]));
            return x ? `${dt.texte} → ${x.lettre} (${x.texte})` : dt.texte;
          }).join(' ; ');
        }
        case 'legende': return liste(it.paires).map(([g, dr]) => `${g + 1} → ${texte(liste(it.droite)[dr])}`).join(' ; ');
        case 'surligner': return liste(it.segments).filter(s => s && typeof s === 'object').map(s => texte(s.cible)).join(' ; ');
        case 'barrer_intrus': return `Intrus : ${texte(liste(it.liste)[it.intrus])}`;
        case 'colorier': return liste(it.code).map((c, k) => {
          const el = liste(it.elements).filter((_, e) => liste(it.reponses)[e] === k);
          return `${c.couleur} (${c.categorie}) : ${el.join(', ') || '—'}`;
        }).join(' ; ');
        default: return texte(it.reponse);
      }
    });
  }

  // ---------- HTML ----------

  const CASE = '<span class="case" aria-hidden="true"></span>';
  const TROU = '<span class="trou" role="img" aria-label="à compléter"></span>';
  const POINT = '<span class="point-relier" aria-hidden="true">●</span>';
  const trouRempli = t => `<span class="trou rep">${texteHtml(t)}</span>`;
  const caseDe = cochee => (cochee ? '<span class="case coche" aria-label="coché"></span>' : CASE);

  function itemHtml(ex, i, a, r) {
    const it = ex.items[i] || {};
    switch (ex.type) {
      case 'texte_a_trous':
        return liste(it.segments).map(s => (typeof s === 'string' ? texteHtml(s) : r ? trouRempli(s.trou) : TROU)).join('');
      case 'qcm':
        return texteHtml(it.question) + choixAffiches(ex, i)
          .map(c => `<p>${caseDe(r && c.bonne)}${r && c.bonne ? `<span class="rep">${texteHtml(c.texte)}</span>` : texteHtml(c.texte)}</p>`)
          .join('');
      case 'calcul':
        return `${texteHtml(it.operation)} = ${r ? trouRempli(it.reponse) : TROU}${it.pose ? '<div class="pose"></div>' : ''}`;
      case 'vrai_faux': {
        const v = it.reponse;
        return `${texteHtml(it.affirmation)}<p><span class="vf">${caseDe(r && v === true)}Vrai</span><span class="vf">${caseDe(r && v === false)}Faux</span></p>`;
      }
      case 'association': {
        // Deux colonnes alignées rangée par rangée, un point à relier de chaque côté.
        // Corrigé : la lettre en vert et un trait tracé entre les deux points.
        const droite = colonneDroite(ex, i);
        const g = liste(it.gauche);
        const n = Math.max(g.length, droite.length);
        const paires = liste(it.paires)
          .map(([x, d]) => [x, droite.findIndex(e => e.origines.includes(d))])
          .filter(([x, k]) => g[x] !== undefined && k >= 0);
        let cellules = '';
        for (let k = 0; k < n; k++) {
          const lettres = r ? paires.filter(([x]) => x === k).map(([, d]) => droite[d].lettre) : [];
          cellules += g[k] !== undefined
            ? `<div class="rg"><span><b>${k + 1}.</b> ${texteHtml(g[k])}${lettres.length ? ` <span class="rep">→ ${lettres.join(', ')}</span>` : ''}</span><span class="point-relier" data-g="${k}">●</span></div>`
            : '<div></div>';
          cellules += '<div></div>';
          cellules += droite[k]
            ? `<div class="rd"><span class="point-relier" data-d="${k}">●</span><span><b>${droite[k].lettre}.</b> ${texteHtml(droite[k].texte)}</span></div>`
            : '<div></div>';
        }
        const attr = r ? ` data-paires="${paires.map(p => p.join('-')).join(',')}"` : '';
        return `${it.consigne ? `<p>${texteHtml(it.consigne)}</p>` : ''}<div class="relier"${attr}>${cellules}</div>`;
      }
      case 'reponse_courte':
        return `${texteHtml(it.question)}${r ? `<div class="ligne rep">${texteHtml(it.reponse)}</div>` : '<div class="ligne"></div>'}`;
      case 'entourer':
        return `${texteHtml(it.question)}<p class="espaces">${choixEntourer(ex, i)
          .map(c => `<span${r && bonnesIndices(it).includes(c.origine) ? ' class="entoure"' : ''}>${texteHtml(c.texte)}</span>`).join('')}</p>`;
      case 'surligner':
        return `<span class="surligner">${liste(it.segments)
          .map(s => (typeof s === 'string' ? texteHtml(s) : r ? `<mark class="surligne">${texteHtml(s.cible)}</mark>` : texteHtml(s.cible))).join('')}</span>`;
      case 'barrer_intrus':
        return `<p class="espaces">${listeIntrus(ex, i)
          .map(c => `<span${r && c.origine === it.intrus ? ' class="barre"' : ''}>${texteHtml(c.texte)}</span>`).join('')}</p>`;
      case 'colorier': {
        const code = liste(it.code).map(c => `<span><span class="pastille" style="background:${TEINTES[c.couleur] || '#ccc'}"></span><b>${echapper(c.couleur)}</b> : ${texteHtml(c.categorie)}</span>`).join('');
        const fond = e => {
          const c = r && liste(it.code)[liste(it.reponses)[e]];
          return c ? ` style="background:${TEINTES[c.couleur] || '#ccc'}66"` : '';
        };
        return `<p class="code">${code}</p><p class="espaces">${liste(it.elements).map((e, k) => `<span class="a-colorier"${fond(k)}>${texteHtml(e)}</span>`).join('')}</p>`;
      }
      case 'frise': {
        const dates = datesFrise(ex, i);
        const ev = colonneDroite(ex, i);
        const frise = `<div class="frise" style="grid-template-columns:repeat(${dates.length},1fr)">${dates.map(d => {
          const p = r ? liste(it.paires).find(([g]) => g === d.origine) : null;
          const x = p && ev.find(e => e.origines.includes(p[1]));
          return `<div><div class="date">${texteHtml(d.texte)}</div>${x ? `<div class="boite rep">${x.lettre}</div>` : '<div class="boite"></div>'}</div>`;
        }).join('')}</div>`;
        return `<p>${texteHtml(it.consigne || 'Écris la lettre de chaque événement sous sa date.')}</p>${frise}${ev.map(x => `<p><b>${x.lettre}.</b> ${texteHtml(x.texte)}</p>`).join('')}`;
      }
      case 'legende': {
        const noms = colonneDroite(ex, i).map(x => x.texte);
        const nom = k => liste(it.paires).filter(([g]) => g === k).map(([, d]) => liste(it.droite)[d]).join(', ');
        const lignes = liste(it.gauche).map((g, k) => `<p><b>${k + 1}.</b> ${texteHtml(g)} : ${r && nom(k) ? trouRempli(nom(k)) : TROU}</p>`).join('');
        return `<p>${texteHtml(it.consigne || 'Écris le nom de chaque élément numéroté.')}</p><div class="croquis">Colle ou dessine ici le croquis, la carte ou le document, avec ses numéros.</div>${lignes}<div class="banque"><p>${noms.map(m => `<span>${texteHtml(m)}</span>`).join(' ')}</p></div>`;
      }
      default:
        return texteHtml(it.question || it.affirmation || it.operation || '') + (r && it.reponse ? ` <span class="rep">${texteHtml(it.reponse)}</span>` : '');
    }
  }

  // Leçon : une ligne qui commence par « # » est un titre de partie (jamais caché par un trou)
  const TITRE_PARTIE = /^\s*#{1,6}\s+(?=\S)/;
  /** Leçon → parties à modifier, sans le signe « # » : [{ titre, texte }] ; titre null pour ce qui précède le premier titre. */
  function partiesLecon(contenu) {
    const parties = [];
    texte(contenu).split(/\r?\n/).forEach(l => {
      if (TITRE_PARTIE.test(l)) parties.push({ titre: l.replace(TITRE_PARTIE, '').trim(), texte: '' });
      else if (parties.length) parties[parties.length - 1].texte += `${l}\n`;
      else parties.push({ titre: null, texte: `${l}\n` });
    });
    return parties.map(p => ({ ...p, texte: p.texte.trim() })).filter(p => p.titre !== null || p.texte);
  }
  /** Parties modifiées → texte de la leçon (l'inverse de partiesLecon). */
  const assemblerParties = parties => parties.map(p => [
    texte(p.titre).trim() ? `# ${texte(p.titre).replace(/\s+/g, ' ').trim()}` : '',
    texte(p.texte).trim(),
  ].filter(Boolean).join('\n')).filter(Boolean).join('\n\n');
  /**
   * Passage recopié par l'IA → le même passage tel qu'il est écrit dans la leçon, ou ''.
   * L'IA change souvent les apostrophes (' ou ’), les guillemets, les tirets ou les espaces.
   */
  function trouverPassage(contenu, cite) {
    const plier = t => {
      const signes = [];
      const places = [];
      [...texte(t)].reduce((pos, c) => {
        const x = c === '\n' ? c : /\s/.test(c) ? ' ' : /[’‘`]/.test(c) ? "'" : /[«»“”"]/.test(c) ? '' : /[‐‑–—]/.test(c) ? '-' : c.toLowerCase();
        if (x && !(x === ' ' && signes[signes.length - 1] === ' ')) { signes.push(x); places.push([pos, pos + c.length]); }
        return pos + c.length;
      }, 0);
      return { signes, places };
    };
    const { signes, places } = plier(contenu);
    const cherche = plier(cite).signes.join('').trim();
    for (const c of [cherche, cherche.replace(/[\s.…]+$/, '')]) {
      const voulu = [...c];
      if (voulu.length < 4) continue;
      const i = signes.findIndex((_, k) => voulu.every((x, j) => signes[k + j] === x));
      if (i >= 0) return contenu.slice(places[i][0], places[i + voulu.length - 1][1]);
    }
    return '';
  }
  // Partie « Les mots à connaître » : le mot expliqué (avant « : ») est en gras
  const PARTIE_MOTS = /mots à connaître/i;
  const sansTitres = t => texte(t).split('\n').filter(l => !TITRE_PARTIE.test(l)).join('\n');

  /**
   * Découpe la leçon en morceaux : texte, ou trou (mot-clé entier). Options de TextEduc :
   * première lettre donnée, un seul trou par mot (sa première apparition).
   */
  function trousLecon(contenu, motsCles, a) {
    const echappeRe = m => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const mots = [...new Set(liste(motsCles).map(texte).map(m => m.trim()).filter(Boolean))].sort((x, y) => y.length - x.length);
    if (!mots.length) return null;
    const motif = new RegExp(`(?<!\\p{L})(${mots.map(echappeRe).join('|')})(?!\\p{L})`, 'giu');
    const morceaux = [];
    const vus = new Set();
    let pos = 0;
    for (const m of contenu.matchAll(motif)) {
      if (TITRE_PARTIE.test(contenu.slice(contenu.lastIndexOf('\n', m.index) + 1))) continue;
      const cle = m[0].toLowerCase();
      if (a.unTrouParMot && vus.has(cle)) continue;
      vus.add(cle);
      if (m.index > pos) morceaux.push({ texte: contenu.slice(pos, m.index) });
      morceaux.push({ trou: m[0], indice: a.premiereLettre ? m[0].charAt(0) : '' });
      pos = m.index + m[0].length;
    }
    if (pos < contenu.length) morceaux.push({ texte: contenu.slice(pos) });
    return { morceaux, mots: [...vus].map(c => mots.find(m => m.toLowerCase() === c) || c) };
  }

  // Phrases de couleurs alternées (TextEduc) ; le HTML des trous n'est jamais coupé
  function alternerPhrases(html, depart) {
    let n = depart;
    const sortie = phrases(html).filter(x => x.trim()).map(x => `<span style="color:${COULEURS_ALTERNEES[n++ % 2]}">${x}</span>`).join(' ');
    return { html: sortie, suivant: n };
  }

  // Mots cliquables (écran seulement) : un clic cache le mot, un clic sur le trou le remontre
  const motsCliquables = t => t.split('\n').map(l => (TITRE_PARTIE.test(l) ? echapper(l) : l.split(/(\p{L}[\p{L}\p{M}'’-]*\p{L}|\p{L})/u)
    .map((x, k) => (k % 2 && x.length > 1 ? `<span class="mot" data-mot="${echapper(x)}">${echapper(x)}</span>` : echapper(x))).join(''))).join('\n');

  function leconHtml(bloc, a, r, cle, choixMots) {
    const contenu = texte(bloc.contenu).trim();
    if (!contenu) return '';
    const trous = a.leconATrous ? trousLecon(contenu, bloc.motsCles, a) : null;
    const cliquable = choixMots && a.leconATrous;
    const morceaux = trous ? trous.morceaux : cliquable ? [{ texte: contenu }] : null;
    const attr = m => (cliquable ? ` data-mot="${echapper(m.trou)}" title="Cliquer pour remontrer ce mot"` : '');
    const html = morceaux
      ? morceaux.map(m => (m.texte !== undefined ? (cliquable ? motsCliquables(m.texte) : echapper(m.texte))
        : r ? `<span class="trou rep"${attr(m)}>${echapper(m.trou)}</span>` : `<span class="trou${m.indice ? ' indice' : ''}" role="img" aria-label="à compléter"${attr(m)}>${echapper(m.indice)}</span>`)).join('')
      : echapper(contenu);
    let n = 0;
    let mots = false;
    const corps = html.split(/\n\s*\n|\n/).filter(p => p.trim()).map(p => {
      if (TITRE_PARTIE.test(p)) { mots = PARTIE_MOTS.test(p); return `<h3>${p.replace(TITRE_PARTIE, '')}</h3>`; }
      if (mots) p = p.replace(/^(.{1,200}?)(\s:\s)/, '<strong>$1</strong>$2');
      if (!a.alternerCouleurs) return `<p>${p}</p>`;
      const x = alternerPhrases(p, n);
      n = x.suivant;
      return `<p>${x.html}</p>`;
    }).join('');
    const banque = trous && a.banqueDeMots
      ? `<div class="banque"><p>${melanger(trous.mots, contenu).map(m => `<span>${echapper(m)}</span>`).join(' ')}</p></div>`
      : '';
    const consigne = trous ? `<div class="consigne"><p>✏️ <strong>Complète</strong> la leçon${a.banqueDeMots ? ' avec les mots de la liste' : ''}.</p></div>` : '';
    return `<section class="lecon" data-edit="lecon-${cle}"><h2>${echapper(bloc.titre || 'Leçon')}</h2>${consigne}${banque}<div class="texte-lecon">${corps}</div></section>`;
  }

  /** Renvoi court vers le document (« L3 ») tiré de la source citée par ExoEduc. */
  const refSource = source => {
    const m = /^\s*(L\d+(?:\s*(?:[-–,à]|et)\s*L?\d+)*)/.exec(texte(source));
    return m ? m[1].replace(/\s+/g, ' ') : '';
  };

  /** Extrait du document, lignes numérotées L1, L2… (le corrigé y renvoie). */
  function documentHtml(ex) {
    const o = ex.orientation;
    if (!o || !o.extrait) return '';
    const lignes = texte(o.extrait).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    return `<div class="document"><h3>📄 ${texteHtml(o.document || 'Document')}</h3><ol>${lignes.map(l => `<li>${texteHtml(l)}</li>`).join('')}</ol></div>`;
  }

  function exerciceHtml(ex, numero, total, a, o) {
    const titre = total > 1 ? `<h3>Exercice ${numero} · ${texteHtml(sansGras(ex.titre || ''))}</h3>` : '';
    const banque = ex.type === 'texte_a_trous' && a.banqueDeMots
      ? `<div class="banque"><p>${banqueDeMots(ex).map(m => `<span>${texteHtml(m)}</span>`).join(' ')}</p></div>`
      : '';
    const items = liste(ex.items).map((it, i) => {
      const aide = o.aides && it.aide ? `<p class="aide">💡 ${texteHtml(it.aide)}</p>` : '';
      const ref = o.corrige && refSource(it.source) ? ` <span class="rep source-rep">(${echapper(refSource(it.source))})</span>` : '';
      return `<li data-edit="it-${o.cle}-${i}">${itemHtml(ex, i, a, o.corrige)}${ref}${aide}</li>`;
    }).join('\n');
    const consigne = consigneDe(ex);
    return `<section class="exercice" data-edit="ex-${o.cle}">${titre}${o.document !== false ? documentHtml(ex) : ''}${consigne ? `<div class="consigne"><p><span aria-hidden="true">${PICTO[ex.type] || ''}</span> ${consigneHtml(ex, a.consigneGras)}</p></div>` : ''}${banque}<ol class="items">${items}</ol></section>`;
  }

  function style(a) {
    const fond = a.fondDoux ? '#fbf7ee' : '#ffffff';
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
  ${a.alternerCouleurs ? `.items > li:nth-child(odd) { color: ${COULEURS_ALTERNEES[0]}; } .items > li:nth-child(even) { color: ${COULEURS_ALTERNEES[1]}; }` : ''}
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
  li { margin: 0 0 ${Math.max(.3, a.espaceParagraphes)}em; padding: .2em .4em; break-inside: avoid; }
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

  /** @font-face des polices DYS, servies par le serveur FluxEduc (aucun service externe). */


  /**
   * Fiche complète en HTML autonome (aperçu en iframe, impression, PDF).
   * options : { corrige, aides } ; reglages : voir REGLAGES_DEFAUT.
   */
  function ficheHtml(fiche, options, reglages, base) {
    const a = normaliser(reglages);
    const o = { corrige: false, aides: false, ...(options || {}) };
    const exos = exercicesDe(fiche);
    let numero = 0;
    const avecLecon = liste(fiche.blocs).some(b => b.type === 'lecon' && texte(b.contenu).trim());
    const extraitsVus = new Set();
    const corps = liste(fiche.blocs).map((b, bi) => {
      if (b.type === 'lecon') return leconHtml(b, a, o.corrige, bi, o.choixMots);
      if (b.type !== 'exercices') return '';
      return liste(b.resultats).map((r, ri) => {
        if (!r || !r.exercise) return '';
        const extrait = texte(r.exercise.orientation && r.exercise.orientation.extrait);
        const montrer = !!extrait && !avecLecon && !extraitsVus.has(extrait);
        extraitsVus.add(extrait);
        return exerciceHtml(r.exercise, ++numero, exos.length, a, { ...o, document: montrer, cle: `${bi}-${ri}` });
      }).join('\n');
    }).join('\n');
    const meta = [fiche.niveau, fiche.matiere].filter(Boolean).map(echapper).join(' · ');
    return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${echapper(fiche.titre)}${o.corrige ? ' (corrigé)' : ''}</title>
<style>${style(a)}</style>
</head>
<body><main>
<p class="meta">Nom : ________________ &nbsp; Prénom : ________________<br>Classe : __________ &nbsp; Date : ____________</p>
<h1>${fractionsHtml(echapper(fiche.titre))}${o.corrige ? ' <span class="rep">· Corrigé</span>' : ''}</h1>
${meta ? `<p class="meta">${meta}</p>` : ''}
${fractionsHtml(corps)}
</main>${o.corrige ? `<script>${TRACER_TRAITS}</script>` : ''}</body>
</html>
`;
  }

  // Trace, dans le corrigé, un trait entre les points reliés (recalculé si la page change de taille)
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

  // ---------- Texte structuré (exports Word / OpenOffice) ----------

  /** Énoncé élève d'un item en lignes de texte (mêmes choix mélangés que l'aperçu). */
  // Morceau de texte des exports : { t, c (couleur), g (gras), barre, surligne }
  const VERT = '1E7D32';
  const sg = (t, extra) => ({ t: texte(t), ...(extra || {}) });
  const rep = t => sg(t, { c: VERT, g: true });
  // Gras **ainsi** d'ExoEduc → morceaux
  const sgGras = (t, extra) => decouperGras(t).map((x, k) => sg(x, k % 2 ? { ...extra, g: true } : extra)).filter(m => m.t);
  const TR = '________';

  /** Énoncé d'un item en lignes de morceaux (mêmes choix mélangés que l'aperçu) ; r = corrigé, réponses en vert. */
  function itemLignes(ex, i, a, r) {
    const it = ex.items[i] || {};
    const case_ = coche => (coche ? rep('☑ ') : sg('☐ '));
    switch (ex.type) {
      case 'texte_a_trous':
        return [liste(it.segments).flatMap(x => (typeof x === 'string' ? sgGras(x) : [r ? rep(x.trou) : sg(TR)]))];
      case 'qcm':
        return [sgGras(it.question), ...choixAffiches(ex, i).map(c => [case_(r && c.bonne), ...(r && c.bonne ? [rep(sansGras(c.texte))] : sgGras(c.texte))])];
      case 'calcul': return [[...sgGras(it.operation), sg(' = '), r ? rep(it.reponse) : sg(TR)]];
      case 'vrai_faux': {
        const v = it.reponse;
        return [sgGras(it.affirmation), [case_(r && v === true), sg('Vrai', r && v === true ? { c: VERT, g: true } : {}), sg('        '), case_(r && v === false), sg('Faux', r && v === false ? { c: VERT, g: true } : {})]];
      }
      case 'reponse_courte': return [sgGras(it.question), [r ? rep(it.reponse) : sg(TR + TR + TR + TR)]];
      case 'entourer': {
        const bonnes = bonnesIndices(it);
        return [sgGras(it.question), choixEntourer(ex, i).flatMap((c, k) => [...(k ? [sg('      ')] : []), r && bonnes.includes(c.origine) ? rep(`( ${sansGras(c.texte)} )`) : sg(sansGras(c.texte))])];
      }
      case 'surligner':
        return [liste(it.segments).flatMap(x => (typeof x === 'string' ? sgGras(x) : [sg(x.cible, r ? { surligne: true } : {})]))];
      case 'barrer_intrus':
        return [listeIntrus(ex, i).flatMap((c, k) => [...(k ? [sg('      ')] : []), r && c.origine === it.intrus ? sg(c.texte, { barre: true, c: VERT, g: true }) : sg(c.texte)])];
      case 'colorier': {
        const code = liste(it.code);
        return [
          code.flatMap((c, k) => [...(k ? [sg('   ;   ')] : []), sg(c.couleur, { g: true, c: (TEINTES[c.couleur] || '#000000').slice(1) }), sg(` = ${texte(c.categorie)}`)]),
          liste(it.elements).flatMap((e, k) => {
            const c = code[liste(it.reponses)[k]];
            return [...(k ? [sg('      ')] : []), r && c ? sg(`${e} (${c.couleur})`, { g: true, c: (TEINTES[c.couleur] || '#1E7D32').slice(1) }) : sg(`[ ${e} ]`)];
          }),
        ];
      }
      case 'association': {
        // Rangées « 1. chien ● | ● A. aboie » : les exports en font un tableau à deux colonnes
        const d = colonneDroite(ex, i);
        const n = Math.max(liste(it.gauche).length, d.length);
        const lettreDe = g => {
          const p = liste(it.paires).find(([x]) => x === g);
          const x = p && d.find(e => e.origines.includes(p[1]));
          return x ? x.lettre : '';
        };
        return [...(it.consigne ? [sgGras(it.consigne)] : []), {
          relier: Array.from({ length: n }, (_, k) => ({
            g: liste(it.gauche)[k] !== undefined ? `${k + 1}. ${sansGras(liste(it.gauche)[k])}` : '',
            gRep: r && liste(it.gauche)[k] !== undefined ? lettreDe(k) : '',
            d: d[k] ? `${d[k].lettre}. ${sansGras(d[k].texte)}` : '',
          })),
        }];
      }
      case 'frise': {
        const ev = colonneDroite(ex, i);
        const dates = datesFrise(ex, i);
        return [sgGras(it.consigne || 'Écris la lettre de chaque événement sous sa date.'),
          dates.flatMap((dt, k) => {
            const p = liste(it.paires).find(([g]) => g === dt.origine);
            const x = p && ev.find(e => e.origines.includes(p[1]));
            return [...(k ? [sg('      ')] : []), sg(`${dt.texte} : `, { g: true }), r && x ? rep(x.lettre) : sg('___')];
          }),
          ...ev.map(x => [sg(`${x.lettre}. `, { g: true }), ...sgGras(x.texte)])];
      }
      case 'legende':
        return [sgGras(it.consigne || 'Écris le nom de chaque élément numéroté.'),
          ...liste(it.gauche).map((g, k) => {
            const p = liste(it.paires).find(([x]) => x === k);
            return [sg(`${k + 1}. ${sansGras(g)} : `), r && p ? rep(liste(it.droite)[p[1]]) : sg(TR)];
          }),
          [sg('Noms : ', { g: true }), sg(colonneDroite(ex, i).map(x => x.texte).join('   ·   '))]];
      default: return [sgGras(it.question || it.affirmation || it.operation || '')];
    }
  }

  // Consigne avec les verbes en gras, comme l'aperçu
  function consigneMorceaux(ex, a) {
    const t = sansGras(consigneDe(ex));
    if (!a.consigneGras) return [sg(t)];
    const mots = (ex.consigne && liste(ex.consigne.motsCles).length ? ex.consigne.motsCles : VERBES).filter(Boolean);
    const motif = [...mots].sort((x, y) => y.length - x.length).map(m => texte(m).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    return t.split(new RegExp(`(?<!\\p{L})(${motif})(?!\\p{L})`, 'gu')).map((m, k) => sg(m, k % 2 ? { g: true } : {})).filter(m => m.t);
  }

  // Leçon en paragraphes de morceaux (trous, première lettre, deux couleurs par phrase)
  function leconLignes(b, a, r) {
    const contenu = texte(b.contenu).trim();
    const trous = a.leconATrous ? trousLecon(contenu, b.motsCles, a) : null;
    const morceaux = trous ? trous.morceaux : [{ texte: contenu }];
    const paragraphes = [[]];
    let n = 0;
    const couleur = () => (a.alternerCouleurs ? { c: COULEURS_ALTERNEES[n % 2].slice(1) } : {});
    for (const m of morceaux) {
      if (m.texte === undefined) {
        paragraphes[paragraphes.length - 1].push(r ? rep(m.trou) : sg(`${m.indice}${TR}`, { ...couleur(), g: !!m.indice }));
        continue;
      }
      m.texte.split(/(\n+)/).forEach(bout => {
        if (/^\n+$/.test(bout)) { paragraphes.push([]); return; }
        const ici = paragraphes[paragraphes.length - 1];
        if (!ici.length && TITRE_PARTIE.test(bout)) { ici.push(sg(bout.replace(TITRE_PARTIE, '').trim())); ici.titre = true; return; }
        // Fin de phrase (point suivi d'une majuscule) : couleur suivante
        bout.split(/(?<=[.!?…»])(?<!(?:^|[\s(])(?:av|apr|M|Mme|Mlle|Dr|St|Ste|cf|p|ex|env|vol|ch|n°)\.)(\s+)(?=[A-ZÀ-ÖØ-Ý«"(0-9])/u).forEach((x, k) => {
          if (k % 2) { paragraphes[paragraphes.length - 1].push(sg(x)); n++; return; }
          if (x) paragraphes[paragraphes.length - 1].push(sg(x, couleur()));
        });
      });
    }
    let mots = false;
    paragraphes.forEach(p => {
      if (p.titre) { mots = PARTIE_MOTS.test(p.map(m => m.t).join('')); return; }
      const k = mots ? p.findIndex(m => /\s:\s/.test(m.t)) : -1;
      if (k < 0) return;
      const i = p[k].t.search(/\s:\s/);
      p.splice(0, k + 1, ...p.slice(0, k).map(m => ({ ...m, g: true })), ...(i ? [{ ...p[k], t: p[k].t.slice(0, i), g: true }] : []), { ...p[k], t: p[k].t.slice(i) });
    });
    return { trous, paragraphes: paragraphes.filter(p => p.some(m => m.t.trim())) };
  }

  // Lignes structurées d'une fiche, pour Word et LibreOffice : la même fiche que l'aperçu
  // (en-tête, leçon, exercices, consignes encadrées), puis le corrigé sur une nouvelle page :
  // la même fiche, réponses en vert à leur place.
  // style : titre | meta | titre2 | titre3 | consigne | banque | document | question | texte | aide | relier
  function ficheVersLignes(fiche, options, reglages) {
    const a = normaliser(reglages);
    const o = { corrige: true, aides: false, ...(options || {}) };
    const lignes = [];
    const L = (style, segs, extra) => lignes.push({ style, segs: Array.isArray(segs) ? segs : [sg(segs)], ...(extra || {}) });
    const exos = exercicesDe(fiche);
    const avecLecon = liste(fiche.blocs).some(b => b.type === 'lecon' && texte(b.contenu).trim());
    const meta = [fiche.niveau, fiche.matiere].filter(Boolean).join(' · ');

    const version = r => {
      L('meta', 'Nom : ________________     Prénom : ________________', r ? { sautDePage: true } : {});
      L('meta', 'Classe : __________     Date : ____________');
      L('titre', [sg(fiche.titre), ...(r ? [sg('  · Corrigé', { c: VERT })] : [])]);
      if (meta) L('meta', meta);
      let numero = 0;
      const extraitsVus = new Set();
      for (const b of liste(fiche.blocs)) {
        if (b.type === 'lecon' && texte(b.contenu).trim()) {
          L('titre2', texte(b.titre || 'Leçon'));
          const { trous, paragraphes } = leconLignes(b, a, r);
          if (trous) {
            L('consigne', [sg('✏️ '), sg('Complète', { g: true }), sg(` la leçon${a.banqueDeMots ? ' avec les mots de la liste' : ''}.`)]);
            if (a.banqueDeMots) L('banque', melanger(trous.mots, texte(b.contenu).trim()).join('      '));
          }
          paragraphes.forEach(p => L(p.titre ? 'titre3' : 'texte', p));
          continue;
        }
        liste(b.resultats).forEach(res => {
          if (!res || !res.exercise) return;
          const ex = res.exercise;
          numero++;
          if (exos.length > 1) L('titre3', `Exercice ${numero} · ${sansGras(ex.titre || '')}`);
          const extrait = texte(ex.orientation && ex.orientation.extrait);
          if (extrait && !avecLecon && !extraitsVus.has(extrait)) {
            L('document', [sg('📄 ' + texte(ex.orientation.document || 'Document'), { g: true })]);
            extrait.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach((l, k) => L('document', [sg(`L${k + 1}   `, { c: '5B6878' }), sg(l)]));
          }
          extraitsVus.add(extrait);
          if (consigneDe(ex)) L('consigne', [sg(`${PICTO[ex.type] || ''} `), ...consigneMorceaux(ex, a)]);
          if (ex.type === 'texte_a_trous' && a.banqueDeMots) L('banque', banqueDeMots(ex).map(sansGras).join('      '));
          liste(ex.items).forEach((it, i) => {
            const couleur = a.alternerCouleurs ? COULEURS_ALTERNEES[i % 2].slice(1) : undefined;
            const ref = r && refSource(it.source) ? [sg(`  (${refSource(it.source)})`, { c: VERT })] : [];
            itemLignes(ex, i, a, r).forEach((l, j) => {
              if (l && l.relier) {
                if (j === 0) L('question', `${i + 1}.`, { couleur });
                L('relier', [], { rangees: l.relier, couleur });
              } else {
                L(j === 0 ? 'question' : 'texte', [...(j === 0 ? [sg(`${i + 1}. `, { g: true })] : []), ...l, ...(j === 0 ? ref : [])], { couleur, retrait: j > 0 });
              }
            });
            if (o.aides && it.aide) L('aide', `💡 ${sansGras(it.aide)}`);
          });
        });
      }
    };
    version(false);
    if (o.corrige) version(true);
    return lignes;
  }

  return {
    POLICES, REGLAGES_DEFAUT, CHOIX_MAX, decouperFractions, fractionsHtml, COULEURS_ALTERNEES, normaliser, melanger, choixAffiches, limiterChoix, trousLecon, sansTitres, partiesLecon, assemblerParties, trouverPassage, colonneDroite, datesFrise, anneeDe,
    corrigeTexte, ficheHtml, ficheVersLignes, consigneDe, exercicesDe, bonnesIndices, COULEURS: Object.keys(TEINTES),
  };
});
