try {
  var taille = localStorage.getItem('exoeduc-texte');
  if (taille === '-1' || taille === '1' || taille === '2' || taille === '3')
    document.documentElement.setAttribute('data-text-size', taille);
  if (localStorage.getItem('exoeduc-contraste') === 'high')
    document.documentElement.setAttribute('data-contrast', 'high');
} catch (e) {}
