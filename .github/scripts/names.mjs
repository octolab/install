#!/usr/bin/env node
// Before the owner admits a name in PUB_INSTALL: does the whole candidate
// value collide with this site's own paths?
//
//   PUB_INSTALL='{"name": 123, …}' node .github/scripts/names.mjs --manifest FILE [--root .]
//
// --manifest  the manifest of a build of this showcase by Hugs
//             (hugs.mjs build --manifest): address on the site → SHA-256
//
// The check of Hugs already refuses a card that takes a path of the site, a
// directory of dist/ or a file of dist/ the showcase keeps as its own; it
// sees only the cards that are here. This check is for the names admitted
// before their first card arrives. A name collides with a path the build
// writes for itself (the first segment of an address of the manifest that is
// neither a card's own address nor a file of dist/), with catalog and
// history, the folders of the layout, with a directory of dist/ (vendor), and
// with a file of dist/ that the site keeps as its own (a vendored tool, a
// setup script, a file without #!). A release script of dist/ under the name
// (godownloader, install-action v0.1.0–v0.2.0) is no collision: the card
// takes its address and the file becomes a leftover. Exit 1 on a collision,
// 2 on a bad call.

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
    ({ values } = parseArgs({ options: { root: { type: 'string', default: '.' }, manifest: { type: 'string' } } }))
  } catch (e) { console.error(`names: ${e.message}`); process.exit(2) }
  if (!values.manifest) { console.error('names: --manifest names no file; build the site with Hugs and its --manifest first'); process.exit(2) }
  if (!process.env.PUB_INSTALL) { console.error('names: PUB_INSTALL is empty or not given: no name is admitted, so none can be checked; where the site is deployed the variable is required'); process.exit(2) }
  let names
  try {
    const v = JSON.parse(process.env.PUB_INSTALL)
    if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error('not an object')
    names = Object.keys(v)
  } catch { console.error('names: PUB_INSTALL must be the candidate JSON object of name to repository id'); process.exit(2) }
  let own
  try {
    const { site } = JSON.parse(readFileSync(join(values.root, 'hugs.json'), 'utf8'))
    own = ownPaths(JSON.parse(readFileSync(values.manifest, 'utf8')), site, values.root)
  } catch (e) { console.error(`names: ${e.message}`); process.exit(2) }
  const found = collisions(names, values.root, own)
  for (const c of found) console.error(`names: ${c}; the project sets the action's name input to another one`)
  if (!found.length) console.log(`names: ${names.length} name(s), none takes a path of this site`)
  process.exit(found.length ? 1 : 0)
}
