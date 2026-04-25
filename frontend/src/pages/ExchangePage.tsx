import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Download, Layers, Search } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../store/auth";
import type { ExchangeItem, Persona } from "../lib/types";
import { useT } from "../lib/i18n";

const personaOptions: { value: "" | Persona; label: string }[] = [
  { value: "", label: "all personas" },
  { value: "luxury", label: "luxury resale" },
  { value: "survival", label: "survival expat" },
  { value: "hobby", label: "hobby / collector" },
];

export function ExchangePage() {
  const t = useT();
  const { user } = useAuth();
  const nav = useNavigate();
  const [items, setItems] = useState<ExchangeItem[] | null>(null);
  const [q, setQ] = useState("");
  const [persona, setPersona] = useState<"" | Persona>("");

  const load = async () => {
    const rows = await api.browse(q || undefined, persona || undefined);
    setItems(rows);
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persona]);

  return (
    <div className="space-y-8">
      <header className="max-w-4xl space-y-2">
        <p className="text-base leading-relaxed text-sepia/80 sm:font-hand sm:text-xl">
          {t("exchange.lead")}
        </p>
        <h1 className="font-marker text-4xl leading-none sm:text-5xl">{t("exchange.title")}</h1>
      </header>

      <section className="brutal-card flex flex-wrap items-end gap-3 p-4">
        <div className="flex-1 min-w-[220px]">
          <label className="label-sm">{t("exchange.search")}</label>
          <div className="mt-1 flex gap-2">
            <input
              className="ink-field"
              placeholder={t("exchange.search.placeholder")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void load();
              }}
            />
            <button className="btn-brutal-dark" onClick={load}>
              <Search size={14} /> {t("common.find")}
            </button>
          </div>
        </div>
        <div>
          <label className="label-sm">{t("exchange.persona")}</label>
          <select
            className="ink-field mt-1"
            value={persona}
            onChange={(e) => setPersona(e.target.value as "" | Persona)}
          >
            {personaOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.value ? t(`persona.${o.value}`) : t("exchange.persona.all")}
              </option>
            ))}
          </select>
        </div>
      </section>

      {!items && <div className="brutal-card h-40 animate-pulse bg-paperDark" />}

      {items && items.length === 0 && (
        <div className="brutal-card p-6 text-center font-hand text-xl text-sepia/80">
          {t("exchange.empty")}
        </div>
      )}

      {items && items.length > 0 && (
        <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it, i) => (
            <motion.article
              key={it.id}
              whileHover={{ y: -4, rotate: ((i % 3) - 1) * 0.5 }}
              className="brutal-card flex flex-col overflow-hidden"
            >
              <div
                className="h-28"
                style={{
                  background: it.cover_image
                    ? `url(${it.cover_image}) center/cover`
                    : `linear-gradient(135deg, ${it.cover_color}, #1a140e 180%)`,
                }}
              />
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div>
                  <h3 className="font-marker text-2xl leading-tight">{it.title}</h3>
                  {it.subtitle && (
                    <p className="font-hand text-lg text-sepia/80">{it.subtitle}</p>
                  )}
                </div>
                {it.publish_tagline && (
                  <p className="border-l-2 border-ink pl-2 text-sm italic">
                    {it.publish_tagline}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-sepia">
                  <span className="chip">
                    <Layers size={10} /> {t("exchange.cards", { n: it.card_count })}
                  </span>
                  <span className="chip">
                    <Download size={10} /> {it.downloads}
                  </span>
                  <span className="chip">{t("exchange.owner", { name: it.owner_display })}</span>
                </div>
                <div className="flex gap-2">
                  <Link to={`/deck/${it.id}`} className="btn-brutal text-xs">
                    {t("common.preview")}
                  </Link>
                  {user ? (
                    <button
                      className="btn-brutal-dark text-xs"
                      onClick={async () => {
                        const r = await api.clone(it.id);
                        nav(`/deck/${r.deck_id}`);
                      }}
                    >
                      <Download size={12} /> {t("common.clone")}
                    </button>
                  ) : (
                    <Link to="/login" className="btn-brutal-dark text-xs">
                      {t("exchange.signInToClone")}
                    </Link>
                  )}
                </div>
              </div>
            </motion.article>
          ))}
        </section>
      )}
    </div>
  );
}
