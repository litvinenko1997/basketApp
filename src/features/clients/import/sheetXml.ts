export function sheetXml(data?: Uint8Array) {
  const xml = data ? new TextDecoder().decode(data) : '<empty/>'
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Неподдерживаемая структура книги')
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagNameNS('*', 'parsererror').length) throw Error('Повреждён файл Excel')
  return doc
}
