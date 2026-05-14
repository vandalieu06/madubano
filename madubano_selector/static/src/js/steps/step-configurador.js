window.Madu = window.Madu || {};
Madu.Steps = Madu.Steps || {};

(function () {
  var FILTER_ORDER = ["Acristalamiento", "Posición", "Acabados", "Decorados"];
  var _sections = [];
  var _currentProduct = null;

  function getCatIds() {
    return [Madu.State.get("apertura"), Madu.State.get("modelo")].filter(
      Boolean
    );
  }

  function getSelectedValues() {
    var sel = Madu.State.get("atributos_seleccionados") || {};
    var vals = [];
    for (var k in sel) {
      if (sel[k] != null) vals.push(sel[k]);
    }
    return vals;
  }

  function normalize(key) {
    return key
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function buildSections(attributes) {
    var sections = [];
    var sel = Madu.State.get("atributos_seleccionados") || {};

    for (var i = 0; i < FILTER_ORDER.length; i++) {
      var attrName = FILTER_ORDER[i];
      var values = attributes[attrName];
      if (!values || values.length === 0) continue;

      var key = normalize(attrName);
      var selectedId = sel[key] || null;
      var selectedName = null;
      if (selectedId) {
        for (var j = 0; j < values.length; j++) {
          if (values[j].id === selectedId) {
            selectedName = values[j].name;
            break;
          }
        }
      }

      sections.push({
        name: attrName,
        key: key,
        values: values,
        selected: selectedId,
        selectedName: selectedName,
      });
    }

    return sections;
  }

  function getSectionState(section, index) {
    if (section.selected) return "completed";
    for (var i = 0; i < index; i++) {
      if (!_sections[i] || !_sections[i].selected) return "locked";
    }
    return "active";
  }

  function allSectionsCompleted() {
    if (_sections.length === 0) return true;
    for (var i = 0; i < _sections.length; i++) {
      if (!_sections[i].selected) return false;
    }
    return true;
  }

  function isConfigComplete() {
    if (!allSectionsCompleted()) return false;
    if (!_currentProduct) return false;

    var dims = Madu.State.get("dimensiones") || {};
    var h = dims.height;
    var w = dims.width;
    if (!h || !w) return false;
    if (h < 10 || h > 10000) return false;
    if (w < 10 || w > 10000) return false;

    return true;
  }

  function renderSection(section, index) {
    var state = getSectionState(section, index);
    var parts = [];

    parts.push(
      '<div class="madu-wizard-section madu-wizard-section--' +
        state +
        '" data-section="' +
        section.key +
        '">'
    );

    parts.push('<div class="madu-wizard-section__header">');

    if (state === "completed") {
      parts.push(
        '<span class="madu-wizard-section__icon madu-wizard-section__icon--check">✓</span>'
      );
    } else {
      var numCls =
        state === "active" ? " madu-wizard-section__number--active" : "";
      parts.push(
        '<span class="madu-wizard-section__number' +
          numCls +
          '">' +
          (index + 1) +
          "</span>"
      );
    }

    parts.push(
      '<span class="madu-wizard-section__title">' +
        Madu.Util.esc(section.name) +
        "</span>"
    );

    if (state === "completed") {
      parts.push(
        '<span class="madu-wizard-section__selected">' +
          Madu.Util.esc(section.selectedName || "") +
          "</span>"
      );
      parts.push(
        '<button class="madu-wizard-section__edit" data-action="reopen-section" data-key="' +
          section.key +
          '" type="button" title="Cambiar">✎</button>'
      );
    }

    parts.push("</div>");

    if (state === "active") {
      parts.push('<div class="madu-wizard-section__body">');
      for (var i = 0; i < section.values.length; i++) {
        var v = section.values[i];
        parts.push(
          '<label class="madu-wizard-option"' +
            ' data-action="select-atributo"' +
            ' data-key="' +
            section.key +
            '"' +
            ' data-value="' +
            v.id +
            '"' +
            ' data-name="' +
            Madu.Util.escAttr(v.name) +
            '">' +
            '<span class="madu-wizard-option__radio"></span>' +
            '<span class="madu-wizard-option__label">' +
            Madu.Util.esc(v.name) +
            "</span>" +
            "</label>"
        );
      }
      parts.push("</div>");
    }

    parts.push("</div>");
    return parts.join("");
  }

  function renderDimensionsSection() {
    var dims = Madu.State.get("dimensiones") || {};
    var h = dims.height || "";
    var w = dims.width || "";
    var precio = _currentProduct
      ? Madu.Util.num(_currentProduct.price, 0)
      : 0;
    var area = (parseFloat(h) || 0) * (parseFloat(w) || 0);
    var subtotal = precio * (area / 10000);

    return (
      '<div class="madu-wizard-section madu-wizard-section--active madu-wizard-section--dimensions">' +
      '<div class="madu-wizard-section__header">' +
      '<span class="madu-wizard-section__number madu-wizard-section__number--active">' +
      (_sections.length + 1) +
      "</span>" +
      '<span class="madu-wizard-section__title">Medidas</span>' +
      "</div>" +
      '<div class="madu-wizard-section__body">' +
      '<p class="madu-dimension-hint">Indica las medidas de tu mampara en cent&iacute;metros</p>' +
      '<div class="madu-dimension-fields">' +
      "<div>" +
      '<label class="madu-dimension-field__label" for="config-height">Altura (cm)</label>' +
      '<input type="number" class="madu-dimension-field__input" id="config-height" min="10" max="10000" placeholder="Ej: 200" value="' +
      Madu.Util.esc(h) +
      '" />' +
      "</div>" +
      "<div>" +
      '<label class="madu-dimension-field__label" for="config-width">Anchura (cm)</label>' +
      '<input type="number" class="madu-dimension-field__input" id="config-width" min="10" max="10000" placeholder="Ej: 100" value="' +
      Madu.Util.esc(w) +
      '" />' +
      "</div>" +
      "</div>" +
      '<div class="madu-dimension-total"' +
      (subtotal > 0 ? "" : ' style="display:none"') +
      ">" +
      "<span>Total estimado</span>" +
      '<span class="madu-dimension-total__amount" id="config-total-amount">' +
      (subtotal > 0 ? subtotal.toFixed(2) : "0,00") +
      " €</span>" +
      "</div>" +
      '<div class="madu-config-actions">' +
      '<button class="madu-btn madu-btn--secondary" data-action="go-back">← Atr&aacute;s</button>' +
      '<button class="madu-btn madu-btn--primary madu-btn--lg" data-action="crear-pedido-desde-config"' +
      (isConfigComplete() ? "" : ' disabled') +
      ">Crear presupuesto</button>" +
      "</div>" +
      "</div>" +
      "</div>"
    );
  }

  function renderWizard() {
    var wizardEl = document.getElementById("madu-config-wizard");
    if (!wizardEl) return;

    var html = "";

    if (_sections.length === 0) {
      html +=
        '<div class="madu-empty" style="padding-bottom:16px">' +
        '<h3 class="madu-empty__title">Sin opciones</h3>' +
        '<p class="madu-empty__text">No hay opciones de personalizaci&oacute;n disponibles para esta combinaci&oacute;n.</p>' +
        "</div>";
    } else {
      for (var i = 0; i < _sections.length; i++) {
        html += renderSection(_sections[i], i);
      }
    }

    if (allSectionsCompleted()) {
      html += renderDimensionsSection();
    }

    wizardEl.innerHTML = html;
  }

  function updatePreview() {
    var previewEl = document.getElementById("madu-config-preview");
    if (!previewEl) return;

    var catIds = getCatIds();
    var selectedVals = getSelectedValues();

    if (selectedVals.length === 0) {
      previewEl.innerHTML =
        '<div class="madu-config-preview__placeholder">' +
        '<div class="madu-config-preview__icon">🔲</div>' +
        '<p>Selecciona las opciones para ver la previsualizaci&oacute;n del producto</p>' +
        "</div>";
      _currentProduct = null;
      return;
    }

    previewEl.innerHTML =
      '<div class="madu-loading">' +
      '<div class="madu-loading__spinner"></div>' +
      "</div>";

    Madu.Api.searchProducts(catIds, selectedVals, 1, 1)
      .then(function (res) {
        if (res && res.products && res.products.length > 0) {
          var p = res.products[0];
          _currentProduct = p;

          var imgUrl =
            p.image ||
            p.image_thumbnail ||
            "/web/image/product.product/" + p.id + "/image_256";

          var productHtml =
            '<div class="madu-config-preview__product">' +
            '<img src="' +
            Madu.Util.escAttr(imgUrl) +
            '" alt="' +
            Madu.Util.escAttr(p.name) +
            '" class="madu-config-preview__image" />' +
            '<div class="madu-config-preview__info">' +
            '<h3 class="madu-config-preview__name">' +
            Madu.Util.esc(p.name) +
            "</h3>" +
            '<p class="madu-config-preview__price">' +
            Madu.Util.num(p.price).toFixed(2) +
            "€/m²</p>" +
            "</div>" +
            "</div>";

          if (res.pagination && res.pagination.total_count > 1) {
            productHtml +=
              '<p class="madu-config-preview__count">' +
              res.pagination.total_count +
              ' opciones disponibles</p>';
          }

          previewEl.innerHTML = productHtml;
        } else {
          previewEl.innerHTML =
            '<div class="madu-config-preview__placeholder">' +
            '<div class="madu-config-preview__icon">🔲</div>' +
            "<p>No hay productos que coincidan con los filtros seleccionados</p>" +
            "</div>";
          _currentProduct = null;
        }
      })
      .catch(function () {
        previewEl.innerHTML =
          '<div class="madu-config-preview__placeholder">' +
          "<p>Error al cargar la previsualizaci&oacute;n</p>" +
          "</div>";
      });
  }

  function bindDimensionEvents() {
    var heightEl = document.getElementById("config-height");
    var widthEl = document.getElementById("config-width");
    var totalEl = document.getElementById("config-total-amount");
    var totalBox = document.querySelector(".madu-dimension-total");

    if (!heightEl || !widthEl) return;

    var precio = _currentProduct
      ? Madu.Util.num(_currentProduct.price, 0)
      : 0;

    function update() {
      var h = parseFloat(heightEl.value) || 0;
      var w = parseFloat(widthEl.value) || 0;

      var hValid = h >= 10 && h <= 10000;
      var wValid = w >= 10 && w <= 10000;

      if (hValid && wValid) {
        Madu.State.setDimensiones(h, w);
        Madu.State.set("config_completado", true);
        var area = (h * w) / 10000;
        var subtotal = precio * area;
        if (totalEl) totalEl.textContent = subtotal.toFixed(2) + " €";
        if (totalBox) totalBox.style.display = "flex";
      } else {
        Madu.State.setDimensiones(0, 0);
        Madu.State.set("config_completado", false);
        if (totalBox) totalBox.style.display = "none";
      }

      updateCrearButton();
    }

    heightEl.addEventListener("input", update);
    widthEl.addEventListener("input", update);

    update();
  }

  function updateCrearButton() {
    var btn = document.querySelector(
      '[data-action="crear-pedido-desde-config"]'
    );
    if (!btn) return;
    btn.disabled = !isConfigComplete();
  }

  function normalizeAttributes(apiResponse) {
    if (apiResponse && apiResponse.attributes) {
      return apiResponse.attributes;
    }
    return apiResponse || {};
  }

  function loadAndRenderWizard() {
    var wizardEl = document.getElementById("madu-config-wizard");
    if (!wizardEl) return;

    wizardEl.innerHTML =
      '<div class="madu-loading">' +
      '<div class="madu-loading__spinner"></div>' +
      "Actualizando opciones..." +
      "</div>";

    var catIds = getCatIds();
    var selectedVals = getSelectedValues();

    var promise =
      selectedVals.length > 0
        ? Madu.Api.getAvailableAttributes(catIds, selectedVals)
        : Madu.Api.getAttributes(catIds);

    promise
      .then(function (res) {
        _sections = buildSections(normalizeAttributes(res));
        renderWizard();
        bindDimensionEvents();
        updatePreview();
      })
      .catch(function () {
        wizardEl.innerHTML =
          '<div class="madu-empty">' +
          '<h3 class="madu-empty__title">Error</h3>' +
          '<p class="madu-empty__text">No pudimos cargar las opciones. Intenta de nuevo.</p>' +
          "</div>";
      });
  }

  Madu.Steps.Configurador = {
    _eventsBound: false,

    render: function () {
      var container = document.getElementById("madu-content");
      if (!container) return;

      container.innerHTML =
        '<div class="madu-step-header">' +
        '<p class="madu-step-header__subtitle">Paso 3 de 4</p>' +
        '<h1 class="madu-step-header__title">Personaliza tu mampara</h1>' +
        '<p class="madu-step-header__desc">' +
        "Selecciona las caracter&iacute;sticas disponibles y configura tu mampara a medida." +
        "</p>" +
        "</div>" +
        '<div class="madu-configurador">' +
        '<div class="madu-configurador__preview" id="madu-config-preview">' +
        '<div class="madu-config-preview__placeholder">' +
        '<div class="madu-config-preview__icon">🔲</div>' +
        "<p>Selecciona las opciones para ver la previsualizaci&oacute;n del producto</p>" +
        "</div>" +
        "</div>" +
        '<div class="madu-configurador__wizard" id="madu-config-wizard">' +
        '<div class="madu-loading">' +
        '<div class="madu-loading__spinner"></div>' +
        "Cargando opciones..." +
        "</div>" +
        "</div>" +
        "</div>";

      this._bindEvents();
      loadAndRenderWizard();
    },

    _bindEvents: function () {
      if (this._eventsBound) return;
      this._eventsBound = true;

      var self = this;

      document.addEventListener("click", function (e) {
        var wizardEl = document.getElementById("madu-config-wizard");
        if (!wizardEl) return;

        var target = e.target.closest("[data-action]");
        if (!target || !wizardEl.contains(target)) return;

        var action = target.getAttribute("data-action");

        if (action === "select-atributo") {
          self._handleSelect(target);
        } else if (action === "reopen-section") {
          self._handleReopen(target);
        } else if (action === "crear-pedido-desde-config") {
          self._handleCrearPedido(target);
        }
      });
    },

    _handleSelect: function (el) {
      var key = el.getAttribute("data-key");
      var valueId = parseInt(el.getAttribute("data-value"));

      if (!key || !valueId) return;

      var sel = Madu.State.get("atributos_seleccionados") || {};
      sel[key] = valueId;
      Madu.State.set("atributos_seleccionados", sel);

      loadAndRenderWizard();
    },

    _handleReopen: function (el) {
      var key = el.getAttribute("data-key");
      if (!key) return;

      var sel = Madu.State.get("atributos_seleccionados") || {};
      var newSel = {};

      for (var i = 0; i < _sections.length; i++) {
        var sectionKey = _sections[i].key;
        if (sectionKey === key) break;
        if (sel[sectionKey] != null) {
          newSel[sectionKey] = sel[sectionKey];
        }
      }

      Madu.State.set("atributos_seleccionados", newSel);
      Madu.State.set("config_completado", false);
      loadAndRenderWizard();
    },

    _handleCrearPedido: function (el) {
      var prodId = _currentProduct ? _currentProduct.id : null;
      var dims = Madu.State.get("dimensiones") || {};
      var aperturaName = Madu.State.get("apertura_nombre") || "";
      var modeloName = Madu.State.get("modelo_nombre") || "";

      if (!prodId || !dims.height || !dims.width) return;

      el.disabled = true;
      el.textContent = "Creando...";

      Madu.Api.createQuotation(
        prodId,
        dims.height,
        dims.width,
        aperturaName,
        modeloName
      )
        .then(function (res) {
          if (!res || res.error) {
            alert(
              (res && res.error) ||
                "Error al crear el presupuesto. Intenta de nuevo."
            );
            el.disabled = false;
            el.innerHTML = "Crear presupuesto";
            return;
          }
          Madu.State.set("order_id", res.order_id);
          Madu.State.set("order_name", res.order_name);
          Madu.State.set("step", 4);
          Madu.App.render();
        })
        .catch(function (err) {
          alert(err.message || "Error al crear el presupuesto.");
          el.disabled = false;
          el.innerHTML = "Crear presupuesto";
        });
    },
  };
})();
