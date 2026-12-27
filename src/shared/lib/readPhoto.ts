export async function readPhoto(file: File) {
  if (!file.type.startsWith('image/') || file.size > 20000000)
    throw Error('Выберите фото размером до 20 МБ')
  const image = await createImageBitmap(file)
  const factor = Math.min(1, 1000 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(image.width * factor))
  canvas.height = Math.max(1, Math.floor(image.height * factor))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Не удалось обработать фото')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  return canvas.toDataURL('image/jpeg', 0.78)
}
