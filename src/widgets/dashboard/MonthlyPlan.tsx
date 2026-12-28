import { useData } from '@/shared/db/useData'
import { monthProgress } from '@/entities/metrics/monthProgress'
import { money } from '@/shared/lib/money'
import { Target, ChevronRight } from 'lucide-react'
export function MonthlyPlan() {
  const { today, settings, orders, returns } = useData()
  const goal = settings.monthlyGoal ?? 0
  const { revenue, forecast, left, percent } = monthProgress(
    orders,
    returns,
    today,
    goal,
    settings.deductReturns,
  )
  const label = new Date(today + 'T12:00:00').toLocaleDateString('ru-RU', { month: 'long' })
  return (
    <div className="goal">
      <div className="row spread">
        <a href="#/profile/sales" className="goalLink" title="Настроить план продаж">
          <Target />
          План · {label}
          <ChevronRight />
        </a>
        {goal > 0 && <b className={left === 0 ? 'success' : ''}>{percent.toLocaleString('ru-RU')}%</b>}
      </div>
      {goal > 0 ? (
        <>
          <div
            className="goalTrack"
            role="progressbar"
            aria-label="Выполнение плана за месяц"
            aria-valuenow={Math.max(0, Math.min(100, percent))}
          >
            <span style={{ width: Math.max(0, Math.min(100, percent)) + '%' }} />
          </div>
          <div className="row spread wrap">
            <small>
              {money(revenue)} из {money(goal)}
            </small>
            <small>{left ? 'Осталось ' + money(left) : 'Выполнен'}</small>
          </div>
          <small>Прогноз до конца месяца · {money(forecast)}</small>
        </>
      ) : (
        <a className="link" href="#/profile/sales">
          Задать план продаж
        </a>
      )}
    </div>
  )
}
