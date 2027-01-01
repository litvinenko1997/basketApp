import { Buffer } from 'node:buffer'
async function key(secret: string) {
  secret = secret?.trim()
  if (!/^[a-f0-9]{64}$/.test(secret)) throw Error('Missing encryption key')
  return crypto.subtle.importKey('raw', Buffer.from(secret, 'hex'), 'AES-GCM', false, [
    'encrypt',
    'decrypt',
  ])
}
export async function seal(secret: string, token: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await key(secret),
    new TextEncoder().encode(token),
  )
  return Buffer.concat([iv, Buffer.from(data)]).toString('base64')
}
export async function unseal(secret: string, encoded: string) {
  const data = Buffer.from(encoded, 'base64')
  return new TextDecoder().decode(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: data.subarray(0, 12) },
      await key(secret),
      data.subarray(12),
    ),
  )
}
