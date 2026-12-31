const PUBLIC_RAW = 'https://raw.githubusercontent.com/litvinenko1997/basketApp/main/public'

/**
 * Читает JSON-файл из публичного репо basketApp/public без токена.
 * Возвращает распарсенный объект или null если файл не найден.
 */
export async function readPublicFile(filename: string): Promise<unknown> {
  const response = await fetch(`${PUBLIC_RAW}/${filename}`, { cache: 'no-store' })
  if (response.status === 404) return null
  if (!response.ok) throw Error(`Не удалось получить ${filename} из публичного репо`)
  try {
    return await response.json()
  } catch {
    throw Error(`Файл ${filename} повреждён или не является JSON`)
  }
}
