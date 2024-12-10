'use client'

import { useSyncExternalStore } from 'react'
import { Command } from './copy'

// curl or wget: one choice for every command of the page, kept in
// localStorage. The page is rendered with curl; the choice applies after
// hydration.
const KEY = 'install.octolab.org:fetcher'
const EVENT = 'fetcher-change'
const TOOLS = ['curl', 'wget']
// the choice of this page view; localStorage only keeps it for the next one
let chosen = null

function read() {
  if (chosen) return chosen
  try {
    const value = window.localStorage.getItem(KEY)
    return TOOLS.includes(value) ? value : 'curl'
  } catch {
    return 'curl'
  }
}

function subscribe(callback) {
  // a choice made in another tab replaces the one of this view
  const fromStorage = (event) => {
    if (event.key !== KEY) return
    chosen = null
    callback()
  }
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', fromStorage)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', fromStorage)
  }
}

export function useFetcher() {
  return useSyncExternalStore(subscribe, read, () => 'curl')
}

function choose(tool) {
  chosen = tool
  try { window.localStorage.setItem(KEY, tool) } catch { /* storage blocked: the choice lasts until reload */ }
  window.dispatchEvent(new Event(EVENT))
}

export function FetcherToggle({ className = '' }) {
  const current = useFetcher()
  return (
    <div className={`fetcher ${className}`.trim()} role="group" aria-label="Download with">
      {TOOLS.map((tool) => (
        <button key={tool} type="button" aria-pressed={current === tool} onClick={() => choose(tool)}>{tool}</button>
      ))}
    </div>
  )
}

// The command of a script, with curl or wget as chosen; curl when the script
// has no wget form, as a vendored installer that downloads with curl.
export function ScriptCommand({ curl, wget, label, className }) {
  const tool = useFetcher()
  return <Command label={label} className={className}>{tool === 'wget' && wget ? wget : curl}</Command>
}
