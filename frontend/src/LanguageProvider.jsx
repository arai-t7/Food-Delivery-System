import { useEffect, useMemo, useState } from 'react'
import { LanguageContext, languages, makeLocale, useLanguage } from './i18n'

const storageKey = 'food_crm_language'

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    const saved = localStorage.getItem(storageKey)
    return languages.some(({ code }) => code === saved) ? saved : 'ru'
  })

  useEffect(() => {
    document.documentElement.lang = language
    localStorage.setItem(storageKey, language)
  }, [language])

  const value = useMemo(() => ({ ...makeLocale(language), setLanguage }), [language])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function LanguageSelect() {
  const { language, setLanguage, t } = useLanguage()
  return (
    <div className="language-select" role="group" aria-label={t('Язык')}>
      {languages.map(({ code, label, name }) => (
        <button key={code} type="button" lang={code} aria-label={name} title={name}
          aria-pressed={code === language} onClick={() => setLanguage(code)}>{label}</button>
      ))}
    </div>
  )
}
