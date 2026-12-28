export function excelString(node: Element) {
  return Array.from(node.getElementsByTagNameNS('*', 't'), (e) => e.textContent ?? '')
    .join('')
    .replace(/_x000D_\n?/gi, '\n')
}
