/* Proyecto Tlatoa — Vista Explorador Multivariable Editorial */
(function (global) {
    'use strict';

    const U = () => global.TlatoaUtils;
    const I = () => global.TlatoaIcons;
    const A = () => global.TlatoaAdapter;

    async function render(container, state) {
        const filters = {
            q: state.query || '',
            nivel: 'todos',
            cargo: state.category || 'todos',
            entidad: state.sub || 'todos',
            partido: state.party || 'todos',
            transicion: 'todos',
            principio: 'todos',
            licencia: 'todos',
            reeleccion: 'todos',
            periodo: 'todos',
            educacion: 'todos',
            page: 1,
            limit: 40,
        };

        const estados = await A().listEstados(66).catch(() => []);

        container.innerHTML = `
            <section class="tl-band tl-band-white" aria-labelledby="expHeading">
                <div class="tl-container">
                    <div class="tl-section-head">
                        <div>
                            <span class="tl-kicker">Auditoría Ciudadana Multivariable</span>
                            <h1 id="expHeading">Explorador de Datos y Reportes</h1>
                        </div>
                        <div class="tl-card-meta">
                            <button type="button" id="btnExpCsv" class="tl-btn tl-btn-primary">${I().svg('download', 15)} Exportar CSV</button>
                            <button type="button" id="btnExpJson" class="tl-btn">${I().svg('download', 15)} JSON</button>
                        </div>
                    </div>

                    <div id="expKpis" class="tl-grid tl-grid-3" style="margin-bottom:1rem;"></div>

                    <details class="tl-details-filters" open>
                        <summary>11 Filtros combinables (nivel, cargo, transición, principio, licencia, escolaridad)</summary>
                        <div class="tl-filter-grid" style="margin-top:0.75rem;">
                            <div><label class="tl-field-label" for="expQ">Búsqueda</label><input id="expQ" type="search" class="tl-input" value="${U().escapeHtml(filters.q)}" placeholder="Nombre, municipio…"></div>
                            <div><label class="tl-field-label" for="expNivel">Nivel</label><select id="expNivel" class="tl-select"><option value="todos">Todos</option><option value="federal">Federal</option><option value="estatal">Estatal</option><option value="municipal">Municipal</option></select></div>
                            <div><label class="tl-field-label" for="expCargo">Cargo</label><select id="expCargo" class="tl-select"><option value="todos">Todos</option><option value="presidente">Presidencia</option><option value="gobernador">Gobernatura</option><option value="senador">Senaduría</option><option value="diputado_federal">Diputación Federal</option><option value="alcalde">Alcaldía / Municipio</option><option value="diputado_local">Congreso Local</option></select></div>
                            <div><label class="tl-field-label" for="expEntidad">Entidad</label><select id="expEntidad" class="tl-select"><option value="todos">Todas (32)</option>${(estados || []).map((e) => `<option value="${U().escapeHtml(e.slug)}">${U().escapeHtml(e.nombre)}</option>`).join('')}</select></div>
                            <div><label class="tl-field-label" for="expPartido">Partido</label><select id="expPartido" class="tl-select"><option value="todos">Todos</option>${['Morena', 'PAN', 'PRI', 'PVEM', 'PT', 'Movimiento Ciudadano', 'PRD', 'Independiente'].map((p) => `<option value="${U().escapeHtml(p)}">${U().escapeHtml(p)}</option>`).join('')}</select></div>
                            <div><label class="tl-field-label" for="expTransicion">Transición partidista</label><select id="expTransicion" class="tl-select"><option value="todos">Todas</option><option value="con_cambio">Con cambio de partido</option><option value="sin_cambio">Sin cambio</option></select></div>
                            <div><label class="tl-field-label" for="expPrincipio">Principio</label><select id="expPrincipio" class="tl-select"><option value="todos">Todos</option><option value="mayoria">Mayoría Relativa</option><option value="plurinominal">Plurinominal / RP</option><option value="primera_minoria">Primera Minoría</option></select></div>
                            <div><label class="tl-field-label" for="expLicencia">Licencia / Estatus</label><select id="expLicencia" class="tl-select"><option value="todos">Todos</option><option value="en_funciones">En funciones</option><option value="con_licencia">Con licencia</option><option value="suplentes">Suplentes</option></select></div>
                            <div><label class="tl-field-label" for="expReeleccion">Reelección</label><select id="expReeleccion" class="tl-select"><option value="todos">Todos</option><option value="reelecto">Reelecto</option><option value="primer_periodo">Primer periodo</option></select></div>
                            <div><label class="tl-field-label" for="expPeriodo">Periodo</label><select id="expPeriodo" class="tl-select"><option value="todos">Todos</option><option value="actuales">Actuales</option><option value="lxvi">LXVI Legislatura</option><option value="historico">Histórico</option></select></div>
                            <div><label class="tl-field-label" for="expEducacion">Escolaridad</label><select id="expEducacion" class="tl-select"><option value="todos">Todos</option><option value="doctorado">Doctorado</option><option value="maestria">Maestría</option><option value="licenciatura">Licenciatura</option><option value="trunca">Media / Trunca</option></select></div>
                            <div style="display:flex;align-items:flex-end;"><button type="button" id="btnExpReset" class="tl-btn" style="width:100%;">Limpiar filtros</button></div>
                        </div>
                    </details>
                </div>
            </section>

            <section class="tl-band tl-band-paper">
                <div class="tl-container">
                    <div id="expTableContainer">${U().renderSkeletonCards(4)}</div>
                    <div id="expPag" class="tl-pagination"></div>
                </div>
            </section>
        `;

        const kpiEl = document.getElementById('expKpis');
        const tblEl = document.getElementById('expTableContainer');
        const pagEl = document.getElementById('expPag');
        let lastItems = [];

        async function load() {
            tblEl.innerHTML = U().renderSkeletonCards(4);
            try {
                const res = await A().queryExplorador(filters);
                const k = res.kpis || {};
                lastItems = res.items || [];

                kpiEl.innerHTML = `
                    <div class="tl-notice"><strong>Coincidencias</strong><br><span class="tl-stat-value">${U().formatNumber(k.total || 0)}</span></div>
                    <div class="tl-notice"><strong>Con transición partidista</strong><br><span class="tl-stat-value">${U().formatNumber(k.con_transicion || 0)}</span></div>
                    <div class="tl-notice"><strong>Plurinominales / Mayoría</strong><br><span class="tl-stat-value">${U().formatNumber(k.plurinominales || 0)} / ${U().formatNumber(k.mayoria || 0)}</span></div>
                `;

                if (!lastItems.length) {
                    tblEl.innerHTML = U().renderEmptyState('Sin registros en el explorador', 'Ajusta los filtros para ampliar la consulta.', '');
                    pagEl.innerHTML = '';
                    return;
                }

                tblEl.innerHTML = `
                    <div class="tl-table-wrap">
                        <table class="tl-table">
                            <thead><tr><th>Nombre</th><th>Cargo</th><th>Entidad</th><th>Partido</th><th>Principio</th><th>Estatus</th></tr></thead>
                            <tbody>
                                ${lastItems.map((it) => `
                                    <tr>
                                        <td data-label="Nombre"><button type="button" class="tl-link-btn" data-open-politico="${U().escapeHtml(it.slug)}"><strong>${U().escapeHtml(U().formatDisplayName(it.nombre || it.nombre_completo))}</strong></button></td>
                                        <td data-label="Cargo">${U().escapeHtml(it.cargo || '')}</td>
                                        <td data-label="Entidad">${U().escapeHtml(it.entidad || '')}</td>
                                        <td data-label="Partido">${U().renderPartyBadge(it.partido_actual || it.partido)}</td>
                                        <td data-label="Principio">${U().escapeHtml(it.principio_eleccion || 'Sin datos')}</td>
                                        <td data-label="Estatus">${U().escapeHtml(it.estatus_licencia || 'Sin datos')}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                `;

                pagEl.innerHTML = `
                    <button type="button" class="tl-btn" id="btnExpPrev" ${res.page <= 1 ? 'disabled' : ''}>← Anterior</button>
                    <span class="tl-muted tl-tabular">Página ${res.page} / ${res.total_paginas || 1} (${U().formatNumber(res.total_filtrados)} registros)</span>
                    <button type="button" class="tl-btn" id="btnExpNext" ${!res.has_more ? 'disabled' : ''}>Siguiente →</button>
                `;
                document.getElementById('btnExpPrev').addEventListener('click', () => { filters.page -= 1; load(); });
                document.getElementById('btnExpNext').addEventListener('click', () => { filters.page += 1; load(); });
            } catch (err) {
                tblEl.innerHTML = U().renderErrorState(err.message, 'id="btnExpRetry"');
                const br = document.getElementById('btnExpRetry');
                if (br) br.addEventListener('click', load);
            }
        }

        const mapSelects = [
            ['expNivel', 'nivel'], ['expCargo', 'cargo'], ['expEntidad', 'entidad'], ['expPartido', 'partido'],
            ['expTransicion', 'transicion'], ['expPrincipio', 'principio'], ['expLicencia', 'licencia'],
            ['expReeleccion', 'reeleccion'], ['expPeriodo', 'periodo'], ['expEducacion', 'educacion'],
        ];
        mapSelects.forEach(([id, key]) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => { filters[key] = el.value; filters.page = 1; load(); });
        });

        let timer = null;
        document.getElementById('expQ').addEventListener('input', (e) => {
            clearTimeout(timer);
            timer = setTimeout(() => { filters.q = e.target.value.trim(); filters.page = 1; load(); }, 220);
        });

        document.getElementById('btnExpReset').addEventListener('click', () => {
            filters.q = '';
            document.getElementById('expQ').value = '';
            mapSelects.forEach(([id, key]) => {
                filters[key] = 'todos';
                const el = document.getElementById(id);
                if (el) el.value = 'todos';
            });
            filters.page = 1;
            load();
        });

        document.getElementById('btnExpCsv').addEventListener('click', () => {
            if (A().mode === 'api') global.location.href = A().getExploradorCsvUrl(filters);
            else A().exportExploradorStaticCsv(filters);
        });
        document.getElementById('btnExpJson').addEventListener('click', () => U().exportJsonClient(lastItems, 'tlatoa_explorador.json'));

        load();
    }

    global.TlatoaExploradorView = { render };
})(window);
