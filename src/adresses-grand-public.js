// Messageries ouvertes à tous : leur fin d'adresse ne désigne aucun établissement (adresses-pro.js).
const FOURNISSEURS = new Set(["gmail", "googlemail", "outlook", "hotmail", "live", "yahoo", "aol", "gmx"]); // quel que soit le pays : yahoo.fr, live.be…
const DOMAINES = new Set(`
msn.com passport.com windowslive.com ymail.com rocketmail.com icloud.com me.com mac.com privaterelay.appleid.com duck.com mozmail.com
orange.fr wanadoo.fr voila.fr free.fr aliceadsl.fr libertysurf.fr infonie.fr online.fr sfr.fr neuf.fr cegetel.net club-internet.fr 9online.fr
noos.fr numericable.fr numericable.com bbox.fr laposte.net tele2.fr dbmail.com caramail.com caramail.fr mailo.com net-c.com net-c.fr netcourrier.com lilo.org
proton.me protonmail.com protonmail.ch pm.me tutanota.com tutanota.de tuta.io tuta.com tutamail.com mail.com email.com zohomail.com zohomail.eu
fastmail.com fastmail.fm mailbox.org posteo.net posteo.de posteo.eu hey.com yandex.com yandex.ru mail.ru web.de t-online.de freenet.de libero.it
skynet.be telenet.be proximus.be voo.be scarlet.be bluewin.ch hispeed.ch videotron.ca sympatico.ca bell.net mail.pf canl.nc nordnet.fr dartybox.com zoho.com ik.me vivaldi.net
qq.com 163.com 126.com comcast.net verizon.net att.net
`.trim().split(/\s+/));

/** Vrai si le domaine, ou un domaine dont il dépend, est une messagerie grand public. */
export function domaineGrandPublic(domaine) {
  const parties = domaine.split(".");
  if (FOURNISSEURS.has(parties[0]) && (parties.length === 2 || (parties.length === 3 && /^com?$/.test(parties[1])))) return true;
  return parties.some((_, i) => DOMAINES.has(parties.slice(i).join(".")));
}
