from __future__ import annotations

import datetime as dt
import io
import secrets
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from PIL import Image

from app.core.config import settings
from app.core.security import current_user
from app.models import User


router = APIRouter(prefix="/media", tags=["media"])


ALLOWED_IMAGE = {"image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif"}
ALLOWED_AUDIO = {"audio/mpeg", "audio/mp3", "audio/ogg", "audio/wav", "audio/webm"}


def _date_dir(base: Path) -> Path:
    today = dt.datetime.utcnow().strftime("%Y/%m")
    p = base / today
    p.mkdir(parents=True, exist_ok=True)
    return p


@router.post("/image", status_code=status.HTTP_201_CREATED)
async def upload_image(
    file: UploadFile = File(...),
    user: User = Depends(current_user),
) -> dict:
    if file.content_type not in ALLOWED_IMAGE:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unsupported image type")

    raw = await file.read()
    if len(raw) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Image too large")

    # Downscale and compress to webp for efficient mobile delivery.
    try:
        img = Image.open(io.BytesIO(raw))
        img = img.convert("RGB") if img.mode in ("P", "CMYK") else img.convert("RGBA") if img.mode == "LA" else img
        img.thumbnail((1400, 1400))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Invalid image: {exc}")

    out_dir = _date_dir(settings.media_path / "img")
    name = f"{secrets.token_hex(8)}.webp"
    out_path = out_dir / name
    save_img = img.convert("RGB") if img.mode not in ("RGB",) else img
    save_img.save(out_path, format="WEBP", quality=82, method=6)

    rel = out_path.relative_to(settings.media_path).as_posix()
    return {"url": f"{settings.public_media_base}/{rel}"}


@router.post("/audio", status_code=status.HTTP_201_CREATED)
async def upload_audio(
    file: UploadFile = File(...),
    user: User = Depends(current_user),
) -> dict:
    if file.content_type not in ALLOWED_AUDIO:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Unsupported audio type")

    raw = await file.read()
    if len(raw) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Audio too large")

    ext_map = {
        "audio/mpeg": "mp3",
        "audio/mp3": "mp3",
        "audio/ogg": "ogg",
        "audio/wav": "wav",
        "audio/webm": "webm",
    }
    ext = ext_map[file.content_type]
    out_dir = _date_dir(settings.media_path / "audio")
    name = f"{secrets.token_hex(8)}.{ext}"
    out_path = out_dir / name
    out_path.write_bytes(raw)

    rel = out_path.relative_to(settings.media_path).as_posix()
    return {"url": f"{settings.public_media_base}/{rel}"}
