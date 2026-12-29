// Aide à la saisie, commune à tous les formulaires du site : la personne tape ou colle comme elle veut, le champ se met en forme
// seul (« ABCDE-23456 », « 123 456 789 00012 »), et une erreur est dite dès qu'elle quitte le champ.
// Un champ choisit son format avec data-saisie="code | siret | uai | finess | cp | cp-libre | tva" ; les champs email en ont un d'office.
// Le problème trouvé est aussi dans input.validationMessage. Le serveur nettoie et vérifie tout de nouveau.
// Une page qui remplit des champs elle-même le signale par l'événement « numeduc:rempli ».
(function () {
  "use strict";
  function chiffres(v) { return v.replace(/\D/g, ""); }
  function signes(v) { return v.toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function compte(v, n, quoi) {
    var ecart = n - v.length, s = Math.abs(ecart) > 1 ? "s" : "";
    return ecart > 0 ? "Il manque " + ecart + " " + quoi + s + "." : ecart < 0 ? "Il y a " + -ecart + " " + quoi + s + " de trop." : "";
  }
  /** Clé de contrôle des SIRET et des FINESS, comme sur une carte bancaire. */
  function cle(v) {
    return v.split("").reverse().reduce(function (t, c, i) { var n = i % 2 ? c * 2 : +c; return t + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
  }
  function siretBon(v) {
    // Les bureaux de La Poste suivent une autre règle.
    return cle(v) || (v.indexOf("356000000") === 0 && v.split("").reduce(function (t, c) { return t + +c; }, 0) % 5 === 0);
  }

  // propre : signes gardés ; montrer : présentation ; max : longueur présentée ; probleme : phrase, ou "" si tout va bien ;
  // extrait : ce qu'il faut retenir d'un texte collé plus long ; fin : séparateur ajouté dès que le premier groupe est complet.
  var FORMATS = {
    code: {
      propre: signes, max: 11, fin: 5, extrait: /\b[A-Z0-9]{5}-[A-Z0-9]{5}\b/i,
      montrer: function (v) { return v.length > 5 ? v.slice(0, 5) + "-" + v.slice(5) : v; },
      probleme: function (v) {
        var faux = v.match(/[01ILO]/);
        return faux ? "Un code ne contient jamais « " + faux[0] + " ». Relisez-le : 0, O, 1, I et L ne sont pas utilisés." : compte(v, 10, "caractère");
      }
    },
    siret: {
      propre: chiffres, max: 17,
      montrer: function (v) { return [v.slice(0, 3), v.slice(3, 6), v.slice(6, 9), v.slice(9)].filter(Boolean).join(" "); },
      probleme: function (v) { return compte(v, 14, "chiffre") || (siretBon(v) ? "" : "Un chiffre de ce SIRET est faux. Relisez-le."); }
    },
    uai: {
      // Les sept premiers signes sont toujours des chiffres : la lettre O y est un zéro.
      propre: function (v) { v = signes(v); return v.slice(0, 7).replace(/O/g, "0") + v.slice(7); }, max: 8, extrait: /\b\d{7}\s?[A-Z]\b/i,
      probleme: function (v) {
        return !/^\d{7}[A-Z]$/.test(v) ? "Le code UAI a 7 chiffres puis 1 lettre, par exemple 0750655E."
          : "ABCDEFGHJKLMNPRSTUVWXYZ"[v.slice(0, 7) % 23] === v[7] ? "" : "Un signe de ce code UAI est faux. Relisez-le.";
      }
    },
    finess: {
      propre: function (v) { return v.toUpperCase().replace(/[^0-9AB]/g, ""); }, max: 9, extrait: /\b\d[\dAB]\s?\d{3}\s?\d{3}\s?\d\b/i,
      probleme: function (v) {
        return /^2[AB]\d{7}$/.test(v) ? "" : /[AB]/.test(v) ? "Le numéro FINESS a 9 chiffres." : compte(v, 9, "chiffre") || (cle(v) ? "" : "Un chiffre de ce numéro FINESS est faux. Relisez-le.");
      }
    },
    cp: { propre: chiffres, max: 5, probleme: function (v) { return compte(v, 5, "chiffre"); } },
    // Un particulier peut habiter à l'étranger : seuls les espaces entre chiffres sont retirés.
    "cp-libre": { propre: function (v) { return /^[\d\s]+$/.test(v) ? chiffres(v) : v; }, probleme: function () { return ""; } },
    tva: {
      propre: signes,
      probleme: function (v) { return /^FR/.test(v) && !/^FR[A-Z0-9]{2}\d{9}$/.test(v) ? "Un numéro de TVA français a les lettres FR puis 11 caractères." : ""; }
    }
  };
  function format(i) { return i.matches && i.matches("input[data-saisie]") ? FORMATS[i.getAttribute("data-saisie")] : null; }
  function estEmail(i) { return i.matches && i.matches("input[type=email]"); }
  function presenter(f, v) { v = f.propre(v); return f.montrer ? f.montrer(v) : v; }

  /* ---------- Adresse email ---------- */
  function emailPropre(v) {
    v = v.replace(/\s/g, "").replace(/^mailto:/i, "").replace(/^<|[>;,.]+$/g, "").toLowerCase();
    var a = v.lastIndexOf("@");
    return a < 0 ? v : v.slice(0, a) + v.slice(a).replace(/,/g, ".").replace(/\.{2,}/g, ".");
  }
  function emailProbleme(v) {
    var a = v.lastIndexOf("@"), fin = v.slice(a + 1);
    return a < 0 ? "Il manque le signe @ dans l’adresse." : !a ? "Il manque le début de l’adresse, avant le signe @."
      : !/\.[^.]{2,}$/.test(fin) ? "La fin de l’adresse est incomplète. Exemple : prenom.nom@exemple.fr" : "";
  }
  var CONNUS = ["gmail.com", "hotmail.fr", "hotmail.com", "outlook.fr", "outlook.com", "live.fr", "orange.fr", "wanadoo.fr", "laposte.net", "yahoo.fr", "yahoo.com", "icloud.com", "free.fr", "sfr.fr", "bbox.fr", "apf.asso.fr", "education.gouv.fr", "educagri.fr"];
  /** Une seule faute entre les deux : un signe en trop, oublié ou changé, ou deux signes inversés. */
  function presque(a, b) {
    var d = 0, f = 0;
    while (d < a.length && a[d] === b[d]) d++;
    while (f < Math.min(a.length, b.length) - d && a[a.length - 1 - f] === b[b.length - 1 - f]) f++;
    var x = a.slice(d, a.length - f), y = b.slice(d, b.length - f);
    return (x.length <= 1 && y.length <= 1) || (x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0]);
  }
  function emailIdee(v) {
    var a = v.lastIndexOf("@"), fin = v.slice(a + 1);
    if (a < 1 || CONNUS.indexOf(fin) >= 0) return "";
    var bon = fin === "gmail.fr" ? "gmail.com" : CONNUS.find(function (c) { return presque(fin, c); });
    return bon ? v.slice(0, a + 1) + bon : "";
  }

  /* ---------- Messages sous le champ ---------- */
  function zone(i) { return i.closest(".ne-form__field") || i.parentNode; }
  function lier(i, p) { p.id = i.id + "-saisie"; i.setAttribute("aria-describedby", ((i.getAttribute("aria-describedby") || "") + " " + p.id).trim()); }
  /** La place prévue par la page pour ses erreurs, sinon une nouvelle. */
  function dire(i, message) {
    var p = zone(i).querySelector(".ne-form__error, .ouv-erreur");
    if (!p) {
      if (!message) return;
      p = document.createElement("p"); p.className = "ne-form__error"; p.setAttribute("role", "status");
      i.after(p); lier(i, p);
    }
    if (!message && p.textContent !== i.saisieErreur) return; // message de la page : elle s'en occupe
    i.saisieErreur = message;
    p.textContent = message;
    if (p.matches(".ne-form__error")) p.hidden = !message;
    if (message) i.setAttribute("aria-invalid", "true"); else i.removeAttribute("aria-invalid");
  }
  function proposer(i, idee) {
    var p = zone(i).querySelector(".saisie-idee");
    if (p) p.remove();
    if (!idee) return;
    var b = document.createElement("button");
    p = document.createElement("p"); p.className = "ne-form__hint saisie-idee"; p.setAttribute("role", "status");
    b.type = "button"; b.textContent = idee;
    b.addEventListener("click", function () { ecrire(i, idee); i.focus(); });
    p.append("Vouliez-vous dire ", b, " ?");
    i.after(p);
  }
  function ecrire(i, v) { i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); }

  /* ---------- Pendant et après la saisie ---------- */
  function verifier(i) {
    var f = format(i), v = f ? f.propre(i.value) : emailPropre(i.value), message = v && (f ? f.probleme(v) : emailProbleme(v));
    i.setCustomValidity(message || "");
    return message || "";
  }
  /** Met en forme en laissant le curseur après le même signe. */
  function former(i, f, e) {
    var avant = i.value, place = i.selectionStart, apres = presenter(f, avant), efface = e && /^delete/.test(e.inputType || "");
    if (f.fin && !efface && f.propre(avant).length === f.fin) apres += "-";
    // Clavier de téléphone en cours de mot : ne pas y toucher pour une simple majuscule.
    if (apres === avant || (e && e.isComposing && apres.toUpperCase() === avant.toUpperCase())) return;
    var reste = f.propre(avant.slice(0, place)).length, c = 0;
    i.value = apres;
    if (document.activeElement !== i) return;
    if (place >= avant.length) c = apres.length;
    else {
      while (c < apres.length && reste > 0) if (/[A-Z0-9]/i.test(apres[c++])) reste--;
      if (!efface && /[ -]/.test(apres[c] || "")) c++;
    }
    i.setSelectionRange(c, c);
  }
  function terminer(i) {
    var f = format(i);
    if (f || estEmail(i)) {
      var v = f ? presenter(f, i.value) : emailPropre(i.value);
      if (v !== i.value) i.value = v;
      var message = verifier(i);
      dire(i, message);
      if (!f) proposer(i, message ? "" : emailIdee(v));
    } else if (i.matches && i.matches(".ne-form input[type=text], .ne-form__field input[type=text]")) {
      var net = i.value.replace(/\s+/g, " ").trim();
      if (net !== i.value) i.value = net;
    }
  }

  // En premier (capture) : les scripts des pages lisent ainsi une valeur déjà mise en forme.
  document.addEventListener("input", function (e) {
    var i = e.target, f = format(i);
    if (!f && !estEmail(i)) return;
    if (f) former(i, f, e); else proposer(i, "");
    verifier(i);
    if (i.saisieErreur) dire(i, "");
  }, true);
  document.addEventListener("focusout", function (e) { terminer(e.target); }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.isComposing && e.target.matches("input")) terminer(e.target); }, true);
  // Une espace tapée dans une adresse email est toujours une faute de frappe.
  document.addEventListener("beforeinput", function (e) { if (estEmail(e.target) && e.data && !e.data.trim()) e.preventDefault(); }, true);
  // Le texte collé est nettoyé avant que la longueur maximale du champ ne le coupe.
  document.addEventListener("paste", function (e) {
    var i = e.target, f = format(i), t = e.clipboardData && e.clipboardData.getData("text");
    if (!t || (!f && !estEmail(i))) return;
    e.preventDefault();
    if (!f) {
      // « Marie Martin <m.martin@ac-exemple.fr> » : seule l'adresse compte. Un champ email ne donne pas la place du curseur.
      var m = /[^\s<>;,"():]+@[^\s<>;,"()]+/.exec(t);
      if (m) return ecrire(i, emailPropre(m[0]));
      return document.execCommand("insertText", false, t.replace(/\s/g, ""));
    }
    var x = f.extrait && f.extrait.exec(t);
    if (x) return ecrire(i, x[0]);
    var debut = i.value.slice(0, i.selectionStart), fin = i.value.slice(i.selectionEnd), colle = f.propre(t);
    i.value = debut + colle + fin;
    i.setSelectionRange((debut + colle).length, (debut + colle).length);
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);

  function preparer() {
    document.querySelectorAll("input[data-saisie], input[type=email]").forEach(function (i) {
      var f = format(i);
      if (f && f.max) i.maxLength = f.max;
      if (f && i.value) i.value = presenter(f, i.value);
      verifier(i);
    });
  }
  document.addEventListener("numeduc:rempli", preparer);
  preparer();
})();
