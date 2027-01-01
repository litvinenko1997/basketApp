export function portalUrl() {
  return (
    import.meta.env.VITE_PORTAL_URL || 'https://basket-orders.colalitvinenko1.workers.dev'
  ).replace(/\/$/, '')
}
