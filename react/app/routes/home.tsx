import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { currentUser, laravelUrl, logout } from "../lib/laravel";
import type { Route } from "./+types/home";

const sessionKey = ["session", "user"] as const;

export function meta({}: Route.MetaArgs) {
  return [{ title: "JIMUN" }];
}

export default function Home() {
  const queryClient = useQueryClient();
  const signOut = useMutation({
    mutationFn: logout,
    onMutate: () => queryClient.cancelQueries({ queryKey: sessionKey }),
    onSuccess: () => queryClient.setQueryData(sessionKey, null),
  });
  const session = useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => currentUser(signal),
    enabled: Boolean(laravelUrl) && !signOut.isPending,
    retry: false,
  });
  const user = session.data;
  const error = signOut.isError
    ? "Could not sign out. Please try again."
    : session.isError && !signOut.isPending
      ? "Could not check your session. Reload to try again."
      : "";

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-5 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">JIMUN</h1>
      {!laravelUrl && <p role="alert">Sign-in is unavailable. The Laravel URL is missing or invalid.</p>}
      {laravelUrl && session.isPending && !error && <p role="status">Checking your session…</p>}
      {error && <p role="alert">{error}</p>}
      {user ? (
        <>
          <div>
            <p className="font-medium">{user.name}</p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
          </div>
          {!user.email_verified_at && (
            <a className="underline" href={`${laravelUrl}/email/verify`}>Verify email</a>
          )}
          <a className="underline" href={`${laravelUrl}/settings/profile`}>Manage account</a>
          <button
            className="w-fit rounded-md border px-4 py-2 disabled:opacity-50"
            disabled={signOut.isPending}
            onClick={() => signOut.mutate()}
            type="button"
          >
            {signOut.isPending ? "Signing out…" : "Sign out"}
          </button>
        </>
      ) : laravelUrl && !session.isPending && (
        <a
          className="w-fit rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground"
          href={`${laravelUrl}/auth/web/login`}
        >
          Sign in
        </a>
      )}
    </main>
  );
}
