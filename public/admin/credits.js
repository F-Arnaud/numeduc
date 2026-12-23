// Page privée /admin/credits : réglages, ajouts et retraits, suivi par utilisateur (API : src/credits-admin.js).
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var APPLIS = [["exoeduc", "ExoEduc"], ["texteduc", "TextEduc"], ["pictoeduc", "PictoEduc"], ["fluxeduc", "FluxEduc"]];
  var NOMS = {}; APPLIS.forEach(function (a) { NOMS[a[0]] = a[1]; });
  var fmtEur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  var donnees = null, demande = crypto.randomUUID();

  function api(chemin, corps) {
    var o = { credentials: "same-origin", cache: "no-store" };
    if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
    return fetch("/api/admin/credits" + chemin, o).then(function (r) {
      if (r.status === 401) { location.href = "/admin?suite=/admin/credits"; throw new Error("session terminée"); }
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.erreur || r.status); return j; });
    });
  }
  function el(tag, classe, texte) { var e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; }
  function ligne(tbody, valeurs) { var tr = el("tr"); valeurs.forEach(function (v) { tr.appendChild(el("td", "", String(v))); }); tbody.appendChild(tr); return tr; }
  function vide(tbody, colonnes, texte) { var td = el("td", "vide", texte); td.colSpan = colonnes; var tr = el("tr"); tr.appendChild(td); tbody.appendChild(tr); }
  function quand(ts) { return new Date(ts).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }); }
  function signe(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n); }
  function qui(c) { return (c.prenom + " " + c.nom).trim() || c.email; }
  function carte(titre, valeur, detail) {
    var k = el("div", "kpi"); k.append(el("p", "kpi__titre", titre), el("span", "kpi__valeur", valeur), el("p", "kpi__detail", detail)); return k;
  }

  function afficherReglages(r) {
    $("r-mois").value = r.par_mois; $("r-nom-un").value = r.nom[0]; $("r-nom-plusieurs").value = r.nom[1];
    $("r-prix").textContent = "";
    APPLIS.forEach(function (a) {
      var d = el("div", "ne-form__field"), l = el("label", "", a[1]), i = el("input");
      l.htmlFor = i.id = "r-prix-" + a[0]; i.type = "number"; i.min = 0; i.max = 1000; i.step = 1; i.required = true; i.value = r.prix[a[0]];
      d.append(l, i); $("r-prix").appendChild(d);
    });
    document.querySelectorAll("input[name=mode]").forEach(function (i) { i.checked = i.value === r.mode; });
  }
  function afficherResume() {
    var c = donnees.comptes, r = donnees.reglages, somme = function (f) { return c.reduce(function (s, x) { return s + f(x); }, 0); };
    var actifs = c.filter(function (x) { return x.mois.n; }).length;
    var depasse = c.filter(function (x) { return x.mois.credits && !x.solde.reste; }).length;
    var z = $("credits-kpis"); z.textContent = "";
    z.append(
      carte("Utilisateurs actifs ce mois-ci", String(actifs), "Sur " + c.length + " comptes et testeurs."),
      carte("Générations ce mois-ci", String(somme(function (x) { return x.mois.n; })), somme(function (x) { return x.mois.credits; }) + " " + r.nom[1] + " utilisés."),
      carte("Coût ce mois-ci", fmtEur.format(somme(function (x) { return x.mois.cout; })), "API d’IA, utilisateurs connectés seulement."),
      carte("Arrivés à zéro", String(depasse), r.mode === "bloquer" ? "Leurs générations sont refusées." : "Rien n’est bloqué : simple comptage."));
  }
  function afficherComptes() {
    var tbody = $("comptes-liste"), q = $("c-recherche").value.trim().toLowerCase(); tbody.textContent = "";
    var liste = donnees.comptes.filter(function (c) { return (qui(c) + " " + c.email).toLowerCase().indexOf(q) >= 0; });
    $("comptes-nombre").textContent = "(" + liste.length + ")";
    if (!liste.length) vide(tbody, 9, "Aucun utilisateur.");
    liste.forEach(function (c) {
      var tr = el("tr"), th = el("th", "gauche"); th.scope = "row"; th.append(el("strong", "", qui(c)));
      if (qui(c) !== c.email) th.append(el("br"), c.email);
      tr.appendChild(th);
      var detail = Object.keys(c.mois.applis).map(function (a) { return (NOMS[a] || a) + " " + c.mois.applis[a]; }).join(", ");
      var gen = el("td", "num", String(c.mois.n)); if (detail) gen.append(el("br"), el("small", "", detail));
      tr.append(gen, el("td", "num", String(c.mois.credits)), el("td", "num", fmtEur.format(c.mois.cout)),
        el("td", "num", c.solde.reste_mois + " sur " + c.solde.par_mois), el("td", "num", String(c.solde.offerts)),
        el("td", "num", String(c.total.n)), el("td", "num", fmtEur.format(c.total.cout)));
      var b = el("button", "admin-lien-btn", "Historique"); b.type = "button"; b.setAttribute("aria-label", "Historique de " + qui(c));
      b.addEventListener("click", function () { historique(c).catch(erreur); });
      var td = el("td"); td.appendChild(b); tr.appendChild(td); tbody.appendChild(tr);
    });
  }
  function afficherAjustements() {
    var tbody = $("ajustements-liste"); tbody.textContent = "";
    if (!donnees.ajustements.length) vide(tbody, 4, "Aucun ajout ni retrait pour l’instant.");
    donnees.ajustements.forEach(function (a) { ligne(tbody, [quand(a.ts), a.compte, signe(a.quantite), a.note]); });
  }
  function afficherChoix() {
    var s = $("a-email"), avant = s.value; s.textContent = "";
    var rien = el("option", "", "Choisir…"); rien.value = ""; s.appendChild(rien);
    donnees.comptes.slice().sort(function (a, b) { return qui(a).localeCompare(qui(b), "fr"); }).forEach(function (c) {
      var o = el("option", "", qui(c) === c.email ? c.email : qui(c) + " (" + c.email + ")"); o.value = c.email; s.appendChild(o);
    });
    s.value = avant; if (s.selectedIndex < 0) s.value = "";
  }
  function historique(c) {
    return api("/historique?email=" + encodeURIComponent(c.email)).then(function (h) {
      var tbody = $("historique-liste"); tbody.textContent = "";
      $("historique-titre").textContent = "Historique de " + qui(c);
      if (!h.mouvements.length) vide(tbody, 4, "Aucun mouvement.");
      h.mouvements.forEach(function (m) {
        var ajust = m.type === "ajustement", effet = m.d_mois + m.d_offerts + m.d_achetes;
        var detail = ajust ? m.note : m.statut === "rendu" ? "Échec : rien n’est compté" : m.statut === "reserve" ? "En cours" : m.hors_credit ? "Dont " + m.hors_credit + " au-delà du solde" : "";
        ligne(tbody, [quand(m.ts), ajust ? (effet >= 0 ? "Ajout" : "Retrait") : (NOMS[m.appli] || m.appli) + (/-app$/.test(m.cle) ? " (appli)" : ""), ajust ? signe(effet) : m.statut === "rendu" ? "0" : signe(-m.prix), detail]);
      });
      $("historique").hidden = false; $("historique-titre").focus();
    });
  }
  function erreur(e) { $("budget-erreur").textContent = "Les données n’ont pas pu être chargées (" + e.message + ")."; $("budget-erreur").hidden = false; }
  // Les réglages en cours de saisie ne sont pas écrasés par une actualisation.
  function charger(garderReglages) {
    return api("").then(function (d) {
      donnees = d; $("budget-erreur").hidden = true;
      if (!garderReglages) afficherReglages(d.reglages);
      afficherResume(); afficherChoix(); afficherComptes(); afficherAjustements();
      $("etat-actualise").textContent = "Données à jour à " + new Date().toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" }) + ".";
    }).catch(erreur);
  }

  $("form-reglages").addEventListener("submit", function (e) {
    e.preventDefault();
    var prix = {}, mode = document.querySelector("input[name=mode]:checked").value;
    APPLIS.forEach(function (a) { prix[a[0]] = Number($("r-prix-" + a[0]).value); });
    if (mode === "bloquer" && donnees && donnees.reglages.mode !== "bloquer" && !confirm("Bloquer les utilisateurs qui n’ont plus de crédits ? L’effet est immédiat.")) return;
    $("reglages-etat").textContent = "Enregistrement…";
    api("/reglages", { mode: mode, par_mois: Number($("r-mois").value), prix: prix, nom: [$("r-nom-un").value.trim(), $("r-nom-plusieurs").value.trim()] })
      .then(function () { return charger(); }).then(function () { $("reglages-etat").textContent = "Enregistré."; })
      .catch(function (x) { $("reglages-etat").textContent = "Rien n’est enregistré (" + x.message + ")."; });
  });
  $("form-ajuster").addEventListener("submit", function (e) {
    e.preventDefault();
    var email = $("a-email").value, voulu = Number($("a-quantite").value), sens = Number($("a-sens").value);
    if (!email) return;
    $("a-valider").disabled = true; $("ajuster-etat").textContent = "Enregistrement…";
    api("/ajuster", { email: email, quantite: sens * voulu, note: $("a-note").value.trim(), demande: demande }).then(function (j) {
      demande = crypto.randomUUID(); $("a-quantite").value = ""; $("a-note").value = "";
      var n = Math.abs(j.applique);
      $("ajuster-etat").textContent = (sens > 0 ? n + " ajouté(s) à " : n + " retiré(s) à ") + email + (n < voulu ? " : il n’en restait pas plus." : ".");
      return charger(true);
    }).catch(function (x) { $("ajuster-etat").textContent = "Pas de confirmation (" + x.message + ") : cliquez encore, rien ne sera compté deux fois."; })
      .then(function () { $("a-valider").disabled = false; });
  });
  // Un autre utilisateur ou une autre quantité = une autre demande.
  ["a-email", "a-sens", "a-quantite"].forEach(function (id) { $(id).addEventListener("change", function () { demande = crypto.randomUUID(); }); });
  $("c-recherche").addEventListener("input", function () { if (donnees) afficherComptes(); });
  $("btn-actualiser").addEventListener("click", function () { charger(true); });
  charger();
})();
