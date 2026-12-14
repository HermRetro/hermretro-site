import { $, all, motion } from './shared.js'
import { playAt } from './games/demo.js'
import desktop from '../assets/studio/tour.mp4'
import mobile from '../assets/studio/tour-phone.mp4'
import poster from '../assets/studio/idea.png'
import phonePoster from '../assets/studio/idea-phone.png'
import './tour.css'

export function setupTour(takeOver) {
  const host = $('#E .window')
  const panel = $('#tour')
  const video = $('#tour video')
  const toggle = $('#tour-toggle')
  const seek = $('#tour-seek')
  const expand = $('#expand')
  const overlay = $('#studio-view')
  const zoom = $('#tour .zoom')
  const chapters = all('.chapters button').reverse()
  const play = $('#take-over')
  const expanded = () => document.fullscreenElement === panel || overlay.open
  let visible = false
  // Scrolling out of view pauses playback without changing the visitor's choice.
  let wanted = !motion.matches
  let source
  let pendingTime = 0
  const position = () => pendingTime ?? video.currentTime
  const duration = Number(seek.max)

  function progress() {
    const t = position()
    seek.value = t
    seek.style.setProperty('--elapsed', (t / duration) * 100 + '%')
  }

  function update() {
    const t = position()
    const current = chapters.find((b) => t >= Number(b.dataset.time))
    for (const button of chapters) button.setAttribute('aria-pressed', String(current === button))
    const action = video.error ? 'Retry' : t >= duration ? 'Replay' : video.paused ? 'Play' : 'Pause'
    toggle.dataset.icon = action.toLowerCase()
    toggle.setAttribute('aria-label', action + ' walkthrough')
    progress()
    seek.setAttribute('aria-valuetext', Math.floor(t) + ' seconds, ' + current.textContent)
    play.hidden = !video.error && t < playAt
    const label = video.error ? 'Play Frog Post' : 'Take over'
    if (play.textContent !== label) play.textContent = label
  }

  function sync() {
    const shown =
      (visible || expanded()) && !document.hidden && !$('#player').open && !$('#install').open
    if (shown && !video.hasAttribute('src')) {
      video.preload = 'auto'
      video.src = source
    }
    if (!shown || !wanted || video.error || position() >= duration) {
      video.pause()
    } else if (video.paused) {
      video.play().catch((error) => {
        if (error.name === 'NotAllowedError') wanted = false
        update()
      })
    }
    update()
  }

  function jump(t) {
    if (video.readyState >= 1) {
      pendingTime = null
      video.currentTime = t
    } else pendingTime = t
    update()
  }

  function layout(phone) {
    const next = phone ? mobile : desktop
    if (next === source) return
    source = next
    panel.classList.toggle('portrait', phone)
    if (video.hasAttribute('poster')) video.poster = phone ? phonePoster : poster
    // Carry the playhead across a change of aspect ratio, including mid-seek.
    pendingTime = position()
    if (video.hasAttribute('src')) {
      video.removeAttribute('src')
      video.load()
      sync()
    }
  }

  // Native timeupdate is too coarse for the moving thumb. Keep labels on the slower event.
  let callback
  function stopTracking() {
    if (callback !== undefined) video.cancelVideoFrameCallback(callback)
    callback = undefined
  }
  function track() {
    progress()
    callback = video.requestVideoFrameCallback(track)
  }
  if (video.requestVideoFrameCallback) {
    video.onplay = track
    video.onpause = video.onemptied = stopTracking
  }

  video.muted = true
  video.onloadedmetadata = () => {
    if (pendingTime !== null) jump(pendingTime)
    sync()
  }
  for (const event of ['timeupdate', 'play', 'pause', 'ended', 'error'])
    video.addEventListener(event, update)
  toggle.onclick = () => {
    wanted = video.paused || video.ended || !!video.error
    if (wanted && !visible && !expanded()) host.scrollIntoView({ block: 'center' })
    if (video.error) video.load()
    if (position() >= duration) jump(0)
    sync()
  }
  for (const button of chapters)
    button.onclick = () => {
      jump(Number(button.dataset.time))
      sync()
    }
  seek.oninput = () => jump(Number(seek.value))
  seek.onchange = sync

  function resize() {
    const active = expanded()
    panel.classList.toggle('expanded', active)
    expand.setAttribute('aria-label', active ? 'Exit full screen' : 'Full screen')
    zoom.setAttribute('aria-label', active ? 'Collapse walkthrough' : 'Expand walkthrough')
    sync()
  }
  async function collapse() {
    if (document.fullscreenElement === panel) await document.exitFullscreen()
    if (overlay.open) overlay.close()
  }
  expand.onclick = zoom.onclick = async () => {
    if (expanded()) return collapse()
    if (document.fullscreenEnabled) {
      try {
        await panel.requestFullscreen()
        return
      } catch {
        // Some embedded browsers only permit full-screen video without our controls.
      }
    }
    overlay.append(panel)
    overlay.showModal()
    resize()
    expand.focus()
  }
  overlay.onclose = () => {
    host.append(panel)
    resize()
    if (!$('#player').open) expand.focus({ preventScroll: true })
  }
  document.addEventListener('fullscreenchange', resize)
  play.onclick = async () => {
    wanted = false
    video.pause()
    const seconds = video.error ? 0 : Math.max(0, position() - playAt)
    await collapse()
    takeOver(seconds, video.error ? null : video)
  }
  const preview = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      video.poster = source === mobile ? phonePoster : poster
      preview.disconnect()
    },
    { rootMargin: '100px' },
  )
  preview.observe(host)
  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.45
      sync()
    },
    { threshold: [0, 0.45] },
  )
  observer.observe(host)
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', () => {
    wanted = !motion.matches
    sync()
  })
  const dialogs = new MutationObserver(sync)
  for (const dialog of all('#player,#install')) dialogs.observe(dialog, { attributeFilter: ['open'] })
  update()
  return { layout, playing: () => !video.paused && !video.ended }
}
