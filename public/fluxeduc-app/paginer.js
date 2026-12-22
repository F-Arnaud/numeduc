// Aperçu en feuilles A4 (repris d'ExoEduc, src/paginer.ts) : la fiche est découpée à l'écran
// comme elle le sera à l'impression, chaque page dessinée comme une feuille, avec son numéro.
// Rien de tout cela ne s'imprime (@media screen).
(function (racine) {
  'use strict';
  const MM = 96 / 25.4;
  const PAGE = 297 * MM;
  const ECART = 8 * MM;
  const MARGE_HAUT = 14 * MM;
  const MARGE_BAS = 14 * MM;
  const UTILE = PAGE - MARGE_HAUT - MARGE_BAS;
  const PAS = PAGE + ECART;

  const style = fond => `
@media screen {
  html { background: #e6dccf !important; zoom: var(--ex-zoom, 1); }
  body { background: transparent !important; position: relative; width: 210mm; margin: 0 auto !important; padding: ${ECART}px 0 !important; }
  main { max-width: none !important; width: 210mm; margin: 0 !important; padding: 14mm 15mm !important; position: relative; z-index: 1;
    min-height: var(--ex-hauteur, auto); box-sizing: border-box; }
  [data-ex-pousse] { margin-top: var(--ex-mt) !important; }
  .ex-feuilles { position: absolute; left: 0; width: 210mm; z-index: 0; pointer-events: none; }
  .ex-feuille { position: absolute; left: 0; width: 210mm; height: 297mm; background: ${fond}; box-shadow: 0 1px 5px rgba(20, 30, 45, .28); }
  .ex-numero { position: absolute; right: 15mm; bottom: 5mm; font: 9pt Arial, sans-serif; color: #7b8794; }
}
@media print { .ex-feuilles { display: none !important; } }`;

  /** Morceaux qui ne se coupent pas : questions, consignes, titres… Une longue liste se coupe entre ses lignes,
   *  la leçon entre ses paragraphes (sinon une leçon d'une demi-page laissait la première feuille vide). */
  function unites(main) {
    const sortie = [];
    const ajouter = (el, saut) => {
      if (el.matches('ol.items, ol.lignes-lecon')) {
        Array.from(el.children).forEach((li, k) => sortie.push({ el: li, saut: saut && k === 0 }));
      } else if (el.matches('.texte-lecon') || (el.matches('.document') && el.getBoundingClientRect().height > UTILE)) {
        const morceaux = el.querySelectorAll(':scope > h3, :scope > ol > li, :scope > p, :scope > ol.lignes-lecon > li');
        if (morceaux.length) Array.from(morceaux).forEach((x, k) => sortie.push({ el: x, saut: saut && k === 0 }));
        else sortie.push({ el, saut });
      } else sortie.push({ el, saut });
    };
    for (const enfant of Array.from(main.children)) {
      if (enfant.tagName === 'SECTION') {
        Array.from(enfant.children).forEach((x, k) => ajouter(x, k === 0 && enfant.classList.contains('saut')));
      } else if (enfant.tagName !== 'SCRIPT') ajouter(enfant, enfant.classList.contains('saut'));
    }
    return sortie;
  }

  const LIE_AU_SUIVANT = el => el.matches('h2, h3, .consigne, .banque, section > p.meta');

  /** Met la fiche en feuilles A4 dans le document de l'aperçu. Renvoie le nombre de pages. */
  function paginer(doc) {
    const main = doc.querySelector('main');
    if (!main) return 0;
    const fenetre = doc.defaultView;
    const prec = doc.querySelector('.ex-feuilles');
    if (prec) prec.remove();
    const ancien = doc.getElementById('ex-pages');
    if (ancien) ancien.remove();
    const fond = fenetre.getComputedStyle(doc.body).backgroundColor || '#fff';
    const css = doc.createElement('style');
    css.id = 'ex-pages';
    css.textContent = style(fond);
    doc.head.appendChild(css);
    doc.documentElement.style.setProperty('--ex-zoom', '1');

    const origine = () => main.getBoundingClientRect().top;
    const pousser = (el, y) => {
      const haut = el.getBoundingClientRect().top - origine();
      if (y <= haut + 0.5) return;
      const mt = parseFloat(fenetre.getComputedStyle(el).marginTop) || 0;
      el.setAttribute('data-ex-pousse', '');
      let valeur = mt + (y - haut);
      el.style.setProperty('--ex-mt', `${valeur}px`);
      // Les marges qui fusionnaient ne fusionnent plus : on corrige une fois d'après la position réelle.
      const reste = y - (el.getBoundingClientRect().top - origine());
      if (Math.abs(reste) > 0.5) {
        valeur += reste;
        el.style.setProperty('--ex-mt', `${valeur}px`);
      }
    };
    const liste = unites(main);
    let bas = 0;
    liste.forEach(({ el, saut }, n) => {
      let r = el.getBoundingClientRect();
      if (!r.height) return;
      const haut = r.top - origine();
      const page = Math.floor(haut / PAS);
      const finPage = page * PAS + PAGE - MARGE_BAS;
      let cible = -1;
      if (saut && bas > 0) cible = Math.floor((bas - 1) / PAS) + 1;
      else if (haut >= finPage - 1) cible = page + 1;
      else if (r.bottom - origine() > finPage + 0.5 && r.height <= UTILE) cible = page + 1;
      if (cible >= 0) {
        const y = cible * PAS + MARGE_HAUT;
        // Un titre ou une consigne ne reste pas seul en bas de page : il part avec la question qui le suit.
        let premier = n;
        while (
          !saut && n - premier < 3 && premier > 0 &&
          LIE_AU_SUIVANT(liste[premier - 1].el) && !liste[premier].saut &&
          Math.floor((liste[premier - 1].el.getBoundingClientRect().top - origine()) / PAS) === page &&
          liste[premier - 1].el.getBoundingClientRect().top - origine() > page * PAS + MARGE_HAUT + 1
        ) premier--;
        pousser(liste[premier].el, y);
        if (premier !== n) {
          r = el.getBoundingClientRect();
          if (r.bottom - origine() > cible * PAS + PAGE - MARGE_BAS + 0.5 && r.height <= UTILE) pousser(el, (cible + 1) * PAS + MARGE_HAUT);
        }
        r = el.getBoundingClientRect();
      }
      bas = Math.max(bas, r.bottom - origine());
    });

    const pages = Math.max(1, Math.floor((bas + MARGE_BAS - 1) / PAS) + 1);
    main.style.setProperty('--ex-hauteur', `${pages * PAS - ECART}px`);
    const feuilles = doc.createElement('div');
    feuilles.className = 'ex-feuilles';
    feuilles.setAttribute('aria-hidden', 'true');
    feuilles.style.top = `${main.offsetTop}px`;
    for (let k = 0; k < pages; k++) {
      const f = doc.createElement('div');
      f.className = 'ex-feuille';
      f.style.top = `${k * PAS}px`;
      const num = doc.createElement('span');
      num.className = 'ex-numero';
      num.textContent = `Page ${k + 1} / ${pages}`;
      f.appendChild(num);
      feuilles.appendChild(f);
    }
    doc.body.appendChild(feuilles);
    ajusterZoom(doc);
    return pages;
  }

  /** Réduit les feuilles si le cadre de l'aperçu est plus étroit qu'une page A4. */
  function ajusterZoom(doc) {
    const largeur = (doc.defaultView && doc.defaultView.innerWidth) || 0;
    const voulu = 210 * MM + 2 * ECART;
    doc.documentElement.style.setProperty('--ex-zoom', String(largeur && largeur < voulu ? largeur / voulu : 1));
  }

  racine.Paginer = { paginer, ajusterZoom };
})(typeof window !== 'undefined' ? window : globalThis);
