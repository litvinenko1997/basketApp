import { unzipSync } from 'fflate'
import { sheetXml } from './sheetXml'
import { readSheet } from './readSheet'
import { sheetRelations } from './sheetRelations'
import { excelString } from './excelString'
import type { ClientSheet } from '@/types/ClientSheet'
export function readWorkbook(bytes: Uint8Array) {
  let size = 0
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (
        !/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/(?:_rels\/)?[^/]+\.xml(?:\.rels)?)$/i.test(
          f.name,
        )
      )
        return false
      size += f.originalSize
      if (size > 35 * 1024 * 1024 || f.originalSize > 24 * 1024 * 1024)
        throw Error('Слишком большая книга Excel. Оставьте лист с клиентами.')
      return true
    },
  })
  if (!files['xl/workbook.xml']) throw Error('Не удалось прочитать XLSX. Сохраните книгу без пароля.')
  const names = sheetRelations(files['xl/_rels/workbook.xml.rels'])
  const strings = Array.from(
    sheetXml(files['xl/sharedStrings.xml']).getElementsByTagNameNS('*', 'si'),
    excelString,
  )
  const sheets: ClientSheet[] = []
  for (const s of sheetXml(files['xl/workbook.xml']).getElementsByTagNameNS('*', 'sheet')) {
    if (['hidden', 'veryHidden'].includes(s.getAttribute('state') || '')) continue
    const file = names.get(s.getAttribute('r:id') ?? '')
    if (!file) continue
    const path = file.startsWith('/') ? file.slice(1) : 'xl/' + file.replace(/^\.\//, '')
    if (!files[path]) continue
    const related = path.replace('worksheets/', 'worksheets/_rels/') + '.rels'
    const rows = readSheet(files[path], files[related], strings)
    if (rows.length) sheets.push({ name: s.getAttribute('name') || 'Лист', rows })
  }
  return sheets
}
