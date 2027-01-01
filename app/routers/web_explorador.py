"""Router web para el Explorador de datos y el Observatorio de Estudios Académicos."""

import asyncio
from typing import Optional

from fastapi import APIRouter, Query, Request

from app.core.config import settings
from app.core.templates import templates
from app.services.data_service import data_service

router = APIRouter(tags=["Explorador y Estudios"])


@router.get("/explorador")
@router.get("/reportes")
async def explorador_view(
    request: Request,
    q: str = Query(""),
    nivel: str = Query("todos"),
    cargo: str = Query("todos"),
    entidad: str = Query("todos"),
    partido: str = Query("todos"),
    transicion: str = Query("todos"),
    principio: str = Query("todos"),
    licencia: str = Query("todos"),
    reeleccion: str = Query("todos"),
    periodo: str = Query("todos"),
    educacion: str = Query("todos"),
    page: int = Query(1, ge=1),
):
    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"Explorador de Datos y Reportes Ciudadanos | {settings.APP_NAME}",
                "description": "Herramienta de auditoría ciudadana para filtrar y exportar información oficial.",
                "canonical": "/explorador",
            },
            "initial_view": "explorador",
            "initial_slug": "",
            "initial_leg": 66,
            "initial_category": cargo,
            "initial_sub": entidad,
            "initial_query": q,
            "initial_party": partido,
        },
    )


@router.get("/estudios")
@router.get("/estudios/{categoria}")
async def estudios_view(
    request: Request,
    categoria: Optional[str] = None,
    leg: Optional[int] = Query(None),
):
    cat_act = categoria if categoria in ("todos", "posgrados", "licenciatura", "media-trunca") else "todos"
    titulos_seo = {
        "todos": "Nivel de Estudios y Grados Académicos de la Clase Política Mexicana",
        "posgrados": "Representantes y Políticos con Posgrado (Maestría y Doctorado)",
        "licenciatura": "Representantes y Políticos con Licenciatura e Ingeniería",
        "media-trunca": "Políticos con Educación Media Superior y Carrera Trunca",
    }

    return templates.TemplateResponse(
        request=request,
        name="portal.html",
        context={
            "seo": {
                "title": f"{titulos_seo.get(cat_act, titulos_seo['todos'])} — {settings.APP_NAME}",
                "description": "Radiografía curricular y grados académicos de representantes públicos en México.",
                "canonical": f"/estudios/{cat_act}" if cat_act != "todos" else "/estudios",
            },
            "initial_view": "estudios",
            "initial_slug": "",
            "initial_leg": leg if leg else 66,
            "initial_category": cat_act,
            "initial_sub": "",
        },
    )


@router.get("/partials/estudios")
@router.get("/api/estudios")
async def api_estudios_paginados(
    q: str = Query("", description="Búsqueda libre"),
    categoria: str = Query("todos", description="Nivel académico"),
    cargos: str = Query("todos", description="Cargos separados por coma"),
    estado: str = Query("todos", description="Slug de entidad"),
    partido: str = Query("todos", description="Partido político"),
    disciplina: str = Query("todas", description="Área o disciplina"),
    institucion: str = Query("todas", description="Tipo de institución"),
    activo: Optional[str] = Query(None, description="Solo activos"),
    page: int = Query(1, ge=1),
    limit: int = Query(32, ge=1, le=100),
):
    solo_activos = activo in ("1", "true")
    res = await asyncio.to_thread(
        data_service.get_directorio_estudios_paginado,
        q=q,
        categoria=categoria,
        cargos=cargos,
        estado=estado,
        partido=partido,
        disciplina=disciplina,
        institucion=institucion,
        solo_activos=solo_activos,
        page=page,
        limit=limit,
    )
    card_tmpl = templates.env.get_template("partials/card_estudios.html")
    html_cards = "".join(card_tmpl.render({"p": p}) for p in res["items"])
    estado_info = None
    if estado != "todos":
        est_obj = data_service.estados_catalog.get(data_service.normalizar_entidad(estado))
        if est_obj:
            estado_info = {"slug": est_obj["slug"], "nombre": est_obj["nombre"]}

    return {
        "ok": True,
        "page": page,
        "limit": limit,
        "total_filtrados": res["total_filtrados"],
        "total_universo": res["total_universo"],
        "total_pages": res["total_pages"],
        "has_more": res["has_more"],
        "items": res["items"],
        "html": html_cards,
        "stats": res["stats"],
        "estado_info": estado_info,
    }
