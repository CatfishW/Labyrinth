from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.security import create_token, current_user, hash_password, verify_password
from app.models import User
from app.schemas import AuthOut, LoginIn, ProfileUpdate, SignupIn, UserOut


router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=AuthOut)
async def signup(data: SignupIn, session: AsyncSession = Depends(get_session)) -> AuthOut:
    email_norm = data.email.lower().strip()
    existing = (await session.execute(select(User).where(User.email == email_norm))).scalar_one_or_none()
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    user = User(
        email=email_norm,
        password_hash=hash_password(data.password),
        display_name=(data.display_name or email_norm.split("@")[0]).strip(),
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return AuthOut(token=create_token(user.id), user=UserOut.model_validate(user))


@router.post("/login", response_model=AuthOut)
async def login(data: LoginIn, session: AsyncSession = Depends(get_session)) -> AuthOut:
    email_norm = data.email.lower().strip()
    user = (await session.execute(select(User).where(User.email == email_norm))).scalar_one_or_none()
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials")
    return AuthOut(token=create_token(user.id), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(current_user)) -> UserOut:
    return UserOut.model_validate(user)


@router.patch("/me", response_model=UserOut)
async def update_me(
    data: ProfileUpdate,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> UserOut:
    user.display_name = data.display_name.strip()
    await session.commit()
    await session.refresh(user)
    return UserOut.model_validate(user)
