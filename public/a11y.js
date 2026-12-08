/* NumEduc : module d'accessibilité (a11y.js)
   - A+ / A− / Contraste / Réinitialiser (choix gardés dans localStorage, sur l'appareil)
   - Démonstration en 4 étapes : onglets ARIA, flèches, Début, Fin
   - Lien d'évitement : place le focus dans le contenu
   Aucune donnée n'est envoyée au serveur. */
(function () {
  "use strict";

  var root = document.documentElement;
  var KEY_SIZE = "numeduc-text-size";
  var KEY_CONTRAST = "numeduc-contrast";
  var MIN = -1, MAX = 3;
  var LABELS = { "-1": "87,5 %", "0": "100 %", "1": "112,5 %", "2": "125 %", "3": "150 %" };

  root.classList.add("js");

  function store(key, value) {
    try {
      if (value === null) { localStorage.removeItem(key); } else { localStorage.setItem(key, value); }
    } catch (e) { /* stockage indisponible (navigation privée) : le choix vaut pour la page */ }
  }
  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function currentSize() {
    var n = parseInt(root.getAttribute("data-text-size") || "0", 10);
    return isNaN(n) ? 0 : Math.max(MIN, Math.min(MAX, n));
  }

  function applySize(n) {
    if (n === 0) { root.removeAttribute("data-text-size"); store(KEY_SIZE, null); }
    else { root.setAttribute("data-text-size", String(n)); store(KEY_SIZE, String(n)); }
  }

  function applyContrast(on) {
    if (on) { root.setAttribute("data-contrast", "high"); store(KEY_CONTRAST, "high"); }
    else { root.removeAttribute("data-contrast"); store(KEY_CONTRAST, null); }
  }

  // Au cas où le script anti-flash du <head> serait absent
  var savedSize = parseInt(read(KEY_SIZE), 10);
  if (!isNaN(savedSize) && savedSize >= MIN && savedSize <= MAX && savedSize !== 0) {
    root.setAttribute("data-text-size", String(savedSize));
  }
  if (read(KEY_CONTRAST) === "high") { root.setAttribute("data-contrast", "high"); }

  function announce(bar, msg) {
    var live = bar.querySelector("[data-a11y-status]");
    if (!live) { return; }
    live.textContent = "";
    // Laisser le temps aux lecteurs d'écran de voir le changement
    window.setTimeout(function () { live.textContent = msg; }, 50);
  }

  function refreshBars() {
    var size = currentSize();
    var contrast = root.getAttribute("data-contrast") === "high";
    document.querySelectorAll(".a11y-bar").forEach(function (bar) {
      bar.querySelectorAll("[data-a11y]").forEach(function (btn) {
        var action = btn.getAttribute("data-a11y");
        if (action === "contrast") { btn.setAttribute("aria-pressed", contrast ? "true" : "false"); }
        if (action === "smaller") { btn.setAttribute("aria-disabled", size <= MIN ? "true" : "false"); }
        if (action === "larger") { btn.setAttribute("aria-disabled", size >= MAX ? "true" : "false"); }
      });
    });
  }

  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest && ev.target.closest(".a11y-bar [data-a11y]");
    if (!btn) { return; }
    var bar = btn.closest(".a11y-bar");
    var action = btn.getAttribute("data-a11y");
    var size = currentSize();
    if (action === "larger") {
      if (size >= MAX) { announce(bar, "Taille du texte maximale atteinte : " + LABELS[size] + "."); return; }
      applySize(size + 1);
      announce(bar, "Taille du texte : " + LABELS[size + 1] + ".");
    } else if (action === "smaller") {
      if (size <= MIN) { announce(bar, "Taille du texte minimale atteinte : " + LABELS[size] + "."); return; }
      applySize(size - 1);
      announce(bar, "Taille du texte : " + LABELS[size - 1] + ".");
    } else if (action === "contrast") {
      var on = root.getAttribute("data-contrast") !== "high";
      applyContrast(on);
      announce(bar, on ? "Contraste élevé activé." : "Contraste élevé désactivé.");
    } else if (action === "reset") {
      applySize(0);
      applyContrast(false);
      announce(bar, "Affichage par défaut rétabli.");
    }
    refreshBars();
  });

  // Synchroniser plusieurs onglets du navigateur ouverts sur le site
  window.addEventListener("storage", function (ev) {
    if (ev.key === KEY_SIZE) {
      var n = parseInt(ev.newValue, 10);
      if (isNaN(n) || n === 0) { root.removeAttribute("data-text-size"); } else { root.setAttribute("data-text-size", String(n)); }
    }
    if (ev.key === KEY_CONTRAST) {
      if (ev.newValue === "high") { root.setAttribute("data-contrast", "high"); } else { root.removeAttribute("data-contrast"); }
    }
    refreshBars();
  });

  // ---------- Bouton « Affichage » (replie les options sur mobile) ----------
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest && ev.target.closest(".a11y-toggle");
    if (!t) { return; }
    t.setAttribute("aria-expanded", t.getAttribute("aria-expanded") === "true" ? "false" : "true");
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape") { return; }
    var wrap = ev.target.closest && ev.target.closest(".a11y");
    var t = wrap && wrap.querySelector(".a11y-toggle");
    if (t && t.getAttribute("aria-expanded") === "true") { t.setAttribute("aria-expanded", "false"); t.focus(); }
  });

  // ---------- Lien d'évitement ----------
  document.addEventListener("click", function (ev) {
    var link = ev.target.closest && ev.target.closest("a.skip-link");
    if (!link) { return; }
    var target = document.getElementById((link.getAttribute("href") || "").slice(1));
    if (!target) { return; }
    if (!target.hasAttribute("tabindex")) { target.setAttribute("tabindex", "-1"); }
    target.focus();
  });

  // ---------- Démonstration en 4 étapes (onglets) ----------
  function initDemo(demo) {
    var tablist = demo.querySelector('[role="tablist"]');
    if (!tablist) { return; }
    var tabs = Array.prototype.slice.call(tablist.querySelectorAll('[role="tab"]'));
    var panels = tabs.map(function (tab) { return document.getElementById(tab.getAttribute("aria-controls")); });
    if (!tabs.length || panels.indexOf(null) !== -1) { return; }

    panels.forEach(function (panel, i) {
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tabs[i].id);
      panel.setAttribute("tabindex", "0");
      // Le titre visible est redondant avec l'onglet : on le garde pour le sens, sans le doubler à l'oral
    });

    function select(i, moveFocus) {
      tabs.forEach(function (tab, j) {
        var active = i === j;
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tab.setAttribute("tabindex", active ? "0" : "-1");
        panels[j].hidden = !active;
      });
      if (moveFocus) { tabs[i].focus(); }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(i, false); });
      tab.addEventListener("keydown", function (ev) {
        var n = tabs.length, next = null;
        switch (ev.key) {
          case "ArrowRight": case "ArrowDown": next = (i + 1) % n; break;
          case "ArrowLeft": case "ArrowUp": next = (i - 1 + n) % n; break;
          case "Home": next = 0; break;
          case "End": next = n - 1; break;
          default: return;
        }
        ev.preventDefault();
        select(next, true);
      });
    });

    var start = tabs.findIndex(function (t) { return t.getAttribute("aria-selected") === "true"; });
    select(start < 0 ? 0 : start, false);
    tablist.hidden = false;
    demo.classList.add("is-enhanced");
  }

  function init() {
    refreshBars();
    document.querySelectorAll("[data-demo]").forEach(initDemo);
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", init); } else { init(); }
})();
