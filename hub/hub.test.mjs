// node --test hub/*.test.mjs
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { description, notes, release, shelf, state, whatsNew } from './display.mjs'
import { installerPath, READERS, readDist, readHistory, readNeighbors, readOwnLink, readRecords } from './read.mjs'
import { page } from './render.mjs'

// The card's own link and the commands of a version, as install-action
// writes them for install.octolab.org
const ways = (served, tag = '') => ['curl -sSf', 'wget -qO-'].map((get, i) => ({ id: i ? 'wget' : 'curl', command: `${get} https://install.octolab.org/${served} | sh -s -- -b ~/.local/bin${tag ? ' ' + tag : ''}` }))
const linkOf = (name) => ({ url: `https://install.octolab.org/catalog/${name}/`, install: ways(name) })

const rec = (over = {}, project = {}) => READERS[1]({
  schema: 1, profile: 'published', repository_id: 1, repository: 'o/x', tag: 'v1.0.0', sha: 'a'.repeat(40),
  published_at: '2026-12-01T00:00:00Z', slogan: null, links: { release: 'https://github.com/o/x/releases/tag/v1.0.0' },
  publisher: 'octomation/install-action@v0.3.3', icon: null, link: linkOf('x'),
  project: { name: 'x', title: 'X', about: 'Does x.', description: 'X does a lot of things.', emoji: null, url: null, kind: 'cli', theme: null, family: null, status: 'active', archived: false, fork: false, upstream: null, license: null, ...project },
  since: 'v1.0.0', platforms: ['linux/amd64'], binaries: ['x'], checksum: 'sha256', layout: 'b'.repeat(64), script: 'install.sh', ...over,
})

test('rule 1: a description equal to about by letters and digits is hidden', () => {
  assert.equal(description(rec({}, { about: 'Dead simple harness for Claude Code and Codex.', description: 'dead simple harness — for Claude Code, and Codex' })).why, 'equals-about')
})
test('rule 1 does not fire when about is null; lower case is the simple mapping', () => {
  assert.equal(description(rec({}, { about: null })).why, 'shown')
  assert.equal(description(rec({}, { about: 'İstanbul guide.', description: 'istanbul guide' })).why, 'equals-about')
})
test('rule 2: no title and not a template hides the description', () => {
  assert.equal(description(rec({}, { title: null })).why, 'template-copy')
  assert.equal(description(rec({}, { title: null, kind: 'template' })).why, 'shown')
})
test('rule 3: a fork hides the description', () => {
  assert.equal(description(rec({}, { fork: true, upstream: 'a/b' })).why, 'fork')
})
test('rule 4: archived wins, null status is active', () => {
  assert.equal(state(rec({}, { archived: true, status: 'experimental' })), 'archived')
  assert.equal(state(rec({}, { status: null })), 'active')
  assert.equal(shelf(rec({}, { status: 'legacy' })), 'legacy')
  assert.equal(shelf(rec({}, { fork: true })), 'forks')
  assert.equal(shelf(rec({}, { archived: true, fork: true })), 'archived')
})
test('rules 5 and 6: the slogan of the record, else of the link changelog; the note and the release apart', () => {
  const changelog = { url: 'https://x.example/changelog/v1.0.0/', slogan: 'From the changelog' }
  assert.equal(whatsNew(rec({ neighbors: { changelog } })), 'From the changelog')
  assert.equal(whatsNew(rec({ slogan: 'Own', neighbors: { changelog } })), 'Own')
  assert.equal(whatsNew(rec()), null)
  assert.equal(notes(rec({ neighbors: { changelog } })), 'https://x.example/changelog/v1.0.0/')
  assert.equal(notes(rec()), null)
  // the release on GitHub does not depend on the changelog
  assert.equal(release(rec({ neighbors: { changelog } })), 'https://github.com/o/x/releases/tag/v1.0.0')
  assert.equal(release(rec()), 'https://github.com/o/x/releases/tag/v1.0.0')
})
test('neighbors: the declared neighbours and fields only; a bad fact alone, a link without url whole', () => {
  const w = []
  const n = readNeighbors({
    brew: { url: 'https://brew.octolab.org/x/', install: [{ id: 'brew', command: 'brew install x' }, { id: 'Not An Id', command: 'x' }], name: 'x', service: 'yes', service_url: 'http://x.localhost:1/', package: 'formula' },
    skills: { url: 'https://skills.octolab.org/tools/x/', skills: ['x'] },
    vanity: { url: 'http://go.octolab.org/x' },
    changelog: { url: 'https://x.example/changelog/v1.0.0/', slogan: 'x'.repeat(49) },
    install: { url: 'https://install.octolab.org/catalog/x/' },
    'some-new-catalog': { url: 'https://new.example/x/' },
  }, (m) => w.push(m))
  assert.deepEqual(n, {
    brew: { url: 'https://brew.octolab.org/x/', install: [{ id: 'brew', command: 'brew install x' }], name: 'x' },
    skills: { url: 'https://skills.octolab.org/tools/x/', install: [] },
    changelog: { url: 'https://x.example/changelog/v1.0.0/', install: [] },
  })
  // undeclared keys and fields are dropped without a word
  assert.deepEqual(w, ['.brew.install.1: not { id, command }, dropped', '.brew.service: "yes" is not of its form, dropped', '.vanity: no https url, dropped', `.changelog.slogan: "${'x'.repeat(49)}" is not of its form, dropped`])
  assert.deepEqual(readNeighbors(undefined), {})
  assert.deepEqual(readNeighbors([1], (m) => w.push(m)), {})
})
test('the card of schema 1 carries its link: the page and the commands, curl first, as they are', () => {
  const r = rec()
  assert.deepEqual(r.link, linkOf('x'))
  assert.equal(readOwnLink({ url: 'https://install.octolab.org/catalog/x/', install: [{ id: 'curl', command: 'curl -sSf https://install.octolab.org/x | sh' }] }).install.length, 1)
  for (const bad of [undefined, null, {}, { url: 'http://install.octolab.org/catalog/x/', install: ways('x') }, { url: 'https://install.octolab.org/catalog/x/' }, { url: 'https://install.octolab.org/catalog/x/', install: [] }, { url: 'https://install.octolab.org/catalog/x/', install: ways('x').reverse() }, { url: 'https://install.octolab.org/catalog/x/', install: [{ id: 'curl', command: 'a\nb' }] }])
    assert.equal(readOwnLink(bad), null, JSON.stringify(bad))
})
test('a card of another schema, or without its link of this site, stops the build with the fix', () => {
  const one = (raw) => {
    const root = mkdtempSync(join(tmpdir(), 'hub-test-'))
    mkdirSync(join(root, 'catalog/x'), { recursive: true })
    writeFileSync(join(root, 'catalog/x/index.json'), JSON.stringify(raw))
    return () => readRecords(root)
  }
  assert.throws(one({ schema: 99 }), /schema 99 is not read by this site$/)
  const card = { ...rec(), project: { name: 'x', title: 'X' }, link: linkOf('x') }
  assert.throws(one({ ...card, schema: 2, link: undefined }), /schema 2 is not read by this site: the card of install-action v0\.3\.1 to v0\.3\.2, which this site no longer reads: rewrite the cards with install-action v0\.3\.3 or later \(install-action rewrite --root \. --catalog-url https:\/\/install\.octolab\.org\), or publish again$/)
  assert.throws(one({ ...card, link: undefined }), /catalog\/x\/index\.json: no link of its own/)
  assert.throws(one({ ...card, link: { ...linkOf('x'), url: 'https://install.example.org/catalog/x/' } }), /link\.url "https:\/\/install\.example\.org\/catalog\/x\/" is not the page of x at https:\/\/install\.octolab\.org\/: rewrite the cards/)
  assert.doesNotThrow(one(card))
})
test('the page shows the values of the record and no null; a neighbour only from neighbors', () => {
  const r = { ...rec({}, { title: null, about: null, description: null, url: null }), script: '/dev/null', iconFile: null }
  const ctx = { records: [r], dist: { scripts: [] }, now: new Date('2026-12-05T00:00:00Z'), downloads: {} }
  const html = page(ctx)
  assert.doesNotMatch(html.replace(/<[^>]+>/g, ' '), /\bnull\b|undefined/)
  assert.match(html, /<h3><a href="https:\/\/github.com\/o\/x">x<\/a><\/h3>/)
  assert.doesNotMatch(html, /data-neighbour=|index\.json|Release notes/)
  assert.match(html, /<a href="catalog\/x\/">Versions<\/a>/)
  const withLinks = { ...r, neighbors: readNeighbors({ brew: { url: 'https://brew.octolab.org/x/', install: [{ id: 'brew', command: 'brew install --formula octolab/tap/x' }], name: 'x', service: true }, vanity: { url: 'https://go.octolab.org/x/', install: [{ id: 'go-install', command: 'go install go.octolab.org/x@v1.0.0' }] }, changelog: { url: 'https://x.example/changelog/v1.0.0/', slogan: 'Faster' } }) }
  const h2 = page({ ...ctx, records: [withLinks] })
  assert.match(h2, /data-neighbour="brew"/)
  assert.match(h2, /brew services start x/)
  assert.match(h2, /go install go\.octolab\.org\/x@v1\.0\.0/)
  assert.match(h2, /<b>New in v1\.0\.0:<\/b> Faster · <a href="https:\/\/x\.example\/changelog\/v1\.0\.0\/">release notes<\/a>/)
  assert.match(h2, /<a href="https:\/\/x\.example\/changelog\/v1\.0\.0\/">Release notes<\/a><a href="https:\/\/github\.com\/o\/x\/releases\/tag\/v1\.0\.0">Release on GitHub<\/a>/)
  assert.doesNotMatch(h2, /data-neighbour="skills"/)
})
test('a value of an axis outside the dictionary is shown as it is', () => {
  const r = { ...rec({}, { kind: 'app', theme: 'gardening', family: 'newfam', status: 'beta' }), script: '/dev/null', iconFile: null }
  const html = page({ records: [r], dist: { scripts: [] }, now: new Date('2026-12-05T00:00:00Z'), downloads: {} })
  for (const v of ['>app<', '>beta<', 'part of newfam', 'gardening']) assert.ok(html.includes(v), v)
})

// The cases of the common rules of display, 1 to 6, the same in the four
// catalogs of OctoLab.
const FIXTURE = join(import.meta.dirname, 'stubs/display-rules.json')
test('the cases of the rules of display, 1 to 6', () => {
  const { cases } = JSON.parse(readFileSync(FIXTURE, 'utf8'))
  for (const c of cases) {
    const raw = c.input.record
    // the fixture is shared by the catalogs; this site reads one schema
    const r = READERS[1]({ ...raw, schema: 1 })
    const d = description(r)
    const w = whatsNew(r)
    const e = c.expected
    assert.deepEqual(
      { shown: d.text !== null, value: d.text, state: state(r), whats_new: { shown: w !== null, value: w }, notes: notes(r), release: release(r) },
      { shown: e.description.shown, value: e.description.value, state: e.state, whats_new: { shown: e.whats_new.shown, value: e.whats_new.value }, notes: e.notes_link.url, release: e.release_link.url },
      c.name)
  }
})

// A hub with one record and its files of history.
function hub({ versions = [], installers = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'hub-h-'))
  mkdirSync(join(root, 'catalog/x'), { recursive: true })
  const raw = { schema: 1, profile: 'published', repository_id: 1, repository: 'o/x', tag: 'v1.0.0', sha: 'a'.repeat(40), published_at: '2026-12-01T00:00:00Z', slogan: null, links: { release: 'https://github.com/o/x/releases/tag/v1.0.0' }, publisher: 'octomation/install-action@v0.5.0', icon: null, project: { name: 'x', title: 'X', about: 'Does x.', description: null, emoji: null, url: null, kind: 'cli', theme: null, family: null, status: 'active', archived: false, fork: false, upstream: null, license: null }, since: 'v0.9.0', platforms: ['linux/amd64'], binaries: ['x'], checksum: 'sha256', layout: 'b'.repeat(64), script: 'install.sh', version_command: null, notice: null, link: linkOf('x') }
  writeFileSync(join(root, 'catalog/x/index.json'), JSON.stringify(raw))
  writeFileSync(join(root, 'catalog/x/install.sh'), '#!/bin/sh\n# current\n')
  mkdirSync(join(root, 'history/x'), { recursive: true })
  for (const [p, body] of Object.entries(installers)) writeFileSync(join(root, p), body)
  for (const v of versions) {
    const installer = v.installer ?? 'catalog/x/install.sh'
    const served = installer === 'catalog/x/install.sh' ? 'x' : installer
    writeFileSync(join(root, 'history/x', `${v.tag}.json`), JSON.stringify({ schema: 1, repository_id: 1, sha: 'a'.repeat(40), published_at: '2026-12-01T00:00:00Z', profile: 'published', publisher: 'octomation/install-action@v0.5.0', platforms: ['linux/amd64'], layout: 'b'.repeat(64), installer, install: ways(served, v.tag), ...v }))
  }
  return root
}

test('history: a file per version, each with the installer of its layout', async () => {
  const { build } = await import('./build.mjs')
  const root = hub({
    versions: [
      { tag: 'v1.0.0', listed_at: '2026-12-01T00:01:00Z', slogan: 'Faster' },
      { tag: 'v0.9.0', published_at: '2026-11-01T00:00:00Z', profile: 'derived', layout: 'c'.repeat(64), installer: 'history/x/install.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.sh', notes: { url: 'https://x.example/changelog/v0.9.0/', slogan: 'First' } },
    ],
    installers: { 'history/x/install.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.sh': '#!/bin/sh\n# the layout c\n' },
  })
  const out = mkdtempSync(join(tmpdir(), 'hub-out-'))
  const res = build({ root, out, now: new Date('2026-12-05T00:00:00Z') })
  assert.deepEqual([res.versions, res.installers, res.warnings], [2, 1, []])
  assert.equal(readFileSync(join(out, 'history/x/install.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.sh'), 'utf8'), '#!/bin/sh\n# the layout c\n')
  assert.ok(!existsSync(join(out, 'index.json')), 'no /index.json')
  const html = readFileSync(join(out, 'catalog/x/index.html'), 'utf8')
  assert.ok(html.indexOf('id="v-v1.0.0"') < html.indexOf('id="v-v0.9.0"'), 'newest first')
  assert.match(html, /curl -sSf https:\/\/install\.octolab\.org\/x \| sh -s -- -b ~\/\.local\/bin v1\.0\.0/)
  // the card's two ways, from its link
  assert.match(html, /<code><span>\$<\/span> curl -sSf https:\/\/install\.octolab\.org\/x \| sh -s -- -b ~\/\.local\/bin<\/code>/)
  assert.match(html, /<code><span>\$<\/span> wget -qO- https:\/\/install\.octolab\.org\/x \| sh -s -- -b ~\/\.local\/bin<\/code>/)
  assert.match(html, /curl -sSf https:\/\/install\.octolab\.org\/history\/x\/install\.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc\.sh \| sh -s -- -b ~\/\.local\/bin v0\.9\.0/)
  assert.match(html, /First · <a href="https:\/\/x\.example\/changelog\/v0\.9\.0\/">release notes<\/a>/)
  // the pin of the card is the command of the file of its since, the installer of its layout: no tag glued to the card's line
  const main = readFileSync(join(out, 'index.html'), 'utf8')
  assert.match(main, /<dt>Pin v0\.9\.0<\/dt><dd><div class="command small"><code><span>\$<\/span> curl -sSf https:\/\/install\.octolab\.org\/history\/x\/install\.c{64}\.sh \| sh -s -- -b ~\/\.local\/bin v0\.9\.0<\/code>/)
  assert.match(html, /Dec 1, 2026/)
  assert.doesNotMatch(html.replace(/<[^>]+>/g, ' '), /\bnull\b|undefined|Invalid Date/)
})
test('the pin: the file of since, else of the tag of the record; no file, no row', async () => {
  const { build } = await import('./build.mjs')
  const pinOf = (root) => {
    const out = mkdtempSync(join(tmpdir(), 'hub-out-'))
    build({ root, out, now: new Date('2026-12-05T00:00:00Z') })
    return readFileSync(join(out, 'index.html'), 'utf8').match(/<dt>Pin[^<]*<\/dt><dd><div class="command small"><code><span>\$<\/span> ([^<]*)<\/code>/)?.slice(0, 2) ?? null
  }
  assert.deepEqual(pinOf(hub({ versions: [{ tag: 'v1.0.0' }] }))[1], 'curl -sSf https://install.octolab.org/x | sh -s -- -b ~/.local/bin v1.0.0')
  assert.equal(pinOf(hub()), null)
})
test('history: a version of the record without its file is a warning; a file this site cannot read is not shown', () => {
  const w = []
  const root = hub({ versions: [{ tag: 'v0.9.0', repository_id: 2 }, { tag: 'v0.8.0', platforms: [] }, { tag: 'v0.6.0', install: undefined }, { tag: 'v0.5.0', install: ways('x', 'v0.5.0').reverse() }] })
  writeFileSync(join(root, 'history/x/v0.7.0.json'), '{')
  mkdirSync(join(root, 'history/gone'))
  const h = readHistory(root, readRecords(root), w)
  assert.equal(h.get('x').length, 0)
  assert.deepEqual(w.map((m) => m.replace(/:.*/, '')), ['history/gone/', 'history/x/v0.5.0.json', 'history/x/v0.6.0.json', 'history/x/v0.7.0.json', 'history/x/v0.8.0.json', 'history/x/v0.9.0.json', 'history/x/v1.0.0.json'])
  assert.ok(w.includes('history/x/v0.6.0.json: install is not the commands of its installer, curl first, not shown'), w.join('\n'))
})
test('history: an installer outside history/<name>/, or missing, stops the build', () => {
  for (const installer of ['../x.sh', 'history/y/install.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.sh', 'dist/x', 'history/x/../../etc/install.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.sh', 'history/x/v1.0.0.json', 'history/x/install.c.sh'])
    assert.throws(() => readHistory(hub({ versions: [{ tag: 'v1.0.0', installer }] }), readRecords(hub())), /is neither/, installer)
  assert.throws(() => { const root = hub({ versions: [{ tag: 'v1.0.0', installer: 'history/x/install.dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd.sh' }] }); readHistory(root, readRecords(root)) }, /does not exist/)
  assert.deepEqual(installerPath('x', 'catalog/x/install.sh'), { file: 'catalog/x/install.sh', served: 'x' })
  assert.deepEqual(installerPath('x', 'history/x/install.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.sh'), { file: 'history/x/install.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.sh', served: 'history/x/install.cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc.sh' })
})
test('a name of the site itself is no name of the hub: catalog, history', async () => {
  const { RESERVED } = await import('./build.mjs')
  for (const p of ['catalog', 'history', 'index.json']) assert.ok(RESERVED.has(p), p)
})

test('a served script of dist/ that does not check what it downloads stops the build', async () => {
  const { distErrors, scriptErrors } = await import('./dist.mjs')
  const root = join(import.meta.dirname, '..')
  assert.deepEqual(distErrors(readDist(root, [])), [], 'the scripts of dist/ today pass')
  const gum = readFileSync(join(root, 'dist/vendor/gum'), 'utf8')
  assert.match(scriptErrors(gum.replace("--proto '=https' ", ''), 'vendor/gum').join(), /--proto '=https' -sSfL/)
  assert.match(scriptErrors(gum.replace(/sum=[0-9a-f]{64}/, 'sum=abc'), 'vendor/gum').join(), /SHA-256 of 64 hex digits/)
  // two release scripts that dist/ served before the records took their
  // addresses: one of install-action v0.1.0–v0.2.0, one of godownloader
  const action = readFileSync(join(import.meta.dirname, 'stubs/scripts/reminders'), 'utf8')
  assert.match(scriptErrors(action.replace(/^\s*verify "\$\{tmpdir\}\/\$\{FILE\}".*$/m, ''), 'reminders').join(), /not checked against its checksums/)
  const gd = readFileSync(join(import.meta.dirname, 'stubs/scripts/maintainer'), 'utf8')
  assert.match(scriptErrors(gd.replaceAll('hash_sha256_verify "${tmpdir}/${TARBALL}"', 'true'), 'maintainer').join(), /not checked against its checksums/)
  assert.match(scriptErrors(gd.replace(/^\s*[a-z0-9]+\/[a-z0-9]+\)\s*BINARIES=.*$/gm, ''), 'maintainer').join(), /no platforms/)
  assert.match(scriptErrors(action.replace(/^(\s*)[a-z0-9]+\/[a-z0-9]+\)\s*$/gm, '$1'), 'reminders').join(), /no platforms/)
  assert.deepEqual(scriptErrors('no shebang', 'lookup'), [])
})

test('a name to admit may take a release script of dist/, never a path the site keeps', async () => {
  const { collisions } = await import('./names.mjs')
  const root = join(import.meta.dirname, '..')
  assert.deepEqual(collisions(['maintainer', 'reminders', 'indexit', 'pulse'], root), [])
  assert.deepEqual(collisions(['vendor', 'dotfiles', 'index.json'], root).map((c) => c.split(':')[0]), ['vendor', 'dotfiles', 'index.json'])
})

test('a record takes the address of a release script of dist/, never of a file the site keeps', async () => {
  const { build } = await import('./build.mjs')
  const root = mkdtempSync(join(tmpdir(), 'hub-'))
  const stub = join(import.meta.dirname, 'stubs/target/catalog/indexit')
  mkdirSync(join(root, 'catalog/dotfiles'), { recursive: true })
  for (const f of ['index.json', 'install.sh']) writeFileSync(join(root, 'catalog/dotfiles', f), readFileSync(join(stub, f), 'utf8').replaceAll('indexit', 'dotfiles'))
  mkdirSync(join(root, 'dist'), { recursive: true })
  writeFileSync(join(root, 'dist/dotfiles'), readFileSync(join(import.meta.dirname, '../dist/dotfiles')))
  assert.throws(() => build({ root, out: join(root, '_site'), now: new Date() }), /takes dist\/dotfiles, a file this site keeps as its own/)
})

test('a record under the name of a directory of dist/ stops the build with its reason', async () => {
  const { build } = await import('./build.mjs')
  const root = mkdtempSync(join(tmpdir(), 'hub-'))
  const stub = join(import.meta.dirname, 'stubs/target/catalog/indexit')
  mkdirSync(join(root, 'catalog/vendor'), { recursive: true })
  for (const f of ['index.json', 'install.sh']) writeFileSync(join(root, 'catalog/vendor', f), readFileSync(join(stub, f), 'utf8').replaceAll('indexit', 'vendor'))
  mkdirSync(join(root, 'dist/vendor'), { recursive: true })
  writeFileSync(join(root, 'dist/vendor/gum'), readFileSync(join(import.meta.dirname, '../dist/vendor/gum')))
  assert.throws(() => build({ root, out: join(root, '_site'), now: new Date() }), /takes dist\/vendor\/, a directory this site keeps/)
})
