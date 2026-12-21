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
  function message(t) { var m = $("admin-message"); m.textContent = t; m.hidden = !t; }
  function fmtDate(iso) { return iso ? new Date(iso).toLocaleDateString("fr-FR") : ""; }
  function details(f) {
    return f.profil === "apf"
      ? [f.metier, f.structure, f.ville].filter(Boolean).join(" · ")
      : [f.fonction, (f.matieres || []).join(", "), (f.classes || []).join(", "), f.departement ? "dép. " + f.departement : ""].filter(Boolean).join(" · ");
  }
  function cellule(tr, texte, classe) { var td = document.createElement("td"); td.textContent = texte; if (classe) td.className = classe; tr.appendChild(td); return td; }

  function afficher() {
    var tbody = $("admin-liste");
    tbody.textContent = "";
    $("admin-compte").textContent = "(" + donnees.length + ", dont " + donnees.filter(function (f) { return f.statut === "confirme"; }).length + " confirmés)";
    donnees.forEach(function (f) {
      var tr = document.createElement("tr");
      cellule(tr, fmtDate(f.inscrit));
      cellule(tr, f.profil === "apf" ? "APF" : "Éduc. nat.");
      cellule(tr, f.nom); cellule(tr, f.prenom); cellule(tr, f.email); cellule(tr, details(f));
      cellule(tr, f.statut === "confirme" ? "Confirmé" : "En attente", "admin-statut--" + f.statut);
      var td = cellule(tr, "");
      var b = document.createElement("button"); b.type = "button"; b.className = "admin-suppr"; b.textContent = "Supprimer";
      b.setAttribute("aria-label", "Supprimer " + f.prenom + " " + f.nom);
      b.addEventListener("click", function () {
        if (!confirm("Supprimer " + f.email + " ? Son accès testeur sera retiré.")) return;
        api("/supprimer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: f.email }) }).then(charger).catch(function (e) { message("Suppression impossible : " + e.message); });
      });
      td.appendChild(b);
      tbody.appendChild(tr);
    });
  }
  function etatAcces(v) {
    document.querySelectorAll("input[name=acces]").forEach(function (i) { i.checked = i.value === v; });
    $("admin-acces-etat").textContent = v === "testeurs" ? "Actuellement : accès réservé aux testeurs." : "Actuellement : accès à tous.";
  }
  function charger() {
    return api("").then(function (j) {
      code = ""; $("code-admin").value = "";
      // Arrivé ici depuis une page privée (ex. /admin/budget) sans session : on y retourne.
      var suite = new URLSearchParams(location.search).get("suite") || "";
      if (/^\/admin\/[a-z0-9/-]+$/.test(suite)) { location.replace(suite); return; }
      message(""); $("admin-connexion").hidden = true; $("admin-contenu").hidden = false; $("admin-onglets").hidden = false;
      donnees = j.testeurs; etatAcces(j.acces); afficher();
    }).catch(function (e) {
      if (e.statut === 401) { var tape = !!code; code = ""; $("admin-connexion").hidden = false; $("admin-contenu").hidden = true; $("admin-onglets").hidden = true; message(tape ? "Code administrateur incorrect." : ""); }
      else if (e.statut === 429) { code = ""; $("admin-connexion").hidden = false; $("admin-contenu").hidden = true; message("Trop d’essais : réessayez dans 15 minutes."); }
      else message("Erreur : " + e.message);
    });
  }
  $("admin-connexion").addEventListener("submit", function (e) {
    e.preventDefault(); code = $("code-admin").value; charger();
  });
  document.querySelectorAll("input[name=acces]").forEach(function (i) {
    i.addEventListener("change", function () {
      $("admin-acces-etat").textContent = "Enregistrement…";
      api("/acces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acces: i.value }) })
        .then(function (j) { etatAcces(j.acces); $("admin-acces-etat").textContent += " (enregistré, effectif en une minute environ)"; })
        .catch(function (e) { message("Changement impossible : " + e.message); charger(); });
    });
  });
  $("admin-actualiser").addEventListener("click", charger);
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
      $("admin-contenu").hidden = true; $("admin-connexion").hidden = false; message("");
    });
  });
  charger(); // session déjà ouverte ? (cookie)
})();
