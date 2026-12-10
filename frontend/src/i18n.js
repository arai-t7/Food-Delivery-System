import { createContext, useContext } from 'react'
import { messages } from './locales/messages.js'
import { menuTranslations } from './locales/menu.js'

export const LanguageContext = createContext(null)
export const languages = [
  { code: 'ru', label: 'RUS', name: 'Русский' },
  { code: 'en', label: 'ENG', name: 'English' },
  { code: 'kk', label: 'KZ', name: 'Қазақша' },
]

export function useLanguage() {
  return useContext(LanguageContext)
}

export function makeLocale(language) {
  const index = { en: 0, kk: 1 }[language]
  const number = new Intl.NumberFormat(language)
  const date = new Intl.DateTimeFormat(language, {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  })
  return {
    language,
    t(source, values) {
      const template = messages.get(source)?.[index] ?? source
      return values ? template.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match) : template
    },
    food: (source) => menuTranslations.get(source)?.[index] ?? source,
    tenge: (value) => `${number.format(value)} ₸`,
    when: (iso) => date.format(new Date(iso)),
  }
}
