window.Madu = window.Madu || {};

(function () {
  /* shared helpers */
  Madu.Util = Madu.Util || {};
  Madu.Util.esc = function (str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  Madu.Util.escAttr = function (str) {
    if (str == null) return "";
    return String(str).replace(/["'&<>`]/g, "");
  };

  Madu.Util.num = function (val, fall) {
    var n = parseFloat(val);
    return isNaN(n) ? fall || 0 : n;
  };

  /* ─── PRODUCT CARD ─── */
  Madu.ProductCard = {
    render: function (p) {
      var img =
        p.image_thumbnail ||
        p.image ||
        "/web/image/product.product/" + p.id + "/image_256";
      return (
        '<div class="madu-card" data-action="select-producto" data-id="' +
        p.id +
        '" data-name="' +
        Madu.Util.escAttr(p.name) +
        '" data-price="' +
        Madu.Util.escAttr(p.price) +
        '" data-image="' +
        Madu.Util.escAttr(p.image || "") +
        '">' +
        '<div class="madu-card__image">' +
        '<img src="' +
        Madu.Util.escAttr(img) +
        '" alt="' +
        Madu.Util.escAttr(p.name) +
        '" loading="lazy" />' +
        "</div>" +
        '<div class="madu-card__body">' +
        '<h3 class="madu-card__title">' +
        Madu.Util.esc(p.name) +
        "</h3>" +
        '<p class="madu-card__price">' +
        Madu.Util.num(p.price).toFixed(2) +
        "€" +
        '<span class="madu-card__price-unit"> /m²</span>' +
        "</p>" +
        (p.attribute_value_ids && p.attribute_value_ids.length
          ? '<div class="madu-card__attrs"></div>'
          : "") +
        "</div>" +
        "</div>"
      );
    },

    renderGrid: function (products, pagination) {
      var parts = [];

      if (products.length === 0) {
        return (
          '<div class="madu-empty">' +
          '<div class="madu-empty__icon">🔍</div>' +
          '<h3 class="madu-empty__title">Sin resultados</h3>' +
          '<p class="madu-empty__text">No encontramos productos con los filtros seleccionados. Prueba a ajustar los filtros.</p>' +
          "</div>"
        );
      }

      for (var i = 0; i < products.length; i++) {
        parts.push(Madu.ProductCard.render(products[i]));
      }

      var count = pagination ? pagination.total_count : products.length;

      var html =
        '<div class="madu-product-grid__header">' +
        '<span class="madu-product-grid__count">' +
        count +
        " producto" +
        (count !== 1 ? "s" : "") +
        "</span>" +
        "</div>" +
        '<div class="madu-product-grid">' +
        parts.join("") +
        "</div>";

      if (
        pagination &&
        pagination.has_next &&
        pagination.current_page < pagination.total_pages
      ) {
        html +=
          '<div class="madu-product-grid__footer">' +
          '<button class="madu-btn madu-btn--secondary" data-action="load-more">' +
          "Cargar m&aacute;s productos" +
          "</button>" +
          "</div>";
      }

      return html;
    },

    renderSkeleton: function () {
      var parts = [];
      for (var i = 0; i < 6; i++) {
        parts.push(
          '<div class="madu-skeleton madu-skeleton--card"></div>'
        );
      }
      return '<div class="madu-product-grid">' + parts.join("") + "</div>";
    },

    renderLoading: function () {
      return (
        '<div class="madu-loading">' +
        '<div class="madu-loading__spinner"></div>' +
        "Cargando productos..." +
        "</div>"
      );
    },
  };

  /* ─── SELECTION CARD (pasos 1 y 2) ─── */
  Madu.SelectionCard = {
    render: function (item, action, isSelected) {
      var cls = "madu-selection-card";
      if (isSelected) cls += " madu-selection-card--selected";

      return (
        '<div class="' +
        cls +
        '" data-action="' +
        Madu.Util.escAttr(action) +
        '" data-id="' +
        Madu.Util.escAttr(item.id) +
        '" data-name="' +
        Madu.Util.escAttr(item.name) +
        '">' +
        (item.image
          ? '<div class="madu-selection-card__image"><img src="' +
            Madu.Util.escAttr(item.image) +
            '" alt="' +
            Madu.Util.escAttr(item.name) +
            '" /></div>'
          : "") +
        '<h4 class="madu-selection-card__name">' +
        Madu.Util.esc(item.name) +
        "</h4>" +
        "</div>"
      );
    },
  };
})();
