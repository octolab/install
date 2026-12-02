// The page works without this file; it adds the theme toggle by query, the
// facets, the tabs of the terminal and the copy buttons.
const q = new URLSearchParams(location.search)
if (q.get('dark') === '1') document.documentElement.classList.add('dark')
if (q.get('dark') === '0') document.documentElement.classList.add('light')
document.addEventListener('DOMContentLoaded', () => {
  // ?open=1 unfolds every details: for a look at the whole card
  if (q.get('open') === '1') for (const d of document.querySelectorAll('details')) d.open = true
  for (const b of document.querySelectorAll('.command button')) b.onclick = () => { navigator.clipboard?.writeText(b.previousElementSibling.textContent.replace(/^\$\s*/, '')); b.textContent = 'Copied' }
  for (const t of document.querySelectorAll('[data-tab]')) t.onclick = () => {
    for (const x of document.querySelectorAll('[data-tab]')) x.setAttribute('aria-selected', x === t)
    for (const p of document.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== t.dataset.tab
  }
  let theme = null, os = null
  const apply = () => {
    for (const c of document.querySelectorAll('#live .card')) c.hidden = (theme !== null && c.dataset.theme !== theme) || (os && !c.dataset.oses.split(' ').includes(os))
    for (const s of document.querySelectorAll('#live .section')) s.hidden = ![...s.querySelectorAll('.card')].some((c) => !c.hidden)
  }
  for (const b of document.querySelectorAll('button[data-th]')) b.onclick = () => {
    theme = b.dataset.th === '' && b.dataset.none !== 'true' ? null : b.dataset.th
    for (const x of document.querySelectorAll('button[data-th]')) x.setAttribute('aria-pressed', x === b)
    apply()
  }
  for (const b of document.querySelectorAll('button[data-os]')) b.onclick = () => {
    os = b.dataset.os || null
    for (const x of document.querySelectorAll('button[data-os]')) x.setAttribute('aria-pressed', x === b)
    apply()
  }
})
