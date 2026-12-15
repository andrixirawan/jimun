import Constants, { ExecutionEnvironment } from 'expo-constants';

export async function selectGoogleAccount(clientId: string, nonce: string): Promise<string | null> {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    throw new Error('Masuk dengan Google memerlukan build JIMUN untuk Android.');
  }

  const { GoogleOneTapSignIn, isCancelledResponse, isErrorWithCode, isSuccessResponse, statusCodes } =
    await import('react-native-nitro-google-signin').catch(() => {
      throw new Error('Perbarui build JIMUN untuk menggunakan masuk dengan Google.');
    });

  try {
    GoogleOneTapSignIn.configure({ webClientId: clientId, nonce, autoSelectOnSignIn: false });
    await GoogleOneTapSignIn.checkPlayServices(false);

    const result = await GoogleOneTapSignIn.presentExplicitSignIn();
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
