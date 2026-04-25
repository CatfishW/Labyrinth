import { Palette } from "lucide-react";
import { sfx } from "../lib/audio";
import { THEMES, useTheme } from "../lib/theme";
import { useT } from "../lib/i18n";

export function ThemeToggle() {
  const t = useT();
  const [theme, setTheme] = useTheme();

  const idx = THEMES.findIndex((o) => o.value === theme);
  const current = THEMES[idx] ?? THEMES[0];
  const next = THEMES[(idx + 1) % THEMES.length];

  return (
    <button
      type="button"
      className="btn-brutal px-2 py-1 text-xs sm:px-2.5"
      title={t(current.labelKey)}
      aria-label={t("theme.switch")}
      onClick={() => {
        sfx.tap();
        setTheme(next.value);
      }}
    >
      <Palette size={13} />
      <span className="hidden sm:inline">{t(current.labelKey)}</span>
      <span className="sm:hidden">{current.short}</span>
    </button>
  );
}
