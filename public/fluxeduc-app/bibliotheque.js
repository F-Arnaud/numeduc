// Bibliothèque « Mes fiches » de FluxEduc, comme celle d'ExoEduc (src/bibliotheque.ts) :
// les fiches restent dans ce navigateur (IndexedDB), avec sauvegarde et import en fichier JSON
// pour changer d'appareil ou garder une copie. Aucune fiche ne part sur Internet.
(function (racine) {
  'use strict';
  const BASE = 'fluxeduc';
  const MAGASIN = 'fiches';
  let ouverture = null;
  // Si IndexedDB manque (navigation privée sur certains navigateurs), la bibliothèque vit le temps de la page
  const secours = new Map();

  function base() {
    if (!ouverture) {
      ouverture = new Promise(ok => {
        try {
          const r = indexedDB.open(BASE, 1);
          r.onupgradeneeded = () => r.result.createObjectStore(MAGASIN, { keyPath: 'id' });
          r.onsuccess = () => ok(r.result);
          r.onerror = () => ok(null);
        } catch { ok(null); }
      });
    }
    return ouverture;
  }

  function requete(mode, faire) {
    return base().then(db => new Promise((ok, ko) => {
      if (!db) return ko(new Error('indisponible'));
      const r = faire(db.transaction(MAGASIN, mode).objectStore(MAGASIN));
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    }));
  }

  const valide = f => f && typeof f === 'object' && typeof f.id === 'string' && Array.isArray(f.blocs);
  const date = f => f.modifieLe || f.creeLe || '';

  async function lister() {
    let brutes;
    try { brutes = await requete('readonly', m => m.getAll()); } catch { brutes = [...secours.values()]; }
    return brutes.filter(valide).sort((a, b) => date(b).localeCompare(date(a)));
  }

  async function enregistrer(f) {
    const copie = JSON.parse(JSON.stringify(f));
    try { await requete('readwrite', m => m.put(copie)); } catch { secours.set(f.id, copie); }
  }

  async function supprimer(id) {
    try { await requete('readwrite', m => m.delete(id)); } catch { secours.delete(id); }
  }

  const nouvelId = () => (crypto.randomUUID ? crypto.randomUUID() : 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));

  /** Fichier de sauvegarde : toutes les fiches. */
  const exporterTout = fiches => JSON.stringify({ application: 'FluxEduc', version: 1, fiches }, null, 1);

  /** Lit un fichier de sauvegarde (ou une fiche seule) ; renvoie les fiches valides. */
  function lireSauvegarde(texte) {
    let data;
    try { data = JSON.parse(texte); } catch { return []; }
    const liste = Array.isArray(data) ? data : (data && data.fiches) || [data];
    return (Array.isArray(liste) ? liste : []).filter(f => f && Array.isArray(f.blocs))
      .map(f => ({ ...f, id: typeof f.id === 'string' ? f.id : nouvelId(), creeLe: f.creeLe || new Date().toISOString() }));
  }

  racine.Bibliotheque = { lister, enregistrer, supprimer, nouvelId, exporterTout, lireSauvegarde };
})(typeof window !== 'undefined' ? window : globalThis);
