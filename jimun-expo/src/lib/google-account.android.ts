import Constants, { ExecutionEnvironment } from 'expo-constants';

export async function clearGoogleSession() {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;

  try {
    const { GoogleOneTapSignIn } = await import('react-native-nitro-google-signin');
    await GoogleOneTapSignIn.signOut();
  } catch {
    // A provider cleanup failure must not keep the JIMUN session signed in.
  }
}

export async function selectGoogleAccount(clientId: string, nonce: string): Promise<string | null> {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    throw new Error('Masuk dengan Google memerlukan build JIMUN untuk Android.');
  }

  const {
    GoogleOneTapSignIn,
    isCancelledResponse,
    isErrorWithCode,
    isNoSavedCredentialFoundResponse,
    isSuccessResponse,
    statusCodes,
  } = await import('react-native-nitro-google-signin').catch(() => {
    throw new Error('Perbarui build JIMUN untuk masuk dengan Google.');
  });

  try {
    await GoogleOneTapSignIn.checkPlayServices(false);
    await clearGoogleSession();
    GoogleOneTapSignIn.configure({ webClientId: clientId, nonce, autoSelectOnSignIn: false });

    let result = await GoogleOneTapSignIn.createAccount();
    if (isNoSavedCredentialFoundResponse(result)) result = await GoogleOneTapSignIn.presentExplicitSignIn();
    if (isCancelledResponse(result)) return null;
    if (isSuccessResponse(result) && result.data.idToken) return result.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new Error('Aktifkan atau perbarui Google Play Services, lalu coba lagi.');
    }

    throw new Error('Pemilih akun Google belum bisa dibuka. Coba lagi.');
  }

  throw new Error('Akun Google belum tersedia. Tambahkan akun di pengaturan Android.');
}
