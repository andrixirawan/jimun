import { CanceledError, isAxiosError, type AxiosResponse } from 'axios';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { create } from 'zustand';

import { api, laravelUrl } from '@/lib/api';
import { selectGoogleAccount } from '@/lib/google-account';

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

async function requestUser(request: (bearer: string) => Promise<AxiosResponse<{ data: User }>>, signal?: AbortSignal): Promise<User | null> {
  const token = useSessionStore.getState().accessToken ?? (await refreshAccessToken());
  if (!token) return null;

  const response = await request(token);
  if (response.status === 200) return response.data.data;

  if (signal?.aborted) throw new CanceledError();
  const current = useSessionStore.getState().accessToken;
  const renewed = current === token ? await refreshAccessToken() : current;
  if (!renewed) return null;

  const retry = await request(renewed);
  if (retry.status === 401) {
    await clearSession();
    return null;
  }

  return retry.data.data;
}

function userRequestConfig(bearer: string, signal?: AbortSignal) {
  return {
    headers: { Authorization: `Bearer ${bearer}` },
    signal,
    validateStatus: (status: number) => status === 200 || status === 401,
  };
}

export function loadUser(signal?: AbortSignal) {
  return requestUser((bearer) => api.get('/user', userRequestConfig(bearer, signal)), signal);
}

export async function updateName(name: string) {
  const user = await requestUser((bearer) => api.patch('/user', { name }, userRequestConfig(bearer)));
  if (!user) throw new Error('Sesi berakhir. Silakan masuk kembali.');
  return user;
}

export type SignInMethod =
  | { type: 'browser' }
  | { type: 'google' }
  | { type: 'two-factor'; token: string; code: string; recovery: boolean };

export type SignInResult = 'signed-in' | 'cancelled' | { twoFactorToken: string };

export async function signIn(method: SignInMethod): Promise<SignInResult> {
  if (method.type === 'google') {
    if (!__DEV__ && !laravelUrl.startsWith('https://')) {
      throw new Error('Masuk dengan Google memerlukan koneksi HTTPS ke JIMUN.');
    }

    const { data: challenge } = await api.post<{ client_id: string; nonce: string }>('/auth/mobile/google/challenge');
    const idToken = await selectGoogleAccount(challenge.client_id, challenge.nonce);
    if (!idToken) return 'cancelled';

    const { data } = await api.post<Tokens | { two_factor_token: string }>('/auth/mobile/google', {
      id_token: idToken,
      nonce: challenge.nonce,
    });

    if ('two_factor_token' in data) return { twoFactorToken: data.two_factor_token };
    await saveTokens(data);
    return 'signed-in';
  }

  if (method.type === 'two-factor') {
    const { data } = await api.post<Tokens>('/auth/mobile/google/two-factor', {
      two_factor_token: method.token,
      ...(method.recovery ? { recovery_code: method.code } : { code: method.code }),
    });
    await saveTokens(data);
    return 'signed-in';
  }

  return signInWithBrowser();
}

async function signInWithBrowser(): Promise<SignInResult> {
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

  if (result.type !== 'success') return 'cancelled';

  const { queryParams } = Linking.parse(result.url);
  const code = queryParams?.code;
  if (!result.url.startsWith(`${callbackUrl}?`) || typeof code !== 'string' || !/^[a-zA-Z0-9]{64}$/.test(code)) {
    throw new Error('Tautan masuk tidak valid. Mulai lagi dari aplikasi JIMUN.');
  }

  const { data } = await api.post<Tokens>('/auth/mobile/exchange', { code, code_verifier: verifier });
  await saveTokens(data);
  return 'signed-in';
}

export async function signOut() {
  await refreshing;
  const refreshToken = await SecureStore.getItemAsync(refreshKey);

  if (refreshToken) {
    await api.post('/auth/mobile/logout', { refresh_token: refreshToken });
  }

  await clearSession();
}
