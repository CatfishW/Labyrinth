from __future__ import annotations

import datetime as dt
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_session
from app.core.security import current_user, optional_user
from app.models import Card, CardImage, Deck, User
from app.schemas import (
    CardIn,
    CardOut,
    CardUpdate,
    DeckFullOut,
    DeckIn,
    DeckOut,
    DeckUpdate,
)


router = APIRouter(prefix="/decks", tags=["decks"])


async def _card_count(session: AsyncSession, deck_id: int) -> int:
    q = select(func.count(Card.id)).where(Card.deck_id == deck_id)
    return int((await session.execute(q)).scalar_one() or 0)


def _deck_to_out(deck: Deck, count: int) -> DeckOut:
    data = DeckOut.model_validate(deck)
    data.card_count = count
    return data


@router.get("", response_model=List[DeckOut])
async def list_my_decks(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> List[DeckOut]:
    cc_sq = (
        select(Card.deck_id, func.count(Card.id).label("cc"))
        .group_by(Card.deck_id)
        .subquery()
    )
    q = (
        select(Deck, func.coalesce(cc_sq.c.cc, 0).label("card_count"))
        .outerjoin(cc_sq, cc_sq.c.deck_id == Deck.id)
        .where(Deck.owner_id == user.id)
        .order_by(Deck.updated_at.desc())
    )
    rows = (await session.execute(q)).all()
    return [_deck_to_out(deck, int(cc)) for deck, cc in rows]


@router.post("", response_model=DeckOut, status_code=status.HTTP_201_CREATED)
async def create_deck(
    data: DeckIn,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> DeckOut:
    deck = Deck(owner_id=user.id, **data.model_dump())
    session.add(deck)
    await session.commit()
    await session.refresh(deck)
    return _deck_to_out(deck, 0)


@router.get("/{deck_id}", response_model=DeckFullOut)
async def get_deck(
    deck_id: int,
    user: Optional[User] = Depends(optional_user),
    session: AsyncSession = Depends(get_session),
) -> DeckFullOut:
    q = (
        select(Deck)
        .where(Deck.id == deck_id)
        .options(selectinload(Deck.cards).selectinload(Card.images), selectinload(Deck.owner))
    )
    deck = (await session.execute(q)).scalar_one_or_none()
    if deck is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Deck not found")
    if not deck.is_public and (user is None or user.id != deck.owner_id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Private deck")
    out = DeckFullOut.model_validate(deck)
    out.card_count = len(deck.cards)
    out.cards = [CardOut.model_validate(c) for c in deck.cards]
    out.owner_display = deck.owner.display_name or deck.owner.email.split("@")[0]
    return out


@router.patch("/{deck_id}", response_model=DeckOut)
async def update_deck(
    deck_id: int,
    data: DeckUpdate,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> DeckOut:
    deck = (await session.execute(select(Deck).where(Deck.id == deck_id))).scalar_one_or_none()
    if deck is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Deck not found")
    if deck.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your deck")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(deck, k, v)
    deck.updated_at = dt.datetime.now(dt.timezone.utc)
    await session.commit()
    await session.refresh(deck)
    return _deck_to_out(deck, await _card_count(session, deck.id))


@router.delete("/{deck_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def delete_deck(
    deck_id: int,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    deck = (await session.execute(select(Deck).where(Deck.id == deck_id))).scalar_one_or_none()
    if deck is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Deck not found")
    if deck.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your deck")
    await session.delete(deck)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Cards ----------


@router.post("/{deck_id}/cards", response_model=CardOut, status_code=status.HTTP_201_CREATED)
async def create_card(
    deck_id: int,
    data: CardIn,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> CardOut:
    deck = (await session.execute(select(Deck).where(Deck.id == deck_id))).scalar_one_or_none()
    if deck is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Deck not found")
    if deck.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your deck")
    payload = data.model_dump()
    images_payload = payload.pop("images", [])
    if not payload.get("position"):
        payload["position"] = await _card_count(session, deck_id)
    card = Card(deck_id=deck_id, **payload)
    for i, img in enumerate(images_payload):
        card.images.append(CardImage(url=img["url"], caption=img.get("caption", ""), position=img.get("position", i)))
    session.add(card)
    deck.updated_at = dt.datetime.now(dt.timezone.utc)
    await session.commit()
    refreshed = await session.execute(
        select(Card).where(Card.id == card.id).options(selectinload(Card.images))
    )
    card = refreshed.scalar_one()
    return CardOut.model_validate(card)


@router.patch("/{deck_id}/cards/{card_id}", response_model=CardOut)
async def update_card(
    deck_id: int,
    card_id: int,
    data: CardUpdate,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> CardOut:
    q = (
        select(Card)
        .where(Card.id == card_id, Card.deck_id == deck_id)
        .options(selectinload(Card.images), selectinload(Card.deck))
    )
    card = (await session.execute(q)).scalar_one_or_none()
    if card is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Card not found")
    if card.deck.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your deck")

    payload = data.model_dump(exclude_unset=True)
    images_payload = payload.pop("images", None)
    for k, v in payload.items():
        setattr(card, k, v)
    if images_payload is not None:
        card.images.clear()
        await session.flush()
        for i, img in enumerate(images_payload):
            card.images.append(
                CardImage(url=img["url"], caption=img.get("caption", ""), position=img.get("position", i))
            )
    card.deck.updated_at = dt.datetime.now(dt.timezone.utc)
    await session.commit()
    refreshed = await session.execute(
        select(Card).where(Card.id == card.id).options(selectinload(Card.images))
    )
    card = refreshed.scalar_one()
    return CardOut.model_validate(card)


@router.delete("/{deck_id}/cards/{card_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def delete_card(
    deck_id: int,
    card_id: int,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    q = select(Card).where(Card.id == card_id, Card.deck_id == deck_id).options(selectinload(Card.deck))
    card = (await session.execute(q)).scalar_one_or_none()
    if card is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Card not found")
    if card.deck.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your deck")
    await session.delete(card)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
