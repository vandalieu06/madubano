from odoo import api, fields, models
from odoo.exceptions import ValidationError


class SaleOrderExtended(models.Model):
    _inherit = 'sale.order'

    def _cart_update(
        self, product_id=None, line_id=None, add_qty=0, set_qty=0, **kwargs
    ):
        height = kwargs.get('x_madu_height_cm')
        width = kwargs.get('x_madu_width_cm')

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
                line.x_madu_height_cm = float(height)
            if width:
                line.x_madu_width_cm = float(width)
        return res

    def _cart_find_product_line(self, product_id, line_id=None, **kwargs):
        lines = super()._cart_find_product_line(product_id, line_id, **kwargs)

        height = kwargs.get('x_madu_height_cm')
        width = kwargs.get('x_madu_width_cm')

        if height or width:
            return self.env['sale.order.line']

        return lines


class SaleOrderLine(models.Model):
    _inherit = 'sale.order.line'

    x_madu_height_cm = fields.Float('Altura (cm)')
    x_madu_width_cm = fields.Float('Anchura (cm)')
    x_madu_area_m2 = fields.Float(string='Área m²', compute='_compute_area')

    @api.constrains('x_madu_height_cm', 'x_madu_width_cm')
    def _check_madu_dimensions(self):
        for line in self:
            if line.x_madu_height_cm or line.x_madu_width_cm:
                if line.x_madu_height_cm <= 0:
                    raise ValidationError('La altura debe ser mayor que 0')
                if line.x_madu_width_cm <= 0:
                    raise ValidationError('La anchura debe ser mayor que 0')

    def _compute_area(self):
        for line in self:
            if line.x_madu_height_cm and line.x_madu_width_cm:
                line.x_madu_area_m2 = (
                    line.x_madu_height_cm * line.x_madu_width_cm
                ) / 10000
            else:
                line.x_madu_area_m2 = 0
