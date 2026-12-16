import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'

const repo = 'HermRetro/hermretro-site'
const browsers = ['Site / chrome', 'Site / firefox', 'Site / webkit', 'Native Safari smoke test']
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

function github(path, method = 'GET', body) {
  const args = ['api', 'repos/' + repo + '/' + path, '--method', method]
  if (body) args.push('--input', '-')
  const result = execFileSync('gh', args, {
    input: JSON.stringify(body),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
  return JSON.parse(result)
}

function nextVersion(tags, requested) {
  let patch = 0
  for (const name of tags) {
    if (versionPattern.test(name) && name.startsWith('0.0.'))
      patch = Math.max(patch, Number(name.split('.')[2]))
  }
  const version = requested ?? '0.0.' + (patch + 1)
  if (!versionPattern.test(version)) throw Error('Use a stable version such as 0.0.1')
  if (tags.includes(version)) throw Error('Tag already exists: ' + version)
  return version
}

// A successful workflow alone can include skipped jobs. Require each browser
// on the exact push to main, even for a release published through the GitHub UI.
function checkCandidate(api, sha) {
  const { workflow_runs } = api(
    'actions/workflows/site.yml/runs?branch=main&event=push&head_sha=' + sha + '&per_page=1',
  )
  const run = workflow_runs[0]
  if (run?.head_sha !== sha || run.conclusion !== 'success')
    throw Error('Website checks must pass on main at ' + sha)
  const { jobs } = api('actions/runs/' + run.id + '/jobs')
  for (const name of browsers) {
    if (!jobs.some((job) => job.name === name && job.conclusion === 'success'))
      throw Error(name + ' did not pass at ' + sha)
  }
}

export function planRelease(api, requested) {
  const sha = api('git/ref/heads/main').object.sha
  const tags = api('git/matching-refs/tags/').map(({ ref }) => ref.slice('refs/tags/'.length))
  const version = nextVersion(tags, requested)
  const changes = api('compare/production...' + sha)
  if (changes.status !== 'ahead') throw Error('No new main commits ahead of production')
  const notes = changes.commits
    .filter((c) => c.parents.length < 2)
    .map((c) => '- ' + c.commit.message.split('\n')[0])
  const compare = 'https://github.com/' + repo + '/compare/' + changes.base_commit.sha + '...' + sha
  return {
    tag_name: version,
    name: 'HermRetro website ' + version,
    target_commitish: sha,
    body: ['## Changes', ...notes, '', '[Full comparison](' + compare + ')'].join('\n'),
    make_latest: 'true',
  }
}

export function publish(api, plan, head) {
  const sha = plan.target_commitish
  if (head !== sha) throw Error('Check out the current main commit before publishing')
  checkCandidate(api, sha)
  return api('releases', 'POST', plan)
}

export function promote(api, release, sha) {
  if (release.draft || release.prerelease || !versionPattern.test(release.tag_name))
    throw Error('Expected a stable website release')
  if (api('commits/' + release.tag_name).sha !== sha) throw Error('Release tag moved')
  checkCandidate(api, sha)
  if (api('releases/latest').id !== release.id) throw Error('Release is no longer latest')
  if (api('git/ref/heads/production').object.sha === sha) return
  api('git/refs/heads/production', 'PATCH', { sha, force: false })
}

function main() {
  const { values } = parseArgs({
    options: {
      version: { type: 'string' },
      publish: { type: 'boolean' },
      promote: { type: 'boolean' },
    },
  })
  if (values.promote) {
    if (process.env.GITHUB_EVENT_NAME !== 'release' || process.env.GITHUB_REPOSITORY !== repo)
      throw Error('Promotion runs only in the website release workflow')
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
    promote(github, event.release, process.env.GITHUB_SHA)
    return
  }
  const plan = planRelease(github, values.version)
  console.log(plan.name, plan.target_commitish, '\n' + plan.body)
  if (values.publish) {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
    console.log(publish(github, plan, head).html_url)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
