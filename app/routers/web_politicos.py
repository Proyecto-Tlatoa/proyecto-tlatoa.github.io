"""Router web del directorio de políticos, perfiles individuales y comisiones."""

import asyncio
from typing import Optional

from fastapi import APIRouter, HTTPException, Query, Request

from app.core.config import settings
from app.core.templates import templates
from app.services.data_service import data_service

router = APIRouter(tags=["Políticos y Comisiones"])


@router.get("/politicos")
async def politicos_view(
    request: Request,
    leg: Optional[str] = Query(None),
    q: str = Query(""),
    cargo: str = Query("todos"),
    estado: str = Query("todos"),
    partido: str = Query("todos"),
    activo: Optional[str] = Query(None),
):
    num_leg = int(leg) if leg and leg.isdigit() and int(leg) > 0 else 0
    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"Directorio de Políticos y Representantes de México | {settings.APP_NAME}",
                "description": "Directorio ciudadano de figuras públicas mexicanas con fuentes oficiales verificables.",
                "canonical": "/politicos",
            },
            "initial_view": "directorio",
            "initial_slug": "",
            "initial_leg": num_leg,
            "initial_category": cargo,
            "initial_sub": estado,
            "initial_query": q,
            "initial_party": partido,
            "initial_active": "1" if activo in ("1", "true") else "",
        },
    )


@router.get("/partials/politicos")
async def partials_politicos_paginados(
    q: str = Query("", description="Búsqueda libre"),
    leg: Optional[str] = Query(None, description="Legislatura"),
    cargo: str = Query("todos", description="Cargo"),
    estado: str = Query("todos", description="Estado"),
    partido: str = Query("todos", description="Partido"),
    activo: Optional[str] = Query(None, description="Solo activos"),
    page: int = Query(1, ge=1),
    limit: int = Query(32, ge=1, le=100),
):
    num_leg = int(leg) if leg and leg.isdigit() and int(leg) > 0 else None
    solo_activos = activo in ("1", "true")
    res = await asyncio.to_thread(
        data_service.get_directorio_paginado,
        q=q,
        leg=num_leg,
        cargo=cargo,
        estado=estado,
        partido=partido,
        solo_activos=solo_activos,
        page=page,
        limit=limit,
    )
    card_tmpl = templates.env.get_template("partials/card_politico.html")
    html_cards = "".join(card_tmpl.render({"p": p}) for p in res["items"])
    return {
        "ok": True,
        "page": res["page"],
        "limit": res["limit"],
        "total_filtrados": res["total"],
        "total_pages": res["total_pages"],
        "has_more": res["has_more"],
        "items": res["items"],
        "html": html_cards,
    }


@router.get("/politicos/{slug}")
async def politico_view(request: Request, slug: str, leg: Optional[int] = Query(None)):
    pol = await asyncio.to_thread(data_service.get_politico_by_slug, slug, leg)
    if not pol:
        raise HTTPException(status_code=404, detail="Legislador o figura pública no encontrada")

    pol_leg = int(pol.get("legislatura") or (leg if leg else 66))
    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"{pol.get('nombre_completo')} ({pol.get('partido')}) — {pol.get('camara')} | {settings.APP_NAME}",
                "description": f"Expediente oficial de {pol.get('nombre_completo')} por {pol.get('entidad')}.",
                "canonical": f"/politicos/{pol.get('slug', slug)}",
            },
            "initial_view": "directorio",
            "initial_slug": pol.get("slug", slug),
            "initial_leg": pol_leg,
            "initial_category": "politico",
            "initial_sub": "",
        },
    )


@router.get("/comisiones")
async def comisiones_view(request: Request, leg: Optional[int] = Query(None)):
    if leg == 0:
        legislatura = 0
        romano = "Histórico"
    else:
        legislatura = leg if leg and leg in data_service.LEGISLATURAS_CATALOG else 66
        romano = data_service.LEGISLATURAS_CATALOG.get(legislatura, data_service.LEGISLATURAS_CATALOG[66])["romano"]

    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"Comisiones del Congreso de la Unión ({romano}) | {settings.APP_NAME}",
                "description": "Directorio ciudadano de comisiones legislativas del Congreso de la Unión.",
                "canonical": f"/comisiones{f'?leg={legislatura}' if legislatura != 66 else ''}",
            },
            "initial_view": "comisiones",
            "initial_slug": "",
            "initial_leg": legislatura,
            "initial_category": "todos",
            "initial_sub": "",
        },
    )


@router.get("/comisiones/{slug}")
async def comision_detalle_view(request: Request, slug: str, leg: Optional[int] = Query(None)):
    legislatura = leg if (leg is not None and (leg in data_service.LEGISLATURAS_CATALOG or leg == 0)) else None
    comision = await asyncio.to_thread(data_service.get_comision_by_slug, slug, legislatura)
    if not comision:
        raise HTTPException(status_code=404, detail="Comisión no encontrada")

    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"{comision.get('nombre')} — Integrantes y Mesa Directiva | {settings.APP_NAME}",
                "description": f"Composición e integrantes de {comision.get('nombre')}.",
                "canonical": f"/comisiones/{comision.get('slug', slug)}",
            },
            "initial_view": "comisiones",
            "initial_slug": comision.get("slug", slug),
            "initial_leg": comision.get("legislatura", 66),
            "initial_category": "comision",
            "initial_sub": "",
        },
    )
