import { sheetXml } from './sheetXml'
export function sheetRelations(data?: Uint8Array) {
  return new Map(
    Array.from(
      sheetXml(data).getElementsByTagNameNS('*', 'Relationship'),
      (e) => [e.getAttribute('Id') || '', e.getAttribute('Target') || ''] as const,
    ),
  )
}
