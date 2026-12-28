// Pages « Créer mon compte » (/inscription) et « Mon compte » (/mon-compte).
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var retour = params.get("retour") || "";
  var retourOk = /^https:\/\/([a-z0-9-]+\.)?numeduc\.fr\//.test(retour);
  var versTesteur = retourOk && new URL(retour).pathname === "/testeur";
  var zone = $("compte-statut");
  function dire(etat, texte) { zone.setAttribute("data-status", etat); zone.textContent = texte; }
  function bouton(adresse, texte) { var a = document.createElement("a"); a.className = "btn"; a.href = adresse; a.textContent = texte; return a; }
  function ouvrirApplis() {
    var p = document.createElement("p");
    p.append(bouton(retourOk ? retour : "/creation-applications", versTesteur ? "Continuer mon inscription de testeur" : retourOk ? "Revenir à l’application" : "Voir les applications"));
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
      jetable: ["error", "Cette adresse est une adresse temporaire : elle ne permet pas d’ouvrir un compte. Utilisez votre adresse habituelle, personnelle ou professionnelle. Si c’est une erreur, écrivez-nous depuis la page Contact."],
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
      dire("unavailable", "Il faut un compte NumEduc gratuit pour " + (versTesteur ? "devenir testeur" : "utiliser cette application") + ". Créez-le ci-dessous ou, si vous en avez déjà un, demandez un lien de connexion.");
    }
    api("").then(function (c) {
      if (!c.connecte) return;
      dire("success", "Vous êtes déjà connecté avec " + c.email + ".");
      $("compte-formulaires").hidden = true;
      ouvrirApplis();
    }).catch(function () { /* le formulaire reste utilisable */ });
  }

  function afficherCredits(c) {
    $("credits-titre").textContent = "Mes " + c.nom[1];
    if (c.illimite) { $("credits-total").innerHTML = '<span role="img" aria-label="Illimités">∞</span>'; $("credits-total").append(" " + c.nom[1]); }
    else $("credits-total").textContent = c.reste + " " + c.nom[c.reste > 1 ? 1 : 0];
    $("credits-plus").hidden = !!c.illimite;
    $("compte-credits").hidden = false;
  }

  // Achat de crédits par carte (src/achats-stripe.js) : rien ne s'affiche tant que la vente est fermée.
  // « ?appli » : page ouverte depuis l'application Android, où les crédits s'achètent avec Google Play seulement.
  function achats(illimite) {
    var retour = params.get("achat"), session = params.get("session");
    if (retour) history.replaceState(null, "", location.pathname);
    if (retour === "annule") { dire("unavailable", "Le paiement a été abandonné. Rien n’a été débité."); zone.focus(); }
    if (retour === "fait") {
      envoyer("/achats/carte/retour", { session: session }).then(function (r) {
        if (!r.credits) return dire("unavailable", "Votre paiement est en cours de vérification. Vos crédits arriveront ici dès qu’il sera confirmé.");
        dire("success", "Merci ! Votre paiement est confirmé : " + r.credits + " crédits ont été ajoutés à votre compte.");
        return api("").then(function (c) { if (c.credits) afficherCredits(c.credits); });
      }).catch(function () { dire("unavailable", "Si vous avez payé, vos crédits arriveront dans quelques minutes. Rechargez la page pour voir votre solde."); })
        .then(function () { zone.focus(); });
    }
    if (illimite || params.has("appli")) return;
    api("/achats/carte").then(function (a) {
      if (!a.ouvert) return;
      $("achat-titre").textContent = "Acheter des " + a.nom[1];
      $("achat-essai").hidden = !a.essai;
      a.packs.forEach(function (p) {
        var li = document.createElement("li"), titre = document.createElement("strong"), unite = document.createElement("span"), b = document.createElement("button");
        var prix = euros(p.centimes);
        titre.textContent = p.credits + " " + a.nom[1];
        unite.textContent = "soit " + (p.centimes / p.credits).toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " centimes le " + a.nom[0];
        b.type = "button"; b.className = "btn"; b.textContent = "Payer " + prix;
        b.setAttribute("aria-label", "Payer " + prix + " pour " + titre.textContent);
        b.addEventListener("click", function () { payer(p.id); });
        li.append(titre, unite, b);
        $("achat-packs").appendChild(li);
      });
      $("compte-achat").hidden = false;
    }).catch(function () { /* le reste de la page reste utilisable */ });
  }
  function euros(centimes) { return (centimes / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }); }
  function envoyer(chemin, corps) {
    return fetch("/api/compte" + chemin, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.message || "Le paiement n’a pas pu s’ouvrir. Réessayez."); return d; }); });
  }
  function payer(pack) {
    var boutons = $("achat-packs").querySelectorAll("button");
    function bloquer(oui) { boutons.forEach(function (b) { b.disabled = oui; }); }
    bloquer(true);
    envoyer("/achats/carte", { pack: pack }).then(function (r) { location.assign(r.url); })
      .catch(function (e) { bloquer(false); dire("error", e.message); zone.focus(); });
  }
  // Retour en arrière depuis la page de paiement : la page gardée en mémoire a encore ses boutons bloqués.
  window.addEventListener("pageshow", function (e) {
    if (e.persisted && $("achat-packs")) $("achat-packs").querySelectorAll("button").forEach(function (b) { b.disabled = false; });
  });

  // Compte établissement : un code par collègue (src/postes.js).
  function postes() {
    var etat = $("postes-etat"), personnes = [];
    function demander(chemin, corps) {
      var o = { credentials: "same-origin", cache: "no-store" };
      if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
      return fetch("/api/compte/postes" + chemin, o).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.message || "Cela n’a pas fonctionné. Réessayez."); afficher(j); });
      });
    }
    function agir(chemin, corps, succes) {
      etat.textContent = "";
      return demander(chemin, corps).then(function () { etat.textContent = succes; return true; }, function (e) { etat.textContent = e.message; return false; });
    }
    function copier(texte, succes) {
      navigator.clipboard.writeText(texte).then(function () { etat.textContent = succes; }).catch(function () { etat.textContent = "La copie n’a pas fonctionné. Recopiez le code affiché."; });
    }
    function bouton(classe, texte, nom, action) {
      var b = document.createElement("button");
      b.type = "button"; b.className = classe; b.textContent = texte; b.setAttribute("aria-label", texte + " : " + nom); b.addEventListener("click", action); return b;
    }
    function ligne(nom, code, credits, actions) {
      var tr = document.createElement("tr"), th = document.createElement("th"), fin = document.createElement("td");
      th.scope = "row"; th.textContent = nom; tr.append(th);
      [code, credits].forEach(function (v, i) { var td = document.createElement("td"); td.textContent = v; if (!i) td.className = "postes-code"; tr.append(td); });
      actions.forEach(function (b) { fin.append(b, " "); }); tr.append(fin); $("postes-liste").append(tr);
    }
    function afficher(t) {
      var nomCredits = t.credits ? t.credits.nom[1] : "crédits";
      personnes = t.personnes;
      var n = new Intl.NumberFormat("fr-FR"), a = t.abonnement, fin = a && a.jusqu.split("-").reverse().join("/");
      $("postes-abonnement").textContent = !a ? "" : a.etat === "arret" ? "Votre abonnement est terminé depuis le " + fin + ". Les ordinateurs ne créent plus rien ; vos codes, vos fiches et vos crédits sont gardés. Écrivez-nous depuis la page Contact pour le renouveler."
        : a.etat === "retard" ? "Votre abonnement s’est terminé le " + fin + ". Renouvelez-le dans les " + a.delai + " jours qui suivent cette date pour éviter l’arrêt des créations."
        : "Abonnement jusqu’à " + t.personnes_max + " personnes, payé jusqu’au " + fin + ".";
      $("postes-recharges").textContent = "";
      t.recharges.forEach(function (r) {
        var li = document.createElement("li"); li.textContent = n.format(r.credits) + " " + nomCredits + " : " + r.prix.toLocaleString("fr-FR", { minimumFractionDigits: r.prix % 1 ? 2 : 0 }) + " €"; $("postes-recharges").append(li);
      });
      $("postes-directeur-oubli").hidden = !t.directeur;
      if (document.activeElement !== $("postes-nom")) $("postes-nom").value = t.nom;
      $("postes-resultat").hidden = !personnes.length && !t.retires;
      $("postes-copier").hidden = personnes.length < 2;
      $("postes-legende").textContent = personnes.length + (personnes.length > 1 ? " codes" : " code");
      $("postes-h-credits").textContent = nomCredits.charAt(0).toUpperCase() + nomCredits.slice(1) + " utilisés ce mois-ci";
      $("postes-liste").textContent = "";
      personnes.forEach(function (p) {
        ligne(p.nom, p.code, p.relie ? p.mois.credits : "Pas encore relié", [
          bouton("btn btn--ghost btn--petit", "Copier", p.nom, function () {
            copier("Bonjour,\n\nVoici votre code pour le logiciel NumEduc : " + p.code + "\n\nOuvrez le logiciel et tapez-le une seule fois. Il est personnel.", "Message pour " + p.nom + " copié : collez-le dans un mail.");
          }),
          bouton("admin-suppr", "Retirer", p.nom, function () {
            if (confirm("Retirer le code de " + p.nom + " ? Ses ordinateurs ne pourront plus utiliser vos " + nomCredits + ".")) agir("/retirer", { id: p.id }, "Le code de " + p.nom + " est retiré. Effet en une minute environ.");
          })]);
      });
      if (t.retires) ligne("Codes retirés", "–", t.retires.credits, []);
      $("postes").hidden = false;
    }
    $("postes-ajouter").addEventListener("submit", function (e) {
      e.preventDefault();
      var noms = $("postes-noms").value.split("\n").map(function (n) { return n.trim(); }).filter(Boolean);
      if (!noms.length) return;
      agir("/ajouter", { noms: noms }, noms.length > 1 ? "Les codes sont prêts." : "Le code est prêt.").then(function (ok) { if (ok) $("postes-noms").value = ""; });
    });
    $("postes-copier").addEventListener("click", function () {
      copier(personnes.map(function (p) { return p.nom + "\t" + p.code; }).join("\n"), "Liste copiée : collez-la dans un mail ou un tableau.");
    });
    $("postes-directeur-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var champ = $("postes-directeur"), choisi = champ.value.trim();
      if (choisi.length < 6) { etat.textContent = "Le code directeur doit avoir au moins 6 caractères."; return; }
      agir("/directeur", { code: choisi }, "Code directeur enregistré. Il marche dans une minute environ.").then(function (ok) { if (ok) champ.value = ""; });
    });
    $("postes-nom-form").addEventListener("submit", function (e) {
      e.preventDefault();
      agir("/nom", { nom: $("postes-nom").value.trim() }, "Nom enregistré. Il s’affiche dans le logiciel en une minute environ.");
    });
    demander("").catch(function () { dire("unavailable", "Les codes de l’établissement n’ont pas pu être affichés. Rechargez la page."); });
  }

  function monCompte() {
    function absent() { $("compte-detail").hidden = true; $("compte-absent").hidden = false; }
    function partir() { absent(); document.dispatchEvent(new Event("numeduc:deconnecte")); }
    api("").then(function (c) {
      if (!c.connecte) return absent();
      $("compte-nom").textContent = (c.prenom + " " + c.nom).trim();
      $("compte-email").textContent = c.email;
      $("compte-acces").textContent = c.testeur ? "Toutes les applications, y compris celles en développement (testeur)" : c.formation ? "Toutes les applications web" : "Applications ouvertes";
      if (c.formation) $("compte-acces").textContent += ", crédits illimités" + (c.formation.jusqu ? " jusqu’au " + c.formation.jusqu.split("-").reverse().join("/") : "") + " (formation)";
      if (c.credits) afficherCredits(c.credits);
      if (c.etablissement) postes();
      $("compte-detail").hidden = false;
      achats(!!(c.credits && c.credits.illimite));
    }).catch(function () { dire("unavailable", "Votre compte n’a pas pu être affiché. Rechargez la page."); });
    // Relecture régulière faite par nav.js : le solde suit celui du menu.
    document.addEventListener("numeduc:compte", function (e) {
      if (e.detail && e.detail.connecte && e.detail.credits) afficherCredits(e.detail.credits);
    });
    $("compte-deconnexion").addEventListener("click", function () {
      api("/deconnexion", "POST").then(function () { partir(); dire("success", "Vous êtes déconnecté de cet appareil."); zone.focus(); })
        .catch(function () { dire("error", "La déconnexion a échoué. Réessayez."); });
    });
    $("compte-supprimer").addEventListener("click", function () { $("compte-suppression").hidden = false; $("compte-supprimer-non").focus(); });
    $("compte-supprimer-non").addEventListener("click", function () { $("compte-suppression").hidden = true; $("compte-supprimer").focus(); });
    $("compte-supprimer-oui").addEventListener("click", function () {
      api("/supprimer", "POST").then(function () { partir(); dire("success", "Votre compte est supprimé."); zone.focus(); })
        .catch(function () { dire("error", "La suppression a échoué. Réessayez ou écrivez-nous depuis la page Contact."); });
    });
  }
})();
