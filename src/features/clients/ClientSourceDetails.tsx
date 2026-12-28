import type { ClientSource } from '@/types/ClientSource'
export function ClientSourceDetails({ source }: { source: ClientSource }) {
  return (
    <details className="sourceDetails">
      <summary>
        Строка импорта · {source.sheet} · № {source.row}
      </summary>
      <small>{source.file} · исходные сведения на дату загрузки</small>
      <dl className="facts">
        {source.cells.map(([title, value, url], i) => (
          <div key={i}>
            <dt>{title}</dt>
            <dd>
              {value}
              {/^https?:\/\//i.test(url) && (
                <a className="link" rel="noopener noreferrer" target="_blank" href={url}>
                  {' '}
                  Открыть источник ↗
                </a>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
