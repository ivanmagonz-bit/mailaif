/**
 * Cifrado de copias con WebCrypto (plan §2): PBKDF2-SHA256 (600.000 iteraciones) para derivar
 * una clave AES-GCM de 256 bits desde la contraseña. Sal de 16 bytes e IV de 12 bytes aleatorios
 * por copia. AES-GCM autentica: una contraseña errónea o un archivo alterado fallan al descifrar.
 */

export const PBKDF2_ITERATIONS = 600_000

export interface EncryptedBlob {
  kdf: { name: 'PBKDF2'; hash: 'SHA-256'; iterations: number; salt: string }
  cipher: { name: 'AES-GCM'; iv: string }
  data: string
}

export class WrongPasswordError extends Error {
  constructor() {
    super('Contraseña incorrecta o archivo dañado')
    this.name = 'WrongPasswordError'
  }
}

const enc = new TextEncoder()
const dec = new TextDecoder()

export function toBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function deriveKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptText(
  plain: string,
  password: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<EncryptedBlob> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(password, salt, iterations)
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain)),
  )
  return {
    kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt: toBase64(salt) },
    cipher: { name: 'AES-GCM', iv: toBase64(iv) },
    data: toBase64(cipher),
  }
}

export async function decryptText(blob: EncryptedBlob, password: string): Promise<string> {
  if (blob.kdf.name !== 'PBKDF2' || blob.kdf.hash !== 'SHA-256' || blob.cipher.name !== 'AES-GCM') {
    throw new Error('Formato de cifrado no compatible')
  }
  if (blob.kdf.iterations < 100_000 && import.meta.env.MODE !== 'test') {
    throw new Error('Copia con parámetros de cifrado inseguros')
  }
  const key = await deriveKey(password, fromBase64(blob.kdf.salt), blob.kdf.iterations)
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(blob.cipher.iv) },
      key,
      fromBase64(blob.data),
    )
    return dec.decode(plain)
  } catch {
    throw new WrongPasswordError()
  }
}
