/* Proyecto Tlatoa — Vista Directorio Nacional Editorial (Bandas Alternas, Ordenamiento y Tarjetas/Tabla) */
(function (global) {
    'use strict';

    const U = () => global.TlatoaUtils;
    const I = () => global.TlatoaIcons;
    const A = () => global.TlatoaAdapter;
    const D = () => global.TlatoaDialogs;

    const CARGOS = [
        ['todos', 'Todos los cargos'],
        ['presidente', 'Presidencia'],
        ['gobernador', 'Gobernatura'],
        ['senador', 'Senaduría'],
        ['diputado_federal', 'Diputación Federal'],
        ['alcalde', 'Alcaldía / Municipio'],
        ['diputado_local', 'Congreso Local'],
    ];

    async function render(container, state) {
        const filters = {
            q: state.query || '',
            leg: state.leg || 0,
            cargo: state.category || 'todos',
            estado: state.sub || 'todos',
            partido: state.party || 'todos',
            activo: state.active || '',
            page: Number(state.page || 1),
            limit: 32,
        };
        let viewMode = 'cards';
        let sortBy = 'nombre';
        let sortDir = 1;

        const estados = await A().listEstados(66).catch(() => []);

        container.innerHTML = `
            <section class="tl-band tl-band-white" aria-labelledby="dirHeading">
                <div class="tl-container">
                    <div class="tl-section-head">
                        <div>
                            <span class="tl-kicker">Catálogo Nacional</span>
                            <h1 id="dirHeading">Directorio de Representantes Públicos</h1>
                        </div>
                        <div class="tl-tabs">
                            <button type="button" id="btnViewCards" class="tl-tab is-active" aria-pressed="true">${I().svg('grid', 15)} Tarjetas</button>
                            <button type="button" id="btnViewList" class="tl-tab" aria-pressed="false">${I().svg('list', 15)} Tabla</button>
                        </div>
                    </div>

                    <details class="tl-details-filters" open>
                        <summary>Filtros de búsqueda y exportación</summary>
                        <div class="tl-filter-grid" style="margin-top:0.75rem;">
                            <div>
                                <label class="tl-field-label" for="dirSearch">Buscar por nombre, cargo o municipio</label>
                                <input id="dirSearch" type="search" class="tl-input" value="${U().escapeHtml(filters.q)}" placeholder="Ej. García, Guadalajara…">
                            </div>
                            <div>
                                <label class="tl-field-label" for="dirCargo">Cargo</label>
                                <select id="dirCargo" class="tl-select">
                                    ${CARGOS.map(([v, l]) => `<option value="${v}" ${filters.cargo === v ? 'selected' : ''}>${l}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="tl-field-label" for="dirEstado">Entidad federativa</label>
                                <select id="dirEstado" class="tl-select">
                                    <option value="todos">Todas las entidades (32)</option>
                                    ${(estados || []).map((e) => `<option value="${U().escapeHtml(e.slug || e.nombre)}" ${filters.estado === e.slug || filters.estado === e.nombre ? 'selected' : ''}>${U().escapeHtml(e.nombre)}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label class="tl-field-label" for="dirPartido">Partido político</label>
                                <select id="dirPartido" class="tl-select">
                                    <option value="todos">Todos los partidos</option>
                                    ${['Morena', 'PAN', 'PRI', 'PVEM', 'PT', 'Movimiento Ciudadano', 'PRD', 'Independiente'].map((p) => `<option value="${U().escapeHtml(p)}" ${filters.partido === p ? 'selected' : ''}>${U().escapeHtml(p)}</option>`).join('')}
                                </select>
                            </div>
                        </div>
                        <div class="tl-toolbar">
                            <label style="display:inline-flex;align-items:center;gap:0.45rem;font-size:0.88rem;cursor:pointer;">
                                <input id="dirActivo" type="checkbox" ${filters.activo === '1' ? 'checked' : ''}> Solo en funciones actualmente
                            </label>
                            <div class="tl-card-meta">
                                <button type="button" id="btnDirCsv" class="tl-btn tl-btn-compact">${I().svg('download', 15)} CSV</button>
                                <button type="button" id="btnDirJson" class="tl-btn tl-btn-compact">${I().svg('download', 15)} JSON</button>
                                <button type="button" id="btnDirReset" class="tl-btn tl-btn-compact">Limpiar</button>
                            </div>
                        </div>
                    </details>
                </div>
            </section>

            <section class="tl-band tl-band-paper">
                <div class="tl-container">
                    <div id="dirStatsBar" class="tl-muted" style="margin-bottom:0.9rem;" aria-live="polite">Cargando…</div>
                    <div id="dirResults">${U().renderSkeletonCards(6)}</div>
                    <div id="dirPagination" class="tl-pagination"></div>
                </div>
            </section>
        `;

        const resultsEl = document.getElementById('dirResults');
        const statsEl = document.getElementById('dirStatsBar');
        const pagEl = document.getElementById('dirPagination');
        let lastItems = [];

        function paintItems(items) {
            const sorted = [...items].sort((a, b) => {
                const va = U().normalizeText(sortBy === 'nombre' ? (a.nombre_natural || a.nombre_completo) : (a[sortBy] || ''));
                const vb = U().normalizeText(sortBy === 'nombre' ? (b.nombre_natural || b.nombre_completo) : (b[sortBy] || ''));
                return va.localeCompare(vb) * sortDir;
            });

            if (viewMode === 'cards') {
                resultsEl.innerHTML = `<div class="tl-grid tl-grid-3">${sorted.map((p) => {
                    const nom = U().formatDisplayName(p.nombre_natural || p.nombre_completo);
                    return `<article class="tl-card"><div class="tl-card-head">${U().renderAvatar(nom, p.foto_url, U().getEditorialPartyColor(p.partido), 48, A().mode)}<div class="tl-card-head-text"><h2 class="tl-card-title"><button type="button" class="tl-link-btn" data-open-politico="${U().escapeHtml(p.slug)}"><strong>${U().escapeHtml(nom)}</strong></button></h2><p class="tl-card-subtitle">${U().escapeHtml(p.cargo_resumen || p.cargo)}</p></div></div><div class="tl-card-meta">${U().renderPartyBadge(p.partido)}<span class="tl-pill">${U().escapeHtml(p.entidad || 'México')}</span><span class="tl-pill ${p.es_activo ? 'tl-pill-ok' : 'tl-pill-muted'}">${p.es_activo ? 'En funciones' : 'Histórico'}</span></div></article>`;
                }).join('')}</div>`;
            } else {
                const arrow = (col) => (sortBy === col ? (sortDir > 0 ? '↑' : '↓') : '↕');
                resultsEl.innerHTML = `<div class="tl-table-wrap"><table class="tl-table"><thead><tr><th><button type="button" class="tl-sort-btn" data-sort="nombre">Nombre ${arrow('nombre')}</button></th><th><button type="button" class="tl-sort-btn" data-sort="cargo">Cargo ${arrow('cargo')}</button></th><th><button type="button" class="tl-sort-btn" data-sort="partido">Partido ${arrow('partido')}</button></th><th><button type="button" class="tl-sort-btn" data-sort="entidad">Entidad ${arrow('entidad')}</button></th><th>Estatus</th></tr></thead><tbody>${sorted.map((p) => {
                    const nom = U().formatDisplayName(p.nombre_natural || p.nombre_completo);
                    return `<tr><td data-label="Nombre"><button type="button" class="tl-link-btn" data-open-politico="${U().escapeHtml(p.slug)}"><strong>${U().escapeHtml(nom)}</strong></button></td><td data-label="Cargo">${U().escapeHtml(p.cargo || '')}</td><td data-label="Partido">${U().renderPartyBadge(p.partido)}</td><td data-label="Entidad">${U().escapeHtml(p.entidad || 'México')}</td><td data-label="Estatus"><span class="tl-pill ${p.es_activo ? 'tl-pill-ok' : 'tl-pill-muted'}">${p.es_activo ? 'En funciones' : 'Histórico'}</span></td></tr>`;
                }).join('')}</tbody></table></div>`;
                resultsEl.querySelectorAll('[data-sort]').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        const col = btn.getAttribute('data-sort');
                        if (sortBy === col) sortDir *= -1;
                        else { sortBy = col; sortDir = 1; }
                        paintItems(lastItems);
                    });
                });
            }
        }

        async function load() {
            resultsEl.innerHTML = U().renderSkeletonCards(6);
            try {
                const res = await A().queryDirectorio(filters);
                lastItems = res.items || [];
                statsEl.innerHTML = `Mostrando <strong class="tl-tabular">${lastItems.length}</strong> de <strong class="tl-tabular">${U().formatNumber(res.total)}</strong> registros (página ${res.page} de ${res.total_pages}).`;

                if (!lastItems.length) {
                    resultsEl.innerHTML = U().renderEmptyState('Sin resultados para estos filtros', 'Prueba ampliando la búsqueda o limpiando los filtros.', 'id="btnEmptyReset"');
                    const br = document.getElementById('btnEmptyReset');
                    if (br) br.addEventListener('click', resetAll);
                    pagEl.innerHTML = '';
                    return;
                }

                paintItems(lastItems);

                pagEl.innerHTML = `
                    <button type="button" class="tl-btn" id="btnDirPrev" ${res.page <= 1 ? 'disabled' : ''}>← Anterior</button>
                    <span class="tl-muted tl-tabular">Página ${res.page} / ${res.total_pages}</span>
                    <button type="button" class="tl-btn" id="btnDirNext" ${!res.has_more ? 'disabled' : ''}>Siguiente →</button>
                `;
                document.getElementById('btnDirPrev').addEventListener('click', () => { filters.page -= 1; load(); });
                document.getElementById('btnDirNext').addEventListener('click', () => { filters.page += 1; load(); });
            } catch (err) {
                resultsEl.innerHTML = U().renderErrorState(err.message, 'id="btnDirRetry"');
                const br = document.getElementById('btnDirRetry');
                if (br) br.addEventListener('click', load);
            }
        }

        function resetAll() {
            filters.q = ''; filters.cargo = 'todos'; filters.estado = 'todos'; filters.partido = 'todos'; filters.activo = ''; filters.page = 1;
            document.getElementById('dirSearch').value = '';
            document.getElementById('dirCargo').value = 'todos';
            document.getElementById('dirEstado').value = 'todos';
            document.getElementById('dirPartido').value = 'todos';
            document.getElementById('dirActivo').checked = false;
            load();
        }

        let t = null;
        document.getElementById('dirSearch').addEventListener('input', (e) => {
            clearTimeout(t);
            t = setTimeout(() => { filters.q = e.target.value.trim(); filters.page = 1; load(); }, 220);
        });
        document.getElementById('dirCargo').addEventListener('change', (e) => { filters.cargo = e.target.value; filters.page = 1; load(); });
        document.getElementById('dirEstado').addEventListener('change', (e) => { filters.estado = e.target.value; filters.page = 1; load(); });
        document.getElementById('dirPartido').addEventListener('change', (e) => { filters.partido = e.target.value; filters.page = 1; load(); });
        document.getElementById('dirActivo').addEventListener('change', (e) => { filters.activo = e.target.checked ? '1' : ''; filters.page = 1; load(); });
        document.getElementById('btnDirReset').addEventListener('click', resetAll);

        document.getElementById('btnViewCards').addEventListener('click', (e) => {
            viewMode = 'cards';
            e.currentTarget.classList.add('is-active'); e.currentTarget.setAttribute('aria-pressed', 'true');
            document.getElementById('btnViewList').classList.remove('is-active'); document.getElementById('btnViewList').setAttribute('aria-pressed', 'false');
            paintItems(lastItems);
        });
        document.getElementById('btnViewList').addEventListener('click', (e) => {
            viewMode = 'list';
            e.currentTarget.classList.add('is-active'); e.currentTarget.setAttribute('aria-pressed', 'true');
            document.getElementById('btnViewCards').classList.remove('is-active'); document.getElementById('btnViewCards').setAttribute('aria-pressed', 'false');
            paintItems(lastItems);
        });

        document.getElementById('btnDirCsv').addEventListener('click', () => {
            const rows = lastItems.map((p) => [p.nombre_natural || p.nombre_completo, p.cargo, p.partido, p.entidad, p.es_activo ? 'En funciones' : 'Histórico', p.fuente_url]);
            U().exportCsvClient(['Nombre', 'Cargo', 'Partido', 'Entidad', 'Estatus', 'Fuente_URL'], rows, 'tlatoa_directorio.csv');
        });
        document.getElementById('btnDirJson').addEventListener('click', () => U().exportJsonClient(lastItems, 'tlatoa_directorio.json'));

        if (state.slug) D().openPoliticoDetail(state.slug, filters.leg || null);
        load();
    }

    global.TlatoaCatalogView = { render };
})(window);
