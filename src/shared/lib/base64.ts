export function base64(bytes: Uint8Array) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 24576)
    out += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)))
  return out
}
