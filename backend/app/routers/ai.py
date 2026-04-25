from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from typing import List, Optional, Tuple

import httpx
from fastapi import APIRouter, Depends

from app.core.config import AIEndpoint, settings
from app.core.security import current_user
from app.models import User
from app.routers.images import _dedupe, _search_pexels, _search_pixabay, _search_unsplash, _search_wikimedia
from app.schemas import AIGenCard, AIGenIn, AIGenOut, ImageSearchItem


logger = logging.getLogger("labyrinth.ai")


router = APIRouter(prefix="/ai", tags=["ai"])

_ROUTER_STATS: dict[str, dict[str, float | int]] = {}
_TRANSIENT_HTTP_CODES = {408, 409, 425, 429, 500, 502, 503, 504}
_AI_IMAGES_PER_CARD = 4
_AI_COVER_IMAGES = 1
_CJK_RE = re.compile(r"[\u3400-\u9fff]")


SYSTEM_PROMPT = (
    "You are Labyrinth, an English-learning content generator for niche situational use cases "
    "(luxury resale, expat survival, hobby subcultures). Produce hyper-specific, commerce-ready "
    "vocabulary entries with exact terminology and pragmatic examples for special-circumstance "
    "English learning. Never add fluff. "
    "Always respond as raw JSON only, no markdown fences, no prose."
)


def _extract_json(text: str) -> dict:
    cleaned = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.MULTILINE).strip()
    decoder = json.JSONDecoder()
    for match in re.finditer(r"\{", cleaned):
        try:
            obj, _ = decoder.raw_decode(cleaned[match.start():])
        except json.JSONDecodeError:
            continue
        if isinstance(obj, dict):
            return obj
    raise ValueError("No JSON object in model response")


_PERSONA_SEEDS = {
    "luxury": [
        "caviar leather", "togo leather", "epsom leather", "ruthenium hardware",
        "palladium hardware", "monogram canvas", "patina", "blind stamp",
        "date code", "heat stamp", "GHW vs SHW", "full set",
    ],
    "survival": [
        "baking soda", "baking powder", "all-purpose flour", "self-rising flour",
        "unsalted butter", "ground beef", "rolling boil", "simmer",
        "pickup counter", "in-store return", "store credit", "intake form",
    ],
    "hobby": [
        "mint condition", "near mint", "light play", "gem mint",
        "linear switch", "tactile switch", "clicky switch", "hot-swappable",
        "patina", "original box", "serial number", "limited run",
    ],
}


def _fallback_deck(prompt: str, persona: str, count: int) -> AIGenOut:
    seeds = [s.strip() for s in re.split(r"[,\n;]+", prompt) if s.strip()]
    persona_pool = _PERSONA_SEEDS.get(persona, _PERSONA_SEEDS["luxury"])
    while len(seeds) < count:
        candidate = persona_pool[len(seeds) % len(persona_pool)]
        if candidate not in seeds:
            seeds.append(candidate)
        else:
            seeds.append(f"{candidate} ({len(seeds) + 1})")
    seeds = seeds[:count]

    cards: List[AIGenCard] = []
    for s in seeds:
        cards.append(
            AIGenCard(
                term=s,
                phonetic="",
                translation="",
                definition=f"Draft entry for '{s}'. Edit this definition with the precise in-context meaning you use on-stream.",
                example=f"Example: 'This piece shows classic {s}, which collectors prize for its authenticity.'",
                notes=_chinese_note_for(s, "", persona),
                tier="",
            )
        )
    title_guess = prompt.strip().rstrip(".")[:80] or "Untitled draft deck"
    return AIGenOut(
        title=title_guess,
        subtitle="AI draft (offline) — refine before going live",
        persona=persona,
        cards=cards,
    )


def _build_user_prompt(data: AIGenIn) -> str:
    translation_lang = "Simplified Chinese" if data.translation_lang == "zh" else "English"
    return (
        "Create a deck of precise terminology.\n"
        f"User request: {data.prompt}\n"
        f"Persona: {data.persona}\n"
        f"Generate exactly {data.count} cards.\n\n"
        f"Write the `translation` field in {translation_lang}.\n"
        "Always write the `notes` field in Simplified Chinese for the Chinese learner, even if other fields are English.\n"
        "Keep English terms, definitions, and examples crisp, natural, and useful in real high-stakes situations.\n\n"
        "Respond strictly as JSON with this shape:\n"
        "{\n"
        '  "title": "<short descriptive deck title>",\n'
        '  "subtitle": "<one-line subtitle, <= 80 chars>",\n'
        '  "persona": "<luxury|survival|hobby>",\n'
        '  "cards": [\n'
        "    {\n"
        '      "term": "<english term or phrase>",\n'
        '      "phonetic": "<ipa-ish pronunciation guide>",\n'
        '      "translation": "<localized translation in the requested translation language>",\n'
        '      "definition": "<single-sentence situational definition>",\n'
        '      "example": "<short example sentence in a real selling / survival scenario>",\n'
        '      "notes": "<optional pro tip, visual cue, or contrast with similar term>",\n'
        '      "tier": "<optional S|A|B|C tier if persona=luxury, otherwise empty>"\n'
        "    }\n"
        "  ]\n"
        "}\n"
        "Rules: no markdown fences, no emojis, no preamble, only the raw JSON object."
    )


def _chinese_note_for(term: str, translation: str, persona: str) -> str:
    term = term.strip() or "这个词"
    translation = translation.strip()
    tail = f" 可和“{translation}”对应记忆。" if translation else ""
    if persona == "luxury":
        return f"中文提示：记住“{term}”在奢品转售中通常和材质、五金、成色或真伪线索一起出现。{tail}"
    if persona == "survival":
        return f"中文提示：把“{term}”和真实生活场景一起记，例如超市、药房、办事窗口或退换货沟通。{tail}"
    return f"中文提示：注意“{term}”在收藏或玩家圈里的等级、状态、配件或相近说法区别。{tail}"


def _ensure_chinese_note(card: AIGenCard, persona: str) -> None:
    if not card.notes.strip() or not _CJK_RE.search(card.notes):
        card.notes = _chinese_note_for(card.term, card.translation, persona)


def _extract_message_text(payload: dict) -> str:
    """Pull usable text from an OpenAI-style chat completion, tolerating
    reasoning-mode responses where `content` is null and the real text lives
    in `reasoning_content` / `reasoning` / `reasoning_details`."""
    try:
        msg = payload["choices"][0]["message"]
    except (KeyError, IndexError, TypeError) as exc:
        raise ValueError(f"No choices in response: {exc}")

    parts: List[str] = []
    content = msg.get("content")
    if isinstance(content, str) and content.strip():
        parts.append(content)
    reasoning = msg.get("reasoning_content") or msg.get("reasoning")
    if isinstance(reasoning, str) and reasoning.strip():
        parts.append(reasoning)
    # OpenRouter sometimes nests the text as a list of reasoning_details entries.
    details = msg.get("reasoning_details")
    if isinstance(details, list):
        for d in details:
            if isinstance(d, dict):
                txt = d.get("text")
                if isinstance(txt, str) and txt.strip():
                    parts.append(txt)
    if not parts:
        raise ValueError("Empty response text")
    return "\n".join(parts)


def _endpoint_key(ep: AIEndpoint) -> str:
    return f"{ep.base_url}|{ep.model}"


def _endpoint_stats(ep: AIEndpoint) -> dict[str, float | int]:
    key = _endpoint_key(ep)
    if key not in _ROUTER_STATS:
        _ROUTER_STATS[key] = {
            "attempts": 0,
            "successes": 0,
            "failures": 0,
            "parse_failures": 0,
            "consecutive_failures": 0,
            "total_latency_ms": 0.0,
            "last_latency_ms": 0.0,
        }
    return _ROUTER_STATS[key]


def _record_success(ep: AIEndpoint, latency_ms: float) -> None:
    stats = _endpoint_stats(ep)
    stats["attempts"] += 1
    stats["successes"] += 1
    stats["consecutive_failures"] = 0
    stats["total_latency_ms"] += latency_ms
    stats["last_latency_ms"] = latency_ms


def _record_failure(ep: AIEndpoint, latency_ms: float, *, parse_failure: bool = False) -> None:
    stats = _endpoint_stats(ep)
    stats["attempts"] += 1
    stats["failures"] += 1
    stats["consecutive_failures"] += 1
    stats["total_latency_ms"] += latency_ms
    stats["last_latency_ms"] = latency_ms
    if parse_failure:
        stats["parse_failures"] += 1


def _model_quality_score(ep: AIEndpoint) -> float:
    model = ep.model.lower()
    if "grok-4.1-fast" in model:
        return 34.0
    if "grok-4" in model:
        return 38.0
    if "grok" in model:
        return 30.0
    if "qwen3" in model:
        return 26.0
    if "qwen" in model:
        return 22.0
    if "deepseek" in model:
        return 24.0
    if "gemma" in model:
        return 20.0
    return 14.0


def _model_speed_score(ep: AIEndpoint) -> float:
    model = ep.model.lower()
    base = 12.0
    if "fast" in model:
        base += 16.0
    if "grok-4.1-fast" in model:
        base += 8.0
    if any(host in ep.base_url for host in ("127.0.0.1", "localhost", "llm.agaii.org")):
        base += 12.0
    if "openrouter.ai" in ep.base_url:
        base -= 6.0
    if ":free" in model:
        base -= 3.0
    return base


def _endpoint_health_score(ep: AIEndpoint) -> float:
    stats = _endpoint_stats(ep)
    attempts = int(stats["attempts"])
    successes = int(stats["successes"])
    consecutive_failures = int(stats["consecutive_failures"])
    parse_failures = int(stats["parse_failures"])
    if attempts == 0:
        success_bonus = 6.0
    else:
        success_bonus = (successes / attempts) * 18.0
    avg_latency_ms = 0.0 if attempts == 0 else float(stats["total_latency_ms"]) / attempts
    latency_bonus = 8.0 if avg_latency_ms <= 0 else max(-8.0, 12.0 - (avg_latency_ms / 900.0))
    return success_bonus + latency_bonus - (consecutive_failures * 12.0) - (parse_failures * 4.0)


def _routing_complexity(data: AIGenIn) -> float:
    prompt_size = min(1.0, len(data.prompt.strip()) / 240.0)
    count_size = min(1.0, data.count / 18.0)
    persona_bonus = 0.15 if data.persona == "luxury" else 0.0
    return prompt_size + count_size + persona_bonus


def _route_score(ep: AIEndpoint, data: AIGenIn) -> float:
    complexity = _routing_complexity(data)
    quality_weight = 1.25 if complexity >= 1.1 else 0.95
    speed_weight = 1.15 if complexity < 1.1 else 0.8
    return (
        _model_quality_score(ep) * quality_weight
        + _model_speed_score(ep) * speed_weight
        + _endpoint_health_score(ep)
    )


def _rank_endpoints(endpoints: List[AIEndpoint], data: AIGenIn) -> List[AIEndpoint]:
    return sorted(endpoints, key=lambda ep: (_route_score(ep, data), ep.label), reverse=True)


def _is_retryable(exc: Exception) -> bool:
    if isinstance(exc, httpx.HTTPStatusError):
        return exc.response.status_code in _TRANSIENT_HTTP_CODES
    return isinstance(exc, (httpx.TimeoutException, httpx.TransportError))


def _format_error(ep: AIEndpoint, exc: Exception) -> str:
    if isinstance(exc, httpx.HTTPStatusError):
        body = exc.response.text[:160].replace("\n", " ")
        return f"{ep.label}: HTTP {exc.response.status_code} {body}"
    detail = str(exc).strip() or exc.__class__.__name__
    return f"{ep.label}: {detail}"


def _is_openrouter(ep: AIEndpoint) -> bool:
    return "openrouter.ai" in ep.base_url


async def _call_endpoint(
    client: httpx.AsyncClient, ep: AIEndpoint, data: AIGenIn, attempt: int = 0
) -> AIGenOut:
    headers = {"Content-Type": "application/json"}
    if ep.api_key:
        headers["Authorization"] = f"Bearer {ep.api_key}"
    if _is_openrouter(ep):
        # OpenRouter asks clients to self-identify; some free providers rate-limit anonymous callers.
        headers["HTTP-Referer"] = "https://yanlai.agaii.org/Labyrinth"
        headers["X-Title"] = "Labyrinth"

    system_prompt = SYSTEM_PROMPT
    user_prompt = _build_user_prompt(data)
    if attempt > 0:
        system_prompt = (
            SYSTEM_PROMPT
            + " Return exactly one complete JSON object. Do not truncate the cards array."
        )
        user_prompt += "\nRetry mode: output only one valid JSON object with all requested cards."

    body: dict = {
        "model": ep.model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.5 if attempt == 0 else 0.2,
        "max_tokens": settings.ai_max_tokens,
        "chat_template_kwargs": {
            "enable_thinking": True,
            "thinking_budget": max(128, settings.ai_thinking_budget // (attempt + 1)),
        },
    }

    url = f"{ep.base_url}/chat/completions"
    resp = await client.post(url, headers=headers, json=body)
    resp.raise_for_status()
    payload = resp.json()
    if isinstance(payload, dict) and payload.get("error"):
        raise ValueError(f"upstream error: {payload['error']}")

    text = _extract_message_text(payload)
    raw = _extract_json(text)

    cards_raw = raw.get("cards") or []
    cards: List[AIGenCard] = []
    for c in cards_raw[: data.count]:
        if not isinstance(c, dict):
            continue
        term = str(c.get("term", "")).strip()
        if not term:
            continue
        cards.append(
            AIGenCard(
                term=term,
                phonetic=str(c.get("phonetic", "")).strip(),
                translation=str(c.get("translation", "")).strip(),
                definition=str(c.get("definition", "")).strip(),
                example=str(c.get("example", "")).strip(),
                notes=str(c.get("notes", "")).strip(),
                tier=str(c.get("tier", "")).strip(),
            )
        )
    if len(cards) < max(3, data.count // 2):
        raise ValueError(f"only {len(cards)} usable cards parsed")

    result_persona = str(raw.get("persona", data.persona)).strip() or data.persona
    for card in cards:
        _ensure_chinese_note(card, result_persona)

    return AIGenOut(
        title=str(raw.get("title", data.prompt[:60])).strip() or "Untitled deck",
        subtitle=str(raw.get("subtitle", "")).strip(),
        persona=result_persona,
        cards=cards,
    )


async def _try_endpoint(
    client: httpx.AsyncClient, ep: AIEndpoint, data: AIGenIn
) -> Tuple[Optional[AIGenOut], List[str]]:
    errors: List[str] = []
    attempts = max(1, settings.ai_router_retry_limit + 1)
    for attempt in range(attempts):
        started = time.perf_counter()
        try:
            result = await _call_endpoint(client, ep, data, attempt=attempt)
            latency_ms = (time.perf_counter() - started) * 1000.0
            _record_success(ep, latency_ms)
            if attempt > 0:
                logger.info("ai: %s recovered on retry %s", ep.label, attempt)
            return result, errors
        except (httpx.HTTPStatusError, httpx.HTTPError, ValueError, KeyError, json.JSONDecodeError) as exc:
            latency_ms = (time.perf_counter() - started) * 1000.0
            parse_failure = isinstance(exc, (ValueError, KeyError, json.JSONDecodeError))
            _record_failure(ep, latency_ms, parse_failure=parse_failure)
            msg = _format_error(ep, exc)
            logger.warning("ai: %s", msg)
            errors.append(msg)
            if attempt + 1 >= attempts or not _is_retryable(exc):
                break
    return None, errors


async def _try_chain(data: AIGenIn) -> Tuple[Optional[AIGenOut], List[str]]:
    endpoints = _rank_endpoints(settings.ai_endpoints, data)
    errors: List[str] = []
    if not endpoints:
        return None, ["no endpoints configured"]

    async with httpx.AsyncClient(timeout=settings.ai_request_timeout) as client:
        for ep in endpoints:
            result, endpoint_errors = await _try_endpoint(client, ep, data)
            errors.extend(endpoint_errors)
            if result is not None:
                logger.info("ai: generated deck via %s", ep.label)
                return result, errors
    return None, errors


def _image_queries(card: AIGenCard, persona: str) -> List[str]:
    def clean(value: str) -> str:
        return re.sub(r"\s+", " ", value).strip()

    term = clean(card.term)
    translation = clean(card.translation)
    definition = clean(card.definition)
    queries = [term]
    if translation and translation.lower() != term.lower():
        queries.append(f"{term} {translation}")
    if definition:
        queries.append(f"{term} {definition[:60]}")
    queries.append(f"{term} photo")
    if persona == "luxury":
        queries.extend([f"{term} leather handbag", "luxury handbag detail"])
    elif persona == "survival":
        queries.extend([f"{term} sign", "supermarket aisle"])
    else:
        queries.extend([f"{term} collection", "hobby object"])

    seen: set[str] = set()
    out: List[str] = []
    for query in queries:
        query = clean(query)[:120]
        if query and query.lower() not in seen:
            seen.add(query.lower())
            out.append(query)
    return out


def _cover_queries(result: AIGenOut, prompt: str) -> List[str]:
    def clean(value: str) -> str:
        return re.sub(r"\s+", " ", value).strip()

    terms = " ".join(card.term for card in result.cards[:4])
    queries = [
        clean(prompt),
        clean(f"{result.title} {result.subtitle}"),
        clean(f"{result.title} {terms}"),
    ]
    if result.persona == "luxury":
        queries.extend(["luxury resale handbag collection", "luxury handbag leather detail"])
    elif result.persona == "survival":
        queries.extend(["supermarket pharmacy city life", "expat daily life supermarket aisle"])
    else:
        queries.extend(["collector hobby collection", "collectible objects detail"])

    seen: set[str] = set()
    out: List[str] = []
    for query in queries:
        query = clean(query)[:120]
        if query and query.lower() not in seen:
            seen.add(query.lower())
            out.append(query)
    return out


def _image_item_score(item: ImageSearchItem) -> int:
    score = max(1, item.width) * max(1, item.height)
    url = item.url.lower()
    if url.endswith(".svg") or "svg" in item.title.lower():
        score //= 4
    if item.provider in {"Pexels", "Unsplash", "Pixabay"}:
        score *= 2
    return score


def _image_urls(items: List[ImageSearchItem], limit: int = _AI_IMAGES_PER_CARD) -> List[str]:
    ordered = sorted(items, key=_image_item_score, reverse=True)
    urls: List[str] = []
    seen: set[str] = set()
    for item in ordered:
        url = item.url or item.thumb_url
        if not url or url in seen:
            continue
        seen.add(url)
        urls.append(url)
        if len(urls) >= limit:
            break
    return urls


async def _search_ai_images(client: httpx.AsyncClient, query: str, limit: int) -> List[ImageSearchItem]:
    results: List[ImageSearchItem] = []
    for search in (_search_pexels, _search_unsplash, _search_pixabay, _search_wikimedia):
        try:
            results.extend(await search(client, query, limit))
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            continue
        if len(results) >= limit * 2:
            break
    return _dedupe(results, limit * 2)


async def _fetch_images_for_card(client: httpx.AsyncClient, card: AIGenCard, persona: str) -> List[str]:
    collected: List[ImageSearchItem] = []
    for query in _image_queries(card, persona):
        collected.extend(await _search_ai_images(client, query, _AI_IMAGES_PER_CARD))
        urls = _image_urls(collected, _AI_IMAGES_PER_CARD)
        if len(urls) >= _AI_IMAGES_PER_CARD:
            return urls
    return _image_urls(collected, _AI_IMAGES_PER_CARD)


async def _fetch_cover_image(client: httpx.AsyncClient, result: AIGenOut, prompt: str) -> str:
    for query in _cover_queries(result, prompt):
        urls = _image_urls(await _search_ai_images(client, query, 8), _AI_COVER_IMAGES)
        if urls:
            return urls[0]
    return result.cards[0].image_url if result.cards and result.cards[0].image_url else ""


async def _fetch_card_images(result: AIGenOut, prompt: str = "") -> AIGenOut:
    timeout = httpx.Timeout(settings.image_search_timeout)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        tasks = [_fetch_images_for_card(client, card, result.persona) for card in result.cards]
        images_by_card = await asyncio.gather(*tasks)
        for card, urls in zip(result.cards, images_by_card):
            if urls:
                card.images = urls[:_AI_IMAGES_PER_CARD]
                card.image_url = card.images[0]
        result.cover_image = await _fetch_cover_image(client, result, prompt)
    return result


@router.post("/generate-deck", response_model=AIGenOut)
async def generate_deck(
    data: AIGenIn,
    user: User = Depends(current_user),
) -> AIGenOut:
    result, errors = await _try_chain(data)
    if result is not None:
        return await _fetch_card_images(result, data.prompt)

    fb = _fallback_deck(data.prompt, data.persona, data.count)
    if errors:
        joined = " | ".join(errors)[:180]
        fb.subtitle = f"AI draft (all endpoints failed — {joined})"
    return await _fetch_card_images(fb, data.prompt)
