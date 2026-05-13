window.Madu = window.Madu || {};
Madu.Steps = Madu.Steps || {};

(function () {
  var MIN_DIM = 10;
  var MAX_DIM = 10000;

  Madu.Steps.Dimensiones = {
    render: function () {
      var container = document.getElementById("madu-content");
      if (!container) return;

      var producto = Madu.State.get("producto");
      var nombre = Madu.State.get("producto_nombre") || "";
      var precio = Madu.Util.num(Madu.State.get("producto_precio"), 0);
      var imagen = Madu.State.get("producto_imagen") || "";
      var dims = Madu.State.get("dimensiones") || {};
      var area = (dims.height || 0) * (dims.width || 0);
      var subtotal = precio * (area / 10000);

      container.innerHTML =
        '<div class="madu-step-header">' +
        '<p class="madu-step-header__subtitle">Paso 4 de 5</p>' +
        '<h1 class="madu-step-header__title">Dimensiones</h1>' +
        '<p class="madu-step-header__desc">Indica las medidas de tu mampara.</p>' +
        "</div>" +
        '<div class="madu-dimensiones">' +
        '<div class="madu-dimensiones__layout">' +
        '<div class="madu-dimensiones__image">' +
        (imagen
          ? '<img src="' + Madu.Util.escAttr(imagen) + '" alt="' + Madu.Util.escAttr(nombre) + '" />'
          : '<div class="madu-card__placeholder" style="height:200px;display:flex;align-items:center;justify-content:center;background:var(--color-border-light);border-radius:var(--radius-lg)">Sin imagen</div>') +
        '<p class="madu-dimensiones__product-name">' +
        Madu.Util.esc(nombre) +
        "</p>" +
        '<p class="madu-dimensiones__product-price">' +
        precio.toFixed(2) +
        "€/m²</p>" +
        "</div>" +
        '<div class="madu-dimensiones__form">' +
        '<div class="madu-dimensiones__inputs">' +
        '<div>' +
        '<label class="madu-dimensiones__label" for="madu-height">Altura (cm)</label>' +
        '<input type="number" class="madu-dimensiones__input" id="madu-height" min="' +
        MIN_DIM +
        '" max="' +
        MAX_DIM +
        '" value="' +
        (dims.height || "") +
        '" placeholder="Ej: 200" />' +
        '<div class="madu-dimensiones__input-hint">Entre ' +
        MIN_DIM +
        " y " +
        MAX_DIM +
        " cm</div>" +
        "</div>" +
        '<div>' +
        '<label class="madu-dimensiones__label" for="madu-width">Anchura (cm)</label>' +
        '<input type="number" class="madu-dimensiones__input" id="madu-width" min="' +
        MIN_DIM +
        '" max="' +
        MAX_DIM +
        '" value="' +
        (dims.width || "") +
        '" placeholder="Ej: 100" />' +
        '<div class="madu-dimensiones__input-hint">Entre ' +
        MIN_DIM +
        " y " +
        MAX_DIM +
        " cm</div>" +
        "</div>" +
        "</div>" +
        '<div class="madu-dimensiones__total" id="madu-total-box">' +
        "<span>Total estimado</span>" +
        '<span class="madu-dimensiones__total-amount" id="madu-total-amount">' +
        (subtotal > 0 ? subtotal.toFixed(2) : "0,00") +
        "€</span>" +
        "</div>" +
        '<div class="madu-dimensiones__actions">' +
        '<button class="madu-btn madu-btn--secondary" data-action="go-back">← Atrás</button>' +
        '<button class="madu-btn madu-btn--primary madu-btn--lg" data-action="save-dimensiones">Continuar →</button>' +
        "</div>" +
        "</div>" +
        "</div>" +
        "</div>";

      this._bindLivePreview();
    },

    _bindLivePreview: function () {
      var heightEl = document.getElementById("madu-height");
      var widthEl = document.getElementById("madu-width");
      var totalEl = document.getElementById("madu-total-amount");
      var precio = Madu.Util.num(Madu.State.get("producto_precio"), 0);

      function update() {
        var h = parseFloat(heightEl.value) || 0;
        var w = parseFloat(widthEl.value) || 0;
        if (h > 0 && w > 0) {
          var subtotal = precio * ((h * w) / 10000);
          totalEl.textContent = subtotal.toFixed(2) + "€";
        } else {
          totalEl.textContent = "0,00€";
        }
      }

      heightEl.addEventListener("input", update);
      widthEl.addEventListener("input", update);
    },
  };
})();
