import { useState } from 'react'
import type { Client } from '@/types/Client'
import type { Product } from '@/types/Product'
import { Client as ClientSchema } from '@/types/Client'
import { db } from '@/shared/db/db'
import { matches } from '@/shared/lib/matches'
import { task } from '@/shared/lib/task'
import { Modal } from '@/shared/ui/Modal'
import { MultiSelectFilter } from '@/shared/ui/MultiSelectFilter'
import { Search } from '@/shared/ui/Search'
import { Copy, KeyRound, RefreshCw, Trash2 } from 'lucide-react'
import { ProductImage } from '@/entities/catalog/ProductImage'
import { generateClientCredentials } from './generateClientCredentials'
import { removeClientCredentials } from './removeClientCredentials'
import { syncClientCredentials } from './syncClientCredentials'
import { shortDate } from '@/shared/lib/shortDate'

const clientPortalUrl = 'https://litvinenko1997.github.io/basketApp/'

export function ClientAccessDialog({
  client,
  products,
  close,
}: {
  client: Client
  products: Product[]
  close: () => void
}) {
  const categories = [...new Set(products.map((product) => product.category))].sort((a, b) =>
    a.localeCompare(b, 'ru', { numeric: true }),
  )
  const [selectedCategories, setSelectedCategories] = useState(() =>
    client.portalCatalogCategories === undefined && client.portalCatalogProductIds === undefined
      ? categories
      : (client.portalCatalogCategories ?? []).filter((category) => categories.includes(category)),
  )
  const [selectedProducts, setSelectedProducts] = useState(() =>
    (client.portalCatalogProductIds ?? []).filter((id) => products.some((product) => product.id === id)),
  )
  const [search, setSearch] = useState('')
  const shownProducts = products
    .filter((product) => matches(search, product.name, product.category, product.sku))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }))

  return (
    <Modal title="Доступ клиента" close={close} className="clientAccessDialog">
      <section className="clientAccessCredentials" aria-label="Данные доступа клиента">
        <dl>
          <div>
            <dt>Логин</dt>
            <dd>{client.portalLogin}</dd>
          </div>
          <div>
            <dt>Пароль</dt>
            <dd>{client.portalPassword}</dd>
          </div>
        </dl>
        <div className="row clientAccessControls">
          <button
            type="button"
            className="icon"
            title="Создать новые данные доступа"
            aria-label="Создать новые данные доступа"
            onClick={() =>
              void task(() => generateClientCredentials(client.id), 'Данные доступа обновлены')
            }
          >
            <KeyRound />
          </button>
          <button
            type="button"
            className="icon"
            title="Синхронизировать данные доступа с JSON-базой"
            aria-label="Синхронизировать данные доступа с JSON-базой"
            onClick={() =>
              void task(
                () => syncClientCredentials(client.id),
                'Данные доступа синхронизированы с JSON-базой',
              )
            }
          >
            <RefreshCw />
          </button>
          <button
            type="button"
            className="icon"
            title="Скопировать логин и пароль"
            aria-label="Скопировать данные доступа"
            onClick={() =>
              void task(
                () =>
                  navigator.clipboard.writeText(
                    `Логин: ${client.portalLogin}\nПароль: ${client.portalPassword}\nСсылка для входа: ${clientPortalUrl}`,
                  ),
                'Данные доступа скопированы',
              )
            }
          >
            <Copy />
          </button>
          <button
            type="button"
            className="icon danger"
            title="Отозвать доступ"
            aria-label="Отозвать доступ"
            onClick={() => {
              if (
                confirm(
                  'Отозвать доступ к кабинету клиента? Неподтверждённые заявки клиента и их повторы будут удалены. Подтверждённые заказы сохранятся.',
                )
              ) {
                void task(() => removeClientCredentials(client.id), 'Доступ клиента отозван')
              }
            }}
          >
            <Trash2 />
          </button>
        </div>
        <small>
          Создано {client.portalCreatedAt ? shortDate(client.portalCreatedAt.slice(0, 10)) : '—'}
        </small>
      </section>
      <div className="clientAccessGrid">
        <section className="clientAccessSection">
          <h3>Категории</h3>
          <MultiSelectFilter
            label="Выбрать категории"
            options={categories}
            selected={selectedCategories}
            change={setSelectedCategories}
          />
          <small>Выбрано категорий: {selectedCategories.length}</small>
        </section>
        <section className="clientAccessSection">
          <div className="row spread">
            <h3>Отдельные товары</h3>
            <small>Выбрано: {selectedProducts.length}</small>
          </div>
          <Search value={search} change={setSearch} placeholder="Поиск товара" />
          <div className="clientAccessProductList">
            {shownProducts.map((product) => (
              <label className="check clientAccessProductOption" key={product.id}>
                <input
                  type="checkbox"
                  checked={selectedProducts.includes(product.id)}
                  onChange={(event) =>
                    setSelectedProducts((current) =>
                      event.target.checked
                        ? [...current, product.id]
                        : current.filter((id) => id !== product.id),
                    )
                  }
                />
                <ProductImage product={product} />
                <span>
                  <b>{product.name}</b>
                  <small>
                    {product.category}
                    {product.sku ? ' · ' + product.sku : ''}
                    {!product.active ? ' · Неактивен' : ''}
                  </small>
                </span>
              </label>
            ))}
            {!shownProducts.length && <small>Товары не найдены</small>}
          </div>
        </section>
      </div>
      <div className="row end clientAccessFooter">
        <button
          type="button"
          className="primary"
          onClick={() =>
            void task(async () => {
              const current = await db.clients.get(client.id)
              if (!current) throw Error('Клиент не найден')
              await db.clients.put(
                ClientSchema.parse({
                  ...current,
                  portalCatalogCategories: selectedCategories,
                  portalCatalogProductIds: selectedProducts,
                }),
              )
              close()
            }, 'Доступ к каталогу обновлён')
          }
        >
          Сохранить каталог
        </button>
      </div>
    </Modal>
  )
}
