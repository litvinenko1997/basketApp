import { pushApi } from '@/features/clients/pushApi'
export async function signOut(reason?: string) {
  if (localStorage.getItem('basket.push') && 'serviceWorker' in navigator) {
    localStorage.removeItem('basket.push')
    await navigator.serviceWorker
      .getRegistration()
      .then(async (r) => {
        const subscription = await r?.pushManager.getSubscription()
        if (subscription) {
          await Promise.allSettled([
            subscription.unsubscribe(),
            Promise.race([
              pushApi('DELETE', { subscription }),
              new Promise((resolve) => setTimeout(resolve, 2000)),
            ]),
          ])
        }
      })
      .catch(() => {})
  }
  if (reason) sessionStorage.setItem('basket.authNotice', reason)
  localStorage.removeItem('basket.session')
  location.hash = ''
  location.reload()
}
