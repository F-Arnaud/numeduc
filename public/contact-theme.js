(function () {
  var params = new URLSearchParams(window.location.search);
  var themes = params.getAll("theme");
  var box = document.getElementById("message");
  if (themes.length && box && !box.value) {
    box.value = "Formation à la carte. Sujets souhaités :\n- " + themes.join("\n- ") + "\n\nNombre de participants : \nLieu de l’intervention : \n";
  }
  if (themes.length && window.history && window.history.replaceState) {
    params.delete("theme");
    var q = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (q ? "?" + q : "") + window.location.hash);
  }
})();
