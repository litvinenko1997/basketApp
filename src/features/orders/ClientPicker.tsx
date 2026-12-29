import { matchesClient } from '@/entities/clients/matchesClient'
import { clientTitle } from '@/entities/clients/clientTitle'
import { SearchablePicker } from '@/shared/ui/SearchablePicker'
import type { Client } from '@/types/Client'

const createClientAction = (
  <a className="searchablePickerEmptyAction" href="#/clients/new">
    Создать клиента
  </a>
)

export function ClientPicker({
  clients,
  value,
  disabled,
  change,
}: {
  clients: Client[]
  value: string
  disabled: boolean
  change: (client: Client | undefined) => void
}) {
  return (
    <SearchablePicker
      label="Клиент *"
      options={clients}
      value={value}
      disabled={disabled}
      emptyOptionLabel="Выберите клиента"
      searchPlaceholder="Название, торговая точка, адрес или телефон"
      searchLabel="Поиск клиента"
      emptyMessage="Клиенты не найдены"
      emptyAction={createClientAction}
      getId={(client) => client.id}
      getOptionLabel={clientTitle}
      getOptionDetails={(client) =>
        [
          client.outlet !== client.name ? client.outlet : '',
          client.address || client.locality,
          client.phone,
        ]
          .filter(Boolean)
          .join(' · ')
      }
      matchesOption={matchesClient}
      change={change}
    />
  )
}
