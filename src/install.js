import { $, all } from './shared.js'

export function setupInstall() {
  const dialog = $('#install')
  const options = $('#install-options')
  const guide = $('#install-guide')
  const showGuide = $('#show-guide')
  const copy = $('#copy')
  const guideCopy = $('#guide-copy')
  const repository = $('#install-guide code')

  // Until Linux launchers reliably register hermes:// (NousResearch/hermes-agent#69643).
  // Move the link so keyboard and screen reader order follows the visible actions.
  if (/\bLinux\b/i.test(navigator.userAgent) && !/Android|CrOS/i.test(navigator.userAgent)) {
    const open = $('#install-actions a')
    open.classList.remove('action')
    copy.classList.add('action')
    $('#install-actions').append(open)
  }

  let trigger
  function viewGuide(from) {
    options.hidden = !!from
    guide.hidden = !from
    dialog.setAttribute('aria-labelledby', from ? 'guide-title' : 'install-title')
    if (from) {
      trigger = from
      $('#guide-title').focus()
    } else if (dialog.open) {
      trigger.focus()
    }
  }

  for (const link of all('.install')) {
    link.setAttribute('aria-haspopup', 'dialog')
    link.onclick = (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      viewGuide(null)
      dialog.showModal()
    }
  }

  showGuide.onclick = () => {
    guideCopy.textContent = 'Copy'
    viewGuide(showGuide)
  }
  $('#guide-back').onclick = () => viewGuide(null)
  dialog.oncancel = (event) => {
    if (guide.hidden) return
    event.preventDefault()
    viewGuide(null)
  }

  copy.onclick = guideCopy.onclick = async () => {
    let copied = false
    try {
      await navigator.clipboard.writeText(repository.textContent)
      copied = true
    } catch {
      // Browsers can block clipboard access. Select the visible URL for manual copying.
    }
    if (!dialog.open) return
    if (guide.hidden) viewGuide(copy)
    guideCopy.textContent = copied ? 'Copied' : 'Copy'
    if (!copied) getSelection().selectAllChildren(repository)
  }
}
