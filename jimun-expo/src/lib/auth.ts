import { CanceledError, isAxiosError, type AxiosResponse } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { api, laravelUrl } from '@/lib/api';
import { clearGoogleSession, selectGoogleAccount } from '@/lib/google-account';

const refreshKey = 'jimun.refresh-token';

type Tokens = { access_token: string; refresh_token: string };
export type User = {
  id: number;
  name: string;
  email: string;
  email_verified_at: string | null;
  phone: string | null;
  avatar: string | null;
};

type ProfileChanges = {
  name?: string;
  email?: string;
  phone?: string | null;
  avatarUri?: string;
};

export const useSessionStore = create<{ accessToken: string | null }>(() => ({
  accessToken: null,
}));
let refreshing: Promise<string | null> | null = null;
let signingOut = false;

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
  if (signingOut) return Promise.resolve(null);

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
  if (signal?.aborted) throw new CanceledError();
  if (!token || signingOut) return null;

  const response = await request(token);
  if (response.status === 200) return response.data.data;

  if (signal?.aborted) throw new CanceledError();
  const current = useSessionStore.getState().accessToken;
  const renewed = current === token ? await refreshAccessToken() : current;
  if (!renewed) return null;

  const retry = await request(renewed);
  if (retry.status === 401) {
    if (!signingOut && useSessionStore.getState().accessToken === renewed) await clearSession();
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

export async function updateProfile({ avatarUri, ...input }: ProfileChanges) {
  const user = await requestUser((bearer) => {
    const config = userRequestConfig(bearer);
    if (!avatarUri) return api.patch('/user', input, config);

    // PHP parses uploaded files on POST. Laravel routes the request as PATCH.
    const body = new FormData() as FormData & {
      append(name: string, file: { uri: string; name: string; type: string }): void;
    };
    body.append('_method', 'PATCH');
    for (const [field, value] of Object.entries(input)) {
      if (value !== undefined) body.append(field, value ?? '');
    }
    body.append('avatar', { uri: avatarUri, name: 'profile.jpg', type: 'image/jpeg' });
    return api.post('/user', body, {
      ...config,
      headers: { ...config.headers, 'Content-Type': 'multipart/form-data' },
    });
  });
  if (!user) throw new Error('Sesi berakhir. Silakan masuk kembali.');
  return user;
}

export async function sendVerificationEmail() {
  const user = await requestUser((bearer) => api.post('/user/email/verification-notification', null, userRequestConfig(bearer)));
  if (!user) throw new Error('Sesi berakhir. Silakan masuk kembali.');
  return user;
}

type Credentials = { email: string; password: string };
export type SignInMethod =
  | ({ type: 'password' } & Credentials)
  | ({ type: 'register'; name: string; password_confirmation: string } & Credentials)
  | { type: 'google' }
  | { type: 'two-factor'; token: string; code: string; recovery: boolean };

export type SignInResult = 'signed-in' | 'cancelled' | { twoFactorToken: string };
type SignInResponse = Tokens | { two_factor_token: string };

export async function signIn(method: SignInMethod): Promise<SignInResult> {
  if (!__DEV__ && !laravelUrl.startsWith('https://')) {
    throw new Error('Masuk memerlukan koneksi HTTPS ke JIMUN.');
  }

  let response: AxiosResponse<SignInResponse>;
  switch (method.type) {
    case 'google': {
      const { data: challenge } = await api.post<{ client_id: string; nonce: string }>('/auth/mobile/google/challenge');
      const idToken = await selectGoogleAccount(challenge.client_id, challenge.nonce);
      if (!idToken) return 'cancelled';
      try {
        response = await api.post('/auth/mobile/google', { id_token: idToken, nonce: challenge.nonce });
      } finally {
        await clearGoogleSession();
      }
      break;
    }
    case 'two-factor': {
      const { token, code, recovery } = method;
      response = await api.post('/auth/mobile/two-factor', {
        two_factor_token: token,
        ...(recovery ? { recovery_code: code } : { code }),
      });
      break;
    }
    case 'register':
    case 'password': {
      const { type, ...input } = method;
      response = await api.post(type === 'register' ? '/auth/mobile/register' : '/auth/mobile/login', input);
      break;
    }
  }

  if ('two_factor_token' in response.data) return { twoFactorToken: response.data.two_factor_token };
  await saveTokens(response.data);
  return 'signed-in';
}

export async function signOut() {
  signingOut = true;
  try {
    await refreshing?.catch(() => undefined);
    const refreshToken = await SecureStore.getItemAsync(refreshKey);
    await clearSession();

    await Promise.all([
      clearGoogleSession(),
      refreshToken
        ? api.post('/auth/mobile/logout', { refresh_token: refreshToken }).catch(() => undefined)
        : undefined,
    ]);
  } finally {
    signingOut = false;
  }
}
