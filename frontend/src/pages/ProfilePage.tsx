import { useEffect, useState } from "react";
import { Save, UserRound } from "lucide-react";
import { useAuth } from "../store/auth";
import { useT } from "../lib/i18n";

export function ProfilePage() {
  const t = useT();
  const { user, loading, updateProfile } = useAuth();
  const [displayName, setDisplayName] = useState(user?.display_name ?? "");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDisplayName(user?.display_name ?? "");
  }, [user?.display_name]);

  const submit = async () => {
    const ok = await updateProfile(displayName.trim());
    if (ok) {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1600);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2">
        <p className="text-base leading-relaxed text-sepia/80 sm:font-hand sm:text-xl">{t("profile.lead")}</p>
        <h1 className="font-marker text-4xl leading-none sm:text-5xl">{t("profile.title")}</h1>
      </header>

      <section className="brutal-card p-5">
        <div className="grid gap-5 sm:grid-cols-[120px_1fr] sm:items-start">
          <div className="grid aspect-square place-items-center border-2 border-ink bg-paperDark shadow-brutalXs">
            <UserRound size={42} />
          </div>
          <div className="space-y-4">
            <div>
              <label className="label-sm">{t("profile.email")}</label>
              <input className="ink-field mt-1" value={user?.email ?? ""} disabled />
            </div>
            <div>
              <label className="label-sm">{t("profile.displayName")}</label>
              <input
                className="ink-field mt-1"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn-brutal-dark" onClick={submit} disabled={loading || !displayName.trim()}>
                <Save size={15} /> {loading ? t("common.saving") : t("profile.save")}
              </button>
              {saved && <span className="chip border-moss text-moss">{t("profile.saved")}</span>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
