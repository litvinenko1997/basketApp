import type { ClientRow } from '@/types/ClientRow'
import { sheetColumn } from './sheetColumn'
import { excelString } from './excelString'
import { sheetXml } from './sheetXml'
import { sheetRelations } from './sheetRelations'
export function readSheet(data: Uint8Array, related: Uint8Array | undefined, strings: string[]) {
  const xml = sheetXml(data),
    rows: ClientRow[] = [],
    refs = sheetRelations(related)
  const links = new Map<string, string>()
  for (const e of xml.getElementsByTagNameNS('*', 'hyperlink')) {
    const href = refs.get(e.getAttribute('r:id') || '')
    if (href && /^https?:\/\//i.test(href)) links.set(e.getAttribute('ref') || '', href)
    else if (e.getAttribute('location'))
      links.set(e.getAttribute('ref') || '', '#' + e.getAttribute('location'))
  }
  let n = 0
  for (const row of xml.getElementsByTagNameNS('*', 'row')) {
    const values: string[] = [],
      targets: Record<number, string> = {}
    for (const cell of row.getElementsByTagNameNS('*', 'c')) {
      const ref = cell.getAttribute('r') ?? '',
        i = ref ? sheetColumn(ref) : values.length
      const type = cell.getAttribute('t')
      const raw = cell.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? ''
      const v = type === 's' ? strings[Number(raw)] : type === 'inlineStr' ? excelString(cell) : raw
      const url = links.get(ref)
      if (!v && !url) continue
      if (i < 0 || i > 255 || rows.length >= 50000 || ++n > 400000)
        throw Error('Разделите лист на части до 50 000 строк, 256 столбцов и 400 000 ячеек')
      values[i] = v ?? ''
      if (url) targets[i] = url
    }
    if (values.length)
      rows.push({ number: Number(row.getAttribute('r')) || rows.length + 1, values, links: targets })
  }
  return rows
}
