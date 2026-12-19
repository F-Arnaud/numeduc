/* NumEduc : place le lien du milieu du bandeau Applications sous celui du menu principal (Références) */
(function () {
  "use strict";
  var main = document.querySelector(".main-nav ul");
  var sub = document.querySelector(".app-nav ul");
  if (!main || !sub) { return; }
  function align() {
    sub.style.marginLeft = "0px";
    var a = main.children, b = sub.children;
    if (!a.length || !b.length) { return; }
    var m = a[Math.floor(a.length / 2)].getBoundingClientRect();
    var s = b[Math.floor(b.length / 2)].getBoundingClientRect();
    var offset = (m.left + m.width / 2) - (s.left + s.width / 2);
    sub.style.marginLeft = offset > 0 ? offset + "px" : "0px";
  }
  align();
  window.addEventListener("resize", align);
  window.addEventListener("load", align);
  if (window.MutationObserver) {
    new MutationObserver(align).observe(document.documentElement, { attributes: true, attributeFilter: ["data-text-size"] });
  }
})();
