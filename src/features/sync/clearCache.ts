export async function clearCache() {
  if (!navigator.onLine) throw Error('Обновить кэш можно при подключении к сети')
  const root = new URL('.', location.href).href
  for (const key of await caches.keys()) if (key.includes(root)) await caches.delete(key)
  const registration = await navigator.serviceWorker?.getRegistration(root)
  if (registration?.scope === root) await registration.unregister()
  location.reload()
}
