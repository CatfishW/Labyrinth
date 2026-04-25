import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useT } from "../lib/i18n";
import { sfx } from "../lib/audio";

const STORAGE_KEY = "labyrinth.tutorial.done";

export function isTutorialDone(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTutorialDone(): void {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function resetTutorial(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export interface TutorialStep {
  target: string; // data-tour="..." selector
  titleKey: string;
  bodyKey: string;
  placement?: "bottom" | "top" | "left" | "right";
}

const STEPS: TutorialStep[] = [
  { target: "brand", titleKey: "tour.welcome.title", bodyKey: "tour.welcome.body", placement: "bottom" },
  { target: "nav-desk", titleKey: "tour.desk.title", bodyKey: "tour.desk.body", placement: "bottom" },
  { target: "nav-create", titleKey: "tour.create.title", bodyKey: "tour.create.body", placement: "bottom" },
  { target: "nav-exchange", titleKey: "tour.exchange.title", bodyKey: "tour.exchange.body", placement: "bottom" },
  { target: "nav-dictionary", titleKey: "tour.dictionary.title", bodyKey: "tour.dictionary.body", placement: "bottom" },
  { target: "lang-toggle", titleKey: "tour.lang.title", bodyKey: "tour.lang.body", placement: "bottom" },
  { target: "theme-toggle", titleKey: "tour.theme.title", bodyKey: "tour.theme.body", placement: "bottom" },
  { target: "main-content", titleKey: "tour.done.title", bodyKey: "tour.done.body", placement: "top" },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function getTargetRect(target: string): Rect | null {
  const el = document.querySelector(`[data-tour="${target}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

function tooltipPos(rect: Rect, placement: string, tipW: number, tipH: number) {
  const pad = 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isMobile = vw < 640;
  let top = 0;
  let left = 0;

  if (isMobile) {
    return {
      top: Math.max(8, vh - tipH - 16),
      left: Math.max(8, Math.min((vw - tipW) / 2, vw - tipW - 8)),
    };
  }

  switch (placement) {
    case "bottom":
      top = rect.top + rect.height + pad;
      left = rect.left + rect.width / 2 - tipW / 2;
      break;
    case "top":
      top = rect.top - tipH - pad;
      left = rect.left + rect.width / 2 - tipW / 2;
      break;
    case "left":
      top = rect.top + rect.height / 2 - tipH / 2;
      left = rect.left - tipW - pad;
      break;
    case "right":
      top = rect.top + rect.height / 2 - tipH / 2;
      left = rect.left + rect.width + pad;
      break;
  }

  // Clamp to viewport
  if (left < 8) left = 8;
  if (left + tipW > vw - 8) left = vw - tipW - 8;
  if (top < 8) top = 8;
  if (top + tipH > vh - 8) top = Math.max(8, vh - tipH - 8);

  return { top, left };
}

interface TutorialProps {
  onClose: () => void;
}

export function Tutorial({ onClose }: TutorialProps) {
  const t = useT();
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [tipSize, setTipSize] = useState({ w: 320, h: 160 });

  const current = STEPS[step];

  const measure = useCallback(() => {
    const r = getTargetRect(current.target);
    setRect(r);
  }, [current.target]);

  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [measure]);

  useEffect(() => {
    if (tipRef.current) {
      const r = tipRef.current.getBoundingClientRect();
      setTipSize({ w: r.width, h: r.height });
    }
  }, [step, rect]);

  // Scroll target into view
  useEffect(() => {
    const el = document.querySelector(`[data-tour="${current.target}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      // Re-measure after scroll settles
      const timer = setTimeout(measure, 350);
      return () => clearTimeout(timer);
    }
  }, [current.target, measure]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        finish();
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        next();
      } else if (e.key === "ArrowLeft") {
        prev();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  const finish = () => {
    markTutorialDone();
    sfx.chime();
    onClose();
  };

  const next = () => {
    if (step >= STEPS.length - 1) {
      finish();
    } else {
      sfx.tap();
      setStep(step + 1);
    }
  };

  const prev = () => {
    if (step > 0) {
      sfx.tap();
      setStep(step - 1);
    }
  };

  const pad = 6;
  const spotStyle = rect
    ? {
        top: rect.top - pad,
        left: rect.left - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
      }
    : { top: "50%", left: "50%", width: 0, height: 0 };

  const tipPos = rect
    ? tooltipPos(rect, current.placement || "bottom", tipSize.w, tipSize.h)
    : { top: window.innerHeight / 2 - 80, left: window.innerWidth / 2 - 160 };

  return createPortal(
    <div className="fixed inset-0 z-[9999]" style={{ pointerEvents: "auto" }}>
      {/* Backdrop: 4 dark rects around the spotlight hole */}
      <div className="absolute inset-0" onClick={finish}>
        <svg className="absolute inset-0 h-full w-full" style={{ pointerEvents: "none" }}>
          <defs>
            <mask id="tour-mask">
              <rect width="100%" height="100%" fill="white" />
              {rect && (
                <rect
                  x={spotStyle.left as number}
                  y={spotStyle.top as number}
                  width={spotStyle.width as number}
                  height={spotStyle.height as number}
                  rx={4}
                  fill="black"
                />
              )}
            </mask>
          </defs>
          <rect
            width="100%"
            height="100%"
            fill="rgba(26,20,14,0.65)"
            mask="url(#tour-mask)"
            style={{ pointerEvents: "auto" }}
            onClick={finish}
          />
        </svg>
      </div>

      {/* Spotlight ring */}
      {rect && (
        <motion.div
          className="pointer-events-none absolute rounded border-2 border-accent shadow-[0_0_0_4px_rgba(204,94,61,0.25)]"
          initial={false}
          animate={{
            top: (spotStyle.top as number),
            left: (spotStyle.left as number),
            width: (spotStyle.width as number),
            height: (spotStyle.height as number),
          }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        />
      )}

      {/* Tooltip card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          ref={tipRef}
          className="absolute z-10 max-h-[calc(100vh-2rem)] w-[min(340px,calc(100vw-1rem))] overflow-y-auto border-2 border-ink bg-paper p-4 shadow-brutalSm"
          style={{ top: tipPos.top, left: tipPos.left, pointerEvents: "auto" }}
          initial={{ opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.97 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Step counter + close */}
          <div className="mb-2 flex items-center justify-between">
            <span className="chip text-[10px]">
              {step + 1} / {STEPS.length}
            </span>
            <button
              onClick={finish}
              className="grid h-9 w-9 place-items-center text-sepia hover:text-ink sm:h-6 sm:w-6"
              aria-label="close"
            >
              <X size={14} />
            </button>
          </div>

          <h3 className="font-marker text-xl leading-tight">{t(current.titleKey)}</h3>
          <p className="mt-1 font-hand text-base leading-snug text-sepia/90">{t(current.bodyKey)}</p>

          {/* Navigation */}
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              onClick={finish}
              className="py-2 text-xs font-semibold uppercase tracking-widest text-sepia hover:text-ink sm:py-0"
            >
              {t("tour.skip")}
            </button>
            <div className="flex gap-1.5">
              {step > 0 && (
                <button onClick={prev} className="btn-brutal px-3 py-2 text-xs sm:px-2 sm:py-1">
                  <ChevronLeft size={14} />
                </button>
              )}
              <button onClick={next} className="btn-brutal-dark px-4 py-2 text-xs sm:px-3 sm:py-1">
                {step >= STEPS.length - 1 ? (
                  t("tour.finish")
                ) : (
                  <>
                    {t("tour.next")} <ChevronRight size={14} />
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>,
    document.body,
  );
}
