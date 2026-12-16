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
  const { connection } = /** @type {Navigator & {connection?: {saveData: boolean}}} */ (navigator)
  const autoplay = () => !motion.matches && !connection?.saveData
  let wanted = autoplay()
  let requested = false
  for (const link of all('[data-link="studio"]')) {
    link.addEventListener('click', () => {
      requested = true
      sync()
    })
  }
  let source, download
  let failed = false
  let pendingTime = 0
  let decoded = false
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
    const paused = download ? !wanted : video.paused
    const action = failed ? 'Retry' : t >= duration ? 'Replay' : paused ? 'Play' : 'Pause'
    toggle.dataset.icon = action.toLowerCase()
    toggle.setAttribute('aria-label', action + ' walkthrough')
    progress()
    seek.setAttribute('aria-valuetext', Math.floor(t) + ' seconds, ' + current.textContent)
    play.hidden = !failed && t < playAt
    const label = failed ? 'Play Apex Sprint GP' : 'Take over'
    if (play.textContent !== label) play.textContent = label
  }

  function releaseVideo() {
    decoded = false
    download?.abort()
    download = null
    video.removeAttribute('aria-busy')
    failed = false
    if (video.hasAttribute('src')) {
      video.removeAttribute('src')
      video.load()
    }
  }

  // Pages serves whole MP4s for range requests. Use a local data URL so seeks
  // work without network ranges or WebKit's intermittent blob decoding failures.
  function videoData(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
  }

  async function loadVideo() {
    const controller = new AbortController()
    download = controller
    video.setAttribute('aria-busy', 'true')
    try {
      const response = await fetch(source, { signal: controller.signal })
      if (!response.ok) throw Error('Walkthrough unavailable')
      const url = await videoData(await response.blob())
      if (controller.signal.aborted) return
      video.preload = 'auto'
      video.src = url
    } catch {
      if (!controller.signal.aborted) failed = true
    } finally {
      if (download === controller) {
        download = null
        video.removeAttribute('aria-busy')
        update()
      }
    }
  }

  function sync() {
    const shown =
      (visible || expanded()) && !document.hidden && !$('#player').open && !$('#install').open
    if (
      shown &&
      (wanted || requested || expanded()) &&
      !download &&
      !video.hasAttribute('src') &&
      !failed
    )
      loadVideo()
    if (!shown || !wanted || !video.hasAttribute('src') || failed || position() >= duration) {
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
    requested = true
    if (decoded) {
      pendingTime = null
      video.currentTime = t
    } else pendingTime = t
    update()
  }

  // Fullscreen and rotation can report several intermediate viewports. Resize
  // the panel immediately, but keep the current decoder until the cut settles.
  let resizeTimer
  function layout(phone) {
    const next = phone ? mobile : desktop
    panel.classList.toggle('portrait', phone)
    clearTimeout(resizeTimer)
    if (next === source) return
    function switchCut() {
      source = next
      if (video.hasAttribute('poster')) video.poster = phone ? phonePoster : poster
      pendingTime = position()
      releaseVideo()
      sync()
    }
    if (download || video.hasAttribute('src')) resizeTimer = setTimeout(switchCut, 180)
    else switchCut()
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
  // Firefox can discard a seek on loadedmetadata when the new cut has no
  // decoded frame yet. Retain the last requested chapter until loadeddata.
  video.onloadeddata = () => {
    decoded = true
    if (pendingTime !== null) jump(pendingTime)
    sync()
  }
  video.onerror = () => {
    failed = true
    update()
  }
  for (const event of ['timeupdate', 'play', 'pause', 'ended']) video.addEventListener(event, update)
  toggle.onclick = () => {
    wanted = download ? !wanted : video.paused || video.ended || failed
    if (wanted && !visible && !expanded()) host.scrollIntoView({ block: 'center' })
    if (failed) releaseVideo()
    if (position() >= duration) jump(0)
    sync()
  }
  for (const button of chapters)
    button.onclick = () => {
      jump(Number(button.dataset.time))
      sync()
    }
  seek.oninput = () => {
    jump(Number(seek.value))
    sync()
  }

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
    const seconds = failed ? null : Math.max(0, position() - playAt)
    await collapse()
    takeOver(seconds, failed ? null : video)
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
    wanted = autoplay()
    sync()
  })
  const dialogs = new MutationObserver(sync)
  for (const dialog of all('#player,#install')) dialogs.observe(dialog, { attributeFilter: ['open'] })
  update()
  return { layout, playing: () => !video.paused && !video.ended }
}
