import type { ClientSheet } from '@/types/ClientSheet'
import type { ClientColumns } from '@/types/ClientColumns'
import { columnRole } from './columnRole'
export function detectColumns(sheet: ClientSheet, header: number): ClientColumns {
  const width = sheet.rows.reduce((w, r) => Math.max(w, r.values.length), 0)
  const fields: ClientColumns = Array.from({ length: width }, (_, i) =>
    columnRole(sheet.rows[header]?.values[i] || ''),
  )
  const sample = sheet.rows.slice(header + 1, header + 61)
  for (let i = 0; i < width; i++) {
    if (fields[i] !== 'extra') continue
    const values = sample.map((r) => r.values[i]?.trim()).filter(Boolean)
    if (!values.length) continue
    let role: ClientColumns[number] = 'extra'
    if (
      values.filter(
        (v) => /^(?:\+7|8|7|9)[\d ()-]{9,22}(?:\n|$)/.test(v) && v.replace(/\D/g, '').length >= 10,
      ).length >
      values.length * 0.6
    )
      role = 'phone'
    else if (
      !fields.includes('address') &&
      values.filter((v) => /^(ул\.|улица |пер\.|просп\.|шоссе )/i.test(v)).length > values.length * 0.6
    )
      role = 'address'
    else if (
      values.filter((v) => /\d\d?:\d\d\s*[-–—]\s*\d\d?:\d\d/.test(v)).length >
      values.length * 0.6
    )
      role = 'hours'
    else if (
      values.filter((v) => /^-?\d{1,2}\.\d+\s*[,; ]\s*-?\d{1,3}\.\d+$/.test(v)).length >
      values.length * 0.6
    )
      role = 'gps'
    else if (
      !fields.includes('outlet') &&
      !fields.includes('name') &&
      values.filter((v) => /^(ооо |ип |зао |магазин |кафе )/i.test(v)).length > values.length * 0.5
    )
      role = 'name'
    fields[i] = role
  }
  return fields
}
