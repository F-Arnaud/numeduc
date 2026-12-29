// Mon compte : acheter des crédits par carte, télécharger ses factures, renoncer à un achat (src/achats-stripe.js).
// L'achat ne s'affiche pas tant que la vente est fermée.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search), form = $("achat-form"), zone = $("compte-statut"), etat = null, choisi = null;
  // « ?appli » : page ouverte depuis l'application Android, où les crédits s'achètent avec Google Play seulement. Gardé pour toute la visite.
  var depuisAppli = params.has("appli");
  try { if (depuisAppli) sessionStorage.setItem("numeduc-appli", "1"); else depuisAppli = sessionStorage.getItem("numeduc-appli") === "1"; } catch (e) { /* stockage indisponible */ }

  function euros(centimes) { return (centimes / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }); }
  function jour(ts) { return new Date(ts).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }); }
  function dire(type, texte) { zone.setAttribute("data-status", type); zone.textContent = texte; zone.focus(); }
  function api(chemin, corps) {
    var o = { credentials: "same-origin", cache: "no-store" };
    if (corps) { o.method = "POST"; o.headers = { "Content-Type": "application/json" }; o.body = JSON.stringify(corps); }
    return fetch("/api/compte" + chemin, o).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.message || "Cela n’a pas fonctionné. Réessayez."); e.statut = r.status; e.champ = d.champ; throw e; }
        return d;
      });
    });
  }
  function lienFacture(numero, texte) {
    var a = document.createElement("a");
    a.className = "btn btn--ghost"; a.href = "/api/compte/achats/carte/facture?numero=" + encodeURIComponent(numero); a.textContent = texte;
    return a;
  }
  function relire() {
    api("").then(function (c) { document.dispatchEvent(new CustomEvent("numeduc:compte", { detail: c })); }).catch(function () { /* le solde se relit tout seul */ });
    return charger();
  }

  /* ---------- Retour de la page de paiement ---------- */
  var retour = params.get("achat"), session = params.get("session");
  if (retour) history.replaceState(null, "", location.pathname);
  if (retour === "annule") dire("unavailable", "Le paiement a été abandonné. Rien n’a été débité.");
  if (retour === "fait") {
    api("/achats/carte/retour", { session: session }).then(function (r) {
      if (r.attente) return dire("success", "Votre virement est reçu et votre facture est prête, plus bas sur cette page. NumEduc ouvre votre compte très bientôt et vous prévient par mail.");
      if (r.virement) { dire("success", "Votre demande est enregistrée. Il vous reste à faire le virement : l’IBAN et la référence à recopier sont plus bas sur cette page."); return relire(); }
      if (!r.credits) return dire("unavailable", "Votre paiement est en cours de vérification. Vos crédits et votre facture arriveront ici dès qu’il sera confirmé.");
      dire("success", "Merci ! Votre paiement est accepté : " + (r.annee ? "votre compte établissement est ouvert pour un an, avec " + r.credits + " crédits." : r.credits + " crédits ont été ajoutés à votre compte."));
      if (r.facture) { var p = document.createElement("p"), a = lienFacture(r.facture, "Télécharger ma facture (PDF)"); a.className = "btn"; p.append(a); zone.append(p); }
      if (r.annee) { var q = document.createElement("p"), suite = document.createElement("a"); suite.className = "btn"; suite.href = "/mon-compte"; suite.textContent = "Gérer mon établissement"; q.append(suite); zone.append(q); }
      return relire();
    }).catch(function () { dire("unavailable", "Si vous avez payé, vos crédits et votre facture arriveront dans quelques minutes. Rechargez la page pour les voir."); });
  }

  /* ---------- Formulaire d'achat ---------- */
  // Seul le compte de l'établissement, celui du directeur, achète pour l'établissement. Le serveur applique la même règle.
  function type() { return etat.etablissement ? "etablissement" : "particulier"; }
  function adapter() {
    var pro = type() === "etablissement";
    form.querySelectorAll("[data-pour]").forEach(function (b) {
      b.hidden = b.getAttribute("data-pour") !== type();
      b.querySelectorAll("input").forEach(function (i) { i.disabled = b.hidden; });
    });
    form.querySelectorAll("[data-etoile]").forEach(function (e) { e.hidden = !pro; });
    form.querySelectorAll("input[type=text]").forEach(function (i) {
      if (i.hasAttribute("data-requis")) i.setAttribute("aria-required", String(pro || i.id === "achat-nom-perso"));
    });
  }
  function montrerPrix() {
    var p = etat.produits.find(function (x) { return x.id === form.elements.produit.value; });
    $("achat-payer").textContent = (p ? "Payer " + euros(p.centimes) : "Payer") + (etat.etablissement ? " par carte" : "");
  }
  function afficherVente(d) {
    $("achat-titre").textContent = !d.etablissement ? "Acheter des " + d.nom[1] : d.actif ? "Recharger ou renouveler" : "Ouvrir mon compte établissement";
    $("achat-essai").hidden = !d.essai;
    $("achat-produits").textContent = "";
    d.produits.forEach(function (p, i) {
      if (p.genre && (!i || d.produits[i - 1].genre !== p.genre)) {
        var groupe = document.createElement("p");
        groupe.className = "achat-groupe"; groupe.textContent = p.genre === "recharge" ? "Recharger des " + d.nom[1] : d.actif ? "Renouveler pour un an, ou changer de formule" : "Ouvrir le compte pour un an";
        $("achat-produits").append(groupe);
      }
      var label = document.createElement("label"), radio = document.createElement("input"), texte = document.createElement("span"), titre = document.createElement("strong"), detail = document.createElement("span");
      label.className = "achat-pack";
      radio.type = "radio"; radio.name = "produit"; radio.value = p.id; radio.checked = i === 0 || p.id === d.choix; // la formule déjà demandée
      if (p.genre === "annee") {
        titre.textContent = "Jusqu’à " + p.personnes + " personnes : " + euros(p.centimes);
        detail.textContent = p.credits.toLocaleString("fr-FR") + " " + d.nom[1] + " compris";
      } else {
      titre.textContent = p.credits.toLocaleString("fr-FR") + " " + d.nom[1] + " : " + euros(p.centimes);
      detail.textContent = "soit " + (p.centimes / p.credits).toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " centimes le " + d.nom[0];
      }
      texte.append(titre, detail); label.append(radio, texte); $("achat-produits").append(label);
    });
    var a = d.acheteur.type === type() ? d.acheteur : {};
    adapter();
    form.querySelectorAll("input[type=text]").forEach(function (i) { if (!i.disabled && a[i.name] && !i.value) i.value = a[i.name]; });
    form.querySelectorAll("input[name=genre]").forEach(function (i) { if (a.genre) i.checked = i.value === a.genre; });
    if (!d.virement) ["achat-virement", "achat-virement-aide"].forEach(function (id) { if ($(id)) $(id).remove(); });
    else $("achat-ouverture").textContent = d.actif ? "Vos " + d.nom[1] + " sont alors ajoutés tout seuls." : "NumEduc ouvre ensuite votre compte et vous prévient par mail. Par carte, il s’ouvre tout de suite.";
    resumer(a);
    placer(d);
    montrerPrix();
    // Compte pas encore ouvert : si la page a son écran « Devis et paiement » (#etab-paiement), il remplace ce formulaire.
    $("compte-achat").hidden = d.etablissement && !d.actif && !!$("etab-paiement");
  }
  /** Coordonnées déjà données : une ligne à relire, et un bouton pour les changer. */
  function resumer(a) {
    if (!complet(a)) return;
    var p = $("achat-resume"), b = document.createElement("button");
    p.textContent = a.nom + ", SIRET " + a.siret + ", " + a.directeur + ", " + a.adresse + ", " + a.cp + " " + a.ville + " ";
    b.type = "button"; b.className = "btn btn--ghost"; b.textContent = "Modifier";
    b.addEventListener("click", function () { deplier(); $("achat-nom").focus(); });
    p.append(b); p.hidden = false; $("achat-coordonnees").hidden = true;
  }
  function complet(a) { return ["genre", "nom", "siret", "directeur", "adresse", "cp", "ville"].every(function (c) { return a[c]; }) && etat.etablissement; }
  function deplier() { $("achat-resume").hidden = true; $("achat-coordonnees").hidden = false; }
  /** Pour un établissement ouvert, tout se gère au même endroit : les recharges, puis les devis et les factures, sous la liste des collègues. */
  function placer(d) {
    var ancien = $("postes-recharges"), demande = $("etab-demande");
    if (d.actif && ancien) {
      ancien = ancien.closest("details"); ancien.hidden = true;
      ancien.before($("compte-achat"), $("achats"));
    } else if (d.etablissement && demande) demande.after($("compte-achat"), $("achats"));
  }
  function erreur(e) {
    var p = $("achat-erreur"), champ = e.champ === "accord" ? $("achat-accord") : e.champ === "genre" ? form.elements.genre[0] : Array.prototype.find.call(form.querySelectorAll("input[type=text]"), function (i) { return i.name === e.champ && !i.disabled; });
    p.textContent = e.message; p.hidden = false;
    if (champ && $("achat-coordonnees").contains(champ)) deplier();
    if (champ && champ.closest("details")) champ.closest("details").open = true;
    if (champ) { champ.setAttribute("aria-invalid", "true"); champ.focus(); }
  }
  form.addEventListener("change", function (e) {
    if (e.target.name === "produit") montrerPrix();
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var acheteur = { type: type() }, bouton = e.submitter || $("achat-payer"), boutons = form.querySelectorAll("button"), produit = form.elements.produit.value;
    form.querySelectorAll("[aria-invalid]").forEach(function (i) { i.removeAttribute("aria-invalid"); });
    $("achat-erreur").hidden = true;
    form.querySelectorAll("input[type=text]").forEach(function (i) { if (!i.disabled) acheteur[i.name] = i.value; });
    if (etat.etablissement) acheteur.genre = form.elements.genre.value;
    boutons.forEach(function (b) { b.disabled = true; });
    if (bouton.value === "devis") {
      api("/devis", { produit: produit, client: acheteur }).then(function (r) {
        return charger().then(function () { telecharger("/api/compte/devis/pdf?numero=" + encodeURIComponent(r.numero)); dire("success", "Votre devis " + r.numero + " est téléchargé. Il est valable 30 jours, et vous pouvez le payer plus bas sur cette page."); });
      }).catch(erreur).then(function () { boutons.forEach(function (b) { b.disabled = false; }); });
      return;
    }
    api("/achats/carte", { produit: produit, moyen: bouton.value, acheteur: acheteur, accord: $("achat-accord").checked })
      .then(function (r) { location.assign(r.url); })
      .catch(function (x) { boutons.forEach(function (b) { b.disabled = false; }); erreur(x); });
  });
  // Retour en arrière depuis la page de paiement : la page gardée en mémoire a encore son bouton bloqué.
  window.addEventListener("pageshow", function (e) { if (e.persisted) document.querySelectorAll("#compte-achat button, #achats button").forEach(function (b) { b.disabled = false; }); });
  function telecharger(adresse) { var a = document.createElement("a"); a.href = adresse; a.download = ""; document.body.append(a); a.click(); a.remove(); }

  /* ---------- Achats, factures et rétractation ---------- */
  function lister(id, liste, remplir) {
    $(id).textContent = "";
    liste.forEach(function (x) {
      var li = document.createElement("li"), p = document.createElement("p"), actions = document.createElement("p");
      actions.className = "achat-actions"; li.append(p, actions); remplir(x, p, actions); $(id).append(li);
    });
  }
  function afficherAchats(d) {
    // Compte pas encore ouvert : si la page a son écran d'attente (#etab-virements), c'est lui qui montre les virements.
    var virements = d.etablissement && !d.actif && $("etab-virements") ? [] : d.virements;
    $("achats").hidden = !d.achats.length && !virements.length && !(d.devis || []).length;
    $("achats-titre").textContent = d.etablissement ? "Mes devis et factures" : "Mes achats et factures";
    lister("virements-liste", virements, function (v, p, actions) {
      if (v.statut === "recu") {
        p.textContent = "Virement reçu le " + jour(v.recu) + " : " + v.designation + ", " + euros(v.centimes) + ". NumEduc ouvre votre compte très bientôt et vous prévient par mail.";
        if (v.facture) actions.append(lienFacture(v.facture, "Facture " + v.facture + " (PDF)"));
        return;
      }
      p.textContent = "Virement attendu : " + v.designation + ", " + euros(v.centimes) + ", demandé le " + jour(v.ts) + ".";
      if (v.iban) {
        var dl = document.createElement("dl"); dl.className = "compte-infos";
        [["Titulaire", v.titulaire], ["IBAN", v.iban.replace(/(.{4})(?=.)/g, "$1 ")], ["BIC", v.bic], ["Référence à recopier", v.reference]].forEach(function (x) {
          if (!x[1]) return;
          var dt = document.createElement("dt"), dd = document.createElement("dd"); dt.textContent = x[0]; dd.textContent = x[1]; dl.append(dt, dd);
        });
        actions.before(dl);
      }
      var a = document.createElement("a");
      a.className = "btn btn--ghost"; a.href = v.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = v.iban ? "Voir la page de Stripe (nouvel onglet)" : "Voir l’IBAN et la référence (nouvel onglet)";
      actions.append(a);
    });
    var ailleurs = d.etablissement && !d.actif && !!$("etab-paiement"); // cet écran-là fait payer les devis
    lister("devis-liste", d.devis || [], function (v, p, actions) {
      var fini = { accepte: " (payé)", refuse: " (refusé)" }[v.statut] || (v.payable ? "" : " (à refaire)");
      p.textContent = "Devis " + v.numero + " : " + v.objet + ", " + euros(v.centimes) + ", valable jusqu’au " + v.validite.split("-").reverse().join("/") + fini;
      var a = document.createElement("a");
      a.className = "btn btn--ghost"; a.href = "/api/compte/devis/pdf?numero=" + encodeURIComponent(v.numero); a.textContent = "Télécharger (PDF)"; a.setAttribute("aria-label", "Télécharger le devis " + v.numero + " (PDF)");
      actions.append(a);
      if (v.payable && d.ouvert && !ailleurs) (d.virement ? ["carte", "virement"] : ["carte"]).forEach(function (moyen) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "btn"; b.textContent = "Payer par " + moyen; b.setAttribute("aria-label", "Payer le devis " + v.numero + " par " + moyen);
        b.addEventListener("click", function () {
          b.disabled = true;
          api("/achats/carte", { devis: v.numero, moyen: moyen, engagement: $("achat-engagement").value, reference: $("achat-reference").value })
            .then(function (r) { location.assign(r.url); }).catch(function (x) { b.disabled = false; dire("error", x.message); });
        });
        actions.append(b);
      });
    });
    $("achats-liste").textContent = "";
    d.achats.forEach(function (a) {
      var li = document.createElement("li"), p = document.createElement("p"), actions = document.createElement("p"), resume = (d.etablissement && a.designation || a.credits + " " + d.nom[1]) + ", " + euros(a.centimes) + ", le " + jour(a.ts);
      p.textContent = resume + (a.statut === "annule" ? " (annulé)" : a.statut === "retractation" ? " (remboursement en cours)" : "");
      actions.className = "achat-actions";
      if (a.facture) actions.append(lienFacture(a.facture, "Facture " + a.facture + " (PDF)"));
      if (a.avoir) actions.append(lienFacture(a.avoir, "Avoir " + a.avoir + " (PDF)"));
      li.append(p, actions); $("achats-liste").append(li);
    });
    // Écran « Renoncer à un achat » : seulement les achats encore dans le délai.
    var annulables = d.achats.filter(function (a) { return a.renoncer; });
    $("renoncer-vide").textContent = annulables.length ? "" : "Aucun achat ne peut être annulé en ce moment.";
    lister("renoncer-liste", annulables, function (a, p, actions) {
      var resume = a.credits + " " + d.nom[1] + ", " + euros(a.centimes) + ", le " + jour(a.ts), b = document.createElement("button");
      p.textContent = resume;
      b.type = "button"; b.className = "btn btn--ghost"; b.textContent = "Renoncer au contrat ici"; b.setAttribute("aria-label", "Renoncer au contrat ici : " + resume);
      b.addEventListener("click", function () { choisi = a; ouvrirRetractation(a, resume, d.nom[1]); });
      actions.append(b);
    });
  }
  // On y vient par le lien des mentions légales (/mon-compte#renoncer), pas par la liste des achats.
  // Le lien de connexion reçu par mail ne garde pas la fin de l'adresse : elle est notée ici, une heure au plus.
  var NOTE = "numeduc-rubrique";
  function ecranRenoncer(demande) {
    $("renoncer-ecran").hidden = !demande;
    if (demande) { $("renoncer-titre").scrollIntoView(); $("renoncer-titre").focus({ preventScroll: true }); }
  }
  function noteRecente() { try { var n = (localStorage.getItem(NOTE) || "").split("#"); return n[1] === "renoncer" && Date.now() - n[0] < 3600000; } catch (e) { return false; } }
  $("compte-absent").querySelector(".btn").addEventListener("click", function (e) {
    if (location.hash !== "#renoncer") return;
    e.currentTarget.href = "/connexion?retour=" + encodeURIComponent(location.origin + "/mon-compte");
    try { localStorage.setItem(NOTE, Date.now() + location.hash); } catch (x) { /* stockage indisponible */ }
  });
  addEventListener("hashchange", function () { ecranRenoncer(location.hash === "#renoncer"); });
  document.addEventListener("numeduc:compte", function (e) {
    if (!e.detail || !e.detail.connecte) return;
    if (noteRecente()) ecranRenoncer(true);
    try { localStorage.removeItem(NOTE); } catch (x) { /* stockage indisponible */ }
  });
  function ouvrirRetractation(a, resume, nom) {
    var r = a.renoncer;
    $("retractation-texte").textContent = r.nom + " renonce à l’achat suivant : " + resume + ", facture " + a.facture + ". Un mail de confirmation sera envoyé à l’adresse du compte.";
    $("retractation-montant").textContent = r.centimes ? r.credits + " " + nom + " non utilisés seront retirés de votre compte et " + euros(r.centimes) + " vous seront remboursés sur votre carte." : "Tous les " + nom + " de cet achat ont été utilisés : il n’y a rien à rembourser.";
    $("retractation").hidden = false; $("retractation").focus();
  }
  $("retractation-non").addEventListener("click", function () { $("retractation").hidden = true; });
  $("retractation-oui").addEventListener("click", function () {
    var b = this;
    b.disabled = true;
    api("/achats/carte/retractation", { achat: choisi.id }).then(function (r) {
      dire("success", "Votre rétractation est enregistrée. " + (r.centimes ? euros(r.centimes) + (r.rembourse ? " vous sont remboursés sur votre carte. La banque met en général quelques jours à l’afficher." : " vous seront remboursés sur votre carte sous 14 jours au plus.") : "") + (r.mail ? " Un mail de confirmation vient de partir." : ""));
      $("retractation").hidden = true;
      return relire();
    }).catch(function (e) { dire("error", e.message); }).then(function () { b.disabled = false; });
  });

  function charger() {
    return api("/achats/carte").then(function (d) {
      return d.etablissement ? api("/devis").then(function (x) { d.devis = x.devis; return d; }, function () { return d; }) : d;
    }).then(function (d) {
      var premier = !etat;
      etat = d;
      afficherAchats(d);
      if (premier && d.ouvert && !depuisAppli) afficherVente(d);
      if (premier && location.hash === "#achats" && d.achats.length) $("achats").scrollIntoView();
    });
  }
  charger().catch(function (e) {
    $("renoncer-vide").textContent = e.statut === 401 ? "Aucun achat ne peut être annulé sur ce compte." : "Vos achats n’ont pas pu être affichés. Rechargez la page, ou écrivez-nous depuis la page Contact.";
  }).then(function () { if (location.hash === "#renoncer") ecranRenoncer(true); }); // personne n'est connecté, ou panne : le reste de la page reste utilisable
})();
