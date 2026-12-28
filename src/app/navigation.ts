import {
  ChartNoAxesCombined,
  LayoutDashboard,
  UsersRound,
  Package,
  ClipboardList,
  Undo2,
  UserRound,
} from 'lucide-react'
export const navigation = [
  { key: 'dashboard', label: 'Дашборд', icon: LayoutDashboard },
  { key: 'clients', label: 'Клиенты', icon: UsersRound },
  { key: 'catalog', label: 'Каталог', icon: Package },
  { key: 'orders', label: 'Заявки', icon: ClipboardList },
  { key: 'returns', label: 'Возвраты', icon: Undo2 },
  { key: 'analytics', label: 'Аналитика', icon: ChartNoAxesCombined },
  { key: 'profile', label: 'Профиль', icon: UserRound },
]
