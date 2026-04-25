from __future__ import annotations

import datetime as dt
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import and_, case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_session
from app.core.security import current_user
from app.models import Card, Deck, StudyProgress, User
from app.schemas import CardOut, DeckOut, ProgressOut, ProgressSummaryOut, ReviewIn, StudyBatchOut


router = APIRouter(prefix="/study", tags=["study"])


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _apply_sm2(p: StudyProgress, grade: int) -> None:
    # Simplified SM-2. grade: 0 forgot | 1 hard | 2 good | 3 easy.
    now = _utcnow()
    p.reviews += 1
    p.last_reviewed = now

    if grade <= 0:
        p.streak = 0
        p.lapses += 1
        p.interval_days = 0.0
        p.ease = max(1.3, p.ease - 0.2)
        p.next_due = now + dt.timedelta(minutes=5)
        return

    p.streak += 1

    if p.interval_days <= 0:
        p.interval_days = 1.0 if grade >= 2 else 0.5
    elif p.interval_days < 1.1:
        p.interval_days = 3.0 if grade >= 2 else 1.0
    else:
        mult = {1: 1.2, 2: p.ease, 3: p.ease * 1.35}[grade]
        p.interval_days = round(p.interval_days * mult, 2)

    if grade == 3:
        p.ease = min(2.9, p.ease + 0.10)
    elif grade == 1:
        p.ease = max(1.3, p.ease - 0.08)

    p.next_due = now + dt.timedelta(days=p.interval_days)


async def _get_or_create(session: AsyncSession, user_id: int, card_id: int) -> StudyProgress:
    q = select(StudyProgress).where(
        StudyProgress.user_id == user_id, StudyProgress.card_id == card_id
    )
    row = (await session.execute(q)).scalar_one_or_none()
    if row is None:
        row = StudyProgress(user_id=user_id, card_id=card_id)
        session.add(row)
        await session.flush()
    return row


@router.get("/summary", response_model=ProgressSummaryOut)
async def progress_summary(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> ProgressSummaryOut:
    now = _utcnow()
    total_cards = int(
        (
            await session.execute(
                select(func.count(Card.id)).join(Deck).where(Deck.owner_id == user.id)
            )
        ).scalar_one()
        or 0
    )
    row = (
        await session.execute(
            select(
                func.count(StudyProgress.id),
                func.sum(case((StudyProgress.next_due <= now, 1), else_=0)),
                func.sum(
                    case(
                        (
                            and_(
                                StudyProgress.streak >= 2,
                                StudyProgress.ease >= 2.0,
                                StudyProgress.interval_days >= 3.0,
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                func.coalesce(func.sum(StudyProgress.reviews), 0),
                func.coalesce(func.avg(StudyProgress.ease), 0.0),
                func.coalesce(func.max(StudyProgress.streak), 0),
            )
            .join(Card, Card.id == StudyProgress.card_id)
            .join(Deck, Deck.id == Card.deck_id)
            .where(
                StudyProgress.user_id == user.id,
                Deck.owner_id == user.id,
                StudyProgress.reviews > 0,
            )
        )
    ).one()
    reviewed, due, mastered, total_reviews, avg_ease, longest_streak = row
    return ProgressSummaryOut(
        total_cards=total_cards,
        reviewed_cards=int(reviewed or 0),
        due_cards=int(due or 0),
        mastered_cards=int(mastered or 0),
        total_reviews=int(total_reviews or 0),
        avg_ease=round(float(avg_ease or 0), 2),
        longest_streak=int(longest_streak or 0),
    )


@router.get("/deck/{deck_id}", response_model=StudyBatchOut)
async def study_deck(
    deck_id: int,
    limit: int = 40,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> StudyBatchOut:
    deck = (await session.execute(select(Deck).where(Deck.id == deck_id))).scalar_one_or_none()
    if deck is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Deck not found")
    if deck.owner_id != user.id and not deck.is_public:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Private deck")

    q = (
        select(Card)
        .where(Card.deck_id == deck_id)
        .options(selectinload(Card.images))
        .order_by(Card.position)
        .limit(limit)
    )
    cards = list((await session.execute(q)).scalars().all())

    card_ids = [c.id for c in cards]
    progress_rows: List[StudyProgress] = []
    if card_ids:
        pq = select(StudyProgress).where(
            and_(StudyProgress.user_id == user.id, StudyProgress.card_id.in_(card_ids))
        )
        progress_rows = list((await session.execute(pq)).scalars().all())

    return StudyBatchOut(
        deck=DeckOut.model_validate(deck).model_copy(update={"card_count": len(cards)}),
        cards=[CardOut.model_validate(c) for c in cards],
        progress=[ProgressOut.model_validate(p) for p in progress_rows],
    )


@router.post("/review", response_model=ProgressOut)
async def review_card(
    data: ReviewIn,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> ProgressOut:
    card = (await session.execute(select(Card).where(Card.id == data.card_id))).scalar_one_or_none()
    if card is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Card not found")
    progress = await _get_or_create(session, user.id, data.card_id)
    _apply_sm2(progress, max(0, min(3, int(data.grade))))
    await session.commit()
    await session.refresh(progress)
    return ProgressOut.model_validate(progress)
