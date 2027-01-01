#!/usr/bin/env python3
"""
Sincronizador y validador de paridad 1:1 entre el frontend dinámico (app/ + assets/)
y el frontend estático para GitHub Pages (pages/). Cero dependencias externas.
"""

import argparse
import re
import shutil
import sys
from pathlib import Path
from typing import List

ROOT_DIR = Path(__file__).resolve().parent.parent
TEMPLATES_DIR = ROOT_DIR / "app" / "templates"
ASSETS_DIR = ROOT_DIR / "assets"
PAGES_DIR = ROOT_DIR / "pages"
PAGES_ASSETS_DIR = PAGES_DIR / "assets"

SHARED_CSS = ("tokens.css", "base.css", "layout.css", "components.css")
SHARED_UI_JS = (
    "icons.js",
    "utils.js",
    "charts.js",
    "dialogs.js",
    "map-view.js",
    "catalog-view.js",
    "explorador-view.js",
    "sections-view.js",
    "portal-app.js",
)

BANNED_EXTERNAL_TOKENS = (
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "cdnjs.cloudflare.com",
    "unpkg.com",
    "cdn.jsdelivr.net",
    "stackpath.bootstrapcdn.com",
    "maxcdn.bootstrapcdn.com",
    "kit.fontawesome.com",
    "ui-avatars.com",
    "via.placeholder.com",
    "images.weserv.nl",
    "es.wikipedia.org/api",
    "bootstrap.min.css",
    "bootstrap.bundle.min.js",
    "bootstrap-icons",
)


def _render_static_index_html() -> str:
    src = (TEMPLATES_DIR / "portal.html").read_text(encoding="utf-8")
    out = src
    out = re.sub(
        r"<title>.*?</title>",
        "<title>Proyecto Tlatoa — Observatorio Ciudadano de México</title>",
        out,
        flags=re.DOTALL,
    )
    out = re.sub(
        r'<meta name="description" content=".*?">',
        '<meta name="description" content="Observatorio ciudadano independiente de datos abiertos sobre representantes públicos en México con fuentes oficiales verificables.">',
        out,
        flags=re.DOTALL,
    )
    out = out.replace('href="/site.webmanifest"', 'href="./site.webmanifest"')
    out = out.replace('href="/assets/', 'href="./assets/')
    out = out.replace('src="/assets/', 'src="./assets/')
    out = out.replace(
        "/assets/js/adapters/api-adapter.js",
        "./assets/js/adapters/static-adapter.js",
    )
    out = re.sub(
        r"<body\b[^>]*>",
        '<body\n'
        '    data-tlatoa-mode="static"\n'
        '    data-view="panorama"\n'
        '    data-slug=""\n'
        '    data-leg="66"\n'
        '    data-category="todos"\n'
        '    data-sub=""\n'
        '    data-query=""\n'
        '    data-party="todos"\n'
        '    data-active=""\n'
        '>',
        out,
        count=1,
        flags=re.DOTALL,
    )
    return out


def _render_static_404_html() -> str:
    return """<!DOCTYPE html>
<html lang="es" data-theme="light">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>Página no encontrada — Proyecto Tlatoa</title>
    <meta name="theme-color" content="#1B2A3D">
    <link rel="icon" type="image/svg+xml" href="./assets/favicon.svg">
    <link rel="stylesheet" href="./assets/css/tokens.css">
    <link rel="stylesheet" href="./assets/css/base.css">
    <link rel="stylesheet" href="./assets/css/layout.css">
    <link rel="stylesheet" href="./assets/css/components.css">
</head>
<body class="tl-404-body">
    <main class="tl-404-card" role="main">
        <img src="./assets/img/tecolote.svg" alt="Tecolote de Proyecto Tlatoa" width="56" height="56" style="margin:0 auto 1rem;">
        <span class="tl-kicker">Error 404</span>
        <h1>Página no encontrada</h1>
        <p class="tl-muted">La ruta solicitada no existe dentro del Observatorio Ciudadano. Redirigiremos tu consulta al portal principal.</p>
        <div class="tl-hero-actions" style="justify-content:center;">
            <a id="btnHome" href="./" class="tl-btn tl-btn-primary">Volver al Observatorio</a>
            <a href="./#directorio" class="tl-btn">Ir al Directorio</a>
        </div>
    </main>
    <script src="./assets/js/redirect404.js"></script>
</body>
</html>
"""


def sync() -> None:
    """Sincroniza CSS, JS UI, adaptador estático, recursos locales y HTML hacia pages/."""
    for legacy_vendor in (ASSETS_DIR / "vendor", PAGES_ASSETS_DIR / "vendor"):
        if legacy_vendor.exists():
            shutil.rmtree(legacy_vendor)

    css_dest = PAGES_ASSETS_DIR / "css"
    if css_dest.exists():
        shutil.rmtree(css_dest)
    css_dest.mkdir(parents=True, exist_ok=True)
    for name in SHARED_CSS:
        shutil.copy2(ASSETS_DIR / "css" / name, css_dest / name)

    js_dest = PAGES_ASSETS_DIR / "js"
    if js_dest.exists():
        shutil.rmtree(js_dest)
    (js_dest / "ui").mkdir(parents=True, exist_ok=True)
    (js_dest / "adapters").mkdir(parents=True, exist_ok=True)

    for name in SHARED_UI_JS:
        shutil.copy2(ASSETS_DIR / "js" / "ui" / name, js_dest / "ui" / name)
    shutil.copy2(
        ASSETS_DIR / "js" / "adapters" / "static-adapter.js",
        js_dest / "adapters" / "static-adapter.js",
    )
    shutil.copy2(ASSETS_DIR / "js" / "redirect404.js", js_dest / "redirect404.js")

    for filename in ("banner.png", "tecolote.png", "favicon.svg", "favicon.ico", "apple-touch-icon-180.png", "icon-192.png", "icon-512.png"):
        src = ASSETS_DIR / filename
        if src.exists():
            shutil.copy2(src, PAGES_ASSETS_DIR / filename)

    img_src = ASSETS_DIR / "img"
    img_dest = PAGES_ASSETS_DIR / "img"
    if img_src.exists():
        if img_dest.exists():
            shutil.rmtree(img_dest)
        shutil.copytree(img_src, img_dest)

    (PAGES_DIR / "index.html").write_text(_render_static_index_html(), encoding="utf-8")
    (PAGES_DIR / "404.html").write_text(_render_static_404_html(), encoding="utf-8")
    print("✅ Paridad UI/CSS/JS sincronizada hacia pages/")


def check() -> List[str]:
    """Ejecuta auditoría estricta de cero dependencias externas, CSP y paridad 1:1."""
    errors: List[str] = []

    for legacy_vendor in (ASSETS_DIR / "vendor", PAGES_ASSETS_DIR / "vendor"):
        if legacy_vendor.exists():
            errors.append(f"Directorio vendor prohibido aún existe: {legacy_vendor.relative_to(ROOT_DIR)}")

    for css_name in SHARED_CSS:
        a_css = ASSETS_DIR / "css" / css_name
        p_css = PAGES_ASSETS_DIR / "css" / css_name
        if not a_css.exists() or not p_css.exists():
            errors.append(f"Falta CSS compartido: {css_name}")
        elif a_css.read_bytes() != p_css.read_bytes():
            errors.append(f"Desfase de paridad en CSS: {css_name}")

    for js_name in SHARED_UI_JS:
        a_js = ASSETS_DIR / "js" / "ui" / js_name
        p_js = PAGES_ASSETS_DIR / "js" / "ui" / js_name
        if not a_js.exists() or not p_js.exists():
            errors.append(f"Falta JS UI compartido: {js_name}")
        elif a_js.read_bytes() != p_js.read_bytes():
            errors.append(f"Desfase de paridad en JS UI: {js_name}")

    scan_roots = [TEMPLATES_DIR, ASSETS_DIR, PAGES_DIR]
    for root in scan_roots:
        for path in root.rglob("*"):
            if not path.is_file() or path.suffix not in (".html", ".css", ".js", ".webmanifest"):
                continue
            if "photos" in path.parts:
                continue
            txt = path.read_text(encoding="utf-8", errors="ignore")
            rel = path.relative_to(ROOT_DIR)
            for token in BANNED_EXTERNAL_TOKENS:
                if token in txt:
                    errors.append(f"Dependencia prohibida '{token}' en {rel}")
            if path.suffix in (".html", ".css"):
                if re.search(r"<script[^>]+src=[\"']https?://", txt, re.I):
                    errors.append(f"<script> externo en {rel}")
                if re.search(r"<link[^>]+href=[\"']https?://", txt, re.I):
                    errors.append(f"<link> externo en {rel}")
                if re.search(r"@import\s+url\([\"']?https?://", txt, re.I):
                    errors.append(f"@import externo en {rel}")
            if path.suffix == ".html":
                if re.findall(r"<script(?![^>]*\bsrc=)[^>]*>", txt, re.I):
                    errors.append(f"<script> inline prohibido (CSP) en {rel}")
                if "javascript:void" in txt.lower() or re.search(r"\bon(?:click|error|load|change|submit)\s*=", txt, re.I):
                    errors.append(f"Manejador inline prohibido (CSP) en {rel}")

    for html_name in ("index.html", "404.html"):
        html_file = PAGES_DIR / html_name
        if not html_file.exists():
            errors.append(f"Falta pages/{html_name}")
            continue
        txt = html_file.read_text(encoding="utf-8")
        if re.search(r'(?:src|href)="/(?:assets|site\.webmanifest)', txt):
            errors.append(f"Ruta absoluta /assets detectada en pages/{html_name}; debe ser relativa ./")
        for ref in re.findall(r'(?:src|href)="(\./(?:assets|data|site\.webmanifest)[^"]*)"', txt):
            target = (PAGES_DIR / ref.lstrip("./")).resolve()
            if not target.exists():
                errors.append(f"Recurso faltante '{ref}' referenciado en pages/{html_name}")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Sincroniza y valida paridad 1:1 de frontends.")
    parser.add_argument("--check", action="store_true", help="Valida paridad y cero dependencias sin modificar archivos.")
    args = parser.parse_args()

    if args.check:
        errs = check()
        if errs:
            for e in errs:
                print(f"❌ {e}", file=sys.stderr)
            return 1
        print("✅ Auditoría 1:1 y cero dependencias externas aprobada.")
        return 0

    sync()
    errs = check()
    if errs:
        for e in errs:
            print(f"❌ {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
