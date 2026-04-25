import { useSyncExternalStore } from "react";

export type Theme = "paper" | "light" | "infj" | "sage";

export const THEMES: { value: Theme; labelKey: string; short: string }[] = [
  { value: "sage", labelKey: "theme.sage", short: "S" },
  { value: "paper", labelKey: "theme.paper", short: "P" },
  { value: "light", labelKey: "theme.light", short: "L" },
  { value: "infj", labelKey: "theme.infj", short: "I" },
];

const KEY = "labyrinth.theme";

function detectInitial(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "paper" || saved === "light" || saved === "infj" || saved === "sage") return saved;
  } catch {
    return "sage";
  }
  return "sage";
}

let current: Theme = typeof window === "undefined" ? "sage" : detectInitial();
const listeners = new Set<() => void>();

function applyTheme(next: Theme): void {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", next);
  }
}

applyTheme(current);

export function getTheme(): Theme {
  return current;
}

export function setTheme(next: Theme): void {
  if (current === next) return;
  current = next;
  applyTheme(next);
  try {
    localStorage.setItem(KEY, next);
  } catch {
    return;
  }
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useTheme(): [Theme, (next: Theme) => void] {
  const theme = useSyncExternalStore(
    subscribe,
    () => current,
    () => "sage" as Theme,
  );
  return [theme, setTheme];
}
