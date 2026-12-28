import { download } from '@/shared/lib/download'
import { notify } from '@/shared/lib/notify'
export async function sharePdf(file: File, text?: string) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ title: file.name, text, files: [file] })
      return
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return
    }
  }
  download(file, file.name)
  notify('PDF скачан. Прикрепите его в нужном мессенджере.')
}
