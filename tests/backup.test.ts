import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import { db } from '@/shared/db/db'
import { profile } from '@/shared/db/profile'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { restoreBackup } from '@/features/sync/restoreBackup'
import { validateBackup } from '@/features/sync/validateBackup'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
import { Client } from '@/types/Client'
test('Валидация, откат, восстановление, изоляция данных авторизации', async () => {
  await db.settings.put({ ...profile, agent: 'Test' })
  await updateDevice({ token: 'test-only-placeholder', digest: 'example-digest' })
  await db.clients.put(
    Client.parse({
      id: 'credentials-client',
      name: 'Магазин',
      localityType: 'Город',
      locality: 'Калуга',
      street: 'Лесная',
      house: '1',
      address: 'Калуга, ул. Лесная, д. 1',
      contact: 'Иван',
      phone: '79990000000',
      outlet: 'Магазин',
      kind: 'Кафе',
      district: '',
      days: 0,
      schedule: 'По договорённости',
      gps: '',
      photo: '',
      inn: '',
      notes: '',
      created: '2026-01-01',
      portalLogin: 'stakan532',
      portalPassword: '12345678',
      portalCreatedAt: '2026-01-02T03:04:05.000Z',
    }),
  )
  const copy = validateBackup(await exportBackupJson())
  expect(JSON.stringify(copy)).not.toContain('test-only-placeholder')
  expect(JSON.stringify(copy)).not.toContain('example-digest')
  expect(JSON.stringify(copy)).not.toContain('stakan532')
  expect(JSON.stringify(copy)).not.toContain('12345678')
  expect(JSON.stringify(copy)).not.toContain('2026-01-02T03:04:05.000Z')
  const localCopy = validateBackup(await exportBackupJson(true))
  expect(JSON.stringify(localCopy)).toContain('stakan532')
  expect(JSON.stringify(localCopy)).toContain('12345678')
  expect(JSON.stringify(localCopy)).toContain('2026-01-02T03:04:05.000Z')
  expect((await db.clients.get('credentials-client'))?.portalPassword).toBe('12345678')
  expect(() => validateBackup({ ...copy, clients: [{}] })).toThrow()
  expect(() => validateBackup({ ...copy, version: 0 })).toThrow()
  await db.settings.put(profile)
  expect(await db.orders.count()).toBe(0)
  await restoreBackup(copy)
  expect(await db.settings.get('profile')).toEqual(copy.settings)
  expect((await getDevice()).token).toBe('test-only-placeholder')
  expect((await db.settings.get('restore-point'))?.id).toBe('restore-point')
})
