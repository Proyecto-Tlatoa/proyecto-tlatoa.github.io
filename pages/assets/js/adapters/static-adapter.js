/* Proyecto Tlatoa — DataAdapter Estático (100% cliente sobre ./data/*.json para GitHub Pages) */
(function (global) {
    'use strict';

    const CACHE = {};
    const U = () => global.TlatoaUtils;

    async function loadJson(file) {
        if (CACHE[file]) return CACHE[file];
        const resp = await fetch(`./data/${file}`, { headers: { Accept: 'application/json' } });
        if (!resp.ok) throw new Error(`No se pudo cargar ./data/${file} (HTTP ${resp.status})`);
        const data = await resp.json();
        CACHE[file] = data;
        return data;
    }

    function slugify(str) {
        return U().normalizeText(str).replace(/[^a-z0-9\s-]/g, '').replace(/[-\s]+/g, '-');
    }

    function mapIndexItem(it) {
        return {
            slug: it.s,
            nombre_completo: it.n,
            nombre_natural: it.n,
            partido: it.p || 'Sin datos',
            partido_color: it.c || '#59616B',
            cargo: it.r || 'Servidor Público',
            cargo_resumen: it.r || 'Servidor Público',
            categoria: it.k || 'diputado_federal',
            camara: it.ca || '',
            entidad: it.e || 'México',
            entidad_slug: slugify(it.e || 'mexico'),
            municipio_alcalde: it.m || '',
            legislatura: Number(it.l || 0),
            es_activo: Boolean(it.a),
            foto_url: it.f || '',
            fuente_url: it.u || '',
            ultimo_grado_estudios: it.ga || 'Sin datos',
            grado_codigo: it.g || 'sin_registro',
            disciplina: it.d || 'General / Diversa',
            institucion_tipo: it.it || 'No especificada',
            periodo: it.pe || '',
            nivel: it.ni || '',
            _norm: U().normalizeText(`${it.n} ${it.p} ${it.r} ${it.e} ${it.m || ''}`),
        };
    }

    async function getSearchPool() {
        if (CACHE._pool) return CACHE._pool;
        const raw = await loadJson('search_index.json');
        CACHE._pool = raw.map(mapIndexItem);
        return CACHE._pool;
    }

    function filterExploradorItems(items, p) {
        const qNorm = U().normalizeText(p.q || '');
        return items.filter((it) => {
            if (qNorm && !it._norm.includes(qNorm)) return false;
            if (p.nivel && p.nivel !== 'todos' && (it.nivel_tipo || '').toLowerCase() !== p.nivel.toLowerCase()) return false;
            if (p.cargo && p.cargo !== 'todos' && (it.cargo_tipo || '').toLowerCase() !== p.cargo.toLowerCase()) return false;
            if (p.entidad && p.entidad !== 'todos' && it.entidad_slug !== slugify(p.entidad)) return false;
            if (p.partido && p.partido !== 'todos' && !(it.partido_slug || '').includes(slugify(p.partido))) return false;
            if (p.transicion === 'con_cambio' && !it.tiene_transicion) return false;
            if (p.transicion === 'sin_cambio' && it.tiene_transicion) return false;
            if (p.principio && p.principio !== 'todos' && (it.principio_tipo || '') !== p.principio) return false;
            if (p.licencia === 'en_funciones' && it.licencia_tipo !== 'en_funciones') return false;
            if (p.licencia === 'con_licencia' && it.licencia_tipo !== 'con_licencia') return false;
            if (p.licencia === 'suplentes' && it.licencia_tipo !== 'suplente') return false;
            if (p.reeleccion === 'reelecto' && !it.es_reelecto) return false;
            if (p.reeleccion === 'primer_periodo' && it.es_reelecto) return false;
            if (p.periodo === 'actuales' && !it.es_actual) return false;
            if (p.periodo === 'lxvi' && Number(it.legislatura) !== 66) return false;
            if (p.periodo === 'historico' && it.es_actual) return false;
            if (p.educacion && p.educacion !== 'todos' && (it.grado_codigo || '') !== p.educacion) return false;
            return true;
        });
    }

    const StaticAdapter = {
        mode: 'static',
        supportsWrite: false,

        async getMapaData(leg) {
            const [estData, paths] = await Promise.all([loadJson('estados.json'), loadJson('mexico_paths.json')]);
            return Object.assign({}, estData, { legislatura: leg || estData.legislatura || 66, mexico_paths: paths });
        },

        async listEstados() {
            const estData = await loadJson('estados.json');
            return estData.estados_lista || [];
        },

        async getEstadoDetail(slug) {
            const [estData, pool] = await Promise.all([loadJson('estados.json'), getSearchPool()]);
            const norm = slugify(slug);
            const base = (estData.estados_lista || []).find((e) => e.slug === norm);
            if (!base) throw new Error('Estado no encontrado');
            const pols = pool.filter((p) => p.entidad_slug === norm && (p.categoria === 'diputado_federal' || p.categoria === 'senador'));
            return Object.assign({}, base, {
                diputados: pols.filter((p) => p.categoria === 'diputado_federal'),
                senadores: pols.filter((p) => p.categoria === 'senador'),
                todos: pols,
            });
        },

        async listPoliticos(params) {
            const pool = await getSearchPool();
            const lim = Number(params && params.limite) || 50;
            return pool.filter((p) => {
                if (params && params.estado && p.entidad_slug !== slugify(params.estado)) return false;
                if (params && params.camara && !U().normalizeText(p.cargo).includes(U().normalizeText(params.camara))) return false;
                return true;
            }).slice(0, lim);
        },

        async queryDirectorio(params) {
            const pool = await getSearchPool();
            const qNorm = U().normalizeText((params && params.q) || '');
            const leg = Number((params && params.leg) || 0);
            const cargo = (params && params.cargo) || 'todos';
            const estado = (params && params.estado) || 'todos';
            const partido = (params && params.partido) || 'todos';
            const soloActivos = params && (params.activo === '1' || params.activo === true || params.activo === 'true');
            const filtered = pool.filter((p) => {
                if (qNorm && !p._norm.includes(qNorm)) return false;
                if (leg > 0 && p.legislatura !== leg) return false;
                if (soloActivos && !p.es_activo) return false;
                if (cargo !== 'todos' && p.categoria !== cargo) return false;
                if (estado !== 'todos' && p.entidad_slug !== slugify(estado)) return false;
                if (partido !== 'todos' && !slugify(p.partido).includes(slugify(partido))) return false;
                return true;
            });
            const page = Math.max(1, Number((params && params.page) || 1));
            const limit = Math.max(1, Number((params && params.limit) || 32));
            const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
            const offset = (page - 1) * limit;
            return { items: filtered.slice(offset, offset + limit), total: filtered.length, page, total_pages: totalPages, has_more: page < totalPages };
        },

        async getPoliticoDetail(slug) {
            const pool = await getSearchPool();
            const found = pool.find((p) => p.slug === slug);
            if (!found) throw new Error('Actor público no encontrado');
            return Object.assign({}, found, {
                camara: found.camara || found.cargo,
                trayectoria: found.periodo ? [{ cargo: found.cargo, partido: found.partido, periodo: found.periodo, entidad: found.entidad, es_activo: found.es_activo, fuente_url: found.fuente_url }] : [],
                comisiones: [],
                iniciativas: [],
            });
        },

        async buscarRapido(q) {
            const pool = await getSearchPool();
            const qNorm = U().normalizeText(q);
            const hits = pool.filter((p) => p._norm.includes(qNorm)).slice(0, 20).map((p) => ({
                slug: p.slug,
                nombre: p.nombre_completo,
                camara: p.cargo,
                partido: p.partido,
                entidad: p.entidad,
                url: `#directorio?slug=${encodeURIComponent(p.slug)}`,
            }));
            return { query: q, total: hits.length, resultados: hits };
        },

        async queryExplorador(params) {
            const raw = await loadJson('explorador_index.json');
            if (!CACHE._expNorm) {
                raw.forEach((it) => {
                    it._norm = U().normalizeText(`${it.nombre} ${it.cargo} ${it.entidad} ${it.municipio || ''} ${it.partido_actual}`);
                });
                CACHE._expNorm = true;
            }
            const filtered = filterExploradorItems(raw, params || {});
            const page = Math.max(1, Number((params && params.page) || 1));
            const limit = Math.max(1, Number((params && params.limit) || 50));
            const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
            const offset = (page - 1) * limit;
            return {
                ok: true,
                page,
                limit,
                total_catalogo: raw.length,
                total_filtrados: filtered.length,
                total_paginas: totalPages,
                has_more: page < totalPages,
                kpis: {
                    total: filtered.length,
                    con_transicion: filtered.filter((x) => x.tiene_transicion).length,
                    con_licencia: filtered.filter((x) => x.licencia_tipo === 'con_licencia').length,
                    plurinominales: filtered.filter((x) => x.principio_tipo === 'plurinominal').length,
                    mayoria: filtered.filter((x) => x.principio_tipo === 'mayoria').length,
                    reelectos: filtered.filter((x) => x.es_reelecto).length,
                },
                items: filtered.slice(offset, offset + limit),
            };
        },

        async exportExploradorStaticCsv(params) {
            const res = await this.queryExplorador(Object.assign({}, params, { page: 1, limit: 5000 }));
            const headers = ['Nombre', 'Cargo', 'Nivel', 'Entidad', 'Partido', 'Principio', 'Estatus', 'Fuente'];
            const rows = (res.items || []).map((x) => [x.nombre, x.cargo, x.nivel, x.entidad, x.partido_actual, x.principio_eleccion, x.estatus_licencia, x.fuente_url]);
            U().exportCsvClient(headers, rows, 'proyecto_tlatoa_explorador.csv');
        },

        async queryEstudios(params) {
            const pool = await getSearchPool();
            const qNorm = U().normalizeText((params && params.q) || '');
            const cat = (params && params.categoria) || 'todos';
            const estado = (params && params.estado) || 'todos';
            const partido = (params && params.partido) || 'todos';
            const base = pool.filter((p) => {
                if (qNorm && !p._norm.includes(qNorm)) return false;
                if (estado !== 'todos' && p.entidad_slug !== slugify(estado)) return false;
                if (partido !== 'todos' && !slugify(p.partido).includes(slugify(partido))) return false;
                if (params && params.disciplina && params.disciplina !== 'todas' && p.disciplina !== params.disciplina) return false;
                if (params && params.institucion && params.institucion !== 'todas' && p.institucion_tipo !== params.institucion) return false;
                if (params && (params.activo === '1' || params.activo === 'true') && !p.es_activo) return false;
                return true;
            });
            const groupOf = (g) => (g === 'doctorado' || g === 'maestria' ? 'posgrados' : (g === 'licenciatura' ? 'licenciatura' : 'media-trunca'));
            const pos = base.filter((p) => groupOf(p.grado_codigo) === 'posgrados').length;
            const lic = base.filter((p) => groupOf(p.grado_codigo) === 'licenciatura').length;
            const med = base.filter((p) => groupOf(p.grado_codigo) === 'media-trunca').length;
            const items = base.filter((p) => cat === 'todos' || groupOf(p.grado_codigo) === cat);
            const page = Math.max(1, Number((params && params.page) || 1));
            const limit = Math.max(1, Number((params && params.limit) || 32));
            const totalPages = Math.max(1, Math.ceil(items.length / limit));
            const u = base.length || 1;
            return {
                ok: true,
                page,
                limit,
                total_filtrados: items.length,
                total_universo: base.length,
                total_pages: totalPages,
                has_more: page < totalPages,
                items: items.slice((page - 1) * limit, page * limit),
                stats: {
                    total: base.length,
                    posgrados: pos,
                    pct_posgrados: Math.round((pos / u) * 1000) / 10,
                    licenciaturas: lic,
                    pct_licenciaturas: Math.round((lic / u) * 1000) / 10,
                    media_trunca: med,
                    pct_media_trunca: Math.round((med / u) * 1000) / 10,
                },
            };
        },

        async listComisiones(leg) {
            const data = await loadJson('comisiones.json');
            return { legislatura: leg || 66, total: (data.comisiones || []).length, comisiones: data.comisiones || [] };
        },

        async getComisionDetail(slug) {
            const data = await loadJson('comisiones.json');
            const found = (data.comisiones || []).find((c) => c.slug === slug);
            if (!found) throw new Error('Comisión no encontrada');
            return found;
        },

        async listPresidentes() {
            return loadJson('presidentes.json');
        },

        async getPresidenteDetail(slug) {
            const data = await loadJson('presidentes.json');
            const pres = (data.presidentes || []).find((p) => p.slug === slug);
            if (!pres) throw new Error('Presidente no encontrado');
            return { ok: true, semaforo: data.semaforo || {}, presidente: pres };
        },

        async submitReporte() {
            return { ok: false, staticMode: true, error: 'Modo consulta estática: el envío de reportes requiere el servidor local.' };
        },

        async uploadActa() {
            return { ok: false, staticMode: true, error: 'Modo consulta estática: la carga y sanitización de actas requiere el servidor local.' };
        },
    };

    global.TlatoaAdapter = StaticAdapter;
})(window);
