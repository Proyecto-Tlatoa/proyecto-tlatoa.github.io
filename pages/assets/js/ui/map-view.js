/* Proyecto Tlatoa — Portada Editorial de 6 Bandas (Panorama Nacional + Analítica + Directorio + Fuentes) */
(function (global) {
    'use strict';

    const U = () => global.TlatoaUtils;
    const I = () => global.TlatoaIcons;
    const C = () => global.TlatoaCharts;
    const A = () => global.TlatoaAdapter;
    const D = () => global.TlatoaDialogs;

    const LAYER_KEYS = [
        { id: 'gobernadores', label: 'Gobernadores', desc: 'Titulares del Poder Ejecutivo Estatal en las 32 entidades' },
        { id: 'alcaldias', label: 'Alcaldías', desc: 'Presidencias municipales y alcaldías registradas por entidad' },
        { id: 'congresos_locales', label: 'Congresos Locales', desc: 'Mayoría parlamentaria en legislaturas estatales' },
        { id: 'federal', label: 'Congreso Federal', desc: 'Diputaciones federales y senadurías por entidad' },
    ];

    const CAT_COLORS = ['#172A3A', '#1F5A52', '#2A527A', '#8A3B46', '#637A4D', '#8C734B'];

    async function render(container, state) {
        container.innerHTML = `<section class="tl-band tl-band-white"><div class="tl-container"><div class="tl-skeleton tl-skeleton-hero"></div>${U().renderSkeletonCards(4)}</div></section>`;
        try {
            const leg = Number(state.leg || 66);
            const data = await A().getMapaData(leg);
            const capas = data.capas_mapa || {};
            const paths = data.mexico_paths || [];
            const resumen360 = data.resumen_360 || {};
            const nac = data.resumen_nacional || {};
            const totalPol = nac.total_politicos || data.total_politicos || 0;
            const totalActivos = nac.total_activos || 0;
            const pctActivos = nac.pct_activos || 0;
            const pctFuentes = nac.pct_fuente_oficial || 100;
            const pctGrado = nac.pct_grado_academico || 0;
            const totalComs = nac.total_comisiones || 0;
            const fechaCorte = nac.fecha_corte || (data.generated_at ? data.generated_at.slice(0, 10) : '2026');

            const statusBadge = document.getElementById('statusBadge');
            if (statusBadge) statusBadge.textContent = `Corte: ${U().formatSpanishDate(fechaCorte)}`;

            let activeLayer = 'gobernadores';
            let selectedSlug = state.sub || 'baja-california';
            let highlightParty = '';
            let previewTab = 'todos';
            let previewQ = '';
            let escMode = 'registered';
            let lastPreviewItems = [];

            const catSegs = (nac.por_categoria || []).slice(0, 5).map((c, idx) => ({
                label: c.label,
                pct: c.pct,
                color: CAT_COLORS[idx % CAT_COLORS.length],
            }));

            const partyBars = (nac.por_partido || []).map((p) => ({
                label: p.partido,
                count: p.count,
                pct: p.pct,
            }));

            const esc = nac.escolaridad || {};
            const conGrado = Number(nac.con_grado_academico || 0);
            const escRegTotal = (Number(esc.posgrados || 0) + Number(esc.licenciatura || 0) + Number(esc.media_trunca || 0)) || 1;
            const escSegsRegistered = [
                { label: 'Posgrado', pct: Math.round((Number(esc.posgrados || 0) / escRegTotal) * 1000) / 10, color: '#1F5A52' },
                { label: 'Licenciatura', pct: Math.round((Number(esc.licenciatura || 0) / escRegTotal) * 1000) / 10, color: '#345B82' },
                { label: 'Media / Trunca', pct: Math.round((Number(esc.media_trunca || 0) / escRegTotal) * 1000) / 10, color: '#8C734B' },
            ];
            const escSegsTotal = [
                { label: 'Posgrado', pct: esc.pct_posgrados || 0, color: '#1F5A52' },
                { label: 'Licenciatura', pct: esc.pct_licenciatura || 0, color: '#345B82' },
                { label: 'Media / Trunca', pct: esc.pct_media_trunca || 0, color: '#8C734B' },
                { label: 'Sin registro', pct: esc.pct_sin_registro || 0, color: '#BFC5CE' },
            ];

            container.innerHTML = `
                <!-- Banda 1: Hero Editorial Asimétrico -->
                <section class="tl-band tl-band-white" aria-labelledby="heroHeading">
                    <div class="tl-container tl-hero-grid">
                        <div>
                            <span class="tl-kicker">Observatorio Cívico · Periodismo de Datos</span>
                            <h1 id="heroHeading">Observatorio Ciudadano del Poder Público en México</h1>
                            <p class="tl-muted">Consulta, filtra y audita con fuentes oficiales verificables la representación pública de <strong class="tl-tabular">${U().formatNumber(totalPol)}</strong> cargos vigentes e históricos en las 32 entidades.</p>
                            <form id="heroSearchForm" class="tl-hero-search" role="search">
                                <label for="heroSearchInput" class="tl-sr-only">Buscar representante, entidad o partido</label>
                                <input id="heroSearchInput" type="search" class="tl-input" placeholder="Buscar por nombre, municipio, estado o partido…">
                                <button type="submit" class="tl-btn tl-btn-primary">${I().svg('search', 16)} Buscar</button>
                            </form>
                            <div class="tl-hero-links">
                                <button type="button" class="tl-link-btn" data-route-jump="directorio"><strong>Explorar directorio completo →</strong></button>
                                <button type="button" class="tl-link-btn" data-route-jump="explorador">Descargar reportes CSV</button>
                                <button type="button" class="tl-link-btn" data-route-jump="metodologia">Metodología y fuentes</button>
                            </div>
                        </div>
                        <aside class="tl-radiografia-box" aria-label="Radiografía del Catálogo">
                            <span class="tl-kicker">Radiografía del Catálogo</span>
                            <h2 style="font-size:1.15rem;margin-bottom:0.65rem;">Distribución por nivel y órgano</h2>
                            ${C().renderProportionalBar(catSegs)}
                            <ul class="tl-metric-list">
                                <li><span>Servidores auditados</span><strong class="tl-tabular">${U().formatNumber(totalPol)}</strong></li>
                                <li><span>Entidades federativas cubiertas</span><strong class="tl-tabular">32 / 32</strong></li>
                                <li><span>Con fuente oficial verificable</span><strong class="tl-tabular">${pctFuentes}%</strong></li>
                                <li><span>Con perfil académico registrado</span><strong class="tl-tabular">${pctGrado}%</strong></li>
                            </ul>
                        </aside>
                    </div>
                </section>

                <!-- Banda 2: Franja de 4 Indicadores Clave -->
                <section class="tl-stats-strip" aria-label="Indicadores estadísticos nacionales">
                    <button type="button" class="tl-stat-cell" data-route-jump="directorio">
                        <span class="tl-stat-label">Servidores auditados</span>
                        <span class="tl-stat-value">${U().formatNumber(totalPol)}</span>
                        <span class="tl-stat-context">Catálogo histórico y vigente</span>
                        ${C().renderMicroBar(100, '#172A3A')}
                    </button>
                    <button type="button" class="tl-stat-cell" data-route-jump="directorio">
                        <span class="tl-stat-label">En funciones</span>
                        <span class="tl-stat-value">${U().formatNumber(totalActivos)}</span>
                        <span class="tl-stat-context">${pctActivos}% del catálogo total</span>
                        ${C().renderMicroBar(pctActivos, '#1F5A52')}
                    </button>
                    <button type="button" class="tl-stat-cell" data-route-jump="comisiones">
                        <span class="tl-stat-label">Comisiones (${U().escapeHtml((data.meta_legislatura && data.meta_legislatura.romano) || 'LXVI')})</span>
                        <span class="tl-stat-value">${U().formatNumber(totalComs)}</span>
                        <span class="tl-stat-context">Órganos dictaminadores del Congreso</span>
                        ${C().renderMicroBar(100, '#2A527A')}
                    </button>
                    <button type="button" class="tl-stat-cell" data-route-jump="estudios">
                        <span class="tl-stat-label">Perfil académico registrado</span>
                        <span class="tl-stat-value">${pctGrado}%</span>
                        <span class="tl-stat-context">${U().formatNumber(nac.con_grado_academico || 0)} fichas curriculares</span>
                        ${C().renderMicroBar(pctGrado, '#3B6B56')}
                    </button>
                </section>

                <!-- Banda 3: Panorama Nacional por Entidad (Mapa + Ficha Rica) -->
                <section class="tl-band tl-band-white" aria-labelledby="panoramaHeading">
                    <div class="tl-container">
                        <div class="tl-section-head">
                            <div>
                                <span class="tl-kicker">Cartografía Electoral y Territorial</span>
                                <h2 id="panoramaHeading">Panorama Nacional por Entidad</h2>
                            </div>
                            <div class="tl-tabs tl-tabs-scroll" id="mapLayerTabs" role="group" aria-label="Capas de representación">
                                ${LAYER_KEYS.map((l, idx) => `<button type="button" class="tl-tab ${idx === 0 ? 'is-active' : ''}" data-layer="${l.id}" aria-pressed="${idx === 0}">${U().escapeHtml(l.label)}</button>`).join('')}
                            </div>
                        </div>
                        <p id="mapLayerDesc" class="tl-muted" style="margin-bottom:0.75rem;">${U().escapeHtml(LAYER_KEYS[0].desc)}</p>
                        <div id="mapCompositionBar" style="margin-bottom:1.15rem;"></div>

                        <div class="tl-split-map">
                            <div>
                                <div style="margin-bottom:0.65rem;">
                                    <label class="tl-field-label" for="mapStateSelect">Seleccionar entidad federativa</label>
                                    <select id="mapStateSelect" class="tl-select">
                                        ${paths.map((p) => `<option value="${U().escapeHtml(p.slug)}" ${p.slug === selectedSlug ? 'selected' : ''}>${U().escapeHtml(p.name)}</option>`).join('')}
                                    </select>
                                </div>
                                <div class="tl-map-canvas">
                                    <svg id="mexicoSvgMap" viewBox="0 0 960 600" class="tl-map-svg" role="group" aria-label="Mapa interactivo de las 32 entidades de México"></svg>
                                    <div id="mapTooltip" class="tl-map-tooltip" aria-hidden="true"></div>
                                </div>
                            </div>
                            <aside id="stateSummaryPanel" class="tl-state-panel" aria-live="polite"></aside>
                        </div>
                    </div>
                </section>

                <!-- Banda 4: Bloque Analítico Visual (2 Columnas) -->
                <section class="tl-band tl-band-paper" aria-labelledby="analyticsHeading">
                    <div class="tl-container">
                        <div class="tl-section-head">
                            <div>
                                <span class="tl-kicker">Análisis Cuantitativo</span>
                                <h2 id="analyticsHeading">Composición Política y Perfil Curricular</h2>
                            </div>
                            <div class="tl-card-meta">
                                <button type="button" id="btnAnalyticsCsv" class="tl-btn tl-btn-compact">${I().svg('download', 14)} CSV</button>
                                <button type="button" id="btnAnalyticsJson" class="tl-btn tl-btn-compact">${I().svg('download', 14)} JSON</button>
                            </div>
                        </div>
                        <div class="tl-grid tl-grid-2" style="gap:1.5rem;">
                            <div class="tl-card">
                                <span class="tl-kicker">Representación Vigente</span>
                                <h3 style="margin-bottom:0.75rem;">Distribución por fuerza política</h3>
                                ${C().renderHorizontalBars(partyBars, 7)}
                            </div>
                            <div class="tl-card">
                                <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
                                    <div>
                                        <span class="tl-kicker">Formación Documentada</span>
                                        <h3 style="margin-bottom:0.2rem;">Nivel de escolaridad en el catálogo</h3>
                                    </div>
                                    <div class="tl-scale-toggle" role="group" aria-label="Escala de escolaridad">
                                        <button type="button" class="tl-scale-btn is-active" data-esc-scale="registered" aria-pressed="true">Con registro</button>
                                        <button type="button" class="tl-scale-btn" data-esc-scale="total" aria-pressed="false">Catálogo total</button>
                                    </div>
                                </div>
                                <p class="tl-muted" style="margin-bottom:0.4rem;"><strong>${pctGrado}%</strong> del catálogo cuenta con grado académico publicado (${U().formatNumber(conGrado)} de ${U().formatNumber(totalPol)}).</p>
                                <div id="escChartBox"></div>
                            </div>
                        </div>
                    </div>
                </section>

                <!-- Banda 5: Vista Previa Interactiva del Directorio -->
                <section class="tl-band tl-band-white" aria-labelledby="previewHeading">
                    <div class="tl-container">
                        <div class="tl-section-head">
                            <div>
                                <span class="tl-kicker">Consulta Rápida</span>
                                <h2 id="previewHeading">Vista Previa del Directorio</h2>
                            </div>
                            <div class="tl-tabs tl-tabs-scroll" id="previewTabs" role="group" aria-label="Filtrar muestra por ámbito">
                                <button type="button" class="tl-tab is-active" data-prev-tab="todos">Todos</button>
                                <button type="button" class="tl-tab" data-prev-tab="gobernador">Ejecutivo</button>
                                <button type="button" class="tl-tab" data-prev-tab="diputado_federal">Legislativo Federal</button>
                                <button type="button" class="tl-tab" data-prev-tab="alcalde">Local / Municipal</button>
                            </div>
                        </div>
                        <div class="tl-toolbar" style="padding-top:0;margin-bottom:0.9rem;">
                            <div style="flex:1 1 260px;max-width:460px;">
                                <label for="previewSearch" class="tl-sr-only">Filtrar muestra</label>
                                <input id="previewSearch" type="search" class="tl-input" placeholder="Filtrar muestra por nombre o entidad…">
                            </div>
                            <div class="tl-card-meta">
                                <button type="button" id="btnPreviewCsv" class="tl-btn tl-btn-compact">${I().svg('download', 14)} CSV muestra</button>
                            </div>
                        </div>
                        <div id="previewTableBox">${U().renderSkeletonCards(3)}</div>
                        <div style="margin-top:1rem;">
                            <button type="button" class="tl-btn tl-btn-primary" data-route-jump="directorio">Ver directorio completo →</button>
                        </div>
                    </div>
                </section>

                <!-- Banda 6: Fuentes Oficiales y Trazabilidad -->
                <section class="tl-band tl-band-paper" aria-labelledby="sourcesHeading">
                    <div class="tl-container">
                        <div class="tl-section-head">
                            <div>
                                <span class="tl-kicker">Trazabilidad Documental</span>
                                <h2 id="sourcesHeading">Fuentes Oficiales Primarias</h2>
                            </div>
                            <button type="button" class="tl-btn" data-route-jump="metodologia">Consultar metodología →</button>
                        </div>
                        <div class="tl-sources-grid">
                            <article class="tl-card"><strong>SIL / SEGOB</strong><p class="tl-muted">Sistema de Información Legislativa: semblanzas, asistencias y trayectorias federales.</p></article>
                            <article class="tl-card"><strong>Congreso de la Unión</strong><p class="tl-muted">Portales oficiales de la Cámara de Diputados y el Senado de la República.</p></article>
                            <article class="tl-card"><strong>INE y OPLEs</strong><p class="tl-muted">Cómputos oficiales, constancias de mayoría y representación proporcional.</p></article>
                            <article class="tl-card"><strong>Diario Oficial (DOF)</strong><p class="tl-muted">Bandos solemnes, decretos presidenciales y reformas publicadas.</p></article>
                            <article class="tl-card"><strong>32 Congresos Locales</strong><p class="tl-muted">Gacetas estatales y directorios municipales (.gob.mx) verificables.</p></article>
                        </div>
                    </div>
                </section>
            `;

            const heroForm = document.getElementById('heroSearchForm');
            heroForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const qVal = (document.getElementById('heroSearchInput').value || '').trim();
                global.TlatoaApp.navigate('directorio', { q: qVal });
            });

            const svg = document.getElementById('mexicoSvgMap');
            const tooltip = document.getElementById('mapTooltip');
            const selectEl = document.getElementById('mapStateSelect');
            const panelEl = document.getElementById('stateSummaryPanel');
            const compEl = document.getElementById('mapCompositionBar');
            const descEl = document.getElementById('mapLayerDesc');

            function updateMap() {
                const layerObj = capas[activeLayer] || {};
                const statesMap = layerObj.estados || {};
                const layerMeta = LAYER_KEYS.find((x) => x.id === activeLayer) || LAYER_KEYS[0];
                if (descEl) descEl.textContent = layerMeta.desc;

                const fuerza = layerObj.fuerza_nacional || [];
                const totF = fuerza.reduce((acc, [, c]) => acc + Number(c || 0), 0) || 1;
                const barSegs = fuerza.slice(0, 7).map(([party, cnt]) =>
                    `<div style="width:${(cnt / totF) * 100}%;background:${U().getEditorialPartyColor(party, false)};" title="${U().escapeHtml(party)}: ${cnt}"></div>`
                ).join('');
                const legendBtns = fuerza.slice(0, 8).map(([party, cnt]) => {
                    const active = highlightParty === party;
                    const sw = U().getEditorialPartyColor(party, false);
                    return `<button type="button" class="tl-tab ${active ? 'is-active' : ''}" data-party-hl="${U().escapeHtml(party)}" aria-pressed="${active}"><span class="tl-swatch" style="background:${sw};"></span>${U().escapeHtml(party)} <span class="tl-tabular">(${cnt})</span></button>`;
                }).join('') + (highlightParty ? '<button type="button" class="tl-btn tl-btn-compact" data-party-hl="">Limpiar</button>' : '');
                compEl.innerHTML = `<div class="tl-composition-bar">${barSegs}</div><div class="tl-tabs tl-tabs-scroll">${legendBtns}</div>`;

                svg.innerHTML = paths.map((p) => {
                    const st = statesMap[p.slug] || {};
                    const party = st.partido_mayoria || st.partido || 'Sin datos';
                    const color = U().getEditorialPartyColor(party, true);
                    const totalEst = st.total_representantes || 0;
                    const isSel = p.slug === selectedSlug;
                    const isDim = highlightParty && party !== highlightParty;
                    return `<path class="tl-state-path ${isSel ? 'is-selected' : ''} ${isDim ? 'is-dimmed' : ''}" d="${U().escapeHtml(p.d)}" fill="${color}" tabindex="0" role="button" aria-label="${U().escapeHtml(p.name)} — ${U().escapeHtml(party)}" data-state-slug="${U().escapeHtml(p.slug)}" data-state-name="${U().escapeHtml(p.name)}" data-state-party="${U().escapeHtml(party)}" data-state-cnt="${totalEst}"></path>`;
                }).join('');

                const selInfo = statesMap[selectedSlug] || {};
                const r360 = resumen360[selectedSlug] || {};
                const pathObj = paths.find((x) => x.slug === selectedSlug) || { name: selectedSlug };
                const selParty = selInfo.partido_mayoria || selInfo.partido || 'Sin datos';
                const conteo = selInfo.conteo_partidos || {};
                const bars = Object.keys(conteo).length > 1 || (Object.keys(conteo).length === 1 && Number(Object.values(conteo)[0]) > 1)
                    ? Object.keys(conteo).map((k) => ({ label: k, count: conteo[k] }))
                    : [
                        { label: 'Alcaldías', count: (r360.alcaldias && r360.alcaldias.total) || 0, color: '#172A3A' },
                        { label: 'Congreso Local', count: (r360.congreso_local && r360.congreso_local.total) || 0, color: '#1F5A52' },
                        { label: 'Congreso Federal', count: (r360.federal && r360.federal.total) || 0, color: '#345B82' },
                    ];

                const titularLine = selInfo.titular
                    ? `<div class="tl-notice"><strong>${U().escapeHtml(U().formatDisplayName(selInfo.titular))}</strong><br><span class="tl-muted">${U().escapeHtml(selInfo.cargo || 'Ejecutivo Estatal')}${selInfo.periodo ? ' · ' + U().escapeHtml(selInfo.periodo) : ''}</span></div>`
                    : `<div class="tl-notice"><strong>${U().escapeHtml(selInfo.mayoria_label || selInfo.subtitulo_card || selParty)}</strong><br><span class="tl-muted">${U().escapeHtml(selInfo.subtitulo_card || layerMeta.desc)}</span></div>`;

                panelEl.classList.remove('is-flash');
                void panelEl.offsetWidth;
                panelEl.classList.add('is-flash');
                setTimeout(() => panelEl.classList.remove('is-flash'), 240);

                panelEl.innerHTML = `
                    <div>
                        <span class="tl-kicker">${U().escapeHtml(layerMeta.label)}</span>
                        <h3 class="tl-editorial-title" style="font-size:1.5rem;margin-bottom:0.35rem;">${U().escapeHtml(pathObj.name)}</h3>
                        <div>${U().renderPartyBadge(selParty)}</div>
                    </div>
                    ${titularLine}
                    <div class="tl-state-kpis">
                        <div class="tl-mini-box"><span class="tl-muted">Cargos en entidad</span><br><strong class="tl-tabular">${U().formatNumber(r360.total_cargos || selInfo.total_representantes || 0)}</strong></div>
                        <div class="tl-mini-box"><span class="tl-muted">Escolaridad sup.</span><br><strong class="tl-tabular">${(r360.estudios && r360.estudios.superiores_pct) || 0}%</strong></div>
                        <div class="tl-mini-box"><span class="tl-muted">Alcaldías</span><br><strong class="tl-tabular">${U().formatNumber((r360.alcaldias && r360.alcaldias.total) || 0)}</strong></div>
                        <div class="tl-mini-box"><span class="tl-muted">Congreso Fed.</span><br><strong class="tl-tabular">${U().formatNumber((r360.federal && r360.federal.total) || 0)}</strong></div>
                    </div>
                    <div>
                        <span class="tl-kicker">Composición interna</span>
                        ${C().renderHorizontalBars(bars, 5)}
                    </div>
                    <div class="tl-hero-links" style="gap:0.5rem;">
                        <button type="button" class="tl-btn tl-btn-primary" id="btnOpenStateModal">${I().svg('building', 15)} Ficha estatal</button>
                        <button type="button" class="tl-btn" id="btnFilterStateCatalog">Ver en Directorio</button>
                    </div>
                `;

                document.getElementById('btnOpenStateModal').addEventListener('click', (ev) => {
                    D().openEstadoDetail(selectedSlug, leg, ev.currentTarget);
                });
                document.getElementById('btnFilterStateCatalog').addEventListener('click', () => {
                    global.TlatoaApp.navigate('directorio', { estado: pathObj.name });
                });
            }

            svg.addEventListener('click', (e) => {
                const path = e.target.closest('[data-state-slug]');
                if (!path) return;
                selectedSlug = path.getAttribute('data-state-slug');
                if (selectEl) selectEl.value = selectedSlug;
                updateMap();
            });
            svg.addEventListener('keydown', (e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                const path = e.target.closest('[data-state-slug]');
                if (!path) return;
                e.preventDefault();
                selectedSlug = path.getAttribute('data-state-slug');
                if (selectEl) selectEl.value = selectedSlug;
                updateMap();
            });
            svg.addEventListener('mousemove', (e) => {
                const path = e.target.closest('[data-state-slug]');
                if (!path) { tooltip.classList.remove('is-visible'); return; }
                const cnt = path.getAttribute('data-state-cnt');
                tooltip.textContent = `${path.getAttribute('data-state-name')} · ${path.getAttribute('data-state-party')}${cnt ? ' (' + cnt + ')' : ''}`;
                tooltip.style.left = `${e.offsetX + 12}px`;
                tooltip.style.top = `${e.offsetY + 12}px`;
                tooltip.classList.add('is-visible');
            });
            svg.addEventListener('mouseleave', () => tooltip.classList.remove('is-visible'));
            selectEl.addEventListener('change', () => { selectedSlug = selectEl.value; updateMap(); });

            container.querySelectorAll('#mapLayerTabs [data-layer]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    activeLayer = btn.getAttribute('data-layer');
                    highlightParty = '';
                    container.querySelectorAll('#mapLayerTabs [data-layer]').forEach((b) => {
                        const on = b === btn;
                        b.classList.toggle('is-active', on);
                        b.setAttribute('aria-pressed', on ? 'true' : 'false');
                    });
                    updateMap();
                });
            });
            compEl.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-party-hl]');
                if (!btn) return;
                const next = btn.getAttribute('data-party-hl');
                highlightParty = highlightParty === next ? '' : next;
                updateMap();
            });

            function paintEscolaridad() {
                const box = document.getElementById('escChartBox');
                if (!box) return;
                const segs = escMode === 'registered' ? escSegsRegistered : escSegsTotal;
                const denom = escMode === 'registered' ? escRegTotal : (totalPol || 1);
                const pct = (n) => Math.round((Number(n || 0) / denom) * 1000) / 10;
                box.innerHTML = `
                    ${C().renderProportionalBar(segs)}
                    <ul class="tl-metric-list">
                        <li><span>Posgrado (Maestría / Doctorado)</span><strong class="tl-tabular">${U().formatNumber(esc.posgrados || 0)} (${pct(esc.posgrados)}%)</strong></li>
                        <li><span>Licenciatura / Ingeniería</span><strong class="tl-tabular">${U().formatNumber(esc.licenciatura || 0)} (${pct(esc.licenciatura)}%)</strong></li>
                        <li><span>Educación media / carrera trunca</span><strong class="tl-tabular">${U().formatNumber(esc.media_trunca || 0)} (${pct(esc.media_trunca)}%)</strong></li>
                    </ul>
                `;
            }

            container.querySelectorAll('[data-esc-scale]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    escMode = btn.getAttribute('data-esc-scale');
                    container.querySelectorAll('[data-esc-scale]').forEach((b) => {
                        const on = b === btn;
                        b.classList.toggle('is-active', on);
                        b.setAttribute('aria-pressed', on ? 'true' : 'false');
                    });
                    paintEscolaridad();
                });
            });
            paintEscolaridad();

            document.getElementById('btnAnalyticsCsv').addEventListener('click', () => {
                const rows = (nac.por_partido || []).map((p) => [p.partido, p.count, `${p.pct}%`]);
                U().exportCsvClient(['Fuerza_Politica', 'En_Funciones', 'Porcentaje'], rows, 'tlatoa_composicion_nacional.csv');
            });
            document.getElementById('btnAnalyticsJson').addEventListener('click', () => {
                U().exportJsonClient({ fecha_corte: fechaCorte, resumen_nacional: nac }, 'tlatoa_resumen_nacional.json');
            });

            async function loadPreview() {
                const box = document.getElementById('previewTableBox');
                try {
                    const res = await A().queryDirectorio({ q: previewQ, cargo: previewTab, activo: '1', page: 1, limit: 10 });
                    const items = res.items || [];
                    lastPreviewItems = items;
                    if (!items.length) {
                        box.innerHTML = U().renderEmptyState('Sin coincidencias en la muestra', 'Prueba otro filtro o término.', '');
                        return;
                    }
                    const desktopTable = `<div class="tl-preview-desktop-wrap tl-table-wrap"><table class="tl-table"><thead><tr><th>Nombre</th><th>Cargo</th><th>Partido</th><th>Entidad</th><th>Fuente oficial</th></tr></thead><tbody>${items.map((p) => {
                        const nom = U().formatDisplayName(p.nombre_natural || p.nombre_completo);
                        const src = U().inferSourceLabel(p.fuente_url, p.categoria);
                        return `<tr><td><button type="button" class="tl-link-btn" data-open-politico="${U().escapeHtml(p.slug)}"><strong>${U().escapeHtml(nom)}</strong></button></td><td>${U().escapeHtml(p.cargo || '')}</td><td>${U().renderPartyBadge(p.partido)}</td><td>${U().escapeHtml(p.entidad || 'México')}</td><td class="tl-muted">${U().escapeHtml(src)}</td></tr>`;
                    }).join('')}</tbody></table></div>`;

                    const mobileCards = `<div class="tl-preview-mobile-list">${items.slice(0, 5).map((p) => {
                        const nom = U().formatDisplayName(p.nombre_natural || p.nombre_completo);
                        const src = U().inferSourceLabel(p.fuente_url, p.categoria);
                        return `<article class="tl-preview-mobile-card"><div class="tl-preview-line1"><button type="button" class="tl-link-btn" data-open-politico="${U().escapeHtml(p.slug)}"><strong>${U().escapeHtml(nom)}</strong></button><span class="tl-preview-source">${U().escapeHtml(src)}</span></div><div class="tl-muted">${U().escapeHtml(p.cargo || '')} · ${U().escapeHtml(p.entidad || 'México')}</div><div>${U().renderPartyBadge(p.partido)}</div></article>`;
                    }).join('')}</div>`;

                    box.innerHTML = desktopTable + mobileCards;
                } catch (err) {
                    box.innerHTML = U().renderErrorState(err.message);
                }
            }

            document.getElementById('btnPreviewCsv').addEventListener('click', () => {
                const rows = lastPreviewItems.map((p) => [U().formatDisplayName(p.nombre_natural || p.nombre_completo), p.cargo, p.partido, p.entidad, U().inferSourceLabel(p.fuente_url, p.categoria)]);
                U().exportCsvClient(['Nombre', 'Cargo', 'Partido', 'Entidad', 'Fuente'], rows, 'tlatoa_muestra_directorio.csv');
            });

            document.getElementById('previewTabs').addEventListener('click', (e) => {
                const btn = e.target.closest('[data-prev-tab]');
                if (!btn) return;
                previewTab = btn.getAttribute('data-prev-tab');
                document.querySelectorAll('#previewTabs .tl-tab').forEach((b) => b.classList.toggle('is-active', b === btn));
                loadPreview();
            });
            let pTimer = null;
            document.getElementById('previewSearch').addEventListener('input', (e) => {
                clearTimeout(pTimer);
                pTimer = setTimeout(() => { previewQ = e.target.value.trim(); loadPreview(); }, 220);
            });

            updateMap();
            loadPreview();
        } catch (err) {
            container.innerHTML = `<section class="tl-band tl-band-white"><div class="tl-container">${U().renderErrorState(err.message, 'data-retry-view="panorama"')}</div></section>`;
        }
    }

    global.TlatoaMapView = { render };
})(window);
