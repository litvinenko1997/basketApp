import type { ClientRow } from '@/types/ClientRow'
import type { ClientSheet } from '@/types/ClientSheet'
import type { ClientColumns } from '@/types/ClientColumns'
import { Client } from '@/types/Client'
import { importGps } from './importGps'
import { importLocation } from './importLocation'
import { importPhones } from './importPhones'
export function parseClientRow(
  file: string,
  sheet: ClientSheet,
  header: number,
  fields: ClientColumns,
  row: ClientRow,
  today: string,
) {
  const columns = new Map<string, string[]>(),
    cells: [string, string, string][] = []
  for (const [i, role] of fields.entries()) {
    const value = (row.values[i] ?? '').trim(),
      url = row.links[i] || ''
    if (role === 'skip' || (!value && !url)) continue
    const title = sheet.rows[header].values[i] || 'Столбец ' + (i + 1)
    cells.push([title, row.values[i] ?? '', url])
    if (value) columns.set(role, [...(columns.get(role) ?? []), value])
  }
  const v = Object.fromEntries(Array.from(columns, ([k, values]) => [k, values[0]]))
  const name = v.name || v.outlet
  if (!name || /^(?:всего|итого|итог|итого точек)\s*[:\d]*$/i.test(name)) return
  if (row.values.every((v, i) => !v || v === sheet.rows[header].values[i])) return
  const location = importLocation(
    v.locality || '',
    v.localityType ||
      (/^город$/i.test(sheet.rows[header].values[fields.indexOf('locality')]?.trim()) ? 'Город' : ''),
    v.address || '',
    v.street || '',
    v.house || '',
  )
  const gps = importGps(
    v.gps,
    v.lat,
    v.lon,
    row.links[fields.indexOf('address')] ||
      cells.find((cell) => /rtext=|destination=/.test(cell[2]))?.[2] ||
      '',
  )
  const { phone, phones, warning } = importPhones(columns.get('phone') || [])
  const client = Client.parse({
    id: crypto.randomUUID(),
    created: today,
    stage: 'Знакомство',
    name,
    outlet: v.outlet || name,
    kind: v.kind || 'Не указан',
    contact: v.contact || '',
    position: v.position || '',
    phone,
    phones,
    ...location,
    gps,
    district: v.district || '',
    hours: v.hours || '',
    route: v.route || '',
    stop: v.stop || '',
    inn: v.inn || '',
    notes: columns.get('notes')?.join('\n') || '',
    schedule: 'По договорённости',
    term: 'Оплата сразу',
    days: 0,
    photo: '',
    source: { file, sheet: sheet.name, row: row.number, cells },
  })
  return {
    client,
    warning: !!(warning || (!client.address && !gps) || ((v.lat || v.lon || v.gps) && !gps)),
  }
}
