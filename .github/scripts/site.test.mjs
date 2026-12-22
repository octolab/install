import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { expectedSite, inventoryErrors, manifestErrors, pagesCheck, readManifest, resolvePath, serve, settingsCheck, showcaseCheck, smoke, workflowReport } from './site.mjs'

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

test('an active workflow is ok, one off is named with the way back', () => {
  const report = workflowReport([
    { name: 'Continuous delivery', path: '.github/workflows/cd.scripts.yml', state: 'disabled_inactivity' },
    { name: 'Workflow runs cleanup', path: '.github/workflows/cleanup.runs.yml', state: 'active' },
    { name: 'Gone', path: '.github/workflows/ci.gone.yml', state: 'deleted' },
  ], 'octolab/install')
  assert.deepEqual(report.map(([s]) => s), ['fail', 'ok'])
  assert.match(report[0][1], /gh workflow enable cd\.scripts\.yml -R octolab\/install/)
})

test('the site of hugs.json is the one settings.json expects', () => {
  assert.deepEqual(showcaseCheck({ site: 'https://install.octolab.org' }, pages, 'octolab/install'), [])
  assert.match(showcaseCheck({ site: 'https://install.example.org' }, pages, 'octolab/install')[0], /builds the site for https:\/\/install\.example\.org\/, .* expects https:\/\/install\.octolab\.org\//)
  assert.match(showcaseCheck({}, pages, 'octolab/install')[0], /names no site/)
})

test('the manifest of a build: every address under the site, each with its SHA-256', () => {
  const dir = mkdtempSync(join(tmpdir(), 'install-manifest-'))
  const file = join(dir, 'manifest.json')
  const sum = 'a'.repeat(64)
  writeFileSync(file, JSON.stringify({ 'https://install.octolab.org/index.html': sum, 'https://install.octolab.org/vendor/gum': sum }))
  assert.deepEqual(readManifest(file, 'https://install.octolab.org'), [['index.html', sum], ['vendor/gum', sum]])
  assert.throws(() => readManifest(file, 'https://install.example.org'), /outside https:\/\/install\.example\.org\/; the manifest is not of a build of this showcase/)
  writeFileSync(file, JSON.stringify({ 'https://install.octolab.org/x': 'abc' }))
  assert.throws(() => readManifest(file, 'https://install.octolab.org'), /x has no SHA-256/)
  writeFileSync(file, '{}')
  assert.throws(() => readManifest(file, 'https://install.octolab.org'), /an empty manifest/)
})

test('every file of the build is served byte for byte', async () => {
  const served = { 'https://x/a': Buffer.from('#!/bin/sh\necho a\n'), 'https://x/b': Buffer.from('#!/bin/sh\necho old\n') }
  const get = async (url) => served[url] ? { status: 200, body: served[url] } : { status: 404, body: Buffer.alloc(0) }
  const sum = (text) => createHash('sha256').update(text).digest('hex')
  const errors = await manifestErrors('https://x', [
    ['a', sum('#!/bin/sh\necho a\n')],
    ['b', sum('#!/bin/sh\necho new\n')],
    ['vendor/c', sum('#!/bin/sh\n')],
  ], get)
  assert.equal(errors.length, 2, errors.join('\n'))
  assert.match(errors[0], /https:\/\/x\/b: differs from the build; the deployment is older/)
  assert.match(errors[1], /https:\/\/x\/vendor\/c: HTTP 404, want the file of the build/)
})

test('the build serves the installers and dist/ of the repository, and a page for every card', () => {
  const dir = mkdtempSync(join(tmpdir(), 'install-inventory-'))
  const write = (path, text) => { mkdirSync(join(dir, path, '..'), { recursive: true }); writeFileSync(join(dir, path), text) }
  const sum = (text) => createHash('sha256').update(text).digest('hex')
  write('catalog/x/index.json', '{}')
  write('catalog/x/install.sh', '#!/bin/sh\necho x\n')
  write('history/x/v1.0.0.json', JSON.stringify({ installer: 'catalog/x/install.sh' }))
  write('history/x/v0.9.0.json', JSON.stringify({ installer: 'history/x/install.old.sh' }))
  write('history/x/install.old.sh', '#!/bin/sh\necho old\n')
  write('dist/x', '#!/bin/sh\necho leftover\n')
  write('dist/vendor/gum', '#!/bin/sh\necho gum\n')
  const good = [['catalog/x/index.html', sum('page')], ['x', sum('#!/bin/sh\necho x\n')], ['history/x/install.old.sh', sum('#!/bin/sh\necho old\n')], ['vendor/gum', sum('#!/bin/sh\necho gum\n')]]
  assert.deepEqual(inventoryErrors(good, dir), [])
  const discovery = ['schema/catalog.v1.json', 'schema/record.v1.json', 'robots.txt', 'sitemap.xml', 'llms.txt', 'catalog/x/index.md', 'catalog/x/index.json']
  const current = [...good, ...discovery.map((file) => [file, sum(file)])]
  assert.deepEqual(inventoryErrors(current, dir), [])
  assert.deepEqual(inventoryErrors(current.slice(0, -1), dir), ['catalog/x/index.json: not in the build'])
  const errors = inventoryErrors([good[1], ['history/x/install.old.sh', sum('other')]], dir)
  assert.deepEqual(errors, ['catalog/x/index.html: not in the build', 'history/x/install.old.sh: differs from history/x/install.old.sh', 'vendor/gum: not in the build, want dist/vendor/gum'])
  // the leftover dist/x is not served: the card has /x
  assert.match(inventoryErrors([good[0], ['x', sum('#!/bin/sh\necho leftover\n')], good[2], good[3]], dir)[0], /^x: differs from catalog\/x\/install\.sh/)
})

test('smoke needs the manifest of a build', async () => {
  assert.match((await smoke('https://x/', 0))[0], /--manifest names no file/)
  assert.match((await smoke('https://x/', -1))[0], /--retries must be a non-negative integer/)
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
