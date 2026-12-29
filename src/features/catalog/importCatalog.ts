import { checkReservedProduct } from './checkReservedProduct'
import { Product } from '@/types/Product'
import { db } from '@/shared/db/db'
import Papa from 'papaparse'
export async function importCatalog(file: File) {
  const text = await file.text()
  let input: unknown
  if (file.name.toLowerCase().endsWith('.csv')) {
    const result = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: 'greedy' })
    if (result.errors.length) throw Error('Ошибка CSV в строке ' + ((result.errors[0].row ?? 0) + 2))
    input = result.data.map((p) => ({
      ...p,
      price: Number(p.price?.replace(',', '.')),
      pack: Number(p.pack || 1),
      vat: Number(p.vat || 0),
      stock: Number(p.stock || 0),
      shelfDays: Number(p.shelfDays || 0),
      minimum: Number(p.minimum || 0),
      exchange: p.exchange ? !['false', '0', 'нет'].includes(p.exchange.toLowerCase()) : undefined,
      active: !['false', '0', 'нет'].includes(p.active?.toLowerCase()),
      photo: p.photo ?? '',
    }))
  } else input = JSON.parse(text)
  if (!Array.isArray(input) || !input.length) throw Error('Нужен массив товаров')
  const current = await db.products.toArray()
  const rows = input.map((v: unknown) => {
    if (!v || typeof v !== 'object') throw Error('Проверьте строки каталога')
    const source = v as Record<string, unknown>
    const p = Product.parse({ ...source, id: crypto.randomUUID() })
    const prev =
      (p.sku ? current.find((i) => i.sku.toLowerCase() === p.sku.toLowerCase()) : undefined) ??
      (typeof source.id === 'string' ? current.find((i) => i.id === source.id) : undefined)
    return { ...p, exchange: p.exchange ?? prev?.exchange ?? true, id: prev?.id ?? p.id }
  })
  const codes = rows.map((p) => p.sku.toLowerCase()).filter(Boolean)
  const barcodes = [...current.filter((c) => !codes.includes(c.sku.toLowerCase())), ...rows]
    .map((p) => p.barcode)
    .filter(Boolean)
  if (
    new Set(codes).size !== codes.length ||
    new Set(barcodes).size !== barcodes.length ||
    rows.some((p) => p.expires && p.produced && p.produced > p.expires)
  )
    throw Error('Проверьте сроки годности, повтор артикулов и штрихкодов')
  if (
    !confirm(
      'Импортировать товаров: ' + rows.length + '? Совпадающие артикулы обновятся вместе с остатками.',
    )
  )
    throw Error('Импорт отменён')
  await db.transaction('rw', [db.products, db.orders], async () => {
    for (const p of rows) {
      const old = current.find((v) => v.id === p.id)
      if (old) await checkReservedProduct(old, p)
    }
    await db.products.bulkPut(rows)
  })
}
