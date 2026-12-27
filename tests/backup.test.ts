import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import { db } from '@/shared/db/db'
import { profile } from '@/shared/db/profile'
import { exportBackupJson } from '@/features/sync/exportBackupJson'
import { restoreBackup } from '@/features/sync/restoreBackup'
import { validateBackup } from '@/features/sync/validateBackup'
import { getDevice } from '@/shared/db/getDevice'
import { updateDevice } from '@/shared/db/updateDevice'
test('Валидация, откат, восстановление, изоляция данных авторизации', async () => {
  await db.settings.put({ ...profile, agent: 'Test' })
  await updateDevice({ token: 'test-only-placeholder', digest: 'example-digest' })
  const copy = validateBackup(await exportBackupJson())
  expect(JSON.stringify(copy)).not.toContain('test-only-placeholder')
  expect(JSON.stringify(copy)).not.toContain('example-digest')
  expect(() => validateBackup({ ...copy, clients: [{}] })).toThrow()
  expect(() => validateBackup({ ...copy, version: 0 })).toThrow()
  await db.settings.put(profile)
  expect(await db.orders.count()).toBe(0)
  await restoreBackup(copy)
  expect(await db.settings.get('profile')).toEqual(copy.settings)
  expect((await getDevice()).token).toBe('test-only-placeholder')
  expect((await db.settings.get('restore-point'))?.id).toBe('restore-point')
})
