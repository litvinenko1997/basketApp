import { stockLabel } from '@/entities/catalog/stockLabel'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useData } from '@/shared/db/useData'
import { inventoryFlag } from '@/features/catalog/inventoryFlag'
import { getCart } from '@/features/orders/getCart'
import { addToCart } from '@/features/catalog/addToCart'
import { exportCatalog } from '@/features/catalog/exportCatalog'
import { importCatalog } from '@/features/catalog/importCatalog'
import { Search } from '@/shared/ui/Search'
import { SelectFilter } from '@/shared/ui/SelectFilter'
import { Plus, ShoppingBasket, Download, Upload, ArrowDownUp } from 'lucide-react'
import { matches } from '@/shared/lib/matches'
import { money } from '@/shared/lib/money'
import { shortDate } from '@/shared/lib/shortDate'
import { ProductImage } from '@/entities/catalog/ProductImage'
import { Tag } from '@/shared/ui/Tag'
import { Empty } from '@/shared/ui/Empty'
import { task } from '@/shared/lib/task'
export function Catalog() {
  const { products, today } = useData(),
    cart = useLiveQuery(getCart, [])
  const [q, search] = useState(''),
    [category, set] = useState(''),
    [flag, filter] = useState('')
  const rows = products.filter(
    (p) =>
      matches(q, p.name, p.sku, p.barcode, p.manufacturer, p.category) &&
      (!category || p.category === category) &&
      (!flag ||
        (flag === 'Мало товара'
          ? p.stockMode === 'tracked' && (p.stock < p.pack || p.stock <= p.minimum)
          : flag === 'Под заказ'
            ? p.stockMode === 'daily'
            : flag === 'Без остатка'
              ? p.stockMode === 'free'
              : inventoryFlag(p, today) === flag)),
  )
  return (
    <div className="stack">
      <div className="row toolbar wrap slimTools">
        <Search value={q} change={search} placeholder="Поиск товара" />
        <details className="menu">
          <summary className="icon" title="Импорт и экспорт" aria-label="Импорт и экспорт">
            <ArrowDownUp />
          </summary>
          <div className="panel stack compact">
            <label className="file btn">
              <Upload />
              Импорт JSON / CSV
              <input
                type="file"
                accept=".json,.csv"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void task(() => importCatalog(f), 'Каталог обновлён')
                  e.target.value = ''
                }}
              />
            </label>
            {['CSV', 'JSON'].map((t) => (
              <button key={t} onClick={() => exportCatalog(products, t === 'CSV')}>
                <Download />
                Экспорт {t}
              </button>
            ))}
          </div>
        </details>
        <a
          href="#/orders/new"
          className="icon tint"
          aria-label={'Черновик · ' + (cart?.lines.length ?? 0)}
          title="Продолжить черновик"
        >
          <ShoppingBasket />
          {!!cart?.lines.length && <sup>{cart.lines.length}</sup>}
        </a>
        <a
          href="#/catalog/new"
          className="btn primary shortAction"
          title="Новый товар"
          aria-label="Новый товар"
        >
          <Plus />
          <span>Новый товар</span>
        </a>
      </div>
      <div className="row wrap selectors">
        <SelectFilter
          label="Все категории"
          values={products.map((p) => p.category)}
          value={category}
          change={set}
        />
        <SelectFilter
          label="Все товары"
          values={['Мало товара', 'Просрочено', 'Срок до 7 дней', 'Под заказ', 'Без остатка', 'Архив']}
          value={flag}
          change={filter}
        />
        <small>Найдено · {rows.length}</small>
      </div>
      <div className="cards">
        {rows.map((p) => {
          const status = inventoryFlag(p, today)
          const line = cart?.lines.find((l) => l.productId === p.id)
          return (
            <article key={p.id} className="panel productCard stack">
              <a href={'#/catalog/' + p.id} className="row productLink">
                <ProductImage product={p} />
                <div className="grow">
                  <div className="row productHeading">
                    <h3>{p.name}</h3>
                    <span className="tag blue">{p.exchange === false ? 'Без обмена' : 'Обмен'}</span>
                  </div>
                  <small className="productCategory">
                    {[p.category, p.sku].filter(Boolean).join(' · ')}
                  </small>
                </div>
              </a>
              <div className="row spread wrap productInventory">
                <small>
                  {stockLabel(p)} · по {p.pack}
                </small>
                {status && <Tag value={status} />}
                {!!p.shelfDays && !p.expires && (
                  <small>Хранение · {p.shelfDays} дн.</small>
                )}
                {p.expires && <small>Годен до {shortDate(p.expires)}</small>}
              </div>
              <div className="row spread">
                <h2>
                  {money(p.price)} <small>/ {p.unit}</small>
                </h2>
                <button
                  className="tint"
                  disabled={
                    !p.active ||
                    status === 'Просрочено' ||
                    (p.stockMode === 'tracked' && p.stock < (line?.qty ?? 0) + p.pack)
                  }
                  onClick={() => void task(() => addToCart(p), 'Добавлено в черновик')}
                >
                  <Plus />
                  {line ? line.qty + ' ' + p.unit : 'В заказ'}
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {!rows.length && <Empty text="Товары не найдены" />}
    </div>
  )
}
