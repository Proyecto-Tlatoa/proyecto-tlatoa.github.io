/* Proyecto Tlatoa — DataAdapter Dinámico (conectado a todos los endpoints FastAPI) */
(function (global) {
    'use strict';

    const BASE_URL = '';

    async function fetchJson(path, options) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 18000);
        const opts = Object.assign({ headers: { Accept: 'application/json' } }, options || {});
        if (!opts.signal) opts.signal = controller.signal;
        try {
            const resp = await fetch(BASE_URL + path, opts);
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                const msg = data.detail || data.error || `Error HTTP ${resp.status}`;
                const err = new Error(msg);
                err.status = resp.status;
                err.payload = data;
                throw err;
            }
            return data;
        } finally {
            clearTimeout(timeoutId);
        }
    }

    function qs(params) {
        const sp = new URLSearchParams();
        Object.keys(params || {}).forEach((k) => {
            const v = params[k];
            if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
        });
        const s = sp.toString();
        return s ? `?${s}` : '';
    }

    const ApiAdapter = {
        mode: 'api',
        supportsWrite: true,

        async getMapaData(leg) {
            return fetchJson(`/api/mapa${qs({ leg: leg || 66 })}`);
        },

        async listEstados(leg) {
            return fetchJson(`/api/estados${qs({ leg: leg || 66 })}`);
        },

        async getEstadoDetail(slug, leg) {
            return fetchJson(`/api/estados/${encodeURIComponent(slug)}${qs({ leg: leg || 66 })}`);
        },

        async listPoliticos(params) {
            return fetchJson(`/api/politicos${qs(params)}`);
        },

        async queryDirectorio(params) {
            const res = await fetchJson(`/partials/politicos${qs(params)}`);
            return {
                items: res.items || [],
                total: res.total_filtrados || 0,
                page: res.page || 1,
                total_pages: res.total_pages || 1,
                has_more: Boolean(res.has_more),
            };
        },

        async getPoliticoDetail(slug, leg) {
            return fetchJson(`/api/politicos/${encodeURIComponent(slug)}${qs({ leg })}`);
        },

        async buscarRapido(q, leg) {
            return fetchJson(`/api/buscar${qs({ q, leg: leg || 66 })}`);
        },

        async queryExplorador(params) {
            return fetchJson(`/api/explorador${qs(params)}`);
        },

        getExploradorCsvUrl(params) {
            return `${BASE_URL}/api/explorador/exportar.csv${qs(params)}`;
        },

        async queryEstudios(params) {
            return fetchJson(`/api/estudios${qs(params)}`);
        },

        async listComisiones(leg) {
            return fetchJson(`/api/comisiones${qs({ leg: leg === 0 ? 0 : (leg || 66) })}`);
        },

        async getComisionDetail(slug, leg) {
            return fetchJson(`/api/comisiones/${encodeURIComponent(slug)}${qs({ leg })}`);
        },

        async listPresidentes() {
            return fetchJson('/api/presidentes');
        },

        async getPresidenteDetail(slug) {
            return fetchJson(`/api/presidentes/${encodeURIComponent(slug)}`);
        },

        async submitReporte(payload) {
            return fetchJson('/api/reportar-anomalia', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify(payload),
            });
        },

        async uploadActa(formData) {
            return fetchJson('/api/electoral/actas', {
                method: 'POST',
                headers: { Accept: 'application/json' },
                body: formData,
            });
        },
    };

    global.TlatoaAdapter = ApiAdapter;
})(window);
