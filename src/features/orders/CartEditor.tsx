import { stockLabel } from '@/entities/catalog/stockLabel'
import type { Order } from '@/types/Order'
import { Workspace } from '@/types/Workspace'
import type { Cart } from '@/types/Cart'
import { useState, useEffect } from 'react'
import { useData } from '@/shared/db/useData'
import { db } from '@/shared/db/db'
import { task } from '@/shared/lib/task'
import { Search } from '@/shared/ui/Search'
import { matches } from '@/shared/lib/matches'
import { repriceLine } from '@/entities/orders/repriceLine'
import { addProduct } from '@/features/orders/addProduct'
import { money } from '@/shared/lib/money'
import { sum } from '@/shared/lib/sum'
import { submitCart } from '@/features/orders/submitCart'
import { ProductImage } from '@/entities/catalog/ProductImage'
import { Empty } from '@/shared/ui/Empty'
import { Plus, Minus, Trash2 } from 'lucide-react'
import { notify } from '@/shared/lib/notify'
export function CartEditor({ initial, previous }: { initial: Cart; previous?: Order }) {
  const { clients, products, settings, today } = useData()
  const [cart, set] = useState(initial),
    [q, search] = useState('')
  const client = clients.find((c) => c.id === cart.clientId)
  const list = products.filter((p) => p.active && matches(q, p.name, p.sku, p.barcode, p.category))
  useEffect(() => {
    const valid = Workspace.safeParse({ ...cart, id: 'workspace' })
    if (!previous && valid.success)
      void db.settings.put(valid.data).catch(() => notify('Не удалось сохранить черновик', true))
  }, [cart, previous])
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const draft = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'draft'
        void task(
          () => submitCart(cart, client, settings, draft, previous),
          draft ? 'Черновик сохранён' : 'Заказ и накладная сохранены',
        )
      }}
    >
      {(!settings.company || !settings.agent) && (
        <a className="notice" href="#/profile">
          Укажите свою фирму и представителя для накладных в профиле →
        </a>
      )}
      <section className="panel fields">
        <label>
          Клиент *
          <select
            value={cart.clientId}
            required
            onChange={(e) =>
              set({
                ...cart,
                clientId: e.target.value,
                days: clients.find((c) => c.id === e.target.value)?.days ?? 0,
              })
            }
          >
            <option value="">Выберите клиента</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.outlet} · {c.locality}
              </option>
            ))}
          </select>
        </label>
        <label>
          Дата заявки *
          <input
            type="date"
            required
            value={cart.date}
            onChange={(e) => set({ ...cart, date: e.target.value })}
          />
        </label>
        <label>
          Отсрочка, дней
          <input
            type="number"
            min="0"
            max="365"
            value={cart.days || ''}
            placeholder="Предоплата"
            onChange={(e) => set({ ...cart, days: Number(e.target.value) })}
          />
        </label>
        <label>
          Скидка, %
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={cart.discount || ''}
            placeholder="0"
            onChange={(e) => {
              const discount = Number(e.target.value)
              set({ ...cart, discount, lines: cart.lines.map((l) => repriceLine(l, l.qty, discount)) })
            }}
          />
        </label>
        {!clients.length && (
          <a href="#/clients/new" className="link">
            Добавить первого клиента
          </a>
        )}
      </section>
      <div className="columns">
        <section className="panel stack">
          <h2>Подбор товаров</h2>
          <Search value={q} change={search} placeholder="Название, артикул, штрихкод" />
          <div className="picker">
            {list.map((p) => {
              const expired = p.expires && p.expires < cart.date
              return (
                <button
                  key={p.id}
                  type="button"
                  className="item"
                  disabled={!!expired}
                  onClick={() => set({ ...cart, lines: addProduct(cart.lines, p, cart.discount) })}
                >
                  <ProductImage product={p} />
                  <div className="grow">
                    <b>{p.name}</b>
                    <small>
                      {money(p.price)} · по {p.pack} {p.unit} · {expired ? 'Истёк срок' : stockLabel(p)}
                    </small>
                  </div>
                  <Plus />
                </button>
              )
            })}
            {!list.length && (
              <a className="link" href="#/catalog/new">
                Добавить товар
              </a>
            )}
          </div>
        </section>
        <section className="panel stack">
          <div className="row spread">
            <h2>В заказе · {cart.lines.length}</h2>
            {!!cart.lines.length && (
              <button
                type="button"
                className="link danger"
                onClick={() => {
                  if (confirm('Очистить состав?')) set({ ...cart, lines: [] })
                }}
              >
                Очистить
              </button>
            )}
          </div>
          {cart.lines.map((l) => (
            <div className="cartLine stack compact" key={l.productId}>
              <div className="row spread">
                <b>{l.name}</b>
                <b>{money(l.lineTotal)}</b>
              </div>
              <div className="row wrap spread">
                <div className="row qty">
                  <button
                    type="button"
                    className="icon"
                    aria-label="Уменьшить"
                    disabled={l.qty <= l.pack}
                    onClick={() =>
                      set({
                        ...cart,
                        lines: cart.lines.map((i) =>
                          i === l ? repriceLine(i, l.qty - l.pack, cart.discount) : i,
                        ),
                      })
                    }
                  >
                    <Minus />
                  </button>
                  <input
                    aria-label={'Количество ' + l.name}
                    type="number"
                    required
                    min={l.pack}
                    step={l.pack}
                    value={l.qty || ''}
                    onChange={(e) =>
                      set({
                        ...cart,
                        lines: cart.lines.map((i) =>
                          i === l ? repriceLine(i, Number(e.target.value), cart.discount) : i,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="icon"
                    aria-label="Увеличить"
                    onClick={() =>
                      set({
                        ...cart,
                        lines: cart.lines.map((i) =>
                          i === l ? repriceLine(i, l.qty + l.pack, cart.discount) : i,
                        ),
                      })
                    }
                  >
                    <Plus />
                  </button>
                </div>
                <small>
                  {l.unit} × {money(l.priceAtOrder)}
                </small>
                <button
                  className="icon danger"
                  type="button"
                  aria-label="Удалить позицию"
                  onClick={() => set({ ...cart, lines: cart.lines.filter((i) => i !== l) })}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
          ))}
          {!cart.lines.length && <Empty text="Выберите товары из каталога" />}
          <label>
            Комментарий
            <textarea value={cart.comment} onChange={(e) => set({ ...cart, comment: e.target.value })} />
          </label>
          <div className="row spread">
            <h2>Итого</h2>
            <h2>{money(sum(cart.lines.map((l) => l.lineTotal)))}</h2>
          </div>
          {cart.date < today && <small>Вы выбрали прошедшую дату.</small>}
          <div className="row wrap end">
            <button value="draft">В черновики</button>
            <button className="primary" value="confirm">
              Подтвердить заказ
            </button>
          </div>
        </section>
      </div>
    </form>
  )
}
