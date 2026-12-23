// Pages « Créer mon compte » (/inscription) et « Mon compte » (/mon-compte).
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var retour = params.get("retour") || "";
  var retourOk = /^https:\/\/([a-z0-9-]+\.)?numeduc\.fr\//.test(retour);
  var zone = $("compte-statut");
  function dire(etat, texte) { zone.setAttribute("data-status", etat); zone.textContent = texte; }
  function bouton(adresse, texte) { var a = document.createElement("a"); a.className = "btn"; a.href = adresse; a.textContent = texte; return a; }
  function ouvrirApplis() {
    var p = document.createElement("p");
    p.append(bouton(retourOk ? retour : "/creation-applications", retourOk ? "Revenir à l’application" : "Voir les applications"));
    zone.appendChild(p);
  }
  function api(chemin, methode) {
    return fetch("/api/compte" + chemin, { method: methode || "GET", credentials: "same-origin", cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
  }

  if ($("compte-formulaires")) inscription(); else monCompte();

  function inscription() {
    document.querySelectorAll("input[name=retour]").forEach(function (i) { i.value = retour; });
    var statut = params.get("statut"), t = params.get("confirmer");
    var messages = {
      envoye: ["success", "C’est presque fini : regardez vos mails. Un lien a été envoyé à " + (params.get("a") || "votre adresse") + " si elle est correcte et, pour une connexion, si elle a déjà un compte. Ouvrez-le pour vous connecter (pensez à regarder dans les indésirables)."],
      confirme: ["success", "Votre compte est actif : vous êtes connecté sur cet appareil."],
      erreur: ["error", "Le formulaire est incomplet. Vérifiez les champs et renvoyez-le."],
      rapide: ["unavailable", "Le formulaire est parti trop vite. Attendez quelques secondes puis renvoyez-le."],
      expire: ["unavailable", "La page était ouverte depuis trop longtemps. Renvoyez le formulaire."],
      trop: ["unavailable", "Trop de demandes depuis cette connexion. Réessayez dans une heure."],
      lien: ["error", "Ce lien n’est plus valable (il dure 48 heures et ne sert qu’une fois). Demandez-en un nouveau ci-dessous."],
      indisponible: ["unavailable", "L’envoi du mail a échoué. Réessayez un peu plus tard ou écrivez-nous depuis la page Contact."]
    };
    if (t) {
      $("compte-confirmer").querySelector("input[name=t]").value = t;
      $("compte-confirmer").hidden = false;
      $("compte-formulaires").hidden = true;
      return;
    }
    if (messages[statut]) {
      dire(messages[statut][0], messages[statut][1]);
      if (statut === "confirme") { $("compte-formulaires").hidden = true; ouvrirApplis(); }
      zone.focus();
      if (statut === "confirme" || statut === "envoye") return;
    } else if (retourOk) {
      dire("unavailable", "Il faut un compte NumEduc gratuit pour utiliser cette application. Créez-le ci-dessous ou, si vous en avez déjà un, demandez un lien de connexion.");
    }
    api("").then(function (c) {
      if (!c.connecte) return;
      dire("success", "Vous êtes déjà connecté avec " + c.email + ".");
      $("compte-formulaires").hidden = true;
      ouvrirApplis();
    }).catch(function () { /* le formulaire reste utilisable */ });
  }

  function afficherCredits(c) {
    var nom = function (n) { return n + " " + c.nom[n > 1 ? 1 : 0]; };
    var applis = { texteduc: "TextEduc", pictoeduc: "PictoEduc", exoeduc: "ExoEduc", fluxeduc: "FluxEduc" };
    $("credits-titre").textContent = "Mes " + c.nom[1];
    $("credits-usage").textContent = "Ce mois-ci : " + nom(c.utilises) + " pour " + c.generations + (c.generations > 1 ? " générations" : " génération") + ". Il vous reste " + nom(c.reste) + ".";
    $("credits-detail").textContent = "Vous recevez " + nom(c.par_mois) + " gratuitement le 1er de chaque mois." +
      (c.offerts ? " S’y ajoutent " + nom(c.offerts) + " en cadeau, sans date limite." : "") +
      (c.bloque ? "" : " Pour l’instant, c’est un simple compteur : vous pouvez continuer même à zéro.");
    $("credits-prix").textContent = "Une génération coûte : " + Object.keys(applis).map(function (a) { return applis[a] + " " + c.prix[a]; }).join(", ") + ". Une génération qui échoue ne coûte rien.";
    $("compte-credits").hidden = false;
  }

  function monCompte() {
    function absent() { $("compte-detail").hidden = true; $("compte-absent").hidden = false; }
    api("").then(function (c) {
      if (!c.connecte) return absent();
      $("compte-nom").textContent = (c.prenom + " " + c.nom).trim();
      $("compte-email").textContent = c.email;
      $("compte-acces").textContent = c.testeur ? "Toutes les applications, y compris celles en développement (testeur)" : "Applications ouvertes";
      if (c.credits) afficherCredits(c.credits);
      $("compte-detail").hidden = false;
    }).catch(function () { dire("unavailable", "Votre compte n’a pas pu être affiché. Rechargez la page."); });
    $("compte-deconnexion").addEventListener("click", function () {
      api("/deconnexion", "POST").then(function () { absent(); dire("success", "Vous êtes déconnecté de cet appareil."); zone.focus(); })
        .catch(function () { dire("error", "La déconnexion a échoué. Réessayez."); });
    });
    $("compte-supprimer").addEventListener("click", function () { $("compte-suppression").hidden = false; $("compte-supprimer-non").focus(); });
    $("compte-supprimer-non").addEventListener("click", function () { $("compte-suppression").hidden = true; $("compte-supprimer").focus(); });
    $("compte-supprimer-oui").addEventListener("click", function () {
      api("/supprimer", "POST").then(function () { absent(); dire("success", "Votre compte et ses données sont supprimés."); zone.focus(); })
        .catch(function () { dire("error", "La suppression a échoué. Réessayez ou écrivez-nous depuis la page Contact."); });
    });
  }
})();
