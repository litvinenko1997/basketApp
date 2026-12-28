import Papa from 'papaparse'
import type { ClientSheet } from '@/types/ClientSheet'
export async function readClientFile(file: File): Promise<ClientSheet[]> {
  if (file.size > 15 * 1024 * 1024) throw Error('Разделите файл на части до 15 МБ')
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (/\.xlsx$/i.test(file.name)) {
    const { readWorkbook } = await import('./readWorkbook')
    return readWorkbook(bytes)
  }
  if (!/\.(csv|tsv)$/i.test(file.name)) throw Error('Сохраните таблицу в формате XLSX или CSV')
  let text = new TextDecoder().decode(bytes)
  if (text.includes('\uFFFD')) text = new TextDecoder('windows-1251').decode(bytes)
  const parsed = Papa.parse<string[]>(text, { delimitersToGuess: [';', ',', '\t', '|'] })
  if (parsed.errors.some((e) => e.type === 'Quotes'))
    throw Error('В таблице остались незакрытые кавычки')
  if (parsed.data.length > 50000 || parsed.data.some((r) => r.length > 256))
    throw Error('В одном листе допустимо до 50 000 строк и 256 столбцов')
  return [
    {
      name: file.name,
      rows: parsed.data
        .map((values, i) => ({ number: i + 1, values, links: {} }))
        .filter((r) => r.values.some((v) => v.trim())),
    },
  ]
}
