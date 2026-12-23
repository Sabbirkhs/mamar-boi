import { auth } from './firebase';

async function getIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('অ্যাডমিন লগইন প্রয়োজন');
  return user.getIdToken();
}

export async function compressImageToDataUrl(
  file: Blob,
  maxWidth = 900,
  quality = 0.78
): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', quality);
}

export async function uploadImageAsset(file: File | Blob): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('ছবির সাইজ ৫ এমবি-র বেশি হতে পারবে না');
  }
  try {
    const token = await getIdToken();
    const formData = new FormData();
    formData.append('file', file, file instanceof File ? file.name : 'cover.jpg');
    const resp = await fetch('/api/upload-image', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    if (resp.ok) {
      const json = (await resp.json()) as { url: string };
      return json.url;
    }
    const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
    if (resp.status === 400 || resp.status === 403 || resp.status === 413) {
      throw new Error(errJson.error || 'ছবি আপলোড অনুমোদিত নয়');
    }
  } catch (err) {
    // Re-throw explicit validation or auth errors; fallback only on transient network issues
    if (
      err instanceof Error &&
      (err.message.includes('অনুমোদিত') || err.message.includes('লগইন') || err.message.includes('৫ এমবি'))
    ) {
      throw err;
    }
  }
  // Fallback: compact compressed Data URL under Firestore doc budget
  return compressImageToDataUrl(file, 720, 0.72);
}

export async function uploadPdfAsset(file: File): Promise<{ url: string; sizeMb: string }> {
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('পিডিএফ ফাইলের সাইজ ২৫ এমবি-র বেশি হতে পারবে না');
  }
  const token = await getIdToken();
  const formData = new FormData();
  formData.append('file', file, file.name);
  const resp = await fetch('/api/upload-pdf', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const data = (await resp.json().catch(() => ({}))) as {
    url?: string;
    sizeMb?: string;
    error?: string;
  };
  if (!resp.ok || !data.url) {
    throw new Error(data.error || 'পিডিএফ আপলোড ব্যর্থ হয়েছে');
  }
  return { url: data.url, sizeMb: data.sizeMb || (file.size / (1024 * 1024)).toFixed(2) };
}
