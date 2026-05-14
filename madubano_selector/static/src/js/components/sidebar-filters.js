window.Madu = window.Madu || {};

(function () {
  var FILTER_ORDER = [
    "Acristalamiento",
    "Posición",
    "Acabados",
    "Decorados",
  ];

  function normalize(key) {
    return key
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  Madu.SidebarFilters = {
    _attributes: null,

    load: function () {
      var self = this;
      var catIds = [
        Madu.State.get("apertura"),
        Madu.State.get("modelo"),
      ].filter(Boolean);

      var filtros = Madu.State.get("filtros") || {};
      var activeValues = [];
      for (var k in filtros) {
        if (filtros[k] != null) activeValues.push(filtros[k]);
      }

      if (activeValues.length > 0) {
        return Madu.Api.getAvailableAttributes(catIds, activeValues).then(function (res) {
          self._attributes = (res && res.attributes) || {};
        });
      }

      return Madu.Api.getAttributes(catIds).then(function (res) {
        self._attributes = res || {};
      });
    },

    render: function () {
      var container = document.getElementById("madu-sidebar");
      if (!container) return;

      if (!this._attributes || Object.keys(this._attributes).length === 0) {
        container.innerHTML =
          '<div class="madu-sidebar__header">' +
          '<h3 class="madu-sidebar__title">Filtros</h3>' +
          "</div>" +
          '<div class="madu-sidebar__body"><div class="madu-empty" style="padding:30px 20px">' +
          '<p class="madu-empty__text">No hay filtros disponibles</p>' +
          "</div></div>" +
          this._renderFooter();
        return;
      }

      var filters = Madu.State.get("filtros") || {};
      var hasActive = Object.values(filters).some(function (v) {
        return v != null;
      });

      var html =
        '<div class="madu-sidebar__header">' +
        '<h3 class="madu-sidebar__title">Filtros</h3>' +
        (hasActive
          ? '<button class="madu-sidebar__clear" data-action="clear-filters">Limpiar</button>'
          : "") +
        "</div>" +
        '<div class="madu-sidebar__body">';

      var keys = Object.keys(this._attributes).sort(function (a, b) {
        var ia = FILTER_ORDER.indexOf(a);
        var ib = FILTER_ORDER.indexOf(b);
        if (ia === -1) ia = 999;
        if (ib === -1) ib = 999;
        return ia - ib;
      });

      for (var i = 0; i < keys.length; i++) {
        var attrName = keys[i];
        var values = this._attributes[attrName] || [];
        var safeKey = normalize(attrName);
        var currentVal = filters[safeKey] || null;

        html +=
          '<div class="madu-filter-group">' +
          '<div class="madu-filter-group__header" data-action="toggle-filter-group" data-key="' +
          safeKey +
          '">' +
          '<span class="madu-filter-group__label">' +
          Madu.Util.esc(attrName) +
          "</span>" +
          '<i class="madu-filter-group__chevron madu-filter-group__chevron--open">▼</i>' +
          "</div>" +
          '<div class="madu-filter-group__body madu-filter-group__body--open" data-group="' +
          safeKey +
          '">';

        for (var j = 0; j < values.length; j++) {
          var v = values[j];
          var checked = currentVal == v.id;
          var cls = "madu-filter-option";
          if (checked) cls += " madu-filter-option--checked";

          html +=
            '<label class="' +
            cls +
            '" data-action="select-filter" data-key="' +
            safeKey +
            '" data-value="' +
            v.id +
            '" data-name="' +
            Madu.Util.escAttr(v.name) +
            '">' +
            '<span class="madu-filter-option__checkbox"></span>' +
            Madu.Util.esc(v.name) +
            "</label>";
        }

        html += "</div></div>";
      }

      html += "</div>" + this._renderFooter();

      container.innerHTML = html;
    },

    _renderFooter: function () {
      return (
        '<div class="madu-sidebar__footer">' +
        '<button class="madu-sidebar__back" data-action="go-back">' +
        "← Volver" +
        "</button>" +
        "</div>"
      );
    },

    refresh: function () {
      this.render();
    },

    setAttributes: function (attrs) {
      this._attributes = attrs;
      this.render();
    },
  };
})();
