/* Proyecto Tlatoa — Diálogos Nativos (<dialog>): Ficha, Estado, Comisión, Presidente, Spotlight y Reporte */
(function (global) {
    'use strict';

    const U = () => global.TlatoaUtils;
    const I = () => global.TlatoaIcons;
    const C = () => global.TlatoaCharts;
    const A = () => global.TlatoaAdapter;

    let lastFocused = null;

    function openDialog(id, triggerEl) {
        const dlg = document.getElementById(id);
        if (!dlg) return null;
        lastFocused = triggerEl || document.activeElement;
        if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
        return dlg;
    }

    function closeDialog(id) {
        const dlg = document.getElementById(id);
        if (dlg && dlg.open) dlg.close();
        if (lastFocused && typeof lastFocused.focus === 'function') {
            try { lastFocused.focus(); } catch (_) {}
        }
    }

    function setDetailHeader(kicker, title) {
        const k = document.getElementById('detailDialogKicker');
        const t = document.getElementById('detailDialogTitle');
        if (k) k.textContent = kicker || 'Expediente Oficial';
        if (t) t.textContent = title || 'Detalle';
    }

    async function openPoliticoDetail(slug, leg, triggerEl) {
        const body = document.getElementById('detailDialogBody');
        const foot = document.getElementById('detailDialogFooter');
        setDetailHeader('Expediente de Representante', 'Cargando ficha...');
        if (body) body.innerHTML = U().renderSkeletonCards(2);
        if (foot) foot.innerHTML = '';
        openDialog('detailDialog', triggerEl);

        try {
            const p = await A().getPoliticoDetail(slug, leg);
            const nombre = U().formatDisplayName(p.nombre_natural || p.nombre_completo || 'Sin datos');
            const mode = A().mode;
            setDetailHeader(p.camara || p.cargo || 'Representante Público', nombre);

            const fuenteHref = U().safeUrl(p.fuente_url, '');
            const fuenteBtn = fuenteHref
                ? `<a class="tl-btn tl-btn-accent" href="${U().escapeHtml(fuenteHref)}" target="_blank" rel="noopener noreferrer">${I().svg('external', 15)} Fuente oficial</a>`
                : '<span class="tl-pill tl-pill-muted">Fuente oficial: Sin datos</span>';

            const tray = (p.trayectoria || []).map((t) =>
                `<li class="tl-timeline-item"><strong>${U().escapeHtml(t.cargo || 'Cargo')}</strong> <span class="tl-muted">(${U().escapeHtml(t.periodo || 'Sin datos')})</span><br><span class="tl-muted">${U().escapeHtml(t.partido || 'Sin datos')} · ${U().escapeHtml(t.entidad || 'México')}</span></li>`
            ).join('');

            const coms = (p.comisiones || []).slice(0, 10).map((c) => {
                const label = typeof c === 'string' ? c : (c.nombre || c.comision || '');
                return `<span class="tl-pill">${U().escapeHtml(label)}</span>`;
            }).join('');

            const asis = p.asistencia_kpi && p.asistencia_kpi.porcentaje !== undefined
                ? C().renderRingSvg(p.asistencia_kpi.porcentaje, 'Asistencia registrada', '#2A5C55')
                : '';

            body.innerHTML = `
                <div class="tl-card-head" style="margin-bottom:1rem;">
                    ${U().renderAvatar(nombre, p.foto_url, p.partido_color, 64, mode)}
                    <div>
                        <h3 style="margin-bottom:0.25rem;">${U().escapeHtml(nombre)}</h3>
                        <p class="tl-muted" style="margin-bottom:0.4rem;">${U().escapeHtml(p.cargo || 'Servidor Público')} · ${U().escapeHtml(p.entidad || 'México')}</p>
                        <div class="tl-card-meta">
                            ${U().renderPartyBadge(p.partido, p.partido_color)}
                            <span class="tl-pill ${p.es_activo ? 'tl-pill-ok' : 'tl-pill-muted'}">${p.es_activo ? 'En funciones' : 'Histórico'}</span>
                            ${p.legislatura ? `<span class="tl-pill">Legislatura ${U().escapeHtml(p.legislatura)}</span>` : ''}
                        </div>
                    </div>
                </div>
                <div class="tl-grid tl-grid-2" style="margin-bottom:1rem;">
                    <div class="tl-notice"><strong>Grado académico</strong><br>${U().escapeHtml(p.ultimo_grado_estudios || 'Sin datos')}</div>
                    <div class="tl-notice"><strong>Periodo</strong><br>${U().escapeHtml(p.periodo || 'Sin datos')}</div>
                </div>
                ${asis ? `<div class="tl-notice" style="margin-bottom:1rem;">${asis}</div>` : ''}
                ${coms ? `<div style="margin-bottom:1rem;"><h4 style="font-size:0.9rem;">Comisiones</h4><div class="tl-card-meta">${coms}</div></div>` : ''}
                ${tray ? `<div><h4 style="font-size:0.9rem;">Trayectoria documentada</h4><ul class="tl-timeline">${tray}</ul></div>` : ''}
            `;

            const issueHref = U().buildIssueUrl(`Imprecisión de datos: ${nombre}`);
            foot.innerHTML = `
                ${fuenteBtn}
                <button type="button" class="tl-btn" data-action="report-pol" data-slug="${U().escapeHtml(slug)}" data-name="${U().escapeHtml(nombre)}">${I().svg('alert', 15)} Reportar anomalía</button>
                <a class="tl-btn" href="${U().escapeHtml(issueHref)}" target="_blank" rel="noopener noreferrer">Reportar imprecisión en GitHub</a>
                <button type="button" class="tl-btn" data-close-dialog="detailDialog">Cerrar</button>
            `;
        } catch (err) {
            body.innerHTML = U().renderErrorState(err.message);
            foot.innerHTML = '<button type="button" class="tl-btn" data-close-dialog="detailDialog">Cerrar</button>';
        }
    }

    async function openEstadoDetail(slug, leg, triggerEl) {
        const body = document.getElementById('detailDialogBody');
        const foot = document.getElementById('detailDialogFooter');
        setDetailHeader('Entidad Federativa', 'Cargando radiografía estatal...');
        body.innerHTML = U().renderSkeletonCards(3);
        foot.innerHTML = '';
        openDialog('detailDialog', triggerEl);

        try {
            const [est, senadores, diputados] = await Promise.all([
                A().getEstadoDetail(slug, leg),
                A().listPoliticos({ camara: 'Senadores', estado: slug, leg: leg || 66, limite: 20 }),
                A().listPoliticos({ camara: 'Diputados', estado: slug, leg: leg || 66, limite: 100 }),
            ]);
            setDetailHeader(`Legislatura ${leg || 66}`, est.nombre || slug);

            const bars = Object.keys(est.conteo_partidos || {}).map((p) => ({ label: p, count: est.conteo_partidos[p], color: '#2E5A88' }));
            const renderMiniList = (arr, emptyMsg) => arr.length
                ? arr.slice(0, 12).map((x) => `<button type="button" class="tl-spotlight-item" data-open-politico="${U().escapeHtml(x.slug)}"><span><strong>${U().escapeHtml(x.nombre_natural || x.nombre_completo)}</strong><br><span class="tl-muted">${U().escapeHtml(x.partido || 'Sin datos')}</span></span><span class="tl-pill">Ver ficha</span></button>`).join('')
                : `<p class="tl-muted">${emptyMsg}</p>`;

            body.innerHTML = `
                <div class="tl-grid tl-grid-2" style="margin-bottom:1rem;">
                    <div class="tl-notice"><strong>Representantes federales</strong><br><span class="tl-tabular">${U().formatNumber(est.total_representantes || (senadores.length + diputados.length))}</span></div>
                    <div class="tl-notice"><strong>Primera fuerza federal</strong><br>${U().escapeHtml(est.partido_mayoria || 'Sin datos')}</div>
                </div>
                <div style="margin-bottom:1rem;"><h4>Distribución partidista</h4>${C().renderHorizontalBars(bars, 6)}</div>
                <div style="margin-bottom:1rem;"><h4>Senadurías (${senadores.length})</h4><div class="tl-spotlight-results">${renderMiniList(senadores, 'Sin senadores registrados.')}</div></div>
                <div><h4>Diputaciones Federales (${diputados.length})</h4><div class="tl-spotlight-results">${renderMiniList(diputados, 'Sin diputados registrados.')}</div></div>
            `;
            foot.innerHTML = `<button type="button" class="tl-btn tl-btn-primary" data-filter-state="${U().escapeHtml(est.nombre || slug)}">Ver todo en Directorio</button><button type="button" class="tl-btn" data-close-dialog="detailDialog">Cerrar</button>`;
        } catch (err) {
            body.innerHTML = U().renderErrorState(err.message);
            foot.innerHTML = '<button type="button" class="tl-btn" data-close-dialog="detailDialog">Cerrar</button>';
        }
    }

    async function openComisionDetail(slug, leg, triggerEl) {
        const body = document.getElementById('detailDialogBody');
        const foot = document.getElementById('detailDialogFooter');
        setDetailHeader('Comisión Legislativa', 'Cargando integración...');
        body.innerHTML = U().renderSkeletonCards(2);
        foot.innerHTML = '';
        openDialog('detailDialog', triggerEl);

        try {
            const com = await A().getComisionDetail(slug, leg);
            setDetailHeader(com.camara || 'Congreso de la Unión', com.nombre);
            const members = (com.integrantes || []).slice(0, 60).map((m) =>
                `<button type="button" class="tl-spotlight-item" data-open-politico="${U().escapeHtml(m.slug || '')}"><span><strong>${U().escapeHtml(m.nombre_completo || m.nombre)}</strong><br><span class="tl-muted">${U().escapeHtml(m.puesto || 'Integrante')} · ${U().escapeHtml(m.partido || 'Sin datos')}</span></span><span class="tl-pill">${U().escapeHtml(m.entidad || '')}</span></button>`
            ).join('');
            body.innerHTML = `
                <p class="tl-muted">Total de integrantes documentados: <strong class="tl-tabular">${U().formatNumber(com.total_integrantes || (com.integrantes || []).length)}</strong></p>
                <div style="margin-bottom:1rem;">${C().renderHorizontalBars(com.partidos_stats || [], 6)}</div>
                <h4>Integrantes</h4>
                <div class="tl-spotlight-results">${members || '<p class="tl-muted">Sin integrantes registrados.</p>'}</div>
            `;
            foot.innerHTML = '<button type="button" class="tl-btn" data-close-dialog="detailDialog">Cerrar</button>';
        } catch (err) {
            body.innerHTML = U().renderErrorState(err.message);
            foot.innerHTML = '<button type="button" class="tl-btn" data-close-dialog="detailDialog">Cerrar</button>';
        }
    }

    async function openPresidenteDetail(slug, triggerEl) {
        const body = document.getElementById('detailDialogBody');
        const foot = document.getElementById('detailDialogFooter');
        setDetailHeader('Ejecutivo Federal', 'Cargando dossier presidencial...');
        body.innerHTML = U().renderSkeletonCards(2);
        foot.innerHTML = '';
        openDialog('detailDialog', triggerEl);

        try {
            const res = await A().getPresidenteDetail(slug);
            const p = res.presidente;
            const mode = A().mode;
            setDetailHeader(`Presidencia ${p.periodo}`, p.nombre_completo);
            const semClass = (t) => (t === 'verde' ? 'tl-pill-ok' : (t === 'amarillo' ? 'tl-pill-warn' : 'tl-pill-danger'));
            const renderItems = (list) => (list || []).map((it) => {
                const href = U().safeUrl(it.fuente_url, '');
                return `<div class="tl-card" style="margin-bottom:0.65rem;"><div class="tl-card-meta"><span class="tl-pill ${semClass(it.fuente_tipo)}">${U().escapeHtml((it.fuente_tipo || 'verde').toUpperCase())}</span><strong>${U().escapeHtml(it.titulo)}</strong></div><p class="tl-muted">${U().escapeHtml(it.descripcion)}</p>${href ? `<a href="${U().escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${U().escapeHtml(it.fuente_nombre || 'Fuente oficial')}</a>` : ''}</div>`;
            }).join('');

            body.innerHTML = `
                <div class="tl-card-head" style="margin-bottom:1rem;">
                    ${U().renderAvatar(p.nombre_completo, p.foto_url, '#1B2A3D', 64, mode)}
                    <div>
                        <h3>${U().escapeHtml(p.nombre_completo)}</h3>
                        <p class="tl-muted">${U().escapeHtml(p.resumen_cargo || '')}</p>
                        <div class="tl-card-meta">
                            ${U().renderPartyBadge(p.partido_actual, '#1B2A3D')}
                            ${p.votos_obtenidos ? `<span class="tl-pill tl-tabular">${U().formatNumber(p.votos_obtenidos)} votos (${p.porcentaje_votos}%)</span>` : ''}
                        </div>
                    </div>
                </div>
                <h4>Acciones y decretos documentados</h4>
                ${renderItems(p.logros)}
                <h4 style="margin-top:1rem;">Controversias y señalamientos</h4>
                ${renderItems(p.polemicas)}
            `;
            const dof = U().safeUrl(p.bando_dof_url, '');
            foot.innerHTML = `${dof ? `<a class="tl-btn tl-btn-accent" href="${U().escapeHtml(dof)}" target="_blank" rel="noopener noreferrer">Bando DOF</a>` : ''}<button type="button" class="tl-btn" data-close-dialog="detailDialog">Cerrar</button>`;
        } catch (err) {
            body.innerHTML = U().renderErrorState(err.message);
            foot.innerHTML = '<button type="button" class="tl-btn" data-close-dialog="detailDialog">Cerrar</button>';
        }
    }

    function openReportDialog(config, triggerEl) {
        const body = document.getElementById('reportDialogBody');
        const cfg = config || {};
        openDialog('reportDialog', triggerEl);
        if (!A().supportsWrite) {
            body.innerHTML = `${U().renderStaticNotice('El envío de reportes ciudadanos solo está disponible cuando ejecutas el servidor dinámico local (app/).')}<div class="tl-dialog-footer" style="padding:1rem 0 0;"><button type="button" class="tl-btn" data-close-dialog="reportDialog">Entendido</button></div>`;
            return;
        }
        body.innerHTML = `
            <form id="tlReportForm">
                <p class="tl-muted">Expediente: <strong>${U().escapeHtml(cfg.nombre || 'General')}</strong></p>
                <div style="margin-bottom:0.75rem;">
                    <label class="tl-field-label" for="repCat">Categoría</label>
                    <select id="repCat" class="tl-select" required>
                        <option value="dato_desactualizado">Dato desactualizado</option>
                        <option value="error_partido">Filiación o partido incorrecto</option>
                        <option value="enlace_roto">Enlace oficial roto</option>
                        <option value="otro">Otro</option>
                    </select>
                </div>
                <div style="margin-bottom:0.75rem;">
                    <label class="tl-field-label" for="repDetalle">Descripción fáctica (mínimo 5 caracteres)</label>
                    <textarea id="repDetalle" class="tl-textarea" required minlength="5" maxlength="2000"></textarea>
                </div>
                <div style="margin-bottom:1rem;">
                    <label class="tl-field-label" for="repFuente">URL oficial de respaldo (opcional)</label>
                    <input id="repFuente" type="url" class="tl-input" placeholder="https://www.gob.mx/...">
                </div>
                <div id="repMsg" aria-live="polite"></div>
                <div class="tl-dialog-footer" style="padding:0.75rem 0 0;">
                    <button type="button" class="tl-btn" data-close-dialog="reportDialog">Cancelar</button>
                    <button type="submit" class="tl-btn tl-btn-primary">Enviar reporte</button>
                </div>
            </form>
        `;
        const form = document.getElementById('tlReportForm');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const msg = document.getElementById('repMsg');
            try {
                const res = await A().submitReporte({
                    categoria: document.getElementById('repCat').value,
                    detalle: document.getElementById('repDetalle').value.trim(),
                    fuente_url: document.getElementById('repFuente').value.trim(),
                    origen_tipo: cfg.tipo || 'politico',
                    origen_id: cfg.slug || '',
                    origen_nombre: cfg.nombre || '',
                    origen_url: global.location.href,
                });
                msg.innerHTML = `<div class="tl-notice tl-notice-ok">Reporte registrado. Folio: <strong>${U().escapeHtml(res.ticket_id || 'OK')}</strong></div>`;
                form.reset();
            } catch (err) {
                msg.innerHTML = `<div class="tl-notice tl-notice-danger">${U().escapeHtml(err.message)}</div>`;
            }
        });
    }

    function openDownloadsDialog(triggerEl) {
        const body = document.getElementById('downloadsDialogBody');
        openDialog('downloadsDialog', triggerEl);
        const csvBtn = A().mode === 'api'
            ? `<a class="tl-btn tl-btn-primary" href="${A().getExploradorCsvUrl({ page: 1, limit: 5000 })}">${I().svg('download', 15)} Descargar CSV del Explorador</a>`
            : `<button type="button" class="tl-btn tl-btn-primary" id="btnStaticDownloadCsv">${I().svg('download', 15)} Descargar CSV del Explorador</button>`;

        body.innerHTML = `
            <p class="tl-muted">Todos los datos provienen de portales oficiales mexicanos bajo licencia CC BY 4.0.</p>
            <div class="tl-hero-actions">
                ${csvBtn}
                <button type="button" class="tl-btn" data-route-jump="explorador">Abrir Explorador avanzado</button>
            </div>
        `;
        const sBtn = document.getElementById('btnStaticDownloadCsv');
        if (sBtn && A().exportExploradorStaticCsv) {
            sBtn.addEventListener('click', () => A().exportExploradorStaticCsv({}));
        }
    }

    function initSpotlight() {
        const input = document.getElementById('spotlightInput');
        const results = document.getElementById('spotlightResults');
        if (!input || !results) return;
        let timer = null;

        input.addEventListener('input', () => {
            const q = input.value.trim();
            clearTimeout(timer);
            if (q.length < 2) {
                results.innerHTML = '<p class="tl-muted">Escribe al menos 2 caracteres para buscar.</p>';
                return;
            }
            timer = setTimeout(async () => {
                try {
                    const leg = Number((document.getElementById('globalLegSelect') || {}).value || 66);
                    const res = await A().buscarRapido(q, leg);
                    const items = res.resultados || [];
                    if (!items.length) {
                        results.innerHTML = '<p class="tl-muted">Sin coincidencias.</p>';
                        return;
                    }
                    results.innerHTML = items.map((it) =>
                        `<button type="button" class="tl-spotlight-item" data-open-politico="${U().escapeHtml(it.slug)}">` +
                        `<span><strong>${U().escapeHtml(U().formatDisplayName(it.nombre))}</strong><br><span class="tl-muted">${U().escapeHtml(it.camara || '')} · ${U().escapeHtml(it.partido || '')}</span></span>` +
                        `<span class="tl-pill">${U().escapeHtml(it.entidad || '')}</span></button>`
                    ).join('');
                } catch (err) {
                    results.innerHTML = U().renderErrorState(err.message);
                }
            }, 180);
        });
    }

    function bindGlobalDialogEvents() {
        document.addEventListener('click', (e) => {
            const closeBtn = e.target.closest('[data-close-dialog]');
            if (closeBtn) {
                closeDialog(closeBtn.getAttribute('data-close-dialog'));
                return;
            }
            if (e.target.tagName === 'DIALOG' && e.target.open) {
                closeDialog(e.target.id);
                return;
            }
            const polBtn = e.target.closest('[data-open-politico]');
            if (polBtn) {
                const slug = polBtn.getAttribute('data-open-politico');
                if (slug) {
                    closeDialog('spotlightDialog');
                    openPoliticoDetail(slug, null, polBtn);
                }
                return;
            }
            const repBtn = e.target.closest('[data-action="report-pol"]');
            if (repBtn) {
                openReportDialog({ slug: repBtn.getAttribute('data-slug'), nombre: repBtn.getAttribute('data-name') }, repBtn);
            }
        });
        initSpotlight();
    }

    global.TlatoaDialogs = {
        openDialog,
        closeDialog,
        openPoliticoDetail,
        openEstadoDetail,
        openComisionDetail,
        openPresidenteDetail,
        openReportDialog,
        openDownloadsDialog,
        bindGlobalDialogEvents,
    };
})(window);
