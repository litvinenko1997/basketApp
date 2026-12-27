import { useState, useRef, useEffect } from 'react'
import { Expand, X, ZoomIn, ZoomOut } from 'lucide-react'
export function ZoomImage({
  src,
  alt,
  className = '',
}: {
  src: string
  alt: string
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [zoom, change] = useState(false)
  useEffect(() => {
    const dialog = ref.current
    return () => dialog?.close()
  }, [])
  return (
    <>
      <button
        type="button"
        className={'zoomThumb ' + className}
        aria-label={'Увеличить фото · ' + alt}
        onClick={() => {
          change(false)
          ref.current?.showModal()
        }}
      >
        <img src={src} alt={alt} />
        <span>
          <Expand />
        </span>
      </button>
      <dialog ref={ref} aria-label={'Фото · ' + alt} className="lightbox">
        <div className="lightboxTop">
          <span>{alt}</span>
          <button type="button" aria-label="Масштаб" className="icon" onClick={() => change(!zoom)}>
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </button>
          <button
            type="button"
            className="icon"
            aria-label="Закрыть фото"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className={'photoStage ' + (zoom ? 'magnified' : '')} onClick={() => change(!zoom)}>
          <img alt={alt} src={src} />
        </div>
      </dialog>
    </>
  )
}
