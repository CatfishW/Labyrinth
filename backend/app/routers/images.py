from __future__ import annotations

import re
from typing import List
from urllib.parse import quote_plus

import httpx
from fastapi import APIRouter, Depends, Query

from app.core.config import settings
from app.core.security import current_user
from app.models import User
from app.schemas import ImageSearchItem, ImageSearchOut


router = APIRouter(prefix="/images", tags=["images"])


def _clean_query(q: str) -> str:
    cleaned = re.sub(r"\s+", " ", q).strip()
    return cleaned[:120]


def _dedupe(items: List[ImageSearchItem], limit: int) -> List[ImageSearchItem]:
    seen: set[str] = set()
    out: List[ImageSearchItem] = []
    for item in items:
        key = item.url or item.thumb_url
        if not key or key in seen:
            continue
        seen.add(key)
        out.append(item)
        if len(out) >= limit:
            break
    return out


async def _search_pexels(client: httpx.AsyncClient, query: str, limit: int) -> List[ImageSearchItem]:
    if not settings.pexels_api_key:
        return []
    resp = await client.get(
        "https://api.pexels.com/v1/search",
        params={"query": query, "per_page": min(limit, 12), "orientation": "landscape"},
        headers={"Authorization": settings.pexels_api_key},
    )
    resp.raise_for_status()
    data = resp.json()
    items: List[ImageSearchItem] = []
    for p in data.get("photos", []):
        src = p.get("src") or {}
        url = str(src.get("large2x") or src.get("large") or src.get("original") or "")
        if not url:
            continue
        items.append(
            ImageSearchItem(
                id=f"pexels:{p.get('id', '')}",
                provider="Pexels",
                url=url,
                thumb_url=str(src.get("medium") or src.get("small") or url),
                source_url=str(p.get("url") or ""),
                title=str(p.get("alt") or query),
                author=str(p.get("photographer") or ""),
                license="Pexels License",
                width=int(p.get("width") or 0),
                height=int(p.get("height") or 0),
            )
        )
    return items


async def _search_unsplash(client: httpx.AsyncClient, query: str, limit: int) -> List[ImageSearchItem]:
    if not settings.unsplash_access_key:
        return []
    resp = await client.get(
        "https://api.unsplash.com/search/photos",
        params={"query": query, "per_page": min(limit, 12), "orientation": "landscape", "content_filter": "high"},
        headers={"Authorization": f"Client-ID {settings.unsplash_access_key}"},
    )
    resp.raise_for_status()
    data = resp.json()
    items: List[ImageSearchItem] = []
    for p in data.get("results", []):
        urls = p.get("urls") or {}
        links = p.get("links") or {}
        user = p.get("user") or {}
        url = str(urls.get("regular") or urls.get("full") or "")
        if not url:
            continue
        items.append(
            ImageSearchItem(
                id=f"unsplash:{p.get('id', '')}",
                provider="Unsplash",
                url=url,
                thumb_url=str(urls.get("small") or urls.get("thumb") or url),
                source_url=str(links.get("html") or ""),
                title=str(p.get("alt_description") or p.get("description") or query),
                author=str(user.get("name") or ""),
                license="Unsplash License",
                width=int(p.get("width") or 0),
                height=int(p.get("height") or 0),
            )
        )
    return items


async def _search_pixabay(client: httpx.AsyncClient, query: str, limit: int) -> List[ImageSearchItem]:
    if not settings.pixabay_api_key:
        return []
    resp = await client.get(
        "https://pixabay.com/api/",
        params={
            "key": settings.pixabay_api_key,
            "q": query,
            "image_type": "photo",
            "safesearch": "true",
            "per_page": min(limit, 12),
        },
    )
    resp.raise_for_status()
    data = resp.json()
    items: List[ImageSearchItem] = []
    for p in data.get("hits", []):
        url = str(p.get("largeImageURL") or p.get("webformatURL") or "")
        if not url:
            continue
        items.append(
            ImageSearchItem(
                id=f"pixabay:{p.get('id', '')}",
                provider="Pixabay",
                url=url,
                thumb_url=str(p.get("previewURL") or p.get("webformatURL") or url),
                source_url=str(p.get("pageURL") or ""),
                title=str(p.get("tags") or query),
                author=str(p.get("user") or ""),
                license="Pixabay Content License",
                width=int(p.get("imageWidth") or 0),
                height=int(p.get("imageHeight") or 0),
            )
        )
    return items


async def _search_wikimedia(client: httpx.AsyncClient, query: str, limit: int) -> List[ImageSearchItem]:
    resp = await client.get(
        "https://commons.wikimedia.org/w/api.php",
        params={
            "action": "query",
            "generator": "search",
            "gsrsearch": query,
            "gsrnamespace": 6,
            "gsrlimit": min(limit, 12),
            "prop": "imageinfo",
            "iiprop": "url|size|extmetadata",
            "iiurlwidth": 640,
            "format": "json",
            "origin": "*",
        },
        headers={"User-Agent": "Labyrinth/0.1 educational image search"},
    )
    resp.raise_for_status()
    pages = (resp.json().get("query") or {}).get("pages") or {}
    items: List[ImageSearchItem] = []
    for page in pages.values():
        info = (page.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata") or {}
        url = str(info.get("url") or "")
        if not url:
            continue
        title = str(page.get("title") or query).replace("File:", "")
        items.append(
            ImageSearchItem(
                id=f"wikimedia:{page.get('pageid', '')}",
                provider="Wikimedia Commons",
                url=url,
                thumb_url=str(info.get("thumburl") or url),
                source_url=f"https://commons.wikimedia.org/wiki/{quote_plus(str(page.get('title') or ''))}",
                title=title,
                author=str((meta.get("Artist") or {}).get("value") or ""),
                license=str((meta.get("LicenseShortName") or {}).get("value") or "Wikimedia Commons"),
                width=int(info.get("width") or 0),
                height=int(info.get("height") or 0),
            )
        )
    return items


@router.get("/search", response_model=ImageSearchOut)
async def search_images(
    q: str = Query(min_length=2, max_length=120),
    limit: int = Query(default=12, ge=1, le=24),
    user: User = Depends(current_user),
) -> ImageSearchOut:
    query = _clean_query(q)
    timeout = httpx.Timeout(settings.image_search_timeout)
    results: List[ImageSearchItem] = []
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        for search in (_search_pexels, _search_unsplash, _search_pixabay, _search_wikimedia):
            try:
                results.extend(await search(client, query, limit))
            except (httpx.HTTPError, ValueError, KeyError, TypeError):
                continue
    return ImageSearchOut(query=query, results=_dedupe(results, limit))
