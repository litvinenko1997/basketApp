import type { jsPDF } from 'jspdf'
import { palette } from './palette'
import { putText } from './putText'
export function drawBrand(doc: jsPDF, x: number, y: number) {
  doc.setFillColor(palette.purple).roundedRect(x, y, 8.6, 8.6, 2.4, 2.4, 'F')
  doc.setDrawColor(palette.white).setFillColor(palette.white).setLineCap('round').setLineWidth(0.66)
  doc.line(x + 2.7, y + 3.8, x + 3.8, y + 2).line(x + 5.9, y + 3.8, x + 4.8, y + 2)
  doc.line(x + 1.6, y + 3.7, x + 7, y + 3.7)
  doc.lines(
    [
      [5.3, 0],
      [-0.65, 2.8],
      [-4, 0],
      [-0.65, -2.8],
    ],
    x + 1.65,
    y + 3.7,
    [1, 1],
    'F',
    true,
  )
  doc.setLineWidth(0.45).setDrawColor(palette.purple)
  doc.lines([[0.42, 0.84, 1.26, 0.84, 1.85, 0]], x + 3.4, y + 4.74, [1, 1], 'S')
  doc.setLineCap('butt')
  putText(doc, 'basket', x + 10.7, y + 6.1, 14.4, palette.ink, true)
}
