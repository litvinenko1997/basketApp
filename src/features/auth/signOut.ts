export async function signOut(reason?: string) {
  if (localStorage.getItem('basket.push') && 'serviceWorker' in navigator) {
    localStorage.removeItem('basket.push')
    await navigator.serviceWorker
      .getRegistration()
      .then(async (r) => (await r?.pushManager.getSubscription())?.unsubscribe())
      .catch(() => {})
  }
  if (reason) sessionStorage.setItem('basket.authNotice', reason)
  localStorage.removeItem('basket.session')
  location.hash = ''
  location.reload()
}
