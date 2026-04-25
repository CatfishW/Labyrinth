import { LANGS, useLang } from "../lib/i18n";
import { sfx } from "../lib/audio";

export function LangToggle() {
  const [lang, setLang] = useLang();

  return (
    <div
      role="group"
      aria-label="language"
      className="inline-flex items-stretch overflow-hidden border-2 border-ink shadow-brutalXs"
    >
      {LANGS.map((o) => {
        const active = lang === o.value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => {
              if (!active) {
                sfx.tap();
                setLang(o.value);
              }
            }}
            className={`grid min-w-[2.2rem] place-items-center px-2 py-1.5 text-xs font-semibold uppercase leading-none tracking-widest transition-colors ${
              active ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-paperDark"
            }`}
            aria-pressed={active}
            title={o.label}
          >
            {o.short}
          </button>
        );
      })}
    </div>
  );
}
