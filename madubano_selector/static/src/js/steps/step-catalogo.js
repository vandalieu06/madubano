window.Madu = window.Madu || {};
Madu.Steps = Madu.Steps || {};

(function () {
  var _loading = false;

  function getCatIds() {
    return [Madu.State.get("apertura"), Madu.State.get("modelo")].filter(
      Boolean
    );
  }

  function getFilterValues() {
    var f = Madu.State.get("filtros") || {};
    var vals = [];
    for (var k in f) {
      if (f[k] != null) vals.push(f[k]);
    }
    return vals;
  }

  function renderContent(container, products, pagination) {
    var gridHtml = Madu.ProductCard.renderGrid(products || [], pagination);
    container.innerHTML =
      '<div class="madu-step-grid">' + gridHtml + "</div>";
  }

  function loadProducts() {
    if (_loading) return;
    _loading = true;

    var container = document.getElementById("madu-content");
    if (!container) return;

    container.innerHTML =
      '<div class="madu-step-grid">' +
      Madu.ProductCard.renderLoading() +
      "</div>";

    var catIds = getCatIds();
    var filterVals = getFilterValues();

    Madu.Api.searchProducts(catIds, filterVals, 1, 20)
      .then(function (res) {
        _loading = false;
        if (!container) return;
        if (!res) {
          renderContent(container, [], null);
          return;
        }
        renderContent(container, res.products, res.pagination);

        Madu.ProductGrid._products = res.products || [];
        Madu.ProductGrid._page = res.pagination.current_page || 1;
        Madu.ProductGrid._hasMore = res.pagination.has_next || false;
      })
      .catch(function () {
        _loading = false;
        if (!container) return;
        container.innerHTML =
          '<div class="madu-step-grid">' +
          '<div class="madu-empty">' +
          '<h3 class="madu-empty__title">Error al cargar</h3>' +
          '<p class="madu-empty__text">No pudimos cargar los productos. Intenta de nuevo.</p>' +
          "</div>" +
          "</div>";
      });

    Madu.SidebarFilters.load().then(function () {
      Madu.SidebarFilters.render();
    });
  }

  Madu.Steps.Catalogo = {
    render: function () {
      Madu.Sidebar.toggle(true);
      loadProducts();
    },

    reload: function () {
      loadProducts();
    },
  };
})();
