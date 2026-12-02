// The common rules of display, the same in the four catalogs of OctoLab
// (install, brew, skills, go). They decide what is shown; they never change a value of a record.

// Lower case, letters and digits only.
// Rule 1 compares in the simple mapping, code point by code point.
// The full mapping differs from the simple one only where it gives more than
// one code point (SpecialCasing.txt: U+0130 → i + U+0307); the simple one is
// its first code point there (U+0130 → i).
const lower = (t) => [...t].map((c) => [...c.toLowerCase()][0]).join('')
export const norm = (t) => lower(String(t ?? '')).replace(/[^\p{L}\p{N}]+/gu, '')

// Rules 1–3: the description, or null with the reason it is hidden.
export function description(r) {
  const p = r.project
  if (!p.description) return { text: null, why: 'none' }
  if (p.about !== null && norm(p.description) === norm(p.about)) return { text: null, why: 'equals-about' }
  if (p.title === null && p.kind !== 'template') return { text: null, why: 'template-copy' }
  if (p.fork) return { text: null, why: 'fork' }
  return { text: p.description, why: 'shown' }
}

// Rule 4: the state shown; archived wins, null status is active.
export const state = (r) => r.project.archived ? 'archived' : (r.project.status ?? 'active')

// Rule 5: what is new — the record's slogan, else the slogan of
// the link changelog the publisher gave, else none. A record of install is
// never behind its artifact (no derived record in this channel), so the
// guard of a stale derived record never fires here.
export const whatsNew = (r) => r.slogan ?? r.neighbors.changelog?.slogan ?? null

// Rule 6: two blocks. The release note only from the link
// changelog; the release on GitHub from links.release of the record, whatever
// the changelog says.
export const notes = (r) => r.neighbors.changelog?.url ?? null
export const release = (r) => r.release ?? null

// The levels of the page: Live or one subgroup of
// Earlier, from the state and the fork flag only.
export function shelf(r) {
  if (r.project.archived) return 'archived'
  if (r.project.fork) return 'forks'
  return state(r) === 'legacy' ? 'legacy' : 'live'
}
