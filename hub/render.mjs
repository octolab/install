// The page of install.octolab.org in the structure of the four catalogs of
// OctoLab: hero (H), just
// published (J), facets (F), theme sections (S) with the popularity frame (P),
// cards (C) with details (D), Earlier (E), Elsewhere (L), notes (N); and the
// page of each project, /catalog/<name>/, with its versions.
// Pure functions of the records, their files of history and the time of the
// build. A neighbour comes from the field neighbors of the record only.

import { description, notes, release, shelf, state, whatsNew } from './display.mjs'
import { ORIGIN } from './read.mjs'

export { ORIGIN }

// Section titles: the page's own text, one line per value of the theme
// dictionary; a new value without a line takes its own name.
const THEMES = {
  'dev-workflow': 'Your repositories and releases',
  knowledge: 'Your notes, archives and messages',
  productivity: 'Your tasks and deadlines',
  agents: 'Around AI agents',
  'go-toolkit': 'For Go developers',
  platform: 'Platform services',
}
const MORE = 'More tools'
const FAMILIES = { tact: 'Tact', sparkle: 'Sparkle', hugs: 'Hugs', lifeos: 'LifeOS' }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const host = (u) => new URL(u).host
const title = (r) => r.project.title ?? r.name
const site = (r) => r.project.url ?? `https://github.com/${r.repository}`
const fmt = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const osOf = (r) => [...new Set(r.platforms.map((p) => p.split('/')[0] === 'darwin' ? 'macOS' : p.split('/')[0] === 'linux' ? 'Linux' : p.split('/')[0]))]
const archOf = (r) => [...new Set(r.platforms.map((p) => p.split('/')[1]))]
const check = (r) => r.version_command ?? `command -v ${r.binaries[0]}`
const source = (r) => `https://github.com/octolab/install/blob/main/catalog/${r.name}/install.sh`
// The commands are those of the card's link and of the file of each
// version, as install-action wrote them: the page derives none.
const way = (install, id) => install?.find((c) => c.id === id)?.command ?? null
export const curl = (r) => way(r.link.install, 'curl')
// The page of a project: the address the neighbours link to for a card
export const projectPath = (name) => `catalog/${name}/`

const command = (text, cls = '') => `<div class="command ${cls}"><code><span>$</span> ${esc(text)}</code><button type="button">Copy</button></div>`

function icon(r, cls = '', base = '') {
  if (r.iconFile) return `<img class="icon ${cls}" src="${base}icons/${esc(r.name)}.svg" alt="" width="44" height="44">`
  if (r.project.emoji) return `<span class="icon ${cls}" aria-hidden="true">${esc(r.project.emoji)}</span>`
  return `<span class="icon hub ${cls}" aria-hidden="true">sh</span>`
}

// The neighbours of a record: its field neighbors only. No key, no block.
function also(r) {
  const n = r.neighbors, out = []
  if (n.brew) out.push(`<a href="${esc(n.brew.url)}" data-neighbour="brew">🍺 Homebrew</a>`)
  if (n.skills) out.push(`<a href="${esc(n.skills.url)}" data-neighbour="skills">🧠 Agent skills</a>`)
  if (n.vanity) out.push(`<a href="${esc(n.vanity.url)}" data-neighbour="vanity">🐹 Go module</a>`)
  return out.length ? `<div class="also"><span>ALSO</span>${out.join('')}</div>` : ''
}

// The rows of the other ways to install: the commands of the link, as the
// publisher gave them for the tag of the record.
function otherWays(r) {
  const rows = [], b = r.neighbors.brew, g = r.neighbors.vanity
  const brew = b?.install.find((c) => c.id === 'brew')
  if (brew) rows.push(`<dt><a href="${esc(b.url)}">Homebrew</a></dt><dd><code>${esc(brew.command)}</code>${b.service && b.name ? `, then <code>brew services start ${esc(b.name)}</code>` : ''}</dd>`)
  if (g) {
    const cmds = g.install.filter((c) => c.id === 'go-install' || c.id === 'go-get').map((c) => c.command)
    rows.push(`<dt><a href="${esc(g.url)}">Go</a></dt><dd>${cmds.length ? cmds.map((c) => `<code>${esc(c)}</code>`).join('<br>') : `<a href="${esc(g.url)}">${esc(g.url.replace(/^https:\/\//, '').replace(/\/$/, ''))}</a>`}</dd>`)
  }
  return rows
}

// The command that pins a release: the one of the file of history of the
// oldest release the installer installs, else of the record's own tag, as
// install-action wrote it; no file, no row.
function pin(ctx, r) {
  const versions = ctx.history?.get(r.name) ?? []
  const v = versions.find((x) => x.tag === r.since) ?? versions.find((x) => x.tag === r.tag)
  const cmd = v && versionCommand(v)
  return cmd ? `<dt>Pin ${esc(v.tag)}</dt><dd>${command(cmd, 'small')}</dd>` : null
}

function details(ctx, r) {
  const rows = [
    pin(ctx, r),
    `<dt>Checked range</dt><dd><code>${esc(r.since)}</code> – <code>${esc(r.tag)}</code>; newer releases install, the record has not checked them</dd>`,
    `<dt>Platforms</dt><dd>${r.platforms.map((p) => `<code>${esc(p)}</code>`).join(' ')}</dd>`,
    `<dt>Check</dt><dd><code>${esc(check(r))}</code></dd>`,
  ].filter(Boolean)
  rows.push(...otherWays(r))
  if (r.project.license) rows.push(`<dt>License</dt><dd><code>${esc(r.project.license)}</code></dd>`)
  rows.push(`<dt>Published</dt><dd>${fmt(r.published_at)} by <code>${esc(r.publisher)}</code>${release(r) ? ` · <a href="${esc(release(r))}">release</a>` : ''} · <a href="${source(r)}">Read the script</a></dd>`)
  rows.push(`<dt>Versions</dt><dd><a href="${projectPath(r.name)}">Every version this catalog has checked</a>, each with its command</dd>`)
  return `<details><summary>Pin a release, platforms, other ways</summary><dl class="dl">${rows.join('')}</dl></details>`
}

function facts(r) {
  return `<ul class="facts">${[r.binaries.join(', '), osOf(r).join(' & '), archOf(r).join(' and '), `${r.checksum} checked`, `releases ${r.since} – ${r.tag}`].map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`
}

function whatsNewLine(r) {
  const s = whatsNew(r)
  const n = notes(r)
  if (!s) return ''
  return `<p class="new"><b>New in ${esc(r.tag)}:</b> ${esc(s)}${n ? ` · <a href="${esc(n)}">release notes</a>` : ''}</p>`
}

// The links of a card: the site, the release note (changelog only), the
// release on GitHub (the record only), the repository, the script, the versions.
function nav(r, base = '') {
  const p = r.project, n = notes(r), rel = release(r)
  return [
    `<a href="${esc(site(r))}">${p.url ? esc(host(p.url)) : 'Repository'} ↗</a>`,
    n && `<a href="${esc(n)}">Release notes</a>`,
    rel && `<a href="${esc(rel)}">Release on GitHub</a>`,
    p.url && `<a href="https://github.com/${esc(r.repository)}">Repository</a>`,
    `<a href="${source(r)}">Read the script</a>`,
    base !== null && `<a href="${base}${projectPath(r.name)}">Versions</a>`,
  ].filter(Boolean).join('')
}

// A value of an axis outside the dictionary is shown as it is.
const familyName = (f) => FAMILIES[f] ?? f

function card(ctx, r, { popular = false, themeLine = true } = {}) {
  const p = r.project
  const d = description(r)
  const badges = [
    p.kind && `<span class="badge${p.kind === 'service' ? ' svc' : ''}">${p.kind === 'service' ? 'local service' : esc(p.kind)}</span>`,
    !['active', 'legacy'].includes(state(r)) && `<span class="badge">${esc(state(r))}</span>`,
    /^v0\./.test(r.tag) && '<span class="badge" title="From the tag">0.x</span>',
    p.family && p.family !== 'octolab' && `<span class="badge">part of ${esc(familyName(p.family))}</span>`,
  ].filter(Boolean).join('')
  return `<article class="card${popular ? ' popular' : ''}" id="tool-${esc(r.name)}" data-theme="${esc(p.theme ?? '')}" data-oses="${esc(osOf(r).join(' '))}" data-description="${d.why}">
    ${popular ? '<span class="popular-flag">Most downloaded</span>' : ''}
    <header class="head">${icon(r)}<div class="headtext">
      ${themeLine && p.theme ? `<div class="themeline">${esc(p.theme)}</div>` : ''}
      <h3><a href="${esc(site(r))}">${esc(title(r))}</a></h3>
      <div class="version"><a href="https://github.com/${esc(r.repository)}/releases/latest">latest release</a> · installer of ${release(r) ? `<a href="${esc(release(r))}">${esc(r.tag)}</a>` : esc(r.tag)}, ${fmt(r.published_at)}</div>
      ${badges ? `<div class="badges">${badges}</div>` : ''}</div></header>
    ${p.about ? `<p class="about">${esc(p.about)}</p>` : ''}
    ${d.text ? `<p class="desc">${esc(d.text)}</p>` : ''}
    ${whatsNewLine(r)}
    ${r.notice ? `<p class="heads-up"><b>Heads-up.</b> ${esc(r.notice)}</p>` : ''}
    ${facts(r)}
    ${command(curl(r))}
    <p class="then">then <code>${esc(check(r))}</code></p>
    <nav class="links">${nav(r)}</nav>
    ${also(r)}
    ${details(ctx, r)}
  </article>`
}

const byFresh = (a, b) => b.published_at.localeCompare(a.published_at) || a.name.localeCompare(b.name)

// Whether some installer installs releases before its own: only then does the
// page say it does (a claim the records support).
const older = (records) => records.some((r) => r.since !== r.tag)

function hero(ctx, live) {
  const tabs = live.slice(0, 4)
  const bins = new Set(live.flatMap((r) => r.binaries))
  const oses = [...new Set(live.flatMap(osOf))]
  const counter = live.length ? `${live.length} tool${live.length > 1 ? 's' : ''} · ${bins.size} binaries · ${esc(oses.join(' & '))} · free and open source` : 'No tool is published yet · free and open source'
  const shelfHtml = tabs.length ? `<div class="tabs" role="tablist">${tabs.map((t, i) => `<button role="tab" aria-selected="${i === 0}" data-tab="${i}">${esc(t.project.emoji ?? '')} ${esc(title(t))}</button>`).join('')}</div>` +
    tabs.map((r, i) => `<div class="terminal" data-panel="${i}"${i ? ' hidden' : ''}><div class="tbar">● ● ●&nbsp;&nbsp; install.octolab.org/${esc(r.name)}</div>
      <div class="tbody"><div class="c"># ${esc(r.project.about ?? title(r))}</div>${command(curl(r))}
        <div class="c"># ${esc(r.repository)} → ${esc(r.binaries.join(', '))} · ${esc(osOf(r).join(' & '))} · ${esc(archOf(r).join(' and '))} · ${esc(r.checksum)} checked</div>
        <div><span class="ok">✓</span> installed ${esc(r.binaries.join(', '))} into ~/.local/bin</div>
        <div><span class="ok">$</span> ${esc(check(r))}</div></div>
      <div class="tcap"><span>releases <code>${esc(r.since)}</code> – <code>${esc(r.tag)}</code></span><a href="#tool-${esc(r.name)}">${esc(title(r))} ↓</a></div></div>`).join('') : ''
  return `<section class="hero" id="hero">
    <div>
      <p class="eyebrow">THE INSTALL SCRIPTS OF OCTOLAB</p>
      <h1>OctoLab tools, <em>one line from your&nbsp;PATH.</em></h1>
      <p class="lead">One shell script per tool, published with every release. It checks the archive against the release’s checksums and puts the binaries where you say${older(live) ? ', older releases too' : ''}.</p>
      <div class="actions">${live[0] ? command(curl(live[0])) : ''}<a href="#tools">Browse the catalog ↓</a></div>
      <p class="note" id="counter">${counter}</p>
    </div>
    <div id="shelf">${shelfHtml}</div>
  </section>`
}

function just(ctx, records) {
  const recent = records.filter((r) => (ctx.now - new Date(r.published_at)) / 864e5 <= 14).slice(0, 3)
  if (!recent.length) return ''
  const ago = (d) => { const n = Math.floor((ctx.now - new Date(d)) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago` }
  return `<div class="just" id="just"><b>JUST PUBLISHED</b>${recent.map((r) => { const n = notes(r) ?? release(r); return `<span><span class="dot"></span><a href="#tool-${esc(r.name)}">${esc(title(r))} ${esc(r.tag)}</a> · ${ago(r.published_at)}${n ? ` · <a href="${esc(n)}">${notes(r) ? 'release notes' : 'release'}</a>` : ''}</span>` }).join('')}</div>`
}

// P: the most downloaded card of a group, when the build was given counts.
function withPopular(ctx, items) {
  const counted = items.filter((r) => ctx.downloads[r.name] > 0)
  if (items.length < 2 || !counted.length) return items.map((r) => [r, false])
  const top = counted.reduce((a, b) => ctx.downloads[b.name] > ctx.downloads[a.name] ? b : a)
  return [[top, true], ...items.filter((r) => r !== top).map((r) => [r, false])]
}

function tools(ctx, live) {
  if (!live.length) return `<section id="tools"><p class="eyebrow">THE TOOLS</p><h2>Published with every release.</h2>
    <div class="empty">No tool is published yet.<br><small>The addresses of older scripts still answer.</small></div></section>`
  const groups = new Map()
  for (const r of live) { const k = r.project.theme ?? null; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r) }
  const order = [...groups.keys()].sort((a, b) => (a === null) - (b === null) || groups.get(b)[0].published_at.localeCompare(groups.get(a)[0].published_at))
  const os = [...new Set(live.flatMap(osOf))]
  const facets = `<div class="facets" id="facets"><button class="chip" data-th="" aria-pressed="true">All<small>${live.length}</small></button>` +
    order.map((k) => `<button class="chip" data-th="${esc(k ?? '')}" data-none="${k === null}" aria-pressed="false">${esc(k ?? 'more tools')}<small>${groups.get(k).length}</small></button>`).join('') +
    `<div class="seg"><button data-os="" aria-pressed="true">any OS</button>${os.map((o) => `<button data-os="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</div></div>`
  // the rule of a small catalog: sections only when some theme has two live records
  const sections = [...groups.entries()].some(([k, g]) => k !== null && g.length >= 2)
  const body = !sections
    ? `<div class="grid">${withPopular(ctx, live).map(([r, p]) => card(ctx, r, { popular: p })).join('')}</div>`
    : order.map((k) => { const items = groups.get(k); return `<div class="section" data-section="${esc(k ?? '')}"><div class="section-head"><h2>${esc(k === null ? MORE : THEMES[k] ?? k)}</h2><span>${esc(k ?? 'no theme declared')} · ${items.length}</span></div>
        <div class="grid">${withPopular(ctx, items).map(([r, p]) => card(ctx, r, { popular: p, themeLine: false })).join('')}</div></div>` }).join('')
  return `<section id="tools"><p class="eyebrow">THE TOOLS</p><h2>Published with every release.</h2>${facets}<div id="live">${body}</div></section>`
}

function earlier(ctx, records) {
  const er = records.filter((r) => shelf(r) !== 'live')
  if (!er.length) return ''
  const groups = [['forks', 'Forks'], ['legacy', 'No longer developed'], ['archived', 'Archived']]
  const row = (r) => {
    const p = r.project
    return `<div class="row" id="tool-${esc(r.name)}" data-description="${description(r).why}">${icon(r)}<div><b>${esc(title(r))}</b> <span class="badge">${p.archived ? 'archived' : p.fork ? 'fork' : esc(state(r))}</span>
      <p>${esc(p.about ?? '')}${p.upstream ? ` · Fork of <a href="https://github.com/${esc(p.upstream)}">${esc(p.upstream)}</a>` : ''}${p.theme ? ` · ${esc(p.theme)}` : ''}</p>
      ${whatsNewLine(r)}
      ${r.notice ? `<p class="heads-up"><b>Heads-up.</b> ${esc(r.notice)}</p>` : ''}
      ${facts(r)}<nav class="links">${nav(r)}</nav>${also(r)}${details(ctx, r)}</div>
      ${command(curl(r), 'small')}</div>`
  }
  return `<section id="earlier" class="section"><details class="earlier"><summary>Earlier: forks and projects no longer developed · ${er.length}</summary>` +
    groups.map(([k, name]) => { const items = er.filter((r) => shelf(r) === k).sort((a, b) => a.name.localeCompare(b.name)); return items.length ? `<p class="sub">${name.toUpperCase()}</p>${items.map(row).join('')}` : '' }).join('') +
    '</details></section>'
}

const ELSEWHERE = `<section class="elsewhere" id="elsewhere">
    <div><p class="eyebrow">ELSEWHERE IN OCTOLAB</p><h2>The same tools, through other doors.</h2><p class="lead">A script suits a CI runner or a Linux box. The other catalogs follow the same releases.</p></div>
    <ul>
      <li><a href="https://brew.octolab.org/"><b>brew.octolab.org</b> ↗</a><p>The Homebrew tap: formulas, casks and services, upgraded with everything else.</p></li>
      <li><a href="https://skills.octolab.org/"><b>skills.octolab.org</b> ↗</a><p>Agent skills that teach a coding agent to use the tools.</p></li>
      <li><a href="https://go.octolab.org/"><b>go.octolab.org</b> ↗</a><p>The Go modules of OctoLab, under one import path.</p></li>
      <li><a href="https://kamil.samigullin.info/"><b>kamil.samigullin.info</b> ↗</a><p>Every release, with its notes.</p></li>
    </ul>
  </section>`

function good(ctx, records) {
  const last = records.map((r) => r.published_at).sort().at(-1)
  const old = ctx.dist.scripts
  return `<section id="notes"><p class="eyebrow">GOOD TO KNOW</p><h2>Plain text at a stable address.</h2>
    <div class="notes">
      <div><b>Pick the directory</b><p>The commands install into <code>~/.local/bin</code>: no root. Any <code>-b &lt;dir&gt;</code> works.</p></div>
      ${records.length ? `<div><b>Pin a release</b><p>Add a tag after the directory: <code>sh -s -- -b ~/.local/bin &lt;tag&gt;</code>. Each card says which releases its installer installs${older(records) ? '' : ': today each installs the release it was published with, and newer ones'}.</p></div>` : ''}
      <div><b>Or with wget</b><p><code>wget -qO- https://install.octolab.org/&lt;name&gt; | sh -s -- -b ~/.local/bin</code> does the same as the <code>curl</code> of each card.</p></div>
      <div><b>Something went wrong</b><p>An installer that fails: <a href="https://github.com/octolab/install/issues">octolab/install issues</a>. The tool itself: the repository on its card.</p></div>
      ${records.length ? `<div><b>Read before you run</b><p>Every installer is served byte for byte from <code>catalog/&lt;name&gt;/install.sh</code>; each card links it.${last ? ` Last release published here: ${fmt(last)}.` : ''}</p></div>` : ''}
      ${old.length ? `<div id="older"><b>Older addresses still answer</b><p>Scripts placed here before the records of <code>catalog/</code> answer at their addresses, without a card, until their project publishes a record: ${old.map((s) => `<code>${esc(s)}</code>`).join(', ')}.</p></div>` : ''}
      ${records.length ? `<div><b>Every checked version</b><p>Each tool has a page of the versions this catalog has checked, with the command that installs each one by the installer of its archives. The links to the other catalogs are those the project gave with its release. This page was built ${esc(stamp(ctx.now))}.</p></div>` : `<div><b>Built</b><p>This page was built ${esc(stamp(ctx.now))}.</p></div>`}
    </div>
  </section>`
}

// The time of a build, to the minute: what a visitor reads to tell a stale page.
export const stamp = (t) => `${t.toISOString().slice(0, 16).replace('T', ' ')} UTC`

// The site's own 404: GitHub Pages answers every unknown path with it.
export const notFound = () => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Not found — install.octolab.org</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/hub.css">
</head>
<body>
<main class="wrap"><section class="hero" style="display:block"><h1>Nothing here.</h1><p class="lead">No installer answers at this address. The tools and their addresses are on <a href="/">install.octolab.org</a>.</p></section></main>
</body>
</html>
`

export function page(ctx) {
  const records = [...ctx.records].sort(byFresh)
  const live = records.filter((r) => shelf(r) === 'live')
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>install.octolab.org — the install scripts of OctoLab</title>
<meta name="description" content="One shell script per OctoLab tool, published with every release and checked against its checksums.">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="hub.css">
<script src="hub.js" defer></script>
</head>
<body>
<header class="nav">
  <span class="brand"><span class="icon hub small">sh</span>install.octolab.org</span>
  <nav><a href="#tools">Tools</a>${records.some((r) => shelf(r) !== 'live') ? '<a href="#earlier">Earlier</a>' : ''}<a href="#elsewhere">Elsewhere</a></nav>
</header>
<main class="wrap">
  ${hero(ctx, live)}
  ${just(ctx, records)}
  ${live.length ? `<ol class="flow" aria-label="How a release reaches you">
    <li>signed tag<b>a release starts here</b></li><li>→</li><li>GoReleaser<b>archives and checksums</b></li><li>→</li>
    <li>install-action<b>installer + record</b></li><li>→</li><li>install.octolab.org<b>one address per tool</b></li><li>→</li><li>curl | sh<b>checked, then installed</b></li></ol>` : ''}
  ${tools(ctx, live)}
  ${earlier(ctx, records)}
  ${ELSEWHERE}
  ${good(ctx, records)}
</main>
</body>
</html>
`
}

// The command that installs one version by the installer of its layout, from
// the file of the version: the current installer at /<name>, an earlier one
// at its own path under history/.
export const versionCommand = (v) => way(v.install, 'curl')

// The page of a project, /catalog/<name>/: the card of the main page, the
// other ways from the links of the record, and the block of versions from
// the files of history/, newest first.
export function projectPage(ctx, r, versions) {
  const base = '../../'
  const p = r.project
  const d = description(r)
  const layouts = new Set(versions.map((v) => v.layout))
  const rows = versions.map((v) => {
    const note = v.notes?.url ?? v.release
    const label = v.notes?.url ? 'release notes' : 'release'
    const slogan = v.slogan ?? v.notes?.slogan ?? null
    return `<tr id="v-${esc(v.tag)}"${v.tag === r.tag ? ' class="current"' : ''}>
      <th scope="row"><code>${esc(v.tag)}</code>${v.tag === r.tag ? ' <span class="badge">current</span>' : ''}${v.profile === 'derived' ? ' <span class="badge" title="Recorded when the hub was filled, not by a publication">recorded</span>' : ''}</th>
      <td>${v.listed_at ? fmt(v.listed_at) : v.published_at ? `released ${fmt(v.published_at)}` : ''}</td>
      <td>${slogan ? esc(slogan) : ''}${note ? `${slogan ? ' · ' : ''}<a href="${esc(note)}">${label}</a>` : ''}</td>
      <td>${command(versionCommand(v), 'small')}<small>${esc(v.platforms.join(' · '))}${layouts.size > 1 ? ` · installer <a href="${base}${esc(v.installer.served)}"><code>/${esc(v.installer.served)}</code></a>` : ''}</small></td>
    </tr>`
  }).join('')
  const other = otherWays(r)
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title(r))} — install.octolab.org</title>
<meta name="description" content="${esc(p.about ?? `The installer of ${title(r)}`)} Every version this catalog has checked, with its command.">
<link rel="icon" href="${base}icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${base}hub.css">
<script src="${base}hub.js" defer></script>
</head>
<body>
<header class="nav">
  <a class="brand" href="${base}"><span class="icon hub small">sh</span>install.octolab.org</a>
  <nav><a href="${base}#tools">Tools</a><a href="#versions">Versions</a></nav>
</header>
<main class="wrap project">
  <section class="card project-card" id="tool-${esc(r.name)}" data-description="${d.why}">
    <header class="head">${icon(r, '', base)}<div class="headtext">
      ${p.theme ? `<div class="themeline">${esc(p.theme)}</div>` : ''}
      <h1>${esc(title(r))}</h1>
      <div class="version">installer of ${release(r) ? `<a href="${esc(release(r))}">${esc(r.tag)}</a>` : esc(r.tag)}, ${fmt(r.published_at)}</div></div></header>
    ${p.about ? `<p class="about">${esc(p.about)}</p>` : ''}
    ${d.text ? `<p class="desc">${esc(d.text)}</p>` : ''}
    ${whatsNewLine(r)}
    ${r.notice ? `<p class="heads-up"><b>Heads-up.</b> ${esc(r.notice)}</p>` : ''}
    ${facts(r)}
    ${command(curl(r))}
    ${way(r.link.install, 'wget') ? command(way(r.link.install, 'wget'), 'small') : ''}
    <p class="then">then <code>${esc(check(r))}</code></p>
    <nav class="links">${nav(r, null)}</nav>
    ${also(r)}
    ${other.length ? `<dl class="dl">${other.join('')}</dl>` : ''}
  </section>
  <section id="versions">
    <p class="eyebrow">VERSIONS</p>
    <h2>Every version this catalog has checked.</h2>
    <p class="lead">Each command installs that version by the installer of its archives. Newer releases than the current one install with the current installer too; the catalog has not checked them.</p>
    ${versions.length ? `<div class="versions-wrap"><table class="versions"><thead><tr><th scope="col">Version</th><th scope="col">Here since</th><th scope="col">What is new</th><th scope="col">Install this version</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<div class="empty">No version is recorded yet.<br><small>The current installer: ${command(curl(r), 'small')}</small></div>`}
  </section>
</main>
</body>
</html>
`
}
