import type { jsPDF } from 'jspdf'
import type { PdfInput } from '@/types/PdfInput'
export interface InvoiceCanvas {
  doc: jsPDF
  input: PdfInput
  y: number
}
