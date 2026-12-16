export async function selectGoogleAccount(_clientId: string, _nonce: string): Promise<string | null> {
  throw new Error('Pemilih akun Google tersedia di Android.');
}

export async function clearGoogleSession() {}
