import { $, all, motion } from '../shared.js'
import blue from '../../assets/nous-blue.webp'
import black from '../../assets/nous-black.webp'
import clear from '../../assets/clear-blue.webp'
import { startGame } from './player.js'

const stages = all('.game')
let gameId = 0
let finish = black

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
  const title = stages[gameId].querySelector('strong').textContent
  $('.label b').textContent = title
  for (const button of all('.launch, .device')) button.setAttribute('aria-label', 'Play game – ' + title)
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
function setupFinishes() {
  const device = $('.device img')
  const choices = all('.skin')
  const finishes = [device.src, blue, black, clear]
  let requested
  choices.forEach((button, index) => {
    button.onclick = async () => {
      const preview = new Image()
      requested = preview
      preview.src = finishes[index]
      // Keep the current finish until the new one is usable, even on a slow connection.
      try {
        await preview.decode()
      } catch {
        button.disabled = true
        return
      }
      if (requested !== preview) return
      finish = preview.src
      device.src = finish
      choices.forEach((choice) => choice.setAttribute('aria-pressed', choice === button))
    }
  })
}

export function setupGames(onPick) {
  // Include the cartridge copies inserted during a selection or animation.
  const article = $('article')
  for (const event of ['load', 'error']) {
    article.addEventListener(
      event,
      ({ target }) => {
        if (target instanceof HTMLImageElement) target.classList.toggle('missing', event === 'error')
      },
      true,
    )
  }
  for (const image of all('article img')) {
    if (image.complete && !image.naturalWidth) image.classList.add('missing')
  }
  all('.steps button').forEach((b, i) => (b.onclick = () => setStep(i)))
  all('.styles button').forEach((b, i) => (b.onclick = () => art(i)))
  setupFinishes()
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
  $('.shelf .launch').onclick = () => startGame(stages[gameId], finish)
  $('#try').onclick = () => startGame(stages[0], finish)
  art(1)
  setStep(0)
  const playDevice = () => startGame(stages[gameId], $('.device img').src)
  $('.slot .launch').onclick = playDevice
  $('.device').onclick = playDevice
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

// Match the cartridge in the walkthrough, even if a different palette was tried earlier.
export function takeOver(seconds, video) {
  art(1)
  startGame(stages[0], finish, seconds, video)
}
