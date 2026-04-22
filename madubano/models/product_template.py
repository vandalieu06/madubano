from odoo import api, fields, models


class SaleOrderExtended(models.Model):
    _inherit = 'sale.order'

    def _cart_update(
        self, product_id=None, line_id=None, add_qty=0, set_qty=0, **kwargs
    ):
        height = kwargs.get('x_height_cm')
        width = kwargs.get('x_width_cm')

        if height or width:
            line_id = None
            set_qty = 0

        res = super()._cart_update(
            product_id=product_id,
            line_id=line_id,
            add_qty=add_qty,
            set_qty=set_qty,
            **kwargs,
        )

        line = self.env['sale.order.line'].browse(res.get('line_id'))

        if line:
            if height:
                line.x_height_cm = float(height)
            if width:
                line.x_width_cm = float(width)
        return res

    def _cart_find_product_line(self, product_id, line_id=None, **kwargs):
        lines = super()._cart_find_product_line(product_id, line_id, **kwargs)

        height = kwargs.get('x_height_cm')
        width = kwargs.get('x_width_cm')

        if height or width:
            return self.env['sale.order.line']

        return lines


class SaleOrderLine(models.Model):
    _inherit = 'sale.order.line'

    x_height_cm = fields.Float('Altura (cm)')
    x_width_cm = fields.Float('Anchura (cm)')
