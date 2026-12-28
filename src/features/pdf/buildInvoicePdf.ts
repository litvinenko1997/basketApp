import type { PdfInput } from '@/types/PdfInput'
import type { InvoiceCanvas } from '@/types/InvoiceCanvas'
import { base64 } from '@/shared/lib/base64'
import { newPdf } from './newPdf'
import { invoiceGroups } from './invoice/invoiceGroups'
import { drawInvoiceHeader } from './invoice/drawInvoiceHeader'
import { drawParties } from './invoice/drawParties'
import { drawGoods } from './invoice/drawGoods'
import { drawInvoiceDetails } from './invoice/drawInvoiceDetails'
import { drawFooter } from './invoice/drawFooter'
export async function buildInvoicePdf(input: PdfInput) {
  const doc = await newPdf(true)
  doc.setProperties({
    title: input.title + ' № ' + input.number,
    subject: input.buyer.name,
    author: input.seller.company || input.seller.agent,
    creator: 'basket',
  })
  const page: InvoiceCanvas = { doc, input, y: 14 }
  const groups = invoiceGroups(input)
  drawInvoiceHeader(page)
  drawParties(page)
  drawGoods(page, groups)
  drawInvoiceDetails(page, groups)
  drawFooter(page)
  return base64(new Uint8Array(doc.output('arraybuffer')))
}
