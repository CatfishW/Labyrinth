import type {
  AIGenResult,
  Card,
  Deck,
  DeckFull,
  DictionaryEntry,
  ExchangeItem,
  FriendshipItem,
  FriendsList,
  ImageSearchItem,
  Message,
  MessageBox,
  Persona,
  Progress,
  ProgressSummary,
  StudyBatch,
  User,
} from "./types";

const API_BASE = "/Labyrinth/api";

let token: string | null = null;
try {
  token = localStorage.getItem("labyrinth.token");
} catch {
  token = null;
}

export function setToken(next: string | null): void {
  token = next;
  try {
    if (next) localStorage.setItem("labyrinth.token", next);
    else localStorage.removeItem("labyrinth.token");
  } catch {
    /* storage may be disabled */
  }
}

export function getToken(): string | null {
  return token;
}

class ApiError extends Error {
  status: number;
  payload: unknown;
  constructor(status: number, message: string, payload?: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}
export { ApiError };

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  init: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...((init.headers as Record<string, string>) || {}),
  };
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(API_BASE + path, {
    ...init,
    method,
    headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const msg =
      data && typeof data === "object" && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, msg, data);
  }
  return data as T;
}

export const api = {
  // auth
  signup: (email: string, password: string, display_name = "") =>
    request<{ token: string; user: User }>("POST", "/auth/signup", {
      email,
      password,
      display_name,
    }),
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>("POST", "/auth/login", { email, password }),
  me: () => request<User>("GET", "/auth/me"),
  updateMe: (display_name: string) => request<User>("PATCH", "/auth/me", { display_name }),

  // decks
  listDecks: () => request<Deck[]>("GET", "/decks"),
  createDeck: (payload: Partial<Deck>) => request<Deck>("POST", "/decks", payload),
  getDeck: (id: number) => request<DeckFull>("GET", `/decks/${id}`),
  updateDeck: (id: number, payload: Partial<Deck>) =>
    request<Deck>("PATCH", `/decks/${id}`, payload),
  deleteDeck: (id: number) => request<void>("DELETE", `/decks/${id}`),

  createCard: (deckId: number, payload: Partial<Card>) =>
    request<Card>("POST", `/decks/${deckId}/cards`, payload),
  updateCard: (deckId: number, cardId: number, payload: Partial<Card>) =>
    request<Card>("PATCH", `/decks/${deckId}/cards/${cardId}`, payload),
  deleteCard: (deckId: number, cardId: number) =>
    request<void>("DELETE", `/decks/${deckId}/cards/${cardId}`),

  // media
  uploadImage: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ url: string }>("POST", "/media/image", form);
  },
  uploadAudio: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ url: string }>("POST", "/media/audio", form);
  },
  searchImages: (q: string, limit = 12) => {
    const sp = new URLSearchParams({ q, limit: String(limit) });
    return request<{ query: string; results: ImageSearchItem[] }>("GET", `/images/search?${sp}`);
  },

  // study
  studyDeck: (id: number, limit = 40) =>
    request<StudyBatch>("GET", `/study/deck/${id}?limit=${limit}`),
  review: (card_id: number, grade: number) =>
    request<Progress>("POST", "/study/review", { card_id, grade }),
  progressSummary: () => request<ProgressSummary>("GET", "/study/summary"),

  // dictionary
  dictionarySearch: (q = "", limit = 40, letter = "") => {
    const sp = new URLSearchParams({ q, limit: String(limit) });
    if (letter) sp.set("letter", letter);
    return request<{ query: string; results: DictionaryEntry[] }>("GET", `/dictionary/search?${sp}`);
  },

  // exchange
  browse: (q?: string, persona?: Persona) => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (persona) sp.set("persona", persona);
    const qs = sp.toString();
    return request<ExchangeItem[]>("GET", "/exchange" + (qs ? `?${qs}` : ""));
  },
  clone: (id: number) => request<{ deck_id: number }>("POST", `/exchange/${id}/clone`),
  rate: (id: number, score: number) =>
    request<{ avg: number; count: number }>("POST", `/exchange/${id}/rate?score=${score}`),

  // social
  messages: () => request<MessageBox>("GET", "/social/messages"),
  sendMessage: (body: string, recipient: { friend_id?: number; recipient_email?: string }) =>
    request<Message>("POST", "/social/messages", { body, ...recipient }),
  markMessageRead: (id: number) => request<Message>("POST", `/social/messages/${id}/read`),
  deleteMessage: (id: number) => request<void>("DELETE", `/social/messages/${id}`),

  // friends
  friends: () => request<FriendsList>("GET", "/social/friends"),
  addFriend: (email: string) => request<FriendshipItem>("POST", "/social/friends", { email }),
  acceptFriend: (id: number) => request<FriendshipItem>("POST", `/social/friends/${id}/accept`),
  rejectFriend: (id: number) => request<FriendshipItem>("POST", `/social/friends/${id}/reject`),
  removeFriend: (id: number) => request<void>("DELETE", `/social/friends/${id}`),

  // ai
  generateDeck: (prompt: string, persona: Persona, count = 10, translation_lang = "en", signal?: AbortSignal) =>
    request<AIGenResult>("POST", "/ai/generate-deck", { prompt, persona, count, translation_lang }, { signal }),

  health: () => request<{ status: string }>("GET", "/health"),
};
