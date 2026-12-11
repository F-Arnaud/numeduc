/* Bloc formulaire de contact NumEduc
   - Affiche le statut renvoyé par le Worker (303 → /contact?status=success|error|unavailable)
   - Présélectionne le motif depuis ?sujet=formation|application|autre
   - Validation accessible avant envoi (résumé d'erreurs + erreurs sous chaque champ)
   - Le formulaire reste un POST HTML classique : sans JS, il fonctionne aussi (validation native). */
(function () {
  "use strict";
  var form = document.getElementById("ne-contact-form");
  if (!form) return;
  var statusBox = document.getElementById("ne-form-status");
  var summary = document.getElementById("ne-form-errors");

  var STATUS = {
    success: "Votre message a bien été envoyé. Merci, je vous répondrai dès que possible.",
    error: "L’envoi n’a pas abouti. Vérifiez les champs obligatoires (dont l’adresse email et la case de consentement), puis réessayez.",
    expire: "Pour des raisons de sécurité, la page du formulaire doit être rechargée. Votre texte a été remis : vérifiez-le, puis cliquez à nouveau sur « Envoyer ».",
    liens: "Votre message contient trop de liens internet (3 au maximum, pour bloquer les messages automatiques). Retirez-en quelques-uns, puis réessayez.",
    unavailable: "Le formulaire n’est pas encore disponible : votre message n’a pas été envoyé. Merci de réessayer plus tard."
  };
  var SUJETS = ["formation", "application", "autre"];

  // 1. Statut et préremplissage depuis l'URL
  var params = new URLSearchParams(window.location.search);
  var status = params.get("status");
  var sujet = params.get("sujet");

  // Brouillon : si l'envoi a échoué, on remet ce que la personne avait tapé
  // (sessionStorage uniquement, effacé à la fermeture de l'onglet et après un succès)
  var DRAFT_KEY = "numeduc-contact-brouillon";
  var DRAFT_FIELDS = ["sujet", "nom", "email", "message", "jour", "creneau"];
  try {
    if (status === "success") {
      sessionStorage.removeItem(DRAFT_KEY);
    } else if (status === "error" || status === "unavailable" || status === "expire" || status === "liens") {
      var draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
      if (draft) DRAFT_FIELDS.forEach(function (n) { if (draft[n]) form.elements[n].value = draft[n]; });
    }
  } catch (e) { /* stockage indisponible : on ignore */ }

  if (sujet && SUJETS.indexOf(sujet) !== -1) {
    form.elements.sujet.value = sujet;
  }
  if (status && STATUS[status]) {
    statusBox.setAttribute("data-status", status);
    // Petit délai pour que les lecteurs d'écran annoncent bien la région live
    setTimeout(function () {
      statusBox.textContent = STATUS[status];
      statusBox.focus({ preventScroll: false });
    }, 100);
  }
  if (status || sujet) {
    params.delete("status");
    params.delete("sujet");
    var rest = params.toString();
    history.replaceState(null, "", window.location.pathname + (rest ? "?" + rest : "") + window.location.hash);
  }

  // 2. Validation accessible
  form.setAttribute("novalidate", "");

  var fields = [
    { id: "sujet", check: function (el) { return el.value ? "" : "Choisissez le motif de votre demande."; } },
    { id: "nom", check: function (el) {
        var v = el.value.trim();
        if (!v) return "Indiquez votre nom.";
        if (v.length > 200) return "Votre nom ne doit pas dépasser 200 caractères.";
        return "";
      } },
    { id: "email", check: function (el) {
        var v = el.value.trim();
        if (!v) return "Indiquez votre adresse email.";
        if (v.length > 254 || el.validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
          return "Indiquez une adresse email valide, par exemple prenom.nom@exemple.fr.";
        return "";
      } },
    { id: "message", check: function (el) {
        var v = el.value.trim();
        if (!v) return "Écrivez votre message.";
        if (el.value.length > 5000) return "Votre message ne doit pas dépasser 5000 caractères.";
        return "";
      } },
    { id: "consentement", check: function (el) {
        return el.checked ? "" : "Cochez la case de consentement pour que je puisse vous recontacter.";
      } }
  ];

  function showError(el, msg) {
    var err = document.getElementById(el.id + "-error");
    if (msg) {
      el.setAttribute("aria-invalid", "true");
      err.textContent = msg;
      err.hidden = false;
    } else {
      el.removeAttribute("aria-invalid");
      err.textContent = "";
      err.hidden = true;
    }
  }

  function validateField(f) {
    var el = document.getElementById(f.id);
    var msg = f.check(el);
    showError(el, msg);
    return msg;
  }

  // Re-vérifie un champ déjà en erreur pendant la correction
  fields.forEach(function (f) {
    var el = document.getElementById(f.id);
    var evt = (el.type === "checkbox" || el.tagName === "SELECT") ? "change" : "blur";
    el.addEventListener(evt, function () { if (el.getAttribute("aria-invalid") === "true") validateField(f); });
    el.addEventListener("input", function () { if (el.getAttribute("aria-invalid") === "true") validateField(f); });
  });

  // Compteur de caractères du message (annoncé avec parcimonie)
  var msgEl = form.elements.message;
  var countEl = document.getElementById("message-count");
  msgEl.addEventListener("input", function () {
    var left = 5000 - msgEl.value.length;
    countEl.textContent = left + " caractère" + (left > 1 ? "s" : "") + " restant" + (left > 1 ? "s" : "") + " sur 5000.";
    countEl.setAttribute("data-near", left <= 200 ? "true" : "false");
  });

  var sending = false;
  form.addEventListener("submit", function (e) {
    if (sending) { e.preventDefault(); return; }
    var list = summary.querySelector("ul");
    list.innerHTML = "";
    var errors = [];
    fields.forEach(function (f) {
      var msg = validateField(f);
      if (msg) errors.push({ id: f.id, msg: msg });
    });

    if (errors.length) {
      e.preventDefault();
      errors.forEach(function (er) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = "#" + er.id;
        a.textContent = er.msg;
        a.addEventListener("click", function (ev) { ev.preventDefault(); document.getElementById(er.id).focus(); });
        li.appendChild(a);
        list.appendChild(li);
      });
      summary.querySelector(".ne-form__summary-title").textContent =
        errors.length === 1 ? "Le formulaire contient 1 erreur" : "Le formulaire contient " + errors.length + " erreurs";
      summary.hidden = false;
      summary.focus();
      return;
    }
    summary.hidden = true;
    try {
      var d = {};
      DRAFT_FIELDS.forEach(function (n) { d[n] = form.elements[n].value; });
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch (err) { /* ignore */ }
    // Envoi HTML classique vers /api/contact ; on évite seulement le double clic
    sending = true;
    var btn = form.querySelector(".ne-form__submit");
    btn.setAttribute("aria-disabled", "true");
    btn.textContent = "Envoi en cours…";
  });

  // Si l'utilisateur revient en arrière (cache bfcache), réactive le bouton
  window.addEventListener("pageshow", function () {
    sending = false;
    var btn = form.querySelector(".ne-form__submit");
    btn.removeAttribute("aria-disabled");
    btn.textContent = "Envoyer";
  });
})();
