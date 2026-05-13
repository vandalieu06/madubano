window.Madu = window.Madu || {};

(function () {
  Madu.ProductGrid = {
    _page: 1,
    _hasMore: false,
    _loading: false,
    _products: [],

    reset: function () {
      this._page = 1;
      this._hasMore = false;
      this._loading = false;
      this._products = [];
    },

    loadInitial: function (categoryIds, attrValueIds) {
      this.reset();
      this._loading = true;
      var container = document.getElementById("madu-content");
      if (container) {
        var section = container.querySelector(".madu-step-grid");
        if (section) section.innerHTML = Madu.ProductCard.renderLoading();
      }
      return this._fetch(categoryIds, attrValueIds, 1);
    },

    loadMore: function (categoryIds, attrValueIds) {
      if (this._loading || !this._hasMore) return;
      this._loading = true;
      return this._fetch(categoryIds, attrValueIds, this._page + 1);
    },

    _fetch: function (categoryIds, attrValueIds, page) {
      var self = this;
      return Madu.Api.searchProducts(categoryIds, attrValueIds, page, 20)
        .then(function (res) {
          if (!res || !res.products) return;
          if (page === 1) {
            self._products = res.products;
          } else {
            self._products = self._products.concat(res.products);
          }
          self._page = res.pagination.current_page || page;
          self._hasMore = res.pagination.has_next || false;
          self._loading = false;
          return res;
        })
        .catch(function () {
          self._loading = false;
        });
    },
  };
})();
