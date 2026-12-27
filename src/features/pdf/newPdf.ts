import { base64 } from '@/shared/lib/base64'
import { jsPDF } from 'jspdf'
import fontUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url'
export async function newPdf() {
  const font = await fetch(fontUrl)
  if (!font.ok) throw Error('Шрифт PDF недоступен. Обновите приложение при подключении к сети.')
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true })
  doc.addFileToVFS('DejaVuSans.ttf', base64(new Uint8Array(await font.arrayBuffer())))
  doc.addFont('DejaVuSans.ttf', 'DejaVu', 'normal')
  doc.setFont('DejaVu', 'normal')
  return doc
}
