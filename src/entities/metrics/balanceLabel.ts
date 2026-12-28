export function balanceLabel(balance: number) {
  return balance > 0 ? 'Долг покупателя' : balance < 0 ? 'В пользу покупателя' : 'Расчёты закрыты'
}
