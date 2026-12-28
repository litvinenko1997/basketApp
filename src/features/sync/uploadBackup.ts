import { writeBackup } from './writeBackup'
export async function uploadBackup(automatic = false) {
  if (typeof navigator !== 'undefined' && navigator.locks)
    return navigator.locks.request('basket-write-backup', () => writeBackup(automatic))
  return writeBackup(automatic)
}
