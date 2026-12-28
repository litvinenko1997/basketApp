import type { ClientColumns } from '@/types/ClientColumns'
export function columnRole(raw: string): ClientColumns[number] {
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .trim()
  if (!s) return 'extra'
  if (
    /^(телефон|тел\b|тел |тел$|моб|номер телефона|номер для связи|phone|mobile|whatsapp|contacts?$|доп телефон|контактный тел|телеф|основной тел)/.test(
      s,
    )
  )
    return 'phone'
  if (/^(должност|роль|position)/.test(s)) return 'position'
  if (/^(контакт|фио|ф и о|лпр|представител|директор|менеджер|закупщик|ответствен|имя контакт)/.test(s))
    return 'contact'
  if (/^(тип (нас|посел)|вид (нп|нас)|тип нп)/.test(s)) return 'localityType'
  if (/^(насел|нас п|н п$|нп$|город|село|поселок|место|locality|city|town)/.test(s)) return 'locality'
  if (/^(район|округ|сектор|территор|зона|district)/.test(s)) return 'district'
  if (
    /^(адрес|местонахожд|фактический адрес|полный адрес|address|улица и дом|улица дом|юр адрес)/.test(s)
  )
    return 'address'
  if (/^(улица|ул$|street)/.test(s)) return 'street'
  if (/^(дом|номер дома|д$|house|building)/.test(s)) return 'house'
  if (/^(рейс|маршрут|route|направление|номер рейса)/.test(s)) return 'route'
  if (/^(останов|номер остановки|очередность|порядок|stop)/.test(s)) return 'stop'
  if (/^(режим|график работы|часы|время работы|hours|opening)/.test(s)) return 'hours'
  if (/^(тип|категор|вид|класс|сегмент|формат|category|type)/.test(s)) return 'kind'
  if (/^(инн|inn|tax id)/.test(s)) return 'inn'
  if (/^(координ|gps|coordinates)/.test(s)) return 'gps'
  if (/^(широт|lat)/.test(s)) return 'lat'
  if (/^(долгот|lng|lon)/.test(s)) return 'lon'
  if (/^(комментар|описание|примечание|заметк|notes|comment)/.test(s)) return 'notes'
  if (
    /^(название|наименование|имя) (точки|тт|магазина|торговой|объекта)|^(магазин|точка|торговая точка|тт$|outlet|store)/.test(
      s,
    )
  )
    return 'outlet'
  if (
    /^(наим|назван|юр лицо|клиент|контрагент|компан|организац|предприяти|фирма|покупател|партнер|ип ооо|имя$|name|customer|client|company)/.test(
      s,
    )
  )
    return 'name'
  return 'extra'
}
