import type { jsPDF } from 'jspdf'
import { palette } from './palette'
export function rule(doc: jsPDF, y: number, x1 = 14, x2 = 196, color: string = palette.line) {
  doc.setDrawColor(color).setLineWidth(0.24).line(x1, y, x2, y)
}
