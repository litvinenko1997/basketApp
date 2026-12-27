import { useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { notify } from '@/shared/lib/notify'
export function GpsField({ initial }: { initial?: string }) {
  const [gps, set] = useState(initial ?? ''),
    [busy, toggle] = useState(false)
  return (
    <label>
      Координаты GPS
      <div className="row smallGap">
        <input
          name="gps"
          placeholder="53.1959, 50.1002"
          value={gps}
          onChange={(e) => set(e.target.value)}
        />
        <button
          type="button"
          className="icon"
          aria-label="Записать моё местоположение"
          title="Записать моё местоположение"
          disabled={busy || !navigator.geolocation}
          onClick={() => {
            toggle(true)
            navigator.geolocation.getCurrentPosition(
              ({ coords }) => {
                set(coords.latitude.toFixed(6) + ', ' + coords.longitude.toFixed(6))
                toggle(false)
              },
              () => {
                toggle(false)
                notify('Не удалось получить GPS. Проверьте разрешение на геолокацию.', true)
              },
              { enableHighAccuracy: true, timeout: 10000 },
            )
          }}
        >
          <LocateFixed />
        </button>
      </div>
    </label>
  )
}
