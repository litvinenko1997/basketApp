import { base64 } from '@/shared/lib/base64'
const fonts = new Map<string, Promise<string>>()
export async function loadPdfFont(url: string) {
  const cached = fonts.get(url)
  if (cached) return cached
  const request = fetch(url)
    .then(async (response) => {
      if (!response.ok) throw Error('Шрифт PDF недоступен. Обновите приложение при подключении к сети.')
      return base64(new Uint8Array(await response.arrayBuffer()))
    })
    .catch((error: unknown) => {
      fonts.delete(url)
      throw error
    })
  fonts.set(url, request)
  return request
}
