import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Play, Search, Trash2, Volume2, X } from "lucide-react";
import type { Card, CardImage, ImageSearchItem } from "../lib/types";
import { api } from "../lib/api";
import { speak, sfx } from "../lib/audio";
import { useT } from "../lib/i18n";

interface CardEditorProps {
  deckId: number;
  card: Card;
  onUpdated: (card: Card) => void;
  onDelete: () => void;
}

export function CardEditor({ deckId, card, onUpdated, onDelete }: CardEditorProps) {
  const t = useT();
  const [local, setLocal] = useState<Card>(card);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageQuery, setImageQuery] = useState("");
  const [imageSearching, setImageSearching] = useState(false);
  const [imageResults, setImageResults] = useState<ImageSearchItem[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLocal(card);
  }, [card]);

  const patch = (payload: Partial<Card>) => setLocal((prev) => ({ ...prev, ...payload }));

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api.updateCard(deckId, card.id, {
        ...local,
        images: local.images.map((im, i) => ({ ...im, position: i })),
      } as Partial<Card>);
      onUpdated(updated);
      sfx.pencil();
    } finally {
      setSaving(false);
    }
  };

  const addImages = async (files: FileList) => {
    const arr = Array.from(files).slice(0, 4 - local.images.length);
    if (!arr.length) return;
    setUploading(true);
    try {
      const uploaded: CardImage[] = [];
      for (const f of arr) {
        const { url } = await api.uploadImage(f);
        uploaded.push({
          id: Date.now() + Math.random(),
          url,
          caption: "",
          position: local.images.length + uploaded.length,
        });
      }
      patch({ images: [...local.images, ...uploaded] });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removeImage = (idx: number) => {
    patch({ images: local.images.filter((_, i) => i !== idx) });
  };

  const searchOnlineImages = async () => {
    const q = (imageQuery || local.term).trim();
    if (!q) return;
    setImageQuery(q);
    setImageSearching(true);
    try {
      const res = await api.searchImages(q, 8);
      setImageResults(res.results);
    } finally {
      setImageSearching(false);
    }
  };

  const addOnlineImage = (item: ImageSearchItem) => {
    if (local.images.length >= 4) return;
    const captionBits = [item.title || local.term, item.provider, item.author].filter(Boolean);
    patch({
      images: [
        ...local.images,
        {
          id: Date.now() + Math.random(),
          url: item.url,
          caption: captionBits.join(" · "),
          position: local.images.length,
        },
      ],
    });
    sfx.tap();
  };

  const uploadAudio = async (file: File) => {
    setUploading(true);
    try {
      const { url } = await api.uploadAudio(file);
      patch({ audio_url: url });
    } finally {
      setUploading(false);
      if (audioRef.current) audioRef.current.value = "";
    }
  };

  return (
    <div className="brutal-card relative p-5">
      <span
        className="tape-strip"
        style={{
          top: "-9px",
          left: "42%",
          width: "16%",
          height: "14px",
          transform: `rotate(${(card.id % 5) - 2}deg)`,
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="chip">{t(`card.type.${local.card_type}`)}</span>
          <select
            className="ink-field max-w-[140px] py-1 text-xs uppercase tracking-widest"
            value={local.card_type}
            onChange={(e) => patch({ card_type: e.target.value as Card["card_type"] })}
          >
            <option value="vocab">{t("card.type.vocab")}</option>
            <option value="market">{t("card.type.market")}</option>
            <option value="scenario">{t("card.type.scenario")}</option>
          </select>
        </div>
        <button onClick={onDelete} className="text-sm text-accentDeep hover:underline">
          <Trash2 size={14} className="inline" /> {t("common.remove")}
        </button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-3">
          <div>
            <label className="label-sm">{t("card.field.term")}</label>
            <div className="mt-1 flex gap-2">
              <input
                className="ink-field"
                value={local.term}
                onChange={(e) => patch({ term: e.target.value })}
                placeholder={t("card.field.term.placeholder")}
              />
              <button
                type="button"
                onClick={() => speak(local.term)}
                className="btn-brutal shrink-0"
                aria-label="Pronounce"
              >
                <Volume2 size={14} />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-sm">{t("card.field.phonetic")}</label>
              <input
                className="ink-field mt-1 font-mono"
                value={local.phonetic}
                onChange={(e) => patch({ phonetic: e.target.value })}
                placeholder={t("card.field.phonetic.placeholder")}
              />
            </div>
            <div>
              <label className="label-sm">{t("card.field.translation")}</label>
              <input
                className="ink-field mt-1"
                value={local.translation}
                onChange={(e) => patch({ translation: e.target.value })}
                placeholder={t("card.field.translation.placeholder")}
              />
            </div>
          </div>
          <div>
            <label className="label-sm">{t("card.field.definition")}</label>
            <textarea
              className="ink-field mt-1"
              rows={2}
              value={local.definition}
              onChange={(e) => patch({ definition: e.target.value })}
              placeholder={t("card.field.definition.placeholder")}
            />
          </div>
          <div>
            <label className="label-sm">{t("card.field.example")}</label>
            <textarea
              className="ink-field mt-1"
              rows={2}
              value={local.example}
              onChange={(e) => patch({ example: e.target.value })}
              placeholder={t("card.field.example.placeholder")}
            />
          </div>
          <div>
            <label className="label-sm">{t("card.field.notes")}</label>
            <input
              className="ink-field mt-1"
              value={local.notes}
              onChange={(e) => patch({ notes: e.target.value })}
              placeholder={t("card.field.notes.placeholder")}
            />
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between">
              <label className="label-sm">{t("card.photos.title")}</label>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="text-xs font-semibold uppercase tracking-widest underline underline-offset-4"
                disabled={local.images.length >= 4 || uploading}
              >
                {uploading ? "…" : t("common.addPlus")}
              </button>
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                accept="image/*"
                multiple
                onChange={(e) => e.target.files && addImages(e.target.files)}
              />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {local.images.map((im, i) => (
                <div key={i} className="relative aspect-[4/5] bg-paperDark ring-1 ring-ink/30">
                  <img
                    src={im.url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute right-1 top-1 grid h-6 w-6 place-items-center border-2 border-ink bg-paper shadow-brutalXs"
                    aria-label="remove"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              {Array.from({ length: Math.max(0, 4 - local.images.length) }).map((_, i) => (
                <button
                  type="button"
                  key={`slot-${i}`}
                  onClick={() => fileRef.current?.click()}
                  className="grid aspect-[4/5] place-items-center border-2 border-dashed border-ink/40 bg-paperDark/40 text-sepia/60"
                >
                  <ImageIcon size={18} />
                </button>
              ))}
            </div>
            <div className="mt-3 border-2 border-ink/40 bg-paper/50 p-2">
              <label className="label-sm">{t("card.imageSearch.title")}</label>
              <div className="mt-1 flex gap-2">
                <input
                  className="ink-field"
                  value={imageQuery}
                  placeholder={t("card.imageSearch.placeholder")}
                  onChange={(e) => setImageQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void searchOnlineImages();
                  }}
                />
                <button
                  type="button"
                  className="btn-brutal shrink-0 text-xs"
                  onClick={searchOnlineImages}
                  disabled={imageSearching}
                >
                  <Search size={12} /> {imageSearching ? "…" : t("common.find")}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-sepia/70">{t("card.imageSearch.help")}</p>
              {imageResults.length > 0 && (
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {imageResults.map((im) => (
                    <button
                      key={im.id}
                      type="button"
                      onClick={() => addOnlineImage(im)}
                      disabled={local.images.length >= 4}
                      className="group relative aspect-square overflow-hidden border-2 border-ink/50 bg-paperDark disabled:opacity-50"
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
          </div>

          <div>
            <label className="label-sm">{t("card.audio.title")}</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                ref={audioRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && uploadAudio(e.target.files[0])}
              />
              <button
                type="button"
                onClick={() => audioRef.current?.click()}
                className="btn-brutal text-xs"
              >
                {t("common.upload")}
              </button>
              {local.audio_url && (
                <button
                  type="button"
                  onClick={() => new Audio(local.audio_url).play().catch(() => speak(local.term))}
                  className="btn-brutal text-xs"
                >
                  <Play size={12} /> {t("common.play")}
                </button>
              )}
              {local.audio_url && (
                <button
                  type="button"
                  onClick={() => patch({ audio_url: "" })}
                  className="text-xs text-accentDeep underline"
                >
                  {t("common.remove")}
                </button>
              )}
            </div>
            <p className="mt-1 text-[11px] text-sepia/70">{t("card.audio.help")}</p>
          </div>

          {local.card_type === "market" && (
            <div className="space-y-2 border-2 border-ink/60 bg-paper/50 p-3">
              <p className="label-sm">{t("card.market.title")}</p>
              <div className="grid grid-cols-3 gap-2">
                {(["price_our", "price_boutique", "price_competitor"] as const).map((k) => (
                  <label key={k} className="text-[11px] font-semibold uppercase tracking-widest">
                    {k === "price_our"
                      ? t("card.market.our")
                      : k === "price_boutique"
                        ? t("card.market.boutique")
                        : t("card.market.competitor")}
                    <input
                      className="ink-field mt-1 font-mono"
                      type="number"
                      step="0.01"
                      value={local[k] ?? ""}
                      onChange={(e) =>
                        patch({ [k]: e.target.value ? Number(e.target.value) : null } as Partial<Card>)
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] font-semibold uppercase tracking-widest">
                  {t("card.market.currency")}
                  <input
                    className="ink-field mt-1 font-mono"
                    value={local.currency}
                    onChange={(e) => patch({ currency: e.target.value })}
                  />
                </label>
                <label className="text-[11px] font-semibold uppercase tracking-widest">
                  {t("card.market.tier")}
                  <select
                    className="ink-field mt-1"
                    value={local.tier}
                    onChange={(e) => patch({ tier: e.target.value })}
                  >
                    <option value="">—</option>
                    {["S", "A", "B", "C"].map((tv) => (
                      <option key={tv}>{tv}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        <button onClick={save} className="btn-brutal-dark" disabled={saving}>
          {saving ? t("common.saving") : t("card.save")}
        </button>
      </div>
    </div>
  );
}
