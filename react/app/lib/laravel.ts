import axios from "axios";
import * as z from "zod";

const laravelUrlSchema = z
  .url({ protocol: /^https?$/ })
  .transform((value) => new URL(value))
  .refine((url) => !url.username && !url.password && !url.search && !url.hash)
  .transform((url) => url.href.replace(/\/+$/, ""));

export const laravelUrl = laravelUrlSchema.safeParse(
  import.meta.env.VITE_LARAVEL_URL?.trim() ||
    (import.meta.env.DEV ? "http://localhost:8000" : undefined),
).data;

const laravel = axios.create({
  baseURL: laravelUrl,
  headers: { Accept: "application/json" },
  withCredentials: true,
});

const userSchema = z.object({
  id: z.int().positive(),
  name: z.string(),
  email: z.string(),
  email_verified_at: z.iso.datetime({ offset: true }).nullable(),
});

const userResponseSchema = z.object({ data: userSchema });
type User = z.infer<typeof userSchema>;

export async function currentUser(signal: AbortSignal): Promise<User | null> {
  const response = await laravel.get<unknown>("/api/v1/user", {
    signal,
    validateStatus: (status) => status === 200 || status === 401,
  });

  return response.status === 401 ? null : userResponseSchema.parse(response.data).data;
}

export async function logout() {
  await laravel.get("/sanctum/csrf-cookie");
  await laravel.post("/logout", undefined, {
    withXSRFToken: true,
    validateStatus: (status) => status === 204 || status === 401,
  });
}
