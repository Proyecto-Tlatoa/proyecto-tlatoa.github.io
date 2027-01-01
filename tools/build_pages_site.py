#!/usr/bin/env python3
"""
Compilador del sitio estático PWA para GitHub Pages (Proyecto Tlatoa).
Exporta datos estáticos desde SQLite FTS5, sincroniza UI/CSS/JS 1:1 mediante
tools.sync_frontends y versiona pages/sw.js sin dependencias externas.
"""

import hashlib
import json
import re
import shutil
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.core.config import settings  # noqa: E402
from app.services import comisiones_service, mapa_service  # noqa: E402
from app.services.catalog_builder import ensure_index  # noqa: E402
from app.services.catalog_sources import LEGISLATURAS_CATALOG, categorize_cargo  # noqa: E402
from app.services.presidentes_service import get_presidentes_list, get_semaforo_definiciones  # noqa: E402
from tools.sync_frontends import SHARED_CSS, SHARED_UI_JS, sync as sync_ui  # noqa: E402

PAGES_DIR = ROOT_DIR / "pages"
DATA_DIR = PAGES_DIR / "data"
ASSETS_DIR = PAGES_DIR / "assets"
ICONS_DIR = ASSETS_DIR / "icons"


def _sync_pwa_icons(src_assets: Path) -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    tecolote_png = src_assets / "tecolote.png"
    if not tecolote_png.exists():
        return
    try:
        from PIL import Image
        with Image.open(tecolote_png) as img:
            base = img.convert("RGBA")
            for size, name in ((180, "apple-touch-icon-180.png"), (192, "icon-192.png"), (512, "icon-512.png")):
                resized = base.resize((size, size))
                resized.save(ICONS_DIR / name, "PNG")
                if size in (192, 512):
                    resized.save(src_assets / f"icon-{size}.png", "PNG")
            base.resize((180, 180)).save(src_assets / "apple-touch-icon-180.png", "PNG")
    except Exception:
        for name in ("apple-touch-icon-180.png", "icon-192.png", "icon-512.png"):
            shutil.copy2(tecolote_png, ICONS_DIR / name)
        shutil.copy2(tecolote_png, src_assets / "icon-192.png")
        shutil.copy2(tecolote_png, src_assets / "icon-512.png")
        shutil.copy2(tecolote_png, src_assets / "apple-touch-icon-180.png")


def _write_pages_manifest() -> None:
    manifest = {
        "name": "Proyecto Tlatoa — Observatorio Cívico",
        "short_name": "Tlatoa",
        "description": "Buscador ciudadano offline-first de representantes públicos en México con fuentes oficiales.",
        "start_url": "./",
        "scope": "./",
        "display": "standalone",
        "background_color": "#F5F7F9",
        "theme_color": "#1B2A3D",
        "lang": "es",
        "dir": "ltr",
        "icons": [
            {"src": "./assets/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
            {"src": "./assets/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"},
        ],
    }
    (PAGES_DIR / "site.webmanifest").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def _write_sw_js(build_hash: str) -> None:
    cached = [
        "./",
        "./index.html",
        "./404.html",
        "./site.webmanifest",
        *[f"./assets/css/{c}" for c in SHARED_CSS],
        *[f"./assets/js/ui/{j}" for j in SHARED_UI_JS],
        "./assets/js/adapters/static-adapter.js",
        "./assets/js/redirect404.js",
        "./assets/banner.png",
        "./assets/favicon.svg",
        "./assets/favicon.ico",
        "./assets/icons/icon-192.png",
        "./assets/icons/icon-512.png",
        "./assets/icons/apple-touch-icon-180.png",
        "./assets/img/tecolote.svg",
        "./data/search_index.json",
        "./data/mexico_paths.json",
        "./data/estados.json",
        "./data/presidentes.json",
        "./data/comisiones.json",
    ]
    assets_literal = ",\n    ".join(f"'{a}'" for a in cached)
    sw_code = f"""/**
 * Service Worker — Proyecto Tlatoa (Modo PWA Offline)
 * Versionado automáticamente en cada compilación por tools/build_pages_site.py.
 */

const CACHE_NAME = 'tlatoa-pages-{build_hash}';
const ASSETS_TO_CACHE = [
    {assets_literal}
];

self.addEventListener('install', (event) => {{
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => Promise.allSettled(
            ASSETS_TO_CACHE.map((asset) => cache.add(asset))
        ))
    );
    self.skipWaiting();
}});

self.addEventListener('activate', (event) => {{
    event.waitUntil(
        caches.keys().then((keys) => Promise.all(
            keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        ))
    );
    self.clients.claim();
}});

self.addEventListener('fetch', (event) => {{
    if (event.request.method !== 'GET') return;
    const reqUrl = new URL(event.request.url);
    if (reqUrl.origin !== self.location.origin) return;

    const isDataOrNav =
        event.request.mode === 'navigate' ||
        reqUrl.pathname.endsWith('/index.html') ||
        reqUrl.pathname.includes('/data/');

    if (isDataOrNav) {{
        event.respondWith(
            fetch(event.request)
                .then((response) => {{
                    if (response && response.ok) {{
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
                    }}
                    return response;
                }})
                .catch(async () => {{
                    const cached = await caches.match(event.request);
                    if (cached) return cached;
                    if (event.request.mode === 'navigate') return caches.match('./index.html');
                    return Response.error();
                }})
        );
        return;
    }}

    event.respondWith(
        caches.match(event.request).then((cached) => {{
            if (cached) return cached;
            return fetch(event.request).then((response) => {{
                if (response && response.ok && reqUrl.pathname.includes('/assets/')) {{
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
                }}
                return response;
            }});
        }})
    );
}});
"""
    (PAGES_DIR / "sw.js").write_text(sw_code, encoding="utf-8")


def build() -> None:
    print("🚀 Compilando sitio estático PWA para GitHub Pages...")
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    (PAGES_DIR / ".nojekyll").touch()

    _sync_pwa_icons(ROOT_DIR / "assets")
    _write_pages_manifest()
    sync_ui()

    dest_photos = ASSETS_DIR / "photos"
    if dest_photos.exists():
        shutil.rmtree(dest_photos)
    dest_photos.mkdir(parents=True, exist_ok=True)

    local_photo_files = set()
    for src_dir in (ROOT_DIR / "storage" / "raw" / "photos", ROOT_DIR / "assets" / "img" / "presidentes"):
        if not src_dir.exists():
            continue
        for ext in ("*.jpg", "*.png", "*.webp"):
            for p_file in src_dir.glob(ext):
                shutil.copy2(p_file, dest_photos / p_file.name)
                local_photo_files.add(p_file.name)

    db_path = ensure_index(settings.INDEX_DB_PATH)
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row

    rows = conn.execute(
        """
        SELECT slug, nombre_completo, partido, partido_color, cargo, categoria,
               camara, entidad, municipio, legislatura, es_activo, grado_codigo,
               grado_academico, disciplina, institucion_tipo, periodo, nivel,
               foto_url, fuente_url, datos_json
        FROM politicos
        ORDER BY es_activo DESC, nombre_completo ASC
        """
    ).fetchall()

    items = []
    for r in rows:
        dj = json.loads(r["datos_json"]) if r["datos_json"] else {}
        ref_sil = str(dj.get("referencia_sil") or "")
        foto = r["foto_url"] or ""
        slug = r["slug"]
        slug_base = slug.replace("-mexico", "")
        final_foto = ""

        if foto and Path(foto).name in local_photo_files:
            final_foto = f"./assets/photos/{Path(foto).name}"
        elif f"{slug}.jpg" in local_photo_files:
            final_foto = f"./assets/photos/{slug}.jpg"
        elif f"{slug_base}.jpg" in local_photo_files:
            final_foto = f"./assets/photos/{slug_base}.jpg"
        elif ref_sil and f"{ref_sil}.jpg" in local_photo_files:
            final_foto = f"./assets/photos/{ref_sil}.jpg"
        elif foto.startswith("https://"):
            final_foto = foto

        cat_final = r["categoria"] or categorize_cargo(r["cargo"], r["camara"])
        items.append({
            "s": slug,
            "n": r["nombre_completo"],
            "p": r["partido"] or "Sin datos",
            "c": r["partido_color"] or "#59616B",
            "r": r["cargo"] or "Servidor Público",
            "e": r["entidad"] or "México",
            "k": cat_final,
            "a": int(r["es_activo"] or 0),
            "f": final_foto,
            "u": r["fuente_url"] or "",
            "l": int(r["legislatura"] or 0),
            "m": r["municipio"] or "",
            "ca": r["camara"] or "",
            "g": r["grado_codigo"] or "sin_registro",
            "ga": r["grado_academico"] or "Sin datos",
            "d": r["disciplina"] or "General / Diversa",
            "it": r["institucion_tipo"] or "No especificada",
            "pe": r["periodo"] or "",
            "ni": r["nivel"] or "",
        })

    exp_rows = conn.execute("SELECT datos_json FROM explorador_items ORDER BY es_actual DESC, nombre_completo ASC").fetchall()
    explorador_items = [json.loads(r["datos_json"]) for r in exp_rows]
    conn.close()

    (DATA_DIR / "search_index.json").write_text(
        json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    (DATA_DIR / "explorador_index.json").write_text(
        json.dumps(explorador_items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    estados_dict = mapa_service.get_estados_data(66)
    estados_payload = {
        "legislatura": 66,
        "meta_legislatura": LEGISLATURAS_CATALOG[66],
        "legislaturas_catalog": LEGISLATURAS_CATALOG,
        "total_politicos": len(items),
        "estados_lista": list(estados_dict.values()),
        "capas_mapa": mapa_service.get_mapa_capas(66),
        "resumen_360": mapa_service.get_resumen_360_estados(66),
        "resumen_nacional": mapa_service.get_resumen_nacional(66),
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    (DATA_DIR / "estados.json").write_text(
        json.dumps(estados_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    coms = comisiones_service.get_comisiones(66)
    comisiones_list = []
    for c in coms.values():
        comisiones_list.append({
            "slug": c.get("slug", ""),
            "nombre": c.get("nombre", ""),
            "camara": c.get("camara", "Congreso"),
            "camara_tag": c.get("camara_tag", "Congreso"),
            "total_integrantes": c.get("total_integrantes", 0),
            "presidente": c.get("presidente"),
            "partidos_stats": [
                {"partido": p, "cantidad": cnt, "color": "#2E5A88"}
                for p, cnt in list((c.get("partidos_conteo") or {}).items())[:6]
            ],
            "integrantes": [
                {
                    "slug": m.get("slug", ""),
                    "nombre_completo": m.get("nombre_completo", ""),
                    "puesto": m.get("puesto", ""),
                    "partido": m.get("partido", ""),
                    "entidad": m.get("entidad", ""),
                }
                for m in (c.get("integrantes") or [])
            ],
        })
    (DATA_DIR / "comisiones.json").write_text(
        json.dumps({"ok": True, "comisiones": comisiones_list}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    pres_list = get_presidentes_list()
    for pr in pres_list:
        foto_name = Path(pr.get("foto_url") or "").name
        if foto_name and foto_name in local_photo_files:
            pr["foto_url"] = f"./assets/photos/{foto_name}"
    (DATA_DIR / "presidentes.json").write_text(
        json.dumps(
            {"ok": True, "total": len(pres_list), "semaforo": get_semaforo_definiciones(), "presidentes": pres_list},
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )

    mexico_paths_src = ROOT_DIR / "storage" / "data" / "mexico_paths.json"
    mexico_paths_dest = DATA_DIR / "mexico_paths.json"
    if mexico_paths_src.exists():
        shutil.copy2(mexico_paths_src, mexico_paths_dest)

    hasher = hashlib.sha256()
    for ui_file in (
        DATA_DIR / "search_index.json",
        mexico_paths_dest,
        PAGES_DIR / "index.html",
        PAGES_DIR / "404.html",
        *[ASSETS_DIR / "css" / c for c in SHARED_CSS],
        *[ASSETS_DIR / "js" / "ui" / j for j in SHARED_UI_JS],
    ):
        if ui_file.exists():
            hasher.update(ui_file.read_bytes())

    build_hash = hasher.hexdigest()[:10]
    _write_sw_js(build_hash)

    size_mb = (DATA_DIR / "search_index.json").stat().st_size / (1024 * 1024)
    print(f"✅ Catálogo Pages compilado: {len(items):,} registros ({size_mb:.2f} MB) | SW hash: {build_hash}")


if __name__ == "__main__":
    build()
