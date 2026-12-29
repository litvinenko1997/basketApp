import { db } from '@/shared/db/db'
import { randomInt } from '@/shared/lib/randomInt'

const loginWords = [
  'stakan',
  'klubnika',
  'romashka',
  'konfeta',
  'yabloko',
  'kapusta',
  'malina',
  'vishnya',
  'limon',
  'ogurec',
  'pomidor',
  'bereza',
  'solnce',
  'oblako',
  'moroz',
  'iskra',
  'zerno',
  'myata',
]

export async function generateClientCredentials(clientId: string) {
  await db.transaction('rw', db.clients, async () => {
    const clients = await db.clients.toArray()
    const client = clients.find((item) => item.id === clientId)
    if (!client) throw Error('Клиент не найден')

    const usedLogins = new Set(
      clients.filter((item) => item.id !== clientId).map((item) => item.portalLogin),
    )
    for (let attempt = 0; attempt < 100; attempt++) {
      const login = loginWords[randomInt(loginWords.length)] + String(10 + randomInt(990))
      if (usedLogins.has(login)) continue
      const password = Array.from({ length: 8 + randomInt(5) }, () => randomInt(10)).join('')
      await db.clients.update(clientId, {
        portalLogin: login,
        portalPassword: password,
        portalCreatedAt: new Date().toISOString(),
      })
      return
    }
    throw Error('Не удалось подобрать свободный логин. Попробуйте ещё раз')
  })
}
