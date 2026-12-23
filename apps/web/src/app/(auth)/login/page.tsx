"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { NowDate, NowTime } from "@/components/ui/LiveClock";
import { LocationShape } from "@/components/ui/LocationTag";
import { PasswordField } from "@/components/ui/PasswordField";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { apiGet, apiPost } from "@/lib/api";
import { type AuthUser, getToken, saveSession } from "@/lib/auth";

type LoginResult = {
  token: string;
  user: AuthUser;
};

function pesanLogin(raw: string): string {
  const key = raw.toLowerCase();
  if (
    key.includes("email atau kata sandi") ||
    key.includes("invalid email") ||
    key.includes("invalid credentials")
  ) {
    return "Email atau kata sandi salah";
  }
  if (key.includes("tidak aktif") || key.includes("inactive")) {
    return "Akun tidak aktif";
  }
  if (key.includes("failed to fetch") || key.includes("network")) {
    return "Tidak dapat menghubungi layanan";
  }
  if (key.startsWith("api ")) {
    return "Layanan tidak merespons";
  }
  return "Gagal masuk";
}

function saranLogin(pesan: string): string {
  switch (pesan) {
    case "Email atau kata sandi salah":
      return "Cek email dan kata sandi.";
    case "Akun tidak aktif":
      return "Hubungi Super Admin.";
    case "Tidak dapat menghubungi layanan":
    case "Layanan tidak merespons":
      return "Layanan tidak terhubung. Coba lagi.";
    default:
      return "Gagal masuk. Coba lagi.";
  }
}

type Health = "checking" | "up" | "down";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState<Health>("checking");

  useEffect(() => {
    if (getToken()) {
      router.replace("/app");
    }
  }, [router]);

  // Recheck until the service answers. A one-shot mount check stays Nonaktif
  // after a failed first request even when /health is already healthy again.
  useEffect(() => {
    let alive = true;
    let inFlight = false;
    let timer: number | undefined;

    const schedule = (ms: number) => {
      if (!alive) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void check();
      }, ms);
    };

    const check = async () => {
      if (!alive || inFlight) return;
      inFlight = true;
      try {
        const h = await apiGet<{ status: string }>("/health");
        if (!alive) return;
        if (h.status === "ok") {
          setHealth("up");
          return;
        }
        setHealth("down");
        schedule(3000);
      } catch {
        if (!alive) return;
        setHealth("down");
        schedule(3000);
      } finally {
        inFlight = false;
      }
    };

    const recheck = () => {
      if (document.visibilityState === "visible") void check();
    };

    void check();
    document.addEventListener("visibilitychange", recheck);
    window.addEventListener("pageshow", recheck);

    return () => {
      alive = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("pageshow", recheck);
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiPost<LoginResult>("/api/v1/auth/login", {
        email: email.trim(),
        password,
      });
      saveSession(data.token, data.user);
      router.replace("/app");
    } catch (err) {
      setError(pesanLogin(err instanceof Error ? err.message : "Gagal masuk"));
      setLoading(false);
    }
  }

  return (
    <main className="ds-login">
      <section className="ds-login-aside" aria-label="Tentang sistem">
        <div className="ds-login-brand">
          <span className="ds-login-mark" aria-hidden="true">
            DS
          </span>
          <span className="ds-login-name">Dapoer Sari</span>
        </div>

        <div className="ds-login-pitch">
          <h1 className="ds-login-headline">Inventaris gudang dan dapur</h1>
          <div className="ds-login-legend">
            <span>
              <LocationShape location="warehouse" className="on-dark" />
              Gudang
            </span>
            <span>
              <LocationShape location="kitchen" className="on-dark" />
              Dapur
            </span>
          </div>
        </div>

        <dl className="ds-login-facts">
          <div>
            <dt>Layanan</dt>
            <dd>
              <span
                className={`ds-login-dot is-${health}`}
                aria-hidden="true"
              />
              {health === "checking" ? "Memeriksa…" : health === "up" ? "Aktif" : "Nonaktif"}
            </dd>
          </div>
          <div>
            <dt>Hari ini</dt>
            <dd>
              <NowDate />
            </dd>
          </div>
          <div>
            <dt>Jam</dt>
            <dd>
              <NowTime className="ds-num" />
            </dd>
          </div>
        </dl>
      </section>

      <section className="ds-login-main" aria-labelledby="login-title">
        <div className="ds-login-theme">
          <ThemeToggle />
        </div>
        {/* method="post": if the form is submitted before the script is ready, the browser must not
            put the password into the URL the way a GET would. */}
        <form className="ds-login-form" method="post" onSubmit={onSubmit}>
          <div className="ds-login-intro">
            <h2 id="login-title" className="ds-login-title">
              Masuk
            </h2>
          </div>

          <label className="ds-field">
            Email
            <input
              className="ds-input ds-input-lg"
              type="email"
              autoComplete="username"
              placeholder="nama@dapoersari.local"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="ds-field">
            Kata sandi
            <PasswordField
              size="lg"
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
            />
          </label>

          {error ? (
            <InlineAlert role="alert" title={error}>
              {saranLogin(error)}
            </InlineAlert>
          ) : null}

          <Button type="submit" block size="md" className="ds-btn-lg" disabled={loading}>
            {loading ? "Memproses…" : "Masuk"}
          </Button>

          <p className="ds-login-note">
            Lupa kata sandi? Hubungi Super Admin.
          </p>
        </form>
      </section>
    </main>
  );
}
