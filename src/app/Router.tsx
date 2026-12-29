import { Analytics } from '@/pages/Analytics'
import { Dashboard } from '@/pages/Dashboard'
import { Clients } from '@/pages/Clients'
import { ClientDetails } from '@/pages/ClientDetails'
import { ClientEditor } from '@/pages/ClientEditor'
import { Catalog } from '@/pages/Catalog'
import { ProductDetails } from '@/pages/ProductDetails'
import { ProductEditor } from '@/pages/ProductEditor'
import { Orders } from '@/pages/Orders'
import { OrderDetails } from '@/pages/OrderDetails'
import { OrderEditor } from '@/pages/OrderEditor'
import { Returns } from '@/pages/Returns'
import { ReturnEditor } from '@/pages/ReturnEditor'
import { ReturnDetails } from '@/pages/ReturnDetails'
import { Profile } from '@/pages/Profile'
export function Router({
  section,
  id,
  param,
  delivery,
}: {
  section: string
  id?: string
  param?: string
  delivery?: string
}) {
  switch (section) {
    case 'clients':
      return !id ? (
        <Clients />
      ) : id === 'new' || id === 'edit' ? (
        <ClientEditor id={param} />
      ) : (
        <ClientDetails id={id} section={param} />
      )
    case 'catalog':
      return !id ? (
        <Catalog />
      ) : id === 'new' || id === 'edit' ? (
        <ProductEditor id={param} />
      ) : (
        <ProductDetails id={id} />
      )
    case 'orders':
      return !id ? (
        <Orders />
      ) : id === 'new' || id === 'edit' ? (
        <OrderEditor delivery={delivery} edit={id === 'edit'} param={param} />
      ) : (
        <OrderDetails id={id} />
      )
    case 'returns':
      return !id ? (
        <Returns />
      ) : id === 'new' || id === 'edit' ? (
        <ReturnEditor param={param} delivery={delivery} edit={id === 'edit'} />
      ) : (
        <ReturnDetails id={id} />
      )
    case 'analytics':
      return <Analytics />
    case 'profile':
      return <Profile anchor={id} />
    default:
      return <Dashboard />
  }
}
