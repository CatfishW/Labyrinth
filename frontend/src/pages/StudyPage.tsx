import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion, useAnimation } from "framer-motion";
import { ArrowLeft, Check, DollarSign, PartyPopper, RotateCcw, Trophy, Volume2 } from "lucide-react";
import { api } from "../lib/api";
import { sfx, speak } from "../lib/audio";
import type { Card, Progress, StudyBatch } from "../lib/types";
import { cacheStudy, enqueueReview, prefetchImages, readCachedStudy } from "../lib/offline";
import { Polaroid } from "../components/Polaroid";
import { useT } from "../lib/i18n";

const tierColor: Record<string, string> = {
  S: "bg-accent text-paper",
  A: "bg-moss text-paper",
  B: "bg-indieBlue text-paper",
  C: "bg-paperDark text-ink",
};

function money(n: number | null, cur: string) {
  if (n == null) return "—";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: cur || "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

export function StudyPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const deckId = Number(id);
  const [batch, setBatch] = useState<StudyBatch | null>(null);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [rewinding, setRewinding] = useState(false);
  const [progressMap, setProgressMap] = useState<Record<number, Progress>>({});
  const [sessionGrades, setSessionGrades] = useState<Record<number, number>>({});
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controls = useAnimation();
  const loaded = useRef(false);

  useEffect(() => {
    if (!deckId || loaded.current) return;
    loaded.current = true;
    (async () => {
      try {
        const b = await api.studyDeck(deckId, 40);
        setBatch(b);
        const map: Record<number, Progress> = {};
        for (const p of b.progress) map[p.card_id] = p;
        setProgressMap(map);
        await cacheStudy(b);
        void prefetchImages(b.cards.flatMap((c) => c.images.map((im) => im.url)));
      } catch (e) {
        const cached = await readCachedStudy(deckId);
        if (cached) {
          setBatch(cached);
          const map: Record<number, Progress> = {};
          for (const p of cached.progress) map[p.card_id] = p;
          setProgressMap(map);
        } else {
          setError(e instanceof Error ? e.message : t("study.error.title"));
        }
      }
    })();
  }, [deckId]);

  const card = batch?.cards[idx] ?? null;

  const advance = useCallback(() => {
    setFlipped(false);
    if (batch && idx + 1 >= batch.cards.length) {
      sfx.chime();
      setFinished(true);
      return;
    }
    setIdx((i) => i + 1);
  }, [batch, idx]);

  const grade = useCallback(
    async (g: number) => {
      if (!card) return;
      const isMiss = g <= 0;
      if (isMiss) {
        sfx.rewind();
        setRewinding(true);
        await controls.start({
          x: [0, 40, -520],
          rotate: [0, 6, -14],
          filter: [
            "none",
            "hue-rotate(-25deg) contrast(1.2) blur(0.6px)",
            "hue-rotate(40deg) contrast(1.5) blur(2px)",
          ],
          transition: { duration: 0.7, times: [0, 0.4, 1] },
        });
        controls.set({ x: 0, rotate: 0, filter: "none" });
        setRewinding(false);
      } else {
        sfx.shutter();
      }

      setSessionGrades((prev) => ({ ...prev, [card.id]: g }));

      try {
        const p = await api.review(card.id, g);
        setProgressMap((prev) => ({ ...prev, [card.id]: p }));
      } catch {
        void enqueueReview(card.id, g);
      }

      advance();
    },
    [advance, card, controls],
  );

  const totalReviewed = useMemo(
    () => Object.values(progressMap).reduce((acc, p) => acc + (p.reviews > 0 ? 1 : 0), 0),
    [progressMap],
  );

  const sessionStats = useMemo(() => {
    const grades = Object.values(sessionGrades);
    const total = grades.length;
    const easy = grades.filter((g) => g === 3).length;
    const good = grades.filter((g) => g === 2).length;
    const hard = grades.filter((g) => g === 1).length;
    const forgot = grades.filter((g) => g <= 0).length;
    const pct = total > 0 ? Math.round(((easy + good) / total) * 100) : 0;
    return { total, easy, good, hard, forgot, pct };
  }, [sessionGrades]);

  if (error) {
    return (
      <div className="brutal-card p-6">
        <p className="font-marker text-2xl">{t("study.error.title")}</p>
        <p className="mt-1 font-hand text-lg text-sepia/80">{error}</p>
        <Link to="/" className="btn-brutal mt-4 inline-flex">
          <ArrowLeft size={14} /> {t("common.desk")}
        </Link>
      </div>
    );
  }
  if (!batch) {
    return <div className="brutal-card h-64 animate-pulse bg-paperDark" />;
  }
  if (batch.cards.length === 0) {
    return (
      <div className="brutal-card p-6">
        <p className="font-marker text-2xl">{t("study.empty.title")}</p>
        <Link to={`/deck/${batch.deck.id}`} className="btn-brutal mt-3 inline-flex">
          <ArrowLeft size={14} /> {t("study.empty.back")}
        </Link>
      </div>
    );
  }

  if (!card && !finished) return null;

  if (finished && batch) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to={`/deck/${batch.deck.id}`} className="btn-brutal text-xs">
            <ArrowLeft size={14} /> {t("study.back")}
          </Link>
        </div>
        <motion.section
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="brutal-card relative overflow-hidden p-6"
        >
          <span
            className="tape-strip"
            style={{ top: "-10px", left: "35%", width: "30%", height: "16px", transform: "rotate(-1deg)" }}
          />
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center border-2 border-ink bg-accent text-paper shadow-brutalXs">
              <Trophy size={24} />
            </span>
            <div>
              <h1 className="font-marker text-3xl leading-none sm:text-4xl">{t("study.done.title")}</h1>
              <p className="mt-1 font-hand text-xl text-sepia/90">{t("study.done.subtitle")}</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label={t("study.done.total")} value={String(sessionStats.total)} accent />
            <StatCard label={t("study.done.easy")} value={String(sessionStats.easy)} />
            <StatCard label={t("study.done.good")} value={String(sessionStats.good)} />
            <StatCard label={t("study.done.hard")} value={String(sessionStats.hard)} />
          </div>

          <div className="mt-4 border-2 border-ink bg-paperDark/50 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="label-sm">{t("study.done.accuracy")}</span>
              <span className="font-marker text-2xl text-accentDeep">{sessionStats.pct}%</span>
            </div>
            <div className="mt-2 h-3 w-full border-2 border-ink bg-paper">
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${sessionStats.pct}%` }}
              />
            </div>
            {sessionStats.forgot > 0 && (
              <p className="mt-2 text-sm text-sepia">
                <RotateCcw size={12} className="mr-1 inline" />
                {t("study.done.forgot", { n: sessionStats.forgot })}
              </p>
            )}
          </div>

          <div className="mt-4 flex items-center gap-3">
            <PartyPopper size={16} className="text-accent" />
            <p className="font-hand text-lg text-sepia/90">{t("study.done.encouragement")}</p>
          </div>
        </motion.section>

        <div className="flex flex-wrap gap-3">
          <Link to={`/deck/${batch.deck.id}`} className="btn-brutal">
            <ArrowLeft size={14} /> {t("study.done.backToDeck")}
          </Link>
          <Link to="/" className="btn-brutal-dark">
            {t("study.done.backToDesk")}
          </Link>
        </div>
      </div>
    );
  }

  if (!card) return null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={`/deck/${batch.deck.id}`} className="btn-brutal text-xs">
          <ArrowLeft size={14} /> {t("study.back")}
        </Link>
        <div className="flex items-center gap-2">
          <span className="chip">
            {t("study.card", { current: idx + 1, total: batch.cards.length })}
          </span>
          <span className="chip">{t("study.reviewed", { n: totalReviewed })}</span>
        </div>
      </div>

      <div className="relative overflow-hidden py-6">
        {rewinding && <div className="vhs-edge animate-glitch" />}
        <motion.div animate={controls} className="mx-auto grid max-w-3xl gap-5">
          <article
            className={`brutal-card relative grid gap-4 p-6 ${rewinding ? "chromatic" : ""}`}
            style={{ transform: "rotate(-0.4deg)" }}
          >
            <span
              className="tape-strip"
              style={{
                top: "-10px",
                left: "40%",
                width: "20%",
                height: "16px",
                transform: "rotate(2deg)",
              }}
            />

            <div className="grid gap-4 md:grid-cols-[1.1fr_1.2fr] md:items-start">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip">
                    {t(`card.type.${card.card_type}`)}
                  </span>
                  {card.tier && (
                    <span className={`chip ${tierColor[card.tier] ?? ""}`}>{t("study.tier", { tier: card.tier })}</span>
                  )}
                </div>
                <h1 className="font-marker text-4xl leading-tight md:text-5xl">{card.term}</h1>
                {card.phonetic && (
                  <p className="font-mono text-sepia">{card.phonetic}</p>
                )}
                <button
                  onClick={() => (card.audio_url ? new Audio(card.audio_url).play().catch(() => speak(card.term)) : speak(card.term))}
                  className="btn-brutal"
                >
                  <Volume2 size={14} /> {t("common.pronounce")}
                </button>

                {flipped && (
                  <div className="space-y-2 border-t-2 border-ink/30 pt-3 font-hand text-xl text-sepia/90">
                    {card.translation && <p className="text-ink">{card.translation}</p>}
                    {card.definition && <p>{card.definition}</p>}
                    {card.example && (
                      <p className="border-l-2 border-ink pl-2 italic">{card.example}</p>
                    )}
                    {card.notes && (
                      <p className="text-sm uppercase tracking-widest text-ink/60">
                        {t("card.field.notes")}: {card.notes}
                      </p>
                    )}
                  </div>
                )}

                {card.card_type === "market" && (
                  <div className="grid grid-cols-3 gap-2 border-2 border-ink bg-paper/60 p-3 font-mono text-sm">
                    {[
                      [t("study.market.our"), card.price_our],
                      [t("study.market.boutique"), card.price_boutique],
                      [t("study.market.competitor"), card.price_competitor],
                    ].map(([label, val]) => (
                      <div key={String(label)} className="flex flex-col">
                        <span className="text-[10px] uppercase tracking-widest text-sepia">
                          {label as string}
                        </span>
                        <span className="text-lg">
                          <DollarSign size={12} className="inline" />{" "}
                          {money(val as number | null, card.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <CardImageCluster card={card} />
            </div>
          </article>
        </motion.div>
      </div>

      {!flipped ? (
        <div className="flex justify-center">
          <button
            className="btn-brutal-dark px-10 py-3 text-lg"
            onClick={() => {
              sfx.pageFlip();
              setFlipped(true);
            }}
          >
            {t("study.flip")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <button
            className="btn-brutal border-accent bg-accent/10 text-accentDeep hover:bg-accent/20"
            onClick={() => grade(0)}
          >
            <RotateCcw size={14} /> {t("study.grade.rewind")}
          </button>
          <button className="btn-brutal" onClick={() => grade(1)}>
            {t("study.grade.hard")}
          </button>
          <button className="btn-brutal-dark" onClick={() => grade(2)}>
            <Check size={14} /> {t("study.grade.good")}
          </button>
          <button
            className="btn-brutal-accent"
            onClick={() => grade(3)}
          >
            {t("study.grade.easy")}
          </button>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`border-2 border-ink p-3 text-center shadow-brutalXs ${accent ? "bg-accent/20" : "bg-paper/70"}`}>
      <p className="font-marker text-2xl leading-none">{value}</p>
      <p className="mt-1 text-[10px] uppercase tracking-widest text-sepia">{label}</p>
    </div>
  );
}

function CardImageCluster({ card }: { card: Card }) {
  const imgs = card.images.slice(0, 4);
  const rotates = [-4, 3, -2, 4];
  if (imgs.length === 0) {
    return (
      <div className="grid place-items-center">
        <Polaroid placeholder={card.term} caption={card.term} rotate={-2} />
      </div>
    );
  }
  return (
    <div className={`grid gap-2 ${imgs.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
      {imgs.map((im, i) => (
        <Polaroid key={im.id} image={im} rotate={rotates[i]} size="sm" tape="corners" />
      ))}
    </div>
  );
}
