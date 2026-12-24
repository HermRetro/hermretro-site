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
let game

/** Put a game's cartridge in the handheld. */
export function showGame(i) {
  game = all('.game')[i]
  const { rom } = game.dataset
  $('.device > img + img').src = screens[rom]
  $('.rom').href = '/roms/' + rom + '.gbc'
  const title = game.querySelector('strong').textContent
  for (const button of all('.launch, .device')) button.setAttribute('aria-label', 'Play game – ' + title)
  insertCart()
}
function insertCart() {
  if (motion.matches) return
  const cart = game.querySelector('.cart').cloneNode(true)
  cart.style.cssText = 'position:absolute;left:39%;width:22%;top:4%;pointer-events:none;z-index:-1'
  $('.device').append(cart)
  cart.animate(
    [
      { transform: 'translateY(-65%)', opacity: 0 },
      { transform: 'translateY(-56%)', opacity: 1, offset: 0.4 },
      { transform: 'translateY(5%)', opacity: 1 },
    ],
    { duration: 520, easing: 'ease-in-out' },
  ).onfinish = () => cart.remove()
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
      device.src = preview.src
      choices.forEach((choice) => choice.setAttribute('aria-pressed', choice === button))
    }
  })
}

export function setupGames() {
  // Include the cartridge copies inserted while a game is picked.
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
  showGame(0)
  const device = $('.device')
  for (const button of [device, ...all('.launch')])
    button.onclick = () => {
      const [shell, still] = device.querySelectorAll('img')
      startGame(game, shell.src, { still })
      liftOff(device)
    }
}
