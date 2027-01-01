import { pushApi } from './pushApi'
export async function configurePush(enabled: boolean, manual: boolean, owner: string) {
  if (
    enabled &&
    Notification.permission !== 'granted' &&
    (!manual || (await Notification.requestPermission()) !== 'granted')
  )
    throw Error('Разрешите уведомления в настройках сайта в браузере.')
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(Error('Обновите страницу и повторите попытку.')), 12000),
    ),
  ])
  const current = await reg.pushManager.getSubscription()
  if (!enabled) {
    if (current) {
      await pushApi('DELETE', { subscription: current })
      await current.unsubscribe().catch(() => false)
    }
    localStorage.removeItem('basket.push')
    localStorage.setItem('basket.push.off.' + owner, '1')
  } else {
    const subscription =
      current ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: (await pushApi('GET')).publicKey,
      }))
    await pushApi('POST', { subscription, test: manual })
    localStorage.setItem('basket.push', owner)
    localStorage.removeItem('basket.push.off.' + owner)
  }
  window.dispatchEvent(new Event('basket:push'))
}
