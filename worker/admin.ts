import type { Storage } from './index'
import { adminLogin } from '../src/types/UserAccount'
import { unseal } from './vault'
import { createHmac, pbkdf2Sync, timingSafeEqual } from 'node:crypto'
import { Buffer } from 'node:buffer'
// Workers caps PBKDF2 at 100,000 iterations. Keep the pepper outside SQLite.
function passwordDigest(password: string, salt: string, secret: string) {
  if (!secret) throw Error('Missing administrator password pepper')
  const derived = pbkdf2Sync(password, salt, 100000, 32, 'sha256')
  return createHmac('sha256', secret).update('basket-admin-v1:').update(derived).digest('base64')
}
export class Admin {
  constructor(private storage: Storage) {
    storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS admin_auth(id INTEGER PRIMARY KEY,salt TEXT,digest TEXT)',
    )
    storage.sql.exec('CREATE TABLE IF NOT EXISTS admin_sessions(token TEXT PRIMARY KEY,expires INTEGER)')
  }
  valid(token: string) {
    return (
      typeof token === 'string' &&
      token.startsWith('adm_') &&
      !!Array.from(
        this.storage.sql.exec(
          'SELECT 1 FROM admin_sessions WHERE token=? AND expires>?',
          token,
          Date.now(),
        ),
      ).length
    )
  }
  async handle(input: Record<string, string>, key: string, secret: string, config?: string) {
    const fail = (error: string, status = 401) => Response.json({ error }, { status })
    const { action, login, password, token } = input
    if (action === 'logout') {
      if (this.valid(token)) this.storage.sql.exec('DELETE FROM admin_sessions WHERE token=?', token)
      return Response.json({ ok: true })
    }
    if (action === 'backup') {
      if (!this.valid(token)) return fail('Войдите заново')
      if (!config) return fail('Хранилище не подключено', 409)
      if (!/^\/contents\/backups\/(latest\.json|parts\/[a-f0-9]{64}\.bin)\?ref=main$/.test(input.path))
        return fail('Недоступный файл', 403)
      const backup = await fetch('https://api.github.com/repos/litvinenko1997/basketBaza' + input.path, {
        redirect: 'manual',
        headers: {
          Authorization: 'Bearer ' + (await unseal(secret, config)),
          'User-Agent': 'basket-orders',
          Accept:
            input.raw === 'yes'
              ? 'application/vnd.github.raw+json'
              : 'application/vnd.github.object+json',
        },
      })
      if (backup.status >= 300 && backup.status < 400)
        return fail('GitHub перенаправил запрос копии. Проверьте адрес репозитория.', 502)
      return backup
    }
    const row = Array.from(this.storage.sql.exec('SELECT * FROM admin_auth WHERE id=1'))[0]
    if (login !== adminLogin || typeof password !== 'string' || !password || password.length > 128)
      return fail('Неверный логин или пароль')
    if (action === 'register' || action === 'reset') {
      if (action === 'register' && row)
        return fail('Администратор уже зарегистрирован. Войдите по паролю.', 409)
      if (action === 'reset' && !row) return fail('Сначала активируйте учётную запись', 409)
      let proof = action === 'register' ? input.proof : ''
      if (input.pat) {
        const res = await fetch(
          'https://api.github.com/repos/litvinenko1997/basketBaza/contents/portal-key.json?ref=main',
          {
            redirect: 'manual',
            headers: {
              Authorization: 'Bearer ' + input.pat,
              'User-Agent': 'basket-orders',
              Accept: 'application/vnd.github.raw+json',
            },
          },
        )
        if (!res.ok)
          return fail(
            'GitHub не подтвердил доступ к basketBaza. Проверьте PAT и право Contents на чтение. Код ' +
              res.status,
            403,
          )
        proof = ((await res.json()) as { key: string }).key
      }
      if (!proof || proof !== key) return fail('Не удалось подтвердить доступ к basketBaza', 403)
    } else {
      if (!row) return fail('Требуется однократное подтверждение доступа к basketBaza', 428)
      if (
        !['login', 'change'].includes(action) ||
        !timingSafeEqual(
          Buffer.from(passwordDigest(password, row.salt, secret)),
          Buffer.from(row.digest),
        )
      )
        return fail('Неверный логин или пароль')
      if (action === 'change' && !this.valid(token)) return fail('Войдите заново')
    }
    if (action !== 'login') {
      const next = action === 'change' ? input.next : password
      if (typeof next !== 'string' || next.length < 8 || next.length > 128 || /\s/.test(next))
        return fail('Пароль должен содержать 8–128 символов без пробелов', 400)
      const salt = crypto.randomUUID(),
        digest = passwordDigest(next, salt, secret)
      this.storage.transactionSync(() => {
        this.storage.sql.exec('INSERT OR REPLACE INTO admin_auth VALUES(1,?,?)', salt, digest)
        this.storage.sql.exec('DELETE FROM admin_sessions')
      })
    }
    this.storage.sql.exec('DELETE FROM admin_sessions WHERE expires<=?', Date.now())
    const session = 'adm_' + crypto.randomUUID()
    this.storage.sql.exec('INSERT INTO admin_sessions VALUES(?,?)', session, Date.now() + 30 * 86400000)
    return Response.json({ session, backup: !!config })
  }
}
