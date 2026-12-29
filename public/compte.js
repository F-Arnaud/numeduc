// Pages « Créer un compte » (/inscription), « Mon compte » (/connexion, puis /mon-compte une fois connecté),
// et « Mon compte pro » (/connexion-pro). « Créer un compte établissement » : etablissement.js.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var retour = params.get("retour") || "";
  var retourOk = /^https:\/\/([a-z0-9-]+\.)?numeduc\.fr\//.test(retour);
  var versTesteur = retourOk && new URL(retour).pathname === "/testeur";
  var versEtablissement = retourOk && new URL(retour).pathname === "/compte-etablissement";
  var versCompte = retourOk && new URL(retour).pathname === "/mon-compte";
  var zone = $("compte-statut");
  function dire(etat, texte) { zone.setAttribute("data-status", etat); zone.textContent = texte; }
  function bouton(adresse, texte) { var a = document.createElement("a"); a.className = "btn"; a.href = adresse; a.textContent = texte; return a; }
  function ouvrirApplis(pro) {
    var p = document.createElement("p");
    p.append(bouton(retourOk ? retour : pro ? "/mon-compte" : "/creation-applications", versTesteur ? "Continuer mon inscription de testeur" : versEtablissement ? "Continuer le compte établissement" : versCompte ? "Ouvrir mon compte" : retourOk ? "Revenir à l’application" : pro ? "Ouvrir mon compte pro" : "Voir les applications"));
    zone.appendChild(p);
  }
  function api(chemin, methode) {
    return fetch("/api/compte" + chemin, { method: methode || "GET", credentials: "same-origin", cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
  }

  // D'une page de connexion à l'autre, on garde l'application où revenir.
  if (retourOk) document.querySelectorAll("[data-garde-retour]").forEach(function (a) {
    var u = new URL(a.href);
    u.searchParams.set("retour", retour);
    a.href = u.href;
  });

  // Anciens liens : ces deux formulaires étaient sur la page d'inscription.
  if (location.pathname === "/inscription" && /^#(connexion|etablissement)$/.test(location.hash)) {
    location.replace((location.hash === "#connexion" ? "/connexion" : "/connexion-pro") + location.search);
    return;
  }

  if ($("code-form")) connexionPro(); else if ($("compte-formulaires")) inscription(); else monCompte();

  // Page « Mon compte pro » : adresse professionnelle et code de l'établissement (src/postes.js).
  function connexionPro() {
    $("code-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var envoi = e.target.querySelector("button"), etat = $("code-etat");
      envoi.disabled = true; etat.textContent = "";
      fetch("/api/compte/activation", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: $("code-etablissement").value, adresse: $("code-adresse").value }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.message); }); })
        .then(function () {
          dire("success", "Vous êtes connecté sur cet appareil avec votre compte pro.");
          $("connexion-pro").hidden = true; ouvrirApplis(true); zone.focus();
          document.dispatchEvent(new Event("numeduc:connecte"));
        }).catch(function (x) { envoi.disabled = false; etat.textContent = x.message || "Cela n’a pas fonctionné. Réessayez."; });
    });
    api("").then(function (c) {
      if (!c.connecte) return;
      if (!c.poste) return dire("unavailable", "Vous êtes connecté avec " + c.email + ". Entrez votre code pour passer à votre compte pro.");
      dire("success", "Vous êtes déjà connecté avec votre compte pro.");
      $("connexion-pro").hidden = true;
      ouvrirApplis(true);
    }).catch(function () { /* le formulaire reste utilisable */ });
  }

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
      if ($("inscription")) dire("unavailable", "Il faut " + (versEtablissement ? "d’abord un compte NumEduc" : "un compte NumEduc gratuit") + " pour " + (versCompte ? "ouvrir cette page" : versTesteur ? "devenir testeur" : versEtablissement ? "créer un compte établissement. Utilisez votre adresse professionnelle" : "utiliser cette application") + ".");
    }
    api("").then(function (c) {
      if (!c.connecte) return;
      dire("success", "Vous êtes déjà connecté avec " + (c.poste ? "votre compte pro." : c.email + "."));
      $("compte-formulaires").hidden = true;
      ouvrirApplis(!!c.poste);
    }).catch(function () { /* le formulaire reste utilisable */ });
  }

  /** Compte personnel : le solde en haut de la page, le rappel dans la rubrique « Mes crédits ». */
  function afficherCredits(c) {
    chiffres([[solde(c), c.illimite || c.reste > 1 ? c.nom[1] + " restants" : c.nom[0] + " restant"]]);
    if (c.illimite) $("etab-chiffres").querySelector("strong").innerHTML = '<span role="img" aria-label="Illimités">∞</span>';
    $("compte-credits").hidden = !!c.illimite;
  }

  // Chiffres en haut de la page.
  function chiffres(liste) {
    $("etab-chiffres").textContent = "";
    liste.forEach(function (x) {
      var li = document.createElement("li"), fort = document.createElement("strong");
      fort.textContent = x[0]; li.append(fort, x[1]); $("etab-chiffres").append(li);
    });
    $("etab-chiffres").hidden = false;
  }
  function solde(c) { return c.illimite ? "∞" : new Intl.NumberFormat("fr-FR").format(c.reste); }
  function espace(surtitre, titre, chapeau) {
    $("compte-surtitre").textContent = surtitre || "Compte établissement";
    $("compte-titre").textContent = titre;
    $("compte-chapeau").textContent = chapeau;
    document.title = titre + " – NumEduc";
    $("etab-espace").hidden = false;
    api("/logiciel").then(function (l) {
      var fichiers = l.acces && l.disponible ? l.fichiers.filter(function (f) { return /^https:\/\//.test(f.adresse); }) : [];
      if (!fichiers.length) return;
      $("logiciel-liens").textContent = "";
      fichiers.forEach(function (f) {
        var a = bouton(f.adresse, f.format === "msi" ? "Version pour les services informatiques (.msi)" : "Télécharger le logiciel");
        if (f.format === "msi") a.className = "btn btn--ghost btn--petit";
        $("logiciel-liens").append(a, " ");
      });
      if (l.version) { var v = document.createElement("small"); v.textContent = "Version " + l.version; $("logiciel-liens").append(v); }
    }).catch(function () { /* « Bientôt disponible » reste affiché */ });
  }

  // Compte établissement : un code par utilisateur (src/postes.js).
  function postes() {
    var etat = $("postes-etat"), reglages = $("reglages-etat"), personnes = [], adresse = "";
    function demander(chemin, corps) {
      var o = { credentials: "same-origin", cache: "no-store" };
      if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
      return fetch("/api/compte/postes" + chemin, o).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.message || "Cela n’a pas fonctionné. Réessayez."); afficher(j); return j; });
      });
    }
    function signaler(refus) {
      $("postes-refus").textContent = "";
      refus.forEach(function (t) { var li = document.createElement("li"); li.textContent = t; $("postes-refus").append(li); });
      $("postes-refus").hidden = !refus.length;
    }
    function agir(chemin, corps, succes, zone) {
      zone = zone || etat;
      zone.textContent = ""; signaler([]);
      return demander(chemin, corps).then(function () { zone.textContent = succes; return true; }, function (e) { zone.textContent = e.message; return false; });
    }
    function copier(texte, succes) {
      navigator.clipboard.writeText(texte).then(function () { etat.textContent = succes; }).catch(function () { etat.textContent = "La copie n’a pas fonctionné. Recopiez le code affiché."; });
    }
    function bouton(classe, texte, nom, action) {
      var b = document.createElement("button");
      b.type = "button"; b.className = classe; b.textContent = texte; b.setAttribute("aria-label", texte + " : " + nom); b.addEventListener("click", action); return b;
    }
    var ETATS = { a_envoyer: "À envoyer", envoye: "Code envoyé", connecte: "Connecté" };
    function ligne(p, actions) {
      var tr = document.createElement("tr"), th = document.createElement("th"), code = document.createElement("td"), suivi = document.createElement("td"), fin = document.createElement("td");
      th.scope = "row"; th.textContent = p.nom || p.adresse;
      if (p.nom && p.adresse && p.nom !== p.adresse) { var m = document.createElement("span"); m.className = "etab-mail"; m.textContent = p.adresse; th.append(m); }
      code.className = "postes-code"; code.textContent = p.code;
      suivi.className = "etab-suivi etab-suivi--" + p.etat; suivi.textContent = ETATS[p.etat] || "";
      fin.className = "etab-actions"; actions.forEach(function (b) { fin.append(b, " "); });
      tr.append(th, code, suivi, fin); $("postes-liste").append(tr);
    }
    /** Dix codes par demande, l'une après l'autre (limite du serveur). */
    function envoyer(ids) {
      var partis = 0, echecs = [], noms = {};
      personnes.forEach(function (p) { noms[p.id] = p.nom || p.adresse; });
      signaler([]);
      $("postes-envoyer-tous").disabled = true;
      function suite(i) {
        if (i >= ids.length) return Promise.resolve();
        etat.textContent = "Envoi en cours…";
        return demander("/envoyer", { ids: ids.slice(i, i + 10) }).then(function (t) { partis += t.envoyes.length; echecs = echecs.concat(t.echecs); return suite(i + 10); });
      }
      return suite(0).then(function () { return ""; }, function (e) { return " " + e.message; }).then(function (arret) {
        etat.textContent = (partis ? (partis > 1 ? partis + " codes envoyés." : "Code envoyé.") : "Aucun code envoyé.") + arret;
        signaler(echecs.map(function (x) { return (noms[x.id] || "Un utilisateur") + " : " + x.message; }));
        $("postes-envoyer-tous").disabled = false;
      });
    }
    function ajouter(liste, champs) {
      etat.textContent = ""; signaler([]);
      return demander("/ajouter", { personnes: liste }).then(function (t) {
        var refus = t.refus || [], faits = liste.length - refus.length;
        etat.textContent = !faits ? "Aucun code créé." : faits > 1 ? "Les codes sont prêts : envoyez-les depuis la liste." : "Le code est prêt : envoyez-le depuis la liste.";
        signaler(refus.map(function (x) { return x.adresse + " : " + x.message; }));
        if (!refus.length) champs.forEach(function (c) { c.value = ""; });
      }, function (e) { etat.textContent = e.message; });
    }
    function afficher(t) {
      var nomCredits = t.credits ? t.credits.nom[1] : "crédits";
      personnes = t.personnes; adresse = t.adresse;
      var n = new Intl.NumberFormat("fr-FR"), a = t.abonnement, fin = a && a.jusqu.split("-").reverse().join("/");
      $("postes-abonnement").textContent = !a ? "" : a.etat === "arret" ? "Votre abonnement est terminé depuis le " + fin + ". Les ordinateurs ne créent plus rien ; vos codes, vos fiches et vos crédits sont gardés. Écrivez-nous depuis la page Contact pour le renouveler."
        : a.etat === "retard" ? "Votre abonnement s’est terminé le " + fin + ". Renouvelez-le dans les " + a.delai + " jours qui suivent cette date pour éviter l’arrêt des créations."
        : "";
      $("postes-abonnement").hidden = !$("postes-abonnement").textContent;
      $("compte-surtitre").textContent = t.nom || "Compte établissement";
      var tuiles = [[n.format(personnes.length) + " / " + n.format(t.personnes_max), personnes.length > 1 ? "personnes" : "personne"]];
      if (t.credits) tuiles.unshift([solde(t.credits), nomCredits + " restants"]);
      if (a) tuiles.push([fin, "fin de l’année payée"]);
      chiffres(tuiles);
      $("postes-recharges").textContent = "";
      t.recharges.forEach(function (r) {
        var li = document.createElement("li"); li.textContent = n.format(r.credits) + " " + nomCredits + " : " + r.prix.toLocaleString("fr-FR", { minimumFractionDigits: r.prix % 1 ? 2 : 0 }) + " €"; $("postes-recharges").append(li);
      });
      $("postes-directeur-oubli").hidden = !t.directeur;
      if (document.activeElement !== $("postes-nom")) $("postes-nom").value = t.nom;
      $("postes-resultat").hidden = !personnes.length;
      $("postes-copier").hidden = personnes.length < 2;
      $("postes-legende").textContent = personnes.length + (personnes.length > 1 ? " codes" : " code");
      $("postes-liste").textContent = "";
      personnes.forEach(function (p) {
        var qui = p.nom || p.adresse, actions = [];
        if (p.adresse) actions.push(bouton("btn btn--petit" + (p.etat === "a_envoyer" ? "" : " btn--ghost"), p.etat === "a_envoyer" ? "Envoyer par email" : "Renvoyer", qui, function (e) { e.currentTarget.disabled = true; envoyer([p.id]); }));
        ligne(p, actions.concat([
          bouton("btn btn--ghost btn--petit", "Copier", qui, function () {
            copier("Bonjour,\n\nVoici votre code NumEduc : " + p.code + "\n\nTapez ce code et " + (p.adresse ? "votre adresse " + p.adresse : adresse) + ", une seule fois par appareil :\n- dans le logiciel NumEduc ;\n- pour les applications web, sur https://numeduc.fr/connexion-pro\n\nCe code est personnel.", "Message pour " + qui + " copié : collez-le dans un mail.");
          }),
          bouton("admin-suppr", "Retirer", qui, function () {
            if (confirm("Retirer le code de " + qui + " ? Ses ordinateurs ne pourront plus utiliser vos " + nomCredits + ".")) agir("/retirer", { id: p.id }, "Le code de " + qui + " est retiré. Effet en une minute environ.");
          })]));
      });
      $("postes-envoyer-tous").hidden = !personnes.some(aEnvoyer);
      $("postes").hidden = $("etab-reglages").hidden = $("recharges-ecrire").hidden = false;
    }
    function aEnvoyer(p) { return !!p.adresse && p.etat === "a_envoyer"; }
    $("postes-envoyer-tous").addEventListener("click", function () { envoyer(personnes.filter(aEnvoyer).map(function (p) { return p.id; })); });
    $("postes-ajouter").addEventListener("submit", function (e) {
      e.preventDefault();
      var nom = $("postes-un-nom"), une = $("postes-une-adresse");
      ajouter([{ adresse: une.value.trim(), nom: nom.value.trim() }], [nom, une]);
    });
    $("postes-plusieurs").addEventListener("submit", function (e) {
      e.preventDefault();
      var liste = [], sans = [];
      $("postes-lignes").value.split("\n").map(function (l) { return l.trim(); }).filter(Boolean).forEach(function (l) {
        var m = /[^\s<>;,"()]+@[^\s<>;,"()]+/.exec(l);
        if (!m) return sans.push(l);
        liste.push({ adresse: m[0], nom: l.replace(m[0], " ").replace(/[<>;,"()\t]+/g, " ").replace(/\s+/g, " ").trim() });
      });
      if (sans.length) { etat.textContent = "Il manque l’adresse email sur ces lignes :"; signaler(sans); return; }
      if (liste.length > 50) { etat.textContent = "50 utilisateurs à la fois au plus : envoyez cette liste en plusieurs fois."; return; }
      ajouter(liste, [$("postes-lignes")]);
    });
    $("postes-copier").addEventListener("click", function () {
      copier(personnes.map(function (p) { return (p.nom || p.adresse) + "\t" + p.code; }).join("\n"), "Liste copiée : collez-la dans un mail ou un tableau.");
    });
    $("postes-directeur-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var champ = $("postes-directeur"), choisi = champ.value.trim();
      if (choisi.length < 6) { reglages.textContent = "Le code directeur doit avoir au moins 6 caractères."; return; }
      agir("/directeur", { code: choisi }, "Code directeur enregistré. Il marche dans une minute environ.", reglages).then(function (ok) { if (ok) champ.value = ""; });
    });
    $("postes-nom-form").addEventListener("submit", function (e) {
      e.preventDefault();
      agir("/nom", { nom: $("postes-nom").value.trim() }, "Nom enregistré. Il s’affiche dans le logiciel en une minute environ.", reglages);
    });
    demander("").catch(function () { dire("unavailable", "Les codes de l’établissement n’ont pas pu être affichés. Rechargez la page."); });
  }

  /** Applications encore réservées (acces-testeurs.js, fluxeduc/acces.js) : le directeur entre dans ExoEduc, et dans FluxEduc avec un code. */
  function reserver(directeur) {
    $("acces-fluxeduc").textContent = directeur ? "En test, avec un code personnel" : "Réservée aux testeurs";
    if (!directeur) { $("acces-exoeduc").textContent = "Réservée aux testeurs"; $("acces-exoeduc").hidden = false; }
  }

  function monCompte() {
    function absent() { $("compte-detail").hidden = true; $("compte-absent").hidden = false; }
    // Après la connexion, la personne retrouve la rubrique demandée (« Renoncer au contrat ici », facture…).
    // Le lien reçu par mail ne garde pas la fin de l'adresse : elle est notée ici, et relue par rubriques.js.
    $("compte-absent").querySelector(".btn").addEventListener("click", function (e) {
      if (!location.hash) return;
      e.currentTarget.href = "/connexion?retour=" + encodeURIComponent(location.origin + "/mon-compte");
      try { localStorage.setItem("numeduc-rubrique", Date.now() + location.hash); } catch (x) { /* stockage indisponible */ }
    });
    function partir() { absent(); document.dispatchEvent(new Event("numeduc:deconnecte")); }
    api("").then(function (c) {
      if (!c.connecte) return absent();
      // Enseignant connecté avec le code de son établissement : le compte n'est pas le sien, il ne peut ni le voir ni le supprimer.
      if (c.poste) {
        document.querySelectorAll("[data-titulaire]").forEach(function (z) { z.hidden = true; });
        $("compte-nom").textContent = c.poste.nom;
        $("compte-acces").textContent = "Code de l’établissement" + (c.poste.etablissement ? " (" + c.poste.etablissement + ")" : "") + (c.poste.arret ? " : abonnement terminé, prévenez votre directeur" : "");
        espace(c.poste.etablissement, "Mon compte pro", c.poste.nom);
        if (c.credits) chiffres([[solde(c.credits), c.credits.nom[1] + " restants dans l’établissement"]]);
        $("compte-detail").hidden = false;
        return;
      }
      $("compte-nom").textContent = (c.prenom + " " + c.nom).trim();
      $("compte-email").textContent = c.email;
      $("compte-acces").textContent = c.testeur ? "Toutes les applications, y compris celles en développement (testeur)" : c.formation ? "Toutes les applications web" : "Applications ouvertes";
      if (c.formation) $("compte-acces").textContent += ", crédits illimités" + (c.formation.jusqu ? " jusqu’au " + c.formation.jusqu.split("-").reverse().join("/") : "") + " (formation)";
      $("compte-chapeau").textContent = $("compte-nom").textContent;
      if (!c.testeur && !c.formation) reserver(c.etablissement);
      if (c.etablissement) { espace("", "Mon établissement", $("compte-nom").textContent); postes(); }
      else {
        if (c.credits) afficherCredits(c.credits);
        document.dispatchEvent(new Event("numeduc:titulaire")); // demande de compte établissement : ouverture.js
      }
      $("compte-detail").hidden = false;
    }).catch(function () { dire("unavailable", "Votre compte n’a pas pu être affiché. Rechargez la page."); });
    // Relecture régulière faite par nav.js : le solde suit celui du menu.
    document.addEventListener("numeduc:compte", function (e) {
      var c = e.detail;
      if (!c || !c.connecte || !c.credits) return;
      if (!c.poste && !c.etablissement) return afficherCredits(c.credits);
      var premier = $("etab-chiffres").querySelector("strong");
      if (premier) premier.textContent = solde(c.credits);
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
