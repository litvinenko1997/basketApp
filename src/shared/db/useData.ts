import { useContext } from 'react'
import { dataContext } from '@/shared/db/dataContext'
export function useData() {
  const value = useContext(dataContext)
  if (!value) throw Error('Нет данных')
  return value
}
