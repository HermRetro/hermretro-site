import { $, all, motion } from '../shared.js'
import { startGame } from './player.js'

const stages = all('.game')
let gameId = 0
const play = (index) => startGame(stages[index])

function insertCart(index) {
  const device = $('.device'),
    screen = device.querySelector('img+img')
  if (motion.matches) return
  const img = stages[index].querySelector('.cart').cloneNode(true)
  img.style.cssText = 'position:absolute;left:39%;width:22%;top:4%;pointer-events:none;z-index:-1'
  device.append(img)
  img.animate(
    [
      { transform: 'translateY(-65%)', opacity: 0 },
      { transform: 'translateY(-56%)', opacity: 1, offset: 0.4 },
      { transform: 'translateY(5%)', opacity: 1 },
    ],
    { duration: 520, easing: 'ease-in-out' },
  ).onfinish = () => img.remove()
  screen.animate(
    [
      { filter: 'brightness(.04)' },
      { filter: 'brightness(.04)', offset: 0.57 },
      { filter: 'brightness(1.32)', offset: 0.73 },
      { filter: 'brightness(1)' },
    ],
    { duration: 660 },
  )
}
function pick(index) {
  gameId = (index + 3) % 3
  stages.forEach((b, i) => {
    b.className = 'game ' + (i === gameId ? 'active' : i === (gameId + 1) % 3 ? 'next' : 'prev')
    b.setAttribute('aria-pressed', i === gameId)
  })
  $('.device img+img').src = stages[gameId].querySelector('img+img').src
  $('.tray').replaceChildren(stages[gameId].querySelector('.cart').cloneNode(true))
  $('.label b').textContent = stages[gameId].querySelector('strong').textContent
}
function art(i) {
  const slug = ['frog-post-morning', 'frog-post', 'frog-post-night'][i]
  stages[0].dataset.rom = slug
  $('.build-result a').href = '/roms/' + slug + '.gbc'
  all('.styles button').forEach((b, j) => {
    b.classList.toggle('select', j === i)
    b.setAttribute('aria-pressed', j === i)
  })
  const src = all('.styles img')[i].src
  $('#pond').src = src
  $('.build-result .cart img+img').src = src
  $('.game img+img').src = src
  pick(0)
}
function setStep(i) {
  all('.steps button').forEach((b, j) => {
    b.classList.toggle('on', i === j)
    b.setAttribute('aria-pressed', i === j)
  })
  all('#work > div').forEach((view, j) => (view.hidden = j !== i))
}
export function setupGames(onPick) {
  all('.steps button').forEach((b, i) => (b.onclick = () => setStep(i)))
  all('.styles button').forEach((b, i) => (b.onclick = () => art(i)))
  all('.skin').forEach(
    (b) =>
      (b.onclick = () => {
        all('.skin').forEach((k) => k.setAttribute('aria-pressed', b === k))
        $('.device img').src = b.querySelector('img').src
      }),
  )
  stages.forEach(
    (b, i) =>
      (b.onclick = () => {
        pick(i)
        onPick(i)
      }),
  )
  all('.label button').forEach((b, i) => (b.onclick = () => pick(gameId + (i ? 1 : -1))))
  let startX
  $('.picks').addEventListener('touchstart', (e) => (startX = e.touches[0].clientX), { passive: true })
  $('.picks').addEventListener(
    'touchend',
    (e) => {
      const dx = e.changedTouches[0].clientX - startX
      if (Math.abs(dx) > 40) pick(gameId + (dx < 0 ? 1 : -1))
    },
    { passive: true },
  )
  all('.launch').forEach((b) => (b.onclick = () => play(gameId)))
  $('#try').onclick = () => play(0)
  art(1)
  setStep(0)
  $('.device').onclick = () => play(gameId)
  all('.studio-tabs button').forEach((button, index) => {
    button.onclick = () => {
      all('.studio-tabs button').forEach((item, i) =>
        item.setAttribute('aria-pressed', String(i === index)),
      )
      all('#E picture').forEach((item, i) => (item.hidden = i !== index))
    }
  })
  $('.zoom').onclick = () => {
    const source = $('#E picture:not([hidden]) img')
    const enlarged = new Image()
    enlarged.src = source.currentSrc
    enlarged.alt = source.alt
    $('#studio-image').append(enlarged)
    $('#studio-image').showModal()
    $('#studio-image').onclose = () => enlarged.remove()
  }
  const arrival = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      insertCart(gameId)
      arrival.disconnect()
    },
    { threshold: 0.45 },
  )
  arrival.observe($('.device'))
}
