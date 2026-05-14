window.Madu = window.Madu || {};
Madu.Steps = Madu.Steps || {};

(function () {
  function detail(label, value) {
    return (
      '<div>' +
      '<p class="madu-resumen__detail-label">' +
      Madu.Util.esc(label) +
      "</p>" +
      '<p class="madu-resumen__detail-value">' +
      Madu.Util.esc(value || "-") +
      "</p>" +
      "</div>"
    );
  }

  function successScreen(s) {
    var orderName = s.get("order_name") || "";
    return (
      '<div class="madu-resumen">' +
      '<div class="madu-resumen__card">' +
      '<div class="madu-resumen__header">' +
      '<div class="madu-resumen__check">✓</div>' +
      '<h2 class="madu-resumen__title">Presupuesto creado correctamente</h2>' +
      '<p class="madu-resumen__subtitle">Referencia: <strong>' +
      Madu.Util.esc(orderName) +
      "</strong></p>" +
      "</div>" +
      '<div class="madu-resumen__actions">' +
      '<button class="madu-btn madu-btn--primary madu-btn--lg" data-action="download-pdf" style="flex:1">Descargar Presupuesto PDF</button>' +
      '<button class="madu-btn madu-btn--secondary madu-btn--lg" data-action="nueva-seleccion">Nueva selección</button>' +
      "</div>" +
      "</div>" +
      "</div>"
    );
  }

  Madu.Steps.Resumen = {
    render: function () {
      var container = document.getElementById("madu-content");
      if (!container) return;

      var s = Madu.State;

      if (s.get("order_id")) {
        container.innerHTML = successScreen(s);
        return;
      }

      var dims = s.get("dimensiones") || {};
      var h = dims.height || 0;
      var w = dims.width || 0;
      var area = (h * w) / 10000;
      var precio = Madu.Util.num(s.get("producto_precio"), 0);
      var subtotal = precio * area;
      var imagen = s.get("producto_imagen") || "";

      container.innerHTML =
        '<div class="madu-resumen">' +
        '<div class="madu-resumen__card">' +
        '<div class="madu-resumen__header">' +
        '<div class="madu-resumen__check">✓</div>' +
        '<h2 class="madu-resumen__title">Resumen del pedido</h2>' +
        '<p class="madu-resumen__subtitle">Revisa los detalles antes de crear el presupuesto</p>' +
        "</div>" +
        '<div class="madu-resumen__body">' +
        '<div class="madu-resumen__product">' +
        (imagen
          ? '<img src="' + Madu.Util.escAttr(imagen) + '" alt="" class="madu-resumen__product-image" />'
          : '<div class="madu-resumen__product-image" style="background:var(--color-border-light);display:flex;align-items:center;justify-content:center;color:var(--color-text-light);font-size:var(--font-size-xs)">Sin img</div>') +
        '<div class="madu-resumen__product-info">' +
        '<h3 class="madu-resumen__product-name">' +
        Madu.Util.esc(s.get("producto_nombre") || "Producto") +
        "</h3>" +
        '<p class="madu-resumen__product-price">' +
        precio.toFixed(2) +
        "€/m²</p>" +
        "</div>" +
        "</div>" +
        '<div class="madu-resumen__details">' +
        detail("Apertura", s.get("apertura_nombre")) +
        detail("Modelo", s.get("modelo_nombre")) +
        detail("Altura", h + " cm") +
        detail("Anchura", w + " cm") +
        "</div>" +
        '<div class="madu-resumen__pricing">' +
        "<div>" +
        '<p class="madu-resumen__pricing-label">' +
        area.toFixed(2) +
        " m² × " +
        precio.toFixed(2) +
        "€/m²</p>" +
        "</div>" +
        '<p class="madu-resumen__pricing-amount">' +
        subtotal.toFixed(2) +
        "€</p>" +
        "</div>" +
        '<div class="madu-resumen__actions">' +
        '<button class="madu-btn madu-btn--secondary madu-btn--lg" data-action="go-back">← Atrás</button>' +
        '<button class="madu-btn madu-btn--primary madu-btn--lg" data-action="crear-pedido" style="flex:1">Crear presupuesto</button>' +
        "</div>" +
        "</div>" +
        "</div>" +
        "</div>";
    },
  };
})();
