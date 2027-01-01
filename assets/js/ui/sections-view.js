/* Proyecto Tlatoa — Vistas Editoriales: Presidentes, Comisiones, Escolaridad, Electoral y Metodología */
(function (global) {
    'use strict';

    const U = () => global.TlatoaUtils;
    const I = () => global.TlatoaIcons;
    const C = () => global.TlatoaCharts;
    const A = () => global.TlatoaAdapter;
    const D = () => global.TlatoaDialogs;

    async function renderPresidentes(container, state) {
        container.innerHTML = `<section class="tl-band tl-band-white"><div class="tl-container">${U().renderSkeletonCards(6)}</div></section>`;
        try {
            const res = await A().listPresidentes();
            const list = res.presidentes || [];
            container.innerHTML = `
                <section class="tl-band tl-band-white" aria-labelledby="presHeading">
                    <div class="tl-container">
                        <div class="tl-section-head">
                            <div>
                                <span class="tl-kicker">Ejecutivo Federal (1988–2030)</span>
                                <h1 id="presHeading">Presidentes de México</h1>
                            </div>
                            <span class="tl-pill">${list.length} expedientes</span>
                        </div>
                        <p class="tl-muted">Dossier histórico verificable con semáforo documental (DOF, Presidencia, INE y hemeroteca).</p>
                    </div>
                </section>
                <section class="tl-band tl-band-paper">
                    <div class="tl-container tl-grid tl-grid-3">
                        ${list.map((p) => `
                            <article class="tl-card">
                                <div class="tl-card-head">
                                    ${U().renderAvatar(p.nombre_completo, p.foto_url, '#172A3A', 56, A().mode)}
                                    <div class="tl-card-head-text">
                                        <h2 class="tl-card-title">${U().escapeHtml(p.nombre_completo)}</h2>
                                        <p class="tl-card-subtitle">${U().escapeHtml(p.periodo || '')}</p>
                                    </div>
                                </div>
                                <p class="tl-muted">${U().escapeHtml(p.resumen_cargo || '')}</p>
                                <div class="tl-card-meta">
                                    ${U().renderPartyBadge(p.partido_actual)}
                                    ${p.es_vigente ? '<span class="tl-pill tl-pill-ok">Vigente</span>' : '<span class="tl-pill tl-pill-muted">Histórico</span>'}
                                </div>
                                <div class="tl-card-actions">
                                    <button type="button" class="tl-btn tl-btn-primary" data-open-pres="${U().escapeHtml(p.slug)}">Abrir dossier</button>
                                </div>
                            </article>
                        `).join('')}
                    </div>
                </section>
            `;
            container.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-open-pres]');
                if (btn) D().openPresidenteDetail(btn.getAttribute('data-open-pres'), btn);
            });
            if (state.slug) D().openPresidenteDetail(state.slug);
        } catch (err) {
            container.innerHTML = `<section class="tl-band tl-band-white"><div class="tl-container">${U().renderErrorState(err.message)}</div></section>`;
        }
    }

    async function renderComisiones(container, state) {
        let leg = Number(state.leg !== undefined ? state.leg : 66);
        let q = '';
        let camara = 'todas';

        container.innerHTML = `
            <section class="tl-band tl-band-white" aria-labelledby="comHeading">
                <div class="tl-container">
                    <div class="tl-section-head">
                        <div>
                            <span class="tl-kicker">Trabajo Parlamentario</span>
                            <h1 id="comHeading">Comisiones del Congreso de la Unión</h1>
                        </div>
                    </div>
                    <div class="tl-filter-grid">
                        <div><label class="tl-field-label" for="comSearch">Buscar comisión</label><input id="comSearch" type="search" class="tl-input" placeholder="Hacienda, Puntos Constitucionales…"></div>
                        <div><label class="tl-field-label" for="comCamara">Cámara</label><select id="comCamara" class="tl-select"><option value="todas">Todas</option><option value="Diputados">Diputados</option><option value="Senadores">Senadores</option></select></div>
                        <div><label class="tl-field-label" for="comLeg">Legislatura</label><select id="comLeg" class="tl-select"><option value="66" ${leg === 66 ? 'selected' : ''}>LXVI (2024–2027)</option><option value="65" ${leg === 65 ? 'selected' : ''}>LXV (2021–2024)</option><option value="64" ${leg === 64 ? 'selected' : ''}>LXIV (2018–2021)</option><option value="0" ${leg === 0 ? 'selected' : ''}>Histórico completo</option></select></div>
                    </div>
                </div>
            </section>
            <section class="tl-band tl-band-paper">
                <div class="tl-container"><div id="comGrid">${U().renderSkeletonCards(6)}</div></div>
            </section>
        `;

        const grid = document.getElementById('comGrid');
        let allComs = [];

        async function loadComs() {
            grid.innerHTML = U().renderSkeletonCards(6);
            try {
                const res = await A().listComisiones(leg);
                allComs = res.comisiones || [];
                paint();
            } catch (err) {
                grid.innerHTML = U().renderErrorState(err.message);
            }
        }

        function paint() {
            const qNorm = U().normalizeText(q);
            const filtered = allComs.filter((c) => {
                if (qNorm && !U().normalizeText(c.nombre).includes(qNorm)) return false;
                if (camara !== 'todas' && (c.camara_tag || '') !== camara) return false;
                return true;
            });
            if (!filtered.length) {
                grid.innerHTML = U().renderEmptyState('Sin comisiones coincidentes', 'Prueba con otro término o legislatura.', '');
                return;
            }
            grid.innerHTML = `<div class="tl-grid tl-grid-3">${filtered.slice(0, 90).map((c) => `
                <article class="tl-card">
                    <div class="tl-card-head-text">
                        <span class="tl-kicker">${U().escapeHtml(c.camara_tag || 'Congreso')}</span>
                        <h2 class="tl-card-title">${U().escapeHtml(c.nombre)}</h2>
                    </div>
                    <div class="tl-card-meta">
                        <span class="tl-pill tl-tabular">${U().formatNumber(c.total_integrantes)} integrantes</span>
                        ${c.presidente && c.presidente.nombre_completo ? `<span class="tl-pill tl-pill-muted">Pres.: ${U().escapeHtml(U().formatDisplayName(c.presidente.nombre_completo))}</span>` : ''}
                    </div>
                    <div class="tl-card-actions">
                        <button type="button" class="tl-btn tl-btn-primary" data-open-com="${U().escapeHtml(c.slug)}">Ver integrantes</button>
                    </div>
                </article>
            `).join('')}</div>`;
        }

        document.getElementById('comSearch').addEventListener('input', (e) => { q = e.target.value; paint(); });
        document.getElementById('comCamara').addEventListener('change', (e) => { camara = e.target.value; paint(); });
        document.getElementById('comLeg').addEventListener('change', (e) => { leg = Number(e.target.value); loadComs(); });
        grid.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-open-com]');
            if (btn) D().openComisionDetail(btn.getAttribute('data-open-com'), leg, btn);
        });

        if (state.slug) D().openComisionDetail(state.slug, leg);
        loadComs();
    }

    async function renderEstudios(container, state) {
        const filters = { q: '', categoria: state.category || 'todos', estado: 'todos', partido: 'todos', page: 1, limit: 30 };
        const estados = await A().listEstados(66).catch(() => []);

        container.innerHTML = `
            <section class="tl-band tl-band-white" aria-labelledby="estHeading">
                <div class="tl-container">
                    <div class="tl-section-head">
                        <div>
                            <span class="tl-kicker">Radiografía Curricular</span>
                            <h1 id="estHeading">Escolaridad y Grados Académicos</h1>
                        </div>
                    </div>
                    <div id="estSummary" style="margin-bottom:1rem;"></div>
                    <div class="tl-tabs tl-tabs-scroll" id="estTabs" style="margin-bottom:1rem;">
                        ${[['todos', 'Todos'], ['posgrados', 'Posgrados'], ['licenciatura', 'Licenciatura'], ['media-trunca', 'Media / Trunca']].map(([id, lbl]) => `<button type="button" class="tl-tab ${filters.categoria === id ? 'is-active' : ''}" data-est-cat="${id}">${lbl}</button>`).join('')}
                    </div>
                    <div class="tl-filter-grid">
                        <div><label class="tl-field-label" for="estQ">Buscar</label><input id="estQ" type="search" class="tl-input" placeholder="Nombre o profesión…"></div>
                        <div><label class="tl-field-label" for="estEstado">Entidad</label><select id="estEstado" class="tl-select"><option value="todos">Todas</option>${(estados || []).map((e) => `<option value="${U().escapeHtml(e.slug)}">${U().escapeHtml(e.nombre)}</option>`).join('')}</select></div>
                        <div><label class="tl-field-label" for="estPartido">Partido</label><select id="estPartido" class="tl-select"><option value="todos">Todos</option>${['Morena', 'PAN', 'PRI', 'PVEM', 'PT', 'Movimiento Ciudadano', 'PRD'].map((p) => `<option value="${U().escapeHtml(p)}">${U().escapeHtml(p)}</option>`).join('')}</select></div>
                    </div>
                </div>
            </section>
            <section class="tl-band tl-band-paper">
                <div class="tl-container">
                    <div id="estGrid">${U().renderSkeletonCards(6)}</div>
                    <div id="estPag" class="tl-pagination"></div>
                </div>
            </section>
        `;

        const sumEl = document.getElementById('estSummary');
        const gridEl = document.getElementById('estGrid');
        const pagEl = document.getElementById('estPag');

        async function load() {
            gridEl.innerHTML = U().renderSkeletonCards(6);
            try {
                const res = await A().queryEstudios(filters);
                const st = res.stats || {};
                sumEl.innerHTML = C().renderProportionalBar([
                    { label: 'Posgrados', pct: st.pct_posgrados || 0, color: '#1F5A52' },
                    { label: 'Licenciatura', pct: st.pct_licenciaturas || 0, color: '#345B82' },
                    { label: 'Media / Trunca', pct: st.pct_media_trunca || 0, color: '#8C734B' },
                ]);
                const items = res.items || [];
                if (!items.length) {
                    gridEl.innerHTML = U().renderEmptyState('Sin registros', 'No hay coincidencias con estos filtros.', '');
                    pagEl.innerHTML = '';
                    return;
                }
                gridEl.innerHTML = `<div class="tl-grid tl-grid-3">${items.map((p) => {
                    const nom = U().formatDisplayName(p.nombre_natural || p.nombre_completo);
                    return `<article class="tl-card"><div class="tl-card-head">${U().renderAvatar(nom, p.foto_url, U().getEditorialPartyColor(p.partido), 44, A().mode)}<div class="tl-card-head-text"><h2 class="tl-card-title"><button type="button" class="tl-link-btn" data-open-politico="${U().escapeHtml(p.slug)}"><strong>${U().escapeHtml(nom)}</strong></button></h2><p class="tl-card-subtitle">${U().escapeHtml(p.cargo || '')}</p></div></div><div class="tl-card-meta">${U().renderPartyBadge(p.partido)}<span class="tl-pill">${U().escapeHtml(p.ultimo_grado_estudios || 'Sin datos')}</span></div></article>`;
                }).join('')}</div>`;
                pagEl.innerHTML = `
                    <button type="button" class="tl-btn" id="btnEstPrev" ${res.page <= 1 ? 'disabled' : ''}>← Anterior</button>
                    <span class="tl-muted tl-tabular">Página ${res.page} / ${res.total_pages || 1} (${U().formatNumber(res.total_filtrados)})</span>
                    <button type="button" class="tl-btn" id="btnEstNext" ${!res.has_more ? 'disabled' : ''}>Siguiente →</button>
                `;
                document.getElementById('btnEstPrev').addEventListener('click', () => { filters.page -= 1; load(); });
                document.getElementById('btnEstNext').addEventListener('click', () => { filters.page += 1; load(); });
            } catch (err) {
                gridEl.innerHTML = U().renderErrorState(err.message);
            }
        }

        document.getElementById('estTabs').addEventListener('click', (e) => {
            const btn = e.target.closest('[data-est-cat]');
            if (!btn) return;
            filters.categoria = btn.getAttribute('data-est-cat');
            filters.page = 1;
            document.querySelectorAll('#estTabs .tl-tab').forEach((b) => b.classList.toggle('is-active', b === btn));
            load();
        });
        let timer = null;
        document.getElementById('estQ').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { filters.q = e.target.value.trim(); filters.page = 1; load(); }, 220); });
        document.getElementById('estEstado').addEventListener('change', (e) => { filters.estado = e.target.value; filters.page = 1; load(); });
        document.getElementById('estPartido').addEventListener('change', (e) => { filters.partido = e.target.value; filters.page = 1; load(); });
        load();
    }

    function renderElectoral(container) {
        const disabledAttr = A().supportsWrite ? '' : 'disabled';
        container.innerHTML = `
            <section class="tl-band tl-band-white" aria-labelledby="elecHeading">
                <div class="tl-container">
                    <div class="tl-section-head">
                        <div>
                            <span class="tl-kicker">Verificación Ciudadana</span>
                            <h1 id="elecHeading">Registro Ciudadano de Actas de Casilla</h1>
                        </div>
                    </div>
                    <p class="tl-muted">Las fotografías recibidas eliminan metadatos personales y ubicación GPS antes de almacenarse con huella SHA-256.</p>
                </div>
            </section>
            <section class="tl-band tl-band-paper">
                <div class="tl-container" style="max-width:760px;">
                    ${!A().supportsWrite ? `<div style="margin-bottom:1rem;">${U().renderStaticNotice('La recepción y sanitización criptográfica EXIF/GPS de fotografías requiere ejecutar el servidor dinámico local (app/).')}</div>` : ''}
                    <form id="formActa" class="tl-card" enctype="multipart/form-data">
                        <div class="tl-filter-grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));">
                            <div><label class="tl-field-label" for="actaSeccion">Sección electoral</label><input id="actaSeccion" name="seccion" type="text" class="tl-input" placeholder="Ej. 0450" maxlength="6" required ${disabledAttr}></div>
                            <div><label class="tl-field-label" for="actaCasilla">Tipo de casilla</label><select id="actaCasilla" name="casilla" class="tl-select" required ${disabledAttr}><option value="B">Básica (B)</option><option value="C1">Contigua 1 (C1)</option><option value="C2">Contigua 2 (C2)</option><option value="E1">Extraordinaria 1 (E1)</option><option value="S">Especial (S)</option></select></div>
                            <div><label class="tl-field-label" for="fileInput">Fotografía (JPG, PNG, WebP · máx. 15 MB)</label><input id="fileInput" name="foto" type="file" class="tl-input" accept="image/jpeg,image/png,image/webp" required ${disabledAttr}></div>
                        </div>
                        <div><button type="submit" id="btnSubmitActa" class="tl-btn tl-btn-primary" ${disabledAttr}>${I().svg('upload', 15)} Subir y sanitizar acta</button></div>
                    </form>
                    <div id="actaResult" style="margin-top:1rem;" aria-live="polite"></div>
                </div>
            </section>
        `;

        if (!A().supportsWrite) return;
        const form = document.getElementById('formActa');
        const out = document.getElementById('actaResult');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            out.innerHTML = '<p class="tl-muted">Procesando y eliminando metadatos EXIF/GPS…</p>';
            try {
                const res = await A().uploadActa(new FormData(form));
                out.innerHTML = `<div class="tl-notice tl-notice-ok"><strong>${U().escapeHtml(res.mensaje)}</strong><br>Hash SHA-256: <code class="tl-mono">${U().escapeHtml(res.hash_sha256)}</code></div>`;
                form.reset();
            } catch (err) {
                out.innerHTML = `<div class="tl-notice tl-notice-danger">${U().escapeHtml(err.message)}</div>`;
            }
        });
    }

    function renderMetodologia(container) {
        container.innerHTML = `
            <section class="tl-band tl-band-white" aria-labelledby="metHeading">
                <div class="tl-container">
                    <div class="tl-section-head">
                        <div>
                            <span class="tl-kicker">Principios y Trazabilidad</span>
                            <h1 id="metHeading">Metodología, Neutralidad y Fuentes Oficiales</h1>
                        </div>
                    </div>
                    <div class="tl-grid tl-grid-2">
                        <div class="tl-notice"><strong>Neutralidad fáctica estricta</strong><br><span class="tl-muted">Cero adjetivos, calificaciones o sesgo editorial. Cuando un dato falta en la fuente oficial se registra "Sin datos".</span></div>
                        <div class="tl-notice"><strong>Privacidad y cero rastreo</strong><br><span class="tl-muted">Solo se registran datos inherentes al cargo público. Cero cookies comerciales y cero dependencias externas.</span></div>
                    </div>
                </div>
            </section>
            <section class="tl-band tl-band-paper">
                <div class="tl-container">
                    <h2>Fuentes oficiales primarias</h2>
                    <ul class="tl-muted" style="margin-bottom:1.25rem;">
                        <li><strong>SIL / SEGOB:</strong> Sistema de Información Legislativa de la Secretaría de Gobernación.</li>
                        <li><strong>Congreso de la Unión:</strong> Portales oficiales de la Cámara de Diputados y Senado de la República.</li>
                        <li><strong>INE y OPLEs:</strong> Cómputos, constancias de mayoría y representación proporcional.</li>
                        <li><strong>DOF y Congresos Locales:</strong> Bandos solemnes, gacetas y portales estatales (.gob.mx).</li>
                    </ul>
                    <h2>Reportar inconsistencia en datos</h2>
                    <p class="tl-muted">Si detectas un error verificable con enlace oficial puedes reportarlo directamente.</p>
                    <button type="button" id="btnOpenGeneralReport" class="tl-btn tl-btn-primary">${I().svg('alert', 15)} Abrir formulario de reporte</button>
                </div>
            </section>
        `;
        document.getElementById('btnOpenGeneralReport').addEventListener('click', (e) => {
            D().openReportDialog({ tipo: 'metodologia', nombre: 'Catálogo General' }, e.currentTarget);
        });
    }

    global.TlatoaSectionsView = {
        renderPresidentes,
        renderComisiones,
        renderEstudios,
        renderElectoral,
        renderMetodologia,
    };
})(window);
