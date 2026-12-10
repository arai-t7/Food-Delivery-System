import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ROLE_HOME, ROLE_LABEL, STEPS, api, clearToken, getToken, setToken } from './api'
import { LanguageSelect } from './LanguageProvider'
import { useLanguage } from './i18n'
import FoodSearch from './FoodSearch'
import { matchesDish, matchesFood, matchesOrder, searchTerms } from './search'
import FortuneWheel from './FortuneWheel'
import { DailyChallenge, FoodQuiz } from './FoodExperiences'
import { MysteryMeal, RestaurantDashboard, RestaurantFields, SplitBill } from './RestaurantTools'

const AuthContext = createContext(null)

function useAuth() {
  return useContext(AuthContext)
}

function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <svg viewBox="0 0 32 32">
        <path d="M5 14h22c0 7.2-4.6 12-11 12S5 21.2 5 14z" />
        <path d="M11 9c.4-2 1.2-3.2 1.6-4M16 8c.3-2.2 1-3.6 1.4-4.6M21 9c.2-1.6.8-2.8 1.2-3.6" />
      </svg>
    </span>
  )
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!getToken()) {
      setReady(true)
      return
    }
    api('/api/auth/me')
      .then(setUser)
      .catch(() => {
        clearToken()
        setUser(null)
      })
      .finally(() => setReady(true))
  }, [])

  const value = useMemo(
    () => ({
      user,
      ready,
      async enter(path, body) {
        const data = await api(path, { method: 'POST', body: JSON.stringify(body) })
        setToken(data.token)
        setUser(data.user)
        return data.user
      },
      exit() {
        clearToken()
        setUser(null)
      },
    }),
    [user, ready],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function RequireAuth({ roles, children }) {
  const { t } = useLanguage()
  const { user, ready } = useAuth()
  if (!ready) return <p className="wait">{t('Открываем смену…')}</p>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={ROLE_HOME[user.role]} replace />
  return children
}

function Home() {
  const { t } = useLanguage()
  const { user, ready } = useAuth()
  if (!ready) return <p className="wait">{t('Открываем смену…')}</p>
  if (!user) return <Catalog />
  return <Navigate to={ROLE_HOME[user.role]} replace />
}

function Gate({ mode }) {
  const { t } = useLanguage()
  const { enter, user, ready } = useAuth()
  const { state } = useLocation()
  const returnSearch = state?.query ? '?' + new URLSearchParams({ q: state.query }) : ''
  const returnMenu = /^\d+$/.test(state?.restaurantId) ? `/menu/${state.restaurantId}${returnSearch}` : '/menu'
  const navigate = useNavigate()
  const [form, setForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isRegister = mode === 'register'
  const [restaurant, setRestaurant] = useState(null)

  useEffect(() => {
    if (ready && user) navigate(user.role === 'client' ? returnMenu : ROLE_HOME[user.role], { replace: true })
  }, [ready, user, navigate, returnMenu])

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = isRegister
        ? (restaurant ? { ...form, restaurant } : form)
        : { email: form.email, password: form.password }
      await enter(isRegister ? (restaurant ? '/api/auth/register/restaurant' : '/api/auth/register') : '/api/auth/login', body)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="gate">
      <section className="story">
        <p className="brand"><Mark /> food CRM</p>
        <h1>{t('Заказ идёт одним чеком: казан, курьер, дверь.')}</h1>
        <p className="lede">
          {t('Клиент собирает чек и следит, где еда. Кухня, курьер и стол видят тот же номер.')}
        </p>
        <ol className="story-list">
          <li>{t('Шурпа и лагман')}</li>
          <li>{t('Плов, манты, казан-кебаб')}</li>
          <li>{t('Самса и чай с чабрецом')}</li>
        </ol>
      </section>
      <section className="gate-form">
        <LanguageSelect />
        <h2>{isRegister ? t('Регистрация') : t('Вход')}</h2>
        <p className="hint">
          {isRegister
            ? t('Выберите тип аккаунта.')
            : t('После входа откроется экран вашей роли.')}
        </p>
        <form onSubmit={submit}>
          {isRegister && (
            <>
              <label>{t('Тип аккаунта')}
                <select value={restaurant ? 'restaurant' : 'client'} onChange={(event) => setRestaurant(event.target.value === 'restaurant' ? {} : null)}>
                  <option value="client">{t('Клиент')}</option><option value="restaurant">{t('Ресторан')}</option>
                </select>
              </label>
              <label>
                {t('Имя')}
                <input value={form.full_name} onChange={(e) => setField('full_name', e.target.value)} required minLength={2} />
              </label>
              <label>
                {t('Телефон')}
                <input value={form.phone} onChange={(e) => setField('phone', e.target.value)} required minLength={6} />
              </label>
            </>
          )}
          <label>
            {t('Почта')}
            <input type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} required />
          </label>
          <label>
            {t('Пароль')}
            <input type="password" value={form.password} onChange={(e) => setField('password', e.target.value)} required minLength={6} />
          </label>
          {isRegister && restaurant && <RestaurantFields value={restaurant} onChange={setRestaurant} />}
          {error && <p className="error">{t(error)}</p>}
          <button className="action" type="submit" disabled={busy}>
            {busy ? t('Секунду…') : isRegister ? t('Создать аккаунт') : t('Войти')}
          </button>
        </form>
        {isRegister ? (
          <p className="switch">{t('Уже есть аккаунт?')} <Link to="/login" state={state}>{t('Войти')}</Link></p>
        ) : (
          <p className="switch">{t('Первый раз?')} <Link to="/register" state={state}>{t('Регистрация')}</Link></p>
        )}
        {!isRegister && (
          <div className="staff">
            <p>{t('Персонал, пароль food-crm-demo')}</p>
            {[
              ['admin@example.com', 'Стол'],
              ['kitchen@example.com', 'Кухня'],
              ['courier@example.com', 'Маршрут'],
            ].map(([email, label]) => (
              <button key={email} type="button" onClick={() => setField('email', email)}>
                <span>{email}</span>
                <span>{t(label)}</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

function Shell({ children }) {
  const { t } = useLanguage()
  const { user, exit } = useAuth()
  const navigate = useNavigate()
  const client = user?.role === 'client'

  return (
    <div className="shell">
      <header className="top">
        <Link to={user ? ROLE_HOME[user.role] : '/'} className="brand"><Mark /> food CRM</Link>
        <nav>
          {client ? (
            <>
              <NavLink to="/menu" end>{t('Рестораны')}</NavLink>
              <NavLink to="/cart">{t('Корзина')}</NavLink>
              <NavLink to="/orders">{t('Заказы')}</NavLink>
            </>
          ) : user ? (
            <>
              <span className="role-chip">{t(ROLE_LABEL[user.role])}</span>
              {user.role === 'restaurant' && <><NavLink to="/kitchen">{t('Заказы')}</NavLink><NavLink to="/restaurant">{t('Профиль и меню')}</NavLink></>}
            </>
          ) : (
            <><NavLink to="/login">{t('Войти')}</NavLink><NavLink to="/register">{t('Регистрация')}</NavLink></>
          )}
        </nav>
        <LanguageSelect />
        {user && <div className="who">
          <span>{user.full_name}</span>
          <button
            type="button"
            onClick={() => {
              exit()
              navigate('/login')
            }}
          >
            {t('Выйти')}
          </button>
        </div>}
      </header>
      {children}
    </div>
  )
}

function Slip({ cart, onQty, onCheckout, searchable = false }) {
  const { t, food, tenge } = useLanguage()
  const [query, setQuery] = useState('')
  const terms = searchTerms(query)
  const visible = cart.items.filter((item) => matchesFood(terms, item.name, item.special))
  const [address, setAddress] = useState('')
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onCheckout({ address, comment })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <aside className="slip">
      <header>
        <p>{t('Чек')}</p>
        <strong>{cart.count ? t('{count} поз.', { count: cart.count }) : t('пусто')}</strong>
      </header>
      {searchable && cart.items.length > 0 && (
        <FoodSearch value={query} onChange={setQuery} label="Поиск в корзине" placeholder="Название блюда" />
      )}
      {cart.items.length === 0 ? (
        <p className="empty">{t('Добавьте блюдо — оно встанет в этот чек.')}</p>
      ) : !visible.length ? (
        <p className="empty" role="status">{t('Ничего не найдено. Попробуйте другой запрос.')}</p>
      ) : (
        <ul>
          {visible.map((item) => (
            <li key={item.id}>
              <div>
                <b>{food(item.name)}</b>
                <span>{tenge(item.line_total)}</span>
              </div>
              {item.special && <small className="line-special">{food(item.special)}</small>}
              <div className="qty">
                <button type="button" onClick={() => onQty(item.id, item.quantity - 1)} aria-label={t('Меньше')}>−</button>
                <span>{item.quantity}</span>
                <button type="button" onClick={() => onQty(item.id, item.quantity + 1)} aria-label={t('Больше')}>+</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="slip-total"><span>{terms.length ? t('К оплате за весь заказ') : t('К оплате')}</span><b>{tenge(cart.total)}</b></p>
      {cart.split_enabled && cart.items.length > 0 && <SplitBill total={cart.total} />}
      <form onSubmit={submit}>
        <label>
          {t('Адрес')}
          <input value={address} onChange={(e) => setAddress(e.target.value)} minLength={8} required placeholder={t('Улица, дом, квартира')} />
        </label>
        <label>
          {t('Комментарий')}
          <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('Домофон, без лука')} />
        </label>
        {error && <p className="error">{t(error)}</p>}
        <button className="action" type="submit" disabled={busy || cart.items.length === 0}>
          {busy ? t('Отправляем…') : t('Отправить на кухню')}
        </button>
      </form>
    </aside>
  )
}

function useMenuQuery() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  function setQuery(value) {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      if (value) next.set('q', value)
      else next.delete('q')
      return next
    }, { replace: true })
  }
  return [query, setQuery]
}

function Catalog() {
  const { t, food } = useLanguage()
  const [restaurants, setRestaurants] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api('/api/restaurants').then(setRestaurants).catch((err) => setError(err.message))
  }, [])

  const [query, setQuery] = useMenuQuery()
  const [dishes, setDishes] = useState(null)
  const [searchError, setSearchError] = useState('')
  const terms = searchTerms(query)
  const searching = terms.length > 0

  useEffect(() => {
    if (!searching || dishes) return
    const controller = new AbortController()
    setSearchError('')
    api('/api/menu/catalog', { signal: controller.signal })
      .then(setDishes)
      .catch((err) => { if (!controller.signal.aborted) setSearchError(err.message) })
    return () => controller.abort()
  }, [searching, dishes])

  const matches = new Map()
  if (searching) {
    for (const dish of dishes || []) {
      if (!matchesDish(terms, dish)) continue
      if (!matches.has(dish.restaurant_id)) matches.set(dish.restaurant_id, [])
      matches.get(dish.restaurant_id).push(dish)
    }
  }
  const visible = restaurants?.filter((item) => matchesFood(terms, item.name) || matches.has(item.id))

  return (
    <Shell>
      <section className="restaurant-tools">
        <div className="section-head"><h1>{t('Рестораны')}</h1></div>
        <FoodSearch value={query} onChange={setQuery} label="Поиск по блюдам и ресторанам" placeholder="Название блюда или ресторана" />
        {error && <p className="error" role="alert">{t(error)}</p>}
        {searching && searchError && <p className="error" role="alert">{t(searchError)}</p>}
        <div role="status">
          {!error && !restaurants && t('Загрузка ресторанов…')}
          {restaurants && !restaurants.length && t('Пока нет ресторанов.')}
          {searching && restaurants?.length > 0 && !searchError && (dishes
            ? !visible.length && t('Ничего не найдено. Попробуйте другой запрос.')
            : t('Загрузка блюд…'))}
        </div>
        <div className="restaurant-panels">
          {visible?.map((item) => {
            const found = matches.get(item.id)
            const dishQuery = found ? `?${new URLSearchParams({ q: query.trim() })}` : ''
            return (
              <Link key={item.id} className="slip restaurant-card" to={`/menu/${item.id}${dishQuery}`}>
                {item.logo && <img src={item.logo} alt="" />}
                <h2>{food(item.name)}</h2><p>{food(item.description)}</p>
                {found && <p className="dish-matches">{t('Блюд найдено: {count}', { count: found.length })} · {found.slice(0, 3).map((dish) => food(dish.name)).join(', ')}</p>}
                <p>{food(item.address)} · {food(item.opening_hours)}</p>
              </Link>
            )
          })}
        </div>
      </section>
    </Shell>
  )
}

function MenuPage({ cartOnly = false }) {
  const { language, t, food, tenge } = useLanguage()
  const { restaurantId } = useParams()
  const { user } = useAuth()
  const [restaurant, setRestaurant] = useState(null)
  const navigate = useNavigate()
  const [menu, setMenu] = useState([])
  const [cart, setCart] = useState({ items: [], total: 0, count: 0 })
  const [category, setCategory] = useState(null)
  const [query, setQuery] = useMenuQuery()
  const [wheelOpen, setWheelOpen] = useState(false)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const loadMenu = cartOnly ? Promise.resolve([null, []]) : Promise.all([
      api('/api/restaurants'), api(`/api/menu/${encodeURIComponent(restaurantId)}`),
    ])
    Promise.all([loadMenu, user ? api('/api/cart') : null])
      .then(([[restaurants, dishes], slip]) => {
        if (!active) return
        const match = restaurants?.find((item) => String(item.id) === restaurantId)
        if (!cartOnly && !match) throw new Error('Ресторан не найден.')
        setRestaurant(match)
        setMenu(dishes)
        if (slip) setCart(slip)
      })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [cartOnly, restaurantId, user, revision])

  const daily = menu.find((dish) => dish.special)
  useEffect(() => {
    if (!daily?.special_until) return
    const remaining = Math.max(0, new Date(daily.special_until).getTime() - Date.now())
    const timer = setTimeout(() => setRevision((value) => value + 1), remaining + 100)
    return () => clearTimeout(timer)
  }, [daily?.special_until])

  function showCategory(name) {
    setQuery('')
    setCategory(name)
    document.getElementById('menu-categories')?.focus()
  }

  const categories = [null, ...[...new Set(menu.map((item) => item.category))].sort((a, b) => food(a).localeCompare(food(b), language))]
  const terms = searchTerms(query)
  const visible = menu.filter((item) => (category === null || item.category === category) && matchesDish(terms, item))
  const loginState = { restaurantId, query }
  const inCart = Object.fromEntries(cart.items.map((item) => [item.menu_item_id, item.quantity]))

  async function add(id) {
    if (!user) { navigate('/login', { state: loginState }); return }
    setError('')
    try {
      setCart(await api('/api/cart', { method: 'POST', body: JSON.stringify({ menu_item_id: id, quantity: 1 }) }))
    } catch (err) {
      setError(err.message)
    }
  }

  async function setQty(id, quantity) {
    const next = Math.max(0, Math.min(20, quantity))
    setError('')
    try {
      setCart(await api(`/api/cart/${id}`, { method: 'PATCH', body: JSON.stringify({ quantity: next }) }))
    } catch (err) {
      setError(err.message)
    }
  }

  async function addSet(ids) {
    if (!user) { navigate('/login', { state: loginState }); return false }
    setError('')
    try {
      setCart(await api('/api/cart/set', { method: 'POST', body: JSON.stringify({ menu_item_ids: ids }) }))
      return true
    } catch (err) {
      setError(err.message)
      return false
    }
  }

  async function checkout(body) {
    try {
      const order = await api('/api/orders', { method: 'POST', body: JSON.stringify({ ...body, quote: cart.quote }) })
      navigate(`/orders/${order.id}`)
    } catch (err) {
      setRevision((value) => value + 1)
      throw err
    }
  }

  if (cartOnly) {
    return (
      <Shell>
        <section className="board narrow cart-page">
          <div className="section-head"><h1>{t('Корзина')}</h1></div>
          {error && <p className="error" role="alert">{t(error)}</p>}
          <Slip searchable cart={cart} onQty={setQty} onCheckout={checkout} />
        </section>
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="shop">
        <section>
          <div className="section-head">
            <h1>{food(restaurant?.name) || t('Меню ресторана')}</h1>
            {restaurant && <p>{food(restaurant.address)} · {food(restaurant.opening_hours)}</p>}
            <button type="button" className="wheel-open" onClick={() => setWheelOpen(true)} disabled={menu.length === 0}>
              {t('Не можете выбрать? Колесо фортуны')}
            </button>
          </div>
          <FoodSearch value={query} onChange={setQuery} />
          <div hidden={terms.length > 0}>
            {daily && <DailyChallenge dish={daily} count={inCart[daily.id] || 0} guest={!user} onAdd={add} />}
            {restaurant?.features.quiz_enabled && <FoodQuiz menu={menu} onChoose={showCategory} />}
            <MysteryMeal menu={menu} onAdd={addSet} />
            {!user && restaurant?.features.split_enabled && menu.length >= 2 && (
              <a className="split-jump" href="#split-example">{t('Разделить пример чека')}</a>
            )}
          </div>
          <div className="cats" id="menu-categories" tabIndex={-1} aria-label={t('Категории меню')}>
            {categories.map((name) => (
              <button key={name ?? ''} type="button" aria-pressed={name === category} className={name === category ? 'on' : ''} onClick={() => setCategory(name)}>
                {name === null ? t('Все') : food(name)}
              </button>
            ))}
          </div>
          {error && <p className="error" role="alert">{t(error)}</p>}
          {restaurant && !error && <p className="search-status" role="status">
            {terms.length ? (visible.length ? t('Блюд найдено: {count}', { count: visible.length }) : t('Ничего не найдено. Попробуйте другой запрос.'))
              : !menu.length && t('В меню пока нет блюд.')}
          </p>}
          <ul className="dishes">
            {visible.map((dish) => (
              <li key={dish.id}>
                {dish.image ? <img className="dish-photo" src={dish.image} alt="" /> : <i className={`swatch ${dish.tone}`} />}
                <div>
                  <b>{food(dish.name)}</b>
                  <span>{food(dish.description)}</span>
                  {dish.special && <span className="line-special">{t('Сегодня')} · {food(dish.special)}</span>}
                </div>
                <strong>{tenge(dish.price)}</strong>
                <button type="button" onClick={() => add(dish.id)}>
                  {inCart[dish.id] ? t('В чеке {count}', { count: inCart[dish.id] }) : t('В чек')}
                </button>
              </li>
            ))}
          </ul>
        </section>
        {!user && restaurant?.features.split_enabled && menu.length >= 2 && (
          <aside className="slip split-example" id="split-example" tabIndex={-1}>
            <header><p>{t('Пример чека')}</p></header>
            <ul>{menu.slice(0, 2).map((dish) => (
              <li key={dish.id}><div><b>{food(dish.name)}</b><span>{tenge(dish.price)}</span></div></li>
            ))}</ul>
            <p className="slip-total"><span>{t('Итого')}</span><b>{tenge(menu[0].price + menu[1].price)}</b></p>
            <SplitBill total={menu[0].price + menu[1].price} />
          </aside>
        )}
        {user && <Slip cart={cart} onQty={setQty} onCheckout={checkout} />}
      </div>
      {wheelOpen && (
        <FortuneWheel dishes={menu} inCart={inCart} onAdd={add} onClose={() => setWheelOpen(false)} />
      )}
    </Shell>
  )
}

function Tracker({ status }) {
  const { t } = useLanguage()
  if (status === 'cancelled') return <p className="cancelled">{t('Заказ отменён')}</p>
  const current = STEPS.findIndex(([key]) => key === status)
  return (
    <ol className="tracker">
      {STEPS.map(([key, label], index) => (
        <li key={key} className={index < current ? 'done' : index === current ? 'now' : ''}>{t(label)}</li>
      ))}
    </ol>
  )
}

function OrdersPage() {
  const { t, tenge, when } = useLanguage()
  const [query, setQuery] = useState('')
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/api/orders/mine').then(setOrders).catch((err) => setError(err.message))
  }, [])

  const terms = searchTerms(query)
  const visibleOrders = orders?.filter((order) => matchesOrder(terms, order))

  return (
    <Shell>
      <section className="board">
        <div className="section-head">
          <h1>{t('Ваши заказы')}</h1>
          <p>{t('Статус обновляет кухня и курьер. Откройте номер, чтобы видеть путь чека.')}</p>
        </div>
        {error && <p className="error">{t(error)}</p>}
        {orders?.length > 0 && <FoodSearch value={query} onChange={setQuery} label="Найти заказ по блюду" placeholder="Название блюда" />}
        <div className="frame">
          {orders === null ? (
            <p className="empty">{t('Сверяем заказы…')}</p>
          ) : orders.length === 0 ? (
            <p className="empty">{t('Заказов ещё нет. Соберите чек в меню.')}</p>
          ) : !visibleOrders.length ? (
            <p className="empty" role="status">{t('Ничего не найдено. Попробуйте другой запрос.')}</p>
          ) : (
            <ul className="order-list">
              {visibleOrders.map((order) => (
                <li key={order.id}>
                  <Link to={`/orders/${order.id}`}>
                    <b>{order.number}</b>
                    <span>{when(order.created_at)}</span>
                    <em className={`st st-${order.status}`}>{t(order.status_label)}</em>
                    <strong>{tenge(order.total)}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </Shell>
  )
}

function OrderPage() {
  const { t, food, tenge, when } = useLanguage()
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let stop = false
    async function load() {
      try {
        const data = await api(`/api/orders/${id}`)
        if (!stop) setOrder(data)
      } catch (err) {
        if (!stop) setError(err.message)
      }
    }
    load()
    const timer = setInterval(load, 5000)
    return () => {
      stop = true
      clearInterval(timer)
    }
  }, [id])

  return (
    <Shell>
      <section className="board narrow">
        <Link className="back" to="/orders">{t('Все заказы')}</Link>
        {error && <p className="error">{t(error)}</p>}
        {!order ? (
          <p className="empty">{t('Ищем чек…')}</p>
        ) : (
          <article className="ticket">
            <header>
              <div>
                <p>{t('Заказ')}</p>
                <h1>{order.number}</h1>
              </div>
              <em className={`st st-${order.status}`}>{t(order.status_label)}</em>
            </header>
            <Tracker status={order.status} />
            <p className="meta">{when(order.created_at)} · {order.address}</p>
            {order.comment && <p className="meta">{t('Комментарий')}: {order.comment}</p>}
            <ul>
              {order.items.map((item) => (
                <li key={item.name}>
                  <span>{food(item.name)} × {item.quantity}{item.special && <small className="line-special">{food(item.special)}</small>}</span>
                  <b>{tenge(item.line_total)}</b>
                </li>
              ))}
            </ul>
            <p className="slip-total"><span>{t('Итого')}</span><b>{tenge(order.total)}</b></p>
          </article>
        )}
      </section>
    </Shell>
  )
}

const NEXT = {
  restaurant: {
    placed: ['cooking', 'На кухню'],
    cooking: ['ready', 'Готово'],
  },
  courier: {
    ready: ['on_the_way', 'Забрал'],
    on_the_way: ['delivered', 'Доставлен'],
  },
}

const DESK = {
  admin: {
    title: 'Стол',
    lead: 'Все живые заказы. Статус пишется в тот же чек, который видит клиент.',
  },
  restaurant: {
    title: 'Кухня',
    lead: 'Новый чек — на огонь. Готовое ждёт курьера.',
  },
  courier: {
    title: 'Маршрут',
    lead: 'Заберите готовое и отметьте, когда отдали в руки.',
  },
}

function WorkPage({ role }) {
  const { t, food, tenge } = useLanguage()
  const copy = DESK[role]
  const [query, setQuery] = useState('')
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [drafts, setDrafts] = useState({})

  async function load() {
    try {
      setOrders(await api('/api/orders/queue'))
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [])

  async function move(id, status) {
    setError('')
    try {
      await api(`/api/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const open = (orders || []).filter((order) => order.status !== 'delivered' && order.status !== 'cancelled')

  const terms = searchTerms(query)
  const visibleOrders = orders?.filter((order) => matchesOrder(terms, order))

  return (
    <Shell>
      <section className="board">
        <div className="section-head">
          <h1>{t(copy.title)}</h1>
          <p>{t(copy.lead)} {t('Сейчас в работе {count}.', { count: open.length })}</p>
        </div>
        {error && <p className="error">{t(error)}</p>}
        {orders?.length > 0 && <FoodSearch value={query} onChange={setQuery} label="Найти заказ по блюду" placeholder="Название блюда" />}
        <div className="frame">
          {orders === null ? (
            <p className="empty">{t('Смотрим очередь…')}</p>
          ) : orders.length === 0 ? (
            <p className="empty">{t('Пока тихо. Новых заказов нет.')}</p>
          ) : !visibleOrders.length ? (
            <p className="empty" role="status">{t('Ничего не найдено. Попробуйте другой запрос.')}</p>
          ) : (
            <ul className="queue">
              {visibleOrders.map((order) => {
                const next = NEXT[role]?.[order.status]
                return (
                  <li key={order.id}>
                    <div className="queue-main">
                      <b>{order.number}</b>
                      <span>{order.customer_name} · {order.customer_phone}</span>
                      <span>{order.address}</span>
                      <span>{order.items.map((item) => `${food(item.name)}${item.special ? ` (${food(item.special)})` : ''} × ${item.quantity}`).join(', ')}</span>
                    </div>
                    <em className={`st st-${order.status}`}>{t(order.status_label)}</em>
                    <strong>{tenge(order.total)}</strong>
                    {next && (
                      <button type="button" className="action" onClick={() => move(order.id, next[0])}>{t(next[1])}</button>
                    )}
                    {role === 'restaurant' && order.status === 'placed' && (
                      <button type="button" className="quiet" onClick={() => move(order.id, 'cancelled')}>{t('Отменить')}</button>
                    )}
                    {role === 'admin' && order.status !== 'delivered' && order.status !== 'cancelled' && (
                      <form
                        className="status-form"
                        onSubmit={(event) => {
                          event.preventDefault()
                          move(order.id, drafts[order.id] || order.status)
                        }}
                      >
                        <select
                          value={drafts[order.id] || order.status}
                          onChange={(event) => setDrafts((prev) => ({ ...prev, [order.id]: event.target.value }))}
                        >
                          {STEPS.map(([key, label]) => (
                            <option key={key} value={key}>{t(label)}</option>
                          ))}
                          <option value="cancelled">{t('Отменён')}</option>
                        </select>
                        <button type="submit">{t('Записать')}</button>
                      </form>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    </Shell>
  )
}

function RestaurantMenuRoute() {
  const { t } = useLanguage()
  const { restaurantId } = useParams()
  const { user, ready } = useAuth()
  if (!ready) return <p className="wait">{t('Загрузка меню…')}</p>
  if (user && user.role !== 'client') return <Navigate to={ROLE_HOME[user.role]} replace />
  return <MenuPage key={restaurantId} />
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Gate key="login" mode="login" />} />
        <Route path="/register" element={<Gate key="register" mode="register" />} />
        <Route path="/menu" element={<Catalog />} />
        <Route path="/menu/:restaurantId" element={<RestaurantMenuRoute />} />
        <Route path="/cart" element={<RequireAuth roles={['client']}><MenuPage cartOnly /></RequireAuth>} />
        <Route path="/restaurant" element={<RequireAuth roles={['restaurant']}><Shell><RestaurantDashboard /></Shell></RequireAuth>} />
        <Route path="/orders" element={<RequireAuth roles={['client']}><OrdersPage /></RequireAuth>} />
        <Route path="/orders/:id" element={<RequireAuth roles={['client']}><OrderPage /></RequireAuth>} />
        <Route path="/desk" element={<RequireAuth roles={['admin']}><WorkPage role="admin" /></RequireAuth>} />
        <Route path="/kitchen" element={<RequireAuth roles={['restaurant']}><WorkPage role="restaurant" /></RequireAuth>} />
        <Route path="/route" element={<RequireAuth roles={['courier']}><WorkPage role="courier" /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}
