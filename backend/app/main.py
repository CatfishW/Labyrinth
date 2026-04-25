from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.db import init_db
from app.routers import ai, auth, decks, dictionary, exchange, images, media, social, study


logger = logging.getLogger("labyrinth")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    logger.info("Labyrinth backend ready on %s:%d (root=%s)", settings.host, settings.port, settings.root_path)
    yield


app = FastAPI(
    title="Labyrinth API",
    version="0.1.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> JSONResponse:
    return JSONResponse({"status": "ok", "service": "labyrinth", "version": app.version})


app.include_router(auth.router, prefix="/api")
app.include_router(decks.router, prefix="/api")
app.include_router(media.router, prefix="/api")
app.include_router(images.router, prefix="/api")
app.include_router(dictionary.router, prefix="/api")
app.include_router(study.router, prefix="/api")
app.include_router(exchange.router, prefix="/api")
app.include_router(social.router, prefix="/api")
app.include_router(ai.router, prefix="/api")
