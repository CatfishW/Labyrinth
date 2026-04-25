import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, LibraryBig, Search, Volume2, X } from "lucide-react";
import { api } from "../lib/api";
import { speak } from "../lib/audio";
import type { DictionaryEntry } from "../lib/types";
import { useT } from "../lib/i18n";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export function DictionaryPage() {
  const t = useT();
  const [q, setQ] = useState("");
  const [letter, setLetter] = useState("");
  const [items, setItems] = useState<DictionaryEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<DictionaryEntry | null>(null);

  const search = async (next = q, nextLetter = letter) => {
    setLoading(true);
    try {
      const res = await api.dictionarySearch(next, 80, nextLetter);
      setItems(res.results);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void search("");
  }, []);

  const pages = useMemo(() => {
    const rows = items ?? [];
    const mid = Math.ceil(rows.length / 2);
    return [rows.slice(0, mid), rows.slice(mid)];
  }, [items]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
        <div className="space-y-2">
          <span className="chip">
            <LibraryBig size={12} /> {t("dictionary.all")}
          </span>
          <h1 className="font-serif text-4xl font-black leading-none tracking-tight text-accentDeep drop-shadow-[2px_2px_0_var(--paper-dark)] sm:text-5xl">
            {t("dictionary.title")}
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-sepia/80 sm:font-hand sm:text-xl">
            {t("dictionary.lead")}
          </p>
        </div>
        <span className="chip">
          {items ? t("dictionary.count", { n: items.length }) : t("common.loading")}
        </span>
      </header>

      <section className="brutal-card overflow-hidden">
        <div className="border-b-2 border-ink bg-ink px-4 py-3 text-paper">
          <label className="text-[11px] font-semibold uppercase tracking-[0.22em] text-paper/75">
            {t("dictionary.search")}
          </label>
          <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
            <input
              className="ink-field bg-paper text-ink"
              value={q}
              placeholder={t("dictionary.placeholder")}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void search();
              }}
            />
            <button className="btn-brutal-accent sm:w-auto" onClick={() => search()} disabled={loading}>
              <Search size={14} /> {loading ? "…" : t("common.find")}
            </button>
          </div>
        </div>

        <div className="grid min-h-[calc(100vh-19rem)] bg-paper/80 lg:grid-cols-[220px_1fr]">
          <aside className="border-b-2 border-ink bg-paperDark/55 p-4 lg:border-b-0 lg:border-r-2">
            <p className="label-sm">{t("dictionary.all")}</p>
            <p className="mt-2 font-hand text-xl leading-tight text-sepia/90">
              {t("dictionary.browseAll")}
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <button
                className={`chip px-1.5 text-[10px] transition-all ${
                  !letter ? "bg-ink text-paper" : "hover:bg-accent hover:text-ink"
                }`}
                onClick={() => {
                  setLetter("");
                  void search(q, "");
                }}
                aria-pressed={!letter}
              >
                {t("dictionary.clearLetter")}
              </button>
              {ALPHABET.map((option) => (
                <button
                  key={option}
                  className={`chip px-1.5 text-[10px] transition-all ${
                    letter === option ? "bg-accent text-ink shadow-brutalXs" : "hover:bg-accent hover:text-ink"
                  }`}
                  onClick={() => {
                    setLetter((prev) => {
                      const next = prev === option ? "" : option;
                      void search(q, next);
                      return next;
                    });
                  }}
                  aria-pressed={letter === option}
                >
                  {option}
                </button>
              ))}
            </div>
          </aside>

          <div className="relative grid gap-0 p-4 md:grid-cols-2 md:p-5">
            <div className="pointer-events-none absolute inset-y-5 left-1/2 hidden w-[2px] -translate-x-1/2 bg-ink/30 shadow-[0_0_18px_rgba(26,20,14,0.25)] md:block" />
            {items && items.length === 0 && (
              <div className="col-span-full grid min-h-72 place-items-center text-center font-hand text-xl text-sepia/80">
                {t("dictionary.empty")}
              </div>
            )}

            {!items && (
              <div className="col-span-full grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-20 animate-pulse border-2 border-ink/25 bg-paperDark/60" />
                ))}
              </div>
            )}

            {items &&
              pages.map((page, pageIndex) => (
                <div
                  key={pageIndex}
                  className={`min-h-[360px] space-y-2 bg-polaroid/70 p-3 ${
                    pageIndex === 0 ? "md:pr-5" : "md:pl-5"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between border-b border-ink/30 pb-2">
                    <span className="label-sm">{t("dictionary.page", { n: pageIndex + 1 })}</span>
                    <BookOpen size={15} className="text-sepia" />
                  </div>

                  {page.map((it, i) => (
                    <motion.article
                      key={`${it.deck_id}-${it.card.id}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min((pageIndex * 20 + i) * 0.015, 0.16) }}
                    >
                      <button
                        className="group grid w-full grid-cols-[3.1rem_1fr_auto] gap-3 border-2 border-transparent bg-paper/65 p-2 text-left transition-all hover:border-ink hover:bg-paperDark hover:shadow-brutalXs"
                        onClick={() => setSelected(it)}
                      >
                        <EntryThumb entry={it} />
                        <span className="min-w-0">
                          <span className="block truncate font-marker text-xl leading-none group-hover:text-accentDeep">
                            {it.card.term}
                          </span>
                          {it.card.translation && (
                            <span className="mt-0.5 block truncate font-hand text-base text-ink/80">
                              {it.card.translation}
                            </span>
                          )}
                          {it.card.definition && (
                            <span className="mt-1 block truncate text-xs text-sepia">
                              {it.card.definition}
                            </span>
                          )}
                        </span>
                        <span className="self-start text-[10px] uppercase tracking-widest text-sepia">
                          {t("dictionary.open")}
                        </span>
                      </button>
                    </motion.article>
                  ))}
                </div>
              ))}
          </div>
        </div>
      </section>

      <AnimatePresence>
        {selected && (
          <DictionaryPanel entry={selected} onClose={() => setSelected(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function EntryThumb({ entry }: { entry: DictionaryEntry }) {
  const image = entry.card.images[0];
  if (image) {
    return (
      <img
        src={image.url}
        alt={image.caption || entry.card.term}
        loading="lazy"
        decoding="async"
        className="h-12 w-12 border-2 border-ink object-cover"
      />
    );
  }
  return (
    <span className="grid h-12 w-12 place-items-center border-2 border-ink bg-paperDark text-sepia/70">
      <BookOpen size={18} />
    </span>
  );
}

function DictionaryPanel({
  entry,
  onClose,
}: {
  entry: DictionaryEntry;
  onClose: () => void;
}) {
  const t = useT();
  const image = entry.card.images[0];

  const panel = (
    <motion.div
      className="fixed inset-0 z-[90] grid items-start justify-items-center overflow-y-auto bg-ink/55 px-3 pb-[calc(env(safe-area-inset-bottom)_+_1rem)] pt-[calc(env(safe-area-inset-top)_+_0.75rem)] backdrop-blur-md sm:px-4 sm:py-6 md:place-items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.article
        className="relative max-h-[calc(100dvh_-_env(safe-area-inset-top)_-_env(safe-area-inset-bottom)_-_1.5rem)] w-full max-w-4xl overflow-y-auto border-2 border-ink bg-paper shadow-brutal md:max-h-[88vh]"
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b-2 border-ink bg-ink px-4 py-3 text-paper">
          <span className="text-xs font-semibold uppercase tracking-[0.22em]">
            {t("dictionary.details")}
          </span>
          <button
            className="grid h-10 w-10 place-items-center border border-paper/70 hover:bg-paper hover:text-ink sm:h-7 sm:w-7"
            onClick={onClose}
            aria-label="close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid gap-0 md:grid-cols-[0.9fr_1.1fr]">
          <div className="border-b-2 border-ink bg-paperDark/70 p-4 md:border-b-0 md:border-r-2">
            <div className="aspect-[4/3] border-2 border-ink bg-polaroid">
              {image ? (
                <img
                  src={image.url}
                  alt={image.caption || entry.card.term}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full place-items-center font-hand text-xl text-sepia/70">
                  {t("dictionary.noImage")}
                </div>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="chip">{entry.is_mine ? t("dictionary.mine") : t("dictionary.public")}</span>
              <span className="chip">{t(`persona.${entry.persona}`)}</span>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-marker text-4xl leading-none">{entry.card.term}</h2>
                {entry.card.phonetic && (
                  <p className="mt-2 font-mono text-sm text-sepia">{entry.card.phonetic}</p>
                )}
              </div>
              <button className="btn-brutal px-3 py-2" onClick={() => speak(entry.card.term)}>
                <Volume2 size={15} /> {t("common.pronounce")}
              </button>
            </div>

            {entry.card.translation && (
              <p className="mt-4 font-hand text-2xl leading-tight text-ink">{entry.card.translation}</p>
            )}
            {entry.card.definition && (
              <p className="mt-3 border-l-2 border-ink pl-3 text-base leading-relaxed text-ink/85">
                {entry.card.definition}
              </p>
            )}
            {entry.card.example && (
              <p className="mt-4 bg-paperDark/60 p-3 font-hand text-xl leading-tight text-sepia/90">
                {entry.card.example}
              </p>
            )}
            {entry.card.notes && (
              <p className="mt-3 text-sm uppercase tracking-widest text-sepia">
                {entry.card.notes}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2 border-t-2 border-ink/25 pt-4 text-xs uppercase tracking-widest text-sepia">
              <span>{t("dictionary.source")}</span>
              <Link to={`/deck/${entry.deck_id}`} className="font-semibold text-ink underline underline-offset-4">
                {entry.deck_title}
              </Link>
              <span>{t("dictionary.by", { name: entry.owner_display })}</span>
            </div>
          </div>
        </div>
      </motion.article>
    </motion.div>
  );

  if (typeof document === "undefined") return panel;
  return createPortal(panel, document.body);
}
