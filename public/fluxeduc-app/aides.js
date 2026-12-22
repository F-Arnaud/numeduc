// Bulles d'aide : un bouton « ? » (data-aide) ouvre l'explication de l'encart, juste à côté.
// Une seule bulle à la fois ; un second clic, un clic ailleurs ou Échap la ferme.
(function () {
  'use strict';
  const AIDES = {
    sujet: ['Le sujet', '<p>Dis pour qui est la fiche et sur quoi elle porte : la classe, la matière, puis 1 à 3 compétences du programme.</p>'],
    competences: ['Compétence ou notion clé ?', `<p><b>Une compétence</b>, c’est ce que l’élève doit apprendre à faire ou à comprendre. Elle donne le sujet de la fiche.<br><i>Exemple en CP : « Mots de la même famille ».</i></p>
      <p><b>Une notion clé</b>, c’est un mot ou une idée à connaître pour réussir cette compétence.<br><i>Exemple : « famille de mots », « radical commun ».</i></p>
      <p>Choisis d’abord la compétence. Ensuite, si tu veux, précise les notions clés à travailler.</p>
      <p>Tu peux chercher avec un mot du titre, une notion clé ou un mot de la description, avec ou sans accents.</p>`],
    cles: ['Notions clés à traiter', `<p>Ce sont les mots et les idées à connaître pour réussir la compétence choisie.</p>
      <p>Choisis-en une ou plusieurs : la leçon et les exercices se concentrent dessus. Sans choix, elles sont toutes traitées.</p>`],
    contenu: ['D’où vient le contenu ?', `<p><b>Sans document</b> : l’IA écrit à partir du programme et de ses connaissances.</p>
      <p><b>Mes documents seulement</b> : l’IA a pour consigne de ne rien ajouter à tes documents.</p>
      <p><b>Mes documents + l’IA</b> : tes documents d’abord, complétés par le programme et l’IA.</p>`],
    fiche: ['Sur la fiche', `<p>Choisis la leçon, les exercices, ou les deux.</p>
      <p>Pour chaque exercice, règle le type, le nombre de questions et la compétence travaillée. Avec plusieurs compétences, les exercices se les répartissent.</p>
      <p>5 exercices et 25 questions au plus par fiche.</p>`],
    titre: ['Titre et export', '<p>Change le titre, imprime la fiche ou enregistre-la en PDF, ou télécharge-la pour Word ou LibreOffice.</p>'],
    sources: ['Sources', '<p>Ce qui a servi à créer la fiche : tes documents, le programme, l’IA. Cette liste est pour toi : elle n’est ni imprimée ni exportée.</p>'],
    reglages: ['Adapter ou modifier ?', `<p><b>Adapter la fiche</b> change sa présentation et les aides : corrigé, coups de pouce, texte à trous, taille, espacements, couleurs.</p>
      <p><b>Modifier le contenu</b> change les textes : la leçon, les questions et les réponses. Tu peux aussi cliquer directement sur un élément de la fiche.</p>`],
    verifier: ['À vérifier', `<p>Une seconde IA a relu la fiche. Les passages dont elle doute sont listés ici.</p>
      <p>Clique sur un point pour le voir dans la fiche, puis choisis de le conserver, de le modifier ou de prendre la correction proposée. Relis quand même toute la fiche : la relecture peut laisser passer une erreur.</p>`],
  };

  const bulle = document.createElement('div');
  bulle.className = 'bulle-aide';
  bulle.id = 'bulle-aide';
  bulle.setAttribute('role', 'status');
  bulle.hidden = true;
  document.body.appendChild(bulle);
  let ouverte = null;

  function fermer() {
    if (!ouverte) return;
    ouverte.setAttribute('aria-expanded', 'false');
    ouverte = null;
    bulle.hidden = true;
  }
  function ouvrir(bouton) {
    const [titre, html] = AIDES[bouton.dataset.aide];
    fermer();
    ouverte = bouton;
    bouton.setAttribute('aria-expanded', 'true');
    bulle.hidden = false;
    bulle.innerHTML = `<b class="bulle-titre">${titre}</b>${html}`;
    // Sous le bouton, sans sortir de l'écran
    const r = bouton.getBoundingClientRect();
    const large = document.documentElement.clientWidth;
    const gauche = Math.max(12, Math.min(r.left - 24, large - bulle.offsetWidth - 12));
    bulle.style.left = `${gauche + window.scrollX}px`;
    bulle.style.top = `${r.bottom + window.scrollY + 10}px`;
    bulle.style.setProperty('--fleche', `${r.left + r.width / 2 - gauche}px`);
  }

  document.addEventListener('click', e => {
    const bouton = e.target.closest('[data-aide]');
    if (bouton) { if (bouton === ouverte) fermer(); else ouvrir(bouton); }
    else if (!bulle.contains(e.target)) fermer();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fermer(); });
  window.addEventListener('resize', fermer);
  window.addEventListener('blur', fermer); // clic dans l'aperçu de la fiche

  /** Bouton « ? » d'une aide, à placer dans une page construite par app.js. */
  window.boutonAide = cle => `<button type="button" class="aide" data-aide="${cle}" aria-expanded="false" aria-label="Aide : ${AIDES[cle][0]}">?</button>`;
  document.querySelectorAll('[data-place-aide]').forEach(p => { p.outerHTML = window.boutonAide(p.dataset.placeAide); });
})();
