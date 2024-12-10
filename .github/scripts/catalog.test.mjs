import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  checkCatalog, commands, loadCatalog, parseGodownloader, parseInstallAction, parseScript, parseVendor, readmeTable, renderReadme, UNLISTED,
} from '../../docs/catalog.mjs'
import { assemble, expectedAssets, linkChecker, links, releases } from './catalog.mjs'

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..')
// a script godownloader wrote, frozen: a release may replace dist/maintainer
const GODOWNLOADER = readFileSync(join(repo, '.github/scripts/fixtures/godownloader.sh'), 'utf8')
const rename = (text, owner, name) => text.replaceAll('OWNER=octomation', `OWNER=${owner}`).replaceAll('REPO="maintainer"', `REPO="${name}"`)

// a vendored installer as dist/vendor/gum is written, frozen
const VENDOR = readFileSync(join(repo, '.github/scripts/fixtures/vendor.sh'), 'utf8')
// one that downloads from a server of its own, as dist/vendor/atlas, frozen
const VENDOR_SERVER = readFileSync(join(repo, '.github/scripts/fixtures/vendor-server.sh'), 'utf8')

// the parts of a script of octomation/install-action that the catalog reads
const INSTALL_ACTION = `#!/bin/sh
# https://install.octolab.org/tool: installs tool, toolctl from the GitHub releases of acme/tool.
#
# source: acme/tool
# version: v2.0.1
# generator: octomation/install-action@v0.1.0
set -eu

OWNER='acme'
REPO='tool'
PROJECT='tool'
CHECKSUM_ALGORITHM='sha256'

platform() {
  case "$1" in
  darwin/arm64)
    FILE="tool_\${VERSION}_macOS_arm64.zip"
    FORMAT='zip'
    BINARIES="tool toolctl"
    WRAP=""
    ;;
  linux/amd64)
    FILE="tool_\${VERSION}_linux_x86_64.tar.gz"
    FORMAT='tar.gz'
    BINARIES="tool"
    WRAP="tool_\${VERSION}_linux_x86_64"
    ;;
  *) return 1 ;;
  esac
}

execute() {
  CHECKSUM="checksums.txt"
  http_download "\${tmpdir}/\${CHECKSUM}" "\${BASE}/\${CHECKSUM}" || fail "cannot download"
  verify "\${tmpdir}/\${FILE}" "\${tmpdir}/\${CHECKSUM}"
}
`

const SETUP = '#!/usr/bin/env bash\nset -euo pipefail\necho setting up\n'

const ENTRY = { group: 'main', icon: 'icon.svg', title: 'Tool', tagline: 'Does one thing.', summary: 'Well.', site: 'https://tool.example.org/', status: 'active' }

function fixture({ items, scripts = { maintainer: GODOWNLOADER }, groups, readme }) {
  const root = mkdtempSync(join(tmpdir(), 'install-catalog-'))
  mkdirSync(join(root, 'docs/public'), { recursive: true })
  writeFileSync(join(root, 'docs/public/icon.svg'), '<svg/>')
  for (const [name, text] of Object.entries(scripts)) {
    mkdirSync(dirname(join(root, 'dist', name)), { recursive: true })
    writeFileSync(join(root, 'dist', name), text)
  }
  writeFileSync(join(root, 'docs/catalog.json'), JSON.stringify({
    groups: groups ?? [
      { id: 'main', eyebrow: '01', title: 'Main', lead: 'The main scripts.' },
      { id: 'vendor', eyebrow: '02', title: 'Vendor', lead: 'Pinned tools.', collapsed: true },
    ],
    items,
  }))
  if (readme !== undefined) writeFileSync(join(root, 'README.md'), readme)
  return root
}

test('a script of godownloader: its repository, platforms, binaries and archives', () => {
  const s = parseGodownloader(GODOWNLOADER)
  assert.equal(s.kind, 'release')
  assert.equal(s.generator, 'godownloader')
  assert.equal(s.version, null)
  assert.equal(s.repository, 'octomation/maintainer')
  assert.deepEqual(s.os, ['macOS', 'Linux'])
  assert.deepEqual(s.arch, ['amd64', 'arm64'])
  assert.deepEqual(s.binaries, ['maintainer'])
  assert.equal(s.platforms.length, 4)
  assert.equal(s.archive, 'maintainer_${VERSION}_{os}-{arch}.tar.gz')
  assert.equal(s.checksum, 'checksums.txt')
  assert.equal(s.algorithm, 'sha256')
  assert.equal(s.verifies, true)
})

test('a script that names its archives otherwise has no archive pattern', () => {
  // adjust_arch maps amd64 to x86_64: the archive name is no longer the platform's
  const mapped = GODOWNLOADER.replace(/^adjust_arch\(\) \{\n[\s\S]*?^\}/m, 'adjust_arch() {\n  case ${ARCH} in\n  amd64) ARCH=x86_64 ;;\n  esac\n  true\n}')
  assert.equal(parseGodownloader(mapped).archive, null)
  // a NAME built from a variable the parser does not know
  assert.equal(parseGodownloader(GODOWNLOADER.replace('NAME=${BINARY}_', 'NAME=${OTHER}_')).archive, null)
  // a project name in place of the binary
  const service = GODOWNLOADER.replace('NAME=${BINARY}_', 'NAME=${PROJECT_NAME}_').replace('PROJECT_NAME="maintainer"', 'PROJECT_NAME="service"')
  assert.equal(parseGodownloader(service).archive, 'service_${VERSION}_{os}-{arch}.tar.gz')
  // no checksum check, no claim of one
  assert.equal(parseGodownloader(GODOWNLOADER.replace(/^\s*hash_sha256_verify "\$\{tmpdir\}\/\$\{TARBALL\}".*$/m, '')).verifies, false)
})

test('a script of install-action: the release it was made from and the archive of each platform', () => {
  const s = parseScript(INSTALL_ACTION, 'tool')
  assert.equal(s.kind, 'release')
  assert.equal(s.generator, 'install-action')
  assert.equal(s.version, 'v2.0.1')
  assert.equal(s.repository, 'acme/tool')
  assert.deepEqual(s.os, ['macOS', 'Linux'])
  assert.deepEqual(s.arch, ['arm64', 'amd64'])
  assert.deepEqual(s.binaries, ['tool', 'toolctl'])
  assert.deepEqual(s.platforms.map((p) => p.file), ['tool_${VERSION}_macOS_arm64.zip', 'tool_${VERSION}_linux_x86_64.tar.gz'])
  assert.equal(s.checksum, 'checksums.txt')
  assert.equal(s.algorithm, 'sha256')
  assert.equal(s.verifies, true)
  assert.deepEqual(expectedAssets(s, 'v2.0.1'), ['tool_2.0.1_macOS_arm64.zip', 'tool_2.0.1_linux_x86_64.tar.gz', 'checksums.txt'])
  // the header without the version of the action, as a local render writes it
  assert.equal(parseScript(INSTALL_ACTION.replace('install-action@v0.1.0', 'install-action'), 'tool').generator, 'install-action')
  // the tag and the version in archive and checksum names; sha512
  const tagged = parseScript(INSTALL_ACTION.replaceAll('tool_\${VERSION}_macOS', 'tool-\${TAG}-macOS').replace('CHECKSUM="checksums.txt"', 'CHECKSUM="tool_\${VERSION}_checksums.txt"').replace("'sha256'", "'sha512'"), 'tool')
  assert.equal(tagged.algorithm, 'sha512')
  assert.deepEqual(expectedAssets(tagged, 'v2.0.1'), ['tool-v2.0.1-macOS_arm64.zip', 'tool_2.0.1_linux_x86_64.tar.gz', 'tool_2.0.1_checksums.txt'])
  assert.equal(parseInstallAction(INSTALL_ACTION.replace(/^\s*verify .*$/m, '')).verifies, false)
  // a binary in a folder of the archive is installed by its name
  assert.deepEqual(parseInstallAction(INSTALL_ACTION.replace('BINARIES="tool toolctl"', 'BINARIES="bin/tool bin/toolctl"')).binaries, ['tool', 'toolctl'])
  const root = fixture({ scripts: { tool: INSTALL_ACTION }, items: [{ ...ENTRY, name: 'tool', brew: true, skills: true }] })
  const item = loadCatalog(root, { dates: false }).items[0]
  // the other catalogs name their cards by the tool, not by this page's id
  assert.equal(item.id, 'script-tool')
  assert.equal(item.brewUrl, 'https://brew.octolab.org/#tool')
  assert.equal(item.skillsUrl, 'https://skills.octolab.org/#tool')
  // a fork of the action writes its own owner
  assert.equal(parseScript(INSTALL_ACTION.replace('octomation/install-action@v0.1.0', 'kamilsk/install-action@v0.1.0'), 'tool').kind, 'release')
  assert.equal(item.generatedFrom, 'https://github.com/acme/tool/releases/tag/v2.0.1')
  assert.equal(item.curl, 'curl -sSf https://install.octolab.org/tool | sh -s -- -b ~/.local/bin')
  assert.deepEqual(checkCatalog(root).errors, [])
})

test('a script that install-action rendered: binaries without .exe, ${TAG} archives, a versioned checksum file', () => {
  const s = parseScript(readFileSync(join(repo, '.github/scripts/fixtures/install-action.sh'), 'utf8'), 'hello')
  assert.equal(s.generator, 'install-action')
  assert.equal(s.version, 'v1.2.3')
  assert.equal(s.repository, 'acme/hello')
  assert.deepEqual(s.binaries, ['hello', 'hello-helper'])
  assert.deepEqual(s.os, ['macOS', 'Linux', 'Windows'])
  assert.equal(s.verifies, true)
  const assets = expectedAssets(s, 'v1.2.3')
  assert.equal(assets[0], 'hello-v1.2.3-darwin-amd64.tar.gz')
  assert.equal(assets.at(-2), 'hello-v1.2.3-windows-amd64.zip')
  assert.equal(assets.at(-1), 'hello_1.2.3_checksums.txt')
})

test('a script may not take a path the site has itself', () => {
  const root = fixture({ scripts: { icons: SETUP, 'og.png': SETUP, more: SETUP }, items: [] })
  const errors = checkCatalog(root).errors
  assert.equal(errors.length, 2, errors.join('\n'))
  assert.match(errors[0], /dist\/icons: the site has icons itself/)
  assert.match(errors[1], /dist\/og\.png: the site has og\.png itself/)
  // a name like a section is fine: its card id has a prefix
  assert.equal(loadCatalog(root, { dates: false }).items.find((i) => i.name === 'more').id, 'script-more')
  // two paths, one id
  const twins = checkCatalog(fixture({ scripts: { 'vendor/gum': VENDOR, 'vendor--gum': SETUP }, items: [] })).errors
  assert.equal(twins.length, 1, twins.join('\n'))
  assert.match(twins[0], /dist\/vendor--gum: its card id script-vendor--gum is the one of dist\/vendor\/gum/)
})

test('a vendored tool: the pin, one file and SHA-256 per platform, a checked download', () => {
  const s = parseVendor(VENDOR)
  assert.equal(s.version, '0.13.0')
  assert.equal(s.tag, 'v0.13.0')
  assert.equal(s.repository, 'charmbracelet/gum')
  assert.deepEqual(s.os, ['macOS', 'Linux'])
  assert.deepEqual(s.arch, ['amd64', 'arm64'])
  assert.deepEqual(s.platforms.map((p) => p.file), [
    'gum_0.13.0_Darwin_x86_64.tar.gz', 'gum_0.13.0_Darwin_arm64.tar.gz', 'gum_0.13.0_Linux_x86_64.tar.gz', 'gum_0.13.0_Linux_arm64.tar.gz',
  ])
  assert.equal(s.verifies, true)
  assert.equal(s.downloads, true)
  // a short sum, no comparison, no -L, no https-only: each is refused
  assert.equal(parseVendor(VENDOR.replace('sum=2374dd7d', 'sum=2374')).verifies, false)
  assert.equal(parseVendor(VENDOR.replace(/^\s*\[ "\$\(@sha256.*$/m, '')).verifies, false)
  assert.equal(parseVendor(VENDOR.replace("-sSfL", '-sSf')).downloads, false)
  assert.equal(parseVendor(VENDOR.replace("--proto '=https' ", '')).downloads, false)
  const root = fixture({ scripts: { 'vendor/gum': VENDOR.replace("-sSfL", '-sSf') }, items: [] })
  assert.match(checkCatalog(root).errors[0], /dist\/vendor\/gum: the download must use curl --proto '=https' -sSfL/)
})

test('a file is a script when it starts with #!', () => {
  assert.equal(parseScript('#!/usr/bin/env -S bash -e\necho\n', 'setup').shell, 'bash')
  assert.equal(parseScript('{"stub": true}\n', 'lookup'), null)
  assert.deepEqual(parseScript(SETUP, 'dotfiles'), { shell: 'bash', kind: 'script', os: [] })
  assert.equal(parseScript(GODOWNLOADER, 'maintainer').shell, 'sh')
  assert.equal(parseScript(VENDOR, 'vendor/tool').kind, 'vendor')
  // a bash script outside vendor/ is a setup script
  assert.equal(parseScript(VENDOR, 'tool').kind, 'script')
})

test('the commands of each kind, for the address the site is served from', () => {
  assert.deepEqual(commands({ name: 'maintainer', kind: 'release', shell: 'sh' }), {
    url: 'https://install.octolab.org/maintainer',
    curl: 'curl -sSf https://install.octolab.org/maintainer | sh -s -- -b ~/.local/bin',
    wget: 'wget -qO- https://install.octolab.org/maintainer | sh -s -- -b ~/.local/bin',
  })
  assert.equal(commands({ name: 'vendor/gum', kind: 'vendor', shell: 'bash' }, 'http://localhost:4173').curl,
    'curl -sSf http://localhost:4173/vendor/gum | bash -s -- ~/.local/bin')
  assert.equal(commands({ name: 'dotfiles', kind: 'script', shell: 'bash' }).wget, 'wget -qO- https://install.octolab.org/dotfiles | bash')
})

test('the catalog follows catalog.json and shows a script without an entry as just published', () => {
  const root = fixture({
    scripts: { maintainer: GODOWNLOADER, other: rename(GODOWNLOADER, 'acme', 'other'), 'vendor/tool': VENDOR, lookup: '{}\n' },
    items: [
      { ...ENTRY, name: 'vendor/tool', group: 'vendor', status: 'experimental' },
      { ...ENTRY, name: 'maintainer' },
      { ...ENTRY, name: 'gone' },
    ],
  })
  const c = loadCatalog(root, { dates: false })
  assert.deepEqual(c.items.map((i) => i.name), ['vendor/tool', 'maintainer', 'other'])
  assert.deepEqual(c.assets, ['lookup'])
  const vendor = c.items[0]
  assert.equal(vendor.id, 'script-vendor--tool')
  assert.equal(vendor.release, 'https://github.com/charmbracelet/gum/releases/tag/v0.13.0')
  assert.equal(c.items[1].latest, 'https://github.com/octomation/maintainer/releases/latest')
  assert.equal(c.items[1].brewUrl, null)
  const other = c.items[2]
  assert.equal(other.group, UNLISTED.id)
  assert.equal(other.summary, 'Installs maintainer from acme/other.')
  assert.equal(other.site, 'https://github.com/acme/other')
  assert.deepEqual(c.groups.map((g) => [g.id, g.items.length]), [['main', 1], ['vendor', 1], [UNLISTED.id, 1]])
  assert.deepEqual(c.counts, { scripts: 3, releases: 2, binaries: 1 })
})

test('the check stops on a broken entry and warns about a script without one', () => {
  const root = fixture({
    scripts: { maintainer: GODOWNLOADER, other: rename(GODOWNLOADER, 'acme', 'other') },
    items: [
      { ...ENTRY, name: 'maintainer', group: 'nowhere', status: 'retired', icon: 'missing.svg', site: 'http://tool.example.org/', brew: 'yes' },
      { ...ENTRY, name: 'maintainer' },
      { ...ENTRY, name: 'gone', tagline: '' },
    ],
  })
  const { errors, warnings } = checkCatalog(root)
  const expected = [
    /maintainer: group nowhere is not in groups/,
    /maintainer: status must be one of/,
    /maintainer: site must be an https:\/\/ URL/,
    /maintainer: brew must be true or false/,
    /maintainer: icon docs\/public\/missing\.svg does not exist/,
    /maintainer: listed twice/,
    /gone: tagline is required/,
    /gone: no dist\/gone with a #! line/,
  ]
  assert.equal(errors.length, expected.length, errors.join('\n'))
  expected.forEach((re, i) => assert.match(errors[i], re))
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /dist\/other: not in docs\/catalog\.json; it is served/)
})

test('the check names a catalog.json of the wrong shape', () => {
  const root = fixture({ scripts: {}, items: [] })
  writeFileSync(join(root, 'docs/catalog.json'), JSON.stringify({ groups: [] }))
  assert.deepEqual(checkCatalog(root).errors, ['docs/catalog.json: items must be a list'])
  writeFileSync(join(root, 'docs/catalog.json'), JSON.stringify({ groups: [], items: [null] }))
  assert.deepEqual(checkCatalog(root).errors, ['docs/catalog.json: every group, item and link must be an object'])
})

test('the check refuses a script that installs without checking the archive, described or not', () => {
  const unchecked = GODOWNLOADER.replace(/^\s*hash_sha256_verify "\$\{tmpdir\}\/\$\{TARBALL\}".*$/m, '')
  const root = fixture({ scripts: { maintainer: unchecked }, items: [{ ...ENTRY, name: 'maintainer' }] })
  assert.match(checkCatalog(root).errors[0], /is not checked against checksums\.txt/)
  const unlisted = checkCatalog(fixture({ scripts: { other: unchecked }, items: [] }))
  assert.equal(unlisted.errors.length, 1)
  assert.match(unlisted.errors[0], /dist\/other: the archive is not checked/)
  assert.equal(unlisted.warnings.length, 1)
})

test('the README block: one table per group, pipes escaped, notices shown, the unlisted left out', () => {
  const root = fixture({
    scripts: { maintainer: GODOWNLOADER, other: rename(GODOWNLOADER, 'acme', 'other'), broken: rename(GODOWNLOADER, 'acme', 'broken') },
    items: [{ ...ENTRY, name: 'maintainer', status: 'fork' }, { ...ENTRY, name: 'broken', title: 'Broken', notice: 'Installs nothing today.' }],
  })
  const table = readmeTable(root)
  assert.match(table, /^<!-- catalog:begin/)
  assert.match(table, /### Main/)
  assert.match(table, /\| \[Tool\]\(https:\/\/tool\.example\.org\/\) <sup>fork<\/sup> \| Does one thing\. \| `curl -sSf https:\/\/install\.octolab\.org\/maintainer \\\| sh -s -- -b ~\/\.local\/bin` \|/)
  assert.match(table, /\| \[Broken\]\(https:\/\/tool\.example\.org\/\) \| Does one thing\. \*\*Installs nothing today\.\*\* \|/)
  assert.doesNotMatch(table, /other/)
  assert.throws(() => renderReadme(root, '# no block'), /has no <!-- catalog:begin/)
  const readme = '# Title\n\n<!-- catalog:begin -->\nold\n<!-- catalog:end -->\n\nTail\n'
  const rendered = renderReadme(root, readme)
  assert.ok(rendered.startsWith('# Title\n\n<!-- catalog:begin (generated'))
  assert.ok(rendered.endsWith('<!-- catalog:end -->\n\nTail\n'))
})

test('assemble copies dist/ into the site and refuses to replace a page', () => {
  const root = fixture({ scripts: { maintainer: GODOWNLOADER, 'vendor/tool': VENDOR, lookup: '{}\n' }, items: [] })
  const site = mkdtempSync(join(tmpdir(), 'install-site-'))
  assert.match(assemble(site, root)[0], /no index\.html; build the site first/)
  writeFileSync(join(site, 'index.html'), '<html></html>')
  assert.deepEqual(assemble(site, root), [])
  assert.equal(readFileSync(join(site, 'maintainer'), 'utf8'), GODOWNLOADER)
  assert.ok(existsSync(join(site, 'vendor/tool')))
  assert.ok(existsSync(join(site, 'lookup')))
  // a second run finds its own copies: a script must not shadow a page, and a
  // rebuild starts from an empty site
  assert.match(assemble(site, root).join('\n'), /dist\/maintainer: the site already has maintainer/)
  const collide = fixture({ scripts: { 'index.html': '#!/bin/sh\n' }, items: [] })
  const site2 = mkdtempSync(join(tmpdir(), 'install-site-'))
  writeFileSync(join(site2, 'index.html'), '<html></html>')
  assert.match(assemble(site2, collide)[0], /dist\/index\.html: the site already has index\.html/)
})

test('the archives a release must hold for a script', () => {
  const item = { ...parseGodownloader(GODOWNLOADER) }
  assert.deepEqual(expectedAssets(item, 'v0.6.1'), [
    'maintainer_0.6.1_darwin-amd64.tar.gz', 'maintainer_0.6.1_darwin-arm64.tar.gz',
    'maintainer_0.6.1_linux-amd64.tar.gz', 'maintainer_0.6.1_linux-arm64.tar.gz', 'checksums.txt',
  ])
  assert.equal(expectedAssets({ ...item, archive: null }, 'v1.0.0'), null)
  assert.equal(expectedAssets({ ...item, archive: 'x_${OTHER}_{os}.tar.gz' }, 'v1.0.0'), null)
})

test('releases: a missing archive fails, a notice explains it, a stale notice is flagged', async () => {
  const base = parseGodownloader(GODOWNLOADER)
  const all = (v) => expectedAssets(base, `v${v}`)
  const catalog = {
    items: [
      { ...base, name: 'ok', repository: 'a/ok' },
      { ...base, name: 'broken', repository: 'a/broken' },
      { ...base, name: 'known', repository: 'a/known', notice: 'Installs nothing today.' },
      { ...base, name: 'stale', repository: 'a/stale', notice: 'Installs nothing today.' },
      { ...base, name: 'odd', repository: 'a/odd', archive: null },
    ],
  }
  const answers = {
    'a/ok': { tag: 'v1.0.0', assets: all('1.0.0') },
    'a/broken': { tag: 'v2.0.0', assets: all('2.0.0').filter((n) => !n.includes('linux-arm64')) },
    'a/known': { error: 'no stable release' },
    'a/stale': { tag: 'v3.0.0', assets: all('3.0.0') },
    'a/odd': { tag: 'v1.0.0', assets: [] },
  }
  const report = await releases(catalog, async (repository, tag) => tag ? { error: 'unexpected' } : answers[repository])
  assert.deepEqual(report.map(([status]) => status), ['ok', 'fail', 'known', 'stale', 'fail'])
  assert.match(report[1][1], /broken: v2\.0\.0 lacks maintainer_2\.0\.0_linux-arm64\.tar\.gz/)
  assert.match(report[2][1], /known: no stable release \(the card says so\)/)
  assert.match(report[4][1], /does not follow; check it by hand/)
})

test('a vendored tool of another server: no tag, no repository, the same checks', () => {
  const s = parseVendor(VENDOR_SERVER)
  assert.equal(s.version, '1.4.0')
  assert.equal(s.tag, null)
  assert.equal(s.repository, null)
  assert.equal(s.source, 'https://atlasbinaries.com/atlas')
  assert.equal(s.platforms.length, 4)
  assert.equal(s.verifies, true)
  assert.equal(s.downloads, true)
  assert.deepEqual(checkCatalog(fixture({ scripts: { 'vendor/atlas': VENDOR_SERVER }, items: [] })).errors, [])
  // a GitHub release without its tag is refused
  const untagged = VENDOR.replace(' tag=v0.13.0', '')
  assert.match(checkCatalog(fixture({ scripts: { 'vendor/gum': untagged }, items: [] })).errors.join('\n'), /a GitHub release needs its tag/)
  // the commands of a vendored tool have no wget form: the script downloads with curl
  assert.equal(commands({ name: 'vendor/atlas', kind: 'vendor', shell: 'bash' }).wget, null)
})

test('releases: a vendored tool of another server needs each file of its table', async () => {
  const atlas = parseVendor(VENDOR_SERVER)
  const there = new Set(atlas.platforms.slice(1).map((p) => `${atlas.source}/${p.file}`))
  const report = await releases({ items: [{ ...atlas, name: 'vendor/atlas' }] }, async () => ({ error: 'unexpected' }), async (url) => there.has(url))
  assert.deepEqual(report.map(([status]) => status), ['fail'])
  assert.match(report[0][1], /lacks atlas-community-darwin-amd64-v1\.4\.0/)
})

test('releases: a vendored tool needs every file at its pinned tag, and a newer upstream is only reported', async () => {
  const gum = parseVendor(VENDOR)
  const files = gum.platforms.map((p) => p.file)
  const catalog = { items: [
    { ...gum, name: 'vendor/current', repository: 'a/current' },
    { ...gum, name: 'vendor/behind', repository: 'a/behind' },
    { ...gum, name: 'vendor/broken', repository: 'a/broken' },
    { ...gum, name: 'vendor/gone', repository: 'a/gone' },
  ] }
  const answers = {
    'a/current': { tag: 'v0.13.0', assets: files },
    'a/behind': { tag: 'v0.13.0', assets: files },
    'a/broken': { tag: 'v0.13.0', assets: files.slice(1) },
  }
  const latest = { 'a/current': { tag: 'v0.13.0', assets: [] }, 'a/behind': { tag: 'v2.0.2', assets: [] } }
  const report = await releases(catalog, async (repository, tag) => tag
    ? answers[repository] ?? { error: `no release ${tag}` }
    : latest[repository])
  assert.deepEqual(report.map(([status]) => status), ['ok', 'behind', 'fail', 'fail'])
  assert.match(report[1][1], /pins v0\.13\.0, upstream has v2\.0\.2/)
  assert.match(report[2][1], /v0\.13\.0 lacks gum_0\.13\.0_Darwin_x86_64\.tar\.gz/)
  assert.match(report[3][1], /no release v0\.13\.0/)
})

test('links: every site, repository, release and catalog once; no dead latest release behind a notice', () => {
  const urls = links({
    items: [
      { name: 'a', site: 'https://a.example.org/', repositoryUrl: 'https://github.com/o/a', changelog: 'https://a.example.org/changelog/', upstream: 'up/a' },
      { name: 'b', site: 'https://github.com/o/a', release: 'https://github.com/o/b/releases/tag/v1', latest: 'https://github.com/o/b/releases/latest' },
      { name: 'c', site: 'https://github.com/o/c', latest: 'https://github.com/o/c/releases/latest', notice: 'Installs nothing today.', generatedFrom: 'https://github.com/o/c/releases/tag/v0.1.0', brewUrl: 'https://brew.example.org/#c', skillsUrl: 'https://skills.example.org/#c' },
    ],
    elsewhere: [{ title: 'brew', url: 'https://brew.example.org/' }],
  })
  assert.deepEqual([...urls.keys()], [
    'https://a.example.org/', 'https://a.example.org/changelog/', 'https://github.com/o/a', 'https://github.com/up/a',
    'https://github.com/o/b/releases/tag/v1', 'https://github.com/o/b/releases/latest',
    'https://github.com/o/c', 'https://github.com/o/c/releases/tag/v0.1.0', 'https://brew.example.org/#c', 'https://skills.example.org/#c',
    'https://brew.example.org/',
  ])
})

test('a link with a fragment needs its element on the page, fetched once', async () => {
  const fetched = []
  const pages = {
    'https://brew.example.org/': { ok: true, text: '<article id="maintainer"></article>' },
    'https://gone.example.org/': { ok: false, error: 'HTTP 404' },
  }
  const check = linkChecker(async (page) => { fetched.push(page); return pages[page] })
  assert.equal(await check('https://brew.example.org/#maintainer'), null)
  assert.equal(await check('https://brew.example.org/#indexit'), 'no element with id="indexit"')
  assert.equal(await check('https://brew.example.org/'), null)
  assert.equal(await check('https://gone.example.org/#x'), 'HTTP 404')
  assert.deepEqual(fetched, ['https://brew.example.org/', 'https://gone.example.org/'])
})

test('the catalog of this repository is consistent', () => {
  const { errors } = checkCatalog(repo)
  assert.deepEqual(errors, [])
})
