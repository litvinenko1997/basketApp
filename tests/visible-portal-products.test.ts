import { expect, test } from 'vitest'
import { Product } from '@/types/Product'
import { visiblePortalProducts } from '@/entities/clients/visiblePortalProducts'

const product = (id: string, category: string) =>
  Product.parse({
    id,
    name: id,
    category,
    unit: 'шт.',
    price: 100,
    vat: 0,
    pack: 1,
    stock: 10,
    active: true,
    photo: '',
  })

test('portal product access combines allowed categories and explicit products', () => {
  const products = [
    product('bread-1', 'Выпечка'),
    product('bread-2', 'Выпечка'),
    product('drink-1', 'Напитки'),
  ]

  expect(visiblePortalProducts(products).map((item) => item.id)).toEqual([
    'bread-1',
    'bread-2',
    'drink-1',
  ])
  expect(
    visiblePortalProducts(products, {
      portalCatalogCategories: ['Выпечка'],
      portalCatalogProductIds: ['drink-1'],
    }).map((item) => item.id),
  ).toEqual(['bread-1', 'bread-2', 'drink-1'])
  expect(
    visiblePortalProducts(products, {
      portalCatalogCategories: [],
      portalCatalogProductIds: [],
    }),
  ).toEqual([])
})
