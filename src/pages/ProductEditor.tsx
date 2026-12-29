import { Choice } from '@/shared/ui/Choice'
import { useState } from 'react'
import { useData } from '@/shared/db/useData'
import { task } from '@/shared/lib/task'
import { PhotoField } from '@/shared/ui/PhotoField'
import { Fields } from '@/shared/ui/Fields'
import { Empty } from '@/shared/ui/Empty'
import { saveProduct } from '@/features/catalog/saveProduct'
import { shiftDate } from '@/shared/lib/shiftDate'
import { Product } from '@/types/Product'
import { RemoveButton } from '@/features/removal/RemoveButton'
export function ProductEditor({ id }: { id?: string }) {
  const { products } = useData(),
    p = products.find((v) => v.id === id)
  const [category, selectCategory] = useState(p?.category ?? ''),
    [addingCategory, setAddingCategory] = useState(false)
  const [previous] = useState(p)
  const [stockMode, account] = useState(p?.stockMode ?? 'tracked')
  const [photo, set] = useState(p?.photo ?? ''),
    [produced, from] = useState(p?.produced ?? ''),
    [days, term] = useState(p?.shelfDays ?? 0),
    [expires, to] = useState(p?.expires ?? '')
  const categories = [...new Set(products.map((product) => product.category).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, 'ru'),
  )
  if (id && !p) return <Empty text="Товар не найден" />
  return (
    <form
      className="stack editor"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        void task(
          () =>
            saveProduct(
              Product.parse({
                ...Object.fromEntries(f),
                id: id ?? crypto.randomUUID(),
                photo,
                price: Number(f.get('price')),
                pack: Number(f.get('pack') || 1),
                stock: Number(f.get('stock') || 0),
                minimum: Number(f.get('minimum')),
                vat: Number(f.get('vat') || 0),
                active: f.has('active'),
                exchange: f.has('exchange'),
                produced,
                expires,
                shelfDays: days,
              }),
              previous,
            ),
          'Товар сохранён',
          id ? 'catalog/' + id : 'catalog',
        )
      }}
    >
      <Fields title="О товаре">
        <div className="wide">
          <PhotoField label="Фото товара" value={photo} change={set} />
        </div>
        <label>
          Наименование *<input name="name" required defaultValue={p?.name} />
        </label>
        <label>
          Артикул
          <input name="sku" defaultValue={p?.sku} />
        </label>
        <label>
          Штрихкод
          <input name="barcode" inputMode="numeric" defaultValue={p?.barcode} />
        </label>
        <label>
          Категория *
          <select
            name="category"
            required
            value={addingCategory ? '__add_category__' : category}
            onChange={(e) => {
              const addNew = e.target.value === '__add_category__'
              setAddingCategory(addNew)
              selectCategory(addNew ? '' : e.target.value)
            }}
          >
            <option value="" disabled>
              Выберите категорию
            </option>
            {categories.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
            <option value="__add_category__">Добавить новую категорию…</option>
          </select>
        </label>
        {addingCategory && (
          <label>
            Новая категория *
            <input
              name="category"
              required
              autoFocus
              value={category}
              onChange={(e) => selectCategory(e.target.value)}
            />
          </label>
        )}
        <label>
          Производитель
          <input name="manufacturer" defaultValue={p?.manufacturer} />
        </label>
        <div className="wide productChecks">
          <label className="check">
            <input name="active" type="checkbox" defaultChecked={p?.active ?? true} />
            Активен для заказов
          </label>
          <label className="check">
            <input type="checkbox" name="exchange" defaultChecked={p?.exchange ?? true} />
            Разрешён обмен
          </label>
        </div>
        <label className="wide">
          Описание
          <textarea name="description" defaultValue={p?.description} />
        </label>
      </Fields>
      <Fields title="Цена и склад">
        <label>
          Цена за единицу, ₽ *
          <input name="price" type="number" step="0.01" min="0" required defaultValue={p?.price} />
        </label>
        <label>
          НДС, %
          <input
            name="vat"
            list="vat-options"
            type="number"
            step="0.01"
            min="0"
            max="100"
            defaultValue={p?.vat ?? 0}
          />
          <datalist id="vat-options">
            {[0, 5, 7, 10, 20, 22].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </datalist>
        </label>
        <Choice
          name="unit"
          label="Единица измерения *"
          required
          initial={p?.unit ?? 'шт.'}
          options={['шт.', 'кг', 'г', 'л', 'мл', 'уп.', 'кор.', 'бут.', 'пачка', 'набор']}
        />
        <label>
          Кратность упаковки
          <input name="pack" type="number" min="1" defaultValue={p?.pack ?? 1} />
        </label>
        <label className="wide">
          Режим учёта
          <select
            name="stockMode"
            value={stockMode}
            onChange={(e) => {
              account(e.target.value as Product['stockMode'])
              if (e.target.value === 'daily') {
                from('')
                to('')
              }
            }}
          >
            <option value="tracked">Складской остаток</option>
            <option value="daily">Производство под заказ</option>
            <option value="free">Без учёта остатка</option>
          </select>
        </label>
        {stockMode === 'tracked' ? (
          <>
            <label>
              Остаток, ед.
              <input name="stock" type="number" min="0" defaultValue={p?.stock ?? 0} />
            </label>
            <label>
              Минимальный остаток
              <input name="minimum" type="number" min="0" defaultValue={p?.minimum ?? 0} />
            </label>
          </>
        ) : (
          <small className="wide">
            {stockMode === 'daily'
              ? 'Количество рассчитывается по заявкам. День заявки считается датой производства.'
              : 'Заказы доступны без проверки и списания остатков.'}
          </small>
        )}
      </Fields>
      <Fields title="Срок годности">
        {stockMode !== 'daily' && (
          <label>
            Дата изготовления
            <input
              type="date"
              value={produced}
              onChange={(e) => {
                from(e.target.value)
                if (days && e.target.value) to(shiftDate(e.target.value, days))
              }}
            />
          </label>
        )}
        <label>
          Срок хранения, дней
          <input
            type="number"
            min="0"
            max="36500"
            value={days || ''}
            onChange={(e) => {
              const n = Number(e.target.value)
              term(n)
              if (produced && n > 0 && n <= 36500) to(shiftDate(produced, n))
            }}
          />
        </label>
        {stockMode !== 'daily' && (
          <label>
            Годен до
            <input
              type="date"
              min={produced}
              value={expires}
              onChange={(e) => {
                to(e.target.value)
                if (produced && e.target.value)
                  term(Math.round((Date.parse(e.target.value) - Date.parse(produced)) / 86400000))
              }}
            />
          </label>
        )}
        <small>
          Можно указать только срок хранения в днях. Если известна дата производства, дата окончания
          рассчитается автоматически.
        </small>
      </Fields>
      <div className="row wrap end">
        {p && <RemoveButton kind="product" id={p.id} />}
        <a className="btn" href={id ? '#/catalog/' + id : '#/catalog'}>
          Отмена
        </a>
        <button className="primary">Сохранить товар</button>
      </div>
    </form>
  )
}
