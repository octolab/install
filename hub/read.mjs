// What the site of install.octolab.org reads: the records of catalog/, the
// files of version of history/ and the files of dist/ it serves. Nothing here
// calls an API, parses a file of a release or reads another catalog: a value of the core comes from a record, a neighbour from the
// field neighbors of that record, or the page shows its own fallback.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Where this site is served: the link of every card is its page here.
export const ORIGIN = 'https://install.octolab.org/'

// The numbers of a record this site reads, and how. A record of another
// number stops the build: the hub moves its reader first (AGENTS.md,
// "Move to another version of install-action").
export const READERS = {
  // The card of every hub, schema 1: the common core, the fields of the
  // channel and the card's own link, what publish of install-action v0.3.3
  // writes (schema/install.cue of install-action, #Record). The page shows
  // the commands of the link as they are and derives none.
  1: (raw) => ({
    schema: 1,
    profile: raw.profile,
    name: raw.project?.name,
    repository_id: raw.repository_id,
    repository: raw.repository,
    tag: raw.tag,
    sha: raw.sha,
    published_at: raw.published_at,
    slogan: raw.slogan ?? null,
    release: raw.links?.release ?? null,
    publisher: raw.publisher,
    project: {
      title: raw.project?.title ?? null,
      about: raw.project?.about ?? null,
      description: raw.project?.description ?? null,
      emoji: raw.project?.emoji ?? null,
      url: raw.project?.url ?? null,
      kind: raw.project?.kind ?? null,
      theme: raw.project?.theme ?? null,
      family: raw.project?.family ?? null,
      status: raw.project?.status ?? null,
      archived: raw.project?.archived === true,
      fork: raw.project?.fork === true,
      upstream: raw.project?.upstream ?? null,
      license: raw.project?.license ?? null,
    },
    icon: raw.icon ?? null,
    since: raw.since ?? raw.tag,
    platforms: raw.platforms,
    binaries: raw.binaries,
    checksum: raw.checksum,
    layout: raw.layout ?? null,
    version_command: raw.version_command ?? null,
    notice: raw.notice ?? null,
    link: readOwnLink(raw.link),
    // readRecords reads it again to name the record in its warnings
    neighbors: readNeighbors(raw.neighbors),
  }),
}

// What a schema of a record this site does not read means, and its fix.
const FORMER = {
  2: 'the card of install-action v0.3.1 to v0.3.2, which this site no longer reads: rewrite the cards with install-action v0.3.3 or later (install-action rewrite --root . --catalog-url https://install.octolab.org), or publish again',
}

// The records of catalog/, sorted by name. Throws on a record this site
// cannot read: the build stops and the last deployment stays.
export function readRecords(root, warnings = []) {
  const dir = join(root, 'catalog')
  if (!existsSync(dir)) return []
  const out = []
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name)
    if (!statSync(path).isDirectory()) continue
    const raw = JSON.parse(readFileSync(join(path, 'index.json'), 'utf8'))
    const read = READERS[raw.schema]
    if (!read) throw new Error(`catalog/${name}/index.json: schema ${JSON.stringify(raw.schema)} is not read by this site${FORMER[raw.schema] ? `: ${FORMER[raw.schema]}` : ''}`)
    const r = read(raw)
    if (r.name !== name) throw new Error(`catalog/${name}/index.json: names ${JSON.stringify(r.name)}`)
    if (!r.link) throw new Error(`catalog/${name}/index.json: no link of its own, { url, install } with the command curl: the check of install-action refuses such a card`)
    if (r.link.url !== `${ORIGIN}catalog/${name}/`) throw new Error(`catalog/${name}/index.json: link.url ${JSON.stringify(r.link.url)} is not the page of ${name} at ${ORIGIN}: rewrite the cards with install-action rewrite --root . --catalog-url ${ORIGIN.slice(0, -1)}`)
    r.neighbors = readNeighbors(raw.neighbors, (w) => warnings.push(`catalog/${name}/index.json: neighbors${w}`))
    r.script = join(path, 'install.sh')
    r.iconFile = r.icon && existsSync(join(path, r.icon)) ? join(path, r.icon) : null
    out.push(r)
  }
  return out
}

// The files of dist/ this site serves at their own path: everything but a
// file a record has taken the address of (a leftover, reported).
export function readDist(root, records) {
  const dir = join(root, 'dist')
  const taken = new Set(records.map((r) => r.name))
  const served = [], leftovers = []
  const walk = (rel) => {
    for (const entry of readdirSync(join(dir, rel)).sort()) {
      const p = rel ? `${rel}/${entry}` : entry
      if (statSync(join(dir, p)).isDirectory()) walk(p)
      else (taken.has(p) ? leftovers : served).push(p)
    }
  }
  if (existsSync(dir)) walk('')
  const scripts = served.filter((p) => !p.startsWith('vendor/') && readFileSync(join(dir, p), 'utf8').startsWith('#!') && p !== 'dotfiles')
  return { dir, served, leftovers, scripts }
}

const URL = /^https:\/\/[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]+)?([/?#][A-Za-z0-9._~:/?#@!$&()*+,;=%-]*)?$/
const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/
const TAG = /^v?[0-9A-Za-z][0-9A-Za-z._+-]*$/
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
const PLATFORM = /^[a-z0-9]+\/[a-z0-9_]+$/

// Types first: a value of another type never reaches a regular expression or
// the page.
const str = (v) => typeof v === 'string'
const test = (re, v) => str(v) && re.test(v)
// a line: not empty, no control character, no line break, no edge or double space
const line = (v) => str(v) && v.length > 0 && v === v.trim() && !/\s{2}|\p{Cc}|[\u2028\u2029]/u.test(v) && !/[^\S ]/.test(v)
const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const time = (v) => test(TIME, v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v.replace('Z', '.000Z')

// The neighbours this catalog shows and what it takes of each. Another key of
// neighbors, or another field of a link, is dropped without a word.
const FACTS = {
  brew: { name: line, service: (v) => typeof v === 'boolean' },
  skills: {},
  vanity: {},
  changelog: { slogan: (v) => line(v) && [...v].length <= 48 && !/(^|[^.])\.$/.test(v) },
}
export const NEIGHBORS = Object.keys(FACTS)

// One link of the thin form: url is required, or the link is dropped
// whole; install[] keeps the commands of a known form; a bad fact is dropped
// alone. Each drop but a silent one is a warning.
function readLink(key, raw, warn) {
  if (!obj(raw)) { warn(`.${key}: not an object, dropped`); return null }
  if (!test(URL, raw.url)) { warn(`.${key}: no https url, dropped`); return null }
  const link = { url: raw.url, install: [] }
  if ('install' in raw) {
    if (!Array.isArray(raw.install)) warn(`.${key}.install: not a list, dropped`)
    else raw.install.forEach((c, i) => {
      if (obj(c) && test(ID, c.id) && line(c.command)) link.install.push({ id: c.id, command: c.command })
      else warn(`.${key}.install.${i}: not { id, command }, dropped`)
    })
  }
  for (const [f, ok] of Object.entries(FACTS[key])) {
    if (!(f in raw)) continue
    if (ok(raw[f])) link[f] = raw[f]
    else warn(`.${key}.${f}: ${JSON.stringify(raw[f])} is not of its form, dropped`)
  }
  return link
}

// The commands of one way to install each: { id, command } of a known form,
// curl first. null when one is not of the form or curl is missing: the
// schema of install-action makes both ways, curl then wget.
function readWays(raw) {
  if (!Array.isArray(raw) || !raw.length) return null
  if (!raw.every((c) => obj(c) && test(ID, c.id) && line(c.command))) return null
  const ways = raw.map((c) => ({ id: c.id, command: c.command }))
  return ways[0].id === 'curl' ? ways : null
}

// The card's own link: its page and the commands that install the current
// version. null when it is not of the form, and the build stops.
export function readOwnLink(raw) {
  if (!obj(raw) || !test(URL, raw.url)) return null
  const install = readWays(raw.install)
  return install ? { url: raw.url, install } : null
}

// The field neighbors of a record: the declared neighbours with a good link.
// Absent is no neighbour; a field that is not an object is a warning.
export function readNeighbors(raw, warn = () => {}) {
  if (raw === undefined || raw === null) return {}
  if (!obj(raw)) { warn(': not an object, no neighbour'); return {} }
  const out = {}
  for (const key of NEIGHBORS) {
    if (!(key in raw)) continue
    const link = readLink(key, raw[key], warn)
    if (link) out[key] = link
  }
  return out
}

// The files of version (for install: platforms, layout, installer):
// history/<name>/<tag>.json in the root of the hub. A file this site cannot
// read is a warning and no row of the block of versions; an installer that is
// not where the file says stops the build: its address would answer 404.
export const HISTORY = 'history'

// Where the installer of a version may be (#Version of install-action,
// installer): the current one, or the saved installer of an earlier layout,
// history/<name>/install.<layout>.sh. Served at the same path.
export function installerPath(name, p) {
  if (p === `catalog/${name}/install.sh`) return { file: p, served: name }
  if (str(p) && new RegExp(`^${HISTORY}/${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/install\\.[0-9a-f]{64}\\.sh$`).test(p)) return { file: p, served: p }
  return null
}

export function readHistory(root, records, warnings = []) {
  const dir = join(root, HISTORY)
  const byName = new Map(records.map((r) => [r.name, r]))
  const out = new Map(records.map((r) => [r.name, []]))
  if (!existsSync(dir)) {
    for (const r of records) warnings.push(`${HISTORY}/${r.name}/${r.tag}.json: the version of the record has no file of history`)
    return out
  }
  for (const name of readdirSync(dir).sort()) {
    if (!statSync(join(dir, name)).isDirectory()) continue
    const r = byName.get(name)
    if (!r) { warnings.push(`${HISTORY}/${name}/: no record catalog/${name}/, not shown`); continue }
    for (const file of readdirSync(join(dir, name)).filter((f) => f.endsWith('.json')).sort()) {
      const at = `${HISTORY}/${name}/${file}`
      let v
      try { v = JSON.parse(readFileSync(join(dir, name, file), 'utf8')) } catch { warnings.push(`${at}: not JSON, not shown`); continue }
      const why = versionError(v, r, file)
      if (why) { warnings.push(`${at}: ${why}, not shown`); continue }
      const inst = installerPath(name, v.installer)
      if (!inst) throw new Error(`${at}: installer ${JSON.stringify(v.installer)} is neither catalog/${name}/install.sh nor a file of ${HISTORY}/${name}/`)
      if (!existsSync(join(root, inst.file)) || !statSync(join(root, inst.file)).isFile()) throw new Error(`${at}: installer ${inst.file} does not exist`)
      out.get(name).push({
        tag: v.tag,
        sha: v.sha,
        published_at: v.published_at,
        listed_at: v.listed_at ?? null,
        slogan: v.slogan ?? null,
        release: v.links?.release ?? null,
        notes: v.notes && test(URL, v.notes.url) ? { url: v.notes.url, slogan: line(v.notes.slogan) ? v.notes.slogan : null } : null,
        profile: v.profile,
        platforms: v.platforms,
        layout: v.layout,
        installer: inst,
        install: readWays(v.install),
      })
    }
  }
  for (const r of records) {
    const versions = out.get(r.name)
    if (!versions.some((v) => v.tag === r.tag)) warnings.push(`${HISTORY}/${r.name}/${r.tag}.json: the version of the record has no file of history`)
    // newest first: by the day of the release, the tag as it sorts for a tie
    versions.sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? '') || b.tag.localeCompare(a.tag, 'en', { numeric: true }))
  }
  return out
}

// What a file of version must hold for its row on the page. The full check of
// the shape is the schema of install-action; this is what the page relies on.
function versionError(v, r, file) {
  if (!obj(v)) return 'not an object'
  if (!Number.isInteger(v.schema)) return 'schema is not a number'
  if (v.repository_id !== r.repository_id) return `repository_id ${JSON.stringify(v.repository_id)} is not the record's`
  if (!test(TAG, v.tag) || `${v.tag}.json` !== file) return `tag ${JSON.stringify(v.tag)} does not name the file`
  if (!test(/^[0-9a-f]{40}$/, v.sha)) return 'sha is not a commit'
  if (!(v.published_at === null || time(v.published_at))) return 'published_at is not a time'
  if ('listed_at' in v && !time(v.listed_at)) return 'listed_at is not a time'
  if (!(v.slogan === undefined || v.slogan === null || line(v.slogan))) return 'slogan is not a line'
  if (!(v.links === undefined || (obj(v.links) && (v.links.release === undefined || v.links.release === null || test(URL, v.links.release))))) return 'links.release is not an https url'
  if (v.notes !== undefined && !(obj(v.notes) && test(URL, v.notes.url))) return 'notes is not { url }'
  if (!['published', 'derived'].includes(v.profile)) return 'profile is neither published nor derived'
  if (!Array.isArray(v.platforms) || !v.platforms.length || !v.platforms.every((p) => test(PLATFORM, p))) return 'platforms is not a list of os/arch'
  if (!test(/^[0-9a-f]{64}$/, v.layout)) return 'layout is not a sha256'
  if (v.tag === r.tag && r.layout && v.layout !== r.layout) return `layout differs from the record's of the same tag`
  if (!readWays(v.install)) return 'install is not the commands of its installer, curl first'
  return null
}
