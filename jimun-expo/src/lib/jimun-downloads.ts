import { requireOptionalNativeModule } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

const folderName = 'JIMUN';
const folderKey = 'jimun.downloads.folder';
const downloads = process.env.EXPO_OS === 'android'
  ? requireOptionalNativeModule<{
    isAvailable(): boolean;
    save(name: string, mimeType: string, bytes: Uint8Array): Promise<void>;
    list(): Promise<JimunPhoto[]>;
    remove(id: number): Promise<void>;
  }>('JimunDownloads')
  : null;
const sharedDownloads = downloads?.isAvailable() ? downloads : null;
const appFolder = () => new Directory(Paths.document, folderName);

async function findLegacyDownloadsFolder() {
  if (process.env.EXPO_OS !== 'android') return;
  try {
    // Upgraded installs can still read photos written with their original Downloads permission.
    const uri = await SecureStore.getItemAsync(folderKey);
    if (uri && /(?:^|[:/])downloads?\/jimun\/?$/i.test(decodeURIComponent(uri))) {
      const destination = new Directory(uri);
      if (destination.exists) return destination;
    }
  } catch {
    // An inaccessible folder falls back to the default destination.
  }
}

export async function saveJimunFile(name: string, mimeType: string, bytes: Uint8Array) {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(name) || bytes.length === 0) throw new Error('File tidak valid.');
  const legacy = await findLegacyDownloadsFolder();

  try {
    if (!legacy && sharedDownloads) {
      await sharedDownloads.save(name, mimeType, bytes);
      return true;
    }

    const destination = legacy ?? appFolder();
    if (!legacy) destination.create({ idempotent: true });
    const file = destination.createFile(name, mimeType);
    try {
      await file.write(bytes);
    } catch (error) {
      if (file.exists) {
        try { file.delete(); } catch { /* Preserve the write error. */ }
      }
      throw error;
    }
  } catch {
    throw new Error('File belum bisa disimpan. Periksa akses folder dan ruang penyimpanan.');
  }

  return true;
}

export type JimunPhoto = { uri: string; name: string; modified: number };
export const jimunPhotosKey = ['jimun', 'photos'] as const;

function isPhoto(name: string) {
  return /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i.test(name);
}

export async function loadJimunPhotos(): Promise<JimunPhoto[]> {
  const legacy = await findLegacyDownloadsFolder();
  const destination = legacy ?? appFolder();
  const photos = !legacy && sharedDownloads
    ? (await sharedDownloads.list()).filter(({ name }) => isPhoto(name))
    : destination.exists ? destination.list().flatMap((entry) => {
      if (!(entry instanceof File) || !isPhoto(entry.name)) return [];
      return [{ uri: entry.uri, name: entry.name, modified: entry.modificationTime ?? 0 }];
    }) : [];
  return photos.sort((a, b) => b.modified - a.modified || a.name.localeCompare(b.name));
}

export async function deleteJimunPhoto(uri: string) {
  try {
    const legacy = await findLegacyDownloadsFolder();
    if (!legacy && sharedDownloads) {
      const photo = (await sharedDownloads.list()).find((entry) => entry.uri === uri && isPhoto(entry.name));
      if (!photo) throw new Error();
      await sharedDownloads.remove(Number(photo.uri.split('/').pop()));
      return;
    }

    const destination = legacy ?? appFolder();
    const file = destination.list().find((entry): entry is File => entry instanceof File && entry.uri === uri);
    if (!file || !isPhoto(file.name)) throw new Error();
    file.delete();
    if (file.exists) throw new Error();
  } catch {
    throw new Error('Foto belum bisa dihapus. Periksa akses folder.');
  }
}
