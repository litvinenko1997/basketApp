import type { Product } from '@/types/Product'
import { useState } from 'react'
import { ProductInfo } from '@/entities/catalog/ProductInfo'
import { ProductImage } from '@/entities/catalog/ProductImage'
import { Modal } from '@/shared/ui/Modal'
import { Edit3 } from 'lucide-react'
export function ProductPeek({
  product,
  subtitle,
  title,
  editable = true,
}: {
  product: Product
  subtitle?: string
  title?: string
  editable?: boolean
}) {
  const [visible, show] = useState(false)
  return (
    <>
      <button
        className="peek"
        type="button"
        aria-label={'О товаре · ' + product.name}
        onClick={() => show(true)}
      >
        <ProductImage product={product} />
        <span>
          <b>{title ?? product.name}</b>
          <small>{subtitle ?? (product.sku || product.category)}</small>
        </span>
      </button>
      {visible && (
        <Modal title="О товаре" close={() => show(false)}>
          <ProductInfo product={product} />
          <div className="formActions">
            {editable && (
              <a
                className="icon"
                title="Изменить товар"
                aria-label="Изменить товар"
                href={'#/catalog/edit/' + product.id}
              >
                <Edit3 />
              </a>
            )}
            <button type="button" className="primary" onClick={() => show(false)}>
              Вернуться
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
