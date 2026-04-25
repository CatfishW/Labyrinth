import { get, set, del, keys } from "idb-keyval";
import type { DeckFull, StudyBatch } from "./types";

const DECK_PREFIX = "deck:";
const STUDY_PREFIX = "study:";
const QUEUE_KEY = "review-queue";

export async function cacheDeck(deck: DeckFull): Promise<void> {
  await set(DECK_PREFIX + deck.id, { deck, cachedAt: Date.now() });
}

export async function readCachedDeck(id: number): Promise<DeckFull | null> {
  const row = (await get(DECK_PREFIX + id)) as { deck: DeckFull } | undefined;
  return row?.deck ?? null;
}

export async function cacheStudy(batch: StudyBatch): Promise<void> {
  await set(STUDY_PREFIX + batch.deck.id, { batch, cachedAt: Date.now() });
}

export async function readCachedStudy(id: number): Promise<StudyBatch | null> {
  const row = (await get(STUDY_PREFIX + id)) as { batch: StudyBatch } | undefined;
  return row?.batch ?? null;
}

export async function clearCachedDecks(): Promise<void> {
  const allKeys = await keys();
  await Promise.all(
    allKeys
      .filter((k) => typeof k === "string" && (k.startsWith(DECK_PREFIX) || k.startsWith(STUDY_PREFIX)))
      .map((k) => del(k)),
  );
}

interface PendingReview {
  card_id: number;
  grade: number;
  ts: number;
}

export async function enqueueReview(card_id: number, grade: number): Promise<void> {
  const queue = ((await get(QUEUE_KEY)) as PendingReview[] | undefined) ?? [];
  queue.push({ card_id, grade, ts: Date.now() });
  await set(QUEUE_KEY, queue);
}

export async function drainReviewQueue(): Promise<PendingReview[]> {
  const queue = ((await get(QUEUE_KEY)) as PendingReview[] | undefined) ?? [];
  await set(QUEUE_KEY, []);
  return queue;
}

export async function queueLength(): Promise<number> {
  const queue = ((await get(QUEUE_KEY)) as PendingReview[] | undefined) ?? [];
  return queue.length;
}

// Preload a list of image URLs using the browser cache.
export async function prefetchImages(urls: string[]): Promise<void> {
  const unique = Array.from(new Set(urls.filter(Boolean)));
  await Promise.all(
    unique.map(
      (u) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = u;
        }),
    ),
  );
}
