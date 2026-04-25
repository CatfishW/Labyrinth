import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookMarked,
  BookOpen,
  CircleHelp,
  Compass,
  LogIn,
  LogOut,
  MessageSquare,
  Sparkles,
  UserRound,
  WifiOff,
} from "lucide-react";
import { useAuth } from "../store/auth";
import { useCallback, useEffect, useState } from "react";
import { sfx } from "../lib/audio";
import { DriftingThoughts } from "./DriftingThoughts";
import { LangToggle } from "./LangToggle";
import { MiniGameShelf } from "./MiniGameShelf";
import { ThemeToggle } from "./ThemeToggle";
import { Tutorial, isTutorialDone } from "./Tutorial";
import { useT } from "../lib/i18n";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const t = useT();
  const { user, logout } = useAuth();
  const nav_ = useNavigate();
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [showTutorial, setShowTutorial] = useState(false);
  const loc = useLocation();

  const openTutorial = useCallback(() => setShowTutorial(true), []);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Auto-trigger tutorial for first-time visitors
  useEffect(() => {
    if (!isTutorialDone()) {
      const timer = setTimeout(() => setShowTutorial(true), 800);
      return () => clearTimeout(timer);
    }
  }, []);

  const tourIds: Record<string, string> = {
    "/": "nav-desk",
    "/create": "nav-create",
    "/exchange": "nav-exchange",
    "/dictionary": "nav-dictionary",
  };

  const nav = [
    { to: "/", label: t("nav.desk"), icon: BookMarked, end: true },
    { to: "/create", label: t("nav.create"), icon: Sparkles, end: false },
    { to: "/exchange", label: t("nav.exchange"), icon: Compass, end: false },
    { to: "/dictionary", label: t("nav.dictionary"), icon: BookOpen, end: false },
    ...(user ? [{ to: "/profile", label: t("nav.profile"), icon: UserRound, end: false }] : []),
    ...(user ? [{ to: "/social", label: t("nav.social"), icon: MessageSquare, end: false }] : []),
  ];

  return (
    <div className="relative min-h-screen">
      <DriftingThoughts />
      <header className="sticky top-0 z-30 border-b-2 border-ink bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/70">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-3">
          <Link
            to="/"
            onClick={() => sfx.pageFlip()}
            className="group flex min-w-0 items-center gap-2 sm:gap-3"
            data-tour="brand"
            aria-label={t("app.brand")}
          >
            <img
              src="/Labyrinth/app-icon-clean.png"
              alt=""
              className="h-8 w-8 shrink-0 rounded-lg border-2 border-ink bg-transparent object-cover shadow-brutalXs sm:h-9 sm:w-9"
            />
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="font-marker text-xl tracking-wide">{t("app.brand")}</span>
              <span className="text-[10px] uppercase tracking-[0.24em] text-sepia">
                {t("app.subtitle")}
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                onClick={() => sfx.tap()}
                data-tour={tourIds[n.to]}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 border-2 border-transparent px-3 py-1.5 font-semibold tracking-wide transition-all ${
                    isActive
                      ? "border-ink bg-ink text-paper shadow-brutalXs"
                      : "text-ink hover:border-ink hover:bg-paperDark"
                  }`
                }
              >
                <n.icon size={16} strokeWidth={2.4} />
                {n.label}
              </NavLink>
            ))}
            <button
              onClick={openTutorial}
              data-tour="nav-guide"
              className="inline-flex items-center gap-2 border-2 border-transparent px-3 py-1.5 font-semibold tracking-wide transition-all text-ink hover:border-ink hover:bg-paperDark"
            >
              <CircleHelp size={16} strokeWidth={2.4} />
              {t("nav.guide")}
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span data-tour="lang-toggle"><LangToggle /></span>
            <span data-tour="theme-toggle"><ThemeToggle /></span>
            {!online && (
              <span className="chip border-accent text-accentDeep">
                <WifiOff size={12} /> <span className="hidden sm:inline">{t("common.offline")}</span>
              </span>
            )}
            {user ? (
              <div className="flex items-center gap-1 sm:gap-2">
                <Link to="/profile" className="chip hidden sm:inline-flex hover:bg-paperDark">
                  <UserRound size={12} />
                  {user.display_name || user.email.split("@")[0]}
                </Link>
                <button
                  className="btn-brutal px-2 py-1.5 text-xs sm:px-4 sm:py-2"
                  aria-label={t("common.signOut")}
                  onClick={() => {
                    logout();
                    nav_("/");
                  }}
                >
                  <LogOut size={14} /> <span className="hidden sm:inline">{t("common.signOut")}</span>
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn-brutal-dark px-2 py-1.5 text-xs sm:px-4 sm:py-2" aria-label={t("common.signIn")}>
                <LogIn size={14} /> <span className="hidden sm:inline">{t("common.signIn")}</span>
              </Link>
            )}
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-ink/20 px-3 py-2 md:hidden [-webkit-overflow-scrolling:touch]">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              onClick={() => sfx.tap()}
              data-tour={tourIds[n.to]}
              className={({ isActive }) =>
                `inline-flex shrink-0 items-center gap-1.5 border-2 border-transparent px-3 py-2 text-sm font-semibold ${
                  isActive
                    ? "border-ink bg-ink text-paper shadow-brutalXs"
                    : "text-ink"
                }`
              }
            >
              <n.icon size={14} strokeWidth={2.4} />
              {n.label}
            </NavLink>
          ))}
          <button
            onClick={openTutorial}
            className="inline-flex shrink-0 items-center gap-1.5 border-2 border-transparent px-3 py-2 text-sm font-semibold text-ink"
          >
            <CircleHelp size={14} strokeWidth={2.4} />
            {t("nav.guide")}
          </button>
        </nav>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-3 pb-8 pt-6 sm:px-6 sm:pb-10 sm:pt-8" data-tour="main-content">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={loc.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      <div className="relative z-10 px-3 pb-6 sm:px-6">
        <MiniGameShelf />
      </div>

      <footer className="border-t-2 border-ink bg-paperDark/50 py-3 text-center text-[10px] uppercase tracking-[0.25em] text-sepia">
        {t("footer.tagline")}
      </footer>

      {showTutorial && <Tutorial onClose={() => setShowTutorial(false)} />}
    </div>
  );
}
