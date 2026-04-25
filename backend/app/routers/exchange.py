from __future__ import annotations

import datetime as dt
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_session
from app.core.security import current_user, optional_user
from app.models import Card, CardImage, Deck, User
from app.schemas import ExchangeItem


router = APIRouter(prefix="/exchange", tags=["exchange"])


def _to_item(deck: Deck, card_count: int, owner_display: str) -> ExchangeItem:
    return ExchangeItem(
        id=deck.id,
        title=deck.title,
        subtitle=deck.subtitle,
        description=deck.description,
        persona=deck.persona,
        cover_color=deck.cover_color,
        cover_image=deck.cover_image,
        publish_tagline=deck.publish_tagline,
        downloads=deck.downloads,
        rating_sum=deck.rating_sum,
        rating_count=deck.rating_count,
        card_count=card_count,
        owner_display=owner_display,
        updated_at=deck.updated_at,
    )


@router.get("", response_model=List[ExchangeItem])
async def browse(
    q: Optional[str] = Query(default=None),
    persona: Optional[str] = None,
    session: AsyncSession = Depends(get_session),
) -> List[ExchangeItem]:
    stmt = (
        select(Deck, func.count(Card.id).label("cc"))
        .join(Card, Card.deck_id == Deck.id, isouter=True)
        .where(Deck.is_public.is_(True))
        .group_by(Deck.id)
        .order_by(Deck.downloads.desc(), Deck.updated_at.desc())
        .options(selectinload(Deck.owner))
        .limit(100)
    )
    if persona:
        stmt = stmt.where(Deck.persona == persona)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Deck.title.ilike(like), Deck.subtitle.ilike(like), Deck.description.ilike(like)))

    rows = (await session.execute(stmt)).all()
    out: List[ExchangeItem] = []
    for deck, cc in rows:
        owner_display = deck.owner.display_name or deck.owner.email.split("@")[0]
        out.append(_to_item(deck, int(cc or 0), owner_display))
    return out


@router.post("/{deck_id}/clone", status_code=status.HTTP_201_CREATED)
async def clone_deck(
    deck_id: int,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> dict:
    q = (
        select(Deck)
        .where(Deck.id == deck_id, Deck.is_public.is_(True))
        .options(selectinload(Deck.cards).selectinload(Card.images))
    )
    src = (await session.execute(q)).scalar_one_or_none()
    if src is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Listing not found")

    clone = Deck(
        owner_id=user.id,
        title=src.title,
        subtitle=src.subtitle,
        description=src.description,
        persona=src.persona,
        cover_color=src.cover_color,
        cover_image=src.cover_image,
        is_public=False,
        publish_tagline="",
    )
    session.add(clone)
    await session.flush()

    for c in src.cards:
        nc = Card(
            deck_id=clone.id,
            card_type=c.card_type,
            term=c.term,
            phonetic=c.phonetic,
            translation=c.translation,
            definition=c.definition,
            example=c.example,
            notes=c.notes,
            audio_url=c.audio_url,
            tier=c.tier,
            price_our=c.price_our,
            price_boutique=c.price_boutique,
            price_competitor=c.price_competitor,
            currency=c.currency,
            position=c.position,
        )
        for im in c.images:
            nc.images.append(CardImage(url=im.url, caption=im.caption, position=im.position))
        session.add(nc)

    await session.execute(
        update(Deck).where(Deck.id == src.id).values(downloads=Deck.downloads + 1)
    )
    clone.updated_at = dt.datetime.now(dt.timezone.utc)
    await session.commit()
    await session.refresh(clone)
    return {"deck_id": clone.id}


@router.post("/{deck_id}/rate", status_code=status.HTTP_200_OK)
async def rate_deck(
    deck_id: int,
    score: int = Query(..., ge=1, le=5),
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> dict:
    deck = (await session.execute(select(Deck).where(Deck.id == deck_id))).scalar_one_or_none()
    if deck is None or not deck.is_public:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Listing not found")
    await session.execute(
        update(Deck)
        .where(Deck.id == deck_id)
        .values(
            rating_sum=Deck.rating_sum + int(score),
            rating_count=Deck.rating_count + 1,
        )
    )
    await session.commit()
    await session.refresh(deck)
    return {"avg": deck.rating_sum / max(1, deck.rating_count), "count": deck.rating_count}
