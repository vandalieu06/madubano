odoo.define("madubano_selector.custom_sale", function (require) {
	"use strict";

	const publicWidget = require("web.public.widget");
	require("website_sale.website_sale");

	publicWidget.registry.WebsiteSale.include({
		_onProductReady: function () {
			const height = this.$form.find('[name="x_madu_height_cm"]').val();
			const width = this.$form.find('[name="x_madu_width_cm"]').val();

			this.rootProduct.x_madu_height_cm = height || 0;
			this.rootProduct.x_madu_width_cm = width || 0;

			return this._super.apply(this, arguments);
		},
	});
});
