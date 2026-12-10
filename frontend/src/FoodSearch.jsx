import { useRef } from 'react'
import { useLanguage } from './i18n'

export default function FoodSearch({ value, onChange, label = 'Поиск по меню', placeholder = 'Название, ингредиент или категория' }) {
  const { t } = useLanguage()
  const input = useRef(null)
  return (
    <div className="food-search" role="search" aria-label={t(label)}>
      <label>
        {t(label)}
        <input ref={input} type="search" value={value} placeholder={t(placeholder)}
          onChange={(event) => onChange(event.target.value)} />
      </label>
      {value && <button type="button" className="text-action" onClick={() => {
        onChange('')
        input.current.focus()
      }}>{t('Очистить поиск')}</button>}
    </div>
  )
}
