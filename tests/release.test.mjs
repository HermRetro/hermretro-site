import assert from 'node:assert/strict'
import { test } from 'node:test'
import { planRelease, promote, publish } from '../tools/release.mjs'

const sha = 'a'.repeat(40)
const live = 'b'.repeat(40)
const game = {
  changed: false,
  manifest: { version: '0.0.4', engineVersion: '0.0.2', archiveSha256: 'b'.repeat(64) },
}
const release = { tag_name: '0.0.1', id: 17, draft: false, prerelease: false }

function fixture() {
  const jobs = ['Site / chrome', 'Site / firefox', 'Site / webkit', 'Native Safari smoke test'].map(
    (name) => ({ name, conclusion: 'success' }),
  )
  const run = { id: 7, head_sha: sha, conclusion: 'success' }
  const data = {
    ['contents/vendor/world-404.json?ref=' + sha]: {
      content: Buffer.from(JSON.stringify(game.manifest)).toString('base64'),
    },
    'git/ref/heads/main': { object: { sha } },
    'git/ref/heads/production': { object: { sha: live } },
    'git/matching-refs/tags/': [],
    ['compare/production...' + sha]: {
      status: 'ahead',
      base_commit: { sha: live },
      commits: [
        { parents: [{}], commit: { message: 'Improve movement\n\nDetails' } },
        { parents: [{}, {}], commit: { message: 'Merge' } },
      ],
    },
    ['actions/workflows/site.yml/runs?branch=main&event=push&head_sha=' + sha + '&per_page=1']: {
      workflow_runs: [run],
    },
    'actions/runs/7/jobs': { jobs },
    'commits/0.0.1': { sha },
    'releases/latest': release,
  }
  const writes = []
  function api(path, method = 'GET', body) {
    if (method !== 'GET') return writes.push({ path, method, body })
    assert.ok(Object.hasOwn(data, path), path)
    return data[path]
  }
  release.body = planRelease(api, undefined, game).body
  return { api, data, writes, jobs, run }
}

test('Planning the first release generates notes from production and leaves GitHub alone', () => {
  const { api, writes } = fixture()
  const plan = planRelease(api, undefined, game)
  assert.equal(plan.tag_name, '0.0.1')
  assert.equal(plan.target_commitish, sha)
  assert.match(plan.body, /- Improve movement/)
  assert.ok(plan.body.includes(live + '...' + sha))
  assert.doesNotMatch(plan.body, /Details|Merge/)
  assert.deepEqual(writes, [])
  publish(api, plan, sha)
  assert.deepEqual(writes, [{ path: 'releases', method: 'POST', body: plan }])
})

test('Increment 0.0 tags numerically, ignore prereleases and never reuse a tag', () => {
  const { api, data } = fixture()
  data['git/matching-refs/tags/'] = ['0.0.10', '0.0.9', '0.0.11-rc.1'].map((tag) => ({
    ref: 'refs/tags/' + tag,
  }))
  assert.equal(planRelease(api).tag_name, '0.0.11')
  assert.equal(planRelease(api, '1.0.0').tag_name, '1.0.0')
  assert.throws(() => planRelease(api, '0.0.10'), /exists/)
  assert.throws(() => planRelease(api, 'draft'), /stable version/)
  data['compare/production...' + sha].status = 'identical'
  assert.throws(() => planRelease(api), /No new/)
})

test('Publishing and deployment both require every browser on the candidate commit', () => {
  const { api, writes, jobs, run } = fixture()
  const plan = planRelease(api, undefined, game)
  assert.throws(() => publish(api, plan, live), /current main/)
  for (const conclusion of ['in_progress', 'failure', 'cancelled']) {
    run.conclusion = conclusion
    assert.throws(() => publish(api, plan, sha), /Website checks/)
    assert.throws(() => promote(api, release, sha), /Website checks/)
  }
  run.conclusion = 'success'
  run.head_sha = live
  assert.throws(() => promote(api, release, sha), /Website checks/)
  run.head_sha = sha
  for (const job of jobs) {
    job.conclusion = 'skipped'
    assert.throws(() => publish(api, plan, sha), /did not pass/)
    assert.throws(() => promote(api, release, sha), /did not pass/)
    job.conclusion = 'success'
  }
  assert.deepEqual(writes, [])
})

test('Only the latest stable release can advance production, without a force push', () => {
  const { api, writes, data } = fixture()
  assert.throws(() => promote(api, { ...release, draft: true }, sha), /stable/)
  assert.throws(() => promote(api, { ...release, prerelease: true }, sha), /stable/)
  assert.throws(() => promote(api, { ...release, id: 16 }, sha), /latest/)
  assert.throws(() => promote(api, release, live), /tag moved/)
  assert.deepEqual(writes, [])
  promote(api, release, sha)
  data['git/ref/heads/production'].object.sha = sha
  promote(api, release, sha)
  assert.deepEqual(writes, [
    { path: 'git/refs/heads/production', method: 'PATCH', body: { sha, force: false } },
  ])
})

test('A game-only candidate is previewable, but a missing or different pin stops publication and promotion', () => {
  const { api, data, writes } = fixture()
  data['compare/production...' + sha].status = 'identical'
  const plan = planRelease(api, undefined, { ...game, changed: true })
  assert.match(plan.body, /Pending World 4-04 0.0.4/)
  assert.throws(() => publish(api, { ...plan, body: '' }, sha), /verified World/)
  data['contents/vendor/world-404.json?ref=' + sha].content = Buffer.from(
    JSON.stringify({ ...game.manifest, version: '0.0.5' }),
  ).toString('base64')
  assert.throws(() => promote(api, release, sha), /verified World/)
  assert.throws(() => publish(api, plan, sha), /verified World/)
  assert.deepEqual(writes, [])
})
