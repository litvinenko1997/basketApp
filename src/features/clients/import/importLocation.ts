export function importLocation(place: string, kind: string, raw: string, street: string, house: string) {
  const initialPlace = place
  const parts = raw.split(/\s*,\s*/).filter(Boolean)
  if (parts.length > 1 && /^\d{6}$/.test(parts[0])) parts.shift()
  if (place && parts[0]?.toLowerCase().replace(/^(?:г\.|с\.|город|село)\s*/, '') === place.toLowerCase())
    parts.shift()
  if (
    !place &&
    parts.length > 1 &&
    (/^(?:г\.|город |с\.|село |пос\.|пос[её]лок |станица |деревня )/i.test(parts[0]) ||
      (!/^\d/.test(parts[1]) && parts.length > 2 && !/^(?:стр|корп|к\.|офис)/i.test(parts[2])))
  )
    place = parts.shift()!
  const original = place
  const prefix = place.match(
    /^(г\.|город|с\.|село|пос\.|пос[её]лок|деревня|станица|хутор|ст-ца|х\.)(?:\s+|(?<=\.))(.+)$/i,
  )
  if (prefix) {
    const types: Record<string, string> = {
      'г.': 'Город',
      город: 'Город',
      'с.': 'Село',
      село: 'Село',
      'пос.': 'Посёлок',
      поселок: 'Посёлок',
      посёлок: 'Посёлок',
      деревня: 'Деревня',
      станица: 'Станица',
      'ст-ца': 'Станица',
      'х.': 'Хутор',
      хутор: 'Хутор',
    }
    kind = types[prefix[1].toLowerCase()] || kind
    place = prefix[2]
  }
  if (!street && parts.length === 1 && !house) {
    const split = parts[0].match(/^(.+?)\s+(?:д\.?\s*)?(\d+[а-яa-z]?(?:[\/-]\d+[а-яa-z]?)?)$/i)
    if (split) {
      street = split[1]
      house = split[2]
    }
  }
  street = street || parts[0] || ''
  house =
    house ||
    parts
      .slice(1)
      .join(', ')
      .replace(/^д\.\s*/i, '')
  const addr = raw || [street, house].filter(Boolean).join(', ')
  return {
    locality: place,
    localityType: kind || 'Не указан',
    street,
    house,
    address:
      (!initialPlace && raw) ||
      (place &&
        addr
          .split(',')[0]
          .trim()
          .toLowerCase()
          .replace(/^(?:г\.|с\.|город |село )\s*/, '') === place.toLowerCase())
        ? addr
        : [original, addr].filter(Boolean).join(', '),
  }
}
