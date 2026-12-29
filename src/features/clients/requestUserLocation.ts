export function requestUserLocation(
  found: (location: { latitude: number; longitude: number; accuracy: number }) => void,
  failed: (message: string) => void,
) {
  if (!navigator.geolocation) {
    failed('Браузер не поддерживает геолокацию.')
    return
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) =>
      found({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
      }),
    (error) =>
      failed(
        error.code === error.PERMISSION_DENIED
          ? 'Разрешите доступ к геолокации в браузере.'
          : 'Не удалось определить местоположение. Попробуйте ещё раз.',
      ),
    { enableHighAccuracy: true, timeout: 10000 },
  )
}
