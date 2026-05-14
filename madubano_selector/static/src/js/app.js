window.Madu = window.Madu || {};

(function () {
  var DEBUG = false;

  Madu.Config = { debug: DEBUG };

  function log(msg) {
    if (DEBUG) console.log("[Madu] " + msg);
  }

  /* ─── SIDEBAR TOGGLE ─── */
  Madu.Sidebar = {
    _visible: false,

    toggle: function (show) {
      var el = document.getElementById("madu-sidebar");
      var layout = document.querySelector(".madu-main-layout");
      if (!el || !layout) return;

      this._visible = show;

      if (show) {
        el.classList.remove("d-none");
        layout.classList.add("madu-main-layout--with-sidebar");
      } else {
        el.classList.add("d-none");
        layout.classList.remove("madu-main-layout--with-sidebar");
      }
    },
  };

  /* ─── APP ORCHESTRATOR ─── */
  Madu.App = {
    _initialized: false,

    init: function () {
      if (this._initialized) return;
      this._initialized = true;

      Madu.State.restore();
      this._bindEvents();
      this.render();
      log("App initialized");
    },

    render: function () {
      var step = Madu.State.get("step");
      Madu.Stepper.render();

      var hasSidebar = false;
      Madu.Sidebar.toggle(hasSidebar);

      switch (step) {
        case 1:
          Madu.Steps.Apertura.render();
          break;
        case 2:
          Madu.Steps.Modelo.render();
          break;
        case 3:
          Madu.Steps.Configurador.render();
          break;
        case 4:
          Madu.Steps.Resumen.render();
          break;
      }

      log("Rendered step " + step);
    },

    goForward: function () {
      var next = Madu.State.get("step") + 1;
      if (Madu.State.canGoTo(next)) {
        Madu.State.set("step", next);
        this.render();
      }
    },

    goBack: function () {
      var prev = Madu.State.get("step") - 1;
      if (prev >= 1) {
        Madu.State.set("step", prev);
        this.render();
      }
    },

    _bindEvents: function () {
      var self = this;

      document.addEventListener("click", function (e) {
        var el = e.target.closest("[data-action]");
        if (!el) return;

        var action = el.getAttribute("data-action");
        log("Action: " + action);

        switch (action) {
          /* ─── STEPPER ─── */
          case "go-to-step":
            var num = parseInt(el.getAttribute("data-step"));
            Madu.Stepper.goTo(num);
            break;

          /* ─── NAVEGACION ─── */
          case "go-back":
            self.goBack();
            break;

          /* ─── PASO 1: Apertura ─── */
          case "select-apertura":
            var id = parseInt(el.getAttribute("data-id"));
            var name = el.getAttribute("data-name");
            if (!id) return;
            Madu.State.set("apertura", id);
            Madu.State.set("apertura_nombre", name);
            Madu.State.set("modelo", null);
            Madu.State.set("modelo_nombre", null);
            Madu.State.set("producto", null);
            Madu.State.set("producto_nombre", null);
            Madu.State.set("producto_precio", null);
            Madu.State.set("producto_imagen", null);
            Madu.State.set("atributos_seleccionados", {});
            Madu.State.set("config_completado", false);
            Madu.State.set("dimensiones", { height: null, width: null });
            Madu.State.set("order_id", null);
            Madu.State.set("order_name", null);
            self.goForward();
            break;

          /* ─── PASO 2: Modelo ─── */
          case "select-modelo":
            var mid = parseInt(el.getAttribute("data-id"));
            var mname = el.getAttribute("data-name");
            if (!mid) return;
            Madu.State.set("modelo", mid);
            Madu.State.set("modelo_nombre", mname);
            Madu.State.set("producto", null);
            Madu.State.set("producto_nombre", null);
            Madu.State.set("producto_precio", null);
            Madu.State.set("producto_imagen", null);
            Madu.State.set("atributos_seleccionados", {});
            Madu.State.set("config_completado", false);
            Madu.State.set("dimensiones", { height: null, width: null });
            Madu.State.set("order_id", null);
            Madu.State.set("order_name", null);
            self.goForward();
            break;

          /* ─── PASO 4: Crear pedido (Resumen) ─── */
          case "crear-pedido":
            var dims = Madu.State.get("dimensiones") || {};
            var prodId = Madu.State.get("producto");
            var aperturaName = Madu.State.get("apertura_nombre");
            var modeloName = Madu.State.get("modelo_nombre");
            if (!prodId || !dims.height || !dims.width) return;

            var btn = el;
            btn.disabled = true;
            btn.textContent = "Creando...";

            Madu.Api.createQuotation(prodId, dims.height, dims.width, aperturaName, modeloName)
              .then(function (res) {
                if (!res || res.error) {
                  alert(
                    (res && res.error) ||
                      "Error al crear el presupuesto. Intenta de nuevo."
                  );
                  btn.disabled = false;
                  btn.innerHTML = "Crear presupuesto";
                  return;
                }
                Madu.State.set("order_id", res.order_id);
                Madu.State.set("order_name", res.order_name);
                self.render();
              })
              .catch(function (err) {
                alert(err.message || "Error al crear el presupuesto.");
                btn.disabled = false;
                btn.innerHTML = "Crear presupuesto";
              });
            break;

          case "download-pdf":
            var oid = Madu.State.get("order_id");
            if (oid) {
              window.open("/madubano/selector/print-presupuesto/" + oid, "_blank");
            }
            break;

          case "nueva-seleccion":
            Madu.State.reset();
            self.render();
            break;
        }
      });
    },
  };

  /* ─── AUTO-INIT ─── */
  function waitForApp() {
    if (document.getElementById("madu-app") && document.getElementById("madu-content") && document.getElementById("madu-stepper")) {
      Madu.App.init();
    } else {
      setTimeout(waitForApp, 100);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", waitForApp);
  } else {
    waitForApp();
  }
})();
