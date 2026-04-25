import { motion } from "framer-motion";
import type { Deck } from "../lib/types";
import { Link } from "react-router-dom";
import { sfx } from "../lib/audio";
import { Bookmark, Layers } from "lucide-react";
import { useT } from "../lib/i18n";

interface DeckCoverProps {
  deck: Deck;
  rotate?: number;
  to?: string;
}

export function DeckCover({ deck, rotate = 0, to }: DeckCoverProps) {
  const t = useT();
  const personaKey =
    deck.persona === "luxury" || deck.persona === "survival" || deck.persona === "hobby"
      ? `persona.${deck.persona}`
      : "";
  const personaLabel = personaKey ? t(personaKey) : deck.persona;
  const href = to ?? `/deck/${deck.id}`;
  return (
    <motion.div
      whileHover={{ rotate: rotate * 0.3, y: -4, scale: 1.02 }}
      transition={{ type: "spring", stiffness: 280, damping: 20 }}
      style={{ transform: `rotate(${rotate}deg)` }}
      className="relative"
    >
      <Link
        to={href}
        onClick={() => sfx.pageFlip()}
        className="block w-full select-none"
      >
        <span
          className="tape-strip"
          style={{
            top: "-10px",
            left: "32%",
            width: "36%",
            height: "16px",
            transform: "rotate(-2deg)",
          }}
        />
        <div className="relative overflow-hidden border-2 border-ink bg-polaroid shadow-brutalSm">
          <div
            className="relative h-40 w-full"
            style={{
              background: deck.cover_image
                ? `url(${deck.cover_image}) center/cover`
                : `linear-gradient(135deg, ${deck.cover_color}, #1a140e 180%)`,
            }}
          >
            <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,rgba(26,20,14,0.08)_0_6px,transparent_6px_12px)] mix-blend-multiply" />
            <div className="absolute left-3 top-3">
              <span className="chip bg-ink text-paper">
                <Bookmark size={10} strokeWidth={2.6} /> {personaLabel}
              </span>
            </div>
            <div className="absolute bottom-3 right-3">
              <span className="chip bg-paper">
                <Layers size={10} strokeWidth={2.6} /> {deck.card_count}
              </span>
            </div>
          </div>
          <div className="p-4">
            <h3 className="font-marker text-xl leading-tight text-ink">{deck.title}</h3>
            {deck.subtitle && (
              <p className="mt-1 line-clamp-2 font-hand text-lg text-sepia/80">
                {deck.subtitle}
              </p>
            )}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
