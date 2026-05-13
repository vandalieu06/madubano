window.Madu = window.Madu || {};
Madu.Steps = Madu.Steps || {};

(function () {
  Madu.Steps.Apertura = {
    render: function () {
      var container = document.getElementById("madu-content");
      if (!container) return;

      container.innerHTML =
        '<div class="madu-step-header">' +
        '<p class="madu-step-header__subtitle">Paso 1 de 5</p>' +
        '<h1 class="madu-step-header__title">Elige tu apertura</h1>' +
        '<p class="madu-step-header__desc">' +
        "Selecciona el sistema de apertura que mejor se adapte a tu espacio." +
        "</p>" +
        "</div>" +
        '<div class="madu-loading">' +
        '<div class="madu-loading__spinner"></div>' +
        "Cargando opciones..." +
        "</div>";

      Madu.Api.getCategories("Apertura")
        .then(function (res) {
          if (!res || !res.categories || res.categories.length === 0) {
            container.querySelector(".madu-loading").outerHTML =
              '<div class="madu-empty">' +
              '<h3 class="madu-empty__title">Sin opciones</h3>' +
              '<p class="madu-empty__text">No hay aperturas disponibles.</p>' +
              "</div>";
            return;
          }
          var parts = [];
          for (var i = 0; i < res.categories.length; i++) {
            parts.push(
              Madu.SelectionCard.render(res.categories[i], "select-apertura")
            );
          }
          var el = container.querySelector(".madu-loading");
          if (el) {
            el.outerHTML =
              '<div class="madu-selection-grid">' + parts.join("") + "</div>";
          }
        })
        .catch(function (err) {
          container.querySelector(".madu-loading").outerHTML =
            '<div class="madu-empty">' +
            '<h3 class="madu-empty__title">Error</h3>' +
            '<p class="madu-empty__text">' +
            Madu.Util.esc(err.message) +
            "</p>" +
            "</div>";
        });
    },
  };
})();
