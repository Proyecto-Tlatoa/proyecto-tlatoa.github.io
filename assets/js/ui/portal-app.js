/* Proyecto Tlatoa — Orquestador Principal del Portal Editorial Unificado */
(function (global) {
    'use strict';

    const U = () => global.TlatoaUtils;
    const A = () => global.TlatoaAdapter;
    const D = () => global.TlatoaDialogs;

    const ROUTE_PATHS = {
        panorama: '/',
        directorio: '/politicos',
        explorador: '/explorador',
        presidentes: '/presidentes',
        comisiones: '/comisiones',
        estudios: '/estudios',
        electoral: '/electoral',
        metodologia: '/metodologia',
    };

    const state = {
        view: 'panorama',
        slug: '',
        leg: 66,
        category: 'todos',
        sub: '',
        query: '',
        party: 'todos',
        active: '',
    };

    function readInitialState() {
        const b = document.body;
        if (!b) return;
        state.view = b.getAttribute('data-view') || 'panorama';
        state.slug = b.getAttribute('data-slug') || '';
        state.leg = Number(b.getAttribute('data-leg') || 66);
        state.category = b.getAttribute('data-category') || 'todos';
        state.sub = b.getAttribute('data-sub') || '';
        state.query = b.getAttribute('data-query') || '';
        state.party = b.getAttribute('data-party') || 'todos';
        state.active = b.getAttribute('data-active') || '';

        if (global.location.hash && global.location.hash.length > 1) {
            const raw = global.location.hash.slice(1);
            const [routePart, qsPart] = raw.split('?');
            const cleanRoute = routePart.replace(/^\/+/, '');
            if (ROUTE_PATHS[cleanRoute]) state.view = cleanRoute;
            if (qsPart) {
                const sp = new URLSearchParams(qsPart);
                if (sp.get('q')) state.query = sp.get('q');
                if (sp.get('slug')) state.slug = sp.get('slug');
                if (sp.get('estado')) state.sub = sp.get('estado');
            }
        }
    }

    function updateActiveNav() {
        document.querySelectorAll('#tl-nav-primary [data-route], #tl-mobile-drawer [data-route]').forEach((btn) => {
            const on = btn.getAttribute('data-route') === state.view;
            btn.classList.toggle('is-active', on);
            if (on) btn.setAttribute('aria-current', 'page');
            else btn.removeAttribute('aria-current');
        });
        const legSel = document.getElementById('globalLegSelect');
        if (legSel && String(state.leg) !== '0') legSel.value = String(state.leg || 66);
    }

    function closeMenus() {
        const more = document.getElementById('navMoreMenu');
        if (more) more.open = false;
        const drawer = document.getElementById('tl-mobile-drawer');
        const toggle = document.getElementById('btnMobileMenu');
        if (drawer) drawer.classList.remove('is-open');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
    }

    function renderCurrentView() {
        const root = document.getElementById('appRoot');
        if (!root) return;
        updateActiveNav();

        if (state.view === 'panorama') global.TlatoaMapView.render(root, state);
        else if (state.view === 'directorio') global.TlatoaCatalogView.render(root, state);
        else if (state.view === 'explorador') global.TlatoaExploradorView.render(root, state);
        else if (state.view === 'presidentes') global.TlatoaSectionsView.renderPresidentes(root, state);
        else if (state.view === 'comisiones') global.TlatoaSectionsView.renderComisiones(root, state);
        else if (state.view === 'estudios') global.TlatoaSectionsView.renderEstudios(root, state);
        else if (state.view === 'electoral') global.TlatoaSectionsView.renderElectoral(root, state);
        else global.TlatoaSectionsView.renderMetodologia(root, state);
    }

    function navigate(view, opts) {
        const nextView = ROUTE_PATHS[view] ? view : 'panorama';
        state.view = nextView;
        state.slug = (opts && opts.slug) || '';
        state.sub = (opts && opts.estado) || '';
        state.query = (opts && opts.q) || '';
        state.category = (opts && opts.category) || 'todos';

        if (A().mode === 'api') {
            const target = ROUTE_PATHS[nextView] || '/';
            if (global.location.pathname !== target) {
                global.history.pushState({ view: nextView }, '', target);
            }
        } else {
            global.location.hash = `#${nextView}`;
        }

        closeMenus();
        renderCurrentView();
        global.scrollTo({ top: 0, behavior: 'auto' });
    }

    function updateNetworkStatus() {
        const badge = document.getElementById('networkBadge');
        if (!badge) return;
        badge.textContent = navigator.onLine ? 'En línea' : 'Sin conexión (caché)';
    }

    function bindShellEvents() {
        const menuBtn = document.getElementById('btnMobileMenu');
        const drawer = document.getElementById('tl-mobile-drawer');
        if (menuBtn && drawer) {
            menuBtn.addEventListener('click', () => {
                const open = drawer.classList.toggle('is-open');
                menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
        }

        document.addEventListener('click', (e) => {
            const more = document.getElementById('navMoreMenu');
            if (more && more.open && !e.target.closest('#navMoreMenu')) {
                more.open = false;
            }
            if (drawer && drawer.classList.contains('is-open') && !e.target.closest('.tl-navbar')) {
                closeMenus();
            }

            const navBtn = e.target.closest('[data-route]');
            if (navBtn) {
                e.preventDefault();
                navigate(navBtn.getAttribute('data-route'));
                return;
            }
            const jumpBtn = e.target.closest('[data-route-jump]');
            if (jumpBtn) {
                D().closeDialog('downloadsDialog');
                navigate(jumpBtn.getAttribute('data-route-jump'));
                return;
            }
            const retryBtn = e.target.closest('[data-retry-view]');
            if (retryBtn) {
                renderCurrentView();
                return;
            }
            const filterStateBtn = e.target.closest('[data-filter-state]');
            if (filterStateBtn) {
                D().closeDialog('detailDialog');
                navigate('directorio', { estado: filterStateBtn.getAttribute('data-filter-state') });
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeMenus();
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                D().openDialog('spotlightDialog', document.activeElement);
                const inp = document.getElementById('spotlightInput');
                if (inp) setTimeout(() => inp.focus(), 30);
            }
        });

        const legSel = document.getElementById('globalLegSelect');
        if (legSel) {
            legSel.addEventListener('change', () => {
                state.leg = Number(legSel.value || 66);
                renderCurrentView();
            });
        }

        const themeBtn = document.getElementById('btnThemeToggle');
        if (themeBtn) themeBtn.addEventListener('click', U().toggleTheme);

        const spotBtn = document.getElementById('btnOpenSpotlight');
        if (spotBtn) {
            spotBtn.addEventListener('click', () => {
                D().openDialog('spotlightDialog', spotBtn);
                const inp = document.getElementById('spotlightInput');
                if (inp) setTimeout(() => inp.focus(), 30);
            });
        }

        ['btnNavDownloads', 'btnMobileDownloads', 'btnFooterDownloads'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('click', () => {
                    closeMenus();
                    D().openDownloadsDialog(el);
                });
            }
        });

        const backTop = document.getElementById('btnBackToTop');
        if (backTop) {
            global.addEventListener('scroll', () => {
                backTop.hidden = global.scrollY < 380;
            }, { passive: true });
            backTop.addEventListener('click', () => global.scrollTo({ top: 0, behavior: 'smooth' }));
        }

        global.addEventListener('online', updateNetworkStatus);
        global.addEventListener('offline', updateNetworkStatus);
        global.addEventListener('popstate', () => {
            if (A().mode === 'api') {
                const match = Object.keys(ROUTE_PATHS).find((k) => ROUTE_PATHS[k] === global.location.pathname);
                if (match) {
                    state.view = match;
                    renderCurrentView();
                }
            }
        });
    }

    function init() {
        U().initTheme();
        readInitialState();
        D().bindGlobalDialogEvents();
        bindShellEvents();
        updateNetworkStatus();

        const modeBadge = document.getElementById('modeBadge');
        if (modeBadge) modeBadge.textContent = A().mode === 'api' ? 'API en vivo' : 'Edición estática';

        if (state.view !== 'panorama') {
            A().getMapaData(state.leg || 66).then((d) => {
                const sb = document.getElementById('statusBadge');
                const fc = (d.resumen_nacional && d.resumen_nacional.fecha_corte) || (d.generated_at ? d.generated_at.slice(0, 10) : '');
                if (sb && fc) sb.textContent = `Corte: ${U().formatSpanishDate(fc)}`;
            }).catch(() => {});
        }

        if (A().mode === 'static' && 'serviceWorker' in navigator) {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        }

        renderCurrentView();
    }

    global.TlatoaApp = { init, navigate, state };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})(window);
