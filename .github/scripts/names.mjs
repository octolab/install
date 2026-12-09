#!/usr/bin/env node
// Before a project publishes under a new installer name: does the name
// collide with this site's own paths, and who holds it in ownership.yml?
//
//   node .github/scripts/names.mjs --manifest FILE [--root .] [--repository-id ID] --name NAME [--name NAME …]
//
// --manifest       the manifest of a build of this showcase by Hugs
//                  (hugs.mjs build --manifest): address on the site → SHA-256
// --name           a candidate installer name, as the project's `name` input
// --repository-id  the id of the project's repository on GitHub
//                  (gh api repos/OWNER/REPO -q .id)
//
// ownership.yml at the root holds the installer names, one line per name,
// <name>: {"<repository id>": "owner/repo"}, sorted, nothing else. Each name
// is yours (its line is of --repository-id), free (no line: the first
// publication claims it; a maintainer can reserve it now by adding the
// line), or held by another repository, a collision. Without
// --repository-id every line is another repository's.
//
// The check of Hugs already refuses a card that takes a path of the site, a
// directory of dist/ or a file of dist/ the showcase keeps as its own; it
// sees only the cards that are here, so a refused card stops the build after
// it is pushed. This check answers before the first release, about the
// paths of the site, and ownership.yml for the holder of the name: a name
// whose card is already here passes the paths, and ownership.yml tells whose
// it is. PUB_INSTALL admits repositories, not names, so it has nothing to say
// here. A name collides with a path the build
// writes for itself (the first segment of an address of the manifest that is
// neither a card's own address nor a file of dist/), with catalog and
// history, the folders of the layout, with a directory of dist/ (vendor), and
// with a file of dist/ that the site keeps as its own (a vendored tool, a
// setup script, a file without #!). A release script of dist/ under the name
// (godownloader, install-action v0.1.0–v0.2.0) is no collision: the card
// takes its address and the file becomes a leftover. Exit 1 on a collision
// or a name held by another repository, 2 on a bad call or an ownership.yml
// that is missing or does not parse.

import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { cardNames, kindOf, readDist } from './dist.mjs'

// The folders of the layout of a showcase that the site serves under their own name.
const LAYOUT = ['catalog', 'history']

// The first segments of the paths the build writes for itself, from its
// manifest: every address but the address of a card's installer and the
// files of dist/.
export function ownPaths(manifest, site, root) {
  const cards = new Set(cardNames(root))
  const dist = new Set(readDist(root, [...cards]).served.map((p) => p.split('/')[0]))
  const own = new Set(LAYOUT)
  for (const url of Object.keys(manifest)) {
    if (!url.startsWith(`${site}/`)) throw new Error(`the manifest has ${url}, outside ${site}/: it is not a build of this showcase`)
    const first = url.slice(site.length + 1).split('/')[0]
    if (!cards.has(first) && !dist.has(first)) own.add(first)
  }
  return own
}

// The grammar of ownership.yml, the one every action of install-action's
// line reads: one line per name, sorted bytewise, each name once, LF and a
// final newline, nothing else. { names: Map name → { id, label } } or
// { error }.
const LINE = /^([^:\s"'{}]+): \{"([^"]*)": "([^"]*)"\}$/
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/
const LABEL = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/
const EXPECTED = 'expected <name>: {"<repository id>": "owner/repo"}'

export function parseOwnership(text) {
  const names = new Map()
  if (text === '') return { names }
  const lines = text.split('\n')
  // the text after the last newline: empty when the file ends with one; a
  // last line without its newline is not a line of the form, told in file
  // order, after every line before it
  const tail = lines.pop()
  if (tail !== '') lines.push(null)
  let prev = null
  for (const [i, l] of lines.entries()) {
    const n = i + 1
    const m = l === null ? null : LINE.exec(l)
    const ok = m && NAME.test(m[1]) && m[1].length <= 64 && /^[1-9][0-9]*$/.test(m[2]) && Number.isSafeInteger(Number(m[2])) && LABEL.test(m[3])
    if (!ok) return { error: `ownership.yml:${n}: ${EXPECTED}` }
    const name = m[1]
    if (names.has(name)) return { error: `ownership.yml:${n}: ${name} appears twice` }
    if (prev !== null && Buffer.compare(Buffer.from(prev), Buffer.from(name)) > 0) return { error: `ownership.yml:${n}: ${name} is out of order; lines are sorted by name` }
    names.set(name, { id: Number(m[2]), label: m[3] })
    prev = name
  }
  return { names }
}

// standing says where each name is in ownership.yml for the repository id
// (null: none given): { yours, free, held }, each a list of lines to print.
export function standing(names, candidates, id) {
  const out = { yours: [], free: [], held: [] }
  for (const name of candidates) {
    const line = names.get(name)
    if (!line) out.free.push(`${name}: free, claimed by the first publication; a maintainer can reserve it now`)
    else if (id !== null && line.id === id) out.yours.push(`${name}: yours`)
    else out.held.push(`${name}: held by ${line.label} (repository ${line.id})`)
  }
  return out
}

export function collisions(names, root, own) {
  const out = []
  for (const name of names) {
    const p = join(root, 'dist', name)
    if (existsSync(p)) {
      if (statSync(p).isDirectory()) { out.push(`${name}: this site has dist/${name}/ itself`); continue }
      const kind = kindOf(readFileSync(p, 'utf8'), name)
      if (kind !== 'godownloader' && kind !== 'install-action') out.push(`${name}: this site keeps dist/${name} as its own`)
      continue
    }
    if (own.has(name)) out.push(`${name}: a path of the site itself`)
  }
  return out
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let values
  try {
    ({ values } = parseArgs({ options: { root: { type: 'string', default: '.' }, manifest: { type: 'string' }, name: { type: 'string', multiple: true }, 'repository-id': { type: 'string' } } }))
  } catch (e) { console.error(`names: ${e.message}`); process.exit(2) }
  const rid = values['repository-id']
  if (rid !== undefined && !(/^[1-9][0-9]*$/.test(rid) && Number.isSafeInteger(Number(rid)))) { console.error(`names: --repository-id ${rid} is not a repository id`); process.exit(2) }
  if (!values.manifest) { console.error('names: --manifest names no file; build the site with Hugs and its --manifest first'); process.exit(2) }
  const names = values.name ?? []
  if (!names.length) { console.error('names: --name names no installer; give one or more'); process.exit(2) }
  let own
  let held
  try {
    const { site } = JSON.parse(readFileSync(join(values.root, 'hugs.json'), 'utf8'))
    own = ownPaths(JSON.parse(readFileSync(values.manifest, 'utf8')), site, values.root)
  } catch (e) { console.error(`names: ${e.message}`); process.exit(2) }
  const file = join(values.root, 'ownership.yml')
  if (!existsSync(file)) { console.error('names: ownership.yml is missing; every showcase holds its names in it'); process.exit(2) }
  const parsed = parseOwnership(readFileSync(file, 'utf8'))
  if (parsed.error) { console.error(`names: ${parsed.error}`); process.exit(2) }
  const s = standing(parsed.names, names, rid === undefined ? null : Number(rid))
  for (const l of [...s.yours, ...s.free]) console.log(`names: ${l}`)
  for (const l of s.held) console.error(`names: ${l}; the project sets the action's name input to another one, or a maintainer moves the line`)
  const found = collisions(names, values.root, own)
  for (const c of found) console.error(`names: ${c}; the project sets the action's name input to another one`)
  if (!found.length) console.log(`names: ${names.length} name(s), none takes a path of this site`)
  process.exit(found.length || s.held.length ? 1 : 0)
}
