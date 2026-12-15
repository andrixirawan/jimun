import { useEffect, useState } from "react";
import type { Route } from "./+types/home";

const laravel = (import.meta.env.VITE_LARAVEL_URL || "http://localhost:8000").replace(/\/$/, "");
const json = { Accept: "application/json" };
type User = { id: number; name: string; email: string; email_verified_at: string | null };

export function meta({}: Route.MetaArgs) {
  return [{ title: "JIMUN" }];
}

async function currentUser(signal?: AbortSignal): Promise<User | null> {
  const response = await fetch(`${laravel}/api/v1/user`, {
    credentials: "include",
    headers: json,
    signal,
  });

  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Could not load your session.");
  return (await response.json()).data;
}

async function logout() {
  const csrf = await fetch(`${laravel}/sanctum/csrf-cookie`, {
    credentials: "include",
    headers: json,
  });
  if (!csrf.ok) throw new Error("Could not prepare sign-out.");

  const cookie = document.cookie.split("; ").find((value) => value.startsWith("XSRF-TOKEN="));
  if (!cookie) throw new Error("Could not read the sign-out token.");

  const response = await fetch(`${laravel}/logout`, {
    method: "POST",
    credentials: "include",
    headers: {
      ...json,
      "X-XSRF-TOKEN": decodeURIComponent(cookie.slice("XSRF-TOKEN=".length)),
    },
  });

  if (!response.ok && response.status !== 401) throw new Error("Could not sign out.");
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (signingOut) return;
    let request: AbortController;

    function load() {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      setError("");
      void currentUser(signal)
        .then((sessionUser) => {
          if (!signal.aborted) setUser(sessionUser);
        })
        .catch(() => {
          if (!signal.aborted) setError("Could not check your session. Reload to try again.");
        })
        .finally(() => {
          if (!signal.aborted) setLoading(false);
        });
    }

    load();
    window.addEventListener("focus", load);
    return () => {
      window.removeEventListener("focus", load);
      request.abort();
    };
  }, [signingOut]);

  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      await logout();
      setUser(null);
    } catch {
      setError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-5 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">JIMUN</h1>
      {loading && !error && <p role="status">Checking your session…</p>}
      {error && <p role="alert">{error}</p>}
      {user ? (
        <>
          <div>
            <p className="font-medium">{user.name}</p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
          </div>
          {!user.email_verified_at && (
            <a className="underline" href={`${laravel}/email/verify`}>Verify email</a>
          )}
          <a className="underline" href={`${laravel}/settings/profile`}>Manage account</a>
          <button
            className="w-fit rounded-md border px-4 py-2 disabled:opacity-50"
            disabled={signingOut}
            onClick={() => void signOut()}
            type="button"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </>
      ) : !loading && (
        <a
          className="w-fit rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground"
          href={`${laravel}/auth/web/login`}
        >
          Sign in
        </a>
      )}
    </main>
  );
}
