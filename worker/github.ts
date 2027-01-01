import { Buffer } from 'node:buffer'
const root = 'https://api.github.com/repos/litvinenko1997/basketBaza'
const prefix = 'portal/'
type Entry = { path: string; type: string; sha: string; size?: number }
type Snapshot = { head: string; tree: string; files: Map<string, Entry> }
export class GithubFailure extends Error {}
export class Conflict extends Error {}
export class GitHubStore {
  private snapshot?: Snapshot
  private cache = new Map<string, string>()
  private size = 0
  constructor(private token: string) {}
  private async api(path: string, body?: object, method = body ? 'POST' : 'GET') {
    const r = await fetch(root + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + this.token,
        'User-Agent': 'basket-orders',
        Accept: 'application/vnd.github+json',
        'Cache-Control': 'no-cache',
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      // Workers supports manual redirects. A 3xx must never forward the PAT to another host.
      redirect: 'manual',
    }).catch((e: unknown) => {
      throw new GithubFailure(
        'Соединение с GitHub не установлено (' + (e instanceof TypeError ? 'fetch' : 'network') + ').',
      )
    })
    if (method === 'PATCH' && (r.status === 422 || r.status === 409)) throw new Conflict()
    if (!r.ok) {
      const stage = method + ' ' + (path.split('?')[0].replace(/[a-f0-9]{40}/g, '…') || 'basketBaza')
      const reason =
        r.status === 401
          ? 'Токен недействителен или истёк.'
          : r.status === 429 || r.headers.get('x-ratelimit-remaining') === '0'
            ? 'Достигнут лимит запросов GitHub.'
            : r.status === 403
              ? 'Проверьте права Contents на чтение и запись.'
              : r.status === 404
                ? 'Проверьте доступ к basketBaza и ветку main.'
                : r.status === 422
                  ? 'GitHub не принял изменения. Проверьте правила ветки main.'
                  : 'Повторите подключение позже.'
      throw new GithubFailure('GitHub ' + r.status + ' (' + stage + '). ' + reason)
    }
    return r.json().catch(() => {
      throw new GithubFailure('Сервис GitHub вернул некорректный JSON.')
    })
  }
  async verify() {
    const repo = (await this.api('')) as { private: boolean; full_name: string }
    if (!repo.private || repo.full_name?.toLowerCase() !== 'litvinenko1997/basketbaza')
      throw new GithubFailure('Для заявок нужен приватный репозиторий litvinenko1997/basketBaza.')
  }
  async open() {
    const ref = (await this.api('/git/ref/heads/main')) as { object: { sha: string } }
    const head = ref.object.sha
    if (this.snapshot?.head === head) return this.snapshot
    const commit = (await this.api('/git/commits/' + head)) as { tree: { sha: string } }
    const listing = (await this.api('/git/trees/' + commit.tree.sha + '?recursive=1')) as {
      sha: string
      tree: Entry[]
      truncated: boolean
    }
    if (listing.truncated) throw Error('Incomplete tree')
    const files = new Map(
      listing.tree
        .filter((e) => e.type === 'blob' && e.path.startsWith(prefix))
        .map((e) => [e.path.slice(prefix.length), e]),
    )
    return (this.snapshot = { head, tree: commit.tree.sha, files })
  }
  private filename(key: string) {
    if (!/^[a-zA-Z0-9_/-]+(\.json)?$/.test(key))
      throw new GithubFailure('Не удалось подготовить имя файла JSON для переноса.')
    return key.endsWith('.json') ? key : key + '.json'
  }
  async read(view: Snapshot, key: string) {
    const item = view.files.get(this.filename(key))
    if (!item) return ''
    const cached = this.cache.get(item.sha)
    if (cached !== undefined) return cached
    if ((item.size ?? 0) > 10 * 1024 * 1024) throw Error('File too large')
    const blob = (await this.api('/git/blobs/' + item.sha)) as { content: string; encoding: string }
    if (blob.encoding !== 'base64') throw Error('Incorrect blob')
    const text = Buffer.from(blob.content, 'base64').toString('utf8')
    if (this.size + text.length > 6_000_000) {
      this.cache.clear()
      this.size = 0
    }
    this.cache.set(item.sha, text)
    this.size += text.length
    return text
  }
  async commit(view: Snapshot, writes: Map<string, string | null>) {
    const tree = []
    for (const [key, text] of writes) {
      const file = this.filename(key)
      if (text === null && !view.files.has(file)) continue
      tree.push({
        path: prefix + file,
        mode: '100644',
        type: 'blob',
        ...(text === null ? { sha: null } : { content: text }),
      })
    }
    if (!tree.length) return
    const next = (await this.api('/git/trees', { base_tree: view.tree, tree })) as {
      sha: string
      tree: Entry[]
    }
    if (next.sha === view.tree) return
    const commit = (await this.api('/git/commits', {
      message: 'basket · синхронизация кабинета',
      tree: next.sha,
      parents: [view.head],
    })) as { sha: string }
    await this.api('/git/refs/heads/main', { sha: commit.sha, force: false }, 'PATCH')
    this.snapshot = undefined
  }
}
