import type { Invoice } from '@/types/Invoice'
export function pdfFile(doc: Invoice) {
  if (!doc.pdf) throw Error('Файл недоступен')
  const bytes = Uint8Array.from(atob(doc.pdf), (s) => s.charCodeAt(0))
  return new File(
    [bytes],
    doc.kind === 'statement'
      ? 'Акт-сверки-' + doc.number + '.pdf'
      : doc.kind === 'return'
        ? 'Возврат-' + doc.number + '.pdf'
        : 'Накладная-' + doc.number + '.pdf',
    { type: 'application/pdf' },
  )
}
