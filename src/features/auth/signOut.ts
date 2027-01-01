export async function signOut() {
if(localStorage.getItem('basket.push') && 'serviceWorker' in navigator){
localStorage.removeItem('basket.push')
await navigator.serviceWorker.getRegistration().then(async r=>(await r?.pushManager.getSubscription())?.unsubscribe()).catch(()=>{})
}
  localStorage.removeItem('basket.session')
  location.hash = ''
  location.reload()
}
