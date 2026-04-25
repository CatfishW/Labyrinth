import { motion } from "framer-motion";
import { useT } from "../lib/i18n";

export function DriftingThoughts() {
  const t = useT();
  const thoughts = [
    t("drift.1"),
    t("drift.2"),
    t("drift.3"),
    t("drift.4"),
    t("drift.5"),
    t("drift.6"),
  ];
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 hidden select-none overflow-hidden md:block"
    >
      {thoughts.map((line, i) => {
        const top = 12 + ((i * 13) % 70);
        const left = (i * 19) % 90;
        const delay = i * 1.1;
        const duration = 9 + ((i * 3) % 6);
        return (
          <motion.span
            key={line}
            className="absolute font-hand text-sepia/35"
            style={{ top: `${top}%`, left: `${left}%`, fontSize: i % 2 ? "1.3rem" : "1.7rem" }}
            animate={{ y: [0, -16, 0], rotate: [i % 2 ? 2 : -2, 0, i % 2 ? -2 : 2] }}
            transition={{ duration, delay, repeat: Infinity, ease: "easeInOut" }}
          >
            {line}
          </motion.span>
        );
      })}
    </div>
  );
}
