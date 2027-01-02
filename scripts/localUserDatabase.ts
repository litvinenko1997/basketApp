import { portalService } from './portalService'
import { day } from '../src/shared/lib/day'
import type { Plugin } from 'vite'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
export function localUserDatabase(): Plugin {
  const local = (path: string) => resolve(process.cwd(), '.local', path)
  const writeJson = async (key: string, value: unknown) => {
    const path = local(key)
    await mkdir(dirname(path), { recursive: true })
    const temporary = path + '.' + randomUUID() + '.tmp'
    await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', {
      encoding: 'utf8',
      flag: 'wx',
    })
    try {
      await rename(temporary, path)
    } catch (error) {
      await rm(temporary, { force: true })
      throw error
    }
  }
  const { handle, send, expandClientOrderSeries } = portalService({
    readFile: (path) => readFile(local(path), 'utf8'),
    writeJson,
    remove: (path) => rm(local(path), { force: true }),
  })
  return {
    name: 'local-user-database',
    apply: 'serve',
    configureServer(server) {
      const recurringTimer = setInterval(() => {
        void expandClientOrderSeries(day()).catch(() => undefined)
      }, 60_000)
      recurringTimer.unref?.()
      server.httpServer?.once('close', () => clearInterval(recurringTimer))
      server.middlewares.use((request, response, next) => {
        const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
        if (
          pathname !== '/api/users' &&
          pathname !== '/api/client-data' &&
          pathname !== '/api/client-session' &&
          pathname !== '/api/discussion' &&
          pathname !== '/api/client-orders' &&
          pathname !== '/api/client-returns'
        )
          return next()
        void handle(request, response).catch((error: unknown) => {
          send(response, 500, {
            error:
              error instanceof Error ? error.message : 'Не удалось получить доступ к локальной базе',
          })
        })
      })
    },
  }
}
