import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, ListChecks, Sparkles, Square, Wand2 } from "lucide-react";
import { api } from "../lib/api";
import type { Persona } from "../lib/types";
import { sfx } from "../lib/audio";
import { getLang, useT } from "../lib/i18n";
import { useAIGeneration, type AIGenPhase } from "../store/aiGeneration";

const personas: { value: Persona; label: string; hint: string; color: string }[] = [
  {
    value: "luxury",
    label: "Luxury resale",
    hint: "caviar vs. togo · ghw vs. shw · blind stamp",
    color: "#d9b382",
  },
  {
    value: "survival",
    label: "Survival expat",
    hint: "supermarket aisles · DMV forms · pharmacy visits",
    color: "#7e9474",
  },
  {
    value: "hobby",
    label: "Collector / hobbyist",
    hint: "card grades · switch types · patina levels",
    color: "#97769a",
  },
];

const progressPhases: AIGenPhase[] = ["prepare", "contact", "draft", "enrich", "finish"];

function formatElapsed(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const mins = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${mins}:${String(rest).padStart(2, "0")}`;
}

export function CreatePage() {
  const t = useT();
  const nav = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [persona, setPersona] = useState<Persona>("luxury");
  const [count, setCount] = useState(10);
  const [materializing, setMaterializing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const generation = useAIGeneration();
  const result = generation.result;
  const loading = generation.status === "running" || materializing;

  useEffect(() => {
    if (!generation.params) return;
    setPrompt(generation.params.prompt);
    setPersona(generation.params.persona);
    setCount(generation.params.count);
  }, [generation.params]);

  const generate = async () => {
    setError(null);
    const r = await generation.start({
      prompt,
      persona,
      count,
      translationLang: getLang(),
    });
    if (r) {
      sfx.chime();
    } else {
      const latest = useAIGeneration.getState();
      if (latest.status !== "cancelled") {
        setError(latest.error || t("create.error.generate"));
      }
    }
  };

  const materialize = async () => {
    if (!result) return;
    setMaterializing(true);
    try {
      const deck = await api.createDeck({
        title: result.title,
        subtitle: result.subtitle,
        persona,
        cover_color: personas.find((p) => p.value === persona)?.color ?? "#d9b382",
        cover_image: result.cover_image,
      });
      for (const c of result.cards) {
        const images = Array.from(new Set([...(c.images ?? []), c.image_url].filter(Boolean))).slice(0, 4);
        await api.createCard(deck.id, {
          term: c.term,
          phonetic: c.phonetic,
          translation: c.translation,
          definition: c.definition,
          example: c.example,
          notes: c.notes,
          tier: c.tier,
          card_type: persona === "luxury" ? "market" : "vocab",
          images: images.map((url, position) => ({ url, caption: c.term, position })) as any,
        });
      }
      sfx.pencil();
      generation.clear();
      nav(`/deck/${deck.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("create.error.materialize"));
    } finally {
      setMaterializing(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="mx-auto max-w-4xl space-y-2 text-center sm:text-left">
        <p className="text-base leading-relaxed text-sepia/80 sm:font-hand sm:text-xl">
          {t("create.lead")}
        </p>
        <h1 className="font-marker text-4xl leading-none sm:text-5xl">{t("create.title")}</h1>
      </header>

      <section className="brutal-card space-y-4 p-5">
        <div className="grid gap-3 md:grid-cols-3">
          {personas.map((p) => (
            <button
              key={p.value}
              onClick={() => {
                setPersona(p.value);
                sfx.tap();
              }}
              className={`border-2 border-ink p-4 text-left shadow-brutalXs transition-all ${
                persona === p.value
                  ? "bg-ink text-paper"
                  : "bg-paper text-ink hover:-translate-y-0.5 hover:shadow-brutalSm"
              }`}
              style={persona !== p.value ? { background: `${p.color}33` } : undefined}
            >
              <div className="font-marker text-xl">{t(`persona.${p.value}.full`)}</div>
              <div className="mt-1 font-hand text-base opacity-90">{t(`persona.${p.value}.hint`)}</div>
            </button>
          ))}
        </div>

        <div>
          <label className="label-sm">{t("create.prompt")}</label>
          <textarea
            rows={3}
            className="ink-field mt-1"
            placeholder={
              persona === "luxury"
                ? t("create.prompt.luxury")
                : persona === "survival"
                  ? t("create.prompt.survival")
                  : t("create.prompt.hobby")
            }
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="label-sm">
            {t("create.count")}
            <input
              type="number"
              min={3}
              max={30}
              className="ink-field mt-1 w-24 font-mono"
              value={count}
              onChange={(e) => setCount(Math.max(3, Math.min(30, Number(e.target.value) || 10)))}
            />
          </label>
          <button
            onClick={generate}
            disabled={loading}
            className="btn-brutal-accent"
          >
            <Wand2 size={16} /> {loading ? t("create.sketching") : t("create.sketch")}
          </button>
          {generation.status === "running" && (
            <button type="button" onClick={generation.cancel} className="btn-brutal">
              <Square size={13} /> {t("create.progress.stop")}
            </button>
          )}
          {(error || generation.error) && (
            <span className="text-sm text-accentDeep">{error || generation.error}</span>
          )}
        </div>
      </section>

      {(generation.status === "running" || generation.status === "cancelled") && !result && (
        <GenerationProgressPanel
          status={generation.status}
          progress={generation.progress}
          targetCards={generation.params?.count ?? count}
          onCancel={generation.cancel}
        />
      )}

      {result && (
        <section className="brutal-card space-y-4 p-5">
          {result.cover_image && (
            <div
              className="h-28 overflow-hidden border-2 border-ink bg-paperDark"
              style={{ background: `url(${result.cover_image}) center/cover` }}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="chip">{t("create.draft")}</span>
              <h2 className="mt-1 font-marker text-3xl">{result.title}</h2>
              {result.subtitle && (
                <p className="font-hand text-lg text-sepia/80">{result.subtitle}</p>
              )}
            </div>
            <button onClick={materialize} className="btn-brutal-dark" disabled={loading}>
              <Sparkles size={16} /> {t("create.pin")}
            </button>
          </div>

          <ol className="grid gap-3 md:grid-cols-2">
            {result.cards.map((c, i) => (
              <li
                key={i}
                className="border-2 border-ink bg-paper/60 shadow-brutalXs overflow-hidden"
              >
                {((c.images && c.images.length > 0) || c.image_url) && (
                  <div className="grid h-40 grid-cols-2 gap-1 border-b-2 border-ink bg-paperDark/60 p-1">
                    {Array.from(new Set([...(c.images ?? []), c.image_url].filter(Boolean))).slice(0, 4).map((url, imageIndex) => (
                      <img
                        key={`${url}-${imageIndex}`}
                        src={url}
                        alt={c.term}
                        loading="lazy"
                        className="h-full min-h-0 w-full object-cover"
                      />
                    ))}
                  </div>
                )}
                <div className="p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="font-marker text-lg">{c.term}</span>
                    {c.tier && (
                      <span className="chip">{t("study.tier", { tier: c.tier })}</span>
                    )}
                  </div>
                  {c.translation && (
                    <p className="font-hand text-base text-ink/80">{c.translation}</p>
                  )}
                  {c.definition && <p className="mt-1 text-sm">{c.definition}</p>}
                  {c.example && (
                    <p className="mt-1 border-l-2 border-ink/60 pl-2 text-sm italic text-sepia">
                      {c.example}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function GenerationProgressPanel({
  status,
  progress,
  targetCards,
  onCancel,
}: {
  status: "running" | "cancelled";
  progress: { phase: AIGenPhase; percent: number; estimatedCards: number; elapsedMs: number };
  targetCards: number;
  onCancel: () => void;
}) {
  const t = useT();
  const currentIndex = Math.max(0, progressPhases.indexOf(progress.phase));
  const percent = status === "cancelled" ? progress.percent : Math.max(5, Math.min(100, progress.percent));
  const slow = status === "running" && progress.elapsedMs >= 90000;

  return (
    <section className="brutal-card overflow-hidden p-5" aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="chip">{t("create.draft")}</span>
          <h2 className="mt-1 font-marker text-2xl">
            {status === "cancelled" ? t("create.progress.cancelled") : t("create.progress.title")}
          </h2>
          <p className="mt-1 font-hand text-lg leading-tight text-sepia/80">
            {status === "cancelled" ? t("create.progress.cancelled.copy") : t("create.progress.persist")}
          </p>
        </div>
        {status === "running" && (
          <button type="button" onClick={onCancel} className="btn-brutal border-accent text-accentDeep">
            <Square size={13} /> {t("create.progress.stop")}
          </button>
        )}
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-widest text-sepia">
          <span>{t(`create.progress.phase.${progress.phase}`)}</span>
          <span>{percent}%</span>
        </div>
        <div className="mt-1 h-3 border-2 border-ink bg-paperDark">
          <div className={`h-full transition-all ${status === "cancelled" ? "bg-accent" : "bg-moss"}`} style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <div className="border-2 border-ink bg-paper/70 p-3 shadow-brutalXs">
          <div className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-sepia">
            <Clock size={12} /> {t("create.progress.elapsed")}
          </div>
          <p className="mt-1 font-marker text-2xl">{formatElapsed(progress.elapsedMs)}</p>
        </div>
        <div className="border-2 border-ink bg-paper/70 p-3 shadow-brutalXs">
          <div className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-sepia">
            <ListChecks size={12} /> {t("create.progress.cards")}
          </div>
          <p className="mt-1 font-marker text-2xl">
            {Math.min(progress.estimatedCards, targetCards)}/{targetCards}
          </p>
        </div>
        <div className="border-2 border-ink bg-paper/70 p-3 shadow-brutalXs">
          <div className="text-[10px] uppercase tracking-widest text-sepia">{t("create.progress.current")}</div>
          <p className="mt-1 text-sm font-semibold text-ink">{t(`create.progress.detail.${progress.phase}`)}</p>
        </div>
      </div>

      {slow && (
        <p className="mt-4 text-sm text-sepia/80">{t("create.progress.slow")}</p>
      )}

      <div className="mt-4 grid gap-2 md:grid-cols-5">
        {progressPhases.map((phase, index) => {
          const active = phase === progress.phase;
          const done = index < currentIndex || progress.phase === "complete";
          return (
            <div
              key={phase}
              className={`border-2 p-2 shadow-brutalXs ${
                active
                  ? "border-accent bg-accent/15"
                  : done
                    ? "border-ink bg-moss/15"
                    : "border-ink bg-paper/60"
              }`}
            >
              <p className="font-marker text-lg leading-none">{index + 1}</p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wider">{t(`create.progress.phase.${phase}`)}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
