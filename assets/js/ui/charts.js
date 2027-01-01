/* Proyecto Tlatoa — Gráficas Editoriales Nativas en SVG y CSS Puro */
(function (global) {
    'use strict';

    const U = () => global.TlatoaUtils;

    function renderHorizontalBars(items, maxItems) {
        const list = (items || []).slice(0, maxItems || 7);
        if (!list.length) return '<p class="tl-muted">Sin datos de distribución disponibles.</p>';
        const maxVal = Math.max(1, ...list.map((it) => Number(it.count || it.cantidad || 0)));
        return list.map((it) => {
            const rawName = it.label || it.nombre || it.partido || 'Sin datos';
            const label = U().escapeHtml(rawName);
            const val = Number(it.count || it.cantidad || 0);
            const pctWidth = Math.max(3, Math.round((val / maxVal) * 100));
            const pctLabel = it.pct !== undefined ? ` (${it.pct}%)` : '';
            const color = it.color ? U().safeHex(it.color, '#345B82') : U().getEditorialPartyColor(rawName, false);
            return (
                `<div class="tl-bar-row">` +
                `<span class="tl-muted">${label}</span>` +
                `<div class="tl-bar-track" role="presentation"><div class="tl-bar-fill" style="width:${pctWidth}%;background:${color};"></div></div>` +
                `<strong class="tl-tabular">${U().formatNumber(val)}${U().escapeHtml(pctLabel)}</strong>` +
                `</div>`
            );
        }).join('');
    }

    function renderProportionalBar(segments) {
        const valid = (segments || []).filter((s) => Number(s.pct || 0) > 0);
        if (!valid.length) return '';
        const bars = valid.map((s) => {
            const color = U().safeHex(s.color, '#5F6B7A');
            const title = `${U().escapeHtml(s.label)}: ${s.pct}%`;
            return `<div style="width:${s.pct}%;background:${color};" title="${title}"></div>`;
        }).join('');
        const legend = valid.map((s) => {
            const color = U().safeHex(s.color, '#5F6B7A');
            return `<span class="tl-pill"><span class="tl-swatch" aria-hidden="true" style="background:${color};"></span>${U().escapeHtml(s.label)} <strong class="tl-tabular">${s.pct}%</strong></span>`;
        }).join(' ');
        return `<div class="tl-composition-bar" role="img" aria-label="Distribución proporcional">${bars}</div><div class="tl-card-meta">${legend}</div>`;
    }

    function renderStackedBar(segments) {
        return renderProportionalBar(segments);
    }

    function renderMicroBar(pct, color) {
        const safePct = Math.max(2, Math.min(100, Number(pct || 0)));
        const fill = U().safeHex(color, '#1F5A52');
        return `<div class="tl-micro-track" role="presentation"><div class="tl-micro-fill" style="width:${safePct}%;background:${fill};"></div></div>`;
    }

    function renderRingSvg(percent, label, color) {
        const pct = Math.max(0, Math.min(100, Number(percent || 0)));
        const r = 24;
        const c = 2 * Math.PI * r;
        const offset = c - (pct / 100) * c;
        const stroke = U().safeHex(color, '#1F5A52');
        return (
            `<div style="display:flex;align-items:center;gap:0.75rem;">` +
            `<svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">` +
            `<circle cx="32" cy="32" r="${r}" fill="none" stroke="var(--border-subtle)" stroke-width="6"/>` +
            `<circle cx="32" cy="32" r="${r}" fill="none" stroke="${stroke}" stroke-width="6" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 32 32)" stroke-linecap="round"/>` +
            `<text x="32" y="36" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor">${Math.round(pct)}%</text>` +
            `</svg>` +
            `<div><div class="tl-muted">${U().escapeHtml(label)}</div><strong class="tl-tabular">${pct.toFixed(1)}%</strong></div>` +
            `</div>`
        );
    }

    global.TlatoaCharts = {
        renderHorizontalBars,
        renderProportionalBar,
        renderStackedBar,
        renderMicroBar,
        renderRingSvg,
    };
})(window);
