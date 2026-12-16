import { $, all, motion } from './shared.js'
import { videoData } from './footage.js'
import { playAt, demoScreen } from './games/demo.js'
import footage from '../assets/studio/tour-phone.mp4'
import './studio.css'

const questions = [
  ['Which car do you drive?', 'The red one.'],
  ['How long is a race?', 'Three laps.'],
]

export function setupStudio(takeOver) {
  const steps = all('.steps button')
  const views = all('#work > div:not(.studio-bar)')
  const recording = $('.recording')
  const clip = $('.clip')
  const video = document.createElement('video')
  video.muted = video.playsInline = true
  let visible = false
  let running = false
  let racing = false
  let decoded = false
  let download
  let question = 0

  function show(selector, step, phase) {
    video.pause()
    steps.forEach((button, i) => {
      button.classList.toggle('on', step === i)
      button.setAttribute('aria-pressed', step === i)
    })
    views.forEach((view) => (view.hidden = !view.matches(selector)))
    $('#phase').textContent = phase
    $('#phase').classList.toggle('ready', phase === 'Ready')
  }

  function ask(i) {
    question = i
    $('.question').hidden = i === questions.length
    $('.review').hidden = !$('.question').hidden
    if ($('.question').hidden) return
    $('#number').textContent = 'Question ' + (i + 1) + ' of ' + questions.length
    $('#prompt').textContent = questions[i][0]
    $('#answer').textContent = questions[i][1]
    $('#next').textContent = i === 0 ? 'Next' : 'Review'
  }
  function answer(auto) {
    const item = all('.review li')[question]
    item.classList.toggle('chosen', !auto)
    item.title = auto ? 'Decided by HermRetro' : 'From you'
    ask(question + 1)
    if ($('.question').hidden) $('#approve').focus({ preventScroll: true })
  }
  function covers() {
    show('.artwork', 1, 'Style')
  }
  function ready() {
    const focused = recording.contains(document.activeElement)
    show('.build-result', 1, 'Ready')
    if (focused) $('#test-rom').focus({ preventScroll: true })
  }

  // The portrait recording keeps the four tasks readable at cartridge size.
  // Only show its task list or game screen, never the surrounding Studio chrome.
  function sync() {
    if (recording.hidden) return
    $('#pause').textContent = running ? 'Pause' : 'Resume'
    if (!running || !visible || document.hidden || $('dialog[open]') || !decoded) {
      video.pause()
    } else if (video.paused) {
      video.play().catch((error) => {
        if (error.name === 'AbortError') return
        running = false
        sync()
      })
    }
  }
  function seek() {
    // Keep the video laid out while seeking. WebKit can stall with display: none.
    clip.setAttribute('aria-busy', 'true')
    video.currentTime = racing ? playAt : 31
    sync()
  }
  function unavailable() {
    decoded = false
    if (recording.hidden) return
    if (!racing) return ready()
    clip.removeAttribute('aria-busy')
    video.remove()
    $('#pause').hidden = true
  }
  async function watch(playtest) {
    clip.setAttribute('aria-busy', 'true')
    if (!video.isConnected) clip.append(video)
    show('.recording', playtest ? 2 : 1, playtest ? 'Playtest' : 'Building')
    racing = playtest
    running = !racing || !motion.matches
    recording.classList.toggle('racing', racing)
    $('#pause').hidden = false
    $('#skip').hidden = racing
    $('#try').hidden = !racing
    const { x, y, width, height } = racing
      ? demoScreen(true)
      : { x: 16, y: 320, width: 470, height: 354 }
    clip.style.aspectRatio = width + '/' + height
    video.style.width = (512 / width) * 100 + '%'
    video.style.left = (-x / width) * 100 + '%'
    video.style.top = (-y / height) * 100 + '%'
    if (!playtest) $('#pause').focus({ preventScroll: true })
    if (decoded) return seek()
    sync()
    if (download) return
    try {
      download = videoData(footage)
      video.src = await download
    } catch {
      unavailable()
    } finally {
      download = null
    }
  }
  video.onloadeddata = () => {
    decoded = true
    if (!recording.hidden) seek()
  }
  video.onseeked = () => clip.removeAttribute('aria-busy')
  video.onerror = unavailable
  video.ontimeupdate = () => {
    if (!recording.hidden && !racing && !video.seeking && video.currentTime >= 36.8) ready()
  }
  video.onended = () => {
    if (!recording.hidden && racing) seek()
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe($('#work'))
  document.addEventListener('visibilitychange', sync)
  const dialogs = new MutationObserver(sync)
  for (const dialog of all('dialog')) dialogs.observe(dialog, { attributeFilter: ['open'] })

  function plan() {
    show('.plan', 0, 'Planning')
    ask(0)
  }
  steps[0].onclick = plan
  steps[1].onclick = covers
  steps[2].onclick = () => watch(true)
  $('#next').onclick = () => answer(false)
  $('#decide').onclick = () => answer(true)
  $('#revise').onclick = () => {
    ask(0)
    $('#next').focus({ preventScroll: true })
  }
  $('#approve').onclick = () => {
    covers()
    $('.styles [aria-pressed=true]').focus({ preventScroll: true })
  }
  const choices = all('.styles button')
  choices.forEach((button) => {
    button.onclick = () => {
      for (const choice of choices) choice.setAttribute('aria-pressed', choice === button)
      const src = button.querySelector('img').src
      $('.build-result .cart img+img').src = src
      if ($('.tray').dataset.rom === 'apex-sprint-gp') $('.tray img+img').src = src
    }
  })
  choices[1].setAttribute('aria-pressed', 'true')
  $('#build').onclick = () => watch(false)
  $('#skip').onclick = ready
  $('#test-rom').onclick = () => {
    watch(true)
    $('#try').focus({ preventScroll: true })
  }
  $('#pause').onclick = () => {
    running = !running
    sync()
  }
  $('#try').onclick = () => {
    video.pause()
    if (decoded && !video.seeking && video.currentTime >= playAt)
      takeOver(video.currentTime - playAt, video)
    else takeOver(0, null)
  }
  plan()
}
