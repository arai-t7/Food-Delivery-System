import { useEffect, useState } from 'react'
import { api } from './api'
import { useLanguage } from './i18n'
import FoodSearch from './FoodSearch'
import { matchesDish, searchTerms } from './search'

const profileFields = [
  ['name', 'Название'], ['description', 'Описание'], ['address', 'Адрес'],
  ['phone', 'Телефон'], ['opening_hours', 'Часы работы'], ['logo', 'Ссылка на логотип', 'url'],
]
const dishFields = [
  ['name', 'Название'], ['description', 'Описание'], ['price', 'Цена, ₸', 'number'],
  ['image', 'Ссылка на фото', 'url'],
]
const kinds = {
  other: 'Другое', drink: 'Напиток', salad: 'Салат', first: 'Первое', main: 'Второе',
}

export function RestaurantFields({ value, onChange }) {
  return <Fields fields={profileFields} value={value} onChange={onChange} />
}

function Fields({ fields, value, onChange }) {
  const { t } = useLanguage()
  return fields.map(([key, label, type = 'text']) => (
    <label key={key}>{t(label)}
      <input type={type} min={type === 'number' ? 1 : undefined}
        minLength={key === 'phone' ? 6 : undefined} required={type !== 'url'}
        value={value[key] ?? ''} onChange={(event) => onChange({ ...value, [key]: event.target.value })} />
    </label>
  ))
}

const quizProfiles = {
  '': 'Не участвует', fresh: 'Лёгкое и свежее', comfort: 'Мягкое и согревающее',
  hearty: 'Сытное и пряное', sweet: 'К чаю и сладкое', refreshing: 'Освежающее',
}
const flags = [
  ['quiz_enabled', 'Тест по вкусам'], ['challenge_enabled', 'Блюдо дня'], ['split_enabled', 'Разделить счёт'],
]

const blankCategory = { name: '', kind: 'other', quiz_profile: '' }
const blankDish = { name: '', description: '', image: '', price: '', category_id: '', is_available: true, challenge_extra: '', challenge_price: null }

export function RestaurantDashboard() {
  const { t, food, tenge } = useLanguage()
  const [profile, setProfile] = useState(null)
  const [features, setFeatures] = useState(null)
  const [categories, setCategories] = useState([])
  const [query, setQuery] = useState('')
  const [dishes, setDishes] = useState([])
  const [category, setCategory] = useState(blankCategory)
  const [dish, setDish] = useState(blankDish)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('/api/restaurants/mine').then(async (restaurant) => {
      setProfile(restaurant)
      setFeatures(restaurant.features)
      const [nextCategories, nextDishes] = await Promise.all([
        api(`/api/restaurants/${restaurant.id}/categories`), api('/api/restaurants/mine/dishes'),
      ])
      setCategories(nextCategories)
      setDishes(nextDishes)
    }).catch((err) => setError(err.message))
  }, [])

  async function save(path, method, body, onSaved) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await api(`/api/restaurants/mine${path}`, {
        method, body: body === undefined ? undefined : JSON.stringify(body),
      })
      await onSaved(result)
      setMessage(method === 'DELETE' ? 'Удалено.' : 'Сохранено.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function reloadCategories() {
    setCategories(await api(`/api/restaurants/${profile.id}/categories`))
    setCategory(blankCategory)
  }

  async function reloadDishes() {
    setDishes(await api('/api/restaurants/mine/dishes'))
    setDish(blankDish)
  }

  const terms = searchTerms(query)
  const categoryNames = new Map(categories.map((item) => [item.id, item.name]))
  const visible = dishes.filter((item) => matchesDish(terms, item, categoryNames.get(item.category_id)))

  if (!profile) return <p className={error ? 'error' : 'wait'}>{t(error || 'Загрузка профиля…')}</p>

  return (
    <section className="restaurant-tools">
      <div className="section-head"><h1>{t('Управление рестораном')}</h1></div>
      {error && <p className="error" role="alert">{t(error)}</p>}
      {message && <p role="status">{t(message)}</p>}
      <div className="restaurant-panels">
        <section className="slip">
          <h2>{t('Профиль')}</h2>
          <form onSubmit={(event) => { event.preventDefault(); save('', 'PUT', profile, setProfile) }}>
            <RestaurantFields value={profile} onChange={setProfile} />
            <button className="action" disabled={busy}>{t('Сохранить профиль')}</button>
          </form>
          {features && <form className="feature-settings" onSubmit={(event) => {
            event.preventDefault()
            save('/features', 'PUT', features, setFeatures)
          }}>
            <h2>{t('Для гостей')}</h2>
            {flags.map(([key, label]) => (
              <label className="flag" key={key}>
                <input type="checkbox" checked={features[key]} onChange={(event) => setFeatures({ ...features, [key]: event.target.checked })} />
                {t(label)}
              </label>
            ))}
            <button className="action" disabled={busy}>{t('Сохранить функции')}</button>
          </form>}
        </section>
        <section className="slip">
          <h2>{t('Категории')}</h2>
          <form onSubmit={(event) => {
            event.preventDefault()
            save(category.id ? `/categories/${category.id}` : '/categories', category.id ? 'PUT' : 'POST', category, reloadCategories)
          }}>
            <Fields fields={[[ 'name', 'Название категории' ]]} value={category} onChange={setCategory} />
            <label>{t('Тип для Mystery Meal')}
              <select value={category.kind} onChange={(event) => setCategory({ ...category, kind: event.target.value })}>
                {Object.entries(kinds).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
              </select>
            </label>
            <label>{t('Вкусовой профиль для теста')}
              <select value={category.quiz_profile} onChange={(event) => setCategory({ ...category, quiz_profile: event.target.value })}>
                {Object.entries(quizProfiles).map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
              </select>
            </label>
            <button className="action" disabled={busy}>{category.id ? t('Сохранить категорию') : t('Добавить категорию')}</button>
            {category.id && <button type="button" onClick={() => setCategory(blankCategory)}>{t('Отмена')}</button>}
          </form>
          <ul>{categories.map((item) => (
            <li key={item.id}>
              <div><b>{food(item.name)}</b><span>{t(kinds[item.kind])}{item.quiz_profile && ` · ${t(quizProfiles[item.quiz_profile])}`}</span></div>
              <div className="cats">
                <button type="button" onClick={() => setCategory(item)}>{t('Изменить')}</button>
                <button type="button" disabled={busy} onClick={() => save(`/categories/${item.id}`, 'DELETE', undefined, reloadCategories)}>{t('Удалить')}</button>
              </div>
            </li>
          ))}</ul>
        </section>
        <section className="slip">
          <h2>{t('Блюда')}</h2>
          <form onSubmit={(event) => {
            event.preventDefault()
            save(dish.id ? `/dishes/${dish.id}` : '/dishes', dish.id ? 'PUT' : 'POST', dish, reloadDishes)
          }}>
            <Fields fields={dishFields} value={dish} onChange={setDish} />
            <label>{t('Категория')}
              <select required value={dish.category_id} onChange={(event) => setDish({ ...dish, category_id: event.target.value })}>
                <option value="">{t('Выберите категорию')}</option>
                {categories.map((item) => <option key={item.id} value={item.id}>{food(item.name)}</option>)}
              </select>
            </label>
            <fieldset className="challenge-settings">
              <legend>{t('Блюдо дня')}</legend>
              <p>{t('Опишите добавку или особую подачу. Блюда с описанием чередуются каждый день.')}</p>
              <label>{t('Особенность блюда')}
                <input maxLength={160} placeholder={t('Например, вторая котлета')} value={dish.challenge_extra}
                  onChange={(event) => setDish({ ...dish, challenge_extra: event.target.value,
                    challenge_price: event.target.value.trim() ? dish.challenge_price : null })} />
              </label>
              <label>{t('Цена в этот день, ₸')}
                <input type="number" min="1" max="100000000" placeholder={t('Обычная цена')} disabled={!dish.challenge_extra.trim()}
                  value={dish.challenge_price ?? ''} onChange={(event) => setDish({ ...dish, challenge_price: event.target.value || null })} />
              </label>
            </fieldset>
            <label className="flag"><input className="inline-check" type="checkbox" checked={dish.is_available}
              onChange={(event) => setDish({ ...dish, is_available: event.target.checked })} /> {t('В наличии')}</label>
            <button className="action" disabled={busy || !categories.length}>{dish.id ? t('Сохранить блюдо') : t('Добавить блюдо')}</button>
            {dish.id && <button type="button" onClick={() => setDish(blankDish)}>{t('Отмена')}</button>}
          </form>
          <FoodSearch value={query} onChange={setQuery} />
          {terms.length > 0 && !visible.length && <p role="status">{t('Ничего не найдено. Попробуйте другой запрос.')}</p>}
          <ul>{visible.map((item) => (
            <li key={item.id}>
              <div className="dish-setting-name"><b>{food(item.name)}</b><span>{tenge(item.price)} · {item.is_available ? t('В наличии') : t('Нет в наличии')}</span>
                {item.challenge_extra && <span>{t('Блюдо дня')} · {food(item.challenge_extra)} · {tenge(item.challenge_price ?? item.price)}</span>}
              </div>
              <div className="cats">
                <button type="button" onClick={() => setDish(item)}>{t('Изменить')}</button>
                <button type="button" disabled={busy} onClick={() => save(`/dishes/${item.id}`, 'DELETE', undefined, reloadDishes)}>{t('Удалить')}</button>
              </div>
            </li>
          ))}</ul>
        </section>
      </div>
    </section>
  )
}

export function SplitBill({ total }) {
  const { t, tenge } = useLanguage()
  const [people, setPeople] = useState('2')
  const count = Number(people)
  const valid = Number.isSafeInteger(count) && count >= 2
  const base = valid ? Math.floor(total / count) : 0
  const extra = valid ? total % count : 0

  return (
    <div className="bill-split">
      <label>{t('На сколько человек разделить счёт?')}
        <input type="number" min="2" step="1" value={people} onChange={(event) => setPeople(event.target.value)} />
      </label>
      {!valid && <p className="error" role="status">{t('Введите целое число от двух.')}</p>}
      {valid && <p aria-live="polite">{extra
        ? t('{extra} чел. по {higher}, {rest} чел. по {base}', { extra, higher: tenge(base + 1), rest: count - extra, base: tenge(base) })
        : t('По {base} на человека', { base: tenge(base) })}</p>}
    </div>
  )
}

const sets = {
  main: ['drink', 'salad', 'main'],
  first: ['drink', 'salad', 'first'],
  both: ['drink', 'salad', 'first', 'main'],
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)]
}

export function MysteryMeal({ menu, onAdd }) {
  const { t, food, tenge } = useLanguage()
  const [budget, setBudget] = useState('')
  const [mode, setMode] = useState('single')
  const [category, setCategory] = useState('')
  const [structure, setStructure] = useState('main')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  function generate(event) {
    event.preventDefault()
    const limit = Number(budget)
    if (mode === 'single') {
      const dish = pick(menu.filter((item) => item.price <= limit && (!category || item.category === category)))
      setResult(dish ? [dish] : [])
      return
    }

    const groups = sets[structure].map((kind) => menu.filter((item) => item.kind === kind))
    const minimums = groups.map((group) => group.reduce((min, item) => Math.min(min, item.price), Infinity))
    if (minimums.reduce((sum, price) => sum + price, 0) > limit) {
      setResult([])
      return
    }

    let remaining = limit
    setResult(groups.map((group, index) => {
      const reserve = minimums.slice(index + 1).reduce((sum, price) => sum + price, 0)
      const dish = pick(group.filter((item) => item.price <= remaining - reserve))
      remaining -= dish.price
      return dish
    }))
  }

  return (
    <details className="slip mystery">
      <summary>Mystery Meal</summary>
      <form onSubmit={generate} onChange={() => setResult(null)}>
        <label>{t('Бюджет, ₸')} <input type="number" min="1" required value={budget} onChange={(event) => setBudget(event.target.value)} /></label>
        <label>{t('Что подобрать')}
          <select value={mode} onChange={(event) => setMode(event.target.value)}>
            <option value="single">{t('Одну позицию')}</option><option value="set">{t('Набор')}</option>
          </select>
        </label>
        {mode === 'single' ? (
          <label>{t('Категория')}
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">{t('Любая')}</option>
              {[...new Set(menu.map((item) => item.category))].map((name) => <option key={name} value={name}>{food(name)}</option>)}
            </select>
          </label>
        ) : (
          <label>{t('Состав набора')}
            <select value={structure} onChange={(event) => setStructure(event.target.value)}>
              {Object.entries(sets).map(([key, group]) => <option key={key} value={key}>{group.map((kind) => t(kinds[kind])).join(' + ')}</option>)}
            </select>
          </label>
        )}
        <button className="action" disabled={busy}>{result ? t('Подобрать снова') : t('Подобрать')}</button>
      </form>
      {result && (result.length ? (
        <>
          <ul>{result.map((item) => <li key={item.id}><div><b>{food(item.name)}</b><span>{tenge(item.price)}</span></div></li>)}</ul>
          <p>{t('Итого')} {tenge(result.reduce((sum, item) => sum + item.price, 0))}</p>
          <button type="button" className="action" disabled={busy} onClick={async () => {
            setBusy(true)
            try {
              if (await onAdd(result.map((item) => item.id))) setResult(null)
            } finally {
              setBusy(false)
            }
          }}>{t('Добавить в чек')}</button>
        </>
      ) : <p role="status">{t('Подходящих блюд нет. Увеличьте бюджет или измените категорию или состав набора.')}</p>)}
    </details>
  )
}
