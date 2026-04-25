import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, CalendarClock, Flame, Layers, Trophy } from "lucide-react";
import { api } from "../lib/api";
import type { ProgressSummary } from "../lib/types";
import { useT } from "../lib/i18n";

const emptySummary: ProgressSummary = {
  total_cards: 0,
  reviewed_cards: 0,
  due_cards: 0,
  mastered_cards: 0,
  total_reviews: 0,
  avg_ease: 0,
  longest_streak: 0,
};

export function ProgressDashboard() {
  const t = useT();
  const [summary, setSummary] = useState<ProgressSummary | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await api.progressSummary();
        if (alive) setSummary(data);
      } catch {
        if (alive) setSummary(emptySummary);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const data = summary ?? emptySummary;
  const mastery = data.total_cards ? Math.round((data.mastered_cards / data.total_cards) * 100) : 0;
  const reviewed = data.total_cards ? Math.round((data.reviewed_cards / data.total_cards) * 100) : 0;

  const stats = [
    { label: t("progress.reviewed"), value: data.reviewed_cards, icon: Layers },
    { label: t("progress.due"), value: data.due_cards, icon: CalendarClock },
    { label: t("progress.streak"), value: data.longest_streak, icon: Flame },
    { label: t("progress.reviews"), value: data.total_reviews, icon: Activity },
  ];

  return (
    <section className="brutal-card overflow-hidden p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="chip">{t("progress.badge")}</span>
          <h2 className="mt-1 font-marker text-3xl">{t("progress.title")}</h2>
        </div>
        <div className="chip bg-ink text-paper">
          <Trophy size={12} /> {mastery}% {t("progress.mastery")}
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1.35fr] md:items-center">
        <div className="grid place-items-center">
          <div className="relative grid h-36 w-36 place-items-center">
            <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="48" fill="none" stroke="rgb(var(--paper-dark))" strokeWidth="13" />
              <motion.circle
                cx="60"
                cy="60"
                r="48"
                fill="none"
                stroke="rgb(var(--accent))"
                strokeWidth="13"
                strokeLinecap="round"
                strokeDasharray={Math.PI * 2 * 48}
                initial={{ strokeDashoffset: Math.PI * 2 * 48 }}
                animate={{ strokeDashoffset: Math.PI * 2 * 48 * (1 - mastery / 100) }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </svg>
            <div className="text-center">
              <div className="font-marker text-4xl">{mastery}%</div>
              <div className="text-[10px] uppercase tracking-widest text-sepia">{t("progress.mastered")}</div>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs font-semibold uppercase tracking-widest text-sepia">
              <span>{t("progress.reviewCoverage")}</span>
              <span>{reviewed}%</span>
            </div>
            <div className="mt-1 h-3 border-2 border-ink bg-paperDark">
              <motion.div
                className="h-full bg-moss"
                initial={{ width: 0 }}
                animate={{ width: `${reviewed}%` }}
                transition={{ duration: 0.7, ease: "easeOut" }}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stats.map((s) => (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="border-2 border-ink bg-paper/70 p-2 shadow-brutalXs"
              >
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-sepia">
                  <s.icon size={12} /> {s.label}
                </div>
                <div className="mt-1 font-marker text-2xl">{s.value}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
