import type { Product } from '@/types/Product'
import { Package, Milk, Coffee, Apple, Croissant, CupSoda, Candy, Nut } from 'lucide-react'
export function ProductImage({ product: p }: { product: Product }) {
  const index = [
    'Молочные продукты',
    'Выпечка',
    'Кофе и чай',
    'Напитки',
    'Сладости',
    'Снеки',
    'Фрукты',
  ].indexOf(p.category)
  const Icon = [Milk, Croissant, Coffee, CupSoda, Candy, Nut, Apple][index] ?? Package
  return p.photo ? (
    <img className="productPic" alt={p.name} src={p.photo} />
  ) : (
    <div className={'productPic tone' + ((index + 1) % 6)}>
      <Icon />
    </div>
  )
}
