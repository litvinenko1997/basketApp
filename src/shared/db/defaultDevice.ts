import type { Device } from '@/types/Device'
export const defaultDevice: Device = {
  id: 'device',
  github: {
    owner: 'litvinenko1997',
    repo: 'basketBaza',
    branch: 'main',
    path: 'backups',
    includePdf: true,
  },
  token: '',
  publicToken: '',
  automatic: true,
  lastDay: '',
  digest: '',
  salt: '',
  initialized: false,
  lastRemote: '',
}
