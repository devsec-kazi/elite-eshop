import { FirebaseError } from 'firebase/app';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { storage } from '../../lib/firebase';

const MAX_BYTES = 1024 * 1024; // 1 MB maximum stored image size
const MAX_DIMENSION = 1600;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => resolve(img);
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function canvasToWebP(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('WebP compression failed in this browser.'));
        else resolve(blob);
      },
      'image/webp',
      quality
    );
  });
}

export async function compressImageToWebP(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ blob: Blob; sizeBytes: number }> {
  if (!file.type.startsWith('image/')) throw new Error('Please select a valid image file.');

  onProgress?.(10);
  const img = await loadImageElement(file);
  onProgress?.(28);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.9;
  let blob = await canvasToWebP(canvas, quality);
  onProgress?.(45);

  while (blob.size > MAX_BYTES && quality > 0.3) {
    quality = Math.max(0.3, quality - 0.1);
    blob = await canvasToWebP(canvas, quality);
  }

  while (blob.size > MAX_BYTES && canvas.width > 320 && canvas.height > 320) {
    canvas.width = Math.max(320, Math.round(canvas.width * 0.8));
    canvas.height = Math.max(320, Math.round(canvas.height * 0.8));
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    blob = await canvasToWebP(canvas, 0.3);
  }

  if (blob.size > MAX_BYTES) throw new Error('Could not compress this image to 1 MB or smaller.');

  onProgress?.(60);
  return { blob, sizeBytes: blob.size };
}

function getUploadErrorMessage(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : '';
  const serverResponse = error instanceof FirebaseError ? error.serverResponse : undefined;
  const detail = typeof serverResponse === 'string' && serverResponse.trim()
    ? ` Server: ${serverResponse.trim().slice(0, 240)}`
    : '';

  switch (code) {
    case 'storage/unauthorized':
      return 'Upload permission denied. Sign in with an active owner/manager account, then publish the current Firebase Storage rules.';
    case 'storage/unauthenticated':
      return 'Your admin session has expired. Sign in again and retry the upload.';
    case 'storage/bucket-not-found':
    case 'storage/project-not-found':
      return 'Firebase Storage bucket was not found. Check that Storage is enabled in the configured Firebase project and that its bucket name matches firebase-applet-config.json.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota has been exceeded. Check the Firebase/Google Cloud billing and Storage quota.';
    case 'storage/retry-limit-exceeded':
      return 'The upload could not reach Firebase Storage. Check your internet connection, browser extensions, and Storage CORS/network access, then retry.';
    case 'storage/canceled':
      return 'The upload was cancelled. Please try again.';
    default: {
      const message = error instanceof Error ? error.message : 'Unknown Firebase Storage error.';
      return `Image upload failed${code ? ` (${code})` : ''}: ${message}${detail}`;
    }
  }
}

export async function uploadCompressedWebP(
  file: File,
  folder: 'products' | 'banners' | 'categories' | 'universities' | 'branding',
  onProgress?: (pct: number) => void
): Promise<{ url: string; sizeKB: number }> {
  const { blob, sizeBytes } = await compressImageToWebP(file, onProgress);
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const storageRef = ref(storage, `${folder}/${Date.now()}_${baseName}.webp`);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, blob, {
      contentType: 'image/webp',
      cacheControl: 'public,max-age=31536000',
    });

    task.on(
      'state_changed',
      (snap) => {
        if (snap.totalBytes > 0) {
          const uploadPct = Math.round((snap.bytesTransferred / snap.totalBytes) * 40);
          onProgress?.(Math.min(99, 60 + uploadPct));
        }
      },
      (error) => reject(new Error(getUploadErrorMessage(error))),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          onProgress?.(100);
          resolve({ url, sizeKB: Math.ceil(sizeBytes / 1024) });
        } catch (error) {
          reject(new Error(getUploadErrorMessage(error)));
        }
      }
    );
  });
}
