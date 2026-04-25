import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Download, Image as ImageIcon, Plus, Search, Send, Share2, Trash2, X } from "lucide-react";
import { api } from "../lib/api";
import type { Card, DeckFull, ImageSearchItem, Persona } from "../lib/types";
import { useAuth } from "../store/auth";
import { CardEditor } from "../components/CardEditor";
import { cacheDeck, prefetchImages, readCachedDeck } from "../lib/offline";
import { sfx } from "../lib/audio";
import { useT } from "../lib/i18n";

export function DeckPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const deckId = Number(id);
  const nav = useNavigate();
  const { user } = useAuth();

  const [deck, setDeck] = useState<DeckFull | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [coverQuery, setCoverQuery] = useState("");
  const [coverSearching, setCoverSearching] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [coverResults, setCoverResults] = useState<ImageSearchItem[]>([]);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const isOwner = user && deck && user.id === deck.owner_id;

  useEffect(() => {
    if (!deckId) return;
    let alive = true;
    (async () => {
      try {
        const d = await api.getDeck(deckId);
        if (!alive) return;
        setDeck(d);
        await cacheDeck(d);
        void prefetchImages(d.cards.flatMap((c) => c.images.map((im) => im.url)));
      } catch (e) {
        const cached = await readCachedDeck(deckId);
        if (cached && alive) {
          setDeck(cached);
        } else if (alive) {
          setError(e instanceof Error ? e.message : "Could not load deck");
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [deckId]);

  if (error) {
    return (
      <div className="brutal-card p-6">
        <p className="font-marker text-2xl">{t("deck.notFound.title")}</p>
        <p className="mt-1 font-hand text-lg text-sepia/80">{error}</p>
        <Link to="/" className="btn-brutal mt-4 inline-flex">
          <ArrowLeft size={14} /> {t("deck.error.backToDesk")}
        </Link>
      </div>
    );
  }

  if (!deck) {
    return <div className="brutal-card h-64 animate-pulse bg-paperDark" />;
  }

  const patchDeck = async (payload: Partial<DeckFull>) => {
    if (!deck) return;
    const next = { ...deck, ...payload };
    setDeck(next);
    try {
      await api.updateDeck(deck.id, payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    }
  };

  const addCard = async () => {
    if (!deck) return;
    const c = await api.createCard(deck.id, {
      card_type: "vocab",
      term: "",
      images: [],
    } as Partial<Card>);
    setDeck({ ...deck, cards: [...deck.cards, c] });
    sfx.pencil();
  };

  const updateCard = (updated: Card) => {
    if (!deck) return;
    setDeck({ ...deck, cards: deck.cards.map((c) => (c.id === updated.id ? updated : c)) });
  };

  const removeCard = async (cardId: number) => {
    if (!deck) return;
    if (!confirm(t("deck.confirmDeleteCard"))) return;
    await api.deleteCard(deck.id, cardId);
    setDeck({ ...deck, cards: deck.cards.filter((c) => c.id !== cardId) });
  };

  const removeDeck = async () => {
    if (!deck) return;
    if (!confirm(t("deck.confirmDelete", { title: deck.title }))) return;
    await api.deleteDeck(deck.id);
    nav("/");
  };

  const togglePublish = async () => {
    await patchDeck({ is_public: !deck.is_public });
  };

  const uploadCoverImage = async (file: File) => {
    setCoverUploading(true);
    try {
      const { url } = await api.uploadImage(file);
      await patchDeck({ cover_image: url });
      sfx.pencil();
    } finally {
      setCoverUploading(false);
      if (coverFileRef.current) coverFileRef.current.value = "";
    }
  };

  const searchCoverImages = async () => {
    const q = (coverQuery || [deck.title, deck.subtitle, deck.description].filter(Boolean).join(" ")).trim();
    if (!q) return;
    setCoverQuery(q);
    setCoverSearching(true);
    try {
      const res = await api.searchImages(q, 12);
      setCoverResults(res.results);
    } finally {
      setCoverSearching(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="btn-brutal text-xs">
          <ArrowLeft size={14} /> {t("deck.back")}
        </Link>
        <div className="flex flex-wrap gap-2">
          <Link to={`/study/${deck.id}`} className="btn-brutal-dark">
            <BookOpen size={14} /> {t("deck.study")}
          </Link>
          {isOwner && (
            <>
              <button className="btn-brutal" onClick={togglePublish}>
                {deck.is_public ? <Download size={14} /> : <Send size={14} />}
                {deck.is_public ? t("deck.unpublish") : t("deck.publish")}
              </button>
              <button className="btn-brutal text-accentDeep" onClick={removeDeck}>
                <Trash2 size={14} /> {t("deck.delete")}
              </button>
            </>
          )}
          {deck.is_public && !isOwner && user && (
            <button
              className="btn-brutal-accent"
              onClick={async () => {
                const r = await api.clone(deck.id);
                nav(`/deck/${r.deck_id}`);
              }}
            >
              <Share2 size={14} /> {t("deck.cloneToMyDesk")}
            </button>
          )}
        </div>
      </div>

      <div className="brutal-card relative overflow-hidden">
        <span
          className="tape-strip"
          style={{
            top: "-10px",
            left: "38%",
            width: "24%",
            height: "16px",
            transform: "rotate(-2deg)",
          }}
        />
        <div
          className="relative h-28 w-full"
          style={{
            background: deck.cover_image
              ? `url(${deck.cover_image}) center/cover`
              : `linear-gradient(135deg, ${deck.cover_color}, #1a140e 180%)`,
          }}
        >
          <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,rgba(26,20,14,0.08)_0_6px,transparent_6px_12px)] mix-blend-multiply" />
        </div>
        <div className="space-y-3 p-5">
          {isOwner ? (
            <>
              <input
                className="ink-field font-marker text-2xl"
                value={deck.title}
                onChange={(e) => setDeck({ ...deck, title: e.target.value })}
                onBlur={(e) => patchDeck({ title: e.target.value })}
              />
              <input
                className="ink-field font-hand text-lg"
                value={deck.subtitle}
                onChange={(e) => setDeck({ ...deck, subtitle: e.target.value })}
                onBlur={(e) => patchDeck({ subtitle: e.target.value })}
                placeholder={t("deck.fields.subtitle.placeholder")}
              />
              <textarea
                className="ink-field"
                rows={2}
                value={deck.description}
                onChange={(e) => setDeck({ ...deck, description: e.target.value })}
                onBlur={(e) => patchDeck({ description: e.target.value })}
                placeholder={t("deck.fields.description.placeholder")}
              />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <label className="label-sm">
                  {t("deck.fields.persona")}
                  <select
                    className="ink-field mt-1"
                    value={deck.persona}
                    onChange={(e) => patchDeck({ persona: e.target.value as Persona })}
                  >
                    <option value="luxury">{t("persona.luxury")}</option>
                    <option value="survival">{t("persona.survival")}</option>
                    <option value="hobby">{t("persona.hobby")}</option>
                  </select>
                </label>
                <label className="label-sm">
                  {t("deck.fields.coverColor")}
                  <input
                    type="color"
                    className="ink-field mt-1 h-[42px] p-1"
                    value={deck.cover_color || "#d9b382"}
                    onChange={(e) => patchDeck({ cover_color: e.target.value })}
                  />
                </label>
                <label className="label-sm sm:col-span-3">
                  {t("deck.fields.coverImage")}
                  <div className="mt-1 flex gap-2">
                    <input
                      className="ink-field"
                      value={deck.cover_image}
                      onChange={(e) => setDeck({ ...deck, cover_image: e.target.value })}
                      onBlur={(e) => patchDeck({ cover_image: e.target.value })}
                      placeholder={t("deck.cover.urlPlaceholder")}
                    />
                    {deck.cover_image && (
                      <button
                        type="button"
                        className="btn-brutal shrink-0 text-xs text-accentDeep"
                        onClick={() => patchDeck({ cover_image: "" })}
                      >
                        <X size={12} /> {t("common.remove")}
                      </button>
                    )}
                  </div>
                </label>
                {deck.is_public && (
                  <label className="label-sm">
                    {t("deck.fields.publishTagline")}
                    <input
                      className="ink-field mt-1"
                      value={deck.publish_tagline}
                      onChange={(e) => setDeck({ ...deck, publish_tagline: e.target.value })}
                      onBlur={(e) => patchDeck({ publish_tagline: e.target.value })}
                      placeholder={t("deck.fields.publishTagline.placeholder")}
                    />
                  </label>
                )}
              </div>
              <div className="border-2 border-ink/40 bg-paper/50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="label-sm">{t("deck.cover.search")}</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="btn-brutal text-xs"
                      onClick={() => coverFileRef.current?.click()}
                      disabled={coverUploading}
                    >
                      <ImageIcon size={12} /> {coverUploading ? "…" : t("common.uploadImage")}
                    </button>
                    <input
                      ref={coverFileRef}
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => e.target.files?.[0] && uploadCoverImage(e.target.files[0])}
                    />
                  </div>
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    className="ink-field"
                    value={coverQuery}
                    onChange={(e) => setCoverQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void searchCoverImages();
                    }}
                    placeholder={t("deck.cover.searchPlaceholder")}
                  />
                  <button
                    type="button"
                    className="btn-brutal shrink-0 text-xs"
                    onClick={searchCoverImages}
                    disabled={coverSearching}
                  >
                    <Search size={12} /> {coverSearching ? "…" : t("common.find")}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-sepia/70">{t("deck.cover.searchHelp")}</p>
                {coverResults.length > 0 && (
                  <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {coverResults.map((im) => (
                      <button
                        key={im.id}
                        type="button"
                        onClick={() => {
                          void patchDeck({ cover_image: im.url });
                          sfx.tap();
                        }}
                        className="group relative aspect-video overflow-hidden border-2 border-ink/50 bg-paperDark"
                        title={`${im.provider}${im.author ? ` · ${im.author}` : ""}`}
                      >
                        <img
                          src={im.thumb_url || im.url}
                          alt={im.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-ink/75 px-1 py-0.5 text-[9px] uppercase tracking-widest text-paper">
                          {im.provider}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <h1 className="font-marker text-3xl">{deck.title}</h1>
              <p className="font-hand text-xl text-sepia/80">{deck.subtitle}</p>
              <p>{deck.description}</p>
              <p className="text-sm text-sepia">
                {t("deck.curatedBy")} <span className="font-semibold">{deck.owner_display}</span> ·{" "}
                {t("exchange.cards", { n: deck.card_count })}
              </p>
            </>
          )}
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-marker text-3xl">{t("deck.cards")}</h2>
          {isOwner && (
            <button className="btn-brutal" onClick={addCard}>
              <Plus size={14} /> {t("deck.addCard")}
            </button>
          )}
        </div>

        {isOwner ? (
          <div className="space-y-4">
            {deck.cards.map((c) => (
              <CardEditor
                key={c.id}
                deckId={deck.id}
                card={c}
                onUpdated={updateCard}
                onDelete={() => removeCard(c.id)}
              />
            ))}
            {deck.cards.length === 0 && (
              <div className="brutal-card p-6 text-center font-hand text-lg text-sepia/80">
                {t("deck.empty")}
              </div>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {deck.cards.map((c) => (
              <article key={c.id} className="brutal-card overflow-hidden">
                {c.images?.[0] && (
                  <img
                    src={c.images[0].url}
                    alt={c.term}
                    loading="lazy"
                    className="h-40 w-full object-cover border-b-2 border-ink"
                  />
                )}
                <div className="p-4">
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-marker text-xl">{c.term}</h3>
                    {c.phonetic && (
                      <span className="font-mono text-xs text-sepia">{c.phonetic}</span>
                    )}
                  </div>
                  {c.translation && (
                    <p className="font-hand text-lg text-ink/80">{c.translation}</p>
                  )}
                  {c.definition && <p className="mt-2 text-sm">{c.definition}</p>}
                  {c.example && (
                    <p className="mt-2 border-l-2 border-ink pl-2 text-sm italic text-sepia/90">
                      {c.example}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
