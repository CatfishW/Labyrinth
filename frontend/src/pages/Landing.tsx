import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Polaroid } from "../components/Polaroid";
import { ArrowRight, Camera, Layers, Wand2, WifiOff, type LucideIcon } from "lucide-react";
import { useT } from "../lib/i18n";

export function Landing() {
  const t = useT();
  const feats: [string, string, LucideIcon][] = [
    [t("landing.feat.photosTitle"), t("landing.feat.photosCopy"), Camera],
    [t("landing.feat.intelTitle"), t("landing.feat.intelCopy"), Layers],
    [t("landing.feat.aiTitle"), t("landing.feat.aiCopy"), Wand2],
    [t("landing.feat.offlineTitle"), t("landing.feat.offlineCopy"), WifiOff],
  ];
  const personas: [string, string][] = [
    [t("landing.p1.title"), t("landing.p1.copy")],
    [t("landing.p2.title"), t("landing.p2.copy")],
    [t("landing.p3.title"), t("landing.p3.copy")],
  ];

  return (
    <div className="space-y-16">
      <section className="relative grid gap-10 overflow-hidden md:grid-cols-[1.1fr_0.9fr] md:items-center">
        <div className="space-y-6">
          <span className="chip">{t("landing.badge")}</span>
          <h1 className="font-marker text-4xl leading-[0.95] tracking-tight sm:text-6xl md:text-7xl">
            {t("landing.title1")} <br />
            {t("landing.title2")}{" "}
            <span className="inline-block -rotate-2 bg-ink px-2 text-paper">
              {t("landing.title3")}
            </span>{" "}
            {t("landing.title4")}
          </h1>
          <p className="max-w-xl font-hand text-xl leading-tight text-sepia sm:text-2xl">
            {t("landing.lead")}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/signup" className="btn-brutal-dark">
              {t("landing.cta.open")} <ArrowRight size={16} />
            </Link>
            <Link to="/exchange" className="btn-brutal">
              {t("landing.cta.browse")}
            </Link>
          </div>
          <ul className="grid max-w-xl gap-3 pt-4 text-sm sm:grid-cols-2">
            {feats.map(([title, copy, Icon]) => (
              <li key={title} className="brutal-card p-3 font-body">
                <div className="flex items-center gap-2 font-semibold">
                  <Icon size={14} strokeWidth={2.6} /> {title}
                </div>
                <p className="mt-1 text-ink/80">{copy}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto hidden h-[460px] w-full max-w-md place-items-center md:grid">
          <div className="relative">
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.6 }}
            >
              <Polaroid
                rotate={-8}
                tape="corners"
                size="md"
                placeholder={t("landing.polaroid.caviar")}
                caption={t("landing.polaroid.caviar")}
                className="absolute -left-24 -top-8"
              />
            </motion.div>
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.12 }}
            >
              <Polaroid
                rotate={4}
                tape="top"
                size="md"
                placeholder={t("landing.polaroid.ruthenium")}
                caption={t("landing.polaroid.ruthenium")}
              />
            </motion.div>
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.24 }}
            >
              <Polaroid
                rotate={-3}
                tape="none"
                size="sm"
                placeholder={t("landing.polaroid.baking")}
                caption={t("landing.polaroid.baking")}
                className="absolute -bottom-10 left-24"
              />
            </motion.div>
          </div>
        </div>
      </section>

      <section className="brutal-card p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="font-marker text-3xl">{t("landing.quietTitle")}</h2>
          <span className="chip">{t("landing.phase")}</span>
        </div>
        <div className="mt-4 grid gap-6 md:grid-cols-3">
          {personas.map(([title, copy]) => (
            <div key={title} className="border-2 border-ink bg-paper/60 p-4 shadow-brutalXs">
              <h3 className="font-marker text-xl">{title}</h3>
              <p className="mt-2 font-hand text-lg text-sepia/90">{copy}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
