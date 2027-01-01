/* Proyecto Tlatoa — Utilidades UI, Paleta Cartográfica Editorial, Tema Claro por Defecto */
(function (global) {
    'use strict';

    const I = () => global.TlatoaIcons || { svg: () => '' };

    function escapeHtml(str) {
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normalizeText(str) {
        return String(str || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
    }

    function safeUrl(url, fallback) {
        const raw = String(url || '').trim();
        if (!raw) return fallback || '';
        if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
        if (raw.startsWith('./') || raw.startsWith('#')) return raw;
        const low = raw.toLowerCase();
        if (low.startsWith('https://') || low.startsWith('http://')) return raw;
        return fallback || '';
    }

    function safeHex(color, fallback) {
        const raw = String(color || '').trim();
        if (raw.startsWith('var(--')) return raw;
        return /^#[0-9a-fA-F]{3,8}$/.test(raw) ? raw : (fallback || '#5F6B7A');
    }

    function getEditorialPartyColor(partyName, forMap) {
        const norm = normalizeText(partyName);
        if (!norm || norm === 'sin datos' || norm === 'sin registro') {
            return forMap ? 'var(--map-nodata)' : '#5F6B7A';
        }
        if (norm.includes('morena')) return '#8A3B46';
        if (norm === 'pan' || norm.includes('accion nacional')) return '#345B82';
        if (norm === 'pri' || norm.includes('revolucionario institucional')) return '#3B6B56';
        if (norm.includes('movimiento ciudadano') || norm === 'mc') return '#B86B3F';
        if (norm.includes('pvem') || norm.includes('verde')) return '#637A4D';
        if (norm === 'pt' || norm.includes('del trabajo') || norm === 'prd' || norm.includes('nueva alianza') || norm === 'pes') {
            return '#8C734B';
        }
        return '#5F6B7A';
    }

    const LOWER_WORDS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);
    const ACRONYMS = new Set([
        'PAN', 'PRI', 'PT', 'PVEM', 'PRD', 'MC', 'PES', 'INE', 'DOF', 'SIL',
        'CDMX', 'SEGOB', 'SNI', 'UNAM', 'IPN', 'UAM', 'LXVI', 'LXV', 'LXIV',
        'LXIII', 'LXII', 'LXI', 'LX', 'LIX', 'LVIII', 'LVII',
    ]);
    const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

    function formatDisplayName(raw) {
        const text = String(raw || '').trim();
        if (!text) return '';
        const letters = text.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
        const isAllCaps = letters.length > 2 && letters === letters.toUpperCase();
        return text.split(/\s+/).map((word, idx) => {
            const clean = word.replace(/[.,;:()]/g, '').toUpperCase();
            if (ACRONYMS.has(clean)) return word.toUpperCase();
            if (!isAllCaps) return word;
            const lower = word.toLowerCase();
            if (idx > 0 && LOWER_WORDS.has(lower)) return lower;
            return lower.charAt(0).toUpperCase() + lower.slice(1);
        }).join(' ');
    }

    function inferSourceLabel(fuenteUrl, categoria) {
        const u = String(fuenteUrl || '').toLowerCase();
        if (u.includes('sil.gobernacion.gob.mx')) return 'SIL / SEGOB';
        if (u.includes('diputados.gob.mx')) return 'Cámara de Diputados';
        if (u.includes('senado.gob.mx')) return 'Senado';
        if (u.includes('ine.mx')) return 'INE';
        if (u.includes('dof.gob.mx') || u.includes('diariooficial')) return 'DOF';
        if (u.includes('gob.mx')) {
            if (categoria === 'alcalde') return 'Directorio Municipal';
            if (categoria === 'diputado_local') return 'Congreso Local';
            return 'Portal Oficial .gob.mx';
        }
        if (categoria === 'alcalde') return 'Ayuntamiento';
        if (categoria === 'diputado_local') return 'Congreso Local';
        if (categoria === 'presidente') return 'DOF / Presidencia';
        return 'Fuente Oficial';
    }

    function formatSpanishDate(isoStr) {
        const m = String(isoStr || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return String(isoStr || '2026');
        const month = MONTHS_ES[Math.max(0, Math.min(11, Number(m[2]) - 1))];
        return `${m[3]} ${month} ${m[1]}`;
    }

    function buildIssueUrl(title) {
        return `https://github.com/Proyecto-Tlatoa/proyecto-tlatoa/issues/new?title=${encodeURIComponent(String(title || 'Imprecisión de datos'))}`;
    }

    function formatNumber(n) {
        const num = Number(n || 0);
        return Number.isFinite(num) ? num.toLocaleString('es-MX') : '0';
    }

    function resolvePhotoUrl(rawUrl, mode) {
        const val = String(rawUrl || '').trim();
        if (!val) return '';
        if (mode === 'static') {
            if (val.startsWith('./assets/')) return val;
            if (val.startsWith('/assets/')) return '.' + val;
            if (val.startsWith('/photos/')) return './assets/photos/' + val.slice('/photos/'.length);
            if (val.startsWith('/storage/raw/photos/')) return './assets/photos/' + val.slice('/storage/raw/photos/'.length);
            return val.startsWith('https://') ? val : '';
        }
        return safeUrl(val, '');
    }

    function renderAvatar(nombre, fotoUrl, color, size, mode) {
        const px = Number(size) || 48;
        const safeColor = safeHex(color, '#525D6B');
        const resolved = resolvePhotoUrl(fotoUrl, mode);
        const initials = escapeHtml(String(nombre || 'PT').trim().slice(0, 2).toUpperCase() || 'PT');
        const inner = resolved
            ? `<img src="${escapeHtml(resolved)}" alt="Fotografía de ${escapeHtml(nombre)}" loading="lazy" width="${px}" height="${px}">`
            : `<span class="tl-avatar-initials" aria-hidden="true">${initials}</span>`;
        return `<div class="tl-avatar" style="width:${px}px;height:${px}px;border-color:${safeColor};">${inner}</div>`;
    }

    function renderPartyBadge(partido) {
        const label = escapeHtml(partido || 'Sin datos');
        const hex = getEditorialPartyColor(partido, false);
        return `<span class="party-badge" title="${label}"><span class="tl-swatch" aria-hidden="true" style="background:${hex};border-radius:50%;"></span><span>${label}</span></span>`;
    }

    function renderSkeletonCards(count) {
        const n = Number(count) || 6;
        return `<div class="tl-grid tl-grid-3" aria-busy="true">${Array.from({ length: n }).map(() => '<div class="tl-skeleton tl-skeleton-card"></div>').join('')}</div>`;
    }

    function renderEmptyState(title, hint, actionAttr) {
        const btn = actionAttr ? `<button type="button" class="tl-btn" ${actionAttr}>Restablecer filtros</button>` : '';
        return `<div class="tl-empty-state"><p><strong>${escapeHtml(title)}</strong></p><p class="tl-muted">${escapeHtml(hint || '')}</p>${btn}</div>`;
    }

    function renderErrorState(message, retryAttr) {
        const btn = retryAttr ? `<button type="button" class="tl-btn tl-btn-primary" ${retryAttr}>${I().svg('refresh', 15)} Reintentar</button>` : '';
        return `<div class="tl-notice tl-notice-danger" role="alert"><p><strong>No fue posible cargar la información.</strong> ${escapeHtml(message || '')}</p>${btn}</div>`;
    }

    function renderStaticNotice(text) {
        return `<div class="tl-notice tl-notice-warn" role="status"><strong>Modo consulta estática:</strong> ${escapeHtml(text)}</div>`;
    }

    function neutralizeCsvCell(value) {
        let s = String(value === null || value === undefined ? '' : value).replace(/\r?\n/g, ' ');
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return '"' + s.replace(/"/g, '""') + '"';
    }

    function triggerDownload(content, filename, mime) {
        const blob = new Blob([content], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function exportCsvClient(headers, rows, filename) {
        const csv = '\uFEFF' + [headers.map(neutralizeCsvCell).join(','), ...rows.map((r) => r.map(neutralizeCsvCell).join(','))].join('\r\n');
        triggerDownload(csv, filename || 'proyecto_tlatoa.csv', 'text/csv;charset=utf-8;');
        showToast(`Archivo CSV generado (${formatNumber(rows.length)} registros).`);
    }

    function exportJsonClient(data, filename) {
        triggerDownload(JSON.stringify(data, null, 2), filename || 'proyecto_tlatoa.json', 'application/json;charset=utf-8;');
        showToast('Archivo JSON descargado.');
    }

    let toastTimer = null;
    function showToast(msg) {
        const el = document.getElementById('liveToastRegion');
        if (!el || !msg) return;
        clearTimeout(toastTimer);
        el.innerHTML = `<div class="tl-toast-pill">${escapeHtml(msg)}</div>`;
        toastTimer = setTimeout(() => { el.innerHTML = ''; }, 3200);
    }

    function applyTheme(theme) {
        const next = theme === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('tlatoa-theme', next); } catch (_) {}
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', next === 'dark' ? '#0B1016' : '#172A3A');
        const btn = document.getElementById('btnThemeToggle');
        if (btn) {
            btn.setAttribute('aria-pressed', next === 'dark' ? 'true' : 'false');
            btn.setAttribute('aria-label', next === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
            btn.innerHTML = I().svg(next === 'dark' ? 'sun' : 'moon', 18);
        }
    }

    function initTheme() {
        let saved = 'light';
        try {
            const stored = localStorage.getItem('tlatoa-theme');
            if (stored === 'dark' || stored === 'light') saved = stored;
        } catch (_) {}
        applyTheme(saved);
    }

    function toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        applyTheme(current === 'dark' ? 'light' : 'dark');
    }

    global.TlatoaUtils = {
        escapeHtml,
        normalizeText,
        safeUrl,
        safeHex,
        getEditorialPartyColor,
        formatDisplayName,
        inferSourceLabel,
        formatSpanishDate,
        buildIssueUrl,
        formatNumber,
        resolvePhotoUrl,
        renderAvatar,
        renderPartyBadge,
        renderSkeletonCards,
        renderEmptyState,
        renderErrorState,
        renderStaticNotice,
        exportCsvClient,
        exportJsonClient,
        showToast,
        initTheme,
        toggleTheme,
    };
})(window);
