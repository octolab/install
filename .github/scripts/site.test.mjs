import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { catalogErrors, expectedSite, pagesCheck, projectErrors, resolvePath, scriptErrors, serve, settingsCheck, workflowReport } from './site.mjs'

const pages = { cname: 'install.octolab.org', https_enforced: true, build_type: 'workflow' }

test('the expected site follows the custom domain, or the default one', () => {
  assert.equal(expectedSite(pages, 'octolab/install'), 'https://install.octolab.org/')
  assert.equal(expectedSite(null, 'OctoLab/install'), 'https://octolab.github.io/install/')
  assert.equal(expectedSite(null, 'octolab/octolab.github.io'), 'https://octolab.github.io/')
})

test('the Pages URL must match settings.json', () => {
  assert.deepEqual(pagesCheck('https://install.octolab.org', pages, 'octolab/install'), [])
  assert.match(pagesCheck('https://octolab.github.io/install/', pages, 'octolab/install')[0], /expects https:\/\/install\.octolab\.org\//)
  assert.match(pagesCheck('', pages, 'octolab/install')[0], /no Pages base URL/)
})

test('Pages settings: source, domain and HTTPS enforcement', () => {
  assert.deepEqual(settingsCheck({ ...pages }, pages, 'o/r'), [])
  const errors = settingsCheck({ build_type: 'legacy', cname: null, https_enforced: false }, pages, 'o/r')
  assert.equal(errors.length, 3)
  assert.match(errors[1], /rebuild: gh workflow run cd\.scripts\.yml/)
  assert.match(errors[2], /HTTPS enforcement is off/)
  assert.deepEqual(settingsCheck({ build_type: 'legacy' }, null, 'o/r'), [])
})

test('each record has its card, which fetches its installer from this site', () => {
  const card = (name, origin) => `<article class="card" id="tool-${name}"><div class="command"><code>curl -sSf ${origin}${name} | sh -s -- -b ~/.local/bin</code></div></article>`
  const site = 'https://install.octolab.org/'
  // a page built for another origin, and a name that is only the prefix of another
  const html = card('maintainer', site) + card('pulse', 'http://localhost:4173/') + '<article class="card" id="tool-tool"><code>curl -sSf https://install.octolab.org/toolbox | sh</code></article>'
  const errors = catalogErrors(html, ['maintainer', 'pulse', 'tool'])
  assert.equal(errors.length, 2, errors.join('\n'))
  assert.match(errors[0], /the card of pulse does not fetch it from https:\/\/install\.octolab\.org\/pulse/)
  assert.match(errors[1], /the card of tool does not fetch it/)
  assert.match(catalogErrors('<p>maintainer</p>', ['maintainer'])[0], /has no card/)
})

test('every record has its page, with a row for each file of history', () => {
  const page = (tag, rows) => ({ status: 200, text: `<div class="version">installer of <a href="r">${tag}</a>, Dec 1, 2026</div><section id="versions">${rows.map((t) => `<tr id="v-${t}"></tr>`).join('')}</section>` })
  const records = [{ name: 'a', tag: 'v1.0.0' }, { name: 'b', tag: 'v2.0.0' }, { name: 'c', tag: 'v1.0.0' }, { name: 'd', tag: 'v3.0.0' }]
  const versions = new Map([['a', [{ tag: 'v1.0.0' }, { tag: 'v0.9.0' }]], ['b', [{ tag: 'v2.0.0' }]], ['c', []], ['d', []]])
  const errors = projectErrors({ a: page('v1.0.0', ['v1.0.0']), b: page('v1.9.0', ['v1.9.0']), c: { status: 404 }, d: page('v3.0.0', []) }, records, versions)
  assert.equal(errors.length, 4, errors.join('\n'))
  assert.match(errors[0], /^catalog\/a\/: no version v0\.9\.0 .* rebuild it/)
  assert.match(errors[1], /^catalog\/b\/: the card does not name v2\.0\.0/)
  assert.match(errors[2], /^catalog\/b\/: no version v2\.0\.0/)
  assert.match(errors[3], /^catalog\/c\/: HTTP 404, want the page of c/)
  // d: a record whose tag has no file of history (an older pin) is no error
})

test('a workflow off against settings.json is named with the way back', () => {
  const report = workflowReport([
    { name: 'Continuous delivery', path: '.github/workflows/cd.scripts.yml', state: 'disabled_manually' },
    { name: 'ci (sparkle)', path: '.github/workflows/ci.sparkle.yml', state: 'disabled_manually' },
  ], { 'ci.sparkle.yml': { state: 'disabled', reason: 'stays' } }, 'octolab/install')
  assert.deepEqual(report.map(([s]) => s), ['fail', 'ok'])
  assert.match(report[0][1], /gh workflow enable cd\.scripts\.yml -R octolab\/install/)
})

test('every script is served byte for byte', async () => {
  const served = { 'https://x/a': Buffer.from('#!/bin/sh\necho a\n'), 'https://x/b': Buffer.from('#!/bin/sh\necho old\n') }
  const get = async (url) => served[url] ? { status: 200, body: served[url] } : { status: 404, body: Buffer.alloc(0) }
  const errors = await scriptErrors('https://x', [
    ['a', Buffer.from('#!/bin/sh\necho a\n')],
    ['b', Buffer.from('#!/bin/sh\necho new\n')],
    ['vendor/c', Buffer.from('#!/bin/sh\n')],
  ], get)
  assert.equal(errors.length, 2, errors.join('\n'))
  assert.match(errors[0], /https:\/\/x\/b: differs from the repository; the deployment is older/)
  assert.match(errors[1], /https:\/\/x\/vendor\/c: HTTP 404, want the script/)
})

function site() {
  const dir = mkdtempSync(join(tmpdir(), 'install-pages-'))
  mkdirSync(join(dir, 'vendor'))
  writeFileSync(join(dir, 'index.html'), '<html>home</html>')
  writeFileSync(join(dir, '404.html'), '<html>missing</html>')
  writeFileSync(join(dir, 'maintainer'), '#!/bin/sh\n')
  writeFileSync(join(dir, 'vendor/gum'), '#!/usr/bin/env bash\n')
  return dir
}

test('the local server answers paths as GitHub Pages does', () => {
  const dir = site()
  assert.deepEqual(resolvePath(dir, '/'), { status: 200, file: join(dir, 'index.html') })
  assert.deepEqual(resolvePath(dir, '/maintainer'), { status: 200, file: join(dir, 'maintainer') })
  assert.deepEqual(resolvePath(dir, '/vendor/gum'), { status: 200, file: join(dir, 'vendor/gum') })
  assert.deepEqual(resolvePath(dir, '/vendor'), { status: 301, location: '/vendor/' })
  assert.deepEqual(resolvePath(dir, '/vendor/'), { status: 404, file: join(dir, '404.html') })
  assert.deepEqual(resolvePath(dir, '/index'), { status: 200, file: join(dir, 'index.html') })
  assert.deepEqual(resolvePath(dir, '/nope/'), { status: 404, file: join(dir, '404.html') })
  assert.equal(resolvePath(dir, '/%2e%2e/%2e%2e/etc/passwd').status, 404)
  assert.equal(resolvePath(dir, '/%E0%A4%A').status, 400)
})

test('the local server serves a script as application/octet-stream', async () => {
  const dir = site()
  const server = await serve(dir, 0)
  const { port } = server.address()
  try {
    const script = await fetch(`http://127.0.0.1:${port}/maintainer`)
    assert.equal(script.status, 200)
    assert.equal(script.headers.get('content-type'), 'application/octet-stream')
    assert.equal(await script.text(), '#!/bin/sh\n')
    const missing = await fetch(`http://127.0.0.1:${port}/nope`)
    assert.equal(missing.status, 404)
    assert.equal(await missing.text(), '<html>missing</html>')
    const dir301 = await fetch(`http://127.0.0.1:${port}/vendor`, { redirect: 'manual' })
    assert.equal(dir301.status, 301)
    assert.equal(dir301.headers.get('location'), '/vendor/')
  } finally {
    server.close()
  }
})
