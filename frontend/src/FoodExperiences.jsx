import { useState } from 'react'
import { tenge } from './api'

const questions = [
  {
    title: 'Что вам сейчас хочется?',
    options: [
      ['Плотно поесть', ['hearty', 'comfort']],
      ['Слегка перекусить', ['fresh', 'sweet']],
      ['Взять что-нибудь к чаю', ['sweet', 'comfort']],
      ['Освежиться', ['refreshing', 'fresh']],
    ],
  },
  {
    title: 'Какой вкус выберете?',
    options: [
      ['Насыщенный, с пряностями', ['hearty', 'comfort']],
      ['Мягкий и согревающий', ['comfort', 'sweet']],
      ['Свежий, с хрустом', ['fresh', 'refreshing']],
      ['Сладкий', ['sweet', 'refreshing']],
      ['Прохладный, с кислинкой', ['refreshing', 'fresh']],
    ],
  },
  {
    title: 'Какую цену учесть?',
    options: [['Предпочту подешевле', 'lower'], ['Цена сегодня не главное', 'any']],
  },
]

function recommend(menu, answers) {
  const categories = new Map()
  for (const dish of menu) {
    if (!dish.quiz_profile) continue
    const current = categories.get(dish.category)
    if (!current || dish.price < current.price) categories.set(dish.category, dish)
  }
  const choices = [...categories.values()]
  const prices = [...new Set(choices.map((dish) => dish.price))].sort((a, b) => a - b)
  function score(dish) {
    const taste = answers.slice(0, 2).reduce((sum, answer, i) => {
      const [first, second] = questions[i].options[answer][1]
      return sum + (dish.quiz_profile === first ? 3 : dish.quiz_profile === second ? 1 : 0)
    }, 0)
    const lowerPrice = questions[2].options[answers[2]][1] === 'lower'
    return taste + (lowerPrice ? 3 * (1 - prices.indexOf(dish.price) / Math.max(1, prices.length - 1)) : 0)
  }
  return choices.sort((a, b) => score(b) - score(a) || a.category.localeCompare(b.category, 'ru'))[0]
}

export function FoodQuiz({ menu, onChoose }) {
  const [answers, setAnswers] = useState([])
  const index = answers.length
  const question = questions[index]
  const match = !question && recommend(menu, answers)
  if (!menu.some((dish) => dish.quiz_profile)) return null

  return (
    <details className="slip food-quiz">
      <summary>Что мне заказать? <span>Тест из трёх вопросов</span></summary>
      <div className="quiz-body" aria-live="polite">
        {question ? <>
          <p className="quiz-step">Вопрос {index + 1} из {questions.length}</p>
          <h2>{question.title}</h2>
          <div className="quiz-options">
            {question.options.map(([label], answer) => (
              <button key={label} type="button" onClick={() => setAnswers([...answers, answer])}>{label}</button>
            ))}
          </div>
          {index > 0 && <button className="text-action" type="button" onClick={() => setAnswers(answers.slice(0, -1))}>Назад</button>}
        </> : match && <>
          <p className="quiz-step">Ваша категория</p>
          <h2>{match.category}</h2>
          <p>Попробуйте «{match.name}» за {tenge(match.price)}.</p>
          <div className="quiz-actions">
            <button className="action" type="button" onClick={() => onChoose(match.category)}>Показать блюда</button>
            <button className="text-action" type="button" onClick={() => setAnswers([])}>Пройти ещё раз</button>
          </div>
        </>}
      </div>
    </details>
  )
}

export function DailyChallenge({ dish, count, onAdd, guest }) {
  const [busy, setBusy] = useState(false)
  if (!dish) return null
  async function add() {
    setBusy(true)
    try { await onAdd(dish.id) } finally { setBusy(false) }
  }
  return (
    <section className="daily-offer" aria-labelledby="daily-title">
      <div>
        <p>Блюдо дня</p>
        <h2 id="daily-title">{dish.name}</h2>
        <span>{dish.special}</span>
      </div>
      <div className="daily-order">
        <strong>{tenge(dish.price)}</strong>
        {dish.price !== dish.base_price && <small>Обычно {tenge(dish.base_price)}</small>}
        <button className="action" type="button" disabled={busy || count >= 20} onClick={add}>
          {guest ? 'Войти и заказать' : count ? `В чеке ${count} · ещё одну` : 'Добавить в чек'}
        </button>
      </div>
    </section>
  )
}
