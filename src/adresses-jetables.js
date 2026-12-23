// Adresses créées pour quelques minutes (YOPmail, Mailinator…) : refusées à l'ouverture d'un compte,
// car chacune donnerait un nouveau solde de crédits.
import LISTE from "./adresses-jetables-liste.js";

// Autres domaines de YOPmail, absents de la liste publique.
const AJOUTS = ["cool.fr.nf", "courriel.fr.nf", "moncourrier.fr.nf", "monemail.fr.nf", "monmail.fr.nf", "nospam.ze.tc", "nomail.xl.cx", "mega.zik.dj", "speed.1s.fr"];
// Domaine refusé à tort : l'ajouter ici.
const EXCEPTIONS = [];

const JETABLES = new Set([...LISTE.trim().split("\n"), ...AJOUTS]);
for (const d of EXCEPTIONS) JETABLES.delete(d);

/** Vrai si le domaine de l'adresse, ou un domaine dont il dépend, est jetable. */
export function adresseJetable(email) {
  const parties = email.slice(email.lastIndexOf("@") + 1).split(".");
  for (let i = 0; i < parties.length - 1; i++) if (JETABLES.has(parties.slice(i).join("."))) return true;
  return false;
}
