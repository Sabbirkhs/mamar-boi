function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function sha256Hex(text: string): Promise<string> {
  const normalized = text.trim();
  const data = new TextEncoder().encode(normalized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function deriveAesKey(code: string, usages: KeyUsage[]): Promise<CryptoKey> {
  const data = new TextEncoder().encode(code.trim());
  const rawHash = await crypto.subtle.digest('SHA-256', data);
  return crypto.subtle.importKey('raw', rawHash, { name: 'AES-GCM' }, false, usages);
}

export async function encryptSecretUrl(
  secretUrl: string,
  code: string
): Promise<{ encryptedUrl: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(code, ['encrypt']);
  const encoded = new TextEncoder().encode(secretUrl.trim());
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encoded
  );
  return {
    encryptedUrl: toBase64(new Uint8Array(cipherBuffer)),
    iv: toBase64(iv),
  };
}

export async function decryptSecretUrl(
  encryptedUrl: string,
  ivB64: string,
  code: string
): Promise<string> {
  const key = await deriveAesKey(code, ['decrypt']);
  const iv = fromBase64(ivB64);
  const cipher = fromBase64(encryptedUrl);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    cipher.buffer as ArrayBuffer
  );
  return new TextDecoder().decode(plainBuf);
}

export function generateRandomAccessCode(prefix = 'DP'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rand = new Uint8Array(8);
  crypto.getRandomValues(rand);
  let body = '';
  for (let i = 0; i < rand.length; i++) {
    body += chars[rand[i] % chars.length];
    if (i === 3) body += '-';
  }
  return `${prefix}-${body}`;
}
