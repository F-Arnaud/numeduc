// Accueil : démonstration interactive « adaptez cette fiche ».
(function () {
  var fiche = document.getElementById("demo-fiche");
  if (!fiche) return;
  var listen = fiche.querySelector(".h-listen");
  var hasVoice = "speechSynthesis" in window;
  document.querySelectorAll(".h-opt").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var on = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      fiche.classList.toggle("is-" + btn.dataset.opt, on);
      if (btn.dataset.opt === "voix") {
        listen.hidden = !on || !hasVoice;
        if (!on && hasVoice) speechSynthesis.cancel();
      }
    });
  });
  if (listen && hasVoice) {
    listen.addEventListener("click", function () {
      speechSynthesis.cancel();
      var txt = fiche.classList.contains("is-consigne")
        ? "Complète avec être ou avoir."
        : fiche.querySelector(".h-c-old").textContent;
      var u = new SpeechSynthesisUtterance(txt);
      u.lang = "fr-FR"; u.rate = 0.9;
      speechSynthesis.speak(u);
    });
  }
})();
