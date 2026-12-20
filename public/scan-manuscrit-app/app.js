/* Scan Manuscrit – version web (NumEduc)
   Photo → cadrage (coins repérés automatiquement, redressement) → lecture de l'écriture via /api/scan
   → texte modifiable, mots douteux à vérifier, mots retenus dans le navigateur. */
"use strict";

(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const CLE_MOTS = "scanmanuscrit.mots";
  const CLE_AFFICHAGE = "scanmanuscrit.affichage";
  const MAX_SOURCE = 3000; // côté max de la photo gardée en mémoire
  const MAX_SORTIE = 2000; // côté max de la page envoyée à la lecture
  
  /* ---------- Affichage : taille du texte, contraste ---------- */
  const affichage = Object.assign({ taille: 100, contraste: false }, lireJSON(CLE_AFFICHAGE, {}));
  function appliquerAffichage() {
    document.documentElement.style.setProperty("--taille", affichage.taille + "%");
    document.documentElement.classList.toggle("contraste", affichage.contraste);
    $('[data-reglage="contraste"]').setAttribute("aria-pressed", String(affichage.contraste));
    localStorage.setItem(CLE_AFFICHAGE, JSON.stringify(affichage));
  }
  $(".reglages").addEventListener("click", (e) => {
    const r = e.target.closest("[data-reglage]")?.dataset.reglage;
    if (!r) return;
    if (r === "plus") affichage.taille = Math.min(150, affichage.taille + 12.5);
    if (r === "moins") affichage.taille = Math.max(87.5, affichage.taille - 12.5);
    if (r === "contraste") affichage.contraste = !affichage.contraste;
    if (r === "reinit") { affichage.taille = 100; affichage.contraste = false; }
    appliquerAffichage();
  });
  appliquerAffichage();
  // Téléphone : le bouton « Aa » montre ou cache les réglages d'affichage.
  $(".ne-aa").addEventListener("click", (e) => {
    const ouvert = $("#ne-affichage").classList.toggle("ouvert");
    e.currentTarget.setAttribute("aria-expanded", String(ouvert));
  });

  /* ---------- Onglets ---------- */
  function montrerVue(nom) {
    $$(".vue").forEach((v) => (v.hidden = v.dataset.vue !== nom));
    $$(".onglet").forEach((o) => (o.dataset.onglet === nom ? o.setAttribute("aria-current", "page") : o.removeAttribute("aria-current")));
    fermerBulle();
    if (nom === "mots") afficherMots();
    $("#contenu").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  $$(".onglet").forEach((o) => o.addEventListener("click", () => montrerVue(o.dataset.onglet)));

  /* ---------- Bulles d'aide « ? » ---------- */
  const AIDES = {
    photo: "Prenez la feuille entière, posée à plat et bien éclairée. Cursive, script, stylo ou crayon : tout se lit, du moment que l'écriture est nette sur la photo.",
    cadrage: "Les quatre coins orange doivent suivre les bords de la feuille. Glissez-les au doigt ou à la souris, ou choisissez-en un avec Tab et déplacez-le avec les flèches. « Améliorer la lisibilité » éclaircit le fond et fonce l'écriture.",
    texte: "Les mots surlignés en orange sont ceux dont la lecture est incertaine : touchez-en un pour voir les autres lectures possibles, puis choisissez ou corrigez. Le reste du texte se modifie directement, comme dans un traitement de texte.",
  };
  let boutonBulle = null;
  function fermerBulle() {
    $("#bulle").hidden = true;
    if (boutonBulle) boutonBulle.setAttribute("aria-expanded", "false");
    boutonBulle = null;
  }
  $$(".aide-q").forEach((b) => {
    b.setAttribute("aria-expanded", "false");
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (boutonBulle === b) return fermerBulle();
      fermerBulle();
      const bulle = $("#bulle");
      $("#bulle-texte").textContent = AIDES[b.dataset.aide];
      bulle.hidden = false;
      const r = b.getBoundingClientRect();
      const gauche = Math.max(16, Math.min(r.left + scrollX - 12, document.documentElement.clientWidth - bulle.offsetWidth - 16));
      bulle.style.left = gauche + "px";
      bulle.style.top = r.bottom + scrollY + 8 + "px";
      b.setAttribute("aria-expanded", "true");
      boutonBulle = b;
    });
  });
  document.addEventListener("click", (e) => { if (!e.target.closest("#bulle")) fermerBulle(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && boutonBulle) { const b = boutonBulle; fermerBulle(); b.focus(); } });

  /* ---------- Étapes ---------- */
  function etape(n) {
    $$("[data-panneau]").forEach((p) => (p.hidden = Number(p.dataset.panneau) !== n));
    $$(".etapes li").forEach((li) => {
      const k = Number(li.dataset.etape);
      li.classList.toggle("active", k === n);
      li.classList.toggle("fait", k < n);
    });
    fermerBulle();
  }

  /* ---------- Étape 1 : la photo ---------- */
  let source = null; // canvas de la photo (orientée)
  let coins = null; // [hg, hd, bd, bg] en pixels de la source
  let pageFinale = null; // canvas de la page redressée
  let ajouterALaSuite = false;

  async function chargerFichier(fichier) {
    if (!fichier || !fichier.type.startsWith("image/")) return alerte("Ce fichier n'est pas une image.");
    let img;
    try {
      img = await createImageBitmap(fichier, { imageOrientation: "from-image" });
    } catch {
      img = await new Promise((ok, ko) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => ko(new Error("illisible"));
        i.src = URL.createObjectURL(fichier);
      }).catch(() => null);
    }
    if (!img) return alerte("Cette image n'a pas pu être ouverte. Essayez une photo au format JPEG ou PNG.");
    const w = img.width, h = img.height, k = Math.min(1, MAX_SOURCE / Math.max(w, h));
    source = document.createElement("canvas");
    source.width = Math.round(w * k);
    source.height = Math.round(h * k);
    source.getContext("2d").drawImage(img, 0, 0, source.width, source.height);
    coins = reperePage(source);
    etape(2);
    dessinerCadrage();
    $("#b-lire").focus({ preventScroll: true });
    $('[data-panneau="2"]').scrollIntoView({ block: "start" });
  }
  function alerte(t) { window.alert(t); }
  ["#entree-photo", "#entree-fichier"].forEach((s) =>
    $(s).addEventListener("change", (e) => { chargerFichier(e.target.files[0]); e.target.value = ""; })
  );
  const depot = $("#depot");
  ["dragenter", "dragover"].forEach((t) => depot.addEventListener(t, (e) => { e.preventDefault(); depot.classList.add("survol"); }));
  ["dragleave", "drop"].forEach((t) => depot.addEventListener(t, () => depot.classList.remove("survol")));
  depot.addEventListener("drop", (e) => { e.preventDefault(); chargerFichier(e.dataTransfer.files[0]); });
  document.addEventListener("paste", (e) => {
    if ($('[data-panneau="1"]').hidden) return;
    const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/"));
    if (f) chargerFichier(f);
  });

  /* ---------- Repérage automatique de la feuille ---------- */
  function reperePage(c) {
    const k = Math.min(1, 320 / Math.max(c.width, c.height));
    const w = Math.max(1, Math.round(c.width * k)), h = Math.max(1, Math.round(c.height * k));
    const t = document.createElement("canvas");
    t.width = w; t.height = h;
    const ctx = t.getContext("2d");
    ctx.drawImage(c, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const gris = new Uint8Array(w * h), histo = new Array(256).fill(0);
    for (let i = 0; i < w * h; i++) {
      const v = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000 | 0;
      gris[i] = v; histo[v]++;
    }
    // Seuil d'Otsu : sépare la feuille (claire) du fond.
    let total = w * h, somme = 0, sB = 0, wB = 0, meilleur = 0, seuil = 128;
    for (let i = 0; i < 256; i++) somme += i * histo[i];
    for (let i = 0; i < 256; i++) {
      wB += histo[i]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sB += i * histo[i];
      const mB = sB / wB, mF = (somme - sB) / wF, v = wB * wF * (mB - mF) ** 2;
      if (v > meilleur) { meilleur = v; seuil = i; }
    }
    // Plus grande zone claire d'un seul tenant (on comble l'écriture avec une fermeture simple).
    const clair = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) clair[i] = gris[i] > seuil ? 1 : 0;
    const vu = new Int32Array(w * h).fill(-1);
    let meilleurId = -1, meilleureTaille = 0;
    const pile = [];
    for (let i = 0, id = 0; i < w * h; i++) {
      if (!clair[i] || vu[i] >= 0) continue;
      let taille = 0; pile.push(i); vu[i] = id;
      while (pile.length) {
        const p = pile.pop(); taille++;
        const x = p % w, y = (p / w) | 0;
        if (x > 0 && clair[p - 1] && vu[p - 1] < 0) { vu[p - 1] = id; pile.push(p - 1); }
        if (x < w - 1 && clair[p + 1] && vu[p + 1] < 0) { vu[p + 1] = id; pile.push(p + 1); }
        if (y > 0 && clair[p - w] && vu[p - w] < 0) { vu[p - w] = id; pile.push(p - w); }
        if (y < h - 1 && clair[p + w] && vu[p + w] < 0) { vu[p + w] = id; pile.push(p + w); }
      }
      if (taille > meilleureTaille) { meilleureTaille = taille; meilleurId = id; }
      id++;
    }
    const entiere = () => {
      const m = 0.03;
      return [[c.width * m, c.height * m], [c.width * (1 - m), c.height * m], [c.width * (1 - m), c.height * (1 - m)], [c.width * m, c.height * (1 - m)]];
    };
    const part = meilleureTaille / (w * h);
    if (part < 0.12 || part > 0.97) { info("Bords de la feuille non repérés : placez les coins orange sur les bords."); return entiere(); }
    let hg, hd, bd, bg, s1 = Infinity, s2 = -Infinity, s3 = -Infinity, s4 = -Infinity;
    for (let i = 0; i < w * h; i++) {
      if (vu[i] !== meilleurId) continue;
      const x = i % w, y = (i / w) | 0;
      if (x + y < s1) { s1 = x + y; hg = [x, y]; }
      if (x - y > s2) { s2 = x - y; hd = [x, y]; }
      if (x + y > s3) { s3 = x + y; bd = [x, y]; }
      if (y - x > s4) { s4 = y - x; bg = [x, y]; }
    }
    info("La feuille a été repérée. Déplacez les coins orange si besoin.");
    return [hg, hd, bd, bg].map(([x, y]) => [(x + 0.5) / k, (y + 0.5) / k]);
  }
  function info(t) { $("#cadrage-info").textContent = t; }

  /* ---------- Étape 2 : cadrage ---------- */
  const toile = $("#toile-cadrage");
  const zone = $("#zone-cadrage");
  zone.style.position = "relative";
  const NOMS_COINS = ["haut gauche", "haut droit", "bas droit", "bas gauche"];
  const poignees = NOMS_COINS.map((nom, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "poignee";
    b.setAttribute("aria-label", `Coin ${nom} de la page. Flèches pour le déplacer.`);
    Object.assign(b.style, {
      position: "absolute", width: "34px", height: "34px", marginLeft: "-17px", marginTop: "-17px",
      borderRadius: "50%", border: "3px solid #fff", background: "#f0802d", boxShadow: "0 1px 6px #0008",
      cursor: "grab", touchAction: "none", padding: "0",
    });
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault(); b.setPointerCapture(e.pointerId); b.focus();
      const bouger = (ev) => {
        const r = toile.getBoundingClientRect(), k = source.width / r.width;
        coins[i] = [borne((ev.clientX - r.left) * k, 0, source.width), borne((ev.clientY - r.top) * k, 0, source.height)];
        dessinerCadrage();
      };
      const fin = () => { b.removeEventListener("pointermove", bouger); b.removeEventListener("pointerup", fin); b.removeEventListener("pointercancel", fin); };
      b.addEventListener("pointermove", bouger);
      b.addEventListener("pointerup", fin);
      b.addEventListener("pointercancel", fin);
    });
    b.addEventListener("keydown", (e) => {
      const pas = (e.shiftKey ? 40 : 6) * source.width / toile.getBoundingClientRect().width;
      const d = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }[e.key];
      if (!d) return;
      e.preventDefault();
      coins[i] = [borne(coins[i][0] + d[0], 0, source.width), borne(coins[i][1] + d[1], 0, source.height)];
      dessinerCadrage();
    });
    zone.appendChild(b);
    return b;
  });
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));

  function dessinerCadrage() {
    const k = Math.min(1, 1400 / Math.max(source.width, source.height));
    toile.width = Math.round(source.width * k);
    toile.height = Math.round(source.height * k);
    const ctx = toile.getContext("2d");
    ctx.drawImage(source, 0, 0, toile.width, toile.height);
    const p = coins.map(([x, y]) => [x * k, y * k]);
    // Assombrit l'extérieur de la page.
    ctx.save();
    ctx.fillStyle = "rgba(20,12,35,.55)";
    ctx.beginPath();
    ctx.rect(0, 0, toile.width, toile.height);
    ctx.moveTo(...p[0]); p.slice(1).forEach((q) => ctx.lineTo(...q)); ctx.closePath();
    ctx.fill("evenodd");
    ctx.strokeStyle = "#f0802d"; ctx.lineWidth = Math.max(2, toile.width / 300);
    ctx.beginPath(); ctx.moveTo(...p[0]); p.slice(1).forEach((q) => ctx.lineTo(...q)); ctx.closePath(); ctx.stroke();
    ctx.restore();
    requestAnimationFrame(placerPoignees);
  }
  function placerPoignees() {
    if (!source) return;
    const r = toile.getBoundingClientRect(), z = zone.getBoundingClientRect(), k = r.width / source.width;
    poignees.forEach((b, i) => {
      b.style.left = r.left - z.left + coins[i][0] * k + "px";
      b.style.top = r.top - z.top + coins[i][1] * k + "px";
    });
  }
  window.addEventListener("resize", () => { if (!$('[data-panneau="2"]').hidden) placerPoignees(); });

  $("#b-tourner").addEventListener("click", () => {
    const t = document.createElement("canvas");
    t.width = source.height; t.height = source.width;
    const ctx = t.getContext("2d");
    ctx.translate(t.width, 0); ctx.rotate(Math.PI / 2);
    ctx.drawImage(source, 0, 0);
    const H = source.height;
    // (x, y) -> (H - y, x), et l'ordre des coins tourne d'un cran.
    const c = coins.map(([x, y]) => [H - y, x]);
    coins = [c[3], c[0], c[1], c[2]];
    source = t;
    dessinerCadrage();
  });
  $("#b-page-entiere").addEventListener("click", () => {
    coins = [[0, 0], [source.width, 0], [source.width, source.height], [0, source.height]];
    info("Toute l'image est gardée. Déplacez les coins orange si besoin.");
    dessinerCadrage();
  });
  $("#b-autre-photo").addEventListener("click", () => { etape(1); });

  /* ---------- Redressement (perspective) ---------- */
  function homographie(de, vers) {
    // Résout H (8 inconnues) tel que vers ≈ H(de).
    const A = [], B = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = de[i], [u, v] = vers[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    for (let c = 0; c < 8; c++) {
      let piv = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      [A[c], A[piv]] = [A[piv], A[c]]; [B[c], B[piv]] = [B[piv], B[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c) continue;
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
        B[r] -= f * B[c];
      }
    }
    return B.map((b, i) => b / A[i][i]);
  }
  function redresser(lisibilite) {
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    let W = Math.max(d(coins[0], coins[1]), d(coins[3], coins[2]));
    let H = Math.max(d(coins[0], coins[3]), d(coins[1], coins[2]));
    const k = Math.min(1, MAX_SORTIE / Math.max(W, H));
    W = Math.max(50, Math.round(W * k)); H = Math.max(50, Math.round(H * k));
    const h = homographie([[0, 0], [W, 0], [W, H], [0, H]], coins);
    const sw = source.width, sh = source.height;
    const src = source.getContext("2d").getImageData(0, 0, sw, sh).data;
    const sortie = document.createElement("canvas");
    sortie.width = W; sortie.height = H;
    const ctx = sortie.getContext("2d");
    const img = ctx.createImageData(W, H), o = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const z = h[6] * x + h[7] * y + 1;
        let sx = (h[0] * x + h[1] * y + h[2]) / z, sy = (h[3] * x + h[4] * y + h[5]) / z;
        sx = borne(sx, 0, sw - 1.001); sy = borne(sy, 0, sh - 1.001);
        const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0;
        const i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4;
        const j = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) {
          o[j + c] = (src[i00 + c] * (1 - fx) + src[i10 + c] * fx) * (1 - fy) + (src[i01 + c] * (1 - fx) + src[i11 + c] * fx) * fy;
        }
        o[j + 3] = 255;
      }
    }
    if (lisibilite) ameliorer(o);
    ctx.putImageData(img, 0, 0);
    return sortie;
  }
  // Étire les niveaux : fond plus blanc, écriture plus foncée (couleurs de l'encre gardées).
  function ameliorer(o) {
    const histo = new Array(256).fill(0), n = o.length / 4;
    for (let i = 0; i < o.length; i += 4) histo[(o[i] * 299 + o[i + 1] * 587 + o[i + 2] * 114) / 1000 | 0]++;
    let bas = 0, haut = 255, cumul = 0;
    for (let v = 0; v < 256; v++) { cumul += histo[v]; if (cumul > n * 0.01) { bas = v; break; } }
    cumul = 0;
    for (let v = 255; v >= 0; v--) { cumul += histo[v]; if (cumul > n * 0.25) { haut = v; break; } }
    if (haut - bas < 20) return;
    const f = 255 / (haut - bas);
    for (let i = 0; i < o.length; i += 4) for (let c = 0; c < 3; c++) o[i + c] = borne((o[i + c] - bas) * f, 0, 255);
  }

  /* ---------- Étape 3 : lecture ---------- */
  $("#b-lire").addEventListener("click", lire);
  async function lire() {
    const btn = $("#b-lire");
    btn.disabled = true;
    pageFinale = redresser($("#c-lisibilite").checked);
    btn.disabled = false;
    $("#apercu-page").src = pageFinale.toDataURL("image/jpeg", 0.85);
    etape(3);
    $("#attente").hidden = false;
    $("#bloc-texte").hidden = true;
    message("");
    try {
      const image = pageFinale.toDataURL("image/jpeg", 0.85).split(",")[1];
      const rep = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, type: "image/jpeg", mots: lireMots() }),
      });
      const donnees = await rep.json().catch(() => ({}));
      if (!rep.ok) throw new Error(donnees?.error?.message || "La lecture n'a pas abouti.");
      const texte = String(donnees.texte || "");
      if (!texte.trim()) throw new Error("Aucune écriture n'a été trouvée sur cette photo.");
      afficherTexte(texte, Array.isArray(donnees.incertains) ? donnees.incertains : [], ajouterALaSuite);
    } catch (e) {
      if (!ajouterALaSuite) $("#texte").textContent = "";
      afficherTexte("", [], true);
      message((e.message || "Erreur") + " Vérifiez la connexion, puis réessayez avec « Nouvelle page ».", true);
    } finally {
      ajouterALaSuite = false;
      $("#attente").hidden = true;
      $("#bloc-texte").hidden = false;
    }
  }

  // Le serveur renvoie le texte et les mots incertains (positions dans le texte + autres lectures possibles).
  function afficherTexte(brut, incertains, aLaSuite) {
    const zoneTexte = $("#texte");
    if (!aLaSuite) zoneTexte.textContent = "";
    if (brut) {
      if (aLaSuite && zoneTexte.textContent.trim()) zoneTexte.appendChild(document.createTextNode("\n\n"));
      const spans = incertains
        .filter((u) => Number.isInteger(u?.debut) && Number.isInteger(u?.fin) && u.debut >= 0 && u.fin > u.debut && u.fin <= brut.length)
        .sort((a, b) => a.debut - b.debut);
      let dernier = 0;
      for (const u of spans) {
        if (u.debut < dernier) continue;
        if (u.debut > dernier) zoneTexte.appendChild(document.createTextNode(brut.slice(dernier, u.debut)));
        const props = (Array.isArray(u.propositions) ? u.propositions : []).filter((p) => typeof p === "string" && p.trim()).slice(0, 3);
        zoneTexte.appendChild(creerDouteux(brut.slice(u.debut, u.fin), props));
        dernier = u.fin;
      }
      if (dernier < brut.length) zoneTexte.appendChild(document.createTextNode(brut.slice(dernier)));
    }
    compterDouteux();
  }
  function creerDouteux(mot, propositions) {
    const m = document.createElement("mark");
    m.className = "douteux";
    m.textContent = mot;
    m.tabIndex = 0;
    m.dataset.propositions = JSON.stringify(propositions);
    m.setAttribute("role", "button");
    m.setAttribute("aria-label", `Mot à vérifier : ${mot}` + (propositions.length ? `, ou peut-être : ${propositions.join(", ")}` : ""));
    return m;
  }
  function compterDouteux() {
    const n = $$("#texte mark.douteux").length, p = $("#a-verifier");
    p.classList.toggle("ok", n === 0);
    p.textContent = n === 0 ? "✓ Aucun mot à vérifier." : n === 1 ? "1 mot à vérifier, surligné en orange." : `${n} mots à vérifier, surlignés en orange.`;
  }

  /* ---------- Correction d'un mot douteux ---------- */
  let motEnCours = null;
  $("#texte").addEventListener("click", (e) => { const m = e.target.closest("mark.douteux"); if (m) ouvrirCorrection(m); });
  $("#texte").addEventListener("keydown", (e) => {
    const m = e.target.closest?.("mark.douteux") || (document.activeElement?.matches?.("mark.douteux") && document.activeElement);
    if (m && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); ouvrirCorrection(m); }
  });
  $("#texte").addEventListener("input", compterDouteux);
  function ouvrirCorrection(m) {
    motEnCours = m;
    $("#champ-correction").value = m.textContent;
    let props = [];
    try { props = JSON.parse(m.dataset.propositions || "[]"); } catch { props = []; }
    const zoneProps = $("#propositions-boutons");
    zoneProps.textContent = "";
    for (const p of props) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bouton bouton-secondaire";
      b.textContent = p;
      b.addEventListener("click", () => { $("#champ-correction").value = p; $("#champ-correction").focus(); });
      zoneProps.appendChild(b);
    }
    $("#propositions").hidden = props.length === 0;
    $("#c-retenir").checked = /^\p{Lu}/u.test(m.textContent);
    $("#fenetre-mot").hidden = false;
    $("#champ-correction").select();
  }
  function fermerCorrection() {
    $("#fenetre-mot").hidden = true;
    const m = motEnCours; motEnCours = null;
    if (m && m.isConnected) m.focus();
  }
  $("#form-correction").addEventListener("submit", (e) => {
    e.preventDefault();
    const m = motEnCours;
    const v = $("#champ-correction").value.trim();
    if (m) {
      const t = document.createTextNode(v);
      m.replaceWith(t);
      if (v && $("#c-retenir").checked) ajouterMot(v);
    }
    motEnCours = null;
    $("#fenetre-mot").hidden = true;
    compterDouteux();
    const suivant = $("#texte mark.douteux");
    (suivant || $("#texte")).focus();
  });
  $("#b-annuler-mot").addEventListener("click", fermerCorrection);
  $("#fenetre-mot").addEventListener("keydown", (e) => { if (e.key === "Escape") fermerCorrection(); });
  $("#fenetre-mot").addEventListener("click", (e) => { if (e.target.id === "fenetre-mot") fermerCorrection(); });

  /* ---------- Copier, partager, télécharger ---------- */
  const texteBrut = () => $("#texte").innerText.replace(/\n{3,}/g, "\n\n").trim();
  function message(t, erreur = false) { const m = $("#message"); m.textContent = t; m.classList.toggle("erreur", erreur); }
  $("#b-copier").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(texteBrut()); message("✓ Texte copié. Collez-le où vous voulez (Ctrl + V)."); }
    catch { message("La copie n'a pas pu se faire : sélectionnez le texte puis Ctrl + C.", true); }
  });
  $("#b-partager").addEventListener("click", async () => {
    if (navigator.share) {
      try { await navigator.share({ title: "Texte – Scan Manuscrit", text: texteBrut() }); } catch { /* annulé */ }
    } else {
      message("Le partage n'est pas disponible sur cet appareil : utilisez « Copier le texte ».", true);
    }
  });
  if (!navigator.share) $("#b-partager").hidden = true;
  function telecharger(blob, nom) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const horodatage = () => new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "h");
  $("#b-telecharger").addEventListener("click", () => {
    telecharger(new Blob(["\ufeff" + texteBrut().replace(/\n/g, "\r\n")], { type: "text/plain;charset=utf-8" }), `scan-manuscrit-${horodatage()}.txt`);
  });
  $("#b-enregistrer-photo").addEventListener("click", () => {
    if (pageFinale) pageFinale.toBlob((b) => telecharger(b, `page-${horodatage()}.jpg`), "image/jpeg", 0.9);
  });
  $("#b-page-suivante").addEventListener("click", () => { ajouterALaSuite = true; etape(1); });
  $("#b-recommencer").addEventListener("click", () => {
    if ($("#texte").textContent.trim() && !window.confirm("Commencer une nouvelle page ? Le texte actuel sera effacé (pensez à le copier).")) return;
    $("#texte").textContent = ""; ajouterALaSuite = false; etape(1);
  });

  /* ---------- Mes mots ---------- */
  function lireJSON(cle, defaut) { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch { return defaut; } }
  function lireMots() { const m = lireJSON(CLE_MOTS, []); return Array.isArray(m) ? m.filter((x) => typeof x === "string").slice(0, 300) : []; }
  function ecrireMots(m) { localStorage.setItem(CLE_MOTS, JSON.stringify(m)); }
  function ajouterMot(v) {
    v = v.trim().slice(0, 60);
    if (!v) return;
    const m = lireMots();
    if (!m.some((x) => x.toLowerCase() === v.toLowerCase())) { m.push(v); m.sort((a, b) => a.localeCompare(b, "fr")); ecrireMots(m); }
  }
  function afficherMots() {
    const m = lireMots(), ul = $("#liste-mots");
    ul.textContent = "";
    m.forEach((mot) => {
      const li = document.createElement("li");
      li.append(mot);
      const b = document.createElement("button");
      b.type = "button"; b.textContent = "×"; b.setAttribute("aria-label", `Retirer ${mot}`);
      b.addEventListener("click", () => { ecrireMots(lireMots().filter((x) => x !== mot)); afficherMots(); $("#nouveau-mot").focus(); });
      li.append(b); ul.append(li);
    });
    $("#mots-vide").hidden = m.length > 0;
    $("#b-vider-mots").hidden = m.length === 0;
  }
  $("#form-mot").addEventListener("submit", (e) => {
    e.preventDefault();
    ajouterMot($("#nouveau-mot").value);
    $("#nouveau-mot").value = "";
    afficherMots();
  });
  $("#b-vider-mots").addEventListener("click", () => {
    if (window.confirm("Effacer tous vos mots retenus ?")) { ecrireMots([]); afficherMots(); }
  });

  /* ---------- « Prendre une photo » depuis un ordinateur : la photo est prise au téléphone ----------
     L'ordinateur ouvre un relais (/api/scan/relais) et affiche son adresse en QR code. Le téléphone
     ouvre cette adresse (?relais=CODE), prend la photo et l'envoie ; l'ordinateur la relève toutes
     les 2 secondes et passe directement au cadrage. */
  const CODE_RELAIS = /^[A-Za-z0-9_-]{22}$/;
  const surOrdinateur = matchMedia("(hover: hover) and (pointer: fine)").matches;
  let relais = null; // code du relais ouvert par cet ordinateur
  let releve = null; // minuteur de la relève
  let photoLocale = false; // « Utiliser cet ordinateur » : ouvre le sélecteur habituel
  const adresseRelais = (code) => `${location.origin}/scan-manuscrit-app?relais=${code}`;

  function etatQR(t, classe = "") { const e = $("#qr-etat"); e.textContent = t; e.className = "qr-etat " + classe; }

  function dessinerQR(texte) {
    const qr = qrcode(0, "M");
    qr.addData(texte);
    qr.make();
    const n = qr.getModuleCount(), marge = 4, toileQR = $("#qr-toile");
    const k = Math.floor(toileQR.width / (n + 2 * marge)), dec = Math.floor((toileQR.width - k * n) / 2);
    const ctx = toileQR.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, toileQR.width, toileQR.height);
    ctx.fillStyle = "#000";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) ctx.fillRect(dec + x * k, dec + y * k, k, k);
    toileQR.setAttribute("aria-label", "QR code à scanner avec le téléphone. Adresse : " + texte);
  }

  async function ouvrirRelais() {
    relais = null;
    etatQR("Préparation du QR code…");
    try {
      const rep = await fetch("/api/scan/relais", { method: "POST" });
      const d = await rep.json().catch(() => ({}));
      if (!rep.ok || !CODE_RELAIS.test(d.code || "")) throw new Error(d?.error?.message || "Le QR code n'a pas pu être préparé.");
      relais = d.code;
      dessinerQR(adresseRelais(relais));
      etatQR("En attente de la photo du téléphone…");
      relever();
    } catch (e) {
      etatQR((e.message || "Erreur") + " Vérifiez la connexion, ou utilisez cet ordinateur.", "erreur");
    }
  }

  async function relever() {
    clearTimeout(releve);
    if ($("#fenetre-qr").hidden || !relais) return;
    try {
      const rep = await fetch(`/api/scan/relais/${relais}`, { cache: "no-store" });
      if (rep.status === 404) return ouvrirRelais(); // relais expiré : nouveau QR code
      if (rep.status === 200) {
        const blob = await rep.blob();
        etatQR("✓ Photo reçue.", "ok");
        fermerQR(false);
        chargerFichier(new File([blob], "photo-telephone.jpg", { type: "image/jpeg" }));
        return;
      }
    } catch { /* coupure passagère : on réessaie */ }
    releve = setTimeout(relever, 2000);
  }

  function ouvrirQR() {
    $("#fenetre-qr").hidden = false;
    $("#b-qr-fermer").focus();
    if (relais) { dessinerQR(adresseRelais(relais)); etatQR("En attente de la photo du téléphone…"); relever(); }
    else ouvrirRelais();
  }
  function fermerQR(rendreFocus = true) {
    clearTimeout(releve);
    $("#fenetre-qr").hidden = true;
    if (rendreFocus) $("#entree-photo").focus();
  }
  $("#entree-photo").addEventListener("click", (e) => {
    if (!surOrdinateur || photoLocale) { photoLocale = false; return; }
    e.preventDefault();
    ouvrirQR();
  });
  $("#b-qr-fermer").addEventListener("click", () => fermerQR());
  $("#b-qr-local").addEventListener("click", () => { fermerQR(false); photoLocale = true; $("#entree-photo").click(); });
  $("#fenetre-qr").addEventListener("keydown", (e) => { if (e.key === "Escape") fermerQR(); });
  $("#fenetre-qr").addEventListener("click", (e) => { if (e.target.id === "fenetre-qr") fermerQR(); });

  /* ---------- Côté téléphone : page ouverte par le QR code ---------- */
  const codeTel = new URLSearchParams(location.search).get("relais");
  if (codeTel && CODE_RELAIS.test(codeTel)) {
    montrerVue("telephone");
    document.querySelector(".ne-onglets").hidden = true;
    $(".onglet[data-onglet='aide']").hidden = true;
    const msgTel = (t, erreur = false) => { const m = $("#tel-message"); m.textContent = t; m.classList.toggle("erreur", erreur); };

    // JPEG de 1,8 Mo au plus (limite du relais) : on réduit la taille puis la qualité si besoin.
    async function photoReduite(fichier) {
      let img;
      try { img = await createImageBitmap(fichier, { imageOrientation: "from-image" }); }
      catch {
        img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(fichier); });
      }
      for (const [cote, qualite] of [[2600, 0.85], [2200, 0.8], [1800, 0.75], [1400, 0.7]]) {
        const k = Math.min(1, cote / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", qualite));
        if (b && b.size <= 1_800_000) return b;
      }
      throw new Error("Photo trop lourde.");
    }

    $("#entree-tel").addEventListener("change", async (e) => {
      const fichier = e.target.files[0];
      e.target.value = "";
      if (!fichier) return;
      if (!fichier.type.startsWith("image/")) return msgTel("Ce fichier n'est pas une image.", true);
      msgTel("Envoi de la photo à l'ordinateur…");
      try {
        const photo = await photoReduite(fichier);
        const rep = await fetch(`/api/scan/relais/${codeTel}`, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: photo });
        if (!rep.ok) {
          const d = await rep.json().catch(() => ({}));
          throw new Error(d?.error?.message || "L'envoi n'a pas abouti.");
        }
        msgTel("✓ Photo envoyée. Continuez sur l'ordinateur. Pour une autre page, reprenez une photo ici.");
        $("#tel-libelle").textContent = "Prendre une autre photo";
      } catch (err) {
        msgTel((err.message || "Erreur") + " Vérifiez la connexion, puis réessayez.", true);
      }
    });
  }
})();
