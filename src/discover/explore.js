import './explore.css'
import apex from '../../assets/discover/apex.webp'
import clover from '../../assets/discover/clover.webp'
import swim from '../../assets/discover/swim.webp'

// These illustrations belong to specific listings. A removed or rebranded game
// drops out of the feature without losing its ordinary place in the catalogue.
const features = [
  {
    id: '1494730904',
    repository: 'ThePickle31/Apex-Sprint-GP',
    title: 'Apex Sprint GP',
    hash: '5a7f971b91acb9ab48d396ebf7d5ab685e13ef6247ba22dbd66a12541db8cb4e',
    image: apex,
  },
  {
    id: '1501479380',
    repository: 'ThePickle31/Clover-Cup',
    title: 'Clover Cup',
    hash: '2c63cd8447728af4af43bee1e2a6a0d803f5c16a72c5e85537a70c83d46ccc52',
    image: clover,
  },
  {
    id: '1502863635',
    repository: 'ThePickle31/Olympic-Swim',
    title: 'Olympic Swim',
    hash: '96c7d1d53641dde115c33d5f37a0d5befcfb07821c45aa44d34d4a3c1fa2e681',
    image: swim,
  },
]

function spotlight(picks, active, { gameLink, creatorLink, thumbnail }) {
  const feature = document.createElement('div')
  feature.className = 'feature'
  const stage = document.createElement('div')
  stage.id = 'stage'
  const scene = new Image()
  scene.alt = ''
  const title = document.createElement('h1')
  title.setAttribute('aria-live', 'polite')
  const author = document.createElement('a')
  author.className = 'spot-author'
  const view = document.createElement('a')
  view.className = 'action'
  view.textContent = 'View game'
  stage.append(scene, title, author, view)
  feature.append(stage)
  const choices = document.createElement('div')
  choices.id = 'carousel'
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', 'Featured games')

  function select({ game, art }) {
    stage.dataset.id = game.id
    scene.src = art.image
    scene.classList.toggle('race', art.image === apex)
    const [first, ...words] = game.title.split(' ')
    const accent = document.createElement('em')
    accent.textContent = words.pop()
    title.replaceChildren(
      first + ' ',
      document.createElement('br'),
      ...words.map((word) => word + ' '),
      accent,
    )
    author.textContent = '@' + game.creator
    author.href = creatorLink(game)
    view.href = gameLink(game)
    for (const button of choices.querySelectorAll('button'))
      button.setAttribute('aria-pressed', String(button.dataset.id === game.id))
  }
  if (picks.length === 1) {
    select(picks[0])
    return feature
  }
  feature.append(choices)
  for (const pick of picks) {
    const { game } = pick
    const button = document.createElement('button')
    button.dataset.id = game.id
    button.onclick = () => select(pick)
    const cover = thumbnail(game)
    const label = document.createElement('span')
    const creator = document.createElement('small')
    creator.textContent = '@' + game.creator
    label.append(game.title, creator)
    button.append(cover, label)
    choices.append(button)
  }
  select(picks.find(({ game }) => game.id === active) ?? picks[0])
  return feature
}

function collection(genre, games, { card, genreLink }) {
  const row = document.createElement('section')
  row.className = 'collection'
  const line = document.createElement('div')
  line.className = 'line'
  const title = document.createElement('h2')
  title.textContent = genre || 'All games'
  const more = document.createElement('a')
  more.className = 'see'
  more.href = genreLink(genre)
  more.textContent = 'View all'
  more.setAttribute('aria-label', 'View all ' + (genre ? genre + ' ' : '') + 'games')
  line.append(title, more)
  const grid = document.createElement('div')
  grid.className = 'rowgrid'
  for (const game of games) grid.append(card(game))
  row.append(line, grid)
  return row
}

export function explore(container, games, links) {
  const active = container.querySelector('#stage')?.dataset.id
  const picks = []
  for (const art of features) {
    const game = games.find((g) => g.id === art.id)
    if (
      game?.repository === art.repository &&
      game.title === art.title &&
      game.cover.sha256 === art.hash
    )
      picks.push({ game, art })
  }
  const content = document.createDocumentFragment()
  if (picks.length) content.append(spotlight(picks, active, links))
  else {
    const heading = document.createElement('h1')
    heading.textContent = 'Explore'
    content.append(heading)
  }
  if (games.length <= 6) {
    if (games.length) content.append(collection('', games, links))
  } else {
    const rows = new Map()
    for (const game of games) {
      if (picks.some((pick) => pick.game === game)) continue
      if (!rows.has(game.genre)) rows.set(game.genre, [])
      const row = rows.get(game.genre)
      if (row.length < 6) row.push(game)
    }
    for (const [genre, row] of rows) content.append(collection(genre, row, links))
  }
  container.replaceChildren(content)
}
