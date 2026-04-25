import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Wand2, X } from "lucide-react";
import { DeckCover } from "../components/DeckCover";
import { ProgressDashboard } from "../components/ProgressDashboard";
import { api } from "../lib/api";
import type { Deck, Persona } from "../lib/types";
import { useAuth } from "../store/auth";
import { sfx } from "../lib/audio";
import { useT } from "../lib/i18n";

const PERSONA_COLORS: Record<Persona, string> = {
  luxury: "#d9b382",
  survival: "#7e9474",
  hobby: "#97769a",
};

const rotations = [-2, 3, -1.5, 1, -3, 2, -0.5, 2.5, -2.2, 0.8];

export function Home() {
  const t = useT();
  const nav = useNavigate();
  const { user } = useAuth();
  const [decks, setDecks] = useState<Deck[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [newPersona, setNewPersona] = useState<Persona>("luxury");
  const [newColor, setNewColor] = useState("#d9b382");
  const [newCoverImage, setNewCoverImage] = useState("");
  const [creating, setCreating] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  const openModal = useCallback(() => {
    setNewTitle("");
    setNewSubtitle("");
    setNewPersona("luxury");
    setNewColor("#d9b382");
    setNewCoverImage("");
    setShowModal(true);
    sfx.tap();
    setTimeout(() => titleRef.current?.focus(), 80);
  }, []);

  const createDeck = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const d = await api.createDeck({
        title: newTitle.trim(),
        subtitle: newSubtitle.trim(),
        persona: newPersona,
        cover_color: newColor,
        cover_image: newCoverImage.trim(),
      });
      setDecks((prev) => [d, ...(prev ?? [])]);
      setShowModal(false);
      sfx.pencil();
      nav(`/deck/${d.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create deck");
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const rows = await api.listDecks();
        if (alive) setDecks(rows);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "Could not load decks");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-hand text-lg leading-tight text-sepia/80 sm:text-xl">
            {user?.display_name
              ? t("home.greeting.name", { name: user.display_name })
              : t("home.greeting.anon")}{" "}
            {t("home.greeting.tail")}
          </p>
          <h1 className="font-marker text-4xl tracking-tight sm:text-5xl">{t("home.desk")}</h1>
        </div>
        <div className="grid w-full grid-cols-1 gap-2 sm:w-auto sm:grid-cols-2">
          <Link to="/create" className="btn-brutal-accent py-3 sm:py-2">
            <Wand2 size={16} /> {t("home.cta.sketch")}
          </Link>
          <button className="btn-brutal py-3 sm:py-2" onClick={openModal}>
            <Plus size={16} /> {t("home.cta.blank")}
          </button>
        </div>
      </header>

      {error && (
        <div className="border-2 border-accent bg-accent/10 p-3 text-sm text-accentDeep">
          {error}
        </div>
      )}

      <ProgressDashboard />

      {decks && decks.length === 0 && (
        <div className="brutal-card grid gap-4 p-8 text-center">
          <h2 className="font-marker text-3xl">{t("home.empty.title")}</h2>
          <p className="font-hand text-xl text-sepia/80">{t("home.empty.copy")}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/create" className="btn-brutal-accent">
              <Wand2 size={16} /> {t("home.empty.cta")}
            </Link>
          </div>
        </div>
      )}

      {decks && decks.length > 0 && (
        <section className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {decks.map((d, i) => (
            <DeckCover key={d.id} deck={d} rotate={rotations[i % rotations.length]} />
          ))}
        </section>
      )}

      {!decks && !error && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="brutal-card h-56 animate-pulse bg-paperDark" />
          ))}
        </div>
      )}

      {/* New Deck Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-ink/50 px-4 backdrop-blur-sm"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-lg border-2 border-ink bg-paper p-6 shadow-brutalSm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-marker text-2xl">{t("home.newDeck.modalTitle")}</h2>
              <button
                onClick={() => setShowModal(false)}
                className="grid h-7 w-7 place-items-center text-sepia hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="label-sm">
                {t("home.newDeck.title")}
                <input
                  ref={titleRef}
                  className="ink-field mt-1"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && createDeck()}
                  placeholder={t("home.newDeck.titlePlaceholder")}
                />
              </label>

              <label className="label-sm">
                {t("home.newDeck.subtitle")}
                <input
                  className="ink-field mt-1"
                  value={newSubtitle}
                  onChange={(e) => setNewSubtitle(e.target.value)}
                  placeholder={t("home.newDeck.subtitlePlaceholder")}
                />
              </label>

              <div>
                <span className="label-sm">{t("deck.fields.persona")}</span>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  {(["luxury", "survival", "hobby"] as Persona[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => {
                        setNewPersona(p);
                        setNewColor(PERSONA_COLORS[p]);
                        sfx.tap();
                      }}
                      className={`border-2 border-ink px-3 py-2 text-sm font-semibold transition-all ${
                        newPersona === p
                          ? "bg-ink text-paper shadow-brutalXs"
                          : "bg-paper text-ink hover:bg-paperDark"
                      }`}
                      style={newPersona !== p ? { background: `${PERSONA_COLORS[p]}33` } : undefined}
                    >
                      {t(`persona.${p}`)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="label-sm">
                {t("deck.fields.coverColor")}
                <input
                  type="color"
                  className="ink-field mt-1 h-[42px] w-full p-1"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                />
              </label>

              <label className="label-sm">
                {t("deck.fields.coverImage")}
                <div className="mt-1 flex gap-2">
                  <input
                    className="ink-field"
                    value={newCoverImage}
                    onChange={(e) => setNewCoverImage(e.target.value)}
                    placeholder={t("deck.cover.urlPlaceholder")}
                  />
                  {newCoverImage && (
                    <button
                      type="button"
                      className="btn-brutal shrink-0 text-xs text-accentDeep"
                      onClick={() => setNewCoverImage("")}
                    >
                      <X size={12} /> {t("common.remove")}
                    </button>
                  )}
                </div>
              </label>

              {/* Cover preview */}
              <div
                className="h-16 w-full border-2 border-ink"
                style={{
                  background: newCoverImage
                    ? `url(${newCoverImage}) center/cover`
                    : `linear-gradient(135deg, ${newColor}, #1a140e 180%)`,
                }}
              />

              <div className="flex justify-end gap-2 pt-2">
                <button className="btn-brutal" onClick={() => setShowModal(false)}>
                  {t("home.newDeck.cancel")}
                </button>
                <button
                  className="btn-brutal-dark"
                  onClick={createDeck}
                  disabled={!newTitle.trim() || creating}
                >
                  <Plus size={14} /> {creating ? "..." : t("home.newDeck.create")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
