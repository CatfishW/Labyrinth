import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../store/auth";
import { sfx } from "../lib/audio";
import { useT } from "../lib/i18n";

export function Login() {
  const t = useT();
  const { login, loading, error } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await login(email, password);
    if (ok) {
      sfx.chime();
      const redirect = (loc.state as { from?: string } | null)?.from ?? "/";
      nav(redirect);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="brutal-card p-6">
        <span
          className="tape-strip"
          style={{
            top: "-10px",
            left: "40%",
            width: "20%",
            height: "16px",
            transform: "rotate(-3deg)",
          }}
        />
        <h1 className="font-marker text-3xl">{t("auth.login.title")}</h1>
        <p className="mt-1 font-hand text-lg text-sepia/80">{t("auth.login.lead")}</p>

        <form className="mt-5 space-y-4" onSubmit={submit}>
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
              autoComplete="current-password"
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
            {loading ? "…" : t("auth.login.submit")}
          </button>
        </form>

        <p className="mt-4 text-sm text-ink/80">
          {t("auth.login.switch")}{" "}
          <Link to="/signup" className="underline decoration-ink decoration-2 underline-offset-4">
            {t("auth.login.switchCTA")}
          </Link>
        </p>
      </div>
    </div>
  );
}
