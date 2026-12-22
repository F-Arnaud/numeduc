// FluxEduc — interface sur un seul écran (comme TextEduc et ExoEduc) :
// la demande à gauche, la fiche à droite, mise à jour aussitôt.
// Aucun appel aux IA sans clic explicite : « Créer la fiche » (une génération)
// et « Trouver la compétence » (une suggestion).
// Une « compétence » à l'écran (élément du programme) s'appelle « notion » dans le code et l'API.

const $ = id => document.getElementById(id);

// Version en ligne (numeduc.fr/fluxeduc-app) : en-ligne/navigateur.js est chargé avant ce fichier et
// fournit l'adresse de l'API, la lecture des documents et les exports, faits dans le navigateur.
// En local (node server.js), EN_LIGNE est absent et tout passe par le serveur.
const EN_LIGNE = window.FluxEnLigne || null;
const API = EN_LIGNE ? EN_LIGNE.api : '/api';

const MATIERES = {
  francais: 'Français', maths: 'Maths', questionner_le_monde: 'Questionner le monde', histoire_geo: 'Histoire-géographie',
  svt: 'SVT', physique_chimie: 'Physique-chimie', emc: 'EMC', ses: 'SES', philosophie: 'Philosophie',
};
const NIVEAUX = ['CP', 'CE1', 'CE2', 'CM1', 'CM2', '6e', '5e', '4e', '3e', '2de', '1re', 'Tle'];
// Types d'exercice ExoEduc et leur libellé. Seuls ceux qui conviennent à la notion choisie
// sont proposés (notions.json : champ « types », règles d'ExoEduc), le plus adapté en premier.
const LIBELLES_TYPES = {
  qcm: 'QCM', vrai_faux: 'Vrai ou faux', texte_a_trous: 'Texte à trous', reponse_courte: 'Réponse courte',
  association: 'Relier', calcul: 'Calcul', entourer: 'Entourer', surligner: 'Surligner', barrer_intrus: 'Barrer l’intrus',
  dates: 'Relier les dates et les événements', colorier: 'Colorier', legende: 'Légende',
};
const TYPES_DEFAUT = ['qcm', 'vrai_faux', 'association', 'entourer', 'texte_a_trous', 'barrer_intrus', 'reponse_courte'];
// La frise n'est plus proposée, mais les anciennes fiches qui en ont une s'ouvrent toujours
const libelleType = t => LIBELLES_TYPES[t] || (t === 'frise' ? 'Frise chronologique' : t);
const NB_QUESTIONS = [3, 5, 8, 10];
// Limites d'une fiche (demande d'Arnaud, 22/12/2026)
const EXERCICES_MAX = 5;
const QUESTIONS_MAX = 25;

let notions = [];
let fichiers = [];
let fiche = null;
let options = { corrige: false, aides: false };
let reglages = { ...Rendu.REGLAGES_DEFAUT };

// ---------- Mémoire locale (réglages + dernière fiche : un rechargement ne coûte pas de crédits) ----------

const memoire = {
  lire(cle, defaut) {
    try { const v = JSON.parse(localStorage.getItem('fluxeduc:' + cle)); return v ?? defaut; } catch { return defaut; }
  },
  ecrire(cle, v) {
    try { localStorage.setItem('fluxeduc:' + cle, JSON.stringify(v)); } catch { /* stockage plein ou interdit */ }
  },
};

// ---------- Sujet : classe, matière, notion ----------

function remplirMatieres() {
  const niveau = $('niveau').value;
  const dispo = Object.keys(MATIERES).filter(m => notions.some(n => n.matiere === m && n.niveau === niveau));
  const avant = $('matiere').value;
  $('matiere').innerHTML = dispo.map(m => `<option value="${m}">${MATIERES[m]}</option>`).join('');
  if (dispo.includes(avant)) $('matiere').value = avant;
}

// Jusqu'à 3 notions par fiche : la leçon les couvre toutes, les exercices se les répartissent
const NOTIONS_MAX = 3;
let notionsChoisies = [];
// Notions clés à traiter, par compétence choisie : { id: [notions clés] } ; aucun choix = toutes
let notionsCles = {};

const surligner = (t, recherche) => Recherche.morceaux(t, recherche).map(m => m.trouve ? `<mark>${echapper(m.texte)}</mark>` : echapper(m.texte)).join('');

const listeCompetences = ListeRecherche.creer($('competences'), {
  libelle: 'Compétences du programme',
  indication: 'Choisis ou recherche : fractions, Rome, accord…',
  fermer: true,
  options(recherche) {
    const plein = notionsChoisies.length >= NOTIONS_MAX;
    const liste = notions.filter(n => n.niveau === $('niveau').value && n.matiere === $('matiere').value);
    return Recherche.chercher(liste, recherche).map(n => {
      const cles = surligner((n.mots || []).join(', '), recherche);
      // Trouvée grâce au domaine ou à la description : on les montre, sinon le résultat surprend
      const description = Recherche.chercher([{ titre: n.titre, mots: n.mots }], recherche).length ? '' : surligner(`${n.domaine} : ${n.description}`, recherche);
      const choisie = notionsChoisies.includes(n.id);
      return { valeur: n.id, choisie, bloquee: plein && !choisie,
        html: `<b>${surligner(n.titre, recherche)}</b>${cles ? `<small>Notions clés : ${cles}</small>` : ''}${description ? `<small>${description}</small>` : ''}` };
    });
  },
  message(recherche, options) {
    if (!options.length) return 'Aucune compétence trouvée dans cette classe et cette matière. Essaie un autre mot.';
    if (notionsChoisies.length >= NOTIONS_MAX) return `Limite atteinte : ${NOTIONS_MAX} compétences au plus par fiche. Retires-en une pour en choisir une autre.`;
    return `${options.length} compétence${options.length > 1 ? 's' : ''}`;
  },
  choisir: id => (notionsChoisies.includes(id) ? retirerNotion : ajouterNotion)(id),
});

// Avant tout choix : toutes les notions clés de la classe et de la matière. En choisir une choisit aussi sa compétence.
const listeToutesCles = ListeRecherche.creer($('toutes-cles'), {
  libelle: 'Notions clés',
  indication: 'Choisis ou recherche une notion clé : radical, périmètre…',
  fermer: true,
  options(recherche) {
    const toutes = notions.filter(n => n.niveau === $('niveau').value && n.matiere === $('matiere').value)
      .flatMap(n => (n.mots || []).map((m, i) => ({ titre: m, mots: [n.titre], valeur: `${i}:${n.id}` })));
    return Recherche.chercher(toutes, recherche).map(x => ({ valeur: x.valeur,
      html: `<b>${surligner(x.titre, recherche)}</b><small>Compétence : ${surligner(x.mots[0], recherche)}</small>` }));
  },
  message: (recherche, options) => (options.length ? 'La compétence qui va avec est choisie en même temps.' : 'Aucune notion clé trouvée dans cette classe et cette matière. Essaie un autre mot.'),
  choisir(valeur) {
    const [, i, id] = /^(\d+):(.*)$/.exec(valeur);
    const { mots } = notions.find(n => n.id === id);
    if (mots.length > 1) notionsCles[id] = [mots[i]];
    ajouterNotion(id);
  },
});

function remplirNotions() {
  listeCompetences.vider();
  listeToutesCles.vider();
  majNotionsChoisies();
}

function ajouterNotion(id) {
  if (!id || notionsChoisies.includes(id) || notionsChoisies.length >= NOTIONS_MAX) return;
  montrerErreur('');
  notionsChoisies.push(id);
  majNotionsChoisies();
}

function retirerNotion(id) {
  notionsChoisies = notionsChoisies.filter(x => x !== id);
  delete notionsCles[id];
  majNotionsChoisies();
}

function majNotionsChoisies() {
  // Une notion d'une autre classe ou matière ne reste pas choisie
  notionsChoisies = notionsChoisies.filter(id => { const n = notions.find(x => x.id === id); return n && n.niveau === $('niveau').value && n.matiere === $('matiere').value; });
  notionsCles = Object.fromEntries(Object.entries(notionsCles).filter(([id]) => notionsChoisies.includes(id)));
  $('notions-choisies').innerHTML = notionsChoisies.map(id => {
    const n = notions.find(x => x.id === id);
    return `<li><div class="choisie"><b>${echapper(n.titre)}</b> <button type="button" data-retirer="${id}" title="Retirer cette compétence" aria-label="Retirer ${echapper(n.titre)}">✕</button></div></li>`;
  }).join('');
  [...$('notions-choisies').children].forEach((li, i) => ajouterListeCles(li, notions.find(n => n.id === notionsChoisies[i])));
  $('bloc-toutes-cles').hidden = notionsChoisies.length > 0;
  document.querySelectorAll('.exo-notion').forEach(remplirNotionExo);
}

/** Sous une compétence choisie : la liste de ses notions clés, et celles choisies en pastilles. */
function ajouterListeCles(li, n) {
  const mots = n.mots || [];
  if (mots.length < 2) return;
  li.insertAdjacentHTML('beforeend', `<p class="cles-titre">Notions clés à traiter ${boutonAide('cles')}</p><ul class="cles"></ul><div></div>`);
  const [zone, pastilles] = [li.querySelector('.cles + div'), li.querySelector('.cles')];
  const choisies = () => notionsCles[n.id] || [];
  const basculer = m => {
    notionsCles[n.id] = mots.filter(x => (x === m) !== choisies().includes(x));
    montrer();
  };
  const montrer = () => {
    pastilles.innerHTML = choisies().map(m => `<li>${echapper(m)} <button type="button" title="Retirer cette notion clé" aria-label="Retirer ${echapper(m)}">✕</button></li>`).join('')
      || '<li class="toutes">Toutes (aucun choix fait)</li>';
  };
  const liste = ListeRecherche.creer(zone, {
    libelle: `Notions clés à traiter : ${n.titre}`,
    indication: 'Choisis ou recherche une notion clé…',
    options: recherche => Recherche.chercher(mots.map(m => ({ titre: m })), recherche)
      .map(({ titre }) => ({ valeur: titre, choisie: choisies().includes(titre), html: surligner(titre, recherche) })),
    message: (recherche, options) => (options.length ? 'Tu peux en choisir plusieurs. Sans choix, toutes sont traitées.' : 'Aucune notion clé trouvée.'),
    choisir: basculer,
  });
  pastilles.addEventListener('click', e => {
    const bouton = e.target.closest('button');
    if (!bouton) return;
    basculer(choisies()[[...pastilles.children].indexOf(bouton.parentElement)]);
    liste.rafraichir();
  });
  montrer();
}

function remplirNotionExo(select) {
  const avant = select.value;
  const liste = notions.filter(n => n.niveau === $('niveau').value && n.matiere === $('matiere').value);
  const choisies = liste.filter(n => notionsChoisies.includes(n.id));
  const autres = liste.filter(n => !notionsChoisies.includes(n.id));
  const opt = n => `<option value="${n.id}">${echapper(n.titre)}</option>`;
  select.innerHTML = `<option value="">${notionsChoisies.length > 1 ? 'Compétences de la fiche (réparties)' : 'Compétence de la fiche'}</option>`
    + (choisies.length ? `<optgroup label="Compétences choisies">${choisies.map(opt).join('')}</optgroup>` : '')
    + (autres.length ? `<optgroup label="Autres compétences">${autres.map(opt).join('')}</optgroup>` : '');
  if (liste.some(n => n.id === avant)) select.value = avant;
  const carte = select.closest('.carte-exo');
  if (carte) remplirTypes(carte);
}

// Notion d'un exercice : la sienne, sinon les notions choisies à tour de rôle
function notionDeCarte(carte) {
  const propre = carte.querySelector('.exo-notion').value;
  if (propre) return propre;
  const i = [...document.querySelectorAll('.carte-exo')].indexOf(carte);
  return notionsChoisies.length ? notionsChoisies[Math.max(0, i) % notionsChoisies.length] : '';
}

function echapper(t) {
  return String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Dans un texte déjà échappé, écrit « FluxEduc » avec sa police et ses couleurs (.app-nom). */
function nommerAppli(html) {
  return html.replaceAll('FluxEduc', '<span class="app-nom"><span class="app-pre">Flux</span><span class="app-educ">Educ</span></span>');
}

// ---------- Exercices demandés ----------

// Types adaptés à la notion d'un exercice (la sienne, sinon celle de la fiche)
function typesDe(carte) {
  const n = notions.find(x => x.id === notionDeCarte(carte));
  return (n && n.types && n.types.length) ? n.types : TYPES_DEFAUT;
}

function remplirTypes(carte) {
  const select = carte.querySelector('.exo-type');
  const avant = select.value || select.dataset.voulu;
  const types = typesDe(carte);
  select.innerHTML = types.map((t, k) => `<option value="${t}">${LIBELLES_TYPES[t] || t}${k === 0 ? ' (conseillé)' : ''}</option>`).join('');
  if (types.includes(avant)) select.value = avant;
}

// Questions encore possibles sur la fiche, sans compter celles de la carte donnée
function questionsRestantes(sauf) {
  const prises = [...document.querySelectorAll('.carte-exo')].filter(c => c !== sauf).reduce((s, c) => s + Number(c.querySelector('.exo-nb').value), 0);
  return QUESTIONS_MAX - prises;
}

function ajouterExercice(type, nb = 5) {
  const reste = questionsRestantes();
  if (document.querySelectorAll('.carte-exo').length >= EXERCICES_MAX || reste < NB_QUESTIONS[0]) return;
  nb = NB_QUESTIONS.filter(n => n <= Math.min(nb, reste)).pop();
  const carte = document.createElement('div');
  carte.className = 'carte-exo';
  carte.innerHTML = `
    <div class="deux">
      <label>Type
        <select class="exo-type"></select>
      </label>
      <label>Questions
        <select class="exo-nb">${NB_QUESTIONS.map(n => `<option${n === nb ? ' selected' : ''}>${n}</option>`).join('')}</select>
      </label>
    </div>
    <label>Compétence <select class="exo-notion"></select></label>
    <button type="button" class="retirer" title="Retirer cet exercice" aria-label="Retirer cet exercice">✕</button>`;
  carte.querySelector('.retirer').addEventListener('click', () => { carte.remove(); document.querySelectorAll('.carte-exo').forEach(remplirTypes); majTotal(); });
  carte.querySelector('.exo-nb').addEventListener('change', majTotal);
  carte.querySelector('.exo-notion').addEventListener('change', () => remplirTypes(carte));
  if (type) carte.querySelector('.exo-type').dataset.voulu = type;
  remplirNotionExo(carte.querySelector('.exo-notion'));
  $('exercices').appendChild(carte);
  remplirTypes(carte);
  majTotal();
}

// Sur la fiche : la leçon, les exercices, ou les deux
const contenuChoisi = () => (document.querySelector('input[name="contenu"]:checked') || {}).value || 'exercices';
const avecLecon = () => contenuChoisi() !== 'exercices';
const avecExercices = () => contenuChoisi() !== 'lecon';

function exercicesDemandes() {
  if (!avecExercices()) return [];
  return [...document.querySelectorAll('.carte-exo')].map(c => ({
    type: c.querySelector('.exo-type').value,
    nbQuestions: Number(c.querySelector('.exo-nb').value),
    notionId: notionDeCarte(c),
  }));
}

function majTotal() {
  const n = exercicesDemandes().reduce((s, e) => s + e.nbQuestions, 0);
  const cartes = [...document.querySelectorAll('.carte-exo')];
  const pleinExos = cartes.length >= EXERCICES_MAX;
  const pleinQuestions = questionsRestantes() < NB_QUESTIONS[0];
  const limite = pleinExos && pleinQuestions ? `Limite atteinte : ${EXERCICES_MAX} exercices et ${QUESTIONS_MAX} questions au plus par fiche.`
    : pleinExos ? `Limite atteinte : ${EXERCICES_MAX} exercices au plus par fiche.`
      : pleinQuestions ? `Limite atteinte : ${QUESTIONS_MAX} questions au plus par fiche. Pour ajouter un exercice, réduis le nombre de questions des autres.` : '';
  $('total').textContent = n ? `Total : ${n} question${n > 1 ? 's' : ''} sur ${QUESTIONS_MAX} au plus` : '';
  $('limite').textContent = avecExercices() ? limite : '';
  // Les nombres de questions qui dépasseraient la limite ne peuvent pas être choisis
  cartes.forEach(c => { const reste = questionsRestantes(c); c.querySelectorAll('.exo-nb option').forEach(o => { o.disabled = Number(o.value) > reste; }); });
  const avec = avecExercices();
  $('exercices').hidden = !avec;
  $('ajouter-exo').hidden = !avec;
  $('ajouter-exo').disabled = pleinExos || pleinQuestions;
}

// ---------- Document ----------

$('fichiers').addEventListener('change', e => {
  fichiers = [...e.target.files];
  $('liste-fichiers').innerHTML = fichiers.map(f => `<li>${f.type.startsWith('image/') ? '📷' : '📄'} ${echapper(f.name)}${/\.(doc|xls|ppt)$/i.test(f.name) ? ' <b class="attention">: ancien format, enregistre-le en .docx, .xlsx ou PDF</b>' : ''}</li>`).join('');
  majDocument();
});
$('texte').addEventListener('input', majDocument);

function majDocument() {
  const mode = modeDocument();
  const avecDocs = mode !== 'aucun';
  $('zone-docs').hidden = !avecDocs;
  document.querySelectorAll('.choix-carte').forEach(c => c.classList.toggle('actif', c.querySelector('input').checked));
  // Ce que la fiche contiendra, en une phrase (ce que fait vraiment le serveur : orchestrator/agent.js)
  const lecon = { aucun: 'leçon rédigée par l’IA (à relire)', seul: 'leçon tirée de tes documents', mix: 'leçon qui combine tes documents, le programme officiel et l’IA' }[mode];
  const exos = { aucun: 'exercices d’après le programme officiel', seul: 'exercices sur tes documents uniquement', mix: 'exercices sur tes documents, complétés par le programme officiel' }[mode];
  const morceaux = [avecLecon() ? lecon : '', avecExercices() ? exos : ''].filter(Boolean);
  const phrase = morceaux.join(' + ');
  $('resume-contenu').textContent = `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}. Les sources sont indiquées dans l’app, à côté de la fiche (pas sur la fiche).`;
  $('suggerer').hidden = !avecDocs || !$('texte').value.trim();
  majTotal();
}


const modeDocument = () => (document.querySelector('input[name="mode-doc"]:checked') || {}).value || 'aucun';
document.querySelectorAll('input[name="mode-doc"], input[name="contenu"]').forEach(r => r.addEventListener('change', majDocument));

function lireFichier(f) {
  return new Promise(resolve => {
    const lecteur = new FileReader();
    lecteur.onload = () => {
      const base64 = String(lecteur.result).split(',')[1];
      resolve(f.type.startsWith('image/') ? { nom: f.name, type: f.type, imageBase64: base64 } : { nom: f.name, type: f.type, contenuBase64: base64 });
    };
    lecteur.onerror = () => resolve({ nom: f.name, type: f.type });
    lecteur.readAsDataURL(f);
  });
}

// Suggestion de notion : un seul appel, sur clic, et pas deux fois pour le même texte
let derniereSuggestion = '';
let suggestion = null;
$('suggerer').addEventListener('click', async () => {
  const corps = JSON.stringify({
    documents: { titre: $('titre').value, texte: $('texte').value },
    options: { matiere: $('matiere').value, niveau: $('niveau').value },
  });
  if (corps === derniereSuggestion) return;
  derniereSuggestion = corps;
  $('suggerer').disabled = true;
  try {
    const res = await fetch(API + '/suggestion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corps });
    suggestion = (await res.json()).suggestion;
  } catch { suggestion = null; }
  $('suggerer').disabled = false;
  $('suggestion').hidden = false;
  $('suggestion-oui').hidden = !suggestion;
  $('suggestion-texte').textContent = suggestion
    ? `Compétence proposée : ${suggestion.titre} (${MATIERES[suggestion.matiere] || suggestion.matiere}, ${suggestion.niveau}).`
    : 'Aucune compétence trouvée automatiquement. Choisis-la dans la liste.';
});
$('suggestion-oui').addEventListener('click', () => {
  if (!suggestion) return;
  $('niveau').value = suggestion.niveau;
  remplirMatieres();
  $('matiere').value = suggestion.matiere;
  notionsChoisies = [];
  remplirNotions();
  ajouterNotion(suggestion.notionId);
  $('suggestion').hidden = true;
});
$('suggestion-non').addEventListener('click', () => { $('suggestion').hidden = true; });

// ---------- Création ----------

function montrerErreur(message) {
  $('erreur').hidden = !message;
  $('erreur').textContent = message || '';
}

$('creer').addEventListener('click', async () => {
  montrerErreur('');
  const lecon = avecLecon();
  const exercices = exercicesDemandes();
  const notionId = notionsChoisies[0] || '';
  const mode = modeDocument();
  // « Sans document » : rien n'est envoyé, même si un texte ou un fichier traîne dans le formulaire
  const texte = mode === 'aucun' ? '' : $('texte').value.trim();
  const docs = mode === 'aucun' ? [] : fichiers;
  if (mode !== 'aucun' && !texte && !docs.length) return montrerErreur('Ajoute au moins un document (texte ou fichier), ou choisis « Sans document ».');
  if (!lecon && !exercices.length) return montrerErreur('Ajoute au moins un exercice, ou choisis « La leçon ».');
  if (exercices.some(e => !e.notionId)) return montrerErreur('Choisis au moins une compétence du programme (étape 1) : les exercices en ont besoin.');
  if (lecon && mode === 'aucun' && !notionId) return montrerErreur('Choisis au moins une compétence du programme (étape 1) pour la leçon.');

  const production = lecon && exercices.length ? 'lecon+exercices' : lecon ? 'lecon' : 'exercices';
  const titres = notionsChoisies.map(id => (notions.find(n => n.id === id) || {}).titre).filter(Boolean);
  const notion = titres.length ? { titre: titres.join(' · ') } : null;
  const demande = {
    documents: {
      titre: $('titre').value || (notion && notion.titre) || (docs[0] && docs[0].name.replace(/\.[^.]+$/, '')) || 'Ma séance',
      texte,
      fichiers: docs.map(f => ({ nom: f.name, type: f.type })), // contenu lu juste avant l'envoi
      // seul : leçon et exercices tirés uniquement des documents ; mix : documents + programme + IA
      mode: mode === 'mix' ? 'mix' : 'seul',
    },
    production,
    source: texte || docs.length ? 'documents' : 'eduscol',
    options: { matiere: $('matiere').value, niveau: $('niveau').value, notion: notionId, notions: notionsChoisies.slice(), notionsCles },
    exercices,
  };

  $('creer').disabled = true;
  etape(2);
  demarrerProgression(demande);
  try {
    demande.documents.fichiers = await Promise.all(docs.map(EN_LIGNE ? EN_LIGNE.lireFichier : lireFichier));
    // Aucun document lisible : on s'arrête avant de demander quoi que ce soit à l'IA
    const illisibles = demande.documents.fichiers.filter(f => f.erreur);
    if (illisibles.length && illisibles.length === docs.length && !texte) throw new Error(illisibles.map(f => `${f.nom} : ${f.erreur}`).join(' ; '));
    const res = await fetch(API + '/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(demande) });
    const data = await res.json();
    if (!res.ok || !Array.isArray(data.blocs)) throw new Error(data.erreur || 'réponse inattendue du serveur');
    data.titre = $('titre').value || (notion && notion.titre) || data.titre.replace(/^Fiche de séance — /, '');
    data.niveau = $('niveau').value;
    data.matiere = MATIERES[$('matiere').value] || '';
    // Les échecs d'exercice restent dans le journal, pas sur la fiche
    const echecs = data.blocs.flatMap(b => (b.resultats || []).filter(r => !r.exercise)).length;
    data.blocs.forEach(b => { if (b.resultats) b.resultats = b.resultats.filter(r => r.exercise); });
    data.blocs = data.blocs.filter(b => b.type !== 'info' && !(b.resultats && !b.resultats.length));
    if (echecs) montrerErreur(`${echecs} exercice(s) n’ont pas pu être créés (voir « Ce qui n’a pas marché » sous la fiche).`);
    // Notions choisies que les documents ne traitent pas (« Mes documents seulement »)
    const absentes = (data.logs || []).filter(l => l.startsWith('Avertissement : tes documents'));
    if (absentes.length) montrerErreur(absentes.join(' '));
    fiche = data;
    // Rangée dans la bibliothèque dès sa création, avec ses adaptations
    fiche.id = Bibliotheque.nouvelId();
    fiche.creeLe = new Date().toISOString();
    $('titre').value = fiche.titre;
    $('trous-etat').textContent = '';
    // Leçon corrigée par la relecture : le bilan est ouvert, l'enseignant peut rétablir ses phrases
    $('relecture-app').open = fiche.blocs.some(b => b.type === 'lecon' && b.relecture && (b.relecture.corriges || []).length);
    await finirProgression(true);
    enregistrerEtAfficher(true);
  } catch (e) {
    await finirProgression(false);
    montrerErreur('La fiche n’a pas pu être créée : ' + e.message);
    etape(fiche ? 2 : 1);
  } finally {
    $('creer').disabled = false;
  }
});

// ---------- Barre de chargement ----------
// Le serveur répond en une fois : la barre avance d'après le temps écoulé et les étapes prévues
// (jamais 100 % avant la réponse), puis se remplit quand la fiche arrive.

let progression = null;
function etapesPrevues(demande) {
  const e = [];
  const photos = demande.documents.fichiers.filter(f => /^image\//.test(f.type || '')).length;
  if (photos) e.push([photos > 1 ? `Lecture de tes ${photos} photos` : 'Lecture de ta photo', 12]);
  const aDoc = demande.documents.texte || demande.documents.fichiers.length;
  if (aDoc) e.push([demande.documents.fichiers.length > 1 ? 'Lecture de tes documents' : 'Lecture de ton document', 4]);
  if (/lecon/.test(demande.production) || aDoc) e.push([/lecon/.test(demande.production) ? 'Écriture de la leçon' : 'Préparation des exercices', 14]);
  if (/lecon/.test(demande.production) || aDoc) e.push([/lecon/.test(demande.production) ? 'Relecture de la leçon' : 'Relecture des faits de tes documents', 80]);
  demande.exercices.forEach((x, i) => e.push([`Exercice ${i + 1} : ${libelleType(x.type) || 'exercice'}`, 9]));
  if (demande.exercices.length) e.push(['Vérification des réponses', 200]);
  e.push(['Mise en page de la fiche', 3]);
  return e;
}
function majProgression(pourcent, texte) {
  const p = Math.round(pourcent);
  $('progression-remplie').style.width = p + '%';
  $('progression').setAttribute('aria-valuenow', String(p));
  $('attente-pourcent').textContent = p + ' %';
  if (texte) $('attente-etape').textContent = texte + '…';
}
function demarrerProgression(demande) {
  const etapes = etapesPrevues(demande);
  const total = etapes.reduce((s, e) => s + e[1], 0);
  $('attente-etapes').innerHTML = etapes.map(e => `<li>${echapper(e[0])}</li>`).join('');
  $('attente').hidden = false;
  $('atelier').hidden = true;
  const debut = Date.now();
  clearInterval(progression);
  const tic = () => {
    const s = (Date.now() - debut) / 1000;
    // Avance au rythme prévu jusqu'à 90 %, puis de plus en plus lentement sans jamais atteindre 99 %
    const prevu = s / total;
    const pourcent = prevu < 0.9 ? prevu * 100 : 90 + 9 * (1 - Math.exp(-(prevu - 0.9) * 3));
    let cumul = 0, courante = etapes.length - 1;
    for (let i = 0; i < etapes.length; i++) { cumul += etapes[i][1]; if (s < cumul) { courante = i; break; } }
    [...$('attente-etapes').children].forEach((li, i) => {
      li.className = i < courante ? 'fait' : i === courante ? 'en-cours' : '';
    });
    majProgression(pourcent, etapes[courante][0]);
  };
  tic();
  progression = setInterval(tic, 250);
}
function finirProgression(reussi) {
  clearInterval(progression);
  if (!reussi) { $('attente').hidden = true; return Promise.resolve(); }
  [...$('attente-etapes').children].forEach(li => { li.className = 'fait'; });
  majProgression(100, 'Fiche prête');
  return new Promise(r => setTimeout(() => { $('attente').hidden = true; r(); }, 400));
}

// ---------- Aperçu ----------

let minuterie = null;
function afficherApercu() {
  if (!fiche || !fiche.blocs.length) return;
  // Chaque adaptation n'est proposée que si elle change quelque chose sur CETTE fiche
  const lecon = leconDeFiche();
  const exos = Rendu.exercicesDe(fiche);
  $('bloc-trous').hidden = !lecon;
  // Texte à trous coché mais leçon sans mots-clés (nouvelle fiche) :
  // choix rapide tout de suite, sinon la case ne changerait rien
  if (lecon && reglages.leconATrous && !(lecon.motsCles && lecon.motsCles.length)) {
    lecon.motsCles = choixRapide(Rendu.sansTitres(lecon.contenu), reglages.nbMotsCles);
    $('trous-etat').textContent = `${lecon.motsCles.length} mots-clés (choix rapide).`;
    sauverFiche();
  }
  $('ligne-aides').hidden = !exos.some(ex => (ex.items || []).some(it => it.aide));
  // Sources : affichées dans l'app seulement
  const sources = (fiche.sources || []).filter(x => x && x.texte);
  $('sources-app').hidden = !sources.length;
  $('sources-liste').innerHTML = sources.map(x => `<li class="${x.type === 'ia' ? 'ia' : ''}">${x.type === 'document' ? '📄' : x.type === 'programme' ? '📘' : '🤖'} ${nommerAppli(echapper(x.texte))}</li>`).join('');
  afficherRelecture();
  $('ligne-banque-exo').hidden = !!lecon || !exos.some(ex => ex.type === 'texte_a_trous');
  if (lecon && !$('trous-etat').textContent) {
    const n = (lecon.motsCles || []).length;
    $('trous-etat').textContent = n ? `${n} mots-clés choisis.` : '';
  }
  $('apercu').srcdoc = Rendu.ficheHtml(fiche, { ...options, choixMots: true }, reglages, location.origin);
}
// ---------- À vérifier : doutes de la relecture, dans l'app seulement, jamais sur la fiche ----------

/** Tous les doutes de la fiche, avec l'endroit à montrer. vu : conservé ou remplacé par l'enseignant. */
function pointsAVerifier() {
  const points = [];
  const plusieurs = Rendu.exercicesDe(fiche).length > 1;
  let n = 0;
  fiche.blocs.forEach((b, bi) => {
    const r = b.type === 'lecon' && b.relecture;
    if (r) {
      const cle = `lecon-${bi}`;
      if (r.complete === false) points.push({ cle, ou: 'Leçon', raison: 'La relecture de la leçon n’a pas pu se terminer. Relis-la en entier.', source: r });
      (r.doutes || []).forEach(d => {
        // Passage modifié depuis : le doute ne s'applique plus
        if (d.passage && !b.contenu.includes(d.passage)) return;
        points.push({ cle, ou: 'Leçon', raison: d.raison, passage: d.passage, cite: d.passage || d.cite, document: d.document, proposition: d.passage && d.proposition, bloc: b, source: d });
      });
    }
    (b.resultats || []).forEach((x, ri) => {
      if (!x.exercise) return;
      n++;
      const rel = x.relecture;
      if (!rel || (rel.complete !== false && !(rel.aVerifier || []).length)) return;
      const nom = plusieurs ? `Exercice ${n}` : 'Exercice';
      if (!Array.isArray(rel.aVerifier)) { points.push({ cle: `ex-${bi}-${ri}`, ou: nom, raison: 'La vérification n’a pas pu se terminer. Relis ses questions et leurs réponses.', source: rel }); return; }
      rel.vus = rel.vus || {};
      rel.aVerifier.forEach(id => {
        const i = (x.exercise.items || []).findIndex(it => it && it.id === id);
        if (i >= 0) points.push({ cle: `it-${bi}-${ri}-${i}`, ou: `${nom}, question ${i + 1}`, raison: (rel.raisons || {})[id] || 'Cette question n’a pas pu être vérifiée. Relis-la, avec sa réponse.', source: rel.vus, champ: id });
      });
    });
  });
  points.forEach(p => { p.champ = p.champ || 'vu'; p.vu = !!p.source[p.champ]; });
  return points;
}

let pointActif = null; // source et champ du point montré sur la fiche
const estActif = p => !!pointActif && p.source === pointActif.source && p.champ === pointActif.champ;

function afficherRelecture() {
  const relues = fiche.blocs.some(b => b.relecture || (b.resultats || []).some(r => r.relecture));
  $('a-verifier').hidden = !relues;
  $('atelier').classList.toggle('avec-verification', relues);
  if (!relues) return;
  const tous = pointsAVerifier();
  const points = tous.filter(p => !p.vu);
  $('a-verifier-titre').textContent = points.length ? `À vérifier (${points.length})` : 'À vérifier';
  $('a-verifier-note').textContent = points.length
    ? 'Clique sur un point pour le voir sur la fiche. La relecture est faite par une IA : relis aussi le reste.'
    : tous.length ? 'Tu as traité tous les points. La relecture est faite par une IA : relis quand même la fiche avant de la donner.'
      : 'Aucun doute signalé. Cela ne garantit pas que tout est juste : relis la fiche avant de la donner.';
  $('a-verifier-tout').hidden = tous.length === points.length;
  const liste = $('a-verifier-liste');
  liste.innerHTML = '';
  points.forEach(p => {
    const li = document.createElement('li');
    li.classList.toggle('actif', estActif(p));
    const lieu = bouton('', 'point', () => montrerPoint(p));
    lieu.innerHTML = `<b>${echapper(p.ou)}</b>${p.cite ? `<q>${echapper(p.cite)}</q>` : ''}<span>${echapper(p.raison)}</span>${p.document ? `<span class="preuve">Ton document : « ${echapper(p.document)} »</span>` : ''}${p.proposition ? `<span class="preuve">Proposition : « ${echapper(p.proposition)} »</span>` : ''}`;
    const actions = document.createElement('div');
    actions.className = 'point-actions';
    if (p.proposition) actions.append(bouton('Remplacer', '', () => {
      p.bloc.contenu = p.bloc.contenu.replace(p.passage, () => p.proposition);
      p.source.vu = true;
      sauverFiche(); afficherEditeur(); afficherApercu();
    }));
    actions.append(bouton('Modifier', '', () => modifierPoint(p)), bouton('Conserver', '', () => {
      p.source[p.champ] = true;
      sauverFiche(); afficherRelecture(); surlignerPoints();
    }));
    li.append(lieu, actions);
    liste.appendChild(li);
  });
  // Bilan : ce qui a été relu et corrigé sans attendre l'enseignant
  $('relecture-liste').innerHTML = fiche.blocs.flatMap(b => [
    ...(b.relecture && b.relecture.complete !== false ? [bilanLecon(b)] : []),
    ...(b.resultats || []).filter(r => r.exercise && r.relecture).map(bilanExercice),
  ]).join('');
  $('relecture-app').hidden = !$('relecture-liste').innerHTML;
  document.querySelectorAll('#relecture-liste [data-correction]').forEach(btn => btn.addEventListener('click', () => basculerCorrection(Number(btn.dataset.correction))));
}
/** Remplace la n-ième fois (à partir de 0) où un passage apparaît ; null s'il n'y est plus. */
function remplacerFois(texte, avant, apres, n) {
  let i = texte.indexOf(avant);
  while (i >= 0 && n-- > 0) i = texte.indexOf(avant, i + avant.length);
  return i < 0 ? null : texte.slice(0, i) + apres + texte.slice(i + avant.length);
}
/** Leçon avec la correction k rétablie (phrase d'origine) ou remise ; null si le passage a été modifié depuis. */
function leconBasculee(b, k) {
  const { corriges } = b.relecture;
  const c = corriges[k];
  // La même correction peut servir à deux endroits : on vise le bon
  const rang = corriges.slice(0, k).filter(x => x.passage === c.passage && x.avant === c.avant && !x.retabli === !c.retabli).length;
  return c.retabli ? remplacerFois(b.contenu, c.avant, c.passage, rang) : remplacerFois(b.contenu, c.passage, c.avant, rang);
}
function basculerCorrection(k) {
  const b = fiche.blocs.find(x => x.type === 'lecon' && x.relecture);
  const contenu = leconBasculee(b, k);
  if (contenu === null) return;
  b.contenu = contenu;
  b.relecture.corriges[k].retabli = !b.relecture.corriges[k].retabli;
  sauverFiche(); afficherEditeur(); afficherApercu();
}
function bilanLecon(b) {
  const { corriges = [], doutes = [] } = b.relecture;
  if (!corriges.length) return `<li>✅ Leçon : relue, ${doutes.length ? 'rien de corrigé automatiquement' : 'rien à corriger'}.</li>`;
  return `<li>✏️ Leçon : ${corriges.length} passage${corriges.length > 1 ? 's corrigés' : ' corrigé'}.<ul>${corriges.map((c, k) => `<li>${c.retabli ? `<b>Phrase d’origine rétablie :</b> ${echapper(c.avant)}` : `<del>${echapper(c.avant)}</del> <ins>${echapper(c.passage)}</ins>`} ${echapper(c.raison)}${leconBasculee(b, k) === null ? '' : `<br><button type="button" data-correction="${k}">${c.retabli ? 'Remettre la correction' : 'Rétablir la phrase d’origine'}</button>`}</li>`).join('')}</ul></li>`;
}
function bilanExercice(x) {
  const { manquants: m } = x.relecture;
  return bilanQuestions(x) + (m ? `<li class="a-relire">⚠️ ${echapper(x.exercise.titre || 'Exercice')} : ${m} date${m > 1 ? 's' : ''} de moins que demandé, faute d’autres dates sûres.</li>` : '');
}
function bilanQuestions({ exercise, relecture: r }) {
  const nom = echapper(exercise.titre || 'Exercice');
  if (r.complete === false && !r.signales) return `<li class="a-relire">⚠️ ${nom} : vérification incomplète.</li>`;
  if (!r.signales) return `<li>✅ ${nom} : vérifié, rien à corriger.</li>`;
  // Une seule relecture : les questions réécrites sont à contrôler dans l'encart
  if (r.raisons) return `<li class="a-relire">✏️ ${nom} : ${r.signales} question${r.signales > 1 ? 's signalées' : ' signalée'} par la relecture, à contrôler ci-dessus.${r.retires ? ` ${r.retires} retirée${r.retires > 1 ? 's' : ''}, car en double.` : ''}${r.complete === false ? ' D’autres n’ont pas pu être relues.' : ''}</li>`;
  const motifs = (r.motifs || []).map(m => `<li>${echapper(m)}</li>`).join('');
  return `<li>${r.complete === false ? '⚠️' : '✏️'} ${nom} : ${r.signales} question${r.signales > 1 ? 's signalées puis réécrites' : ' signalée puis réécrite'}${r.retires ? `, et ${r.retires} retirée${r.retires > 1 ? 's' : ''} car toujours douteuse${r.retires > 1 ? 's' : ''}` : ''}.${motifs ? `<ul>${motifs}</ul>` : ''}</li>`;
}
$('a-verifier-tout').addEventListener('click', () => {
  pointsAVerifier().forEach(p => { p.source[p.champ] = false; });
  sauverFiche(); afficherRelecture(); surlignerPoints();
});

/** Élément de l'aperçu qui contient le point : la question, ou la ligne de la leçon. */
function elementDuPoint(doc, p) {
  const zone = doc.querySelector(`[data-edit="${p.cle}"]`);
  if (!zone || !p.passage) return zone;
  const k = p.bloc.contenu.split('\n').filter(l => l.trim()).findIndex(l => l.includes(p.passage));
  return zone.querySelectorAll('.texte-lecon > h3, .texte-lecon > p')[k] || zone;
}
/** Passage exact dans l'élément (impossible si un trou en cache un mot : tout le paragraphe est alors montré). */
function zoneDuPassage(doc, el, passage) {
  const noeuds = [];
  const marche = doc.createTreeWalker(el, 4 /* textes */);
  let texte = '';
  while (marche.nextNode()) { noeuds.push([texte.length, marche.currentNode]); texte += marche.currentNode.data; }
  const debut = passage ? texte.indexOf(passage) : -1;
  if (debut < 0) return null;
  const placer = pos => { const [d, x] = noeuds.filter(([d2]) => d2 <= pos).pop(); return [x, pos - d]; };
  const zone = doc.createRange();
  zone.setStart(...placer(debut));
  const [x, fin] = placer(debut + passage.length - 1);
  zone.setEnd(x, fin + 1);
  return zone;
}
/** Doutes en jaune sur l'aperçu, celui qu'on regarde en orange. À l'écran seulement : rien à l'impression. */
function surlignerPoints() {
  const doc = $('apercu').contentDocument;
  if (!doc || !doc.querySelector('main') || !fiche) return;
  if (!doc.getElementById('style-a-verifier')) {
    const css = doc.createElement('style');
    css.id = 'style-a-verifier';
    css.textContent = `@media screen { ::highlight(a-verifier) { background: #ffe58a; color: #1f2933; } ::highlight(a-verifier-actif) { background: #ffb347; color: #1f2933; }
      .a-verifier { background: #fff3c4 !important; box-shadow: 0 0 0 4px #fff3c4; } .a-verifier-actif { background: #ffd699 !important; box-shadow: 0 0 0 4px #ffd699; } }`;
    doc.head.appendChild(css);
  }
  doc.querySelectorAll('.a-verifier, .a-verifier-actif').forEach(el => el.classList.remove('a-verifier', 'a-verifier-actif'));
  const { CSS: css, Highlight } = doc.defaultView;
  const precis = !!(css && css.highlights && Highlight);
  const zones = { 'a-verifier': [], 'a-verifier-actif': [] };
  pointsAVerifier().filter(p => !p.vu).forEach(p => {
    const classe = estActif(p) ? 'a-verifier-actif' : 'a-verifier';
    const el = elementDuPoint(doc, p);
    // Leçon ou exercice entier : montré seulement quand on clique dessus
    if (!el || (el.tagName === 'SECTION' && !estActif(p))) return;
    const zone = precis && zoneDuPassage(doc, el, p.passage);
    if (zone) zones[classe].push(zone); else el.classList.add(classe);
  });
  if (precis) Object.entries(zones).forEach(([nom, z]) => css.highlights.set(nom, new Highlight(...z)));
}
function montrerPoint(p) {
  pointActif = { source: p.source, champ: p.champ };
  afficherRelecture();
  surlignerPoints();
  const cadre = $('apercu');
  const el = cadre.contentDocument && elementDuPoint(cadre.contentDocument, p);
  if (!el) return;
  // Petit écran : la fiche est plus bas, on l'amène d'abord sous les yeux
  const c = cadre.getBoundingClientRect();
  if (c.top > innerHeight * 0.6 || c.bottom < innerHeight * 0.4) cadre.scrollIntoView({ block: 'center' });
  const h = el.getBoundingClientRect().height;
  el.scrollIntoView({ block: h > cadre.clientHeight ? 'start' : 'center', behavior: 'smooth' });
}
/** Ouvre le champ à modifier, avec le passage sélectionné. */
function modifierPoint(p) {
  montrerPoint(p);
  allerA(p.cle);
  if (!p.passage) return;
  setTimeout(() => {
    const zone = [...document.querySelectorAll(`#editeur [data-cle="${p.cle}"] textarea, #editeur [data-cle="${p.cle}"] input`)].find(c => c.value.includes(p.passage));
    if (!zone) return;
    zone.focus({ preventScroll: true });
    zone.setSelectionRange(zone.value.indexOf(p.passage), zone.value.indexOf(p.passage) + p.passage.length);
    zone.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, 400);
}
function afficherBientot() {
  clearTimeout(minuterie);
  minuterie = setTimeout(() => { sauverFiche(); afficherApercu(); }, 250);
}

// Aperçu en feuilles A4, comme ExoEduc : la page reste à sa place quand la fiche se redessine
$('apercu').addEventListener('load', async () => {
  const cadre = $('apercu');
  const doc = cadre.contentDocument;
  if (!doc || !doc.querySelector('main')) return;
  try { await doc.fonts.ready; } catch { /* on découpe quand même */ }
  const n = Paginer.paginer(doc);
  $('pages').textContent = `📄 ${n} page${n > 1 ? 's' : ''} A4`;
  if (cadre._defilement) doc.defaultView.scrollTo(0, cadre._defilement);
  // Clic sur un élément de la fiche : on va à ce qu'il faut modifier
  doc.addEventListener('click', e => {
    // Texte à trous de la leçon : un clic cache le mot, un clic sur le trou le remontre
    const mot = e.target.closest('[data-mot]');
    if (mot && reglages.leconATrous) { basculerMot(mot.dataset.mot, mot.classList.contains('trou')); return; }
    const el = e.target.closest('[data-edit]');
    if (el) allerA(el.dataset.edit);
  });
  if (cleEnEdition) marquerApercu(cleEnEdition, false);
  surlignerPoints();
  doc.defaultView.addEventListener('resize', () => Paginer.ajusterZoom(doc));
  doc.defaultView.addEventListener('scroll', () => { cadre._defilement = doc.defaultView.scrollY; });
});

// ---------- Modifier en cliquant sur la fiche ----------
let cleEnEdition = null;

/** Repère dans l'aperçu l'élément en cours de modification (et le fait défiler jusqu'à lui). */
function marquerApercu(cle, defiler) {
  const doc = $('apercu').contentDocument;
  if (!doc) return;
  doc.querySelectorAll('.en-edition').forEach(el => el.classList.remove('en-edition'));
  const el = doc.querySelector(`[data-edit="${cle}"]`);
  if (!el) return;
  el.classList.add('en-edition');
  if (defiler) {
    const r = el.getBoundingClientRect();
    const h = doc.defaultView.innerHeight;
    if (r.top < 0 || r.bottom > h) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

/** Ouvre l'onglet « Modifier le contenu » sur l'élément cliqué dans la fiche. */
function allerA(cle) {
  $('onglet-modifier').click();
  const cible = document.querySelector(`#editeur [data-cle="${cle}"]`);
  if (!cible) return;
  document.querySelectorAll('#editeur .en-edition').forEach(el => el.classList.remove('en-edition'));
  cible.classList.add('en-edition');
  cible.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const champ = cible.querySelector('input:not([type=checkbox]):not([type=radio]), textarea');
  if (champ) setTimeout(() => champ.focus({ preventScroll: true }), 350);
  cleEnEdition = cle;
  marquerApercu(cle, false);
}

// Champ de l'éditeur en cours : repéré dans l'aperçu
$('editeur').addEventListener('focusin', e => {
  const bloc = e.target.closest('[data-cle]');
  if (!bloc) return;
  document.querySelectorAll('#editeur .en-edition').forEach(el => { if (el !== bloc) el.classList.remove('en-edition'); });
  bloc.classList.add('en-edition');
  if (bloc.dataset.cle !== cleEnEdition) { cleEnEdition = bloc.dataset.cle; marquerApercu(cleEnEdition, true); }
});

// Deux étapes : 1 = créer (le formulaire), 2 = modifier et adapter la fiche créée
function etape(n) {
  $('etape-creer').hidden = n !== 1;
  $('etape-fiche').hidden = n !== 2;
  $('pas-creer').toggleAttribute('aria-current', n === 1);
  $('pas-fiche').toggleAttribute('aria-current', n === 2);
  $('pas-creer').classList.toggle('fait', n === 2);
  if (n === 1) $('retour-fiche').hidden = !fiche;
  if (n === 2 && fiche) { $('atelier').hidden = false; $('attente').hidden = true; }
  window.scrollTo({ top: 0 });
}
$('modifier-demande').addEventListener('click', () => etape(1));
$('revoir-fiche').addEventListener('click', () => { etape(2); afficherApercu(); });
$('nouvelle-fiche').addEventListener('click', () => {
  // La fiche reste dans la bibliothèque : rien n'est perdu
  fiche = null;
  memoire.ecrire('fiche', null);
  $('titre').value = '';
  montrerErreur('');
  etape(1);
});

// Onglets de l'étape 2
[['onglet-adapter', 'volet-adapter'], ['onglet-modifier', 'volet-modifier']].forEach(([o, v], _, tous) => {
  $(o).addEventListener('click', () => tous.forEach(([o2, v2]) => {
    $(o2).setAttribute('aria-selected', String(o2 === o));
    $(v2).hidden = v2 !== v;
  }));
});

// Bonnes réponses des QCM remises en index (fiches anciennes ou corrigées par le LLM)
function normaliserFiche(f) {
  if (!f) return f;
  // Doutes dont l'IA avait changé les apostrophes (fiches du 22/12) : passage retrouvé, pour le clic et « Remplacer »
  f.blocs.filter(b => b.type === 'lecon' && b.relecture).forEach(b => (b.relecture.doutes || []).forEach(d => {
    if (!d.passage && d.cite) d.passage = Rendu.trouverPassage(b.contenu, d.cite);
  }));
  Rendu.exercicesDe(f).forEach(ex => {
    if (['qcm', 'entourer'].includes(ex.type)) (ex.items || []).forEach(it => {
      if (!it || !Array.isArray(it.choix)) return;
      it.bonnes = Rendu.bonnesIndices(it);
      if (ex.type === 'qcm') Rendu.limiterChoix(it);
    });
  });
  return f;
}

function enregistrerEtAfficher(nouvelle) {
  normaliserFiche(fiche);
  sauverFiche();
  afficherEditeur();
  // Seuls les problèmes sont montrés, pas le journal technique
  const problemes = ((fiche && fiche.logs) || []).filter(l => !/^(Relecture|Vérification incomplète)/.test(l) && /échec|impossible|avertissement|incomplète/i.test(l)); // la relecture a son encart
  $('journal').hidden = !problemes.length;
  $('journal-liste').innerHTML = problemes.map(l => `<li>${echapper(l)}</li>`).join('');
  if (fiche) { etape(2); afficherApercu(); } else etape(1);
}

$('titre').addEventListener('input', () => { if (fiche) { fiche.titre = $('titre').value; afficherBientot(); } });

// Options de la fiche
[['opt-corrige', 'corrige'], ['opt-aides', 'aides']].forEach(([id, cle]) => {
  $(id).addEventListener('change', () => { options[cle] = $(id).checked; afficherApercu(); sauverFiche(); });
});

// ---------- Texte à trous de la leçon (comme TextEduc) ----------
// Mots-clés : ceux de TextEduc à la création, « Nouvelle proposition » (un appel à TextEduc,
// seulement au clic) ou « Choix rapide » (calculé ici, sans appel).

const MOTS_OUTILS = new Set(('le la les un une des du de d l au aux et ou ni mais donc or car que qui quoi dont où ce cet cette ces son sa ses leur leurs mon ma mes ton ta tes notre nos votre vos il elle ils elles on nous vous je tu se s y en ne pas plus moins très bien aussi comme dans par pour sur sous avec sans entre vers chez est sont était étaient être avoir a ont avait avaient fait faire peut peuvent tout tous toute toutes autre autres même cela ça celui celle ceux celles lors après avant alors ainsi encore déjà quand si non oui puis enfin parce lorsque chaque plusieurs certains certaines deux trois').split(' ').map(m => sansAccents(m)));
function sansAccents(t) { return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

/** Noms propres retirés : mots qui ne sont écrits qu'avec une majuscule ailleurs qu'en début de phrase. */
function sansNomsPropres(mots, texte) {
  return mots.filter(m => {
    if (m.charAt(0) === m.charAt(0).toLowerCase()) return true;
    const re = new RegExp(`(^|[^\\p{L}])${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'gu');
    for (const x of texte.matchAll(re)) {
      const debut = x.index + x[1].length;
      const avant = texte.slice(0, debut).replace(/[ \t\u00a0]+$/, '');
      if (avant && !/[.!?…:«\n]$/.test(avant)) return false;
    }
    return true;
  });
}

/** Choix rapide : mots longs et répétés, hors mots outils et noms propres (repris de TextEduc). */
function choixRapide(texte, nombre) {
  const freq = new Map();
  for (const m of texte.match(/[\p{L}][\p{L}'’-]*/gu) || []) {
    if (m.length < 5 || /['’]/.test(m)) continue;
    const cle = sansAccents(m);
    if (MOTS_OUTILS.has(cle)) continue;
    const e = freq.get(cle) || { mot: m, n: 0 };
    e.n++;
    freq.set(cle, e);
  }
  const classes = [...freq.values()].sort((a, b) => b.n * Math.log(b.mot.length) - a.n * Math.log(a.mot.length)).map(e => e.mot);
  return sansNomsPropres(classes, texte).slice(0, nombre);
}

const leconDeFiche = () => fiche && fiche.blocs.find(b => b.type === 'lecon' && b.contenu);
/** Cache un mot de la leçon (il devient un trou) ou le remontre. Aucun appel. */
function basculerMot(mot, estTrou) {
  const lecon = leconDeFiche();
  if (!lecon) return;
  const cle = mot.toLowerCase();
  const avant = (lecon.motsCles || []).map(String);
  lecon.motsCles = estTrou ? avant.filter(m => m.toLowerCase() !== cle) : [...avant.filter(m => m.toLowerCase() !== cle), mot];
  $('trous-etat').textContent = `${lecon.motsCles.length} mot${lecon.motsCles.length > 1 ? 's' : ''} caché${lecon.motsCles.length > 1 ? 's' : ''}. Clique sur un mot pour le cacher, sur un trou pour le remontrer.`;
  sauverFiche();
  afficherApercu();
}

function mettreMotsCles(mots, origine) {
  const lecon = leconDeFiche();
  if (!lecon) return;
  lecon.motsCles = mots;
  $('trous-etat').textContent = mots.length ? `${mots.length} mots-clés (${origine}).` : 'Aucun mot-clé trouvé dans la leçon.';
  sauverFiche();
  afficherApercu();
}

$('opt-lecon-trous').addEventListener('change', () => {
  reglages.leconATrous = $('opt-lecon-trous').checked;
  memoire.ecrire('reglages', reglages);
  const lecon = leconDeFiche();
  // Pas encore de mots-clés : choix rapide immédiat, sans appel
  if (reglages.leconATrous && lecon && !(lecon.motsCles && lecon.motsCles.length)) mettreMotsCles(choixRapide(Rendu.sansTitres(lecon.contenu), reglages.nbMotsCles), 'choix rapide');
  ecrireReglages();
  afficherApercu();
  sauverFiche();
});
$('trous-rapide').addEventListener('click', () => {
  const lecon = leconDeFiche();
  if (!lecon) return;
  reglages.leconATrous = true;
  memoire.ecrire('reglages', reglages);
  ecrireReglages();
  mettreMotsCles(choixRapide(Rendu.sansTitres(lecon.contenu), reglages.nbMotsCles), 'choix rapide');
});
$('trous-proposer').addEventListener('click', async () => {
  const lecon = leconDeFiche();
  if (!lecon) return;
  const bouton = $('trous-proposer');
  bouton.disabled = true;
  $('trous-etat').textContent = 'Recherche des mots-clés…';
  try {
    const res = await fetch(API + '/trous', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texte: Rendu.sansTitres(lecon.contenu), nbMots: reglages.nbMotsCles }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.erreur || `erreur ${res.status}`);
    const mots = sansNomsPropres(data.mots_cles || [], Rendu.sansTitres(lecon.contenu));
    if (!mots.length) throw new Error('aucun mot proposé');
    reglages.leconATrous = true;
    memoire.ecrire('reglages', reglages);
    ecrireReglages();
    mettreMotsCles(mots, 'proposés par l’IA');
  } catch (e) {
    $('trous-etat').textContent = `Pas de réponse (${e.message}). Utilise « Choix rapide ».`;
  } finally {
    bouton.disabled = false;
  }
});

// ---------- Réglages de la fiche ----------
const CURSEURS = [['r-taille', 'taille', 'v-taille'], ['r-interligne', 'interligne', 'v-interligne'], ['r-lettres', 'espaceLettres', 'v-lettres'], ['r-mots', 'espaceMots', 'v-mots'], ['r-paragraphes', 'espaceParagraphes', 'v-paragraphes']];
const COCHES = [['r-fond', 'fondDoux'], ['r-gras', 'consigneGras'], ['r-alternance', 'alternerCouleurs'], ['r-banque', 'banqueDeMots'], ['r-banque-exo', 'banqueDeMots'], ['r-premiere', 'premiereLettre'], ['r-untrou', 'unTrouParMot']];

function lireReglages(e) {
  const r = { ...reglages, police: 'arial', nbMotsCles: Number($('r-nbmots').value) };
  CURSEURS.forEach(([id, cle]) => { r[cle] = Number($(id).value); });
  // Une case cochée change son réglage (deux cases peuvent partager le même, comme la boîte à mots)
  const coche = e && COCHES.find(([id]) => id === e.target.id);
  if (coche) r[coche[1]] = e.target.checked;
  reglages = Rendu.normaliser(r);
  memoire.ecrire('reglages', reglages);
  ecrireReglages();
  afficherBientot();
}
function ecrireReglages() {
  CURSEURS.forEach(([id, cle, v]) => { $(id).value = reglages[cle]; $(v).textContent = reglages[cle].toLocaleString('fr'); });
  COCHES.forEach(([id, cle]) => { $(id).checked = reglages[cle]; });
  $('r-nbmots').value = reglages.nbMotsCles;
  $('opt-lecon-trous').checked = reglages.leconATrous;
  $('trous-reglages').classList.toggle('eteint', !reglages.leconATrous);
}
['r-nbmots', ...CURSEURS.map(c => c[0]), ...COCHES.map(c => c[0])].forEach(id => $(id).addEventListener('input', lireReglages));
// Seule la présentation revient aux réglages conseillés (le corrigé et les trous ne bougent pas)
$('r-defaut').addEventListener('click', () => {
  const d = Rendu.REGLAGES_DEFAUT;
  reglages = Rendu.normaliser({ ...reglages, police: d.police, taille: d.taille, interligne: d.interligne, espaceLettres: d.espaceLettres, espaceMots: d.espaceMots, espaceParagraphes: d.espaceParagraphes, alternerCouleurs: d.alternerCouleurs });
  memoire.ecrire('reglages', reglages);
  ecrireReglages();
  afficherApercu();
});

// Impression et exports
$('imprimer').addEventListener('click', () => $('apercu').contentWindow.print());

async function exporter(format, f = fiche, reg = reglages, opt = options) {
  if (!f) return;
  montrerErreur('');
  try {
    const paquet = { fiche: f, options: opt, reglages: reg };
    let contenu;
    if (EN_LIGNE) contenu = await EN_LIGNE.exporter(format, paquet);
    else {
      const res = await fetch('/api/export?format=' + format, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(paquet),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      contenu = await res.blob();
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(contenu);
    a.download = (f.titre || 'fiche').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^\w-]+/g, '-').slice(0, 60) + '.' + format;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (e) {
    montrerErreur('Export impossible : ' + e.message);
  }
}
$('export-docx').addEventListener('click', () => exporter('docx'));
$('export-odt').addEventListener('click', () => exporter('odt'));

// ---------- Relire et modifier ----------

function champ(libelle, valeur, surSaisie, multi) {
  const l = document.createElement('label');
  l.textContent = libelle;
  const c = document.createElement(multi ? 'textarea' : 'input');
  if (multi) c.rows = multi;
  c.value = valeur ?? '';
  c.addEventListener('input', () => { surSaisie(c.value); afficherBientot(); });
  l.appendChild(c);
  return l;
}

function bouton(texte, classe, action, titre) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = classe;
  b.textContent = texte;
  if (titre) { b.title = titre; b.setAttribute('aria-label', titre); }
  b.addEventListener('click', action);
  return b;
}

// Texte à trous éditable : « Le [chat] dort. » ↔ segments ExoEduc
const segmentsVersTexte = segs => (segs || []).map(s => (typeof s === 'string' ? s : `[${s.trou}]`)).join('');
const texteVersSegments = t => t.split(/(\[[^\]]+\])/).filter(Boolean).map(x => (/^\[.+\]$/.test(x) ? { trou: x.slice(1, -1) } : x));

let minuterieEditeur = null;
function refaireBientot() {
  afficherBientot();
  clearTimeout(minuterieEditeur);
  minuterieEditeur = setTimeout(() => { if (!document.activeElement || !$('editeur').contains(document.activeElement)) afficherEditeur(); }, 1500);
}

// Question vide de chaque type, pour « Ajouter une question »
const MODELES = {
  qcm: () => ({ question: '', choix: ['', '', ''], bonnes: [0] }),
  entourer: () => ({ question: '', choix: ['', ''], bonnes: [0] }),
  vrai_faux: () => ({ affirmation: '', reponse: true }),
  reponse_courte: () => ({ question: '', reponse: '' }),
  calcul: () => ({ operation: '', reponse: '' }),
  texte_a_trous: () => ({ segments: ['', { trou: '' }] }),
  surligner: () => ({ segments: ['', { cible: '' }] }),
  association: () => ({ gauche: ['', ''], droite: ['', ''], paires: [[0, 0], [1, 1]] }),
  frise: () => ({ gauche: ['', ''], droite: ['', ''], paires: [[0, 0], [1, 1]] }),
  legende: () => ({ gauche: ['', ''], droite: ['', ''], paires: [[0, 0], [1, 1]] }),
  barrer_intrus: () => ({ liste: ['', '', ''], intrus: 0 }),
  colorier: () => ({ code: [{ couleur: 'rouge', categorie: '' }, { couleur: 'bleu', categorie: '' }], elements: [''], reponses: [0] }),
};

function editeurItem(ex, it, refaire) {
  const div = document.createElement('div');
  div.className = 'edit-item';
  switch (ex.type) {
    case 'qcm':
    case 'entourer': {
      div.appendChild(champ('Question', it.question, v => { it.question = v; }));
      const choix = document.createElement('div');
      choix.className = 'edit-choix';
      (it.choix || []).forEach((c, k) => {
        const ligne = document.createElement('div');
        const bonne = document.createElement('input');
        bonne.type = 'checkbox';
        bonne.checked = (it.bonnes || []).includes(k);
        bonne.title = 'Bonne réponse';
        bonne.setAttribute('aria-label', 'Bonne réponse');
        bonne.addEventListener('change', () => {
          it.bonnes = (it.choix || []).map((_, i) => i).filter(i => (i === k ? bonne.checked : (it.bonnes || []).includes(i)));
          afficherBientot();
        });
        const saisie = document.createElement('input');
        saisie.value = c;
        saisie.addEventListener('input', () => { it.choix[k] = saisie.value; afficherBientot(); });
        ligne.append(bonne, saisie, bouton('✕', 'mini', () => {
          it.choix.splice(k, 1);
          it.bonnes = (it.bonnes || []).filter(b => b !== k).map(b => (b > k ? b - 1 : b));
          refaire();
        }, 'Retirer ce choix'));
        choix.appendChild(ligne);
      });
      // QCM : 4 choix au plus sur la fiche
      if (ex.type !== 'qcm' || (it.choix || []).length < Rendu.CHOIX_MAX) {
        choix.appendChild(bouton('＋ Choix', 'lien', () => { it.choix = [...(it.choix || []), 'Nouveau choix']; refaire(); }));
      }
      div.appendChild(choix);
      div.appendChild(Object.assign(document.createElement('small'), { textContent: 'Coche la ou les bonnes réponses. L’ordre des choix est mélangé sur la fiche.' }));
      break;
    }
    case 'vrai_faux': {
      div.appendChild(champ('Affirmation', it.affirmation, v => { it.affirmation = v; }));
      const l = document.createElement('label');
      l.textContent = 'Réponse';
      const s = document.createElement('select');
      s.innerHTML = '<option value="1">Vrai</option><option value="0">Faux</option>';
      s.value = it.reponse ? '1' : '0';
      s.addEventListener('change', () => { it.reponse = s.value === '1'; afficherBientot(); });
      l.appendChild(s);
      div.appendChild(l);
      break;
    }
    case 'reponse_courte':
      div.appendChild(champ('Question', it.question, v => { it.question = v; }));
      div.appendChild(champ('Réponse attendue', it.reponse, v => { it.reponse = v; }));
      break;
    case 'calcul':
      div.appendChild(champ('Calcul', it.operation, v => { it.operation = v; }));
      div.appendChild(champ('Résultat', it.reponse, v => { it.reponse = v; }));
      break;
    case 'texte_a_trous':
      div.appendChild(champ('Phrase (mets les mots à trouver entre crochets : [mot])', segmentsVersTexte(it.segments), v => { it.segments = texteVersSegments(v); }, 2));
      break;
    case 'surligner':
      div.appendChild(champ('Phrase (mets les mots à surligner entre crochets : [mot])',
        (it.segments || []).map(x => (typeof x === 'string' ? x : `[${x.cible}]`)).join(''),
        v => { it.segments = v.split(/(\[[^\]]+\])/).filter(Boolean).map(x => (/^\[.+\]$/.test(x) ? { cible: x.slice(1, -1) } : x)); }, 2));
      break;
    case 'association':
    case 'frise':
    case 'legende': {
      // Une rangée = une paire juste ; la fiche mélange la colonne de droite toute seule
      const [lg, ld] = { association: ex.variante === 'dates' ? ['Date', 'Événement'] : ['Élément', 'À relier avec'], frise: ['Date', 'Événement'], legende: ['Élément numéroté', 'Nom'] }[ex.type];
      const g = it.gauche || [];
      const d = it.droite || [];
      const rangees = (it.paires || []).filter(p => g[p[0]] !== undefined && d[p[1]] !== undefined).map(([x, y]) => [g[x], d[y]]);
      const ecrire = () => {
        it.gauche = rangees.map(r => r[0]);
        it.droite = rangees.map(r => r[1]);
        it.paires = rangees.map((_, k) => [k, k]);
      };
      ecrire();
      if (it.consigne !== undefined) div.appendChild(champ('Consigne de la question', it.consigne, v => { it.consigne = v; }));
      const tete = document.createElement('div');
      tete.className = 'edit-paire tete';
      tete.innerHTML = `<span>${lg}</span><span>${ld}</span><span></span>`;
      div.appendChild(tete);
      rangees.forEach((r, k) => {
        const ligne = document.createElement('div');
        ligne.className = 'edit-paire';
        [0, 1].forEach(c => {
          const saisie = document.createElement('input');
          saisie.value = r[c];
          saisie.setAttribute('aria-label', c ? ld : lg);
          saisie.addEventListener('input', () => { r[c] = saisie.value; ecrire(); afficherBientot(); });
          ligne.appendChild(saisie);
        });
        ligne.appendChild(bouton('✕', 'mini', () => { rangees.splice(k, 1); ecrire(); refaire(); }, 'Retirer cette ligne'));
        div.appendChild(ligne);
      });
      div.appendChild(bouton('＋ Ligne', 'lien', () => { rangees.push(['', '']); ecrire(); refaire(); }));
      break;
    }
    case 'barrer_intrus': {
      const l = document.createElement('div');
      l.className = 'edit-choix';
      (it.liste || []).forEach((mot, k) => {
        const ligne = document.createElement('div');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'intrus-' + Math.random().toString(36).slice(2);
        radio.checked = it.intrus === k;
        radio.title = 'C’est l’intrus';
        radio.setAttribute('aria-label', 'C’est l’intrus');
        radio.addEventListener('change', () => { it.intrus = k; afficherBientot(); });
        const saisie = document.createElement('input');
        saisie.value = mot;
        saisie.addEventListener('input', () => { it.liste[k] = saisie.value; afficherBientot(); });
        ligne.append(radio, saisie, bouton('✕', 'mini', () => {
          it.liste.splice(k, 1);
          if (it.intrus === k) it.intrus = 0; else if (it.intrus > k) it.intrus--;
          refaire();
        }, 'Retirer ce mot'));
        l.appendChild(ligne);
      });
      // Le nom du groupe doit être le même pour tous les boutons d'une liste
      const nom = 'intrus-' + Math.random().toString(36).slice(2);
      l.querySelectorAll('input[type=radio]').forEach(r => { r.name = nom; });
      l.appendChild(bouton('＋ Mot', 'lien', () => { it.liste = [...(it.liste || []), '']; refaire(); }));
      div.appendChild(l);
      div.appendChild(Object.assign(document.createElement('small'), { textContent: 'Coche l’intrus. L’ordre des mots est mélangé sur la fiche.' }));
      break;
    }
    case 'colorier': {
      const code = it.code || (it.code = []);
      const titreCode = document.createElement('p');
      titreCode.className = 'sous-titre';
      titreCode.textContent = 'Code couleur';
      div.appendChild(titreCode);
      code.forEach((c, k) => {
        const ligne = document.createElement('div');
        ligne.className = 'edit-paire';
        const sel = document.createElement('select');
        sel.innerHTML = Rendu.COULEURS.map(x => `<option>${x}</option>`).join('');
        sel.value = c.couleur;
        sel.addEventListener('change', () => { c.couleur = sel.value; afficherBientot(); });
        const saisie = document.createElement('input');
        saisie.value = c.categorie || '';
        saisie.setAttribute('aria-label', 'Catégorie');
        saisie.addEventListener('input', () => { c.categorie = saisie.value; refaireBientot(); });
        ligne.append(sel, saisie, bouton('✕', 'mini', () => {
          code.splice(k, 1);
          it.reponses = (it.reponses || []).map(r => (r === k ? 0 : r > k ? r - 1 : r));
          refaire();
        }, 'Retirer cette couleur'));
        div.appendChild(ligne);
      });
      if (code.length < 6) div.appendChild(bouton('＋ Couleur', 'lien', () => {
        code.push({ couleur: Rendu.COULEURS.find(x => !code.some(c => c.couleur === x)), categorie: '' });
        refaire();
      }));
      const titreEl = document.createElement('p');
      titreEl.className = 'sous-titre';
      titreEl.textContent = 'Mots à colorier et leur bonne couleur';
      div.appendChild(titreEl);
      (it.elements || []).forEach((e, k) => {
        const ligne = document.createElement('div');
        ligne.className = 'edit-paire';
        const saisie = document.createElement('input');
        saisie.value = e;
        saisie.addEventListener('input', () => { it.elements[k] = saisie.value; afficherBientot(); });
        const sel = document.createElement('select');
        sel.innerHTML = code.map((c, j) => `<option value="${j}">${echapper(c.couleur)} (${echapper(c.categorie)})</option>`).join('');
        sel.value = String((it.reponses || [])[k] ?? 0);
        sel.addEventListener('change', () => { it.reponses[k] = Number(sel.value); afficherBientot(); });
        ligne.append(saisie, sel, bouton('✕', 'mini', () => { it.elements.splice(k, 1); it.reponses.splice(k, 1); refaire(); }, 'Retirer ce mot'));
        div.appendChild(ligne);
      });
      div.appendChild(bouton('＋ Mot', 'lien', () => {
        it.elements = [...(it.elements || []), ''];
        it.reponses = [...(it.reponses || []), 0];
        refaire();
      }));
      break;
    }
    default: {
      const p = document.createElement('p');
      p.className = 'note';
      p.textContent = 'Ce type de question ne peut pas être modifié ici. Tu peux le supprimer.';
      div.appendChild(p);
    }
  }
  if ('aide' in it) div.appendChild(champ('Coup de pouce', it.aide, v => { it.aide = v; }));
  return div;
}

/** Leçon à modifier : un champ pour chaque titre et pour chaque texte. */
function champsLecon(b, refaire) {
  const zone = document.createElement('div');
  const parties = Rendu.partiesLecon(b.contenu);
  if (!parties.length) parties.push({ titre: null, texte: '' });
  const garder = () => { b.contenu = Rendu.assemblerParties(parties); };
  const avecTitres = parties.some(p => p.titre !== null);
  parties.forEach((p, i) => {
    const div = document.createElement('div');
    div.className = 'edit-partie';
    const lignes = Math.min(10, Math.max(2, Math.ceil(p.texte.length / 55) + p.texte.split('\n').length - 1));
    if (p.titre !== null) div.appendChild(champ('Titre de la partie', p.titre, v => { p.titre = v; garder(); }));
    div.appendChild(champ(p.titre !== null ? 'Texte' : avecTitres ? 'Début de la leçon' : 'Texte de la leçon', p.texte, v => { p.texte = v; garder(); }, avecTitres ? lignes : 8));
    if (p.titre !== null) div.appendChild(bouton('Retirer cette partie', 'lien danger', () => { parties.splice(i, 1); garder(); refaire(); }));
    zone.appendChild(div);
  });
  zone.appendChild(bouton('Ajouter une partie', 'secondaire', () => { parties.push({ titre: 'Nouvelle partie', texte: '' }); garder(); refaire(); }));
  return zone;
}

function afficherEditeur() {
  const zone = $('editeur');
  zone.innerHTML = '';
  if (!fiche) return;
  const refaire = () => { sauverFiche(); afficherEditeur(); afficherApercu(); };

  fiche.blocs.forEach((b, bi) => {
    if (b.type === 'lecon') {
      const carte = document.createElement('div');
      carte.className = 'edit-exo';
      carte.dataset.cle = `lecon-${bi}`;
      const h = document.createElement('h3');
      h.textContent = 'Leçon';
      carte.append(h, champsLecon(b, refaire),
        bouton('Retirer la leçon de la fiche', 'lien danger', () => { fiche.blocs.splice(bi, 1); refaire(); }));
      zone.appendChild(carte);
    }
    (b.resultats || []).forEach((r, ri) => {
      const ex = r.exercise;
      if (!ex) return;
      const carte = document.createElement('div');
      carte.className = 'edit-exo';
      carte.dataset.cle = `ex-${bi}-${ri}`;
      const h = document.createElement('h3');
      h.textContent = ex.titre || 'Exercice';
      carte.appendChild(h);
      carte.appendChild(champ('Titre', ex.titre, v => { ex.titre = v; h.textContent = v; }));
      carte.appendChild(champ('Consigne', Rendu.consigneDe(ex), v => {
        if (ex.consigne && typeof ex.consigne === 'object') ex.consigne.texte = v; else ex.consigne = { texte: v };
      }));
      const ol = document.createElement('ol');
      (ex.items || []).forEach((it, ii) => {
        const li = document.createElement('li');
        li.dataset.cle = `it-${bi}-${ri}-${ii}`;
        li.appendChild(editeurItem(ex, it, refaire));
        li.appendChild(bouton('Supprimer la question', 'lien danger', () => { ex.items.splice(ii, 1); refaire(); }));
        ol.appendChild(li);
      });
      carte.appendChild(ol);
      if (MODELES[ex.type]) carte.appendChild(bouton('＋ Ajouter une question', 'secondaire', () => {
        ex.items.push({ id: 'n' + Date.now(), ...MODELES[ex.type]() });
        refaire();
      }));
      carte.appendChild(bouton('Retirer cet exercice de la fiche', 'lien danger', () => {
        b.resultats.splice(ri, 1);
        if (!b.resultats.length) fiche.blocs.splice(bi, 1);
        refaire();
      }));
      zone.appendChild(carte);
    });
  });
}

// ---------- Bibliothèque (comme ExoEduc : mes fiches, dans ce navigateur) ----------

let mesFiches = [];
let minuterieBiblio = null;
let aSupprimer = '';

/** Garde la fiche en cours (rechargement de la page) et la range dans la bibliothèque. */
function sauverFiche() {
  memoire.ecrire('fiche', fiche);
  if (!fiche || !fiche.id) return;
  clearTimeout(minuterieBiblio);
  const f = fiche;
  minuterieBiblio = setTimeout(async () => {
    f.modifieLe = new Date().toISOString();
    f.reglages = reglages;
    f.options = { ...options };
    await Bibliotheque.enregistrer(f);
    await chargerBiblio();
  }, 600);
}

async function chargerBiblio() {
  mesFiches = await Bibliotheque.lister();
  if (!$('vue-biblio').hidden) afficherBiblio();
}

function vue(nom) {
  $('vue-biblio').hidden = nom !== 'biblio';
  $('vue-creer').hidden = nom === 'biblio';
  $('nav-creer').toggleAttribute('aria-current', nom !== 'biblio');
  $('nav-biblio').toggleAttribute('aria-current', nom === 'biblio');
  if (nom === 'biblio') { aSupprimer = ''; afficherBiblio(); }
  window.scrollTo({ top: 0 });
}
$('nav-creer').addEventListener('click', () => vue('creer'));
$('nav-biblio').addEventListener('click', () => vue('biblio'));

const plier = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const dateCourte = d => { const x = new Date(d); return Number.isNaN(x.getTime()) || !d ? '' : x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }); };

function resumeFiche(f) {
  const exos = Rendu.exercicesDe(f);
  const lecon = f.blocs.find(b => b.type === 'lecon' && b.contenu);
  const questions = exos.reduce((n, e) => n + (e.items || []).length, 0);
  const r = f.reglages || {};
  const adaptations = [
    r.leconATrous && lecon ? 'leçon à trous' : '',
    r.alternerCouleurs ? 'deux couleurs' : '',
    r.taille ? `${r.taille} pt` : '',
  ].filter(Boolean);
  return { exos, lecon, questions, adaptations };
}

function messageBiblio(t) { $('biblio-message').innerHTML = nommerAppli(echapper(t)); $('biblio-message').hidden = !t; }

function afficherBiblio() {
  $('biblio-nombre').textContent = `(${mesFiches.length})`;
  const choisie = $('biblio-matiere').value;
  const matieres = [...new Set(mesFiches.map(f => f.matiere).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  $('biblio-matiere').innerHTML = '<option value="">Toutes</option>' + matieres.map(m => `<option>${echapper(m)}</option>`).join('');
  if (matieres.includes(choisie)) $('biblio-matiere').value = choisie;
  const mots = plier($('biblio-recherche').value).split(/\s+/).filter(Boolean);
  const visibles = mesFiches.filter(f => {
    if ($('biblio-matiere').value && f.matiere !== $('biblio-matiere').value) return false;
    const r = resumeFiche(f);
    const texte = plier([f.titre, f.niveau, f.matiere, r.lecon && r.lecon.contenu, ...r.exos.map(e => e.titre)].join(' '));
    return mots.every(m => texte.includes(m));
  });
  const zone = $('biblio-liste');
  zone.innerHTML = '';
  if (!mesFiches.length) { zone.innerHTML = '<p>Aucune fiche pour le moment. Crée ta première fiche : elle apparaîtra ici.</p>'; return; }
  if (!visibles.length) { zone.innerHTML = '<p>Aucune fiche ne correspond. Efface la recherche ou le filtre.</p>'; return; }
  // Rangées par classe, puis par matière
  const parNiveau = new Map();
  visibles.forEach(f => {
    const n = f.niveau || 'Sans classe';
    if (!parNiveau.has(n)) parNiveau.set(n, new Map());
    const m = parNiveau.get(n);
    const cle = f.matiere || 'Sans matière';
    m.set(cle, [...(m.get(cle) || []), f]);
  });
  [...parNiveau].sort((a, b) => NIVEAUX.indexOf(a[0]) - NIVEAUX.indexOf(b[0])).forEach(([niveau, m]) => {
    const sec = document.createElement('section');
    sec.className = 'biblio-niveau';
    sec.innerHTML = `<h3>${echapper(niveau)}</h3>`;
    [...m].sort((a, b) => a[0].localeCompare(b[0], 'fr')).forEach(([matiere, liste]) => {
      const h4 = document.createElement('h4');
      h4.textContent = matiere;
      const ul = document.createElement('ul');
      ul.className = 'biblio-liste';
      liste.forEach(f => ul.appendChild(carteFiche(f)));
      sec.append(h4, ul);
    });
    zone.appendChild(sec);
  });
}

function carteFiche(f) {
  const r = resumeFiche(f);
  const li = document.createElement('li');
  li.className = 'biblio-fiche';
  const infos = document.createElement('div');
  const titre = document.createElement('b');
  titre.textContent = f.titre || 'Fiche sans titre';
  const details = document.createElement('small');
  details.textContent = [r.lecon ? 'leçon' : '', `${r.exos.length} exercice${r.exos.length > 1 ? 's' : ''}`, `${r.questions} question${r.questions > 1 ? "s" : ""}`, dateCourte(f.modifieLe || f.creeLe)].filter(Boolean).join(' · ');
  infos.append(titre, details);
  if (r.exos.length) {
    const ol = document.createElement('ol');
    ol.className = 'biblio-exercices';
    r.exos.forEach(e => {
      const x = document.createElement('li');
      x.innerHTML = `<span class="biblio-competence"></span><span class="biblio-type"></span>`;
      x.children[0].textContent = e.titre || 'Exercice';
      x.children[1].textContent = libelleType(e.type);
      ol.appendChild(x);
    });
    infos.appendChild(ol);
  }
  if (r.adaptations.length) {
    const p = document.createElement('p');
    p.className = 'biblio-adaptations';
    p.textContent = 'Adaptations : ' + r.adaptations.join(' · ');
    infos.appendChild(p);
  }
  const actions = document.createElement('div');
  actions.className = 'biblio-actions';
  actions.append(
    bouton('Ouvrir et modifier', 'plein', () => ouvrirFiche(f)),
    bouton('Word', '', () => exporter('docx', f, Rendu.normaliser(f.reglages || reglages), f.options || {})),
    bouton('Dupliquer', '', async () => {
      const maintenant = new Date().toISOString();
      await Bibliotheque.enregistrer({ ...JSON.parse(JSON.stringify(f)), id: Bibliotheque.nouvelId(), titre: `${f.titre || 'Fiche'} (copie)`, creeLe: maintenant, modifieLe: maintenant });
      await chargerBiblio();
      messageBiblio('Fiche dupliquée.');
    }),
  );
  if (aSupprimer === f.id) {
    actions.append(
      bouton('Confirmer la suppression', 'danger-plein', async () => {
        await Bibliotheque.supprimer(f.id);
        if (fiche && fiche.id === f.id) { fiche = null; memoire.ecrire('fiche', null); $('titre').value = ''; etape(1); }
        aSupprimer = '';
        await chargerBiblio();
        messageBiblio('Fiche supprimée.');
      }),
      bouton('Annuler', 'lien', () => { aSupprimer = ''; afficherBiblio(); }),
    );
  } else {
    actions.append(bouton('Supprimer', '', () => { aSupprimer = f.id; afficherBiblio(); }));
  }
  li.append(infos, actions);
  return li;
}

function ouvrirFiche(f) {
  fiche = JSON.parse(JSON.stringify(f));
  if (f.reglages) { reglages = Rendu.normaliser(f.reglages); memoire.ecrire('reglages', reglages); ecrireReglages(); }
  if (f.options) Object.assign(options, f.options);
  $('opt-corrige').checked = !!options.corrige;
  $('opt-aides').checked = !!options.aides;
  $('titre').value = fiche.titre || '';
  $('trous-etat').textContent = '';
  montrerErreur('');
  memoire.ecrire('fiche', fiche);
  vue('creer');
  enregistrerEtAfficher(false);
}

$('biblio-recherche').addEventListener('input', afficherBiblio);
$('biblio-matiere').addEventListener('change', afficherBiblio);
$('biblio-sauver').addEventListener('click', () => {
  if (!mesFiches.length) return messageBiblio('Aucune fiche à sauvegarder pour le moment.');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([Bibliotheque.exporterTout(mesFiches)], { type: 'application/json' }));
  a.download = `fluxeduc-mes-fiches-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('biblio-importer').addEventListener('click', () => $('biblio-fichier').click());
$('biblio-fichier').addEventListener('change', async e => {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const lues = Bibliotheque.lireSauvegarde(await f.text());
  if (!lues.length) return messageBiblio('Ce fichier ne contient aucune fiche FluxEduc lisible.');
  for (const x of lues) await Bibliotheque.enregistrer(x);
  await chargerBiblio();
  messageBiblio(`${lues.length} fiche${lues.length > 1 ? 's' : ''} ajoutée${lues.length > 1 ? 's' : ''} à mes fiches.`);
});

// ---------- Démarrage ----------

async function demarrer() {
  try {
    notions = (await (await fetch(EN_LIGNE ? EN_LIGNE.notions : '/api/notions')).json()).filter(n => MATIERES[n.matiere]);
  } catch { notions = []; }
  const niveaux = NIVEAUX.filter(n => notions.some(x => x.niveau === n));
  $('niveau').innerHTML = niveaux.map(n => `<option>${n}</option>`).join('');

  const sujet = memoire.lire('sujet', { niveau: '6e', matiere: 'francais' });
  if (niveaux.includes(sujet.niveau)) $('niveau').value = sujet.niveau;
  remplirMatieres();
  if (sujet.matiere) $('matiere').value = sujet.matiere;
  remplirNotions();
  const enregistrerSujet = () => memoire.ecrire('sujet', { niveau: $('niveau').value, matiere: $('matiere').value });
  $('niveau').addEventListener('change', () => { remplirMatieres(); remplirNotions(); enregistrerSujet(); });
  $('matiere').addEventListener('change', () => { remplirNotions(); enregistrerSujet(); });
  $('notions-choisies').addEventListener('click', e => {
    const id = e.target.dataset && e.target.dataset.retirer;
    if (id) retirerNotion(id);
  });

  reglages = Rendu.normaliser(memoire.lire('reglages', Rendu.REGLAGES_DEFAUT));
  ecrireReglages();
  ajouterExercice(null, 5);
  majDocument();

  fiche = memoire.lire('fiche', null);
  if (fiche && !Array.isArray(fiche.blocs)) fiche = null;
  if (fiche) $('titre').value = fiche.titre || '';
  // Fiche créée avant la bibliothèque : on la range aussi
  if (fiche && !fiche.id) { fiche.id = Bibliotheque.nouvelId(); fiche.creeLe = new Date().toISOString(); }
  enregistrerEtAfficher(false);
  await chargerBiblio();
}

// Un nouvel exercice prend un type pas encore utilisé, parmi ceux qui conviennent
$('ajouter-exo').addEventListener('click', () => {
  const pris = [...document.querySelectorAll('.exo-type')].map(s => s.value);
  const n = notions.find(x => x.id === notionsChoisies[document.querySelectorAll('.carte-exo').length % Math.max(1, notionsChoisies.length)]);
  const types = (n && n.types) || TYPES_DEFAUT;
  ajouterExercice(types.find(t => !pris.includes(t)) || types[0], 5);
});
demarrer();
