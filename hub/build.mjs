#!/usr/bin/env node
// Build the site of install.octolab.org from a hub's records, their files of
// history and its own files. Nothing else is read: the neighbours come from
// the field neighbors of each record, no index of another
// catalog is fetched, and this site publishes no index of its own.
//
//   node hub/build.mjs --root . --out DIR [--now TIME] [--downloads FILE]
//
// --root        the hub: catalog/, history/ and dist/ under it
// --now         the time of the build (J); default: now
// --downloads   {"counts": {name: count}} for the popularity frame; default: no frame
//
// Writes index.html, 404.html, hub.css, hub.js, icon.svg, icons/<name>.svg,
// the page of every project at catalog/<name>/index.html, the installer of
// every record at /<name>, the installer of every earlier layout at its path
// under history/, and every served file of dist/ at its path. Prints a summary
// line and the warnings.

import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { distErrors, kindOf } from './dist.mjs'
import { HISTORY, readDist, readHistory, readRecords } from './read.mjs'
import { notFound, page, projectPage, projectPath } from './render.mjs'

const here = dirname(fileURLToPath(import.meta.url))

// The site's own paths: a record or a file of dist/ never takes one. catalog
// holds the pages of the projects, history the installers of earlier layouts;
// index.json is kept although the site no longer publishes it, so that the
// address answers 404 rather than a script.
export const RESERVED = new Set(['index.html', 'index.json', '404.html', 'hub.css', 'hub.js', 'icon.svg', 'icons', 'catalog', HISTORY, 'CNAME', '.nojekyll'])

export function build({ root, out, now = new Date(), downloads = {} }) {
  const warnings = []
  const records = readRecords(root, warnings)
  const dist = readDist(root, records)
  for (const p of [...records.map((r) => r.name), ...dist.served]) {
    if (RESERVED.has(p.split('/')[0])) throw new Error(`${p}: a path of the site itself`)
  }
  for (const r of records) {
    if (existsSync(join(dist.dir, r.name)) && statSync(join(dist.dir, r.name)).isDirectory()) throw new Error(`catalog/${r.name}/: takes dist/${r.name}/, a directory this site keeps as its own; the name was admitted by mistake (hub/names.mjs)`)
  }
  // a record takes the address of a release script of dist/ only; a file the
  // site keeps as its own (a vendored tool, a setup script) is never replaced
  for (const l of dist.leftovers) {
    if (!['godownloader', 'install-action'].includes(kindOf(readFileSync(join(dist.dir, l), 'utf8'), l))) throw new Error(`catalog/${l}/: takes dist/${l}, a file this site keeps as its own; the name was admitted by mistake (hub/names.mjs)`)
  }
  const unchecked = distErrors(dist)
  if (unchecked.length) throw new Error(unchecked.join('\n'))
  const history = readHistory(root, records, warnings)
  for (const l of dist.leftovers) warnings.push(`dist/${l}: a leftover, catalog/${l}/ has the address`)
  const ctx = { records, dist, history, now, downloads }

  rmSync(out, { recursive: true, force: true })
  mkdirSync(join(out, 'icons'), { recursive: true })
  writeFileSync(join(out, 'index.html'), page(ctx))
  copyFileSync(join(here, 'hub.css'), join(out, 'hub.css'))
  copyFileSync(join(here, 'hub.js'), join(out, 'hub.js'))
  copyFileSync(join(here, 'icon.svg'), join(out, 'icon.svg'))
  writeFileSync(join(out, '404.html'), notFound())
  let installers = 0
  for (const r of records) {
    copyFileSync(r.script, join(out, r.name))
    if (r.iconFile) copyFileSync(r.iconFile, join(out, 'icons', `${r.name}.svg`))
    mkdirSync(join(out, projectPath(r.name)), { recursive: true })
    writeFileSync(join(out, projectPath(r.name), 'index.html'), projectPage(ctx, r, history.get(r.name)))
    // an installer of an earlier layout, byte for byte at its own path
    for (const v of history.get(r.name)) {
      if (v.installer.served === r.name || existsSync(join(out, v.installer.served))) continue
      mkdirSync(dirname(join(out, v.installer.served)), { recursive: true })
      copyFileSync(join(root, v.installer.file), join(out, v.installer.served))
      installers++
    }
  }
  for (const p of dist.served) {
    mkdirSync(dirname(join(out, p)), { recursive: true })
    copyFileSync(join(dist.dir, p), join(out, p))
  }
  const versions = [...history.values()].reduce((n, v) => n + v.length, 0)
  const neighbors = Object.fromEntries(['brew', 'skills', 'vanity', 'changelog'].map((k) => [k, records.filter((r) => r.neighbors[k]).length]))
  return { records: records.length, served: dist.served.length, versions, installers, neighbors, warnings }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { root: { type: 'string', default: '.' }, out: { type: 'string' }, now: { type: 'string' }, downloads: { type: 'string' } } })
  if (!values.out) { console.error('usage: build.mjs --root DIR --out DIR [--now TIME] [--downloads FILE]'); process.exit(2) }
  const res = build({
    root: values.root,
    out: values.out,
    now: values.now ? new Date(values.now) : new Date(),
    downloads: values.downloads && existsSync(values.downloads) ? JSON.parse(readFileSync(values.downloads, 'utf8')).counts : {},
  })
  console.log(`built ${values.out}: ${res.records} records, ${res.versions} versions, ${res.installers} installers of earlier layouts, ${res.served} files of dist/, records with a link ${Object.entries(res.neighbors).map(([k, v]) => `${k}=${v}`).join(' ')}`)
  for (const w of res.warnings) console.log(`warning: ${w}`)
}
