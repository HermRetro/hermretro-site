import { $, all } from '../shared.js'
import { clamp } from '../math.js'
import { part } from './tools.js'
import { swap } from './fades.js'

export const ideaWritten = 0.8

/** Show the first part of a line, as if it were being typed. */
function type(line, u) {
  const { text } = line.dataset
  const letters = Math.round(clamp(u, 0, 1) * text.length)
  if (line.dataset.at === String(letters)) return
  line.dataset.at = letters
  line.querySelector('.on').textContent = text.slice(0, letters)
  line.querySelector('.off').textContent = text.slice(letters)
  line.classList.toggle('busy', letters > 0 && letters < text.length)
}
const write = (line, text) => {
  line.dataset.text = text
  delete line.dataset.at
  type(line, 0)
}
/** Tell the same six steps about another game. */
export function tell(copy, looks) {
  write($('.card.idea .typing'), copy.idea)
  all('.card.questions .ask').forEach((line, i) => (line.textContent = copy.questions[i][0]))
  all('.card.questions .typing').forEach((line, i) => write(line, copy.questions[i][1]))
  all('.card.look button').forEach((button, i) => {
    const [name, src] = looks[i]
    button.querySelector('span').textContent = name
    button.querySelector('img').src = src
  })
  all('.task').forEach((task, i) => (task.textContent = copy.build[i]))
  write($('.card.change .typing'), copy.change)
}
/** Put a step on a sign in the style of another world. */
export function sign(section, world, duration) {
  const board = document.createElement('i')
  board.dataset.world = world
  swap(section.querySelector('.signs'), board, duration)
}
const done = [0.5, 0.7, 0.82, 0.98]
/** Bring one step's card to where the scroll has it. */
export function pose(section, u, look) {
  const name = section.dataset.step
  const lines = section.querySelectorAll('.typing')
  if (name === 'idea') type(lines[0], part(u, 0.06, ideaWritten))
  if (name === 'questions') {
    const asks = section.querySelectorAll('.ask')
    asks[0].classList.toggle('shown', u > 0.02)
    asks[1].classList.toggle('shown', u > 0.46)
    type(lines[0], part(u, 0.12, 0.36))
    type(lines[1], part(u, 0.56, 0.8))
    lines.forEach((line, i) => line.classList.toggle('shown', u > [0.12, 0.56][i]))
  }
  if (name === 'look')
    section
      .querySelectorAll('button')
      .forEach((button, i) => button.setAttribute('aria-pressed', String(i === look)))
  if (name === 'build') {
    section.querySelector('.bar-of i').style.scale = part(u, 0, 0.98) + ' 1'
    section.querySelectorAll('.task').forEach((task, i) => {
      const from = i ? done[i - 1] : 0.01
      task.dataset.state = u >= done[i] ? 'done' : u >= from ? 'busy' : 'next'
    })
  }
  if (name === 'change') {
    lines[0].classList.toggle('shown', u > 0.04)
    type(lines[0], part(u, 0.04, 0.38))
  }
}
