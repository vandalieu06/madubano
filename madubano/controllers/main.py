import math

from odoo import http
from odoo.addons.website_sale.controllers.main import WebsiteSale
from odoo.http import request


class WebsiteSaleController(WebsiteSale):
    @http.route(
        ['/shop/cart/update_json'],
        type='json',
        auth='public',
        methods=['POST'],
        website=True,
        csrf=False,
    )
    def cart_update_json(
        self, product_id, line_id=None, add_qty=None, set_qty=None, display=True, **kw
    ):

        height = kw.get('x_height_cm')
        width = kw.get('x_width_cm')

        response = super().cart_update_json(
            product_id,
            line_id=line_id,
            add_qty=add_qty,
            set_qty=set_qty,
            display=display,
            **kw,
        )

        if response and response.get('line_id'):
            line = request.env['sale.order.line'].browse(response['line_id'])

            if height:
                line.x_height_cm = float(height)
            if width:
                line.x_width_cm = float(width)

            if line.x_height_cm > 0 and line.x_width_cm > 0:
                area = line.x_height_cm * line.x_width_cm
                line.product_uom_qty = math.ceil(area)

        return response
