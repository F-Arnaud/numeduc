/* NumEduc : aligne les liens du bandeau Applications sous ceux du menu principal */
(function () {
  "use strict";
  var main = document.querySelector(".main-nav ul");
  var sub = document.querySelector(".app-nav ul");
  if (!main || !sub) { return; }
  function align() {
    sub.style.marginLeft = "0px";
    var offset = main.getBoundingClientRect().left - sub.getBoundingClientRect().left;
    sub.style.marginLeft = offset > 0 ? offset + "px" : "0px";
  }
  align();
  window.addEventListener("resize", align);
  window.addEventListener("load", align);
  if (window.MutationObserver) {
    new MutationObserver(align).observe(document.documentElement, { attributes: true, attributeFilter: ["data-text-size"] });
  }
})();
