import * as Crypto from 'expo-crypto';
import { fetch } from 'expo/fetch';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

export const laravelUrl = (
  process.env.EXPO_PUBLIC_LARAVEL_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000')
).replace(/\/$/, '');
const callbackUrl = 'jimunexpo://auth/callback';
const refreshKey = 'jimun.refresh-token';

type Tokens = { access_token: string; refresh_token: string };
export type User = { id: number; name: string; email: string; email_verified_at: string | null };

let accessToken: string | null = null;
let refreshing: Promise<string | null> | null = null;

function api(path: string, options: RequestInit = {}) {
  return fetch(`${laravelUrl}/api/v1${path}`, {
    ...options,
    credentials: 'omit',
    headers: { Accept: 'application/json', ...options.headers },
  });
}

function post(path: string, data: Record<string, string>) {
  return api(`/auth/mobile/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

async function saveTokens(response: Response) {
  const tokens: Tokens = await response.json();
  await SecureStore.setItemAsync(refreshKey, tokens.refresh_token);
  accessToken = tokens.access_token;
  return accessToken;
}

function refreshAccessToken() {
  refreshing ??= (async () => {
    const refreshToken = await SecureStore.getItemAsync(refreshKey);
    if (!refreshToken) return null;

    const response = await post('refresh', { refresh_token: refreshToken });
    if (response.status === 401) {
      accessToken = null;
      await SecureStore.deleteItemAsync(refreshKey);
      return null;
    }
    if (!response.ok) throw new Error('Could not renew your session.');
    return saveTokens(response);
  })().finally(() => {
    refreshing = null;
  });

  return refreshing;
}

export async function loadUser(): Promise<User | null> {
  const token = accessToken ?? (await refreshAccessToken());
  if (!token) return null;

  const load = (bearer: string) =>
    api('/user', { headers: { Authorization: `Bearer ${bearer}` } });

  let response = await load(token);
  if (response.status === 401) {
    const renewed = accessToken !== token && accessToken ? accessToken : await refreshAccessToken();
    if (!renewed) return null;
    response = await load(renewed);
  }

  if (!response.ok) throw new Error('Could not load your account.');
  return (await response.json()).data;
}

export async function signIn(): Promise<User | null> {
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

  if (result.type !== 'success') return null;

  const { queryParams } = Linking.parse(result.url);
  const code = queryParams?.code;
  if (!result.url.startsWith(`${callbackUrl}?`) || typeof code !== 'string') {
    throw new Error('The sign-in link is invalid.');
  }

  const response = await post('exchange', { code, code_verifier: verifier });
  if (!response.ok) throw new Error('Sign-in could not be completed. Please start again.');

  await saveTokens(response);
  return loadUser();
}

export async function signOut() {
  await refreshing;
  const refreshToken = await SecureStore.getItemAsync(refreshKey);

  if (refreshToken) {
    const response = await post('logout', { refresh_token: refreshToken });
    if (!response.ok) throw new Error('Could not sign out. Please try again.');
  }

  await SecureStore.deleteItemAsync(refreshKey);
  accessToken = null;
}
