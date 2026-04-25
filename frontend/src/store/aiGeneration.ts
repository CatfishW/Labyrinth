import { create } from "zustand";
import { api } from "../lib/api";
import type { AIGenResult, Persona } from "../lib/types";

export type AIGenStatus = "idle" | "running" | "success" | "error" | "cancelled";
export type AIGenPhase = "prepare" | "contact" | "draft" | "enrich" | "finish" | "complete" | "cancelled";

interface AIGenParams {
  prompt: string;
  persona: Persona;
  count: number;
  translationLang: string;
}

export interface AIGenerationProgress {
  phase: AIGenPhase;
  percent: number;
  estimatedCards: number;
  elapsedMs: number;
  updatedAt: number;
}

interface AIGenerationState {
  status: AIGenStatus;
  params: AIGenParams | null;
  result: AIGenResult | null;
  error: string | null;
  startedAt: number | null;
  finishedAt: number | null;
  progress: AIGenerationProgress;
  start: (params: AIGenParams) => Promise<AIGenResult | null>;
  cancel: () => void;
  clear: () => void;
}

const emptyProgress: AIGenerationProgress = {
  phase: "prepare",
  percent: 0,
  estimatedCards: 0,
  elapsedMs: 0,
  updatedAt: 0,
};

let activePromise: Promise<AIGenResult> | null = null;
let activeController: AbortController | null = null;
let progressTimer: ReturnType<typeof setInterval> | null = null;
let activeRunId = 0;

function stopProgressTimer(): void {
  if (progressTimer) {
    clearInterval(progressTimer);
    progressTimer = null;
  }
}

function estimateProgress(startedAt: number, count: number): AIGenerationProgress {
  const elapsedMs = Math.max(0, Date.now() - startedAt);
  const seconds = elapsedMs / 1000;
  const stages: Array<[AIGenPhase, number, number, number, number]> = [
    ["prepare", 0, 2, 5, 14],
    ["contact", 2, 8, 14, 32],
    ["draft", 8, 24, 32, 68],
    ["enrich", 24, 42, 68, 88],
    ["finish", 42, 90, 88, 95],
  ];
  const stage = stages.find(([, from, to]) => seconds >= from && seconds < to) ?? stages[stages.length - 1];
  const [phase, from, to, start, end] = stage;
  const ratio = Math.max(0, Math.min(1, (seconds - from) / (to - from)));
  const percent = Math.round(start + (end - start) * ratio);
  const cardRatio = Math.max(0, Math.min(1, (percent - 32) / 56));
  const estimatedCards = phase === "prepare" || phase === "contact" ? 0 : Math.min(count, Math.max(1, Math.floor(cardRatio * count)));
  return { phase, percent, estimatedCards, elapsedMs, updatedAt: Date.now() };
}

function isAbortError(e: unknown): boolean {
  return e instanceof Error && e.name === "AbortError";
}

export const useAIGeneration = create<AIGenerationState>((set, get) => ({
  status: "idle",
  params: null,
  result: null,
  error: null,
  startedAt: null,
  finishedAt: null,
  progress: emptyProgress,

  start: async (params) => {
    if (activePromise && get().status === "running") {
      try {
        return await activePromise;
      } catch {
        return null;
      }
    }

    const startedAt = Date.now();
    const runId = activeRunId + 1;
    const controller = new AbortController();
    activeRunId = runId;
    activeController = controller;
    stopProgressTimer();

    set({
      status: "running",
      params,
      result: null,
      error: null,
      startedAt,
      finishedAt: null,
      progress: { phase: "prepare", percent: 5, estimatedCards: 0, elapsedMs: 0, updatedAt: startedAt },
    });

    progressTimer = setInterval(() => {
      if (activeRunId !== runId || get().status !== "running") return;
      set({ progress: estimateProgress(startedAt, params.count) });
    }, 700);

    const promise = api.generateDeck(
      params.prompt.trim() || "starter terminology",
      params.persona,
      params.count,
      params.translationLang,
      controller.signal,
    );
    activePromise = promise;

    try {
      const result = await promise;
      if (activeRunId !== runId || controller.signal.aborted) return null;
      set({
        status: "success",
        result,
        error: null,
        finishedAt: Date.now(),
        progress: {
          phase: "complete",
          percent: 100,
          estimatedCards: result.cards.length,
          elapsedMs: Date.now() - startedAt,
          updatedAt: Date.now(),
        },
      });
      return result;
    } catch (e) {
      if (activeRunId !== runId) return null;
      if (controller.signal.aborted || isAbortError(e) || get().status === "cancelled") {
        set({
          status: "cancelled",
          error: null,
          finishedAt: Date.now(),
          progress: {
            ...get().progress,
            phase: "cancelled",
            updatedAt: Date.now(),
            elapsedMs: Date.now() - startedAt,
          },
        });
        return null;
      }
      const error = e instanceof Error ? e.message : "Could not generate deck";
      set({ status: "error", error, finishedAt: Date.now(), progress: estimateProgress(startedAt, params.count) });
      return null;
    } finally {
      if (activeRunId === runId) {
        activePromise = null;
        activeController = null;
        stopProgressTimer();
      }
    }
  },

  cancel: () => {
    if (get().status !== "running") return;
    const startedAt = get().startedAt ?? Date.now();
    activeController?.abort();
    activeRunId += 1;
    activePromise = null;
    activeController = null;
    stopProgressTimer();
    set({
      status: "cancelled",
      result: null,
      error: null,
      finishedAt: Date.now(),
      progress: {
        ...get().progress,
        phase: "cancelled",
        updatedAt: Date.now(),
        elapsedMs: Date.now() - startedAt,
      },
    });
  },

  clear: () => {
    if (get().status === "running") return;
    set({
      status: "idle",
      params: null,
      result: null,
      error: null,
      startedAt: null,
      finishedAt: null,
      progress: emptyProgress,
    });
  },
}));
