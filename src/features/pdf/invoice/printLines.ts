import type { jsPDF } from 'jspdf'
import type { PrintLine } from '@/types/PrintLine'
import { palette } from './palette'
export function printLines(
  doc: jsPDF,
  value: string,
  width: number,
  size = 9,
  bold = false,
  color: string = palette.ink,
  step = size * 0.46,
): PrintLine[] {
  const text = value.trim().replace(/\r\n?/g, '\n').replace(/\t/g, '    ')
  if (!text) return []
  doc.setFont('DejaVu', bold ? 'bold' : 'normal').setFontSize(size)
  const lines: string[] = doc.splitTextToSize(text, width - 0.8)
  return lines.map((content) => ({ text: content, color, size, bold, height: step }))
}
