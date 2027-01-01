import type { Client } from '@/types/Client'
import type { Product } from '@/types/Product'

export function visiblePortalProducts(
  products: Product[],
  client?: Pick<Client, 'portalCatalogCategories' | 'portalCatalogProductIds'>,
) {
  const categories = client?.portalCatalogCategories
  const productIds = client?.portalCatalogProductIds
  if (categories === undefined && productIds === undefined) return products
  return products.filter(
    (product) => categories?.includes(product.category) || productIds?.includes(product.id),
  )
}
