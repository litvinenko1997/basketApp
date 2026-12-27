import { PaymentTerm } from '@/types/PaymentTerm'
export function PaymentFields({
  value,
  days,
  change,
}: {
  value: PaymentTerm
  days: number
  change: (term: PaymentTerm, days: number) => void
}) {
  return (
    <>
      <label>
        Условия оплаты
        <select
          name="term"
          value={value}
          onChange={(e) => {
            const t = PaymentTerm.parse(e.target.value)
            change(t, t === 'Отсрочка' ? days || 7 : 0)
          }}
        >
          {PaymentTerm.options.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      {value === 'Отсрочка' ? (
        <label>
          Отсрочка, дней
          <input
            type="number"
            name="days"
            list="paymentDays"
            required
            min={1}
            max={365}
            value={days || ''}
            onChange={(e) => change(value, Number(e.target.value))}
          />
          <datalist id="paymentDays">
            {[3, 5, 7, 10, 14, 21, 30, 45, 60].map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
      ) : (
        <input type="hidden" name="days" value="0" />
      )}
    </>
  )
}
