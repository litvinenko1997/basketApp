import type { Product } from '@/types/Product'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { stockLabel } from '@/entities/catalog/stockLabel'
import { ProductImage } from '@/entities/catalog/ProductImage'
import { Tag } from '@/shared/ui/Tag'
import { ZoomImage } from '@/shared/ui/ZoomImage'
export function ProductInfo({ product: p }: { product: Product }) {
  return (
    <div className="productInfo">
      <div className="productCover">
        {p.photo ? <ZoomImage src={p.photo} alt={p.name} /> : <ProductImage product={p} />}
      </div>
      <div className="stack infoCopy">
        <div className="row spread wrap">
          <small>{[p.category, p.sku].filter(Boolean).join(' · ')}</small>
          <Tag value={p.active ? 'Активен' : 'Архив'} />
        </div>
        <h2>{p.name}</h2>
        <span className="tag blue">{p.exchange === false ? 'Без обмена' : 'Обмен'}</span>
        <strong className="price">
          {money(p.price)} <small>за {p.unit}</small>
        </strong>
        {p.description && <p>{p.description}</p>}
        <dl className="facts">
          {[
            ['На складе', stockLabel(p)],
            ['Упаковка', p.pack + ' ' + p.unit],
            ['НДС', p.vat + '%'],
            ['Производитель', p.manufacturer],
            ['Штрихкод', p.barcode],
            ['Изготовлен', p.produced && shortDate(p.produced)],
            ['Срок хранения', p.shelfDays ? p.shelfDays + ' дн.' : ''],
            ['Годен до', p.expires && shortDate(p.expires)],
            ['Минимум на складе', p.stockMode === 'tracked' ? p.minimum + ' ' + p.unit : ''],
          ].map(([key, value]) =>
            value ? (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
      </div>
    </div>
  )
}
