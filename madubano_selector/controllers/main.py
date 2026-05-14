import math

from odoo import http
from odoo.addons.website_sale.controllers.main import WebsiteSale
from odoo.exceptions import ValidationError
from odoo.http import request
from odoo.tools.float_utils import float_round

ALLOWED_ACTIONS = [
    'get_categories',
    'get_attributes',
    'get_available_attributes',
    'search_products',
    'get_product_detail',
    'get_featured_products',
    'create_quotation',
]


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

        height = kw.get('x_madu_height_cm')
        width = kw.get('x_madu_width_cm')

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
                line.x_madu_height_cm = float(height)
            if width:
                line.x_madu_width_cm = float(width)

            if line.x_madu_height_cm > 0 and line.x_madu_width_cm > 0:
                area = line.x_madu_height_cm * line.x_madu_width_cm
                line.product_uom_qty = math.ceil(area)

        return response

    @http.route(
        '/madubano/selector',
        type='http',
        auth='public',
        methods=['GET'],
        website=True,
        csrf=False,
    )
    def home_selector(self, **kw):
        products = request.env['product.template'].search([])
        values = {'products': products}

        return request.render(
            'madubano_selector.madubano_home_selector_mampara', values
        )


class MadubanoSelectorController(http.Controller):
    @http.route(
        '/madubano/selector/mampara',
        type='http',
        auth='public',
        website=True,
    )
    def selector_page(self, **kwargs):
        return request.render('madubano_selector.template_selector')

    # API CENTRALIZADA
    @http.route(
        '/madubano/selector/api',
        type='json',
        auth='public',
        methods=['POST'],
        csrf=False,
    )
    def selector_api(self, **kw):
        json_body = request.jsonrequest
        params = (
            json_body.get('params', {}) if isinstance(json_body, dict) else json_body
        )
        action = params.get('action')

        if not action:
            return {'error': 'Missing action'}

        result = None
        if action == 'get_categories':
            result = self._get_categories(params)
        elif action == 'get_attributes':
            result = self._get_attributes(params)
        elif action == 'get_available_attributes':
            result = self._get_available_attributes(params)
        elif action == 'search_products':
            result = self._search_products(params)
        elif action == 'get_product_detail':
            result = self._get_product_detail(params)
        elif action == 'get_featured_products':
            result = self._get_featured_products(params)
        elif action == 'create_quotation':
            result = self._create_quotation(params)
        else:
            return {'error': 'Invalid action'}

        if isinstance(result, dict) and result.get('error'):
            return {'error': result.get('error')}

        return result

    #  METODOS API
    def _get_categories(self, payload):
        parent_name = payload.get('parent_name')
        apertura_id = payload.get('apertura_id')

        if not parent_name:
            return {'error': 'Missing parent_name'}

        parent = (
            request.env['product.public.category']
            .sudo()
            .search([('name', '=', parent_name)], limit=1)
        )

        if not parent:
            return {'categories': []}

        children = (
            request.env['product.public.category']
            .sudo()
            .search([('parent_id', '=', parent.id)])
        )

        # Filtrar modelos según la apertura seleccionada
        if parent_name == 'Modelo' and apertura_id:
            apertura_id = int(apertura_id)

            # Obtener productos que pertenecen a la categoría apertura
            products_with_apertura = (
                request.env['product.product']
                .sudo()
                .search(
                    [
                        ('public_categ_ids', 'in', [apertura_id]),
                        ('sale_ok', '=', True),
                        ('website_published', '=', True),
                    ]
                )
            )

            # Obtener todos los category_ids de esos productos
            all_categ_ids = products_with_apertura.mapped('public_categ_ids').ids

            # Quedarse solo con categorías de modelo que tienen productos en la apertura
            children = children.filtered(lambda c: c.id in all_categ_ids)

        return {
            'categories': [
                {
                    'id': c.id,
                    'name': c.name,
                    'image': self._get_category_image(c.name),
                }
                for c in children
            ]
        }

    def _get_category_image(self, category_name):
        internal_categ = (
            request.env['product.category']
            .sudo()
            .search([('name', '=', category_name)], limit=1)
        )
        if internal_categ and internal_categ.image:
            return f"/web/image/product.category/{internal_categ.id}/image"
        return None

    def _get_attributes(self, payload):
        category_ids = payload.get('category_ids', [])
        category_ids = [int(cid) for cid in category_ids if cid]

        domain = [
            ('sale_ok', '=', True),
            ('website_published', '=', True),
        ]
        if category_ids:
            for cat_id in category_ids:
                domain.append(('public_categ_ids', 'in', [cat_id]))

        products = request.env['product.product'].sudo().search(domain)

        if not products:
            return {}

        attr_values = products.product_template_attribute_value_ids.mapped(
            'product_attribute_value_id'
        )

        result = {}
        for val in attr_values.sorted(key=lambda v: v.attribute_id.name):
            attr_name = val.attribute_id.name
            if attr_name not in result:
                result[attr_name] = []
            result[attr_name].append({
                'id': val.id,
                'name': val.name,
            })

        return result

    def _get_available_attributes(self, payload):
        category_ids = payload.get('category_ids', [])
        selected_attr_value_ids = payload.get('attribute_value_ids', [])
        category_ids = [int(cid) for cid in category_ids if cid]
        selected_attr_value_ids = [int(v) for v in selected_attr_value_ids if v]

        domain = [
            ('sale_ok', '=', True),
            ('website_published', '=', True),
        ]
        if category_ids:
            for cat_id in category_ids:
                domain.append(('public_categ_ids', 'in', [cat_id]))
        if selected_attr_value_ids:
            domain.append((
                'product_template_attribute_value_ids.product_attribute_value_id',
                'in',
                selected_attr_value_ids,
            ))

        products = request.env['product.product'].sudo().search(domain)

        if not products:
            return {'attributes': {}}

        attr_values = products.product_template_attribute_value_ids.mapped(
            'product_attribute_value_id'
        )

        result = {}
        for val in attr_values.sorted(key=lambda v: v.attribute_id.name):
            attr_name = val.attribute_id.name
            if attr_name not in result:
                result[attr_name] = []
            result[attr_name].append({
                'id': val.id,
                'name': val.name,
            })

        return {'attributes': result}

    def _search_products(self, payload):
        category_ids = payload.get('category_ids', [])
        attribute_value_ids = payload.get('attribute_value_ids', [])

        # Parámetros de paginación
        page = int(payload.get('page', 1))
        limit = int(payload.get('limit', 20))

        # Validar parámetros
        if page < 1:
            page = 1
        if limit < 1 or limit > 50:  # Límite máximo de 50 productos por página
            limit = 20

        domain = [
            ('sale_ok', '=', True),
            ('website_published', '=', True),
        ]

        # Filtro por categorías públicas
        if category_ids:
            for cat_id in category_ids:
                domain.append(('public_categ_ids', 'in', [cat_id]))

        # Filtro por atributos (AND entre grupos de atributos)
        if attribute_value_ids:
            attr_values = request.env['product.attribute.value'].sudo().browse(attribute_value_ids)
            by_attr = {}
            for v in attr_values:
                by_attr.setdefault(v.attribute_id.id, []).append(v.id)
            for val_ids in by_attr.values():
                domain.append((
                    'product_template_attribute_value_ids.product_attribute_value_id',
                    'in',
                    val_ids,
                ))

        # Obtener total de productos sin paginación para metadatos
        total_count = request.env['product.product'].sudo().search_count(domain)

        # Calcular offset y aplicar paginación
        offset = (page - 1) * limit
        products = request.env['product.product'].sudo().search(domain, offset=offset, limit=limit)

        # Calcular metadatos de paginación
        total_pages = (total_count + limit - 1) // limit if total_count > 0 else 1
        has_next = page < total_pages
        has_prev = page > 1

        return {
            'products': [
                {
                    'id': p.id,
                    'name': p.display_name,
                    'price': p.lst_price,
                    'image': f'/web/image/product.product/{p.id}/image_1920',
                    'image_thumbnail': f'/web/image/product.product/{p.id}/image_128',
                    'attribute_value_ids': p.product_template_attribute_value_ids.mapped('product_attribute_value_id').ids,
                }
                for p in products
            ],
            'pagination': {
                'total_count': total_count,
                'current_page': page,
                'total_pages': total_pages,
                'limit': limit,
                'has_next': has_next,
                'has_prev': has_prev,
            }
        }

    def _get_featured_products(self, payload):
        limit = int(payload.get('limit', 8))
        products = request.env['product.product'].sudo().search([
            ('sale_ok', '=', True),
            ('website_published', '=', True),
        ], limit=limit)

        return {
            'products': [
                {
                    'id': p.id,
                    'name': p.display_name,
                    'price': p.lst_price,
                    'image': f'/web/image/product.product/{p.id}/image_1920',
                    'image_thumbnail': f'/web/image/product.product/{p.id}/image_128',
                }
                for p in products
            ],
        }

    def _get_product_detail(self, payload):
        product_id = payload.get('product_id')

        if not product_id:
            return {'error': 'Missing product_id'}

        product = request.env['product.product'].sudo().browse(product_id)

        if not product.exists():
            return {'error': 'Product not found'}

        return {
            'id': product.id,
            'name': product.display_name,
            'price': product.lst_price,
            'description': product.description_sale,
            'image': f'/web/image/product.product/{product.id}/image_1920',
        }

    def _create_quotation(self, payload):
        product_id = payload.get('product_id')
        height = payload.get('height')
        width = payload.get('width')
        apertura_name = payload.get('apertura_name', '')
        modelo_name = payload.get('modelo_name', '')

        if not product_id:
            return {'error': 'Missing product_id'}

        try:
            height = float(height)
            width = float(width)
        except Exception:
            return {'error': 'Invalid dimensions'}

        if height <= 0 or width <= 0:
            return {'error': 'Dimensions must be > 0'}

        if height > 10000 or width > 10000:
            return {'error': 'Dimensions too large'}

        product = request.env['product.product'].sudo().browse(product_id)

        if not product.exists():
            return {'error': 'Product not found'}

        area_cm2 = height * width

        qty = float_round(area_cm2, precision_digits=2)

        # CREAR PEDIDO
        partner = request.env.ref('base.public_partner')

        origin_parts = []
        if apertura_name:
            origin_parts.append(f'Apertura: {apertura_name}')
        if modelo_name:
            origin_parts.append(f'Modelo: {modelo_name}')
        origin = ' | '.join(origin_parts) if origin_parts else False

        order = (
            request.env['sale.order']
            .sudo()
            .create(
                {
                    'partner_id': partner.id,
                    'origin': origin,
                }
            )
        )

        line = (
            request.env['sale.order.line']
            .sudo()
            .create(
                {
                    'order_id': order.id,
                    'product_id': product.id,
                    'product_uom_qty': qty,
                    'x_madu_height_cm': height,
                    'x_madu_width_cm': width,
                }
            )
        )

        return {
            'order_id': order.id,
            'order_name': order.name,
            'line_id': line.id,
            'qty': qty,
            'status': 'ok',
        }

    @http.route(
        '/madubano/selector/print-presupuesto/<int:order_id>',
        type='http',
        auth='public',
        methods=['GET'],
    )
    def print_presupuesto(self, order_id):
        order = request.env['sale.order'].sudo().browse(order_id)
        if not order.exists():
            return request.not_found()

        report = request.env.ref('madubano_selector.action_report_presupuesto').sudo()
        pdf_content, _ = report.sudo()._render_qweb_pdf(order.ids)

        pdfheaders = [
            ('Content-Type', 'application/pdf'),
            ('Content-Length', len(pdf_content)),
            (
                'Content-Disposition',
                f'attachment; filename="Presupuesto_{order.name}.pdf"',
            ),
        ]
        return request.make_response(pdf_content, headers=pdfheaders)
