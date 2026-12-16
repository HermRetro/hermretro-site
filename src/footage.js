// Pages serves whole MP4s for range requests. Use a local data URL so seeks
// work without network ranges or WebKit's intermittent blob decoding failures.
export async function videoData(source, signal) {
  const response = await fetch(source, { signal })
  if (!response.ok) throw Error('Walkthrough unavailable')
  const blob = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
