self.addEventListener('push', (event) => {
  const data = event.data?.json() || {}
  event.waitUntil(
    self.registration
      .showNotification('basket', {
        body: data.body || 'Откройте приложение, чтобы увидеть изменения.',
        icon: new URL('icon-192.png', self.registration.scope).href,
        data: { route: data.route },
      })
      .then(async () => {
        if (data.route === '#/profile') {
          for (const tab of await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
            if (tab.url.startsWith(self.registration.scope)) tab.postMessage('basket:pushDelivered')
        }
      }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const route = event.notification.data?.route
  const url =
    self.registration.scope +
    (['#/clients', '#/catalog', '#/orders', '#/returns', '#/profile'].includes(route) ? route : '')
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: 'window' })
      const tab = tabs.find((t) => t.url.startsWith(self.registration.scope))
      if (tab) {
        await tab.focus()
        if (tab.url !== url) await tab.navigate(url)
      } else await self.clients.openWindow(url)
    })(),
  )
})
