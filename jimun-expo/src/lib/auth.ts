import { CanceledError, isAxiosError } from 'axios';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { create } from 'zustand';

import { api, laravelUrl } from '@/lib/api';

const callbackUrl = 'jimunexpo://auth/callback';
const refreshKey = 'jimun.refresh-token';

type Tokens = { access_token: string; refresh_token: string };
export type User = { id: number; name: string; email: string; email_verified_at: string | null };

export const useSessionStore = create<{ accessToken: string | null }>(() => ({
  accessToken: null,
}));
let refreshing: Promise<string | null> | null = null;

async function clearSession() {
  await SecureStore.deleteItemAsync(refreshKey);
  useSessionStore.setState({ accessToken: null });
}

async function saveTokens(tokens: Tokens) {
  await SecureStore.setItemAsync(refreshKey, tokens.refresh_token);
  useSessionStore.setState({ accessToken: tokens.access_token });
  return tokens.access_token;
}

function refreshAccessToken() {
  refreshing ??= (async () => {
    const refreshToken = await SecureStore.getItemAsync(refreshKey);
    if (!refreshToken) return null;

    try {
      const { data } = await api.post<Tokens>('/auth/mobile/refresh', { refresh_token: refreshToken });
      return await saveTokens(data);
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 401) throw error;
      await clearSession();
      return null;
    }
  })().finally(() => {
    refreshing = null;
  });

  return refreshing;
}

export async function loadUser(signal?: AbortSignal): Promise<User | null> {
  const token = useSessionStore.getState().accessToken ?? (await refreshAccessToken());
  if (!token) return null;

  const load = (bearer: string) =>
    api.get<{ data: User }>('/user', {
      headers: { Authorization: `Bearer ${bearer}` },
      signal,
      validateStatus: (status) => status === 200 || status === 401,
    });

  const response = await load(token);
  if (response.status === 200) return response.data.data;

  if (signal?.aborted) throw new CanceledError();
  const current = useSessionStore.getState().accessToken;
  const renewed = current === token ? await refreshAccessToken() : current;
  if (!renewed) return null;

  const retry = await load(renewed);
  if (retry.status === 401) {
    await clearSession();
    return null;
  }

  return retry.data.data;
}

export async function signIn(): Promise<boolean> {
  const bytes = await Crypto.getRandomBytesAsync(32);
  const verifier = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  const challenge = digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const result = await WebBrowser.openAuthSessionAsync(
    `${laravelUrl}/auth/mobile/login?code_challenge=${challenge}`,
    callbackUrl,
  );

  if (result.type !== 'success') return false;

  const { queryParams } = Linking.parse(result.url);
  const code = queryParams?.code;
  if (!result.url.startsWith(`${callbackUrl}?`) || typeof code !== 'string' || !/^[a-zA-Z0-9]{64}$/.test(code)) {
    throw new Error('Tautan masuk tidak valid. Mulai lagi dari aplikasi JIMUN.');
  }

  const { data } = await api.post<Tokens>('/auth/mobile/exchange', { code, code_verifier: verifier });
  await saveTokens(data);
  return true;
}

export async function signOut() {
  await refreshing;
  const refreshToken = await SecureStore.getItemAsync(refreshKey);

  if (refreshToken) {
    await api.post('/auth/mobile/logout', { refresh_token: refreshToken });
  }

  await clearSession();
}
