import { menuTranslations } from './locales/menu.js'

function normalize(value) {
  return value.normalize('NFKC').toLowerCase().replaceAll('ё', 'е')
}

export function searchTerms(query) {
  return normalize(query).trim().split(/\s+/).filter(Boolean)
}

export function matchesFood(terms, ...fields) {
  if (!terms.length) return true
  const text = fields.filter(Boolean).flatMap((field) => [field, ...(menuTranslations.get(field) || [])])
  const searchable = normalize(text.join(' '))
  return terms.every((term) => searchable.includes(term))
}

export function matchesDish(terms, dish, category = dish.category) {
  return matchesFood(terms, dish.name, dish.description, category)
}

export function matchesOrder(terms, order) {
  return !terms.length || order.items.some((item) => matchesFood(terms, item.name, item.special))
}
