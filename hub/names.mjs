#!/usr/bin/env node
// Before the owner admits a name in PUB_INSTALL: does the whole candidate
// value collide with this site's own paths?
//
//   PUB_INSTALL='{"name": 123, …}' node hub/names.mjs [--root .]
//
// A name collides with a path of the site itself (RESERVED of build.mjs), with
// a directory of dist/ (vendor), and with a file of dist/ that the site keeps
// as its own (a vendored tool, a setup script, a file without #!). A release
// script of dist/ under the name (godownloader, install-action v0.1.0–v0.2.0)
// is no collision: the record takes its address and the file becomes a
// leftover. Exit 1 on a collision, 2 on a bad call.

import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { RESERVED } from './build.mjs'
import { kindOf } from './dist.mjs'

export function collisions(names, root) {
  const out = []
  for (const name of names) {
    if (RESERVED.has(name)) { out.push(`${name}: a path of the site itself`); continue }
    const p = join(root, 'dist', name)
    if (!existsSync(p)) continue
    if (statSync(p).isDirectory()) { out.push(`${name}: this site has dist/${name}/ itself`); continue }
    const kind = kindOf(readFileSync(p, 'utf8'), name)
    if (kind !== 'godownloader' && kind !== 'install-action') out.push(`${name}: this site keeps dist/${name} as its own`)
  }
  return out
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { root: { type: 'string', default: '.' } } })
  let names
  if (!process.env.PUB_INSTALL) { console.error('names: PUB_INSTALL is empty or not given: no name is admitted, so none can be checked; where the site is deployed the variable is required'); process.exit(2) }
  try {
    const v = JSON.parse(process.env.PUB_INSTALL)
    if (v === null || typeof v !== 'object' || Array.isArray(v)) throw new Error('not an object')
    names = Object.keys(v)
  } catch { console.error('names: PUB_INSTALL must be the candidate JSON object of name to repository id'); process.exit(2) }
  const found = collisions(names, values.root)
  for (const c of found) console.error(`names: ${c}; the project sets the action's name input to another one`)
  if (!found.length) console.log(`names: ${names.length} name(s), none takes a path of this site`)
  process.exit(found.length ? 1 : 0)
}
