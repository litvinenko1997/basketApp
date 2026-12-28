export async function partHash(part: Uint8Array<ArrayBuffer>) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', part)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
}
