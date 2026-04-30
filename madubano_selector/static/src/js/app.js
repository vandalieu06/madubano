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
	dimensiones: {
		height: null,
		width: null,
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
	const steps = ["Apertura-Serie", "Modelo", "Filtros", "Productos", "Dimensiones", "Resumen"];

	const container = document.getElementById("madu-stepper");
	if (!container) return;

	container.innerHTML = steps
		.map((s, i) => {
			const stepNum = i + 1;
			const active = state.step === stepNum ? "active" : "";
			const disabled = !canGoToStep(stepNum) ? "disabled" : "";
			const isFiltros = stepNum === 3;
			return `
			<div class="step-vertical ${active} ${disabled} d-flex align-items-center" data-step="${stepNum}" onclick="goToStep(${stepNum})">
				<span class="me-auto">${stepNum}. ${escapeHtml(s)}</span>
				${isFiltros ? `<i class="fa fa-chevron-down small ms-2 toggle-filters" onclick="toggleFilters(event)"></i>` : ""}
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

	// Mostrar sidebar de filtros en pasos 3 (Filtros) y 4 (Productos)
	const sidebar = document.getElementById("madu-filters-sidebar");
	if (sidebar) {
		if (stepNum === 3 || stepNum === 4) {
			sidebar.classList.remove("d-none");
			if (!filterAttributes) loadFilterAttributes();
			else renderFiltersSidebar();
		} else {
			sidebar.classList.add("d-none");
		}
	}

	render();
}

function toggleFilters(e) {
	e.stopPropagation();
	const sidebar = document.getElementById("madu-filters-sidebar");
	if (!sidebar) return;
	sidebar.classList.toggle("d-none");
	if (!sidebar.classList.contains("d-none")) {
		if (!filterAttributes) loadFilterAttributes();
		else renderFiltersSidebar();
	}
}

function loadFilterAttributes() {
	if (filterAttributes) {
		renderFiltersSidebar();
		return;
	}
	const category_ids = [state.apertura, state.modelo].filter(Boolean);
	api("get_attributes", { category_ids }).then((res) => {
		if (handleError(res)) return;
		filterAttributes = res;
		renderFiltersSidebar();
	});
}

function renderFiltersSidebar() {
	const container = document.getElementById("madu-filters-sidebar");
	if (!container || !filterAttributes) return;

	container.innerHTML = `
		<h6 class="fw-bold text-uppercase small mb-3 text-sand">Filtros</h6>
		${Object.keys(filterAttributes)
			.map((key) => {
				const safeKey = key.toLowerCase();
				return `
				<div class="mb-3">
					<label class="form-label small fw-bold">${escapeHtml(key)}</label>
					<select class="form-select form-select-sm" onchange="setFiltro('${escapeHtml(key)}', this.value)">
						<option value="">Todos</option>
						${(filterAttributes[key] || [])
							.map(
								(v) => `
							<option value="${escapeAttr(v.id)}" ${state.filtros[safeKey] == v.id ? "selected" : ""}>
								${escapeHtml(v.name)}
							</option>
						`,
							)
							.join("")}
					</select>
				</div>
			`;
			})
			.join("")}
	`;
	log("Filters sidebar rendered");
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
			renderProductos();
			break;
		case 5:
			renderDimensiones();
			break;
		case 6:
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
                  ${c.image ? `<img src="${c.image}" class="img-fluid" style="max-height: 100%; max-width: 100%; object-fit: contain;" alt="${escapeAttr(c.name)}" />` : ''}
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

	// Mostrar sidebar de filtros y cargar atributos si no están cargados
	const sidebar = document.getElementById("madu-filters-sidebar");
	if (sidebar) sidebar.classList.remove("d-none");
	if (!filterAttributes) {
		loadFilterAttributes();
	} else {
		renderFiltersSidebar();
	}

	container.innerHTML = `
    <h2>Filtros</h2>
    <p class="text-muted">Usa el panel de filtros en el sidebar izquierdo para refinar tu búsqueda.</p>
    <button class="btn btn-primary" onclick="goProductos()">Ver productos</button>
  `;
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

		// Actualizar productos automáticamente si estamos en paso 4
		if (state.step === 4) {
			renderProductos();
		}
	}, 300);
}

function goProductos() {
	const from = state.step;
	state.step = 4;
	logStepChange(from, 4);
	saveState();
	render();
}

function renderProductos() {
	const container = document.getElementById("madu-content");
	if (!container) return;

	setLoading(container, "Buscando productos...");

	const attribute_value_ids = Object.values(state.filtros || {}).filter(Boolean);

	api("search_products", {
		category_ids: [state.apertura, state.modelo].filter(Boolean),
		attribute_value_ids,
	}).then((res) => {
		if (handleError(res)) return;

		log("Products found", { count: res.products?.length || 0 });

		if (!res.products || res.products.length === 0) {
			container.innerHTML = `
        <h2>Productos</h2>
        <p>No se encontraron productos con esos filtros.</p>
        <button class="btn btn-outline-secondary" onclick="goBack()">Atrás</button>
      `;
			return;
		}

		container.innerHTML = `
      <h2 class="mb-4">Productos</h2>
      <div class="row row-cols-1 row-cols-md-3 g-4">
        ${res.products
			.map(
				(p) => `
            <div class="col">
              <div class="card h-100 shadow-sm border-0" data-action="select-producto" data-id="${escapeAttr(p.id)}" data-name="${escapeAttr(p.name)}" data-price="${escapeAttr(p.price)}" style="cursor: pointer;">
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
    `;
	});
}

function selectProducto(id, name, price) {
	const validId = parseNumber(id, 0);
	if (!validId) return;
	const from = state.step;
	state.producto = validId;
	state.producto_nombre = name || null;
	state.producto_precio = price || null;
	state.step = 5;
	logStepChange(from, 5);
	log("Producto selected", { id: validId, name, price });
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
	state.step = 6;
	logStepChange(from, 6);
	log("Dimensiones saved", { height, width });
	saveState();
	render();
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
        <h2 class="mb-4 fw-bold">Resumen del Pedido</h2>
        <div class="card border-0 shadow-sm">
          <div class="card-body p-4">
            <div class="row g-4">
              <div class="col-md-6">
                <h5 class="fw-bold mb-3 text-sand">Selección</h5>
                <dl class="row mb-0">
                  ${
						state.apertura_nombre
							? `
                  <dt class="col-sm-4 text-muted">Apertura</dt>
                  <dd class="col-sm-8 fw-medium">${escapeHtml(state.apertura_nombre)}</dd>
                  `
							: ""
					}

                  ${
						state.modelo_nombre
							? `
                  <dt class="col-sm-4 text-muted">Modelo</dt>
                  <dd class="col-sm-8 fw-medium">${escapeHtml(state.modelo_nombre)}</dd>
                  `
							: ""
					}

                  <dt class="col-sm-4 text-muted">Producto</dt>
                  <dd class="col-sm-8 fw-medium">${escapeHtml(state.producto_nombre || state.producto)}</dd>
                </dl>
              </div>
              <div class="col-md-6">
                <h5 class="fw-bold mb-3 text-sand">Dimensiones</h5>
                <dl class="row mb-0">
                  <dt class="col-sm-4 text-muted">Altura</dt>
                  <dd class="col-sm-8 fw-medium">${escapeHtml(height)} cm</dd>

                  <dt class="col-sm-4 text-muted">Anchura</dt>
                  <dd class="col-sm-8 fw-medium">${escapeHtml(width)} cm</dd>

                  <dt class="col-sm-4 text-muted">Área</dt>
                  <dd class="col-sm-8 fw-medium">${escapeHtml(area)} cm² (${(area / 10000).toFixed(2)} m²)</dd>
                </dl>
              </div>
            </div>
            ${
				state.producto_precio
					? `
            <div class="row mt-4">
              <div class="col-12">
                <div class="bg-light rounded p-3">
                  <div class="d-flex justify-content-between align-items-center">
                    <span class="fw-bold">Precio unitario:</span>
                    <span class="fs-5">${precio.toFixed(2)}€/m²</span>
                  </div>
                  <div class="d-flex justify-content-between align-items-center mt-2 pt-2 border-top">
                    <span class="fw-bold fs-5">Total estimado:</span>
                    <span class="fw-bold fs-4 text-sand">${subtotal.toFixed(2)}€</span>
                  </div>
                </div>
              </div>
            </div>
            `
					: ""
			}
            <hr class="my-4"/>
            <div class="d-flex gap-2 justify-content-between">
              <button class="btn btn-outline-secondary" onclick="goBack()">
                <i class="fas fa-arrow-left"></i> Atrás
              </button>
              <button class="btn btn-primary btn-lg px-5" onclick="crearPedido()">
                Crear presupuesto <i class="fas fa-arrow-right"></i>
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
			return true;
		case 5:
			return !!state.producto;
		case 6:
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

	// Cargar atributos de filtros al iniciar
	if (!filterAttributes) {
		const category_ids = [state.apertura, state.modelo].filter(Boolean);
		api("get_attributes", { category_ids }).then((res) => {
			if (!handleError(res)) {
				filterAttributes = res;
				// Si estamos en paso 3 o el sidebar está visible, renderizar
				const sidebar = document.getElementById("madu-filters-sidebar");
				if (sidebar && !sidebar.classList.contains("d-none")) {
					renderFiltersSidebar();
				}
			}
		});
	}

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

window.selectApertura = selectApertura;
window.selectModelo = selectModelo;
window.setFiltro = setFiltro;
window.goProductos = goProductos;
window.goToStep = goToStep;
window.goBack = goBack;
window.selectProducto = selectProducto;
window.saveDimensiones = saveDimensiones;
window.crearPedido = crearPedido;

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
			selectProducto(parseInt(el.dataset.id), el.dataset.name, el.dataset.price);
			break;
		case "go-productos":
			goProductos();
			break;
		case "save-dimensiones":
			saveDimensiones();
			break;
		case "crear-pedido":
			crearPedido();
			break;
	}
});
