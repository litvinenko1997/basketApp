import type { PrintLine } from '@/types/PrintLine'
export function lineHeight(lines: PrintLine[]) {
  return lines.reduce((height, l) => height + l.height, 0)
}
