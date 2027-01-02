import type { ReactNode } from 'react'
import type { Product } from '@/types/Product'
import { ProductImage } from '@/entities/catalog/ProductImage'
import { stockLabel } from '@/entities/catalog/stockLabel'
import { Tag } from '@/shared/ui/Tag'
import { shortDate } from '@/shared/lib/shortDate'

export function ProductCard({
  product: p,
  status,
  children,
}: {
  product: Product
  status?: string
  children: ReactNode
}) {
  return (
    <article className="panel productCard stack">
      <div className="row productIntro">
        <ProductImage product={p} />
        <div className="grow">
          <div className="row productHeading">
            <h3>
              <a href={'#/catalog/' + p.id} className="productLink">
                {p.name}
              </a>
            </h3>
            <span className="tag blue">{p.exchange === false ? 'Без обмена' : 'Обмен'}</span>
          </div>
          <small className="productCategory">{[p.category, p.sku].filter(Boolean).join(' · ')}</small>
        </div>
      </div>
      <div className="row spread wrap productInventory">
        <small>
          {stockLabel(p)} · по {p.pack}
        </small>
        {status && <Tag value={status} />}
        {!!p.shelfDays && !p.expires && <small>Хранение · {p.shelfDays} дн.</small>}
        {p.expires && <small>Годен до {shortDate(p.expires)}</small>}
      </div>
      <div className="row spread">{children}</div>
    </article>
  )
}
