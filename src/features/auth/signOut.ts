export function signOut() {
  localStorage.removeItem('basket.session')
  location.hash = ''
  location.reload()
}
