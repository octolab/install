#!/usr/bin/env node
// The catalog of install.octolab.org, from the command line. Zero
// dependencies: Node and git.
//
//   catalog.mjs check [--strict]     (offline: docs/catalog.json and dist/ agree, README.md is current;
//                                     --strict also fails on a script without an entry)
//   catalog.mjs readme [--write]     (prints the catalog block of README.md, or writes it)
//   catalog.mjs assemble <site-dir>  (copies dist/ into the exported site, refusing to overwrite a page)
//   catalog.mjs links                (online: every site, release note, repository and catalog answers,
//                                     and each card of another catalog it links to exists)
//   catalog.mjs releases             (online: the latest release of each script of release archives
//                                     has the archives the script asks for; the pinned tag of each
//                                     vendored tool has its files)
//   catalog.mjs list                 (the scripts as the site shows them, one per line)
//
// Run it from anywhere inside the repository; it works on the repository root.

import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkCatalog, loadCatalog, renderReadme, scanScripts, SCRIPTS } from '../../docs/catalog.mjs'

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()

export function readmeErrors(dir = root) {
  const path = join(dir, 'README.md')
  const text = readFileSync(path, 'utf8')
  let want
  try {
    want = renderReadme(dir, text)
  } catch (e) {
    return [e.message]
  }
  return want === text ? [] : ['README.md: the catalog block is out of date; run: node .github/scripts/catalog.mjs readme --write']
}

// Every file of dist/ goes to the same path of the exported site, where Pages
// serves it. A path the site already has (index.html, 404.html, _next/, the
// icons) would replace a page with a script, or the reverse: refuse it.
export function assemble(site, dir = root) {
  if (!existsSync(join(site, 'index.html'))) return [`${site}: no index.html; build the site first`]
  const { scripts, assets } = scanScripts(dir)
  const names = [...scripts.map((s) => s.name), ...assets]
  const taken = names.filter((name) => existsSync(join(site, name)))
  if (taken.length) return taken.map((name) => `${SCRIPTS}/${name}: the site already has ${name}; rename the script`)
  for (const name of names) {
    mkdirSync(dirname(join(site, name)), { recursive: true })
    copyFileSync(join(dir, SCRIPTS, name), join(site, name))
  }
  return []
}

// GET, following redirects: some sites answer HEAD differently. One retry
// after a pause, so a single 429 or timeout does not fail the job. The body is
// read only when `text` is asked for.
async function getPage(url, { text = false } = {}) {
  let error = null
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 5000))
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'octolab-install-catalog' } })
      if (res.ok) return { ok: true, text: text ? await res.text() : '' }
      await res.body?.cancel()
      error = `HTTP ${res.status}`
    } catch (e) {
      error = e.cause?.code || e.message
    }
  }
  return { ok: false, error }
}

// A link answers; a link with a fragment also finds its element, as the cards
// of brew.octolab.org and skills.octolab.org are found by #<tool>. One page is
// fetched once for all its fragments. Returns the problem, or null.
export function linkChecker(get = getPage) {
  const pages = new Map()
  return async (url) => {
    const [page, fragment] = url.split('#')
    if (!pages.has(page)) pages.set(page, get(page, { text: true }))
    const res = await pages.get(page)
    if (!res.ok) return res.error
    if (fragment && !res.text.includes(`id="${fragment}"`)) return `no element with id="${fragment}"`
    return null
  }
}

// At most `limit` requests at a time, results in the order of `list`.
async function pool(list, limit, fn) {
  const out = new Array(list.length)
  let next = 0
  const worker = async () => { while (next < list.length) { const i = next++; out[i] = await fn(list[i]) } }
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker))
  return out
}

export function links(catalog) {
  const out = new Map()
  const add = (what, url) => { if (url && !out.has(url)) out.set(url, what) }
  for (const item of catalog.items) {
    add(`${item.name} site`, item.site)
    add(`${item.name} release notes`, item.changelog)
    add(`${item.name} repository`, item.repositoryUrl)
    add(`${item.name} release`, item.release)
    if (item.upstream) add(`${item.name} upstream`, `https://github.com/${item.upstream}`)
    // the page hides the latest release of a card with a notice
    if (!item.notice) add(`${item.name} latest release`, item.latest)
    add(`${item.name} generated from`, item.generatedFrom)
    add(`${item.name} on brew.octolab.org`, item.brewUrl)
    add(`${item.name} on skills.octolab.org`, item.skillsUrl)
  }
  for (const link of catalog.elsewhere) add(`catalog ${link.title}`, link.url)
  return out
}

// The archives a script of release archives asks for in a release, one per
// platform, and the checksums file. Null when the script names them in a way
// the parser does not follow.
export function expectedAssets(item, tag) {
  const version = tag.replace(/^v/, '')
  const expand = (name) => name.replaceAll('${TAG}', tag).replaceAll('${VERSION}', version)
  const names = item.platforms.map((p) => {
    const pattern = p.file ?? (item.archive && item.archive.replaceAll('{os}', p.os).replaceAll('{arch}', p.arch))
    return pattern ? expand(pattern) : null
  })
  if (!names.length || names.some((n) => !n || n.includes('$'))) return null
  const checksum = item.checksum ? expand(item.checksum) : null
  if (checksum?.includes('$')) return null
  return [...names, checksum].filter(Boolean)
}

// What GitHub says about a release of a repository, the latest one or the one
// of a tag: its tag and asset names, or why there is none.
async function release(repository, tag = null) {
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN
  const headers = { accept: 'application/vnd.github+json', 'user-agent': 'octolab-install-catalog', ...(token && { authorization: `Bearer ${token}` }) }
  const path = tag ? `tags/${encodeURIComponent(tag)}` : 'latest'
  const res = await fetch(`https://api.github.com/repos/${repository}/releases/${path}`, { headers, signal: AbortSignal.timeout(20000) })
  if (res.status === 404) return { error: tag ? `no release ${tag}` : 'no stable release' }
  if (!res.ok) return { error: `HTTP ${res.status}` }
  const json = await res.json()
  return { tag: json.tag_name, assets: json.assets.map((a) => a.name) }
}

// Whether a file of another server answers, without downloading it; one
// retry after a pause, as for links.
async function exists(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 5000))
    try {
      const res = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'octolab-install-catalog' } })
      if (res.ok) return true
    } catch { /* retried */ }
  }
  return false
}

// Each script against GitHub. A script of a release archive asks for the
// archives of the latest release: a missing one fails, and a script with a
// notice is expected to fail, so it is reported, not counted, and a notice
// that no longer holds is flagged. A vendored tool asks for the files of its
// pinned tag: a missing one fails; a newer release upstream is only reported.
export async function releases(catalog, fetchRelease = release, fileExists = exists) {
  const report = []
  for (const item of catalog.items.filter((i) => i.kind === 'release')) {
    const latest = await fetchRelease(item.repository)
    let problem = latest.error ?? null
    if (!problem) {
      const want = expectedAssets(item, latest.tag)
      if (!want) problem = 'the script names its archives in a way catalog.mjs does not follow; check it by hand'
      else {
        const missing = want.filter((name) => !latest.assets.includes(name))
        if (missing.length) problem = `${latest.tag} lacks ${missing.join(', ')}`
      }
    }
    if (problem && item.notice) report.push(['known', `${item.name}: ${problem} (the card says so)`])
    else if (problem) report.push(['fail', `${item.name}: ${problem}`])
    else if (item.notice) report.push(['stale', `${item.name}: ${latest.tag} has every archive, but the card has a notice; is it still true?`])
    else report.push(['ok', `${item.name}: ${latest.tag} has every archive`])
  }
  // a vendored tool of another server: each file of its table answers
  for (const item of catalog.items.filter((i) => i.kind === 'vendor' && !i.repository && i.source)) {
    const missing = []
    for (const p of item.platforms) if (!await fileExists(`${item.source}/${p.file}`)) missing.push(p.file)
    if (missing.length) report.push(['fail', `${item.name}: ${item.source} lacks ${missing.join(', ')}`])
    else report.push(['ok', `${item.name}: ${item.source} has every file of ${item.version}`])
  }
  for (const item of catalog.items.filter((i) => i.kind === 'vendor' && i.repository)) {
    const pinned = await fetchRelease(item.repository, item.tag)
    if (pinned.error) {
      report.push(['fail', `${item.name}: ${pinned.error}`])
      continue
    }
    const missing = item.platforms.map((p) => p.file).filter((name) => !pinned.assets.includes(name))
    if (missing.length) {
      report.push(['fail', `${item.name}: ${item.tag} lacks ${missing.join(', ')}`])
      continue
    }
    const latest = await fetchRelease(item.repository)
    if (!latest.error && latest.tag !== item.tag) report.push(['behind', `${item.name}: pins ${item.tag}, upstream has ${latest.tag}`])
    else report.push(['ok', `${item.name}: ${item.tag} has every file`])
  }
  return report
}

async function main(mode, rest) {
  const README = join(root, 'README.md')
  switch (mode) {
    case 'check': {
      const { errors, warnings } = checkCatalog(root)
      errors.push(...readmeErrors())
      const strict = rest.includes('--strict')
      warnings.forEach((w) => console.error(`catalog: ${strict ? '' : 'warning: '}${w}`))
      errors.forEach((e) => console.error(`catalog: ${e}`))
      if (process.env.GITHUB_ACTIONS && !strict) warnings.forEach((w) => console.log(`::warning title=Catalog::${w}`))
      if (!errors.length && !warnings.length) console.log(`catalog: ${loadCatalog(root, { dates: false }).items.length} scripts, all described`)
      process.exit(errors.length || (strict && warnings.length) ? 1 : 0)
    }
    case 'readme': {
      const text = readFileSync(README, 'utf8')
      const next = renderReadme(root, text)
      if (rest.includes('--write')) {
        if (next !== text) writeFileSync(README, next)
        console.log(next === text ? 'README.md is current' : 'README.md updated')
      } else {
        process.stdout.write(next)
      }
      break
    }
    case 'assemble': {
      if (!rest[0]) throw new Error('usage: catalog.mjs assemble <site-dir>')
      const site = resolve(rest[0])
      const errors = assemble(site)
      errors.forEach((e) => console.error(`assemble: ${e}`))
      if (!errors.length) {
        const { scripts, assets } = scanScripts(root)
        console.log(`assemble: ${scripts.length} scripts and ${assets.length} other files copied into ${site}`)
      }
      process.exit(errors.length ? 1 : 0)
    }
    case 'links': {
      const urls = links(loadCatalog(root, { dates: false }))
      const check = linkChecker()
      const results = await pool([...urls], 4, async ([url, what]) => [url, what, await check(url)])
      for (const [url, what, error] of results) {
        if (error) console.error(`links: ${what} ${url}: ${error}`)
        else console.log(`links: ${what} ${url} ok`)
      }
      process.exit(results.some(([, , e]) => e) ? 1 : 0)
    }
    case 'releases': {
      const report = await releases(loadCatalog(root, { dates: false }))
      for (const [status, msg] of report) (['ok', 'behind'].includes(status) ? console.log : console.error)(`releases: ${status.padEnd(6)} ${msg}`)
      process.exit(report.some(([s]) => s === 'fail' || s === 'stale') ? 1 : 0)
    }
    case 'list': {
      for (const item of loadCatalog(root).items) {
        console.log([item.kind, item.name, item.repository ?? '-', item.version ?? (item.latest ? 'latest' : '-'), item.updated ?? '-', item.status, item.group, item.site].join('\t'))
      }
      break
    }
    default:
      console.error('usage: catalog.mjs check [--strict]|readme [--write]|assemble <site-dir>|links|releases|list')
      process.exit(2)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main(process.argv[2], process.argv.slice(3))
  } catch (e) {
    console.error(`catalog: ${e.message}`)
    process.exit(1)
  }
}
