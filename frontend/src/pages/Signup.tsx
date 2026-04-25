import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../store/auth";
import { sfx } from "../lib/audio";
import { useT } from "../lib/i18n";

export function Signup() {
  const t = useT();
  const { signup, loading, error } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [display, setDisplay] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await signup(email, password, display);
    if (ok) {
      sfx.chime();
      nav("/");
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="brutal-card p-6">
        <span
          className="tape-strip"
          style={{
            top: "-10px",
            left: "38%",
            width: "24%",
            height: "16px",
            transform: "rotate(2deg)",
          }}
        />
        <h1 className="font-marker text-3xl">{t("auth.signup.title")}</h1>
        <p className="mt-1 font-hand text-lg text-sepia/80">{t("auth.signup.lead")}</p>

        <form className="mt-5 space-y-4" onSubmit={submit}>
          <div>
            <label className="label-sm">{t("auth.field.displayName")}</label>
            <input
              className="ink-field mt-1"
              placeholder={t("auth.field.displayName.placeholder")}
              value={display}
              onChange={(e) => setDisplay(e.target.value)}
            />
          </div>
          <div>
            <label className="label-sm">{t("auth.field.email")}</label>
            <input
              type="email"
              className="ink-field mt-1"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="label-sm">{t("auth.field.password")}</label>
            <input
              type="password"
              className="ink-field mt-1"
              required
              autoComplete="new-password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <div className="border-2 border-accent bg-accent/10 p-2 text-sm text-accentDeep">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="btn-brutal-dark w-full disabled:opacity-60"
          >
            {loading ? "…" : t("auth.signup.submit")}
          </button>
        </form>

        <p className="mt-4 text-sm text-ink/80">
          {t("auth.signup.switch")}{" "}
          <Link to="/login" className="underline decoration-ink decoration-2 underline-offset-4">
            {t("auth.signup.switchCTA")}
          </Link>
        </p>
      </div>
    </div>
  );
}
