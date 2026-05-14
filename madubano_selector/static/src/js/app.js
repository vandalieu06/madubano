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

      var hasSidebar = step >= 3;
      Madu.Sidebar.toggle(hasSidebar);

      switch (step) {
        case 1:
          Madu.Steps.Apertura.render();
          break;
        case 2:
          Madu.Steps.Modelo.render();
          break;
        case 3:
          Madu.Steps.Catalogo.render();
          break;
        case 4:
          Madu.Steps.Dimensiones.render();
          break;
        case 5:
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
            Madu.State.set("filtros", {});
            Madu.State.set("dimensiones", { height: null, width: null });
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
            Madu.State.set("filtros", {});
            Madu.State.set("dimensiones", { height: null, width: null });
            self.goForward();
            break;

          /* ─── PASO 3: Seleccionar producto ─── */
          case "select-producto":
            var pid = parseInt(el.getAttribute("data-id"));
            var pname = el.getAttribute("data-name");
            var pprice = el.getAttribute("data-price");
            var pimage = el.getAttribute("data-image");
            if (!pid) return;
            Madu.State.set("producto", pid);
            Madu.State.set("producto_nombre", pname);
            Madu.State.set("producto_precio", pprice);
            Madu.State.set("producto_imagen", pimage);
            Madu.State.set("dimensiones", { height: null, width: null });
            Madu.State.set("step", 4);
            self.render();
            break;

          /* ─── PASO 3: Cargar más ─── */
          case "load-more":
            var catIds = [
              Madu.State.get("apertura"),
              Madu.State.get("modelo"),
            ].filter(Boolean);
            var filtros = Madu.State.get("filtros") || {};
            var vals = [];
            for (var k in filtros) {
              if (filtros[k] != null) vals.push(filtros[k]);
            }
            Madu.ProductGrid.loadMore(catIds, vals).then(function (res) {
              if (!res) return;
              var container = document.getElementById("madu-content");
              if (!container) return;
              var gridHtml = Madu.ProductCard.renderGrid(
                Madu.ProductGrid._products,
                res.pagination
              );
              var gridEl = container.querySelector(".madu-step-grid");
              if (gridEl) gridEl.innerHTML = gridHtml;
            });
            break;

          /* ─── PASO 4: Guardar dimensiones ─── */
          case "save-dimensiones":
            var hEl = document.getElementById("madu-height");
            var wEl = document.getElementById("madu-width");
            var h = Madu.Util.num(hEl ? hEl.value : 0, 0);
            var w = Madu.Util.num(wEl ? wEl.value : 0, 0);

            if (h <= 0 || w <= 0) {
              alert("Introduce valores válidos para altura y anchura.");
              return;
            }
            if (h < 10 || w < 10) {
              alert("Las dimensiones deben ser al menos 10 cm.");
              return;
            }
            if (h > 10000 || w > 10000) {
              alert("Las dimensiones no pueden superar 10000 cm.");
              return;
            }

            Madu.State.setDimensiones(h, w);
            self.goForward();
            break;

          /* ─── PASO 5: Crear pedido ─── */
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

          /* ─── SIDEBAR: Toggle filter group ─── */
          case "toggle-filter-group":
            var key = el.getAttribute("data-key");
            var body = document.querySelector(
              '[data-group="' + key + '"]'
            );
            var chevron = el.querySelector(".madu-filter-group__chevron");
            if (body) {
              body.classList.toggle("madu-filter-group__body--open");
            }
            if (chevron) {
              chevron.classList.toggle("madu-filter-group__chevron--open");
            }
            break;

          /* ─── SIDEBAR: Select filter ─── */
          case "select-filter":
            var fkey = el.getAttribute("data-key");
            var fval = parseInt(el.getAttribute("data-value"));

            var current = Madu.State.get("filtros") || {};
            var newVal = current[fkey] === fval ? null : fval;
            Madu.State.setFiltro(fkey, newVal);

            /* re-render filters and products */
            if (Madu.State.get("step") === 3) {
              Madu.SidebarFilters.render();
              Madu.Steps.Catalogo.reload();
            }
            break;

          /* ─── SIDEBAR: Clear filters ─── */
          case "clear-filters":
            Madu.State.clearFiltros();
            if (Madu.State.get("step") === 3) {
              Madu.SidebarFilters.render();
              Madu.Steps.Catalogo.reload();
            }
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
