import { useState } from 'react'
import type { DeliveryAddress } from '@/types/DeliveryAddress'
import { Plus, Trash2 } from 'lucide-react'

export function DeliveryAddresses({ initial = [] }: { initial?: DeliveryAddress[] }) {
  const [addresses, setAddresses] = useState(initial)
  return (
    <div className="stack">
      <div className="row spread">
        <b>Дополнительные адреса доставки</b>
        <button
          type="button"
          className="icon"
          aria-label="Добавить адрес доставки"
          title="Добавить адрес доставки"
          onClick={() =>
            setAddresses((current) => [
              ...current,
              { id: crypto.randomUUID(), label: '', address: '', gps: '' },
            ])
          }
        >
          <Plus />
        </button>
      </div>
      {addresses.map((item, index) => (
        <div className="panel stack" key={item.id}>
          <div className="row spread">
            <b>Адрес {index + 1}</b>
            <button
              type="button"
              className="icon danger"
              aria-label="Удалить адрес доставки"
              title="Удалить адрес доставки"
              onClick={() => setAddresses((current) => current.filter((address) => address.id !== item.id))}
            >
              <Trash2 />
            </button>
          </div>
          <input type="hidden" name="deliveryAddressId" value={item.id} />
          <label>
            Название точки
            <input
              name="deliveryAddressLabel"
              required
              value={item.label}
              onChange={(event) =>
                setAddresses((current) =>
                  current.map((address) =>
                    address.id === item.id ? { ...address, label: event.target.value } : address,
                  ),
                )
              }
            />
          </label>
          <label>
            Полный адрес
            <input
              name="deliveryAddress"
              required
              value={item.address}
              onChange={(event) =>
                setAddresses((current) =>
                  current.map((address) =>
                    address.id === item.id ? { ...address, address: event.target.value } : address,
                  ),
                )
              }
            />
          </label>
          <label>
            Координаты GPS
            <input
              name="deliveryAddressGps"
              value={item.gps}
              placeholder="53.195900, 50.100200"
              onChange={(event) =>
                setAddresses((current) =>
                  current.map((address) =>
                    address.id === item.id ? { ...address, gps: event.target.value } : address,
                  ),
                )
              }
            />
          </label>
        </div>
      ))}
    </div>
  )
}
