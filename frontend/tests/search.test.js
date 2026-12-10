import assert from 'node:assert/strict'
import test from 'node:test'
import { makeLocale } from '../src/i18n.js'
import { matchesDish, matchesOrder, searchTerms } from '../src/search.js'

const lagman = {
  name: 'Лагман', description: 'Тянутая лапша, баранина, перец', category: 'Супы',
}

test('search covers names, ingredients and categories in any supported language', () => {
  for (const query of ['  ЛАГМАН ', '  lamb   soups ', 'қой еті', 'lagman сорпалар', ' ']) {
    assert.ok(matchesDish(searchTerms(query), lagman), query)
  }
  assert.equal(matchesDish(searchTerms('lamb dessert'), lagman), false)
  assert.ok(matchesDish(searchTerms('свекл'), { name: 'Салат из свёклы' }))
})

test('cart and order searches match original dish snapshots across languages', () => {
  const order = { items: [{ name: 'Бургер с говядиной', special: 'Вторая говяжья котлета без доплаты' }] }
  assert.ok(matchesOrder(searchTerms('burger'), order))
  assert.ok(matchesOrder(searchTerms('котлеті тегін'), order))
  assert.equal(matchesOrder(searchTerms('суп'), order), false)
})

test('untranslated restaurant text remains readable and searchable', () => {
  const dish = { name: 'Seasonal stew', description: 'Garden herbs', category: 'Specials' }
  for (const language of ['ru', 'en', 'kk']) {
    assert.equal(makeLocale(language).food(dish.name), dish.name)
  }
  assert.ok(matchesDish(searchTerms('garden specials'), dish))
})

test('language changes translate menu text and preserve interpolated values', () => {
  const en = makeLocale('en')
  const kk = makeLocale('kk')
  assert.equal(en.food('Кумыс'), 'Kumis')
  assert.equal(kk.food('Кумыс'), 'Қымыз')
  assert.equal(en.t('Блюд найдено: {count}', { count: 2 }), 'Dishes found: 2')
  assert.equal(kk.t('Блюд найдено: {count}', { count: 0 }), 'Табылған тағам саны: 0')
})
