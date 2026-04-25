export type Persona = "luxury" | "survival" | "hobby";

export interface User {
  id: number;
  email: string;
  display_name: string;
}

export interface CardImage {
  id: number;
  url: string;
  caption: string;
  position: number;
}

export interface CardImageIn {
  url: string;
  caption?: string;
  position?: number;
}

export interface ImageSearchItem {
  id: string;
  provider: string;
  url: string;
  thumb_url: string;
  source_url: string;
  title: string;
  author: string;
  license: string;
  width: number;
  height: number;
}

export interface Card {
  id: number;
  deck_id: number;
  card_type: "vocab" | "market" | "scenario";
  term: string;
  phonetic: string;
  translation: string;
  definition: string;
  example: string;
  notes: string;
  audio_url: string;
  tier: string;
  price_our: number | null;
  price_boutique: number | null;
  price_competitor: number | null;
  currency: string;
  position: number;
  created_at: string;
  images: CardImage[];
}

export interface Deck {
  id: number;
  owner_id: number;
  title: string;
  subtitle: string;
  description: string;
  persona: Persona;
  cover_color: string;
  cover_image: string;
  is_public: boolean;
  publish_tagline: string;
  downloads: number;
  rating_sum: number;
  rating_count: number;
  created_at: string;
  updated_at: string;
  card_count: number;
}

export interface DeckFull extends Deck {
  cards: Card[];
  owner_display: string;
}

export interface Progress {
  card_id: number;
  ease: number;
  interval_days: number;
  streak: number;
  lapses: number;
  reviews: number;
  last_reviewed: string | null;
  next_due: string;
}

export interface ProgressSummary {
  total_cards: number;
  reviewed_cards: number;
  due_cards: number;
  mastered_cards: number;
  total_reviews: number;
  avg_ease: number;
  longest_streak: number;
}

export interface StudyBatch {
  deck: Deck;
  cards: Card[];
  progress: Progress[];
}

export interface ExchangeItem {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  persona: Persona;
  cover_color: string;
  cover_image: string;
  publish_tagline: string;
  downloads: number;
  rating_sum: number;
  rating_count: number;
  card_count: number;
  owner_display: string;
  updated_at: string;
}

export interface DictionaryEntry {
  deck_id: number;
  deck_title: string;
  persona: Persona;
  owner_display: string;
  is_mine: boolean;
  card: Card;
}

export interface Message {
  id: number;
  sender_id: number;
  sender_display: string;
  sender_email: string;
  recipient_id: number;
  recipient_display: string;
  recipient_email: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface MessageBox {
  inbox: Message[];
  sent: Message[];
}

export interface FriendshipItem {
  id: number;
  user_id: number;
  display_name: string;
  email: string;
  status: string;
  direction: string;
  created_at: string;
}

export interface FriendsList {
  confirmed: FriendshipItem[];
  incoming: FriendshipItem[];
  outgoing: FriendshipItem[];
}

export interface AIGenCard {
  term: string;
  phonetic: string;
  translation: string;
  definition: string;
  example: string;
  notes: string;
  tier: string;
  image_url: string;
  images?: string[];
}

export interface AIGenResult {
  title: string;
  subtitle: string;
  persona: Persona;
  cover_image: string;
  cards: AIGenCard[];
}
