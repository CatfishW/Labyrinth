import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { BookOpen, Camera, Compass, Sparkles, TrendingUp } from "lucide-react";
import { useT } from "../lib/i18n";

const steps = [
  { icon: Sparkles, title: "guide.step1.title", body: "guide.step1.body" },
  { icon: Camera, title: "guide.step2.title", body: "guide.step2.body" },
  { icon: BookOpen, title: "guide.step3.title", body: "guide.step3.body" },
  { icon: TrendingUp, title: "guide.step4.title", body: "guide.step4.body" },
  { icon: Compass, title: "guide.step5.title", body: "guide.step5.body" },
];

export function Guide() {
  const t = useT();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="brutal-card overflow-hidden p-5 sm:p-7">
        <div className="grid gap-5 md:grid-cols-[1.2fr_0.8fr] md:items-center">
          <div>
            <span className="chip">{t("guide.badge")}</span>
            <h1 className="mt-3 font-marker text-4xl leading-none sm:text-5xl">
              {t("guide.title")}
            </h1>
            <p className="mt-3 max-w-2xl font-hand text-2xl leading-tight text-sepia/90">
              {t("guide.lead")}
            </p>
          </div>
          <div className="grid gap-2 border-2 border-ink bg-paperDark/60 p-4 shadow-brutalXs">
            <p className="label-sm">{t("guide.mobile.title")}</p>
            <p className="font-hand text-xl text-sepia/90">{t("guide.mobile.body")}</p>
          </div>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((step, i) => (
          <motion.article
            key={step.title}
            initial={{ opacity: 0, y: 12, rotate: i % 2 ? 0.6 : -0.6 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.32, delay: i * 0.04 }}
            className="brutal-card p-4"
          >
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center border-2 border-ink bg-ink text-paper shadow-brutalXs">
                <step.icon size={17} />
              </span>
              <span className="chip">{String(i + 1).padStart(2, "0")}</span>
            </div>
            <h2 className="mt-3 font-marker text-2xl">{t(step.title)}</h2>
            <p className="mt-2 font-hand text-xl leading-tight text-sepia/90">{t(step.body)}</p>
          </motion.article>
        ))}
      </section>

      <section className="brutal-card p-5">
        <div className="grid gap-4 md:grid-cols-[0.85fr_1.15fr] md:items-center">
          <div>
            <h2 className="font-marker text-3xl">{t("guide.quick.title")}</h2>
            <p className="mt-2 font-hand text-xl text-sepia/90">{t("guide.quick.body")}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row md:justify-end">
            <Link to="/create" className="btn-brutal-accent">
              <Sparkles size={16} /> {t("home.cta.sketch")}
            </Link>
            <Link to="/exchange" className="btn-brutal-dark">
              <Compass size={16} /> {t("landing.cta.browse")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
