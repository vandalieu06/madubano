window.Madu = window.Madu || {};

(function () {
  var API_TIMEOUT = 15000;
  var API_URL = "/madubano/selector/api";

  function log(action, payload, response) {
    if (Madu.Config && Madu.Config.debug) {
      console.log("[Madu API] " + action, payload, response);
    }
  }

  function call(action, payload) {
    var controller = new AbortController();
    var timeoutId = setTimeout(function () {
      controller.abort();
    }, API_TIMEOUT);

    var jsonrpcBody = {
      jsonrpc: "2.0",
      method: "call",
      params: Object.assign({ action: action }, payload || {}),
      id: Math.floor(Math.random() * 1000000),
    };

    return fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: JSON.stringify(jsonrpcBody),
      signal: controller.signal,
    })
      .then(function (r) {
        return r.json();
      })
      .then(function (res) {
        log(action, payload, res);
        if (res.error) {
          throw new Error(
            (res.error.data && res.error.data.message) ||
              res.error.message ||
              "Error en el servidor"
          );
        }
        var result = res.result;
        if (result && result.result) result = result.result;
        return result;
      })
      .catch(function (err) {
        if (err.name === "AbortError") {
          throw new Error("La petición tardó demasiado. Intenta de nuevo.");
        }
        throw err;
      })
      .finally(function () {
        clearTimeout(timeoutId);
      });
  }

  Madu.Api = {
    getCategories: function (parentName, aperturaId) {
      return call("get_categories", {
        parent_name: parentName,
        apertura_id: aperturaId,
      });
    },

    getAttributes: function (categoryIds) {
      return call("get_attributes", { category_ids: categoryIds || [] });
    },

    getAvailableAttributes: function (categoryIds, attributeValueIds) {
      return call("get_available_attributes", {
        category_ids: categoryIds || [],
        attribute_value_ids: attributeValueIds || [],
      });
    },

    searchProducts: function (categoryIds, attributeValueIds, page, limit) {
      return call("search_products", {
        category_ids: categoryIds || [],
        attribute_value_ids: attributeValueIds || [],
        page: page || 1,
        limit: limit || 20,
      });
    },

    getProductDetail: function (productId) {
      return call("get_product_detail", { product_id: productId });
    },

    getFeaturedProducts: function (limit) {
      return call("get_featured_products", { limit: limit || 8 });
    },

    createQuotation: function (productId, height, width, aperturaName, modeloName) {
      return call("create_quotation", {
        product_id: productId,
        height: height,
        width: width,
        apertura_name: aperturaName,
        modelo_name: modeloName,
      });
    },
  };
})();
