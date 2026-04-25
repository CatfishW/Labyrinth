import { useEffect, useRef, useState } from "react";
import { sfx } from "../lib/audio";
import { useLang, useT } from "../lib/i18n";

type GameId = "stamp" | "slot" | "flappy";

const STORAGE_KEY = "labyrinth.minigame.last";
const BEST_KEY = "labyrinth.minigame.stamp.best";
const GAMES: GameId[] = ["stamp", "slot", "flappy"];
const STAMP_POSITIONS = [
  { left: "5%", top: "8%" },
  { left: "28%", top: "5%" },
  { left: "52%", top: "12%" },
  { left: "78%", top: "7%" },
  { left: "8%", top: "40%" },
  { left: "35%", top: "46%" },
  { left: "62%", top: "38%" },
  { left: "85%", top: "43%" },
  { left: "15%", top: "72%" },
  { left: "42%", top: "68%" },
  { left: "68%", top: "76%" },
  { left: "88%", top: "70%" },
];
const SLOT_WORDS = ["caviar", "receipt", "goblin", "customs", "noodle", "passport", "tote", "keyboard", "espresso"];

function pickGame(): GameId {
  const fallback = GAMES[Math.floor(Math.random() * GAMES.length)] ?? "stamp";
  if (typeof window === "undefined") return fallback;
  try {
    const last = localStorage.getItem(STORAGE_KEY) as GameId | null;
    const options = GAMES.filter((game) => game !== last);
    const next = options[Math.floor(Math.random() * options.length)] ?? fallback;
    localStorage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    return fallback;
  }
}

function randomSlot() {
  return Math.floor(Math.random() * SLOT_WORDS.length);
}

function nextPosition(current: number) {
  return (current + 1 + Math.floor(Math.random() * (STAMP_POSITIONS.length - 1))) % STAMP_POSITIONS.length;
}

function readBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY) || "0"); } catch { return 0; }
}
function saveBest(n: number): void {
  try { localStorage.setItem(BEST_KEY, String(n)); } catch { /* */ }
}

export function MiniGameShelf() {
  const t = useT();
  const [game, setGame] = useState<GameId>("stamp");
  const [revealed, setRevealed] = useState(false);

  const reveal = () => {
    sfx.chime();
    setGame(pickGame());
    setRevealed(true);
  };

  if (!revealed) {
    return (
      <section className="mx-auto mt-6 max-w-6xl">
        <div className="flex justify-center">
          <button
            type="button"
            className="group inline-flex items-center gap-2 border-2 border-ink/35 bg-paper/45 px-3 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-sepia/65 opacity-70 shadow-brutalXs transition-all hover:-translate-y-0.5 hover:border-accent hover:bg-polaroid hover:text-accentDeep hover:opacity-100 focus:border-accent focus:bg-polaroid focus:text-accentDeep focus:opacity-100 focus:outline-none"
            onClick={reveal}
            aria-expanded={false}
            aria-label={t("mini.secret")}
          >
            <span className="grid h-7 w-7 place-items-center rounded-full border border-accent/60 bg-accent/10 text-base text-accentDeep">
              ☘
            </span>
            <span className="hidden sm:inline">{t("mini.secret")}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto mt-6 max-w-6xl border-2 border-ink bg-paper/80 shadow-brutalXs">
      <div className="grid gap-0 md:grid-cols-[220px_1fr]">
        <div className="border-b-2 border-ink bg-paperDark/60 p-4 md:border-b-0 md:border-r-2">
          <span className="chip">{t("mini.badge")}</span>
          <h2 className="mt-3 font-marker text-2xl leading-none text-accentDeep">{t("mini.title")}</h2>
          <p className="mt-2 font-hand text-lg leading-tight text-sepia/90">{t("mini.body")}</p>
          <button
            type="button"
            className="chip mt-3 hover:bg-polaroid"
            onClick={() => setRevealed(false)}
          >
            {t("mini.hide")}
          </button>
        </div>
        <div className="p-4">
          {game === "stamp" && <StampGame />}
          {game === "slot" && <SlotGame />}
          {game === "flappy" && <FlappyGame />}
        </div>
      </div>
    </section>
  );
}

/* ─── STAMP GAME · timed whack-a-mole ──────────────────── */

type StampPhase = "idle" | "play" | "done";

function StampGame() {
  const t = useT();
  const [phase, setPhase] = useState<StampPhase>("idle");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [position, setPosition] = useState(() => Math.floor(Math.random() * STAMP_POSITIONS.length));
  const [best, setBest] = useState(readBest);
  const [shaking, setShaking] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const scoreRef = useRef(0);
  const activeRef = useRef(false);
  const bestRef = useRef(best);
  bestRef.current = best;

  useEffect(() => {
    if (phase !== "play") return;
    activeRef.current = true;
    const move = () => {
      if (!activeRef.current) return;
      setPosition((prev) => nextPosition(prev));
      const speed = Math.max(500, 1400 - scoreRef.current * 60);
      setTimeout(move, speed);
    };
    const first = Math.max(500, 1400 - scoreRef.current * 60);
    const id = setTimeout(move, first);
    return () => { activeRef.current = false; clearTimeout(id); };
  }, [phase]);

  useEffect(() => {
    if (phase !== "play") return;
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPhase("done");
          sfx.chime();
          const final = scoreRef.current;
          if (final > bestRef.current) { setBest(final); saveBest(final); }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  const start = () => {
    sfx.tap();
    setPhase("play");
    setScore(0);
    scoreRef.current = 0;
    setCombo(0);
    setTimeLeft(15);
    setShaking(false);
    setFlash(null);
    setPosition(Math.floor(Math.random() * STAMP_POSITIONS.length));
  };

  const hitStamp = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (phase !== "play") return;
    sfx.tap();
    const newCombo = combo + 1;
    setCombo(newCombo);
    const bonus = newCombo >= 5 ? 3 : newCombo >= 3 ? 2 : 1;
    const ns = score + bonus;
    setScore(ns);
    scoreRef.current = ns;
    setPosition((prev) => nextPosition(prev));
    if (newCombo >= 3) {
      setFlash(`x${newCombo}`);
      setTimeout(() => setFlash(null), 500);
    }
  };

  const missField = () => {
    if (phase !== "play") return;
    setCombo(0);
    setShaking(true);
    sfx.pageFlip();
    setFlash(t("mini.stamp.miss"));
    setTimeout(() => { setShaking(false); setFlash(null); }, 400);
  };

  const isNewBest = phase === "done" && score > 0 && score >= best;

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_180px]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="label-sm">{t("mini.stamp.title")}</p>
            <p className="mt-1 text-sm text-sepia">{t("mini.stamp.body")}</p>
          </div>
          <div className="flex items-center gap-2">
            {phase === "play" && (
              <span className={`chip tabular-nums ${timeLeft <= 5 ? "bg-accent/30 text-accentDeep" : ""}`}>
                {t("mini.stamp.time", { n: timeLeft })}
              </span>
            )}
            {phase !== "idle" && <span className="chip tabular-nums">{score}</span>}
            {combo >= 3 && phase === "play" && (
              <span className="chip bg-accent/20 text-accentDeep">x{combo}</span>
            )}
          </div>
        </div>
        <div
          className={`relative mt-3 h-44 cursor-crosshair overflow-hidden border-2 border-ink bg-polaroid/80 select-none ${shaking ? "animate-shake" : ""}`}
          onClick={missField}
          role="presentation"
        >
          {STAMP_POSITIONS.map((spot) => (
            <span
              key={`${spot.left}-${spot.top}`}
              className="absolute h-2 w-2 rounded-full bg-ink/8"
              style={{ left: spot.left, top: spot.top }}
              aria-hidden="true"
            />
          ))}

          {phase === "play" && (
            <button
              type="button"
              className="absolute border-2 border-ink bg-ink px-4 py-3 text-sm font-black uppercase tracking-widest text-paper shadow-brutalXs hover:-translate-y-0.5 hover:bg-accent hover:text-ink sm:px-3 sm:py-2 sm:text-xs"
              style={{ ...STAMP_POSITIONS[position], transition: "left 0.08s, top 0.08s" }}
              onClick={hitStamp}
            >
              {t("mini.stamp.target")}
            </button>
          )}

          {phase === "idle" && (
            <div className="absolute inset-0 grid place-items-center bg-ink/5">
              <button
                type="button"
                className="btn-brutal-dark px-8 py-4 text-base sm:px-6 sm:py-3 sm:text-sm"
                onClick={(e) => { e.stopPropagation(); start(); }}
              >
                {t("mini.stamp.start")}
              </button>
            </div>
          )}

          {phase === "done" && (
            <div className="absolute inset-0 grid place-items-center bg-paper/85">
              <div className="text-center">
                <p className="font-marker text-3xl">{t("mini.stamp.final", { n: score })}</p>
                {isNewBest && <p className="mt-1 font-hand text-lg text-accentDeep">{t("mini.stamp.newbest")}</p>}
              </div>
            </div>
          )}

          {flash && (
            <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-marker text-3xl text-accentDeep drop-shadow-sm">
              {flash}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col justify-between border-2 border-ink bg-paperDark/55 p-3">
        <div>
          <p className="font-hand text-lg leading-tight text-ink">
            {phase === "done" ? t("mini.stamp.win") : t("mini.stamp.tip")}
          </p>
          {best > 0 && (
            <p className="mt-2 text-xs text-sepia/70">{t("mini.stamp.best", { n: best })}</p>
          )}
          {phase === "play" && combo >= 3 && (
            <p className="mt-1 text-xs font-bold text-accentDeep">{t("mini.stamp.comboTip")}</p>
          )}
        </div>
        <button
          type="button"
          className="btn-brutal mt-3 w-full py-3 text-xs"
          onClick={(e) => { e.stopPropagation(); start(); }}
        >
          {t("mini.again")}
        </button>
      </div>
    </div>
  );
}

/* ─── SLOT GAME · hold & spin with coins ───────────────── */

function SlotGame() {
  const t = useT();
  const [lang] = useLang();
  const [reels, setReels] = useState(() => [randomSlot(), randomSlot(), randomSlot()]);
  const [held, setHeld] = useState([false, false, false]);
  const [coins, setCoins] = useState(8);
  const [spins, setSpins] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const gameOver = coins <= 0 && !spinning;

  useEffect(() => {
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, []);

  const toggleHold = (index: number) => {
    if (spinning || gameOver) return;
    sfx.tap();
    setHeld((prev) => {
      const next = [...prev];
      next[index] = !next[index];
      return next;
    });
  };

  const spin = () => {
    if (coins <= 0 || spinning) return;
    sfx.tap();
    setCoins((prev) => prev - 1);
    setSpinning(true);
    setResultMsg(null);

    const heldSnap = [...held];
    const finalReels = reels.map((v, i) => (heldSnap[i] ? v : randomSlot()));
    let tick = 0;

    intervalRef.current = setInterval(() => {
      tick++;
      if (tick < 10) {
        setReels((prev) => prev.map((v, i) => (heldSnap[i] ? v : randomSlot())));
      } else {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setReels(finalReels);
        setSpinning(false);
        setHeld([false, false, false]);
        setSpins((p) => p + 1);

        const [a, b, c] = finalReels;
        if (a === b && b === c) {
          sfx.chime();
          setCoins((p) => p + 5);
          setResultMsg("mini.slot.match3");
        } else if (a === b || b === c || a === c) {
          sfx.shutter();
          setCoins((p) => p + 1);
          setResultMsg("mini.slot.match2");
        } else {
          setResultMsg(`mini.slot.result${(tick % 4) + 1}`);
        }
      }
    }, 70);
  };

  const restart = () => {
    sfx.pageFlip();
    setCoins(8);
    setSpins(0);
    setReels([randomSlot(), randomSlot(), randomSlot()]);
    setHeld([false, false, false]);
    setResultMsg(null);
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_180px]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="label-sm">{t("mini.slot.title")}</p>
            <p className="mt-1 text-sm text-sepia">{t("mini.slot.body")}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`chip tabular-nums ${coins <= 2 && !spinning ? "bg-accent/30 text-accentDeep" : ""}`}>
              {t("mini.slot.coins", { n: coins })}
            </span>
            <span className="chip tabular-nums">{t("mini.slot.spins", { n: spins })}</span>
          </div>
        </div>
        <div className="relative mt-3">
          <div className="grid grid-cols-3 gap-2">
            {reels.map((wordIndex, index) => (
              <button
                key={index}
                type="button"
                onClick={() => toggleHold(index)}
                disabled={spinning || gameOver}
                className={`relative grid min-h-24 place-items-center border-2 px-2 text-center shadow-brutalXs transition-all sm:min-h-28 sm:px-3 ${
                  held[index]
                    ? "border-accent bg-accent/15 ring-2 ring-accent"
                    : "border-ink bg-polaroid hover:border-accentDeep"
                }`}
              >
                <div className={`flex flex-col items-center gap-0.5 ${spinning && !held[index] ? "opacity-50" : ""}`}>
                  <span className="font-marker text-xl leading-none text-ink">
                    {SLOT_WORDS[wordIndex].charAt(0).toUpperCase() + SLOT_WORDS[wordIndex].slice(1)}
                  </span>
                  {lang === "zh" && (
                    <span className="text-[11px] leading-none text-sepia/70">
                      {t(`mini.word.${SLOT_WORDS[wordIndex]}`)}
                    </span>
                  )}
                </div>
                {held[index] && (
                  <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 border border-accent bg-accent/20 px-1.5 text-[9px] font-black uppercase tracking-widest text-accentDeep">
                    {t("mini.slot.held")}
                  </span>
                )}
                {!held[index] && !spinning && !gameOver && (
                  <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] uppercase tracking-widest text-sepia/40">
                    {t("mini.slot.hold")}
                  </span>
                )}
              </button>
            ))}
          </div>

          {gameOver && (
            <div className="absolute inset-0 grid place-items-center bg-paper/85">
              <div className="text-center">
                <p className="font-marker text-2xl">{t("mini.slot.over")}</p>
                <p className="mt-1 font-hand text-lg text-sepia">{t("mini.slot.overSub", { n: spins })}</p>
                <button type="button" className="btn-brutal-accent py-3 text-xs" onClick={restart}>
                  {t("mini.slot.restart")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col justify-between border-2 border-ink bg-paperDark/55 p-3">
        <p className="font-hand text-lg leading-tight text-ink">
          {resultMsg ? t(resultMsg) : t("mini.slot.tip")}
        </p>
        <button
          type="button"
          className="btn-brutal-accent mt-3 w-full py-3 text-xs"
          onClick={spin}
          disabled={spinning || gameOver}
        >
          {t("mini.slot.spin")} {!spinning && !gameOver && <span className="text-[10px] opacity-60">−1</span>}
        </button>
      </div>
    </div>
  );
}

/* ─── FLAPPY GAME · flappy flashcard ───────────────────── */

const FLAPPY_BEST_KEY = "labyrinth.minigame.flappy.best";
const FW = 480;
const FH = 176;
const BIRD_X = 56;
const BIRD_W = 24;
const BIRD_H = 17;
const PIPE_W = 32;
const PIPE_GAP = 98;
const FL_GRAVITY = 0.28;
const FL_FLAP = -4.8;
const FL_SPEED = 1.45;
const FL_SPAWN = 125;

interface FPipe { x: number; gapY: number; scored: boolean }

function readFlappyBest(): number {
  try { return Number(localStorage.getItem(FLAPPY_BEST_KEY) || "0"); } catch { return 0; }
}
function saveFlappyBest(n: number): void {
  try { localStorage.setItem(FLAPPY_BEST_KEY, String(n)); } catch { /* */ }
}

function cssRgb(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const parts = value.split(/\s+/).filter(Boolean);
  return parts.length >= 3 ? `rgb(${parts[0]}, ${parts[1]}, ${parts[2]})` : fallback;
}

function cssRgba(name: string, alpha: number, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const parts = value.split(/\s+/).filter(Boolean);
  return parts.length >= 3 ? `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})` : fallback;
}

function FlappyGame() {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"idle" | "play" | "done">("idle");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(readFlappyBest);
  const rafRef = useRef(0);

  const gs = useRef({
    y: FH / 2 - BIRD_H / 2,
    v: 0,
    pipes: [] as FPipe[],
    sc: 0,
    frame: 0,
    phase: "idle" as "idle" | "play" | "done",
  });

  const flapRef = useRef<() => void>(() => {});
  flapRef.current = () => {
    const s = gs.current;
    if (s.phase === "idle" || s.phase === "done") {
      gs.current = { y: FH / 2 - BIRD_H / 2, v: -2, pipes: [], sc: 0, frame: 0, phase: "play" };
      setScore(0);
      setPhase("play");
      sfx.tap();
      return;
    }
    s.v = FL_FLAP;
    sfx.tap();
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === " ") { e.preventDefault(); flapRef.current(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const drawBird = (x: number, y: number, angle: number) => {
      ctx.save();
      ctx.translate(x + BIRD_W / 2, y + BIRD_H / 2);
      ctx.rotate(angle);
      const ink = cssRgb("--ink", "#1a140e");
      const paper = cssRgb("--paper", "#f5ecd7");
      ctx.fillStyle = ink;
      ctx.fillRect(-BIRD_W / 2, -BIRD_H / 2, BIRD_W, BIRD_H);
      ctx.fillStyle = paper;
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("\u5361", 0, 1);
      ctx.restore();
    };

    const drawPipe = (p: FPipe) => {
      const paperDark = cssRgb("--paper-dark", "#d4c9b0");
      const accent = cssRgb("--accent", "#6b8e6b");
      const ink = cssRgb("--ink", "#1a140e");
      ctx.fillStyle = paperDark;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.fillRect(p.x, 0, PIPE_W, p.gapY);
      ctx.strokeRect(p.x, 0, PIPE_W, p.gapY);
      ctx.fillStyle = accent;
      ctx.fillRect(p.x - 3, p.gapY - 8, PIPE_W + 6, 8);
      ctx.strokeRect(p.x - 3, p.gapY - 8, PIPE_W + 6, 8);
      const by = p.gapY + PIPE_GAP;
      ctx.fillStyle = paperDark;
      ctx.fillRect(p.x, by, PIPE_W, FH - by);
      ctx.strokeStyle = ink;
      ctx.strokeRect(p.x, by, PIPE_W, FH - by);
      ctx.fillStyle = accent;
      ctx.fillRect(p.x - 3, by, PIPE_W + 6, 8);
      ctx.strokeRect(p.x - 3, by, PIPE_W + 6, 8);
    };

    const die = () => {
      const s = gs.current;
      if (s.phase === "done") return;
      s.phase = "done";
      setPhase("done");
      sfx.pageFlip();
      if (s.sc > readFlappyBest()) { setBest(s.sc); saveFlappyBest(s.sc); }
    };

    const loop = () => {
      const s = gs.current;

      const paper = cssRgb("--paper", "#f5ecd7");
      const paperDark = cssRgb("--paper-dark", "#e0d5bf");
      const ink = cssRgb("--ink", "#1a140e");
      const inkSoft = cssRgba("--ink", 0.27, "#1a140e44");
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, FW, FH);
      ctx.fillStyle = paperDark;
      ctx.fillRect(0, FH - 4, FW, 4);
      ctx.strokeStyle = inkSoft;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, FH - 4);
      ctx.lineTo(FW, FH - 4);
      ctx.stroke();

      if (s.phase === "play") {
        s.v += FL_GRAVITY;
        s.y += s.v;
        s.frame++;

        if (s.frame % FL_SPAWN === 0) {
          const min = 18;
          const max = FH - PIPE_GAP - 18;
          s.pipes.push({ x: FW, gapY: min + Math.random() * (max - min), scored: false });
        }

        for (const p of s.pipes) p.x -= FL_SPEED;
        s.pipes = s.pipes.filter((p) => p.x + PIPE_W > -10);

        for (const p of s.pipes) {
          if (!p.scored && p.x + PIPE_W < BIRD_X) {
            p.scored = true;
            s.sc++;
            setScore(s.sc);
          }
          if (BIRD_X + BIRD_W > p.x && BIRD_X < p.x + PIPE_W) {
            if (s.y < p.gapY || s.y + BIRD_H > p.gapY + PIPE_GAP) die();
          }
        }

        if (s.y + BIRD_H >= FH - 4 || s.y <= 0) {
          s.y = Math.max(0, Math.min(FH - BIRD_H - 4, s.y));
          die();
        }
      }

      for (const p of s.pipes) drawPipe(p);

      const birdY =
        s.phase === "idle"
          ? FH / 2 - BIRD_H / 2 + Math.sin(Date.now() / 300) * 6
          : Math.max(0, Math.min(FH - BIRD_H - 4, s.y));
      const angle =
        s.phase === "play" ? Math.max(-0.4, Math.min(0.6, s.v * 0.06)) : 0;
      drawBird(BIRD_X, birdY, angle);

      if (s.phase === "play") {
        ctx.fillStyle = ink;
        ctx.font = "bold 24px serif";
        ctx.textAlign = "center";
        ctx.fillText(String(s.sc), FW / 2, 26);
      }

      if (s.phase === "idle") {
        ctx.fillStyle = cssRgba("--ink", 0.55, "#1a140e88");
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("click / space", FW / 2, FH / 2 + 30);
      }

      if (s.phase === "done") {
        ctx.fillStyle = cssRgba("--paper", 0.82, "rgba(245,236,215,0.82)");
        ctx.fillRect(0, 0, FW, FH);
        ctx.fillStyle = ink;
        ctx.font = "bold 28px serif";
        ctx.textAlign = "center";
        ctx.fillText(String(s.sc), FW / 2, FH / 2 - 6);
        ctx.font = "13px sans-serif";
        ctx.fillText("click to retry", FW / 2, FH / 2 + 16);
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_180px]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="label-sm">{t("mini.flappy.title")}</p>
            <p className="mt-1 text-sm text-sepia">{t("mini.flappy.body")}</p>
          </div>
          <span className="chip tabular-nums">{score}</span>
        </div>
        <canvas
          ref={canvasRef}
          width={FW}
          height={FH}
          className="mt-3 w-full cursor-pointer border-2 border-ink"
          onPointerDown={() => flapRef.current()}
        />
      </div>
      <div className="flex flex-col justify-between border-2 border-ink bg-paperDark/55 p-3">
        <div>
          <p className="font-hand text-lg leading-tight text-ink">
            {phase === "done" ? t("mini.flappy.over") : t("mini.flappy.tip")}
          </p>
          {best > 0 && (
            <p className="mt-2 text-xs text-sepia/70">{t("mini.flappy.best", { n: best })}</p>
          )}
        </div>
        <button type="button" className="btn-brutal mt-3 w-full py-3 text-xs" onClick={() => flapRef.current()}>
          {t("mini.again")}
        </button>
      </div>
    </div>
  );
}
