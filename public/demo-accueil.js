// Accueil : démonstration « adaptez une leçon » (modes d'adaptation, lecture suivie mot à mot).
(function () {
  var lecon = document.getElementById("demo-lecon");
  if (!lecon) return;
  var modes = document.querySelectorAll(".h-mode");
  var listen = lecon.querySelector(".h-listen");
  var words = lecon.querySelectorAll(".h-v-voix .w");
  var timer = null;
  function stop() {
    if (timer) { clearInterval(timer); timer = null; }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    words.forEach(function (w) { w.classList.remove("on"); });
    if (listen) listen.textContent = "Écouter la leçon";
  }
  modes.forEach(function (btn) {
    btn.addEventListener("click", function () {
      stop();
      modes.forEach(function (b) { b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
      lecon.dataset.mode = btn.dataset.mode;
    });
  });
  function mark(i) {
    words.forEach(function (w, k) { w.classList.toggle("on", k === i); });
  }
  if (listen) listen.addEventListener("click", function () {
    if (timer || ("speechSynthesis" in window && speechSynthesis.speaking)) { stop(); return; }
    listen.textContent = "Arrêter";
    var i = 0;
    // Surlignage mot à mot au rythme d'une lecture lente.
    mark(0);
    timer = setInterval(function () {
      i++;
      if (i >= words.length) { stop(); return; }
      mark(i);
    }, 430);
    if ("speechSynthesis" in window) {
      var txt = Array.prototype.map.call(words, function (w) { return w.textContent; }).join(" ");
      var u = new SpeechSynthesisUtterance(txt);
      u.lang = "fr-FR"; u.rate = 0.85;
      var boundary = false;
      u.onboundary = function (e) {
        if (e.name && e.name !== "word") return;
        if (!boundary) { boundary = true; clearInterval(timer); timer = -1; }
        var pos = 0;
        for (var k = 0; k < words.length; k++) {
          if (e.charIndex < pos + words[k].textContent.length + 1) { mark(k); break; }
          pos += words[k].textContent.length + 1;
        }
      };
      u.onend = function () { if (boundary) { timer = null; stop(); } };
      speechSynthesis.speak(u);
    }
  });
})();
