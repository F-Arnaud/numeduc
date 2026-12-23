// Page d'administration des testeurs : interrupteur d'accès, liste, export CSV, suppression.
(function () {
  "use strict";
  var code = ""; // envoyé une seule fois, à la connexion ; ensuite le cookie numeduc_admin suffit
  var donnees = [];
  var $ = function (id) { return document.getElementById(id); };

  function api(chemin, options) {
    options = options || {};
    options.headers = Object.assign(code ? { "X-NumEduc-Admin": code } : {}, options.headers || {});
    options.credentials = "same-origin";
    return fetch("/api/testeur/admin" + chemin, options).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw Object.assign(new Error(j.erreur || r.status), { statut: r.status }); return j; });
    });
  }
  // Affiche un lien d'accès à copier et transmettre soi-même.
  function montrerLien(cible, nom, lien) {
    cible.textContent = "";
    var p = document.createElement("p"); p.textContent = "Lien d’accès de " + nom + " (valable 48 h, à lui envoyer vous-même) :";
    var champ = document.createElement("input"); champ.type = "text"; champ.readOnly = true; champ.value = lien; champ.className = "admin-lien__champ";
    champ.setAttribute("aria-label", "Lien d’accès de " + nom);
    var b = document.createElement("button"); b.type = "button"; b.className = "btn admin-lien__copier"; b.textContent = "Copier le lien";
    b.addEventListener("click", function () {
      champ.select();
      (navigator.clipboard ? navigator.clipboard.writeText(lien) : Promise.reject()).then(function () { b.textContent = "Copié ✓"; }, function () { document.execCommand("copy"); b.textContent = "Copié ✓"; });
    });
    var mail = document.createElement("a"); mail.className = "admin-lien__mail";
    mail.href = "mailto:" + encodeURIComponent(cible.dataset.email || "") + "?subject=" + encodeURIComponent("NumEduc – votre accès testeur") + "&body=" + encodeURIComponent("Bonjour,\n\nVoici votre lien d’accès testeur aux applications NumEduc (valable 48 heures) :\n" + lien + "\n\nNumEduc – https://numeduc.fr");
    mail.textContent = "Ouvrir un mail prêt à envoyer";
    cible.append(p, champ, b, mail); cible.hidden = false;
  }
  function message(t) { var m = $("admin-message"); m.textContent = t; m.hidden = !t; }
  function fmtDate(iso) { return iso ? new Date(iso).toLocaleDateString("fr-FR") : ""; }
  var NOMS_PROFIL = { apf: "APF", autre: "Autre" };
  function details(f) {
    if (f.ajout === "manuel") return ["Ajouté à la main", f.precision].filter(Boolean).join(" · ");
    return f.profil === "apf"
      ? [f.metier, f.structure, f.ville].filter(Boolean).join(" · ")
      : [f.fonction, (f.matieres || []).join(", "), (f.classes || []).join(", "), f.departement ? "dép. " + f.departement : ""].filter(Boolean).join(" · ");
  }
  function cellule(tr, texte, classe) { var td = document.createElement("td"); td.textContent = texte; if (classe) td.className = classe; tr.appendChild(td); return td; }

  var acces = "";
  function carte(titre, valeur, detail, classe) {
    var k = document.createElement("div"); k.className = "kpi" + (classe ? " kpi--" + classe : "");
    var t = document.createElement("p"); t.className = "kpi__titre"; t.textContent = titre;
    var v = document.createElement("span"); v.className = "kpi__valeur"; v.textContent = valeur;
    var d = document.createElement("p"); d.className = "kpi__detail"; d.textContent = detail;
    k.appendChild(t); k.appendChild(v); k.appendChild(d); return k;
  }
  function resume() {
    var z = $("admin-kpis"); z.textContent = "";
    var conf = donnees.filter(function (f) { return f.statut === "confirme"; }).length;
    var apf = donnees.filter(function (f) { return f.profil === "apf"; }).length;
    var autre = donnees.filter(function (f) { return f.profil === "autre"; }).length;
    var semaine = donnees.filter(function (f) { return f.inscrit && Date.now() - new Date(f.inscrit).getTime() < 7 * 86400000; }).length;
    z.appendChild(carte("Testeurs inscrits", String(donnees.length), "Éducation nationale " + (donnees.length - apf - autre) + " · APF " + apf + (autre ? " · Autre " + autre : "") + "."));
    z.appendChild(carte("Adresses confirmées", String(conf), (donnees.length - conf) + " en attente de confirmation.", donnees.length - conf ? "attention" : null));
    z.appendChild(carte("Nouveaux cette semaine", String(semaine), "Inscriptions des 7 derniers jours."));
    z.appendChild(carte("Accès aux applis", acces === "testeurs" ? "Testeurs" : acces === "inscrits" ? "Inscrits" : "Tous", acces === "testeurs" ? "Réservé aux testeurs confirmés." : acces === "inscrits" ? "Compte NumEduc obligatoire." : "Ouvert à tout le monde.", acces === "tous" ? null : "fort"));
  }
  function filtres() {
    var q = ($("admin-recherche").value || "").trim().toLowerCase(), p = $("admin-filtre-profil").value, st = $("admin-filtre-statut").value;
    return donnees.filter(function (f) {
      if (p === "manuel" && f.ajout !== "manuel") return false;
      if (p && p !== "manuel" && (p === "educnat" ? (f.profil === "apf" || f.profil === "autre") : f.profil !== p)) return false;
      if (st && f.statut !== st) return false;
      if (!q) return true;
      return [f.nom, f.prenom, f.email, details(f)].join(" ").toLowerCase().indexOf(q) >= 0;
    });
  }
  function afficher() {
    var tbody = $("admin-liste");
    tbody.textContent = "";
    var liste = filtres();
    $("admin-compte").textContent = "(" + (liste.length === donnees.length ? donnees.length : liste.length + " sur " + donnees.length) + ")";
    resume();
    if (!liste.length) {
      var tr0 = document.createElement("tr"), td0 = cellule(tr0, donnees.length ? "Aucun testeur ne correspond à la recherche." : "Aucun testeur inscrit pour l’instant.", "vide");
      td0.colSpan = 8; tbody.appendChild(tr0);
    }
    liste.forEach(function (f) {
      var tr = document.createElement("tr");
      cellule(tr, fmtDate(f.inscrit));
      var tdp = cellule(tr, ""), bp = document.createElement("span");
      bp.className = "badge badge--" + (NOMS_PROFIL[f.profil] ? f.profil : "educnat"); bp.textContent = NOMS_PROFIL[f.profil] || "Éduc. nat."; tdp.appendChild(bp);
      cellule(tr, f.nom, "gauche"); cellule(tr, f.prenom, "gauche"); cellule(tr, f.email, "gauche"); cellule(tr, details(f), "gauche");
      var tds = cellule(tr, ""), bs = document.createElement("span");
      bs.className = "badge badge--" + f.statut; bs.textContent = f.statut === "confirme" ? "Confirmé" : "En attente"; tds.appendChild(bs);
      var td = cellule(tr, "");
      var b = document.createElement("button"); b.type = "button"; b.className = "admin-suppr"; b.textContent = "Supprimer";
      b.setAttribute("aria-label", "Supprimer " + f.prenom + " " + f.nom);
      b.addEventListener("click", function () {
        if (!confirm("Supprimer " + f.email + " ? Son accès testeur sera retiré.")) return;
        api("/supprimer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.email }) }).then(charger).catch(function (e) { message("Suppression impossible : " + e.message); });
      });
      var bl = document.createElement("button"); bl.type = "button"; bl.className = "admin-lien-btn"; bl.textContent = "Lien d’accès";
      bl.setAttribute("aria-label", "Lien d’accès de " + f.prenom + " " + f.nom);
      bl.addEventListener("click", function () {
        api("/lien", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.email }) })
          .then(function (j) { var c = $("admin-lien"); c.dataset.email = f.email; montrerLien(c, f.prenom + " " + f.nom, j.lien); c.scrollIntoView({ block: "center" }); })
          .catch(function (e) { message("Lien impossible : " + e.message); });
      });
      td.append(bl, b);
      tbody.appendChild(tr);
    });
  }
  function afficherComptes(comptes) {
    var tbody = $("comptes-liste"); tbody.textContent = "";
    $("comptes-compte").textContent = "(" + comptes.length + ")";
    if (!comptes.length) {
      var vide = document.createElement("tr"); cellule(vide, "Aucun compte pour l’instant.", "vide").colSpan = 6; tbody.appendChild(vide);
    }
    comptes.forEach(function (f) {
      var tr = document.createElement("tr");
      cellule(tr, fmtDate(f.inscrit)); cellule(tr, fmtDate(f.connexion));
      cellule(tr, f.nom, "gauche"); cellule(tr, f.prenom, "gauche"); cellule(tr, f.email, "gauche");
      var b = document.createElement("button"); b.type = "button"; b.className = "admin-suppr"; b.textContent = "Supprimer";
      b.setAttribute("aria-label", "Supprimer le compte de " + f.prenom + " " + f.nom);
      b.addEventListener("click", function () {
        if (!confirm("Supprimer le compte de " + f.email + " ?")) return;
        api("/compte/supprimer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.email }) }).then(charger).catch(function (e) { message("Suppression impossible : " + e.message); });
      });
      cellule(tr, "").appendChild(b);
      tbody.appendChild(tr);
    });
  }
  function etatAcces(v) {
    acces = v;
    document.querySelectorAll("input[name=acces]").forEach(function (i) { i.checked = i.value === v; });
    $("admin-acces-etat").textContent = v === "testeurs" ? "Actuellement : accès réservé aux testeurs." : v === "inscrits" ? "Actuellement : compte obligatoire." : "Actuellement : accès à tous.";
  }
  function charger() {
    return api("").then(function (j) {
      code = ""; $("code-admin").value = "";
      // Arrivé ici depuis une page privée (ex. /admin/budget) sans session : on y retourne.
      var suite = new URLSearchParams(location.search).get("suite") || "";
      if (/^\/admin\/[a-z0-9/-]+$/.test(suite)) { location.replace(suite); return; }
      message(""); $("admin-connexion").hidden = true; $("admin-contenu").hidden = false; $("admin-onglets").hidden = false;
      donnees = j.testeurs; etatAcces(j.acces); afficher(); afficherComptes(j.comptes || []);
      if (window.NumEducSynthese) window.NumEducSynthese.charger($("admin-synthese"));
      $("admin-etat-ligne").hidden = false;
      $("admin-etat").textContent = "Données à jour à " + new Date().toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" }) + ".";
    }).catch(function (e) {
      if (e.statut === 401) { var tape = !!code; code = ""; $("admin-etat-ligne").hidden = true; $("admin-connexion").hidden = false; $("admin-contenu").hidden = true; $("admin-onglets").hidden = true; message(tape ? "Code administrateur incorrect." : ""); }
      else if (e.statut === 429) { code = ""; $("admin-connexion").hidden = false; $("admin-contenu").hidden = true; message("Trop d’essais : réessayez dans 15 minutes."); }
      else message("Erreur : " + e.message);
    });
  }
  $("admin-ajout").addEventListener("submit", function (e) {
    e.preventDefault();
    var etat = $("admin-ajout-etat");
    var corps = {
      email: $("ajout-email").value.trim(), nom: $("ajout-nom").value.trim(), prenom: $("ajout-prenom").value.trim(),
      profil: $("ajout-profil").value, precision: $("ajout-precision").value.trim(), envoyer: $("ajout-envoyer").checked
    };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(corps.email)) { etat.textContent = "Adresse e-mail invalide."; $("ajout-email").focus(); return; }
    if (!corps.nom || !corps.prenom) { etat.textContent = "Indiquez le nom et le prénom."; return; }
    etat.textContent = "Ajout en cours…";
    api("/ajouter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }).then(function (j) {
      var nomComplet = corps.prenom + " " + corps.nom;
      etat.textContent = nomComplet + " est ajouté(e) comme testeur." + (j.mail === "ok" ? " Son lien d’accès lui a été envoyé par mail." : j.mail === "non" ? "" : " Le mail n’a pas pu partir.");
      var zone = $("admin-ajout-lien"); zone.hidden = true;
      if (j.lien) { zone.dataset.email = corps.email; montrerLien(zone, nomComplet, j.lien); }
      $("admin-ajout").reset(); $("ajout-profil").value = "autre"; $("ajout-envoyer").checked = true;
      return charger();
    }).catch(function (err) {
      etat.textContent = err.message === "existe" ? "Cette adresse est déjà un testeur confirmé." : err.message === "email" ? "Adresse e-mail invalide." : "Ajout impossible : " + err.message;
    });
  });
  $("admin-connexion").addEventListener("submit", function (e) {
    e.preventDefault(); code = $("code-admin").value; charger();
  });
  document.querySelectorAll("input[name=acces]").forEach(function (i) {
    i.addEventListener("change", function () {
      $("admin-acces-etat").textContent = "Enregistrement…";
      api("/acces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acces: i.value }) })
        .then(function (j) { etatAcces(j.acces); resume(); $("admin-acces-etat").textContent += " (enregistré, effectif en une minute environ)"; })
        .catch(function (e) { message("Changement impossible : " + e.message); charger(); });
    });
  });
  $("admin-actualiser").addEventListener("click", charger);
  ["admin-recherche", "admin-filtre-profil", "admin-filtre-statut"].forEach(function (id) { $(id).addEventListener("input", afficher); $(id).addEventListener("change", afficher); });
  $("admin-export").addEventListener("click", function () {
    var cols = ["inscrit", "confirme", "statut", "profil", "nom", "prenom", "email", "fonction", "matieres", "classes", "departement", "structure", "ville", "metier"];
    var esc = function (v) { v = Array.isArray(v) ? v.join(", ") : (v == null ? "" : String(v)); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var lignes = [cols.join(";")].concat(donnees.map(function (f) { return cols.map(function (c) { return esc(f[c]); }).join(";"); }));
    var blob = new Blob(["\ufeff" + lignes.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "testeurs-numeduc-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $("admin-deconnexion").addEventListener("click", function () {
    fetch("/api/testeur/admin/deconnexion", { method: "POST", credentials: "same-origin" }).then(function () {
      $("admin-contenu").hidden = true; $("admin-connexion").hidden = false; $("admin-onglets").hidden = true; $("admin-etat-ligne").hidden = true; message("");
    });
  });
  charger(); // session déjà ouverte ? (cookie)
})();
