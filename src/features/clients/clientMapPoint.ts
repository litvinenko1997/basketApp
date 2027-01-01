export function clientMapPoint(gps: string, stage: string) {
  const [latitudeText, longitudeText, ...rest] = gps.split(',')
  const latitude = Number(latitudeText)
  const longitude = Number(longitudeText)
  if (
    !gps.trim() ||
    !latitudeText.trim() ||
    !longitudeText?.trim() ||
    rest.length ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  )
    return undefined

  const color =
    stage === 'Работает'
      ? '#16a34a'
      : stage === 'Отказ'
        ? '#dc2626'
        : ['Выдан образец', 'Переговоры', 'Пауза'].includes(stage)
          ? '#eab308'
          : '#7c3aed'
  return { latitude, longitude, color }
}
