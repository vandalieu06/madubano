{
    'name': 'Madubaño',
    'version': '15.0.1.0.0',
    'depends': ['base', 'sale', 'web', 'website'],
    'author': 'Gsatek',
    'category': 'Uncategorized',
    'description': """Descripción detallada""",
    'data': [
        'views/website_sale_template.xml',
        'views/sale_order_views.xml',
        'views/templates.xml',
    ],
    'assets': {
        'web.assets_frontend': [
            'madubano_selector/static/src/js/custom_sale.js',
            'madubano_selector/static/src/js/app.js',
            'madubano_selector/static/src/css/style.css',
        ],
    },
    'license': 'LGPL-3',
    'installable': True,
    'application': True,
}
