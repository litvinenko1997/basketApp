import type { jsPDF } from 'jspdf'
import type { PrintLine } from '@/types/PrintLine'
import { putText } from './putText'
export function printRow(doc: jsPDF, line: PrintLine, x: number, y: number, width: number) {
  putText(doc, line.text, x, y + line.size * 0.331, line.size, line.color, line.bold, 'left', width)
  return y + line.height
}
