window.Madu = window.Madu || {};

(function () {
  var STORAGE_KEY = "madu_state_v2";

  var defaultData = {
    step: 1,
    apertura: null,
    apertura_nombre: null,
    modelo: null,
    modelo_nombre: null,
    filtros: {},
    producto: null,
    producto_nombre: null,
    producto_precio: null,
    producto_imagen: null,
    dimensiones: { height: null, width: null },
  };

  var state = {
    data: JSON.parse(JSON.stringify(defaultData)),
    _listeners: {},
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    } catch (e) {}
  }

  function emit(event, value) {
    var list = state._listeners[event] || [];
    for (var i = 0; i < list.length; i++) {
      list[i](value);
    }
  }

  Madu.State = {
    get: function (key) {
      if (key.indexOf(".") > -1) {
        var parts = key.split(".");
        var obj = state.data;
        for (var i = 0; i < parts.length; i++) {
          if (obj == null) return null;
          obj = obj[parts[i]];
        }
        return obj;
      }
      return state.data[key];
    },

    set: function (key, value) {
      state.data[key] = value;
      save();
      emit("change:" + key, value);
    },

    setFiltro: function (attrKey, value) {
      state.data.filtros[attrKey] = value;
      save();
      emit("change:filtros");
    },

    clearFiltros: function () {
      state.data.filtros = {};
      save();
      emit("change:filtros");
    },

    setDimensiones: function (height, width) {
      state.data.dimensiones = { height: height, width: width };
      save();
      emit("change:dimensiones");
    },

    on: function (event, callback) {
      if (!state._listeners[event]) state._listeners[event] = [];
      state._listeners[event].push(callback);
    },

    restore: function () {
      try {
        var saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          var parsed = JSON.parse(saved);
          for (var k in parsed) {
            if (k in state.data) {
              state.data[k] = parsed[k];
            }
          }
        }
      } catch (e) {}
      if (!Madu.State.canGoTo(Madu.State.get("step"))) {
        state.data.step = 1;
      }
    },

    reset: function () {
      state.data = JSON.parse(JSON.stringify(defaultData));
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (e) {}
      emit("change:step", 1);
    },

    canGoTo: function (step) {
      var s = state.data;
      switch (step) {
        case 1:
          return true;
        case 2:
          return !!s.apertura;
        case 3:
          return !!s.modelo;
        case 4:
          return !!s.producto;
        case 5:
          return !!(s.dimensiones && s.dimensiones.height && s.dimensiones.width);
        default:
          return true;
      }
    },

    canComplete: function (step) {
      var s = state.data;
      switch (step) {
        case 1:
          return !!s.apertura;
        case 2:
          return !!s.modelo;
        case 3:
          return !!s.producto;
        case 4:
          return !!(s.dimensiones && s.dimensiones.height && s.dimensiones.width);
        case 5:
          return true;
        default:
          return false;
      }
    },
  };
})();
