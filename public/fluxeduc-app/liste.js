// Liste déroulante avec recherche et choix multiple (modèle ARIA « combobox ») : on clique, on tape
// pour filtrer, on choisit à la souris, au doigt ou au clavier (flèches, Entrée, Échap).
(function (racine) {
  'use strict';
  let numero = 0;

  /**
   * champ : { libelle, indication, fermer (après un choix), options(recherche) → [{ valeur, html, choisie, bloquee }],
   *           message(recherche, options) → texte au-dessus des choix, choisir(valeur) }
   * Renvoie { rafraichir, vider }.
   */
  function creer(conteneur, champ) {
    const id = `liste-${++numero}`;
    conteneur.classList.add('liste-recherche');
    conteneur.innerHTML = `<input type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}">
      <div class="liste-volet" hidden><p class="liste-message" role="status"></p><ul role="listbox" id="${id}" aria-multiselectable="true"></ul></div>`;
    const saisie = conteneur.querySelector('input');
    const volet = conteneur.querySelector('.liste-volet');
    const liste = conteneur.querySelector('ul');
    saisie.setAttribute('aria-label', champ.libelle);
    liste.setAttribute('aria-label', champ.libelle);
    saisie.placeholder = champ.indication;
    let actif = -1;

    const lignes = () => [...liste.children];
    function activer(i) {
      actif = i;
      lignes().forEach((l, k) => l.classList.toggle('actif', k === i));
      const l = lignes()[i];
      if (l) { saisie.setAttribute('aria-activedescendant', l.id); l.scrollIntoView({ block: 'nearest' }); }
      else saisie.removeAttribute('aria-activedescendant');
    }
    function rafraichir() {
      if (volet.hidden) return;
      const options = champ.options(saisie.value);
      liste.innerHTML = options.map((o, k) => `<li role="option" id="${id}-${k}" aria-selected="${!!o.choisie}"${o.bloquee ? ' aria-disabled="true"' : ''}>${o.html}</li>`).join('');
      lignes().forEach((l, k) => { l.dataset.valeur = options[k].valeur; });
      conteneur.querySelector('.liste-message').textContent = champ.message(saisie.value, options);
      activer(Math.min(actif, options.length - 1));
    }
    function ouvrir() {
      if (!volet.hidden) return;
      volet.hidden = false;
      saisie.setAttribute('aria-expanded', 'true');
      actif = -1;
      rafraichir();
      liste.scrollTop = 0;
    }
    function fermer() {
      volet.hidden = true;
      saisie.setAttribute('aria-expanded', 'false');
      saisie.removeAttribute('aria-activedescendant');
      saisie.value = '';
    }
    function choisir(ligne) {
      if (!ligne || ligne.getAttribute('aria-disabled')) return;
      const { valeur } = ligne.dataset;
      if (champ.fermer) fermer();
      champ.choisir(valeur);
      rafraichir();
    }

    // Un clic sur le champ ouvre la liste, un second la referme (sauf pendant une recherche)
    saisie.addEventListener('click', () => { if (volet.hidden) ouvrir(); else if (!saisie.value) fermer(); });
    saisie.addEventListener('input', () => {
      ouvrir();
      actif = -1;
      rafraichir();
      liste.scrollTop = 0;
      if (saisie.value.trim()) activer(lignes().findIndex(l => !l.getAttribute('aria-disabled')));
    });
    saisie.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (volet.hidden) return ouvrir();
        const n = lignes().length;
        if (n) activer(e.key === 'ArrowDown' ? (actif + 1) % n : (actif <= 0 ? n : actif) - 1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (volet.hidden) ouvrir(); else choisir(lignes()[actif]);
      } else if (e.key === 'Escape') fermer();
    });
    // Le champ garde le clavier quand on clique dans la liste
    volet.addEventListener('mousedown', e => e.preventDefault());
    liste.addEventListener('click', e => choisir(e.target.closest('li')));
    conteneur.addEventListener('focusout', e => { if (!conteneur.contains(e.relatedTarget)) fermer(); });
    return { rafraichir, vider: fermer };
  }

  racine.ListeRecherche = { creer };
})(window);
