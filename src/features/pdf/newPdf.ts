import { jsPDF } from 'jspdf'
import { loadPdfFont } from '@/features/pdf/loadPdfFont'
import regularUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url'
import boldUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url'
export async function newPdf(
  withBold = false,
  orientation: 'portrait' | 'landscape' = 'portrait',
  format: 'a4' | [number, number] = 'a4',
) {
  const [regular, bold] = await Promise.all([
    loadPdfFont(regularUrl),
    withBold ? loadPdfFont(boldUrl) : undefined,
  ])
  const doc = new jsPDF({
    unit: 'mm',
    format,
    orientation,
    compress: true,
    putOnlyUsedFonts: true,
  })
  doc.addFileToVFS('DejaVuSans.ttf', regular)
  doc.addFont('DejaVuSans.ttf', 'DejaVu', 'normal')
  if (bold) {
    doc.addFileToVFS('DejaVuSans-Bold.ttf', bold)
    doc.addFont('DejaVuSans-Bold.ttf', 'DejaVu', 'bold')
  }
  doc.setFont('DejaVu', 'normal')
  doc.setLanguage('ru')
  return doc
}
