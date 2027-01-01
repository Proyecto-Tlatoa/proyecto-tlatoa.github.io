"""Router de vistas principales, estados, legislaturas, metodología y sitemap."""

import asyncio
from datetime import datetime, timezone
from xml.sax.saxutils import escape as xml_escape

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse

from app.core.config import settings
from app.core.templates import templates
from app.services.data_service import data_service

router = APIRouter(tags=["Vistas Web"])


@router.get("/")
async def home_view(request: Request, leg: int = Query(66, description="Número de legislatura")):
    legislatura = leg if leg in data_service.LEGISLATURAS_CATALOG else 66
    meta_leg = data_service.LEGISLATURAS_CATALOG.get(legislatura, data_service.LEGISLATURAS_CATALOG[66])

    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"{settings.APP_NAME} — Gobernadores, Alcaldes y Congreso de México ({meta_leg['romano']} Legislatura)",
                "description": "Observatorio cívico e independiente de representantes públicos en México con fuentes oficiales verificables.",
                "canonical": "/",
            },
            "initial_view": "panorama",
            "initial_slug": "",
            "initial_leg": legislatura,
            "initial_category": "todos",
            "initial_sub": "",
        },
    )


@router.get("/metodologia")
@router.get("/fuentes")
async def metodologia_view(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"Metodología y Fuentes Oficiales | {settings.APP_NAME}",
                "description": f"Metodología, neutralidad y fuentes oficiales primarias empleadas en {settings.APP_NAME}.",
                "canonical": "/metodologia",
            },
            "initial_view": "metodologia",
            "initial_slug": "",
            "initial_leg": 66,
            "initial_category": "todos",
            "initial_sub": "",
        },
    )


@router.get("/desarrolladores")
async def desarrolladores_view(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"Guía para Desarrolladores | {settings.APP_NAME}",
                "description": f"Cómo ejecutar y auditar {settings.APP_NAME} en local y en Docker.",
                "canonical": "/desarrolladores",
            },
            "initial_view": "metodologia",
            "initial_slug": "",
            "initial_leg": 66,
            "initial_category": "desarrolladores",
            "initial_sub": "",
        },
    )


@router.get("/legislaturas")
async def legislaturas_index_view(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"Legislaturas del Congreso de la Unión — Archivo Histórico | {settings.APP_NAME}",
                "description": "Periodos constitucionales del Congreso de la Unión: LXVI a LVII.",
                "canonical": "/legislaturas",
            },
            "initial_view": "metodologia",
            "initial_slug": "",
            "initial_leg": 66,
            "initial_category": "legislaturas",
            "initial_sub": "",
        },
    )


@router.get("/legislaturas/{num}")
async def legislatura_view(request: Request, num: int):
    if num not in data_service.LEGISLATURAS_CATALOG:
        raise HTTPException(status_code=404, detail="Legislatura no encontrada")
    return await home_view(request, leg=num)


@router.get("/estados/{slug}")
async def estado_view(request: Request, slug: str, leg: int = Query(66)):
    legislatura = leg if leg in data_service.LEGISLATURAS_CATALOG else 66
    estado = await asyncio.to_thread(data_service.get_estado_by_slug, slug, legislatura)
    if not estado:
        raise HTTPException(status_code=404, detail="Estado no encontrado")

    meta_leg = data_service.LEGISLATURAS_CATALOG.get(legislatura, data_service.LEGISLATURAS_CATALOG[66])
    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"Legisladores Federales de {estado.get('nombre')} ({meta_leg['romano']} Legislatura) | {settings.APP_NAME}",
                "description": f"Senadores y diputados federales de {estado.get('nombre')} en la {meta_leg['romano']} Legislatura.",
                "canonical": f"/estados/{estado.get('slug', slug)}",
            },
            "initial_view": "panorama",
            "initial_slug": estado.get("slug", slug),
            "initial_leg": legislatura,
            "initial_category": "estado",
            "initial_sub": "",
        },
    )


@router.get("/electoral")
async def electoral_view(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"Auditoría Electoral Ciudadana — {settings.APP_NAME}",
                "description": "Sube y sanitiza fotografías de actas de casilla sin metadatos EXIF/GPS.",
                "canonical": "/electoral",
            },
            "initial_view": "electoral",
            "initial_slug": "",
            "initial_leg": 66,
            "initial_category": "todos",
            "initial_sub": "",
        },
    )


@router.get("/sitemap.xml")
async def sitemap_xml(request: Request):
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    base = str(request.base_url).rstrip("/")
    static_paths = [
        ("/", "1.0"),
        ("/politicos", "0.95"),
        ("/explorador", "0.95"),
        ("/estudios", "0.9"),
        ("/presidentes", "0.9"),
        ("/legislaturas", "0.9"),
        ("/comisiones", "0.9"),
        ("/metodologia", "0.8"),
        ("/electoral", "0.8"),
    ]
    urls = [
        f"<url><loc>{xml_escape(base + path)}</loc><lastmod>{now}</lastmod><priority>{prio}</priority></url>"
        for path, prio in static_paths
    ]
    for est_slug in data_service.estados_catalog:
        urls.append(f"<url><loc>{xml_escape(f'{base}/estados/{est_slug}')}</loc><lastmod>{now}</lastmod><priority>0.8</priority></url>")
    pols = await asyncio.to_thread(data_service.get_politicos, 66)
    for p in pols[:200]:
        s = xml_escape(str(p.get("slug") or ""))
        if s:
            urls.append(f"<url><loc>{xml_escape(f'{base}/politicos/{s}')}</loc><lastmod>{now}</lastmod><priority>0.75</priority></url>")

    xml_content = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>"
    )
    return Response(content=xml_content, media_type="application/xml")


@router.get("/favicon.ico", include_in_schema=False)
async def favicon_ico():
    ico_path = settings.ASSETS_DIR / "favicon.ico"
    if ico_path.exists():
        return FileResponse(ico_path, media_type="image/x-icon")
    svg_path = settings.ASSETS_DIR / "favicon.svg"
    if svg_path.exists():
        return FileResponse(svg_path, media_type="image/svg+xml")
    return Response(status_code=404)


@router.get("/favicon.svg", include_in_schema=False)
async def favicon_svg():
    svg_path = settings.ASSETS_DIR / "favicon.svg"
    return FileResponse(svg_path, media_type="image/svg+xml") if svg_path.exists() else Response(status_code=404)


@router.get("/robots.txt", include_in_schema=False)
async def robots_txt():
    p = settings.ASSETS_DIR / "robots.txt"
    return FileResponse(p, media_type="text/plain; charset=utf-8") if p.exists() else Response(status_code=404)


@router.get("/llms.txt", include_in_schema=False)
async def llms_txt():
    p = settings.ASSETS_DIR / "llms.txt"
    return FileResponse(p, media_type="text/plain; charset=utf-8") if p.exists() else Response(status_code=404)


@router.get("/site.webmanifest", include_in_schema=False)
async def site_webmanifest():
    p = settings.ASSETS_DIR / "site.webmanifest"
    return FileResponse(p, media_type="application/manifest+json") if p.exists() else Response(status_code=404)
