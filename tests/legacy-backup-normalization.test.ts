import { describe, expect, it } from 'vitest'
import { validateBackup } from '@/features/sync/validateBackup'
import { defaultDevice } from '@/shared/db/defaultDevice'
import { profile } from '@/shared/db/profile'

describe('legacy backup normalization', () => {
  it('removes clientPortalIds from every nested backup object', () => {
    const snapshot = validateBackup({
      format: 'basket',
      version: 1,
      exportedAt: '2026-12-31T10:00:00.000Z',
      settings: { ...profile, clientPortalIds: ['old'] },
      github: defaultDevice.github,
      clients: [],
      products: [],
      orders: [],
      returns: [],
      invoices: [],
      syncLogs: [],
      clientPortalIds: ['old'],
      workspace: {
        id: 'workspace',
        clientId: 'client',
        date: '2026-12-31',
        term: 'При получении',
        days: 0,
        comment: '',
        lines: [],
        discount: 0,
        clientPortalIds: ['old'],
      },
    })
    expect(snapshot).not.toHaveProperty('clientPortalIds')
  })
})
