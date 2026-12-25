import { randomUUID } from 'expo-crypto';
import { fetch } from 'expo/fetch';
import { File } from 'expo-file-system';

import { saveJimunFile } from './jimun-downloads';

const maxPhotoBytes = 5 * 1024 * 1024;

async function photoBytes(uri: string) {
  if (/^(file|content):\/\//i.test(uri)) {
    const file = new File(uri);
    if (file.size > maxPhotoBytes) throw new Error('Ukuran foto melebihi 5 MB.');
    return file.bytes();
  }
  if (!/^https?:\/\//i.test(uri)) throw new Error('Alamat foto tidak valid.');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const response = await fetch(uri, { signal: controller.signal });
    if (!response.ok) throw new Error('Unduhan foto gagal. Coba lagi.');
    if (Number(response.headers.get('content-length')) > maxPhotoBytes) throw new Error('Ukuran foto melebihi 5 MB.');
    return await response.bytes();
  } finally {
    clearTimeout(timeout);
  }
}

export async function saveProfilePhoto(uri: string) {
  const bytes = await photoBytes(uri);
  if (bytes.length > maxPhotoBytes) throw new Error('Ukuran foto melebihi 5 MB.');

  const header = (offset: number, values: number[]) => values.every((value, index) => bytes[offset + index] === value);
  const extension = header(0, [255, 216, 255]) ? 'jpeg'
    : header(0, [137, 80, 78, 71, 13, 10, 26, 10]) ? 'png'
    : header(0, [82, 73, 70, 70]) && header(8, [87, 69, 66, 80]) ? 'webp'
    : undefined;
  if (!extension) throw new Error('Foto harus berformat JPEG, PNG, atau WebP.');

  const date = new Date().toISOString().slice(0, 10);
  const name = `foto-profil-${date}-${randomUUID().slice(0, 8)}.${extension}`;
  return saveJimunFile(name, `image/${extension}`, bytes);
}
