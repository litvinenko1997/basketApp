import type { jsPDF } from 'jspdf'
import { palette } from './palette'
export function putText(
  doc: jsPDF,
  value: string,
  x: number,
  baseline: number,
  size = 9,
  color: string = palette.ink,
  bold = false,
  align: 'left' | 'right' | 'center' = 'left',
  maxWidth?: number,
) {
  if (!value) return
  doc
    .setFont('DejaVu', bold ? 'bold' : 'normal')
    .setFontSize(size)
    .setTextColor(color)
  const width = doc.getTextWidth(value)
  const scale = maxWidth && width > maxWidth ? maxWidth / width : 1
  const left = x - (align === 'right' ? width * scale : align === 'center' ? (width * scale) / 2 : 0)
  doc.text(value, left, baseline, { horizontalScale: scale })
}
