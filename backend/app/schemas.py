from __future__ import annotations

import datetime as dt
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ---------- Auth ----------


class SignupIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    display_name: str = Field(default="", max_length=80)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class ProfileUpdate(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)


class AuthOut(BaseModel):
    token: str
    user: "UserOut"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr
    display_name: str


# ---------- Card image ----------


class CardImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    url: str
    caption: str
    position: int


class CardImageIn(BaseModel):
    url: str
    caption: str = ""
    position: int = 0


# ---------- Cards ----------


class CardBase(BaseModel):
    card_type: str = "vocab"
    term: str
    phonetic: str = ""
    translation: str = ""
    definition: str = ""
    example: str = ""
    notes: str = ""
    audio_url: str = ""
    tier: str = ""
    price_our: Optional[float] = None
    price_boutique: Optional[float] = None
    price_competitor: Optional[float] = None
    currency: str = "USD"
    position: int = 0


class CardIn(CardBase):
    images: List[CardImageIn] = []


class CardUpdate(BaseModel):
    card_type: Optional[str] = None
    term: Optional[str] = None
    phonetic: Optional[str] = None
    translation: Optional[str] = None
    definition: Optional[str] = None
    example: Optional[str] = None
    notes: Optional[str] = None
    audio_url: Optional[str] = None
    tier: Optional[str] = None
    price_our: Optional[float] = None
    price_boutique: Optional[float] = None
    price_competitor: Optional[float] = None
    currency: Optional[str] = None
    position: Optional[int] = None
    images: Optional[List[CardImageIn]] = None


class CardOut(CardBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    deck_id: int
    images: List[CardImageOut] = []
    created_at: dt.datetime


# ---------- Decks ----------


class DeckBase(BaseModel):
    title: str
    subtitle: str = ""
    description: str = ""
    persona: str = "luxury"
    cover_color: str = "#d9b382"
    cover_image: str = ""


class DeckIn(DeckBase):
    pass


class DeckUpdate(BaseModel):
    title: Optional[str] = None
    subtitle: Optional[str] = None
    description: Optional[str] = None
    persona: Optional[str] = None
    cover_color: Optional[str] = None
    cover_image: Optional[str] = None
    is_public: Optional[bool] = None
    publish_tagline: Optional[str] = None


class DeckOut(DeckBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    owner_id: int
    is_public: bool
    publish_tagline: str
    downloads: int
    rating_sum: int
    rating_count: int
    created_at: dt.datetime
    updated_at: dt.datetime
    card_count: int = 0


class DeckFullOut(DeckOut):
    cards: List[CardOut] = []
    owner_display: str = ""


# ---------- Study ----------


class ReviewIn(BaseModel):
    card_id: int
    grade: int  # 0 forgot, 1 hard, 2 good, 3 easy


class ProgressOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    card_id: int
    ease: float
    interval_days: float
    streak: int
    lapses: int
    reviews: int
    last_reviewed: Optional[dt.datetime]
    next_due: dt.datetime


class StudyBatchOut(BaseModel):
    deck: DeckOut
    cards: List[CardOut]
    progress: List[ProgressOut]


class ProgressSummaryOut(BaseModel):
    total_cards: int
    reviewed_cards: int
    due_cards: int
    mastered_cards: int
    total_reviews: int
    avg_ease: float
    longest_streak: int


# ---------- AI Gen ----------


class AIGenIn(BaseModel):
    prompt: str = Field(min_length=3, max_length=800)
    persona: str = "luxury"
    count: int = Field(default=10, ge=3, le=30)
    translation_lang: str = Field(default="en", pattern="^(en|zh)$")


class AIGenCard(BaseModel):
    term: str
    phonetic: str = ""
    translation: str = ""
    definition: str = ""
    example: str = ""
    notes: str = ""
    tier: str = ""
    image_url: str = ""
    images: List[str] = []


class AIGenOut(BaseModel):
    title: str
    subtitle: str = ""
    persona: str = "luxury"
    cover_image: str = ""
    cards: List[AIGenCard]


# ---------- Image search ----------


class ImageSearchItem(BaseModel):
    id: str
    provider: str
    url: str
    thumb_url: str = ""
    source_url: str = ""
    title: str = ""
    author: str = ""
    license: str = ""
    width: int = 0
    height: int = 0


class ImageSearchOut(BaseModel):
    query: str
    results: List[ImageSearchItem]


# ---------- Dictionary ----------


class DictionaryEntry(BaseModel):
    deck_id: int
    deck_title: str
    persona: str
    owner_display: str
    is_mine: bool
    card: CardOut


class DictionaryOut(BaseModel):
    query: str
    results: List[DictionaryEntry]


# ---------- Social ----------


class MessageCreate(BaseModel):
    recipient_email: Optional[EmailStr] = None
    friend_id: Optional[int] = None
    body: str = Field(min_length=1, max_length=1200)


class MessageOut(BaseModel):
    id: int
    sender_id: int
    sender_display: str
    sender_email: EmailStr
    recipient_id: int
    recipient_display: str
    recipient_email: EmailStr
    body: str
    read_at: Optional[dt.datetime]
    created_at: dt.datetime


class MessageBoxOut(BaseModel):
    inbox: List[MessageOut]
    sent: List[MessageOut]


class FriendRequest(BaseModel):
    email: EmailStr


class FriendshipOut(BaseModel):
    id: int
    user_id: int
    display_name: str
    email: str
    status: str  # pending | accepted | rejected
    direction: str  # sent | received
    created_at: dt.datetime


class FriendsListOut(BaseModel):
    confirmed: List[FriendshipOut]
    incoming: List[FriendshipOut]
    outgoing: List[FriendshipOut]


# ---------- Exchange ----------


class ExchangeItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    subtitle: str
    description: str
    persona: str
    cover_color: str
    cover_image: str
    publish_tagline: str
    downloads: int
    rating_sum: int
    rating_count: int
    card_count: int
    owner_display: str
    updated_at: dt.datetime


AuthOut.model_rebuild()
