window.Madu = window.Madu || {};
Madu.Steps = Madu.Steps || {};

(function () {
  Madu.Steps.Modelo = {
    render: function () {
      var container = document.getElementById("madu-content");
      if (!container) return;

      container.innerHTML =
        '<div class="madu-step-header">' +
        '<p class="madu-step-header__subtitle">Paso 2 de 5</p>' +
        '<h1 class="madu-step-header__title">Elige tu modelo</h1>' +
        '<p class="madu-step-header__desc">' +
        "Selecciona el modelo dentro de la apertura elegida." +
        "</p>" +
        "</div>" +
        '<div class="madu-loading">' +
        '<div class="madu-loading__spinner"></div>' +
        "Cargando modelos..." +
        "</div>";

      Madu.Api.getCategories("Modelo", Madu.State.get("apertura"))
        .then(function (res) {
          if (!res || !res.categories || res.categories.length === 0) {
            container.querySelector(".madu-loading").outerHTML =
              '<div class="madu-empty">' +
              '<h3 class="madu-empty__title">Sin modelos</h3>' +
              '<p class="madu-empty__text">No hay modelos disponibles para esta apertura.</p>' +
              "</div>" +
              '<div style="margin-top:16px">' +
              '<button class="madu-btn madu-btn--secondary" data-action="go-back">← Volver</button>' +
              "</div>";
            return;
          }
          var parts = [];
          for (var i = 0; i < res.categories.length; i++) {
            parts.push(
              Madu.SelectionCard.render(res.categories[i], "select-modelo")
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
