// The sections of the page, rendered at build time from docs/catalog.json and
// the scripts of dist/ (see ../catalog.mjs).
import { resolve } from 'node:path'
import { BINDIR, KINDS, loadCatalog, STATUSES } from '../catalog.mjs'
import { scriptOrigin } from '../site.mjs'
import { FetcherToggle, ScriptCommand } from './fetcher'
import { Shelf } from './shelf'

const root = resolve(process.cwd(), '..')
const catalog = loadCatalog(root, { origin: scriptOrigin })
const base = process.env.BASE_PATH || ''
const SOURCE = 'https://github.com/octolab/install/blob/main/dist/'

const date = (day) => day && new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const host = (url) => new URL(url).host + new URL(url).pathname.replace(/\/$/, '')
const and = (list) => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
const siteLabel = (item) => !item.site ? null : item.site.startsWith('https://github.com/') ? 'Repository' : host(item.site)
// The title, linked to the project's site when there is one: a script that
// waits for its entry may have none.
const Title = ({ item }) => item.site ? <a href={item.site}>{item.title}</a> : <span>{item.title}</span>
const group = (id) => catalog.groups.find((g) => g.id === id)

function facts(item) {
  if (item.kind === 'release') {
    return [item.binaries.join(', '), item.os.join(' & '), and(item.arch), item.verifies && `${item.algorithm ?? 'checksum'} checked`].filter(Boolean)
  }
  if (item.kind === 'vendor') return [`pinned ${item.version}`, item.os.join(' & '), and(item.arch), item.verifies && `${item.algorithm} checked`].filter(Boolean)
  return [item.shell]
}

// The links every card and row ends with, in one order.
function links(item) {
  const out = item.site ? [{ href: item.site, label: siteLabel(item), main: true }] : []
  if (item.repositoryUrl && item.repositoryUrl !== item.site?.replace(/\/$/, '')) out.push({ href: item.repositoryUrl, label: 'Repository' })
  if (item.changelog) out.push({ href: item.changelog, label: 'Release notes' })
  if (item.brewUrl) out.push({ href: item.brewUrl, label: 'Homebrew' })
  if (item.skillsUrl) out.push({ href: item.skillsUrl, label: 'Agent skill' })
  out.push({ href: `${SOURCE}${item.name}`, label: 'Read the script' })
  return out
}

function Icon({ item, size }) {
  return <img className="package-icon" src={`${base}/${item.icon ?? 'icon.svg'}`} alt="" width={size} height={size} />
}

// What the script installs and when it last changed: the latest release, or
// the version a vendored tool pins; a script of install-action also names the
// release it was generated from.
function Release({ item }) {
  const parts = []
  if (item.latest && !item.notice) parts.push(<a key="latest" href={item.latest} title="The release the script installs">latest release</a>)
  if (item.release) parts.push(<a key="pin" href={item.release} title="The release the script pins">{item.version}</a>)
  else if (item.kind === 'vendor' && item.version) parts.push(<span key="pin">{item.version}</span>)
  // godownloader's header and the history of its scripts disagree on their
  // dates (dist/maintainer says 2023 in a commit of 2022): show neither
  const when = item.updated && item.generator !== 'godownloader' ? date(item.updated) : null
  if (item.generatedFrom) parts.push(<span key="from" className="version-date">script of <a href={item.generatedFrom} title="The release the script was generated from">{item.version}</a>{when && `, ${when}`}</span>)
  else if (when) parts.push(<span key="when" className="version-date">{`script of ${when}`}</span>)
  return <span className="version">{parts.flatMap((part, i) => i ? [' · ', part] : [part])}</span>
}

function Notice({ item }) {
  return item.notice ? <p className="notice" role="note"><b>Heads-up.</b> {item.notice}</p> : null
}

export function Hero() {
  const products = group('products')?.items ?? []
  const shelf = catalog.items
    .filter((i) => i.kind === 'release' && !i.notice && ['products', 'more'].includes(i.group))
    .map((item) => ({
      id: item.id,
      title: item.title,
      tagline: item.tagline,
      path: new URL(item.url).host + new URL(item.url).pathname,
      curl: item.curl,
      wget: item.wget,
      facts: `${item.repository} → ${facts(item).join(' · ')}`,
      check: item.check ?? null,
      binaries: item.binaries,
      bindir: BINDIR,
      repository: item.repository,
      latest: item.latest,
      site: item.site,
      siteLabel: siteLabel(item),
      iconSrc: `${base}/${item.icon}`,
    }))
  const first = products[0] ?? catalog.items[0]
  const systems = and([...new Set(catalog.items.filter((i) => i.kind === 'release').flatMap((i) => i.os))])
  return (
    <section className="hero">
      <div>
        <p className="eyebrow">THE INSTALL SCRIPTS OF OCTOLAB</p>
        <h1>OctoLab tools, <em>one line from your&nbsp;PATH.</em></h1>
        <p className="hero-lead">
          One shell script per tool. It finds the release on GitHub, checks the archive against the release’s checksums
          and puts the binary where you say: no package manager, and no root unless the directory asks for it.
        </p>
        <div className="hero-actions">
          {first && <ScriptCommand curl={first.curl} wget={first.wget} label={`install ${first.title}`} />}
          <a className="button-text" href="#products">Browse the catalog<span aria-hidden="true">↓</span></a>
        </div>
        <p className="hero-note">
          {catalog.counts.scripts} scripts · {catalog.counts.releases} for release archives · {systems} · free and open source
        </p>
      </div>
      {shelf.length > 0 && <Shelf items={shelf} />}
    </section>
  )
}

function ProductCard({ item }) {
  return (
    <article className="product" id={item.id} data-script={item.name}>
      <div className="product-main">
        <header className="product-head">
          <Icon item={item} size={44} />
          <div>
            <h3><Title item={item} /></h3>
            <Release item={item} />
          </div>
          <span className="kind">{KINDS[item.kind]}</span>
        </header>
        <p className="product-tagline">{item.tagline}</p>
        <p className="product-summary">{item.summary}</p>
        <Notice item={item} />
      </div>
      <div className="product-use">
        <ul className="facts" aria-label="Script facts">
          {item.repository && <li className="fact-repo">{item.repository}</li>}
          {facts(item).map((fact) => <li key={fact}>{fact}</li>)}
        </ul>
        <ScriptCommand curl={item.curl} wget={item.wget} label={`install ${item.title}`} />
        {item.check && <p className="product-check">then <code>{item.check}</code></p>}
        <nav className="product-links" aria-label={`${item.title} links`}>
          {links(item).map((link) => <a key={link.label} href={link.href}>{link.label}{link.main && <span aria-hidden="true"> ↗</span>}</a>)}
        </nav>
      </div>
    </article>
  )
}

function Row({ item }) {
  return (
    <article className={`row${item.notice ? ' row-notice' : ''}`} id={item.id} data-script={item.name}>
      <Icon item={item} size={32} />
      <div className="row-main">
        <h3>
          <Title item={item} />
          <span className={`status status-${item.status}`}>{STATUSES[item.status]}</span>
        </h3>
        <p>{item.summary}</p>
        <Notice item={item} />
        <p className="row-links">
          {links(item).filter((link) => !link.main).map((link) => <a key={link.label} href={link.href}>{link.label}</a>)}
          {item.upstream && <span>Fork of <a href={`https://github.com/${item.upstream}`}>{item.upstream}</a></span>}
        </p>
      </div>
      <div className="row-side">
        <Release item={item} />
        <ScriptCommand className="command-small" curl={item.curl} wget={item.wget} label={`install ${item.title}`} />
      </div>
    </article>
  )
}

function Heading({ group, tools = false }) {
  return (
    <div className="section-heading">
      <p className="eyebrow">{group.eyebrow}</p>
      <h2 id={`${group.id}-title`}>{group.title}</h2>
      <p className="section-lead">{group.lead}</p>
      {tools && <FetcherToggle />}
    </div>
  )
}

export function Products() {
  const g = group('products')
  if (!g?.items.length) return null
  return (
    <section className="catalog-section" id="products" aria-labelledby="products-title">
      <Heading group={g} tools />
      <div className="product-grid" data-count={g.items.length}>
        {g.items.map((item) => <ProductCard key={item.name} item={item} />)}
      </div>
    </section>
  )
}

// Every other group, in the order of catalog.json, then the scripts that wait
// for an entry. A collapsed group folds its rows away.
export function More() {
  return catalog.groups.filter((g) => g.id !== 'products' && g.items.length).map((g) => {
    const rows = <div className="rows">{g.items.map((item) => <Row key={item.name} item={item} />)}</div>
    return (
      <section className={`catalog-section${g.id === 'unlisted' ? ' catalog-unlisted' : ''}`} id={g.id} key={g.id} aria-labelledby={`${g.id}-title`}>
        <Heading group={g} />
        {g.collapsed
          ? <details className="fold"><summary>{`Show ${g.items.length} ${g.items.length === 1 ? 'script' : 'scripts'}: ${and(g.items.map((i) => i.title))}`}</summary>{rows}</details>
          : rows}
      </section>
    )
  })
}

export function Elsewhere() {
  if (!catalog.elsewhere.length) return null
  return (
    <section className="elsewhere" id="elsewhere" aria-labelledby="elsewhere-title">
      <div className="elsewhere-copy">
        <p className="eyebrow">ELSEWHERE IN OCTOLAB</p>
        <h2 id="elsewhere-title">The same tools, through other doors.</h2>
        <p>A script suits a CI runner or a machine without Homebrew. The other catalogs of OctoLab follow the releases as well.</p>
      </div>
      <ul className="elsewhere-list">
        {catalog.elsewhere.map((link) => (
          <li key={link.url}>
            <a href={link.url}><b>{link.title}</b><span aria-hidden="true"> ↗</span></a>
            <p>{link.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

// "Last change: <date>." when git knows the date, nothing otherwise.
export function Updated() {
  return catalog.updated ? <>{` Last change of a script: ${date(catalog.updated)}.`}</> : null
}
