// Petit générateur de PDF, en pages A4 : texte, traits et rectangles avec les polices Helvetica présentes dans tout lecteur.
// Sans bibliothèque : l'offre gratuite de Cloudflare ne laisse que 10 ms de calcul par demande.
// Coordonnées en points depuis le coin en haut à gauche (A4 : 595 x 842).
const LARGEURS = {
  normal: [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
  gras: [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584],
};
// Signes de Windows-1252 hors Latin-1.
const CP1252 = { "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "Š": 0x8a, "Œ": 0x8c, "Ž": 0x8e, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "š": 0x9a, "œ": 0x9c, "ž": 0x9e, "Ÿ": 0x9f };
const LARGEURS_SIGNES = { "€": 556, "’": 278, "«": 556, "»": 556, "–": 556, "—": 1000, "œ": 944, "Œ": 1000, "°": 400, "…": 1000, "•": 350 };

/** Codes Windows-1252 du texte ; une lettre absente de ce jeu perd son accent, un autre alphabet devient « ? ». */
function coder(texte) {
  const codes = [];
  for (const c of String(texte).normalize("NFC").replace(/[\u202f\u00a0\s]/g, " ")) {
    const direct = (x) => CP1252[x] ?? (x.codePointAt(0) >= 32 && x.codePointAt(0) < 256 && !(x.codePointAt(0) > 126 && x.codePointAt(0) < 160) ? x.codePointAt(0) : 0);
    codes.push(direct(c) || direct(c.normalize("NFD")[0]) || 63);
  }
  return codes;
}
export function largeur(texte, taille, gras = false) {
  const table = LARGEURS[gras ? "gras" : "normal"];
  let total = 0;
  for (const c of String(texte)) total += LARGEURS_SIGNES[c] ?? table[(/\s/.test(c) ? 32 : c.normalize("NFD").charCodeAt(0)) - 32] ?? 600;
  return (total * taille) / 1000;
}
/** Coupe le texte en lignes, entre les mots, ou dans un mot plus long que la ligne. */
export function couper(texte, taille, max, gras = false) {
  const lignes = [];
  let ligne = "";
  for (let mot of String(texte).split(/ +/)) {
    const essai = ligne ? ligne + " " + mot : mot;
    if (largeur(essai, taille, gras) <= max) { ligne = essai; continue; }
    if (ligne) lignes.push(ligne);
    while (largeur(mot, taille, gras) > max) {
      let n = mot.length - 1;
      while (n > 1 && largeur(mot.slice(0, n), taille, gras) > max) n--;
      lignes.push(mot.slice(0, n));
      mot = mot.slice(n);
    }
    ligne = mot;
  }
  if (ligne) lignes.push(ligne);
  return lignes;
}

const n = (v) => String(Math.round(v * 100) / 100);
const couleur = (hexa) => [1, 3, 5].map((i) => n(parseInt(hexa.slice(i, i + 2), 16) / 255)).join(" ");
const litteral = (texte) => "(" + String.fromCharCode(...coder(texte)).replace(/[\\()]/g, "\\$&") + ")";

export class Page {
  #contenu = "";
  #finies = [];
  /** Termine la page en cours : la suite s'écrit sur une nouvelle. */
  nouvellePage() { this.#finies.push(this.#contenu); this.#contenu = ""; }
  texte(x, y, texte, { taille = 10, gras = false, teinte = "#2a1d45", droite = false } = {}) {
    const gauche = droite ? x - largeur(texte, taille, gras) : x;
    this.#contenu += `BT /${gras ? "F2" : "F1"} ${taille} Tf ${couleur(teinte)} rg ${n(gauche)} ${n(842 - y)} Td ${litteral(texte)} Tj ET\n`;
  }
  /** Rend la hauteur atteinte sous le paragraphe. */
  paragraphe(x, y, texte, max, options = {}) {
    const taille = options.taille || 10;
    for (const l of couper(texte, taille, max, options.gras)) { this.texte(x, y, l, options); y += taille * 1.4; }
    return y;
  }
  rectangle(x, y, l, h, teinte) { this.#contenu += `${couleur(teinte)} rg ${n(x)} ${n(842 - y - h)} ${n(l)} ${n(h)} re f\n`; }
  trait(x1, y, x2, teinte = "#cfc6de") { this.#contenu += `${couleur(teinte)} RG 0.8 w ${n(x1)} ${n(842 - y)} m ${n(x2)} ${n(842 - y)} l S\n`; }
  /** Fichier complet, en octets. */
  fichier(titre) {
    const police = (nom) => `<< /Type /Font /Subtype /Type1 /BaseFont /${nom} /Encoding /WinAnsiEncoding >>`;
    const pages = [...this.#finies, this.#contenu];
    // Objets 1 à 5 communs, puis deux par page : la page et son contenu.
    const objets = [
      "<< /Type /Catalog /Pages 2 0 R /Lang (fr-FR) /ViewerPreferences << /DisplayDocTitle true >> >>",
      `<< /Type /Pages /Kids [${pages.map((_, i) => `${6 + 2 * i} 0 R`).join(" ")}] /Count ${pages.length} >>`,
      police("Helvetica"),
      police("Helvetica-Bold"),
      `<< /Title ${litteral(titre)} /Producer (NumEduc) >>`,
      ...pages.flatMap((contenu, i) => [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${7 + 2 * i} 0 R >>`,
        `<< /Length ${contenu.length} >>\nstream\n${contenu}\nendstream`,
      ]),
    ];
    let corps = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
    const places = objets.map((o, i) => { const p = corps.length; corps += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
    const table = corps.length;
    corps += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n${places.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("")}`;
    corps += `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${table}\n%%EOF\n`;
    return Uint8Array.from(corps, (c) => c.charCodeAt(0));
  }
}
