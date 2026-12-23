import { $, all, motion } from '../shared.js'
import blue from '../../assets/nous-blue.webp'
import black from '../../assets/nous-black.webp'
import clear from '../../assets/clear-blue.webp'
import apex from '../../assets/screens/apex-sprint-gp.png'
import starling from '../../assets/screens/starling-patrol.png'
import clover from '../../assets/screens/clover-cup.png'
import { startGame } from './player.js'
import { liftOff } from './flight.js'

const screens = { 'apex-sprint-gp': apex, 'starling-patrol': starling, 'clover-cup': clover }
const stages = all('.game')
let gameId = 0
let finish = black

function insertCart() {
  const device = $('.device'),
    screen = device.querySelector('img+img')
  if (motion.matches) return
  const img = $('.tray .cart').cloneNode(true)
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
  gameId = (index + stages.length) % stages.length
  const stage = stages[gameId]
  $('.tray').dataset.rom = stage.dataset.rom
  $('.device img+img').src = screens[stage.dataset.rom]
  const cart = gameId === 0 ? $('.build-result .cart') : stage.querySelector('.cart')
  $('.tray').replaceChildren(cart.cloneNode(true))
  const title = stage.querySelector('strong').textContent
  $('.label b').textContent = title
  for (const button of all('.slot .launch, .device'))
    button.setAttribute('aria-label', 'Play game – ' + title)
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

export function setupGames() {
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
  setupFinishes()
  pick(0)
  all('.label button').forEach((button, i) => {
    button.onclick = () => pick(gameId + (i ? 1 : -1))
  })
  const playDevice = () => {
    const device = $('.device')
    const [shell, still] = device.querySelectorAll('img')
    startGame(stages[gameId], shell.src, { still })
    liftOff(device)
  }
  $('.slot .launch').onclick = playDevice
  $('.device').onclick = playDevice
  const arrival = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      insertCart()
      arrival.disconnect()
    },
    { threshold: 0.45 },
  )
  arrival.observe($('.device'))
}

export function takeOver(seconds, video) {
  startGame(stages[0], finish, { demoTime: seconds, video })
}
