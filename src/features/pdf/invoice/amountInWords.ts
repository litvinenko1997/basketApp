import { rubleForm } from './rubleForm'
import { threeDigits } from './threeDigits'
const scales = [
  ['', '', ''],
  ['тысяча', 'тысячи', 'тысяч'],
  ['миллион', 'миллиона', 'миллионов'],
  ['миллиард', 'миллиарда', 'миллиардов'],
  ['триллион', 'триллиона', 'триллионов'],
] as const
export function amountInWords(amount: number) {
  const cents = Math.round(amount * 100)
  if (cents < 0 || !Number.isSafeInteger(cents)) return ''
  const rubles = Math.floor(cents / 100),
    kopecks = cents % 100
  const words: string[] = []
  let n = rubles
  for (let power = 0; n; power++, n = Math.floor(n / 1000)) {
    const group = n % 1000
    if (group) words.unshift(threeDigits(group, power === 1), rubleForm(group, scales[power]))
  }
  if (!words.length) words.push('ноль')
  words.push(
    rubleForm(rubles, ['рубль', 'рубля', 'рублей']),
    String(kopecks).padStart(2, '0'),
    rubleForm(kopecks, ['копейка', 'копейки', 'копеек']),
  )
  const text = words.filter(Boolean).join(' ')
  return text[0].toUpperCase() + text.slice(1)
}
