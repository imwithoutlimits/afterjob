/* Reassemble views-public from parts */
(function () {
  if (!window.__AJVP || !window.__AJVP.length) {
    console.error("AfterJob views-public parts missing");
    return;
  }
  var code = window.__AJVP.join("");
  window.__AJVP = null;
  (0, eval)(code);
})();
