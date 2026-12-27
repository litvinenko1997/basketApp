export function Tag({ value }: { value: string }) {
  return (
    <span
      className={
        'tag ' +
        (['Оплачен', 'Активен'].includes(value)
          ? 'green'
          : ['Отгружен', 'Подтверждён'].includes(value)
            ? 'blue'
            : ['Частично оплачен', 'Мало товара', 'Срок до 7 дней'].includes(value)
              ? 'amber'
              : ['Просрочено', 'Отменён', 'Долг'].includes(value)
                ? 'red'
                : '')
      }
    >
      {value}
    </span>
  )
}
