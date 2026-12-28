export function importPhones(values: string[]) {
  const numbers = new Map<string, string>()
  let warning = false
  for (const raw of values)
    for (const part of raw.split(/[\r\n;,|/]+|\s+(?=\+\d)/)) {
      if (!part.trim() || /^(?:[-—–]|нет|не указан|н\/д)$/i.test(part.trim())) continue
      const text = part.replace(/[^\d+() -]/g, '').trim()
      const digits = text.replace(/\D/g, '').replace(/^8(?=\d{10}$)/, '7')
      if (digits.length < 5 || digits.length > 15 || text.length > 30 || !/^\+?[\d ()-]+$/.test(text)) {
        warning = true
        continue
      }
      if (!numbers.has(digits)) numbers.set(digits, text)
    }
  const [phone = '', ...others] = numbers.values()
  return { phone, phones: others.map((p) => ({ phone: p, position: '', name: '' })), warning }
}
