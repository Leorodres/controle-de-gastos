import type { CategoryTotal } from '../../types'

const TOP = 6

/** Agrupa o que passa das TOP maiores em "Outras", para a lista caber na tela sem rolar. */
export function foldCategories(categories: CategoryTotal[], top = TOP): CategoryTotal[] {
  if (categories.length <= top + 1) return categories
  const rest = categories.slice(top)
  const total = rest.reduce((a, c) => a + Math.round(Number(c.total) * 100), 0)
  return [
    ...categories.slice(0, top),
    { id: null, name: 'Outras', total: (total / 100).toFixed(2), count: rest.reduce((a, c) => a + c.count, 0) },
  ]
}
