// Page « Devenir testeur » : choix du formulaire, messages après envoi, lien de confirmation.
(function () {
  "use strict";
  var params = new URLSearchParams(location.search);
  var formulaires = document.querySelectorAll(".testeur-formulaire");
  var boutons = document.querySelectorAll(".testeur-bouton[data-profil]");

  function ouvrir(profil, defiler) {
    formulaires.forEach(function (f) { f.classList.toggle("est-ouvert", f.getAttribute("data-profil") === profil); });
    boutons.forEach(function (b) { b.setAttribute("aria-current", b.getAttribute("data-profil") === profil ? "true" : "false"); });
    var f = document.getElementById(profil);
    if (f && defiler) { f.scrollIntoView({ behavior: "smooth", block: "start" }); var champ = f.querySelector("input:not([type=hidden]):not([tabindex='-1'])"); if (champ) champ.focus({ preventScroll: true }); }
  }
  boutons.forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); history.replaceState(null, "", "#" + b.getAttribute("data-profil")); ouvrir(b.getAttribute("data-profil"), true); });
  });
  function depuisAncre(defiler) {
    var h = location.hash.slice(1);
    if (h === "educ-nat" || h === "apf") ouvrir(h, defiler);
  }
  depuisAncre(false);
  window.addEventListener("hashchange", function () { depuisAncre(true); });

  // Adresse de retour (application d'où vient la personne).
  var retour = params.get("retour") || "";
  document.querySelectorAll("input[name=retour]").forEach(function (i) { i.value = retour; });

  // Arrivée depuis une application réservée : dire pourquoi la page s'ouvre.
  var applis = { "exoeduc.numeduc.fr": ["Exo", "app-exo"], "pictoeduc.numeduc.fr": ["Picto", "app-picto"], "texteduc.numeduc.fr": ["Text", "app-texte"] };
  var appli = null;
  try { var u = new URL(retour); appli = applis[u.hostname] || (u.pathname.indexOf("/fluxeduc-app") === 0 ? ["Flux", "app-flux"] : null); } catch (e) { /* pas d'adresse de retour */ }
  if (appli && !params.get("statut") && !params.get("confirmer")) {
    var info = document.getElementById("testeur-statut"), nom = document.createElement("span"), lien = document.createElement("a");
    nom.className = "app-nom " + appli[1];
    nom.innerHTML = '<span class="app-pre">' + appli[0] + '</span><span class="app-educ">Educ</span>';
    lien.href = "#deja"; lien.textContent = "demandez un lien d’accès";
    info.setAttribute("data-status", "unavailable");
    info.append(nom, " est réservé aux testeurs NumEduc. Inscrivez-vous ci-dessous ou, si vous êtes déjà testeur, ", lien, ".");
  }

  // Lien du mail : bouton « Confirmer ».
  var t = params.get("confirmer");
  if (t) {
    var bloc = document.getElementById("testeur-confirmer");
    bloc.querySelector("input[name=t]").value = t;
    bloc.hidden = false;
    document.getElementById("testeur-choix").hidden = true;
  }

  // Message après envoi.
  var messages = {
    envoye: ["success", "C’est presque fini : un lien de confirmation vient d’être envoyé à " + (params.get("a") || "votre adresse") + ". Ouvrez-le pour activer votre accès (pensez à regarder dans les indésirables)."],
    confirme: ["success", "Merci, votre adresse est confirmée : vous êtes testeur NumEduc. Vos accès aux applications sont actifs sur cet appareil."],
    domaine: ["error", "Cette adresse n’est pas acceptée. Utilisez votre adresse académique (prenom.nom@ac-….fr) ou votre adresse APF (@apf.asso.fr)."],
    erreur: ["error", "Le formulaire est incomplet. Vérifiez les champs obligatoires et renvoyez-le."],
    expire: ["unavailable", "La page était ouverte depuis trop longtemps. Rechargez-la puis renvoyez le formulaire."],
    trop: ["unavailable", "Trop de demandes depuis cette connexion. Réessayez dans une heure."],
    lien: ["error", "Ce lien n’est plus valable (il dure 48 heures et ne sert qu’une fois). Demandez-en un nouveau ci-dessous."],
    indisponible: ["unavailable", "L’envoi du mail a échoué. Réessayez un peu plus tard ou écrivez-nous depuis la page Contact."]
  };
  var s = messages[params.get("statut")];
  var zone = document.getElementById("testeur-statut");
  if (s && zone) {
    zone.setAttribute("data-status", s[0]);
    zone.textContent = s[1];
    if (params.get("statut") === "confirme") {
      var p = document.createElement("p");
      var dest = params.get("retour");
      p.innerHTML = 'Ouvrir : <a href="https://texteduc.numeduc.fr">TextEduc</a> · <a href="https://pictoeduc.numeduc.fr">PictoEduc</a> · <a href="https://exoeduc.numeduc.fr">ExoEduc</a>';
      if (dest && /^https:\/\/([a-z0-9-]+\.)?numeduc\.fr\//.test(dest)) {
        var a = document.createElement("a"); a.href = dest; a.textContent = "Revenir à l’application"; a.className = "btn";
        p.prepend(a, document.createElement("br"));
      }
      zone.appendChild(p);
      document.getElementById("testeur-choix").hidden = true;
    }
    zone.focus();
  }

  // Vérifications avant envoi (le serveur vérifie de toute façon).
  function domaineOk(email, liste) {
    var d = (email.split("@")[1] || "").toLowerCase();
    return liste.split(",").some(function (m) {
      var re = new RegExp("^" + m.split("*").map(function (x) { return x.replace(/[.+?^${}()|[\]\\]/g, "\\$&"); }).join("[a-z0-9-]+") + "$");
      return re.test(d);
    });
  }
  document.querySelectorAll(".testeur-formulaire form").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      var premier = null;
      var email = form.querySelector("input[data-domaines]");
      var errEmail = email.parentNode.querySelector(".ne-form__error");
      if (email.value && !domaineOk(email.value.trim(), email.getAttribute("data-domaines"))) {
        errEmail.textContent = "Adresse non acceptée : utilisez votre adresse " + (form.querySelector("[name=profil]").value === "apf" ? "@apf.asso.fr." : "académique (@ac-….fr).");
        errEmail.hidden = false; email.setAttribute("aria-invalid", "true"); premier = premier || email;
      } else { errEmail.hidden = true; email.removeAttribute("aria-invalid"); }
      form.querySelectorAll("[data-min-un]").forEach(function (fs) {
        var err = fs.querySelector(".ne-form__error");
        if (!fs.querySelector("input:checked")) { err.textContent = "Cochez au moins une case."; err.hidden = false; premier = premier || fs.querySelector("input"); }
        else err.hidden = true;
      });
      if (premier) { e.preventDefault(); premier.focus(); }
    });
  });
})();
