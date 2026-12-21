(function (r) {
  try {
    var s = parseInt(localStorage.getItem("numeduc-text-size"), 10);
    if (s >= -1 && s <= 3 && s !== 0) { r.setAttribute("data-text-size", String(s)); }
    if (localStorage.getItem("numeduc-contrast") === "high") { r.setAttribute("data-contrast", "high"); }
  } catch (e) { /* stockage indisponible */ }
  r.classList.add("js");
})(document.documentElement);
