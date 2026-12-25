import { Directory, File } from 'expo-file-system';
import { StorageAccessFramework } from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';

const folderName = 'JIMUN';
const folderKey = 'jimun.downloads.folder';
let folder: Directory | undefined;

function isJimunFolder({ uri }: Directory) {
  return /(?:^|[:/])downloads?\/jimun\/?$/i.test(decodeURIComponent(uri));
}

function isDownloadsFolder({ uri }: Directory) {
  return /(?:^|[:/])downloads?\/?$/i.test(decodeURIComponent(uri));
}

async function pickJimunFolder() {
  const android = process.env.EXPO_OS === 'android';
  let picked: Directory;
  try {
    picked = await Directory.pickDirectoryAsync(android
      ? StorageAccessFramework.getUriForDirectoryInRoot('Download') : undefined);
  } catch (error) {
    if (/pick(?:er|ing).*cancell?ed/i.test(String(error))) return null;
    throw new Error('Pemilih folder tidak bisa dibuka. Coba lagi.');
  }

  if (isJimunFolder(picked)) return picked;
  if (!isDownloadsFolder(picked)) throw new Error('Pilih Downloads atau folder JIMUN di dalamnya.');

  if (!android) {
    const destination = new Directory(picked, folderName);
    destination.create({ idempotent: true });
    return destination;
  }

  const existing = picked.list().find((entry): entry is Directory => entry instanceof Directory && isJimunFolder(entry));
  return existing ?? picked.createDirectory(folderName);
}

async function findJimunFolder() {
  try {
    if (folder?.exists) return folder;
    const stored = process.env.EXPO_OS === 'android' ? await SecureStore.getItemAsync(folderKey) : null;
    if (stored) {
      const destination = new Directory(stored);
      if (isJimunFolder(destination) && destination.exists) return (folder = destination);
    }
  } catch {
    // A moved folder or a revoked permission needs a new pick.
  }
  folder = undefined;
}

export async function chooseJimunFolder() {
  const destination = await pickJimunFolder();
  if (!destination) return false;

  folder = destination;
  if (process.env.EXPO_OS === 'android') await SecureStore.setItemAsync(folderKey, destination.uri).catch(() => undefined);
  return true;
}

async function getJimunFolder() {
  const current = await findJimunFolder();
  if (current) return current;
  if (!await chooseJimunFolder()) return undefined;
  return folder;
}

export async function saveJimunFile(name: string, mimeType: string, bytes: Uint8Array) {
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(name) || bytes.length === 0) throw new Error('File tidak valid.');
  const destination = await getJimunFolder();
  if (!destination) return false;

  const android = process.env.EXPO_OS === 'android';
  try {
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
    folder = undefined;
    if (android) await SecureStore.deleteItemAsync(folderKey).catch(() => undefined);
    throw new Error('File belum bisa disimpan. Periksa akses folder dan ruang penyimpanan.');
  }

  return true;
}

export type JimunPhoto = { uri: string; name: string; modified: number };
export const jimunPhotosKey = ['jimun', 'photos'] as const;

function photoName(file: File) {
  const name = file.name;
  return /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i.test(name) ? name : null;
}

export async function loadJimunPhotos(): Promise<JimunPhoto[] | null> {
  const destination = await findJimunFolder();
  if (!destination) return null;

  const photos = destination.list().flatMap((entry) => {
    if (!(entry instanceof File)) return [];
    const name = photoName(entry);
    return name ? [{ uri: entry.uri, name, modified: entry.modificationTime ?? 0 }] : [];
  });
  return photos.sort((a, b) => b.modified - a.modified || a.name.localeCompare(b.name));
}

export async function deleteJimunPhoto(uri: string) {
  const destination = await findJimunFolder();
  const file = destination?.list().find((entry): entry is File => entry instanceof File && entry.uri === uri);
  if (!file || !photoName(file)) throw new Error('Foto sudah tidak tersedia di folder JIMUN.');

  try {
    file.delete();
    if (file.exists) throw new Error();
  } catch {
    throw new Error('Foto belum bisa dihapus. Periksa akses folder.');
  }
}
