import { useData } from '@/shared/db/useData'
import { ProductInfo } from '@/entities/catalog/ProductInfo'
import { Empty } from '@/shared/ui/Empty'
import { Edit3, ShoppingBasket } from 'lucide-react'
import { task } from '@/shared/lib/task'
import { addToCart } from '@/features/catalog/addToCart'
export function ProductDetails({ id }: { id: string }) {
  const { products } = useData(),
    p = products.find((x) => x.id === id)
  if (!p) return <Empty text="Товар удалён из каталога" />
  return (
    <article className="panel editor stack">
      <ProductInfo product={p} />
      <div className="formActions">
        <a
          className="icon"
          title="Изменить товар"
          aria-label="Изменить товар"
          href={'#/catalog/edit/' + p.id}
        >
          <Edit3 />
        </a>
        <button
          type="button"
          className="primary"
          disabled={!p.active}
          onClick={() => void task(() => addToCart(p), 'Добавлено в черновик')}
        >
          <ShoppingBasket />В заказ
        </button>
      </div>
    </article>
  )
}
