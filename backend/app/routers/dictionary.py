from __future__ import annotations

import re
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_session
from app.core.security import optional_user
from app.models import Card, Deck, User
from app.schemas import CardOut, DictionaryEntry, DictionaryOut


router = APIRouter(prefix="/dictionary", tags=["dictionary"])


def _clean_query(q: str) -> str:
    return re.sub(r"\s+", " ", q).strip()[:120]


@router.get("/search", response_model=DictionaryOut)
async def search_dictionary(
    q: str = Query(default="", max_length=120),
    letter: str = Query(default="", max_length=1),
    limit: int = Query(default=30, ge=1, le=80),
    user: Optional[User] = Depends(optional_user),
    session: AsyncSession = Depends(get_session),
) -> DictionaryOut:
    query = _clean_query(q)
    first_letter = letter.strip().upper()
    deck_filter = Deck.is_public.is_(True)
    if user is not None:
        deck_filter = or_(Deck.is_public.is_(True), Deck.owner_id == user.id)

    stmt = (
        select(Card)
        .join(Deck, Deck.id == Card.deck_id)
        .where(deck_filter)
        .options(selectinload(Card.images), selectinload(Card.deck).selectinload(Deck.owner))
        .order_by(Deck.updated_at.desc(), Card.position.asc())
        .limit(limit)
    )
    if query:
        like = f"%{query}%"
        stmt = stmt.where(
            or_(
                Card.term.ilike(like),
                Card.translation.ilike(like),
                Card.definition.ilike(like),
                Card.example.ilike(like),
                Card.notes.ilike(like),
                Deck.title.ilike(like),
            )
        )
    if first_letter and first_letter.isalpha():
        stmt = stmt.where(Card.term.ilike(f"{first_letter}%"))

    cards = list((await session.execute(stmt)).scalars().all())
    results: List[DictionaryEntry] = []
    for card in cards:
        deck = card.deck
        owner = deck.owner
        results.append(
            DictionaryEntry(
                deck_id=deck.id,
                deck_title=deck.title,
                persona=deck.persona,
                owner_display=owner.display_name or owner.email.split("@")[0],
                is_mine=bool(user and deck.owner_id == user.id),
                card=CardOut.model_validate(card),
            )
        )
    return DictionaryOut(query=query, results=results)
