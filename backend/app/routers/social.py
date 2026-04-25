from __future__ import annotations

import datetime as dt
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.security import current_user
from app.models import Friendship, Message, User
from app.schemas import (
    FriendRequest,
    FriendshipOut,
    FriendsListOut,
    MessageBoxOut,
    MessageCreate,
    MessageOut,
)


router = APIRouter(prefix="/social", tags=["social"])


def _display(user: User) -> str:
    return user.display_name or user.email.split("@")[0]


# ---------- Friends ----------


def _friendship_out(f: Friendship, other: User, direction: str) -> FriendshipOut:
    return FriendshipOut(
        id=f.id,
        user_id=other.id,
        display_name=_display(other),
        email=other.email,
        status=f.status,
        direction=direction,
        created_at=f.created_at,
    )


@router.get("/friends", response_model=FriendsListOut)
async def list_friends(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> FriendsListOut:
    rows = list(
        (
            await session.execute(
                select(Friendship).where(
                    or_(Friendship.requester_id == user.id, Friendship.addressee_id == user.id)
                )
            )
        )
        .scalars()
        .all()
    )
    user_ids = {f.requester_id for f in rows} | {f.addressee_id for f in rows}
    user_ids.discard(user.id)
    users_map: dict[int, User] = {}
    if user_ids:
        u_rows = list((await session.execute(select(User).where(User.id.in_(user_ids)))).scalars().all())
        users_map = {u.id: u for u in u_rows}

    confirmed: list[FriendshipOut] = []
    incoming: list[FriendshipOut] = []
    outgoing: list[FriendshipOut] = []

    for f in rows:
        other_id = f.addressee_id if f.requester_id == user.id else f.requester_id
        other = users_map.get(other_id)
        if not other:
            continue
        direction = "sent" if f.requester_id == user.id else "received"
        out = _friendship_out(f, other, direction)
        if f.status == "accepted":
            confirmed.append(out)
        elif f.status == "pending" and direction == "received":
            incoming.append(out)
        elif f.status == "pending" and direction == "sent":
            outgoing.append(out)

    return FriendsListOut(confirmed=confirmed, incoming=incoming, outgoing=outgoing)


@router.post("/friends", response_model=FriendshipOut, status_code=status.HTTP_201_CREATED)
async def add_friend(
    data: FriendRequest,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> FriendshipOut:
    email = data.email.lower().strip()
    target = (await session.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if target is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    if target.id == user.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Cannot add yourself")
    existing = (
        await session.execute(
            select(Friendship).where(
                or_(
                    and_(Friendship.requester_id == user.id, Friendship.addressee_id == target.id),
                    and_(Friendship.requester_id == target.id, Friendship.addressee_id == user.id),
                )
            )
        )
    ).scalar_one_or_none()
    if existing:
        if existing.status == "rejected":
            existing.status = "pending"
            existing.requester_id = user.id
            existing.addressee_id = target.id
            await session.commit()
            await session.refresh(existing)
            return _friendship_out(existing, target, "sent")
        raise HTTPException(status.HTTP_409_CONFLICT, "Friend request already exists")
    f = Friendship(requester_id=user.id, addressee_id=target.id, status="pending")
    session.add(f)
    await session.commit()
    await session.refresh(f)
    return _friendship_out(f, target, "sent")


@router.post("/friends/{friendship_id}/accept", response_model=FriendshipOut)
async def accept_friend(
    friendship_id: int,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> FriendshipOut:
    f = (await session.execute(select(Friendship).where(Friendship.id == friendship_id))).scalar_one_or_none()
    if f is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Request not found")
    if f.addressee_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your request")
    f.status = "accepted"
    await session.commit()
    await session.refresh(f)
    other = (await session.execute(select(User).where(User.id == f.requester_id))).scalar_one()
    return _friendship_out(f, other, "received")


@router.post("/friends/{friendship_id}/reject", response_model=FriendshipOut)
async def reject_friend(
    friendship_id: int,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> FriendshipOut:
    f = (await session.execute(select(Friendship).where(Friendship.id == friendship_id))).scalar_one_or_none()
    if f is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Request not found")
    if f.addressee_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your request")
    f.status = "rejected"
    await session.commit()
    await session.refresh(f)
    other = (await session.execute(select(User).where(User.id == f.requester_id))).scalar_one()
    return _friendship_out(f, other, "received")


@router.delete("/friends/{friendship_id}")
async def remove_friend(
    friendship_id: int,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> dict:
    f = (await session.execute(select(Friendship).where(Friendship.id == friendship_id))).scalar_one_or_none()
    if f is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    if f.requester_id != user.id and f.addressee_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your friendship")
    await session.delete(f)
    await session.commit()
    return {"ok": True}


# ---------- Messages ----------


def _message_out(message: Message, users: dict[int, User]) -> MessageOut:
    sender = users[message.sender_id]
    recipient = users[message.recipient_id]
    return MessageOut(
        id=message.id,
        sender_id=message.sender_id,
        sender_display=_display(sender),
        sender_email=sender.email,
        recipient_id=message.recipient_id,
        recipient_display=_display(recipient),
        recipient_email=recipient.email,
        body=message.body,
        read_at=message.read_at,
        created_at=message.created_at,
    )


async def _load_users(session: AsyncSession, messages: List[Message]) -> dict[int, User]:
    ids = {m.sender_id for m in messages} | {m.recipient_id for m in messages}
    if not ids:
        return {}
    rows = list((await session.execute(select(User).where(User.id.in_(ids)))).scalars().all())
    return {u.id: u for u in rows}


@router.get("/messages", response_model=MessageBoxOut)
async def messages(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> MessageBoxOut:
    rows = list(
        (
            await session.execute(
                select(Message)
                .where(or_(Message.sender_id == user.id, Message.recipient_id == user.id))
                .order_by(Message.created_at.desc())
                .limit(120)
            )
        )
        .scalars()
        .all()
    )
    users = await _load_users(session, rows)
    inbox = [_message_out(m, users) for m in rows if m.recipient_id == user.id]
    sent = [_message_out(m, users) for m in rows if m.sender_id == user.id]
    return MessageBoxOut(inbox=inbox, sent=sent)


@router.post("/messages", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
async def send_message(
    data: MessageCreate,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> MessageOut:
    recipient: User | None = None

    if data.friend_id is not None:
        f = (await session.execute(select(Friendship).where(Friendship.id == data.friend_id))).scalar_one_or_none()
        if f is None or f.status != "accepted":
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Not a confirmed friend")
        if f.requester_id != user.id and f.addressee_id != user.id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your friend")
        other_id = f.addressee_id if f.requester_id == user.id else f.requester_id
        recipient = (await session.execute(select(User).where(User.id == other_id))).scalar_one_or_none()
    elif data.recipient_email:
        email = data.recipient_email.lower().strip()
        recipient = (await session.execute(select(User).where(User.email == email))).scalar_one_or_none()

    if recipient is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recipient not found")

    message = Message(sender_id=user.id, recipient_id=recipient.id, body=data.body.strip())
    session.add(message)
    await session.commit()
    await session.refresh(message)
    return _message_out(message, {user.id: user, recipient.id: recipient})


@router.post("/messages/{message_id}/read", response_model=MessageOut)
async def mark_read(
    message_id: int,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> MessageOut:
    message = (await session.execute(select(Message).where(Message.id == message_id))).scalar_one_or_none()
    if message is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Message not found")
    if message.recipient_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your message")
    if message.read_at is None:
        message.read_at = dt.datetime.now(dt.timezone.utc)
        await session.commit()
        await session.refresh(message)
    users = await _load_users(session, [message])
    return _message_out(message, users)


@router.delete("/messages/{message_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def delete_message(
    message_id: int,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> Response:
    message = (await session.execute(select(Message).where(Message.id == message_id))).scalar_one_or_none()
    if message is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Message not found")
    if message.sender_id != user.id and message.recipient_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your message")
    await session.delete(message)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
