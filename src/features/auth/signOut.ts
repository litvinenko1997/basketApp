import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { portalFetch } from '@/features/clients/portalFetch'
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
  if (localStorage.getItem('basket.session') === 'admin') {
    const d = await getDevice()
    if (d.adminSession) {
      await updateDevice({
        adminSession: undefined,
        portalKey: d.portalKey === d.adminSession ? '' : d.portalKey,
      })
      await portalFetch(false, '/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout', token: d.adminSession }),
        signal: AbortSignal.timeout(3000),
      }).catch(() => {})
    }
  }
  if (reason) sessionStorage.setItem('basket.authNotice', reason)
  localStorage.removeItem('basket.session')
  location.hash = ''
  location.reload()
}
