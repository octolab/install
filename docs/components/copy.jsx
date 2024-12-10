'use client'

import { useEffect, useRef, useState } from 'react'

// A command to run, with a button that copies it. The `$ ` prompt is drawn
// but not copied. A long command wraps between its words, never inside one:
// `-s -- -b` must not read as `-s -` and `- -b`.
// A URL wraps only after a slash of its path, never inside `://`.
const url = (word) => {
  const [scheme, rest] = word.split('://')
  return rest.split('/').flatMap((part, i) => (i ? [<wbr key={i} />, `/${part}`] : [`${scheme}://${part}`]))
}
const tokens = (text) => text.split(' ').flatMap((word, i) => [
  i ? ' ' : null,
  word.includes('://') ? <span className="token-url" key={i}>{url(word)}</span> : <span className="token" key={i}>{word}</span>,
]).filter((part) => part !== null)
export function Command({ children, label, className = '' }) {
  const [state, setState] = useState('')
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(children)
      setState('Copied')
    } catch {
      setState('Select and copy')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState(''), 2000)
  }
  return (
    <div className={`command ${className}`.trim()}>
      <code><span aria-hidden="true">$ </span>{tokens(children)}</code>
      <button type="button" onClick={copy} aria-label={`Copy: ${label || children}`}>{state || 'Copy'}</button>
      <span className="command-status" role="status" aria-live="polite">{state}</span>
    </div>
  )
}
