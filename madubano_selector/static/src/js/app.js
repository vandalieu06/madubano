const STORAGE_KEY = "madu_selector_state";
const SESSION_KEY = "madu_selector_session";
const MIN_DIMENSION = 10;
const MAX_DIMENSION = 10000;
const API_TIMEOUT = 10000;
const DEBUG = true;

let state = {
	step: 1,
	apertura: null,
	apertura_nombre: null,
	modelo: null,
	modelo_nombre: null,
	filtros: {
		acristalamiento: null,
		posicion: null,
		acabados: null,
		decorados: null,
	},
	producto: null,
	producto_nombre: null,
	producto_precio: null,
	producto_imagen: null,
	dimensiones: {
		height: null,
		width: null,
	},
	pagination: {
		current_page: 1,
		products: [], // Array to accumulate all loaded products
		total_count: 0,
		has_next: false,
		loading_more: false,
	},
};

let debounceTimer;
let filterAttributes = null;

function log(msg, data) {
	if (DEBUG) {
		console.log(`[Madu] ${msg}`, data || "");
	}
}

function logApi(action, payload, response) {
	log(`API ${action}`, { payload, response });
}

function logStepChange(from, to) {
	log(`Step: ${from} → ${to}`, { step: state.step });
}

function escapeHtml(str) {
	if (str == null) return "";
	const s = String(str);
	return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function escapeAttr(str) {
	if (str == null) return "";
	return String(str).replace(/["'&<>`]/g, "");
}

function parseNumber(val, fallback = 0) {
	const n = parseFloat(val);
	return isNaN(n) ? fallback : n;
}

function saveState() {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
		sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
		log("State saved", state);
	} catch (e) {
		log("Error saving state", e);
	}
}

function loadState() {
	let data = localStorage.getItem(STORAGE_KEY);
	if (!data) {
		data = sessionStorage.getItem(SESSION_KEY);
	}
	if (data) {
		try {
			const parsed = JSON.parse(data);
			state = { ...state, ...parsed };
			log("State loaded", state);
		} catch (e) {
			log("Error loading state", e);
		}
	}
}

function clearState() {
	localStorage.removeItem(STORAGE_KEY);
	sessionStorage.removeItem(SESSION_KEY);
	log("State cleared");
}

function setLoading(container, message = "Cargando...") {
	container.innerHTML = `<p class="madu-loading">${escapeHtml(message)}</p>`;
}

function handleError(res) {
	if (res && res.error) {
		alert(res.error);
		return true;
	}
	return false;
}

function api(action, payload = {}) {
	const controller = new AbortController();
	const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);

	log(`API call: ${action}`, payload);

	const jsonrpcBody = {
		jsonrpc: "2.0",
		method: "call",
		params: {
			action,
			...payload,
		},
		id: Math.floor(Math.random() * 1000000),
	};

	return fetch("/madubano/selector/api", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"X-Requested-With": "XMLHttpRequest",
		},
		body: JSON.stringify(jsonrpcBody),
		signal: controller.signal,
	})
		.then((r) => r.json())
		.then((res) => {
			logApi(action, payload, res);

			if (res.error) {
				throw new Error(res.error.message || res.error.data?.debug || "Unknown error");
			}

			let result = res.result;
			if (result && result.result) {
				result = result.result;
			}

			return result;
		})
		.catch((err) => {
			log(`API Error: ${action}`, err);
			if (err.name === "AbortError") {
				alert("Tiempo de espera agotado. Intenta de nuevo.");
			} else {
				alert("Error de conexión. Intenta de nuevo.");
			}
			throw err;
		})
		.finally(() => clearTimeout(timeoutId));
}

function renderStepper() {
	const steps = ["Apertura-Serie", "Modelo", "Filtros", "Dimensiones", "Resumen"];

	const container = document.getElementById("madu-stepper");
	if (!container) return;

	container.innerHTML = steps
		.map((s, i) => {
			const stepNum = i + 1;
			const active = state.step === stepNum ? "active" : "";
			const disabled = !canGoToStep(stepNum) ? "disabled" : "";
			return `
      <div class="step-vertical ${active} ${disabled} d-flex align-items-center" data-step="${stepNum}" onclick="goToStep(${stepNum})">
        <span class="me-auto">${stepNum}. ${escapeHtml(s)}</span>
      </div>
    `;
		})
		.join("");

	log("Stepper rendered", { currentStep: state.step });
}

function goToStep(stepNum) {
	if (!canGoToStep(stepNum)) {
		log(`Cannot go to step ${stepNum}`);
		return;
	}
	const from = state.step;
	state.step = stepNum;
	logStepChange(from, stepNum);
	saveState();
	render();
}

function loadFilterAttributes() {
	if (filterAttributes) {
		return Promise.resolve();
	}
	const category_ids = [state.apertura, state.modelo].filter(Boolean);
	return api("get_attributes", { category_ids }).then((res) => {
		if (handleError(res)) {
			// Evitar reintentos infinitos
			filterAttributes = {};
			return;
		}
		filterAttributes = res;
		log("Filter attributes loaded", res);
	});
}

function render() {
	log("Rendering step", { step: state.step });
	renderStepper();

	switch (state.step) {
		case 1:
			renderApertura();
			break;
		case 2:
			renderModelo();
			break;
		case 3:
			renderFiltros();
			break;
		case 4:
			renderDimensiones();
			break;
		case 5:
			renderResumen();
			break;
	}
}

function renderApertura() {
	const container = document.getElementById("madu-content");
	if (!container) return;

	setLoading(container, "Cargando opciones de apertura...");

	api("get_categories", { parent_name: "Apertura" }).then((res) => {
		if (handleError(res)) return;

		const categories = (res && res.categories) || [];
		log("Categories found", { count: categories.length, categories });

		if (categories.length === 0) {
			container.innerHTML = `
        <h2 class="mb-4">Selecciona Apertura</h2>
        <p class="text-muted">No hay categorías disponibles.</p>
      `;
			return;
		}

		container.innerHTML = `
      <h2 class="mb-4">Selecciona Apertura</h2>
      <div class="row row-cols-2 row-cols-md-4 g-3">
        ${categories
			.map(
				(c) => `
            <div class="col">
              <div class="card h-100 shadow-sm border-0 text-center p-3" data-action="select-apertura" data-id="${escapeAttr(c.id)}" data-name="${escapeAttr(c.name)}" style="cursor: pointer; min-height: 200px;">
                <div class="d-flex align-items-center justify-content-center mb-2" style="height: 100px;">
                  ${c.image ? `<img src="${c.image}" class="img-fluid" style="max-height: 100%; max-width: 100%; object-fit: contain;" alt="${escapeAttr(c.name)}" />` : ""}
                </div>
                <div class="card-body d-flex align-items-center justify-content-center p-0">
                  <h6 class="card-title fw-bold mb-0">${escapeHtml(c.name)}</h6>
                </div>
              </div>
            </div>
          `,
			)
			.join("")}
      </div>
    `;
	});
}

function selectApertura(id, name) {
	const validId = parseNumber(id, 0);
	if (!validId) return;
	const from = state.step;
	state.apertura = validId;
	state.apertura_nombre = name || null;
	state.step = 2;
	logStepChange(from, 2);
	log("Apertura selected", { id: validId, name });
	saveState();
	render();
}

function renderModelo() {
	const container = document.getElementById("madu-content");
	if (!container) return;

	setLoading(container, "Cargando modelos...");

	api("get_categories", { parent_name: "Modelo", apertura_id: state.apertura }).then((res) => {
		if (handleError(res)) return;

		container.innerHTML = `
      <h2 class="mb-4">Selecciona Modelo</h2>
      <div class="row row-cols-1 row-cols-md-3 g-4">
        ${(res.categories || [])
			.map(
				(c) => `
            <div class="col">
              <div class="card h-100 shadow-sm border-0 text-center p-4" data-action="select-modelo" data-id="${escapeAttr(c.id)}" data-name="${escapeAttr(c.name)}" style="cursor: pointer;">
                <div class="card-body d-flex align-items-center justify-content-center">
                  <h5 class="card-title fw-bold">${escapeHtml(c.name)}</h5>
                </div>
              </div>
            </div>
          `,
			)
			.join("")}
      </div>
    `;
	});
}

function selectModelo(id, name) {
	const validId = parseNumber(id, 0);
	if (!validId) return;
	const from = state.step;
	state.modelo = validId;
	state.modelo_nombre = name || null;
	state.filtros = {
		acristalamiento: null,
		posicion: null,
		acabados: null,
		decorados: null,
	};
	filterAttributes = null;
	state.step = 3;
	logStepChange(from, 3);
	log("Modelo selected", { id: validId, name });
	saveState();
	render();
}

function renderFiltros() {
	const container = document.getElementById("madu-content");
	if (!container) return;

	// Cargar atributos si no están disponibles
	if (!filterAttributes) {
		setLoading(container, "Cargando filtros...");
		loadFilterAttributes().then(() => {
			// Recursión segura: una vez cargados, volver a renderizar
			renderFiltros();
		});
		return;
	}

	// Obtener productos iniciales según filtros aplicados
	const attribute_value_ids = Object.values(state.filtros || {}).filter(Boolean);

	setLoading(container, "Cargando productos...");

	api("search_products", {
		category_ids: [state.apertura, state.modelo].filter(Boolean),
		attribute_value_ids,
		page: 1,
		limit: 20,
	}).then((res) => {
		if (handleError(res)) return;

		const products = res.products || [];
		const pagination = res.pagination || {};

		// Update pagination state
		state.pagination.current_page = pagination.current_page || 1;
		state.pagination.products = products; // Reset products array for initial load
		state.pagination.total_count = pagination.total_count || 0;
		state.pagination.has_next = pagination.has_next || false;

		const hasFiltersApplied = Object.values(state.filtros || {}).some((v) => v !== null);

		// Construir keys ordenadas
		const filterKeys = Object.keys(filterAttributes || {}).sort((a, b) => {
			const order = ["Acristalamiento", "Posicion", "Acabados", "Decorados"];
			return order.indexOf(a) - order.indexOf(b);
		});

		// Renderizar sección completa
		container.innerHTML = `
      <div class="madu-selector-step">
        <h2 class="mb-3">Filtros y Productos</h2>

        <!-- Sección de Filtros Desplegable -->
        <div class="madu-filters-section">
          <div class="madu-filters-header" onclick="toggleFiltersSection()">
            <div class="d-flex align-items-center">
              <i class="fa fa-chevron-down madu-filters-toggle-icon me-2" id="madu-filters-chevron"></i>
              <h5 class="mb-0 fw-bold">Filtrar productos</h5>
              ${hasFiltersApplied ? '<span class="badge bg-sand text-dark ms-2">Filtros activos</span>' : ""}
            </div>
            <span class="madu-filters-count" id="madu-products-count">${state.pagination.total_count} productos</span>
          </div>

          <div id="madu-filters-body" class="madu-filters-grid">
            ${filterKeys
				.map((key) => {
					const safeKey = key.toLowerCase();
					const options = (filterAttributes[key] || [])
						.map(
							(v) => `
                  <option value="${v.id}" ${state.filtros[safeKey] == v.id ? "selected" : ""}>
                    ${escapeHtml(v.name)}
                  </option>
                `,
						)
						.join("");

					return `
                <div class="mb-0">
                  <label class="form-label" for="filter-${safeKey}">${escapeHtml(key)}</label>
                  <select
                    class="form-select"
                    id="filter-${safeKey}"
                    onchange="setFiltro('${escapeHtml(key)}', this.value)"
                  >
                    <option value="">Todos</option>
                    ${options}
                  </select>
                </div>
              `;
				})
				.join("")}
          </div>
        </div>

        <!-- Sección de Productos -->
        <div class="madu-products-section">
          ${
				state.pagination.products.length === 0
					? `
                <div class="alert alert-warning">
                  <i class="fa fa-exclamation-triangle me-2"></i>
                  No se encontraron productos con los filtros seleccionados.
                </div>
              `
					: `
                <div class="mb-3 text-muted">
                  <small>Mostrando ${state.pagination.products.length} de ${state.pagination.total_count} productos</small>
                </div>
                <div class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
                  ${state.pagination.products
						.map(
							(p) => `
                    <div class="col">
                      <div class="card h-100 shadow-sm border-0"
                           data-action="select-producto"
                           data-id="${escapeAttr(p.id)}"
                           data-name="${escapeAttr(p.name)}"
                           data-price="${escapeAttr(p.price)}"
                           data-image="${escapeAttr(p.image)}"
                           style="cursor: pointer;">
                        <div class="card-img-top-wrapper p-3" style="height: 200px; display: flex; align-items: center; justify-content: center;">
                          <img src="${p.image}" class="img-fluid" alt="${escapeHtml(p.name)}" style="max-height: 100%; object-fit: contain;" />
                        </div>
                        <div class="card-body d-flex flex-column">
                          <h5 class="card-title fw-bold">${escapeHtml(p.name)}</h5>
                          <p class="card-text text-sand fw-bold fs-4 mt-auto">${parseNumber(p.price).toFixed(2)}€</p>
                        </div>
                      </div>
                    </div>
                  `,
						)
						.join("")}
                </div>

                ${
					state.pagination.has_next
						? `
                  <div class="text-center mt-4">
                    <button class="btn btn-primary" onclick="loadMoreProducts()" ${state.pagination.loading_more ? "disabled" : ""}>
                      ${state.pagination.loading_more ? '<i class="fa fa-spinner fa-spin me-2"></i>Cargando...' : "Cargar Más Productos"}
                    </button>
                  </div>
                `
						: ""
				}
              `
			}
        </div>
      </div>
    `;

		// Inicializar estado del toggle de filtros (expandido por defecto)
		const chevron = document.getElementById("madu-filters-chevron");
		if (chevron) {
			chevron.classList.remove("collapsed");
			const body = document.getElementById("madu-filters-body");
			if (body) body.style.display = "grid";
		}
	});
}

function toggleFiltersSection() {
	const body = document.getElementById("madu-filters-body");
	const chevron = document.getElementById("madu-filters-chevron");

	if (!body || !chevron) return;

	const isCollapsed = body.style.display === "none";

	if (isCollapsed) {
		body.style.display = "grid";
		chevron.classList.remove("collapsed");
	} else {
		body.style.display = "none";
		chevron.classList.add("collapsed");
	}
}

function renderProductsSection() {
	const productsSection = document.querySelector(".madu-products-section");
	if (!productsSection) return;

	productsSection.innerHTML = `
    ${
		state.pagination.products.length === 0
			? `
          <div class="alert alert-warning">
            <i class="fa fa-exclamation-triangle me-2"></i>
            No se encontraron productos con los filtros seleccionados.
          </div>
        `
			: `
          <div class="mb-3 text-muted">
            <small>Mostrando ${state.pagination.products.length} de ${state.pagination.total_count} productos</small>
          </div>
          <div class="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-4">
            ${state.pagination.products
				.map(
					(p) => `
                  <div class="col">
                    <div class="card h-100 shadow-sm border-0"
                         data-action="select-producto"
                         data-id="${escapeAttr(p.id)}"
                         data-name="${escapeAttr(p.name)}"
                         data-price="${escapeAttr(p.price)}"
                         data-image="${escapeAttr(p.image)}"
                         style="cursor: pointer;">
                      <div class="card-img-top-wrapper p-3" style="height: 200px; display: flex; align-items: center; justify-content: center;">
                        <img src="${p.image}" class="img-fluid" alt="${escapeHtml(p.name)}" style="max-height: 100%; object-fit: contain;" />
                      </div>
                      <div class="card-body d-flex flex-column">
                        <h5 class="card-title fw-bold">${escapeHtml(p.name)}</h5>
                        <p class="card-text text-sand fw-bold fs-4 mt-auto">${parseNumber(p.price).toFixed(2)}€</p>
                      </div>
                    </div>
                  </div>
                `,
				)
				.join("")}
          </div>
          ${
				state.pagination.has_next
					? `
                <div class="text-center mt-4">
                  <button class="btn btn-primary" onclick="loadMoreProducts()" ${state.pagination.loading_more ? "disabled" : ""}>
                    ${state.pagination.loading_more ? '<i class="fa fa-spinner fa-spin me-2"></i>Cargando...' : '<i class="fa fa-plus me-2"></i>Cargar Más Productos'}
                  </button>
                </div>
              `
					: ""
			}
        `
	}
  `;

	// Actualizar contador
	const countEl = document.getElementById("madu-products-count");
	if (countEl) {
		countEl.textContent = `${state.pagination.total_count} productos`;
	}
}

function loadMoreProducts() {
	if (state.pagination.loading_more || !state.pagination.has_next) return;

	state.pagination.loading_more = true;
	renderProductsSection(); // Show loading state

	const attribute_value_ids = Object.values(state.filtros || {}).filter(Boolean);
	const nextPage = state.pagination.current_page + 1;

	api("search_products", {
		category_ids: [state.apertura, state.modelo].filter(Boolean),
		attribute_value_ids,
		page: nextPage,
		limit: 20,
	}).then((res) => {
		if (handleError(res)) {
			state.pagination.loading_more = false;
			renderProductsSection();
			return;
		}

		const newProducts = res.products || [];
		const pagination = res.pagination || {};

		// Append new products to existing array
		state.pagination.products = [...state.pagination.products, ...newProducts];
		state.pagination.current_page = pagination.current_page || nextPage;
		state.pagination.has_next = pagination.has_next || false;
		state.pagination.loading_more = false;

		renderProductsSection();
	});
}

function setFiltro(key, value) {
	clearTimeout(debounceTimer);

	debounceTimer = setTimeout(() => {
		const safeKey = escapeHtml(key).toLowerCase();
		const validValue = parseNumber(value, 0) || null;

		if (state.filtros) {
			state.filtros[safeKey] = validValue;
		}

		log("Filtro set", { key: safeKey, value: validValue });
		saveState();

		// Actualizar productos inmediatamente si estamos en paso 3
		if (state.step === 3) {
			render();
		}
	}, 300);
}

function saveDimensiones() {
	const heightEl = document.getElementById("height");
	const widthEl = document.getElementById("width");

	const height = parseNumber(heightEl?.value, 0);
	const width = parseNumber(widthEl?.value, 0);

	if (height <= 0 || width <= 0) {
		alert("Dimensiones inválidas");
		return;
	}

	if (height < MIN_DIMENSION || width < MIN_DIMENSION) {
		alert(`Las dimensiones deben ser al menos ${MIN_DIMENSION} cm`);
		return;
	}

	if (height > MAX_DIMENSION || width > MAX_DIMENSION) {
		alert(`Las dimensiones no pueden superar ${MAX_DIMENSION} cm`);
		return;
	}

	const from = state.step;
	state.dimensiones = { height, width };
	state.step = 5;
	logStepChange(from, 5);
	log("Dimensiones saved", { height, width });
	saveState();
	render();
}

function selectProducto(id, name, price, image) {
	const validId = parseNumber(id, 0);
	if (!validId) return;

	const from = state.step;
	state.producto = validId;
	state.producto_nombre = name || null;
	state.producto_precio = price || null;
	state.producto_imagen = image || null;
	state.step = 4; // Ahora paso 4 es Dimensiones
	logStepChange(from, 4);
	log("Producto selected", { id: validId, name, price, image });
	saveState();
	render();
}

function renderDimensiones() {
	const container = document.getElementById("madu-content");
	if (!container) return;

	container.innerHTML = `
    <h2 class="mb-4">Dimensiones</h2>
    <div class="row">
      <div class="col-md-6">
        <div class="mb-3">
          <label for="height" class="form-label fw-bold">Altura (cm)</label>
          <input type="number" class="form-control form-control-lg" placeholder="Ej: 200" id="height" min="${MIN_DIMENSION}" max="${MAX_DIMENSION}" value="${state.dimensiones?.height || ""}"/>
          <div class="form-text">Entre ${MIN_DIMENSION} y ${MAX_DIMENSION} cm</div>
        </div>
      </div>
      <div class="col-md-6">
        <div class="mb-3">
          <label for="width" class="form-label fw-bold">Anchura (cm)</label>
          <input type="number" class="form-control form-control-lg" placeholder="Ej: 100" id="width" min="${MIN_DIMENSION}" max="${MAX_DIMENSION}" value="${state.dimensiones?.width || ""}"/>
          <div class="form-text">Entre ${MIN_DIMENSION} y ${MAX_DIMENSION} cm</div>
        </div>
      </div>
    </div>
    <div class="mt-4">
      <button class="btn btn-primary btn-lg me-2" onclick="saveDimensiones()">Continuar</button>
      <button class="btn btn-outline-secondary" onclick="goBack()">Atrás</button>
    </div>
  `;
}

function renderResumen() {
	const container = document.getElementById("madu-content");
	if (!container) return;

	const { height, width } = state.dimensiones || {};
	const area = (height || 0) * (width || 0);
	const precio = parseNumber(state.producto_precio, 0);
	const subtotal = precio * (area / 10000); // Convertir cm² a m²

	container.innerHTML = `
    <div class="row justify-content-center">
      <div class="col-lg-8">
        <div class="text-center mb-4">
          <div class="mb-3">
            <i class="fas fa-check-circle fa-3x text-sand"></i>
          </div>
          <h2 class="fw-bold">Resumen del Pedido</h2>
          <p class="text-muted">Revisa los detalles de tu configuración antes de crear el presupuesto</p>
        </div>

        <div class="card border-0 shadow-sm overflow-hidden">
          <div class="card-body p-4 p-lg-5">
            <!-- Product Image Banner -->
            ${state.producto_imagen ? `
            <div class="text-center mb-4 pb-4 border-bottom">
              <img src="${escapeHtml(state.producto_imagen)}" alt="${escapeHtml(state.producto_nombre || 'Producto')}" 
                   class="img-fluid rounded shadow-sm" style="max-height: 200px; max-width: 100%;"/>
              <h4 class="fw-bold mt-3 mb-1">${escapeHtml(state.producto_nombre || state.producto)}</h4>
              <p class="text-sand fw-bold fs-4 mb-0">${precio.toFixed(2)}€/m²</p>
            </div>
            ` : ''}

            <div class="row g-4">
              <!-- Selección -->
              <div class="col-md-6">
                <div class="d-flex align-items-center mb-3">
                  <i class="fas fa-th-large fa-lg text-sand me-3"></i>
                  <h5 class="fw-bold mb-0">Selección</h5>
                </div>
                <dl class="row mb-0">
                  ${
						state.apertura_nombre
							? `
                  <dt class="col-sm-5 text-muted small">Apertura</dt>
                  <dd class="col-sm-7 fw-medium">${escapeHtml(state.apertura_nombre)}</dd>
                  `
							: ""
					}

                  ${
						state.modelo_nombre
							? `
                  <dt class="col-sm-5 text-muted small">Modelo</dt>
                  <dd class="col-sm-7 fw-medium">${escapeHtml(state.modelo_nombre)}</dd>
                  `
							: ""
					}

                  <dt class="col-sm-5 text-muted small">Producto</dt>
                  <dd class="col-sm-7 fw-medium">${escapeHtml(state.producto_nombre || state.producto)}</dd>
                </dl>
              </div>

              <!-- Dimensiones -->
              <div class="col-md-6">
                <div class="d-flex align-items-center mb-3">
                  <i class="fas fa-ruler-combined fa-lg text-sand me-3"></i>
                  <h5 class="fw-bold mb-0">Dimensiones</h5>
                </div>
                <dl class="row mb-0">
                  <dt class="col-sm-5 text-muted small">Altura</dt>
                  <dd class="col-sm-7 fw-medium"><strong>${escapeHtml(height)}</strong> cm</dd>

                  <dt class="col-sm-5 text-muted small">Anchura</dt>
                  <dd class="col-sm-7 fw-medium"><strong>${escapeHtml(width)}</strong> cm</dd>

                  <dt class="col-sm-5 text-muted small">Área total</dt>
                  <dd class="col-sm-7 fw-bold text-sand"><strong>${(area / 10000).toFixed(2)}</strong> m²</dd>
                </dl>
              </div>
            </div>

            <!-- Pricing Box -->
            ${
				state.producto_precio
					? `
            <div class="row mt-4">
              <div class="col-12">
                <div class="bg-gradient rounded-3 p-4" style="background: linear-gradient(135deg, #fdf9f2 0%, #fff 100%); border: 1px solid #f0e6d2;">
                  <div class="row align-items-center g-3">
                    <div class="col-md-6">
                      <p class="text-muted mb-1">Precio unitario</p>
                      <p class="fs-5 fw-bold mb-0">${precio.toFixed(2)}€<span class="small text-muted fw-normal">/m²</span></p>
                    </div>
                    <div class="col-md-6 text-md-end">
                      <p class="text-muted mb-1">Total estimado</p>
                      <p class="fs-2 fw-bold text-sand mb-0">${subtotal.toFixed(2)}€</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            `
					: ""
			}

            <hr class="my-4"/>

            <!-- Actions -->
            <div class="d-flex flex-column flex-sm-row gap-2 justify-content-between">
              <button class="btn btn-outline-secondary btn-lg" onclick="goBack()">
                <i class="fas fa-arrow-left me-2"></i> Atrás
              </button>
              <button class="btn btn-primary btn-lg px-5" onclick="crearPedido()">
                <i class="fas fa-file-alt me-2"></i> Crear presupuesto
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function crearPedido() {
	const { height, width } = state.dimensiones || {};

	api("create_quotation", {
		product_id: state.producto,
		height: height || 0,
		width: width || 0,
	}).then((res) => {
		if (handleError(res)) return;

		log("Presupuesto creado", { order_id: res.order_id, qty: res.qty });
		alert("Pedido creado: " + res.order_id);
		clearState();
		location.reload();
	});
}

function goBack() {
	if (state.step > 1) {
		const from = state.step;
		state.step--;
		logStepChange(from, state.step);
		saveState();
		render();
	}
}

function canGoToStep(step) {
	switch (step) {
		case 2:
			return !!state.apertura;
		case 3:
			return !!state.modelo;
		case 4:
			return !!state.producto;
		case 5:
			return state.dimensiones?.height && state.dimensiones?.width;
		default:
			return true;
	}
}

function initMaduApp() {
	const root = document.getElementById("madu-app");
	if (!root) return;

	log("App initializing");

	loadState();

	if (!canGoToStep(state.step)) {
		log("Invalid step, resetting to 1", { step: state.step });
		state.step = 1;
	}

	// Cargar atributos de filtros al iniciar (sin render)
	loadFilterAttributes();

	log("App ready", { step: state.step });
	render();
}

(function waitForApp() {
	const el = document.getElementById("madu-app");
	if (el) {
		initMaduApp();
	} else {
		setTimeout(waitForApp, 200);
	}
})();

function loadProducts(page = 1) {
	const attribute_value_ids = Object.values(state.filtros || {}).filter(Boolean);

	api("search_products", {
		category_ids: [state.apertura, state.modelo].filter(Boolean),
		attribute_value_ids,
		page: page,
		limit: 20,
	}).then((res) => {
		if (handleError(res)) {
			if (page === 1) {
				state.pagination.products = [];
				state.pagination.total_count = 0;
				state.pagination.has_next = false;
				renderProductsSection();
			}
			return;
		}

		const newProducts = res.products || [];
		const pagination = res.pagination || {};

		if (page === 1) {
			state.pagination.products = newProducts;
		} else {
			state.pagination.products = [...state.pagination.products, ...newProducts];
		}
		state.pagination.current_page = pagination.current_page || page;
		state.pagination.total_count = pagination.total_count || 0;
		state.pagination.has_next = pagination.has_next || false;
		state.pagination.loading_more = false;

		renderProductsSection();
	});
}

function loadMoreProducts() {
	if (state.pagination.loading_more || !state.pagination.has_next) return;

	state.pagination.loading_more = true;
	loadProducts(state.pagination.current_page + 1);
}

window.selectApertura = selectApertura;
window.selectModelo = selectModelo;
window.setFiltro = setFiltro;
window.goToStep = goToStep;
window.goBack = goBack;
window.selectProducto = selectProducto;
window.saveDimensiones = saveDimensiones;
window.crearPedido = crearPedido;
window.toggleFiltersSection = toggleFiltersSection;
window.loadMoreProducts = loadMoreProducts;

document.addEventListener("click", (e) => {
	const el = e.target.closest("[data-action]");
	if (!el) return;

	const action = el.dataset.action;
	log("Click", { action, target: el.dataset });

	switch (action) {
		case "select-apertura":
			selectApertura(parseInt(el.dataset.id), el.dataset.name);
			break;
		case "select-modelo":
			selectModelo(parseInt(el.dataset.id), el.dataset.name);
			break;
		case "select-producto":
			selectProducto(parseInt(el.dataset.id), el.dataset.name, el.dataset.price, el.dataset.image);
			break;
		case "save-dimensiones":
			saveDimensiones();
			break;
		case "crear-pedido":
			crearPedido();
			break;
	}
});
