// The catalog of install.octolab.org: what docs/catalog.json says about each
// script, joined with what the script itself says in dist/.
//
// catalog.json is written by hand and changes only when a script joins,
// leaves or is described anew. The repository, the binaries, the platforms,
// the pinned version of a vendored tool and the date of the last change come
// from the script and its history, so a script published again updates the
// site without touching this file.
//
// Zero dependencies: Node and git only. The site imports it at build time;
// .github/scripts/catalog.mjs runs the same code for checks, the README and
// the assembly of the Pages artifact.

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

// The address every command on the page and in the README names.
export const ORIGIN = 'https://install.octolab.org/'
export const SCRIPTS = 'dist'
// The default directory of the commands: one the user owns, so no command
// of the page needs root; -b changes it.
export const BINDIR = '~/.local/bin'

export const KINDS = {
  release: 'release archive',
  vendor: 'vendored tool',
  script: 'setup script',
}
export const STATUSES = {
  active: 'Active',
  template: 'Template',
  legacy: 'Earlier project',
  fork: 'Fork',
  archived: 'Archived fork',
  personal: 'Personal setup',
  experimental: 'Experimental',
}

const PLATFORM_OS = { darwin: 'macOS', linux: 'Linux', windows: 'Windows', freebsd: 'FreeBSD' }
const unique = (list) => [...new Set(list)]
const value = (text, key, indent = '') => {
  const m = new RegExp(`^${indent}${key}=(?:"([^"]*)"|'([^']*)'|(\\S*))`, 'm').exec(text)
  return m ? (m[1] ?? m[2] ?? m[3]) : null
}
const header = (text, key) => new RegExp(`^# ${key}: (\\S+)$`, 'm').exec(text)?.[1] ?? null
// The body of a shell function, up to the closing brace at the start of a line.
const body = (text, fn) => new RegExp(`^${fn}\\(\\) \\{\\n([\\s\\S]*?)^\\}`, 'm').exec(text)?.[1] ?? null
// A function that only says `true`, with comments, changes nothing.
const isNoop = (code) => code !== null && code.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).every((l) => l === 'true')

// A script written by godownloader: it downloads the archive of a GitHub
// release made by GoReleaser, checks it against checksums.txt and installs
// the binaries of the platform.
export function parseGodownloader(text) {
  const owner = value(text, 'OWNER')
  const repo = value(text, 'REPO')
  const project = value(text, 'PROJECT_NAME')
  const binary = value(text, 'BINARY')
  const format = value(text, 'FORMAT')
  const platforms = [...(body(text, 'get_binaries') ?? '').matchAll(/^\s*([a-z0-9]+)\/([a-z0-9]+)\)\s*BINARIES="([^"]*)"/gm)]
    .map((m) => ({ os: m[1], arch: m[2], binaries: m[3].split(/\s+/).filter(Boolean), file: null }))
  // The archive name the script asks for, with ${VERSION}, {os} and {arch}
  // left to fill. Unknown when the script maps os or arch names, or names the
  // archive in a way this parser does not follow.
  let archive = null
  const name = value(text, 'NAME')
  const tarball = value(text, 'TARBALL')
  if (name && tarball === '${NAME}.${FORMAT}' && format && isNoop(body(text, 'adjust_os')) && isNoop(body(text, 'adjust_arch')) && isNoop(body(text, 'adjust_format'))) {
    const filled = name
      .replaceAll('${PROJECT_NAME}', project ?? '')
      .replaceAll('${BINARY}', binary ?? '')
      .replaceAll('${OS}', '{os}')
      .replaceAll('${ARCH}', '{arch}')
    if (!filled.replaceAll('${VERSION}', '').includes('$')) archive = `${filled}.${format}`
  }
  return {
    kind: 'release',
    generator: 'godownloader',
    // the release the script was made from: godownloader does not say
    version: null,
    repository: owner && repo ? `${owner}/${repo}` : null,
    platforms,
    os: unique(platforms.map((p) => PLATFORM_OS[p.os] ?? p.os)),
    arch: unique(platforms.map((p) => p.arch)),
    binaries: unique(platforms.flatMap((p) => p.binaries)),
    archive,
    checksum: value(text, 'CHECKSUM'),
    algorithm: 'sha256',
    verifies: /hash_sha256_verify\s+"\$\{tmpdir\}\/\$\{TARBALL\}"/.test(text),
  }
}

// A script written by octomation/install-action from the GoReleaser
// artifacts of a release: its header names the repository and the release,
// and platform() names the archive and the binaries of each OS/ARCH.
export function parseInstallAction(text) {
  const owner = value(text, 'OWNER')
  const repo = value(text, 'REPO')
  const platforms = [...(body(text, 'platform') ?? '').matchAll(/^\s*([a-z0-9]+)\/([a-z0-9]+)\)\s*\n([\s\S]*?);;/gm)].map((m) => ({
    os: m[1],
    arch: m[2],
    // a Windows binary is the same program as hello.exe
    // as installed: bin/hello is hello, hello.exe is hello on Windows
    binaries: (value(m[3], 'BINARIES', '\\s*') ?? '').split(/\s+/).filter(Boolean).map((b) => b.split('/').at(-1).replace(/\.exe$/, '')),
    // the archive of the platform, with ${TAG} and ${VERSION} left to fill
    file: value(m[3], 'FILE', '\\s*') || null,
  }))
  return {
    kind: 'release',
    generator: 'install-action',
    version: header(text, 'version'),
    repository: owner && repo ? `${owner}/${repo}` : header(text, 'source'),
    platforms,
    os: unique(platforms.map((p) => PLATFORM_OS[p.os] ?? p.os)),
    arch: unique(platforms.map((p) => p.arch)),
    binaries: unique(platforms.flatMap((p) => p.binaries)).sort(),
    // each platform names its own archive in `file`
    archive: null,
    checksum: value(text, 'CHECKSUM', '\\s*'),
    algorithm: /^CHECKSUM_ALGORITHM='(sha(?:256|512))'/m.exec(text)?.[1] ?? null,
    verifies: /^\s*verify "\$\{tmpdir\}\/\$\{FILE\}"/m.test(text) && /^CHECKSUM_ALGORITHM='sha(?:256|512)'/m.test(text),
  }
}

// A script of dist/vendor/: a third-party tool at a version pinned here, with
// one archive and its SHA-256 per platform, in the shape of dist/vendor/gum:
//
//   local version=0.13.0 tag=v0.13.0 src=https://github.com/charmbracelet/gum
//   darwin/arm64) file=gum_0.13.0_Darwin_arm64.tar.gz sum=<64 hex> ;;
//   curl --proto '=https' -sSfL "${src}/releases/download/${tag}/${file}" …
//   [ "$(@sha256 "${tmp}/${file}")" = "${sum}" ] || @fatal …
export function parseVendor(text) {
  // tag only for a GitHub release; another server names the file alone
  const pin = /^\s*local version=(\S+)(?: tag=(\S+))? src=(https:\/\/\S+)$/m.exec(text)
  const src = pin?.[3] ?? null
  const platforms = [...text.matchAll(/^\s*([a-z0-9]+)\/([a-z0-9]+)\) file=(\S+) sum=(\S+) ;;$/gm)]
    .map((m) => ({ os: m[1], arch: m[2], file: m[3], sum: m[4] }))
  const download = /^\s*curl (.*)"\$\{src\}\/(?:releases\/download\/\$\{tag\}\/)?\$\{file\}"/m.exec(text)?.[1] ?? ''
  return {
    kind: 'vendor',
    version: pin?.[1] ?? null,
    tag: pin?.[2] ?? null,
    repository: src ? /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)$/.exec(src)?.[1] ?? null : null,
    source: src,
    platforms,
    os: unique(platforms.map((p) => PLATFORM_OS[p.os] ?? p.os)),
    arch: unique(platforms.map((p) => p.arch)),
    algorithm: 'sha256',
    // https only, following the redirect of GitHub to its storage: without -L
    // curl saves the empty body of the redirect and exits 0
    downloads: /--proto '=https'/.test(download) && /(?:^|\s)-[a-zA-Z]*L/.test(download),
    verifies: platforms.length > 0 && platforms.every((p) => /^[0-9a-f]{64}$/.test(p.sum)) &&
      /^\s*\[ "\$\(@sha256 "\$\{tmp\}\/\$\{file\}"\)" = "\$\{sum\}" \] \|\| @fatal/m.test(text),
  }
}

export function parseScript(text, name) {
  const shebang = /^#!\s*(\S+)(?:\s+(\S+))?/.exec(text)
  if (!shebang) return null
  // `#!/usr/bin/env -S bash -e` runs bash: skip the options of env
  const viaEnv = shebang[1].endsWith('/env') ? /^#!\s*\S+((?:\s+\S+)*)/.exec(text.split('\n')[0])[1].trim().split(/\s+/).find((w) => w && !w.startsWith('-')) : null
  const shell = (shebang[1].endsWith('/env') ? viaEnv : shebang[1].split('/').at(-1)) ?? 'sh'
  if (/^# Code generated by godownloader on /m.test(text)) return { shell, ...parseGodownloader(text) }
  // install-action of OctoLab or of a fork, with or without its version
  if (/^# generator: [\w.-]+\/install-action(?:@\S+)?$/m.test(text)) return { shell, ...parseInstallAction(text) }
  if (name.startsWith('vendor/')) return { shell, ...parseVendor(text) }
  return { shell, kind: 'script', os: [] }
}

function walk(dir, base = dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).sort().flatMap((entry) => {
    const path = join(dir, entry)
    return statSync(path).isDirectory() ? walk(path, base) : [relative(base, path).split(sep).join('/')]
  })
}

// Everything dist/ serves. A file that starts with #! is a script and gets a
// place in the catalog; anything else, such as the stub of lookup, is served
// as it is and listed nowhere.
export function scanScripts(root) {
  const dir = join(root, SCRIPTS)
  const scripts = []
  const assets = []
  for (const name of walk(dir)) {
    const text = readFileSync(join(dir, name), 'utf8')
    const data = parseScript(text, name)
    if (data) scripts.push({ name, file: `${SCRIPTS}/${name}`, ...data })
    else assets.push(name)
  }
  return { scripts, assets }
}

// When the last commit that changed a file was made: { time } in Unix seconds
// for ordering, { day } as YYYY-MM-DD in UTC for display. Null when git or the
// history is not there, as in a shallow or exported tree.
const shallow = new Map()
const isShallow = (root) => {
  if (!shallow.has(root)) {
    try {
      shallow.set(root, execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() !== 'false')
    } catch {
      shallow.set(root, true)
    }
  }
  return shallow.get(root)
}

export function updatedAt(root, file) {
  // in a shallow clone, the log of any file ends at the boundary commit
  if (isShallow(root)) return null
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%ct', '--', file], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    if (!/^\d+$/.test(out)) return null
    const time = Number(out)
    return { time, day: new Date(time * 1000).toISOString().slice(0, 10) }
  } catch {
    return null
  }
}

export function readCatalog(root) {
  return JSON.parse(readFileSync(join(root, 'docs/catalog.json'), 'utf8'))
}

const slash = (url) => url.replace(/\/*$/, '/')

// The commands of a script, for the address it is served from.
export function commands(script, origin = ORIGIN) {
  const url = `${slash(origin)}${script.name}`
  switch (script.kind) {
    case 'release':
      return {
        url,
        curl: `curl -sSf ${url} | sh -s -- -b ${BINDIR}`,
        wget: `wget -qO- ${url} | sh -s -- -b ${BINDIR}`,
      }
    // a vendored installer takes its directory as an argument and creates it
    case 'vendor':
      return {
        url,
        curl: `curl -sSf ${url} | ${script.shell} -s -- ${BINDIR}`,
        // the script itself downloads with curl: no wget form
        wget: null,
      }
    default:
      return { url, curl: `curl -sSf ${url} | ${script.shell}`, wget: `wget -qO- ${url} | ${script.shell}` }
  }
}

// The id of a card on the page: vendor/gum is #script-vendor--gum. The prefix
// keeps a script named like a section (products, more) from taking its id;
// check refuses two scripts with one id.
export const anchor = (name) => `script-${name.replaceAll('/', '--')}`

// Paths the exported site has itself: a script there would hide a page, and
// assemble refuses it. octomation/install-action should refuse them too.
export const RESERVED = ['index.html', 'index.txt', '404.html', '404', '_next', '_not-found', 'icons', 'icon.svg', 'og.png']
const reserved = (name) => RESERVED.includes(name.split('/')[0]) || /^__next\./.test(name)

// The catalog as the site shows it: entries in the order of catalog.json,
// each joined with its script. Entries without a script are left out here;
// a script without an entry is shown in the group `unlisted`, from what the
// script says, so a newly published script is never hidden. checkCatalog
// reports both.
export function loadCatalog(root, { dates = true, origin = ORIGIN } = {}) {
  const catalog = readCatalog(root)
  const { scripts, assets } = scanScripts(root)
  const byName = new Map(scripts.map((s) => [s.name, s]))
  const listed = new Set()
  const join = (script, entry) => {
    const at = dates ? updatedAt(root, script.file) : null
    return {
      ...script,
      ...entry,
      id: anchor(script.name),
      ...commands(script, origin),
      repositoryUrl: script.repository ? `https://github.com/${script.repository}` : null,
      latest: script.kind === 'release' && script.repository ? `https://github.com/${script.repository}/releases/latest` : null,
      // the release a script of install-action was generated from
      generatedFrom: script.kind === 'release' && script.version && script.repository
        ? `https://github.com/${script.repository}/releases/tag/${script.version}`
        : null,
      release: script.kind === 'vendor' && script.repository && script.version
        ? `https://github.com/${script.repository}/releases/tag/${script.tag}`
        : null,
      updated: at?.day ?? null,
      updatedTime: at?.time ?? null,
      // the other catalogs name their cards by the tool: #maintainer
      brewUrl: entry.brew ? `https://brew.octolab.org/#${script.name}` : null,
      skillsUrl: entry.skills ? `https://skills.octolab.org/#${script.name}` : null,
    }
  }
  const items = catalog.items.flatMap((entry) => {
    const script = byName.get(entry.name)
    if (!script) return []
    listed.add(entry.name)
    return [join(script, entry)]
  })
  const unlisted = scripts.filter((s) => !listed.has(s.name)).map((s) => join(s, {
    group: 'unlisted',
    title: s.name,
    status: 'experimental',
    summary: s.repository
      ? `Installs ${s.binaries?.length ? s.binaries.join(', ') : 'the release'} from ${s.repository}.`
      : `A ${s.shell} script at ${s.name}.`,
    site: s.repository ? `https://github.com/${s.repository}` : null,
  }))
  const all = [...items, ...unlisted]
  const groups = [
    ...catalog.groups.map((group) => ({ ...group, items: all.filter((i) => i.group === group.id) })),
    { ...UNLISTED, items: unlisted },
  ]
  const latest = all.filter((i) => i.updatedTime).sort((a, b) => b.updatedTime - a.updatedTime)[0] ?? null
  return {
    groups,
    items: all,
    assets,
    elsewhere: catalog.elsewhere ?? [],
    updated: latest?.updated ?? null,
    latest,
    counts: {
      scripts: all.length,
      releases: all.filter((i) => i.kind === 'release').length,
      binaries: unique(all.flatMap((i) => i.binaries ?? [])).length,
    },
  }
}

// The group of scripts that have no entry yet. Not in catalog.json: nobody
// writes it, and it shows only while a script waits for its entry.
export const UNLISTED = {
  id: 'unlisted',
  eyebrow: 'JUST PUBLISHED',
  title: 'Served already, not described yet.',
  lead: 'These scripts arrived without an entry in the catalog. They install as any other; their description follows.',
}

const REQUIRED = ['name', 'group', 'icon', 'title', 'tagline', 'summary', 'site', 'status']
const URL_WITH_PATH = /^https:\/\/[^\s/]+\.[^\s/]+\/\S*$/

// Everything a build relies on, offline: problems that stop the build, and
// warnings that do not (a script that waits for its entry).
export function checkCatalog(root) {
  const errors = []
  const warnings = []
  let catalog
  try {
    catalog = readCatalog(root)
  } catch (e) {
    return { errors: [`docs/catalog.json: ${e.message}`], warnings }
  }
  for (const key of ['groups', 'items']) {
    if (!Array.isArray(catalog[key])) return { errors: [`docs/catalog.json: ${key} must be a list`], warnings }
  }
  if (catalog.elsewhere !== undefined && !Array.isArray(catalog.elsewhere)) return { errors: ['docs/catalog.json: elsewhere must be a list'], warnings }
  const bad = [...catalog.groups, ...catalog.items, ...(catalog.elsewhere ?? [])].findIndex((x) => !x || typeof x !== 'object' || Array.isArray(x))
  if (bad >= 0) return { errors: ['docs/catalog.json: every group, item and link must be an object'], warnings }
  const groups = new Set((catalog.groups ?? []).map((g) => g.id))
  for (const group of catalog.groups ?? []) {
    for (const field of ['id', 'eyebrow', 'title', 'lead']) {
      if (typeof group[field] !== 'string' || !group[field].trim()) errors.push(`group ${group.id ?? '?'}: ${field} is required`)
    }
    if (group.id === UNLISTED.id) errors.push(`group ${UNLISTED.id}: reserved for scripts without an entry; pick another id`)
    if (group.collapsed !== undefined && typeof group.collapsed !== 'boolean') errors.push(`group ${group.id}: collapsed must be true or false`)
  }
  for (const [i, link] of (catalog.elsewhere ?? []).entries()) {
    for (const field of ['title', 'text', 'url']) {
      if (typeof link[field] !== 'string' || !link[field].trim()) errors.push(`elsewhere ${i + 1}: ${field} is required`)
    }
    if (link.url && !URL_WITH_PATH.test(link.url)) errors.push(`elsewhere ${i + 1}: url must be an https:// URL with a path, got ${link.url}`)
  }
  const { scripts } = scanScripts(root)
  const byName = new Map(scripts.map((s) => [s.name, s]))
  const seen = new Set()
  for (const entry of catalog.items ?? []) {
    const where = `entry ${entry.name ?? '?'}`
    for (const field of REQUIRED) {
      if (typeof entry[field] !== 'string' || !entry[field].trim()) errors.push(`${where}: ${field} is required`)
    }
    if (entry.group && !groups.has(entry.group)) errors.push(`${where}: group ${entry.group} is not in groups`)
    if (entry.status && !STATUSES[entry.status]) errors.push(`${where}: status must be one of ${Object.keys(STATUSES).join(', ')}`)
    if (seen.has(entry.name)) errors.push(`${where}: listed twice`)
    seen.add(entry.name)
    for (const field of ['site', 'changelog']) {
      if (entry[field] !== undefined && !URL_WITH_PATH.test(entry[field])) errors.push(`${where}: ${field} must be an https:// URL with a path, got ${entry[field]}`)
    }
    for (const field of ['notice', 'check']) {
      if (entry[field] !== undefined && (typeof entry[field] !== 'string' || !entry[field].trim())) errors.push(`${where}: ${field} must be a non-empty string`)
    }
    for (const field of ['brew', 'skills']) {
      if (entry[field] !== undefined && typeof entry[field] !== 'boolean') errors.push(`${where}: ${field} must be true or false`)
    }
    if (entry.upstream !== undefined && !/^[\w.-]+\/[\w.-]+$/.test(entry.upstream)) errors.push(`${where}: upstream must be owner/name`)
    if (entry.icon && !existsSync(join(root, 'docs/public', entry.icon))) errors.push(`${where}: icon docs/public/${entry.icon} does not exist`)
    if (!byName.has(entry.name)) errors.push(`${where}: no ${SCRIPTS}/${entry.name} with a #! line; remove the entry or fix its name`)
  }
  // every script, described or not: an unchecked archive stops the build
  const ids = new Map()
  for (const script of scripts) {
    const id = anchor(script.name)
    if (ids.has(id)) errors.push(`${script.file}: its card id ${id} is the one of ${SCRIPTS}/${ids.get(id)}; rename one of them`)
    ids.set(id, script.name)
    if (reserved(script.name)) errors.push(`${script.file}: the site has ${script.name} itself; rename the script (reserved: ${RESERVED.join(', ')})`)
    if (script.kind === 'release') {
      if (!script.repository) errors.push(`${script.file}: no OWNER and REPO`)
      if (!script.platforms.length) errors.push(`${script.file}: no platforms; is it a script of ${script.generator} this parser follows?`)
      if (!script.verifies) errors.push(`${script.file}: the archive is not checked against ${script.checksum ?? 'its checksums'}; regenerate the script`)
    }
    if (script.kind === 'vendor') {
      if (!script.version || !script.source) errors.push(`${script.file}: no pin; write local version=… tag=… src=https://github.com/<owner>/<repo>, or local version=… src=https://<server> for another server`)
      if (script.repository && !script.tag) errors.push(`${script.file}: a GitHub release needs its tag: local version=… tag=… src=…`)
      if (!script.platforms.length) errors.push(`${script.file}: no platforms; write one line os/arch) file=… sum=… ;; per platform`)
      if (!script.verifies) errors.push(`${script.file}: the download is not checked against a SHA-256 of 64 hex digits per platform`)
      if (!script.downloads) errors.push(`${script.file}: the download must use curl --proto '=https' -sSfL; without -L curl saves the empty redirect of GitHub`)
    }
  }
  for (const script of scripts) {
    if (!seen.has(script.name)) warnings.push(`${script.file}: not in docs/catalog.json; it is served and shown under "${UNLISTED.title}" until an entry is added as AGENTS.md describes`)
  }
  return { errors, warnings }
}

// --- README ------------------------------------------------------------------

export const README_BEGIN = '<!-- catalog:begin (generated from docs/catalog.json: node .github/scripts/catalog.mjs readme --write) -->'
export const README_END = '<!-- catalog:end -->'

// The tables of scripts in README.md, one per group. It names no versions
// and no dates: they change with every publication.
export function readmeTable(root) {
  const { groups } = loadCatalog(root, { dates: false })
  const lines = []
  for (const group of groups) {
    if (!group.items.length || group.id === UNLISTED.id) continue
    lines.push('', `### ${group.title}`, '', '| Script | What it is | Install |', '|:-------|:-----------|:--------|')
    for (const item of group.items) {
      const status = ['active', 'experimental'].includes(item.status) ? '' : ` <sup>${STATUSES[item.status].toLowerCase()}</sup>`
      // a pipe splits a GFM table cell even inside a code span: escape it
      const notice = item.notice ? ` **${item.notice}**` : ''
      lines.push(`| [${item.title}](${item.site})${status} | ${item.tagline}${notice} | \`${item.curl.replaceAll('|', '\\|')}\` |`)
    }
  }
  return [README_BEGIN, ...lines, '', README_END].join('\n')
}

// README.md with its catalog block replaced; throws when the markers are missing.
export function renderReadme(root, text) {
  const begin = text.indexOf('<!-- catalog:begin')
  const end = text.indexOf(README_END)
  if (begin < 0 || end < begin) throw new Error(`README.md has no ${README_BEGIN} … ${README_END} block`)
  return text.slice(0, begin) + readmeTable(root) + text.slice(end + README_END.length)
}
