export function Tag({ value }: { value: string }) {
  const label = value === 'Черновик' ? 'Ожидает' : value
  return (
    <span
      className={
        'tag ' +
        (['Оплачен', 'Оплачена', 'Активен'].includes(value)
          ? 'green'
          : [
                'Отгружен',
                'Подтверждён',
                'Подтверждена',
                'Доставляется',
                'Черновик',
                'Ожидает',
                'Ожидает отгрузки',
              ].includes(value)
            ? 'blue'
            : ['Частично оплачен', 'Частично оплачена', 'Мало товара', 'Срок до 7 дней'].includes(value)
              ? 'amber'
              : ['Просрочено', 'Отменён', 'Отменена', 'Не оплачена', 'Долг'].includes(value)
                ? 'red'
                : '')
      }
    >
      {label}
    </span>
  )
}
