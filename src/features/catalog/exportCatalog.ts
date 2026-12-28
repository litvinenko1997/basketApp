import type { Product } from '@/types/Product'
import { download } from '@/shared/lib/download'
import Papa from 'papaparse'
export function exportCatalog(products: Product[], csv: boolean) {
  const body = csv
    ? '\uFEFF' +
      Papa.unparse(
        products.map((p) => ({ ...p, exchange: p.exchange !== false })),
        { delimiter: ';', escapeFormulae: true },
      )
    : JSON.stringify(products, null, 2)
  download(
    new Blob([body], { type: csv ? 'text/csv;charset=utf-8' : 'application/json' }),
    'basket-catalog.' + (csv ? 'csv' : 'json'),
  )
}
