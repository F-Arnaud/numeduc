// Recherche d'une compétence du programme : titre, notions clés, domaine et description, sans tenir
// compte des accents ni des majuscules. Tout se fait ici, sans appel à l'IA.
(function (racine) {
  'use strict';
  const plier = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  const LETTRES = /[\p{L}\p{N}\p{M}]+/gu;
  const motsDe = t => (String(t || '').match(LETTRES) || []).map(plier);

  // Un mot cherché correspond au début d'un mot du texte (« etre » trouve « Être », pas « mètre »),
  // et son pluriel au singulier (« fractions » trouve « fraction »).
  const correspond = (cherche, mot) => mot.startsWith(cherche) || (cherche.length > 3 && /[sx]$/.test(cherche) && mot === cherche.slice(0, -1));
  const contient = (textes, cherches) => {
    const mots = textes.flatMap(motsDe);
    return cherches.every(c => mots.some(m => correspond(c, m)));
  };

  /** Compétences qui contiennent tous les mots cherchés : d'abord par le titre, puis par les notions clés, puis par le reste. */
  function chercher(competences, texte) {
    const cherches = motsDe(texte);
    if (!cherches.length) return competences.slice();
    const rangs = [[], [], []];
    for (const c of competences) {
      const cles = [c.titre, ...(c.mots || [])];
      if (contient([c.titre], cherches)) rangs[0].push(c);
      else if (contient(cles, cherches)) rangs[1].push(c);
      else if (contient([...cles, c.domaine, c.description], cherches)) rangs[2].push(c);
    }
    return rangs.flat();
  }

  /** Découpe un texte en morceaux { texte, trouve } pour surligner les mots cherchés. */
  function morceaux(texte, recherche) {
    const cherches = motsDe(recherche);
    const t = String(texte || '');
    const suite = [];
    let fin = 0;
    for (const m of t.matchAll(LETTRES)) {
      if (!cherches.some(c => correspond(c, plier(m[0])))) continue;
      if (m.index > fin) suite.push({ texte: t.slice(fin, m.index), trouve: false });
      suite.push({ texte: m[0], trouve: true });
      fin = m.index + m[0].length;
    }
    if (fin < t.length) suite.push({ texte: t.slice(fin), trouve: false });
    return suite;
  }

  racine.Recherche = { chercher, morceaux };
})(typeof window !== 'undefined' ? window : globalThis);
