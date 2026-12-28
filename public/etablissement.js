// Page « Créer un compte établissement » (/compte-etablissement) : l'offre selon le nombre de personnes, puis la demande.
// Les formules, les crédits et les prix viennent du serveur (GET /api/offres) : aucun montant n'est écrit ici.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var n = new Intl.NumberFormat("fr-FR"), offres = [], choix = null, credits = "crédits";
  var voulu = Number(new URLSearchParams(location.search).get("personnes")) || 0;

  function lire(chemin, corps) {
    var o = { credentials: "same-origin" };
    if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
    return fetch(chemin, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.message || "Cela n’a pas fonctionné. Réessayez."); e.statut = r.status; e.code = j.erreur; throw e; }
        return j;
      });
    });
  }
  function el(nom, classe, texte) { var x = document.createElement(nom); if (classe) x.className = classe; if (texte) x.textContent = texte; return x; }
  function euros(v) { return v.toLocaleString("fr-FR", { minimumFractionDigits: v % 1 ? 2 : 0 }) + " €"; }
  function ecrire(attribut, texte) { document.querySelectorAll("[" + attribut + "]").forEach(function (x) { x.textContent = texte; }); }
  function montrer(id) { ["etab-visiteur", "etab-form", "etab-actif"].forEach(function (i) { $(i).hidden = i !== id; }); }

  function choisir(o) {
    choix = o;
    ecrire("data-personnes", n.format(o.personnes));
    ecrire("data-credits", n.format(o.credits));
    $("etab-prix-ligne").hidden = !o.prix;
    if (o.prix) $("etab-prix").textContent = euros(o.prix) + " par an";
    // Le choix est gardé quand la personne passe par la création de son compte.
    var retour = "?retour=" + encodeURIComponent("https://numeduc.fr/compte-etablissement?personnes=" + o.personnes);
    $("etab-inscription").href = "/inscription" + retour;
    $("etab-connexion").href = "/connexion" + retour;
  }

  function afficherOffres(r) {
    offres = r.offres;
    if (r.nom_credits) { credits = r.nom_credits[1]; ecrire("data-nom-credits", credits); }
    var c = r.creations || {}, base = c.texteduc;
    if (base) {
      $("etab-cout-base").textContent = "1 création = " + base + " " + r.nom_credits[base > 1 ? 1 : 0];
      $("etab-cout-flux").hidden = !c.fluxeduc || c.fluxeduc === base;
      $("etab-cout-flux-n").textContent = c.fluxeduc;
    }
    offres.forEach(function (o, i) {
      var carte = el("label", "etab-formule"), radio = el("input"), nom = el("span"), dotation = el("span");
      radio.type = "radio"; radio.name = "formule"; radio.value = o.personnes;
      nom.append("Jusqu’à ", el("strong", "etab-formule__n", n.format(o.personnes)), " personnes");
      dotation.append(el("strong", "", n.format(o.credits)), " " + credits + " pour l’année");
      carte.append(radio, nom, dotation);
      if (o.prix) carte.append(el("strong", "etab-formule__prix", euros(o.prix) + " par an"));
      radio.addEventListener("change", function () { choisir(o); });
      $("etab-formules").append(carte);
    });
    retenir(voulu);
  }
  /** Coche la formule demandée, sinon la deuxième (la première s'il n'y en a qu'une). */
  function retenir(personnes) {
    var o = offres.find(function (x) { return x.personnes === personnes; }) || offres[1] || offres[0];
    document.querySelector('[name="formule"][value="' + o.personnes + '"]').checked = true;
    choisir(o);
  }

  function afficherDemande(d, vientDEnvoyer) {
    var statut = $("etab-statut");
    if (d.etat === "actif") return montrer("etab-actif");
    montrer("etab-form");
    if (d.etat !== "attente") return;
    if (d.personnes && !voulu) retenir(d.personnes);
    if (d.nom) $("etab-nom").value = d.nom;
    $("etab-envoyer").textContent = "Modifier ma demande";
    statut.setAttribute("data-status", "success");
    statut.textContent = (vientDEnvoyer ? "Votre demande est enregistrée" : "Votre demande est en attente") + (d.nom ? " pour " + d.nom : "") + (d.personnes ? ", jusqu’à " + n.format(d.personnes) + " personnes" : "") +
      ". Retrouvez-la dans « Mon compte », avec les informations sur le paiement.";
    if (vientDEnvoyer) statut.focus();
  }

  $("etab-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var bouton = $("etab-envoyer"), erreur = $("etab-erreur");
    bouton.disabled = true; erreur.textContent = "";
    var demande = { nom: $("etab-nom").value.trim(), personnes: choix.personnes };
    lire("/api/compte/etablissement", demande).then(function (d) {
      afficherDemande({ etat: d.etat || "attente", nom: d.nom || demande.nom, personnes: d.personnes || demande.personnes }, true);
    }).catch(function (x) {
      if (x.statut === 401) montrer("etab-visiteur"); else if (x.code === "deja_actif") montrer("etab-actif"); else erreur.textContent = x.message;
    }).then(function () { bouton.disabled = false; });
  });

  // Un enseignant connecté avec le code de son établissement ne voit pas l'offre : elle s'adresse à son directeur.
  Promise.all([lire("/api/offres"), lire("/api/compte").catch(function () { return {}; })]).then(function (lus) {
    var r = lus[0], c = lus[1];
    if (c.poste) { $("etab-collegue").hidden = false; return; }
    if (!r.offres || !r.offres.length) throw new Error();
    afficherOffres(r);
    $("etab-offre").hidden = false;
    if (!c.connecte) return montrer("etab-visiteur");
    $("etab-adresse").textContent = c.email;
    return lire("/api/compte/etablissement").then(function (d) { afficherDemande(d); }).catch(function () { montrer("etab-visiteur"); });
  }).catch(function () { $("etab-panne").hidden = false; });
})();
