#!/usr/bin/env node
// The build scenarios, each one command:
//
//   node hub/scenarios.mjs <scenario|all> [--install-action DIR] [--records DIR] [--out DIR]
//
//   as-is            this worktree as it is: the initial state of the hub, no
//                    record of the new contract (catalog/ absent), dist/ only
//   target           the stubs of hub/stubs/target/ (catalog/ and history/)
//                    over dist/: four records of schema 2 with the field
//                    neighbors, one file of version each
//   mixed            target with reminders in the form of install-action
//                    v0.3.0 (schema 1, hub/stubs/mixed/): no neighbour
//   no-neighbours    target with the field neighbors taken out of every
//                    record: no block of a neighbour, nothing fails
//   history          target with two earlier versions of maintainer, one of
//                    them of another layout with its own saved installer;
//                    the versions and the installer are made up for the
//                    scenario, not facts of the project
//   small            target without pulse: no theme has two live records, so
//                    one grid and no sections (the rule of a small catalog)
//   empty            no catalog/, no dist/
//   display          three outcomes of the rules of display, rendered in
//                    memory (see below)
//
// The neighbours come from the field neighbors of the records, which the
// stubs carry as each neighbour gives its links; no index of another catalog
// is read, and this site publishes none. The cores of display are in
// stubs/core/.
// --install-action DIR, a checkout of octomation/install-action at the
// version this site pins, adds cue vet of the records and of the files of
// history by its schema/ and its check of the records (bin/install-action.mjs
// check --gate required), with the names of the stubs admitted by
// stubs/PUB_INSTALL.json.
// Without it those are skipped, and every scenario runs on any machine.
// --records DIR builds on other records than the stubs of this worktree:
// DIR/target/catalog/ and DIR/target/history/ for target and the scenarios
// on it, DIR/mixed/catalog/ as it is for mixed. as-is, empty and display do
// not change.
// Every scenario builds into <out>/<scenario>/ and checks what it promises;
// the exit code is not 0 when a check fails.

import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { build } from './build.mjs'
import { readHistory, readRecords } from './read.mjs'
import { page } from './render.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const STUBS = join(here, 'stubs')
const repo = dirname(here)
const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  'install-action': { type: 'string' },
  out: { type: 'string', default: join(here, 'out') },
  records: { type: 'string' },
} })
// catalog/ and history/ of target: the stubs of this worktree, or DIR/target/
const CATALOG = values.records ? join(values.records, 'target/catalog') : join(here, 'stubs/target/catalog')
const HISTORY = values.records ? join(values.records, 'target/history') : join(here, 'stubs/target/history')
const NOW = new Date('2026-12-05T12:00:00Z')
const tmp = mkdtempSync(join(tmpdir(), 'hub-'))
let failed = 0

const ok = (cond, what) => { console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++ }
const text = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ')
const between = (html, id) => { const i = html.indexOf(`id="${id}"`); if (i < 0) return ''; const ends = [html.indexOf('</article>', i), html.indexOf('id="tool-', i + 5), html.indexOf('</details></section>', i)].filter((j) => j > 0); return html.slice(i, Math.min(...ends)) }

function roots(name) {
  if (name === 'as-is') return repo
  if (name === 'empty') return mkdtempSync(join(tmp, 'empty-'))
  if (name === 'mixed') {
    const dir = mkdtempSync(join(tmp, 'mixed-'))
    cpSync(join(repo, 'dist'), join(dir, 'dist'), { recursive: true })
    if (values.records) cpSync(join(values.records, 'mixed/catalog'), join(dir, 'catalog'), { recursive: true })
    else {
      cpSync(CATALOG, join(dir, 'catalog'), { recursive: true })
      cpSync(join(here, 'stubs/mixed/catalog'), join(dir, 'catalog'), { recursive: true })
    }
    if (existsSync(HISTORY)) cpSync(HISTORY, join(dir, 'history'), { recursive: true })
    return dir
  }
  const dir = mkdtempSync(join(tmp, 'target-'))
  cpSync(CATALOG, join(dir, 'catalog'), { recursive: true })
  if (existsSync(HISTORY)) cpSync(HISTORY, join(dir, 'history'), { recursive: true })
  cpSync(join(repo, 'dist'), join(dir, 'dist'), { recursive: true })
  return dir
}

// The schemas of install-action and its check, when --install-action names a
// checkout of it: every record and every file of version of a root passes them.
function contractChecks(root) {
  const C = values['install-action']
  if (!C || !existsSync(join(C, 'schema/install.cue'))) return console.log('  skipped: cue vet and the check of the records need --install-action')
  const find = (d, n) => existsSync(join(root, d)) ? execFileSync('find', [join(root, d), '-name', n]).toString().trim().split('\n').filter(Boolean).sort() : []
  const recs = find('catalog', 'index.json'), vers = find('history', '*.json')
  const vet = (def, files) => { if (!files.length) return true; try { execFileSync('cue', ['vet', '-c', '-d', def, join(C, 'schema/core.cue'), join(C, 'schema/install.cue'), ...files], { stdio: 'pipe' }); return true } catch (e) { console.log(String(e.stderr)); return false } }
  ok(vet('#Record', recs), `cue vet #Record: ${recs.length} record(s)`)
  ok(vet('#Version', vers), `cue vet #Version: ${vers.length} file(s) of version`)
  const gate = readFileSync(join(STUBS, 'PUB_INSTALL.json'), 'utf8')
  try {
    const outp = execFileSync('node', [join(C, 'bin/install-action.mjs'), 'check', '--root', root, '--gate', 'required'], { cwd: root, env: { ...process.env, PUB_INSTALL: gate }, stdio: 'pipe' }).toString().trim()
    console.log(`  check of the records: ${outp.split('\n').join(' | ')}`)
    ok(true, 'install-action check --gate required: code 0')
  } catch (e) {
    console.log(`  check of the records: ${String(e.stdout) + String(e.stderr)}`.trim())
    ok(false, 'install-action check --gate required: code 0')
  }
}

const OLD_LAYOUT = '3857468dcaaf12589152e6620fa14a2e4a613ddfb742ff36c27891c646818425'

// vX.Y.Z as one comparable number; enough for the tags of the stubs
const semver = (t) => { const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(t ?? ''); return m ? (+m[1]) * 1e6 + (+m[2]) * 1e3 + (+m[3]) : -1 }

function run(name, root, { sub = name, now = NOW } = {}) {
  const out = join(values.out, sub)
  const res = build({ root, out, now, downloads: JSON.parse(readFileSync(join(here, 'stubs/downloads.json'), 'utf8')).counts })
  const html = readFileSync(join(out, 'index.html'), 'utf8')
  console.log(`${sub}: ${res.records} records, ${res.versions} versions, ${res.installers} installers of earlier layouts, ${res.served} files of dist/, records with a link ${Object.entries(res.neighbors).map(([k, v]) => `${k}=${v}`).join(' ')} -> ${out}`)
  for (const w of res.warnings) console.log(`  warning: ${w}`)
  const records = readRecords(root)
  const history = readHistory(root, records)
  const pages = Object.fromEntries(records.map((r) => [r.name, readFileSync(join(out, 'catalog', r.name, 'index.html'), 'utf8')]))
  const bad = [html, ...Object.values(pages)].filter((h) => /\b(null|undefined|NaN|Invalid Date)\b/.test(text(h)) || /href="#"/.test(h))
  ok(!bad.length, `the main page and ${records.length} page(s) of projects: no null, undefined, NaN, Invalid Date or link to #`)
  ok(!existsSync(join(out, 'index.json')), 'no /index.json')
  for (const r of records) ok(readFileSync(join(out, r.name)).equals(readFileSync(join(root, 'catalog', r.name, 'install.sh'))), `/${r.name} is catalog/${r.name}/install.sh byte for byte`)
  for (const r of records) {
    const vs = history.get(r.name)
    ok(vs.every((v) => pages[r.name].includes(`id="v-${v.tag}"`) && pages[r.name].includes(`${v.installer.served} | sh -s -- -b ~/.local/bin ${v.tag}`)), `/catalog/${r.name}/: ${vs.length} version(s), each with the command of its installer`)
    for (const v of vs) if (v.installer.served !== r.name) ok(readFileSync(join(out, v.installer.served)).equals(readFileSync(join(root, v.installer.file))), `/${v.installer.served} is the saved installer byte for byte`)
    // the command of each version is one its installer takes: the tag is not
    // before the SINCE of that installer, nor after the record for an
    // earlier layout
    const sinceOf = (f) => readFileSync(join(root, f), 'utf8').match(/^SINCE='([^']*)'$/m)?.[1]
    const bad = vs.filter((v) => { const s = sinceOf(v.installer.file); return !s || semver(v.tag) < semver(s) })
    ok(!bad.length, `/catalog/${r.name}/: every version is not older than the SINCE of its installer${bad.length ? ` (${bad.map((v) => v.tag).join(' ')})` : ''}`)
  }
  return { html, pages, res, out, root }
}

const SCENARIOS = {
  'as-is': () => {
    const { html } = run('as-is', roots('as-is'))
    ok(html.includes('No tool is published yet'), 'the empty state of the tools')
    ok(html.includes('id="older"') && html.includes('<code>maintainer</code>'), 'the older addresses of dist/ are named')
  },
  target: () => {
    const { html, pages, root } = run('target', roots('target'))
    ok((html.match(/<article class="card/g) ?? []).length === 4, 'four cards')
    const m = between(html, 'tool-maintainer')
    ok(/data-neighbour="brew"/.test(m) && /data-neighbour="skills"/.test(m) && /data-neighbour="vanity"/.test(m), 'maintainer links to Homebrew, skills and Go from its field neighbors')
    ok(/brew install octolab\/tap\/maintainer/.test(m) && /go install go\.octolab\.org\/toolset\/maintainer@v0\.6\.2/.test(m), 'maintainer: the commands of the links, for the tag of the publication')
    ok(!/data-neighbour="skills"/.test(between(html, 'tool-pulse')), 'pulse: no link skills, no block')
    ok(!/Release notes/.test(html), 'no link changelog in the stubs: no release note')
    ok(Object.values(pages).every((p) => /id="versions"/.test(p)), 'every project has its page with the block of versions')
    contractChecks(root)
  },
  mixed: () => {
    const root = roots('mixed')
    const { html } = run('mixed', root)
    ok(JSON.parse(readFileSync(join(root, 'catalog/reminders/index.json'), 'utf8')).schema === 1, 'reminders is of schema 1')
    const card = between(html, 'tool-reminders')
    ok(/id="tool-reminders"/.test(html), 'the record of schema 1 has its card')
    ok(!/class="desc"/.test(card) && !/<span class="badge[^"]*">(?!0\.x)/.test(card) && !/<dt>License/.test(card) && !/<img class="icon/.test(card), 'reminders of schema 1: no description, kind or family badge, license or icon (0.x comes from tag)')
    ok(!/data-neighbour=/.test(card) && !/class="new"/.test(card), 'reminders of schema 1: no neighbour, no what is new')
    ok(/More tools/.test(html) || !/data-section=/.test(html), 'reminders of schema 1 has no theme: More tools, or no sections')
    contractChecks(root)
  },
  'no-neighbours': () => {
    const root = roots('target')
    for (const name of ['indexit', 'maintainer', 'pulse', 'reminders']) {
      const f = join(root, 'catalog', name, 'index.json')
      const r = JSON.parse(readFileSync(f, 'utf8')); delete r.neighbors; writeFileSync(f, JSON.stringify(r, null, 2))
    }
    const { html } = run('no-neighbours', root)
    ok(!/data-neighbour=/.test(html) && !/<dt><a href="[^"]*">(Homebrew|Go)<\/a>/.test(html), 'no block of a neighbour')
    ok(/Release on GitHub/.test(html) && !/Release notes/.test(html), 'the release on GitHub stays, from the record')
  },
  history: () => {
    const root = roots('target')
    const rec = JSON.parse(readFileSync(join(root, 'catalog/maintainer/index.json'), 'utf8'))
    const cur = JSON.parse(readFileSync(join(root, `history/maintainer/${rec.tag}.json`), 'utf8'))
    // made up for the scenario: the layout of v0.6.2 is said to hold from
    // v0.6.1, so the record and its installer say since v0.6.1; v0.5.0 is of
    // another layout, released for two platforms only, with a saved installer
    // from v0.5.0. OLD_LAYOUT is the layout the check of install-action finds
    // in that installer (the sha256 of its model of installation)
    const old = OLD_LAYOUT
    const installer = `history/maintainer/install.${old}.sh`
    const current = readFileSync(join(root, 'catalog/maintainer/install.sh'), 'utf8')
    const since = (text, tag) => text.replace(/^# project keeps the layout of .*$/m, `# project keeps the layout of ${tag}`).replace(/^SINCE='[^']*'$/m, `SINCE='${tag}'`)
    writeFileSync(join(root, 'catalog/maintainer/install.sh'), since(current, 'v0.6.1'))
    writeFileSync(join(root, 'catalog/maintainer/index.json'), JSON.stringify({ ...rec, since: 'v0.6.1' }, null, 2))
    const two = (text) => text.replace(/^  (darwin\/amd64|linux\/arm64)\)\n(?:    .*\n)*?    ;;\n/gm, '')
    writeFileSync(join(root, installer), two(since(current, 'v0.5.0')))
    const v = (tag, over) => writeFileSync(join(root, 'history/maintainer', `${tag}.json`), JSON.stringify({ ...cur, tag, sha: 'f'.repeat(40), slogan: null, links: { release: `https://github.com/octomation/maintainer/releases/tag/${tag}` }, ...over }, null, 2))
    // made up for the scenario: indexit published without a slogan of its
    // own and with a link changelog; rule 5 takes the slogan of the link, rule
    // 6 the note from the link and the release from the record
    const ix = JSON.parse(readFileSync(join(root, 'catalog/indexit/index.json'), 'utf8'))
    const note = { url: `https://kamil.samigullin.info/changelog/indexit/${ix.tag}/`, slogan: 'Notes say hello' }
    writeFileSync(join(root, 'catalog/indexit/index.json'), JSON.stringify({ ...ix, slogan: null, neighbors: { ...ix.neighbors, changelog: note } }, null, 2))
    const ixv = join(root, `history/indexit/${ix.tag}.json`)
    writeFileSync(ixv, JSON.stringify({ ...JSON.parse(readFileSync(ixv, 'utf8')), slogan: null, notes: note }, null, 2))
    v('v0.6.1', { published_at: '2026-11-20T10:00:00Z', listed_at: '2026-11-20T10:01:00Z', profile: 'derived', notes: { url: 'https://maintainer.octolab.org/changelog/v0.6.1/', slogan: 'A made-up slogan' } })
    v('v0.5.0', { published_at: '2026-10-01T10:00:00Z', listed_at: undefined, profile: 'derived', layout: old, installer, platforms: ['darwin/arm64', 'linux/amd64'] })
    const { pages, html } = run('history', root)
    const p = pages.maintainer
    ok(p.indexOf('id="v-v0.6.2"') < p.indexOf('id="v-v0.6.1"') && p.indexOf('id="v-v0.6.1"') < p.indexOf('id="v-v0.5.0"'), 'maintainer: three versions, newest first')
    ok(p.includes('curl -sSf https://install.octolab.org/maintainer | sh -s -- -b ~/.local/bin v0.6.1'), 'v0.6.1, the same layout: the current installer')
    ok(p.includes(`curl -sSf https://install.octolab.org/${installer} | sh -s -- -b ~/.local/bin v0.5.0`), 'v0.5.0, another layout: its saved installer')
    ok(/A made-up slogan · <a href="https:\/\/maintainer\.octolab\.org\/changelog\/v0\.6\.1\/">release notes<\/a>/.test(p), 'v0.6.1: the slogan and the note of its file')
    ok(/<td>released Oct 1, 2026<\/td>/.test(p.slice(p.indexOf('id="v-v0.5.0"'))), 'v0.5.0: no day it came here, the day of its release instead')
    ok(/Notes say hello/.test(between(html, 'tool-indexit')) && /Release notes/.test(between(html, 'tool-indexit')), 'indexit: what is new and the note from the link changelog (rules 5, 6)')
    contractChecks(root)
  },
  small: () => {
    const dir = roots('target')
    rmSync(join(dir, 'catalog/pulse'), { recursive: true })
    rmSync(join(dir, 'history/pulse'), { recursive: true, force: true })
    const { html } = run('small', dir)
    ok(!/data-section=/.test(html) && (html.match(/<article class="card/g) ?? []).length === 3, 'three cards in one grid, no section')
    ok((html.match(/class="themeline"/g) ?? []).length === 3, 'each card names its theme')
  },
  empty: () => {
    const { html } = run('empty', roots('empty'))
    ok(html.includes('No tool is published yet') && !html.includes('id="older"'), 'the empty state, no older addresses')
  },
}

// The rules of display on three outcomes. indexit is a stub of the hub; the
// two others are the real blocks of the core of octomation/go-module (rule 1)
// and kamilsk/go-tools (rule 3), with the fields of the channel of indexit to
// make them readable. They are fixtures of the display only: the page is
// rendered in memory and written alone (index.html, hub.css, hub.js) for a
// look; no installer, nothing a visitor could take for the hub.
function displayRecords() {
  const dir = mkdtempSync(join(tmp, 'display-'))
  cpSync(join(CATALOG, 'indexit'), join(dir, 'catalog/indexit'), { recursive: true })
  const base = JSON.parse(readFileSync(join(CATALOG, 'indexit/index.json'), 'utf8'))
  for (const [name, block] of [['go-module', 'octomation__go-module'], ['goimports', 'kamilsk__go-tools']]) {
    const core = JSON.parse(readFileSync(join(STUBS, 'core', `${block}.json`), 'utf8'))
    const { thumb, project, ...rest } = core
    mkdirSync(join(dir, 'catalog', name), { recursive: true })
    writeFileSync(join(dir, 'catalog', name, 'index.json'), JSON.stringify({ ...base, ...rest, icon: null, project: { name, ...project }, since: core.tag }, null, 2))
  }
  return { dir, records: readRecords(dir) }
}

const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
SCENARIOS.display = () => {
  const { dir, records } = displayRecords()
  const html = page({ records, dist: { scripts: [] }, now: NOW, downloads: {} })
  const out = join(values.out, 'display')
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'index.html'), html)
  for (const f of ['hub.css', 'hub.js']) cpSync(join(here, f), join(out, f))
  for (const r of records) if (r.iconFile) { mkdirSync(join(out, 'icons'), { recursive: true }); cpSync(r.iconFile, join(out, 'icons', `${r.name}.svg`)) }
  console.log(`display: ${records.length} records rendered in memory -> ${out}/index.html`)
  const why = (name) => between(html, `tool-${name}`).match(/data-description="([^"]*)"/)?.[1]
  ok(why('indexit') === 'shown', 'indexit: the description is shown')
  ok(why('go-module') === 'equals-about', 'go-module: the description equals about, hidden (rule 1)')
  ok(why('goimports') === 'fork', 'goimports: a fork, the description hidden (rule 3)')
}

const which = positionals[0] ?? 'all'
if (which !== 'all' && !SCENARIOS[which]) { console.error(`usage: scenarios.mjs <${Object.keys(SCENARIOS).join('|')}|all>`); process.exit(2) }
mkdirSync(values.out, { recursive: true })
for (const [name, fn] of Object.entries(SCENARIOS)) if (which === 'all' || which === name) fn()
rmSync(tmp, { recursive: true, force: true })
console.log(failed ? `FAIL ${failed} check(s)` : 'OK')
process.exit(failed ? 1 : 0)
