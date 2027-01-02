import { Client } from '@/types/Client'
import { commitContact } from './commitContact'
import { day } from '@/shared/lib/day'
import { visitValues } from './visitValues'
import { ReturnOptions } from '@/types/ReturnResolution'
import { DEFAULT_EXCHANGE_WINDOW_DAYS } from '@/entities/orders/exchangeWindow'
export async function saveClient(form: HTMLFormElement, photo: string, previous?: Client) {
  const data = new FormData(form)
  const returnOptions = ReturnOptions.parse(data.getAll('returnOptions').map(String))
  const v = Object.fromEntries(data)
  const phones = data.getAll('extraPhone').map((phone, i) => ({
    phone,
    name: data.getAll('extraName')[i],
    position: data.getAll('extraPosition')[i],
  }))
  const addressIds = data.getAll('deliveryAddressId').map(String)
  const addressLabels = data.getAll('deliveryAddressLabel').map(String)
  const addresses = data.getAll('deliveryAddress').map(String)
  const addressGps = data.getAll('deliveryAddressGps').map(String)
  const deliveryAddresses = addressIds.map((id, index) => ({
    id,
    label: addressLabels[index] ?? '',
    address: addresses[index] ?? '',
    gps: addressGps[index] ?? '',
  }))
  const numbers = [v.phone, ...phones.map((p) => p.phone)].map((n) =>
    String(n)
      .replace(/\D/g, '')
      .replace(/^8(?=\d{10}$)/, '7'),
  )
  if (new Set(numbers).size !== numbers.length) throw Error('Телефон указан дважды')
  for (const key of ['weekday', 'extraPhone', 'extraName', 'extraPosition']) delete v[key]
  for (const key of [
    'deliveryAddressId',
    'deliveryAddressLabel',
    'deliveryAddress',
    'deliveryAddressGps',
  ])
    delete v[key]
  delete v.sample
  delete v.sampleQty
  delete v.result
  delete v.returnOptions
  const unchanged =
    previous &&
    ['locality', 'localityType', 'house', 'street'].every((k) => v[k] === previous[k as keyof Client])
  const address = unchanged
    ? previous.address
    : [
        [v.localityType === 'Не указан' ? '' : v.localityType, v.locality].filter(Boolean).join(' '),
        v.street &&
        !/^(?:ул\.? |улица |пер\.? |переулок |просп|пл\.|ш\.|проезд|бул\.|наб\.|шоссе|тер\.)|(?:проезд|переулок|бульвар|шоссе)$/i.test(
          String(v.street),
        )
          ? 'ул. ' + v.street
          : v.street,
        v.house ? 'д. ' + v.house : '',
      ]
        .filter(Boolean)
        .join(', ')
  const client = Client.parse({
    ...previous,
    ...v,
    phones,
    ...(previous ? {} : visitValues(data)),
    exchange: returnOptions.includes('Обмен'),
    exchangeWindowDays: Number(v.exchangeWindowDays ?? DEFAULT_EXCHANGE_WINDOW_DAYS),
    returnOptions,
    id: previous?.id ?? crypto.randomUUID(),
    photo,
    created: previous?.created ?? day(),
    days: Number(v.days),
    personalDiscount: v.personalDiscount ? Number(v.personalDiscount) : undefined,
    creditLimit: v.creditLimit ? Number(v.creditLimit) : undefined,
    blockCredit: !!v.blockCredit,
    minimumOrder: v.minimumOrder ? Number(v.minimumOrder) : undefined,
    address,
    addresses: deliveryAddresses,
  })
  if (client.gps) {
    if (client.gps.split(',').some((s) => !s.trim()))
      throw Error('Введите широту и долготу через запятую')
    const [lat, lon, ...rest] = client.gps.split(',').map(Number)
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 ||
      rest.length
    )
      throw Error('Введите широту и долготу через запятую')
  }
  await commitContact(client, data, { preventDuplicate: !previous })
}
