import { xml } from './xml'
export function cell(reference: string, value: string | number, header: boolean) {
  const style = header ? ' s="1"' : ''
  return typeof value === 'number' && Number.isFinite(value)
    ? `<c r="${reference}"${style}><v>${value}</v></c>`
    : `<c r="${reference}"${style} t="inlineStr"><is><t xml:space="preserve">${xml(String(value))}</t></is></c>`
}
