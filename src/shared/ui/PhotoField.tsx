import { task } from '@/shared/lib/task'
import { readPhoto } from '@/shared/lib/readPhoto'
import { Camera, Trash2 } from 'lucide-react'
export function PhotoField({
  value,
  change,
  label = 'Фото',
}: {
  value: string
  change: (s: string) => void
  label?: string
}) {
  return (
    <div className="row wrap">
      {value && <img className="photo" alt={label} src={value} />}
      <label className="btn file">
        <Camera />
        {label}
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void task(async () => change(await readPhoto(f)))
            e.target.value = ''
          }}
        />
      </label>
      {value && (
        <button
          type="button"
          className="icon danger"
          onClick={() => {
            if (confirm('Удалить фото?')) change('')
          }}
          aria-label="Удалить фото"
        >
          <Trash2 />
        </button>
      )}
    </div>
  )
}
