self.addEventListener('push', (event) => {
  let data
  try {
    data = event.data?.json()
  } catch {
    data = event.data?.text()
  }
  const message = (typeof data === 'string' ? data : data?.body) || ''
  const route = data?.route || ''
  const [headline, ...details] = String(message).trim().split('\n')
  const section =
    {
      '#/orders': 'Заявки',
      '#/returns': 'Возвраты',
      '#/clients': 'Визиты и звонки',
      '#/catalog': 'Напоминание о заказе',
      '#/profile': 'Настройки уведомлений',
    }[route] || 'Basket'
  const title = headline.length > 70 ? headline.slice(0, 69) + '…' : headline || section
  event.waitUntil(
    self.registration
      .showNotification(title, {
        body:
          headline.length > 70
            ? message
            : details.join('\n') ||
              (headline ? section : 'Откройте приложение для проверки обновлений.'),
        icon: new URL('icon-192.png', self.registration.scope).href,
        data: { route },
      })
      .then(async () => {
        if (route === '#/profile') {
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
    (['#/clients', '#/catalog', '#/orders', '#/returns', '#/profile'].includes(route) ||
    /^#\/orders\/[a-zA-Z0-9_-]+$/.test(route)
      ? route
      : '')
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
