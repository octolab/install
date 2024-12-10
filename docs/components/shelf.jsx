'use client'

import { useState } from 'react'
import { Command } from './copy'
import { FetcherToggle, ScriptCommand } from './fetcher'

// The terminal of the first screen: pick a tool, see the command that
// installs it and the one that checks it. Nothing here runs.
export function Shelf({ items }) {
  const [current, setCurrent] = useState(0)
  const item = items[current]
  const pick = (event, index) => {
    setCurrent(index)
    event.currentTarget.focus()
  }
  const onKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    const jump = { Home: 0, End: items.length - 1 }[event.key]
    if (step === undefined && jump === undefined) return
    event.preventDefault()
    const next = jump ?? (current + step + items.length) % items.length
    setCurrent(next)
    event.currentTarget.parentElement.children[next]?.focus()
  }
  return (
    <div className="shelf">
      <div className="shelf-tabs" role="tablist" aria-label="Scripts of release archives">
        {items.map((it, index) => (
          <button
            key={it.id}
            type="button"
            role="tab"
            id={`shelf-tab-${it.id}`}
            aria-selected={index === current}
            aria-controls="shelf-panel"
            tabIndex={index === current ? 0 : -1}
            onClick={(event) => pick(event, index)}
            onKeyDown={onKeyDown}
          >
            <img src={it.iconSrc} alt="" width="18" height="18" />
            <span>{it.title}</span>
          </button>
        ))}
      </div>
      <div className="terminal" role="tabpanel" id="shelf-panel" aria-labelledby={`shelf-tab-${item.id}`}>
        <div className="terminal-bar">
          <span><span className="terminal-dots" aria-hidden="true">●●●</span> sh — {item.path}</span>
          <FetcherToggle className="fetcher-dark" />
        </div>
        <div className="terminal-body">
          <p className="terminal-comment"># {item.tagline}</p>
          <ScriptCommand curl={item.curl} wget={item.wget} label={`install ${item.title}`} />
          <p className="terminal-comment"># {item.facts}</p>
          <p className="terminal-comment"># then, if {item.bindir} is on your PATH:</p>
          {item.check
            ? <Command label={`check ${item.title}`}>{item.check}</Command>
            : <Command label={`run ${item.title}`}>{`command -v ${item.binaries[0]}`}</Command>}
        </div>
        <div className="terminal-caption">
          <span>Installs the <a href={item.latest}>latest release</a> of <code>{item.repository}</code></span>
          <a href={item.site}>{item.siteLabel} <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </div>
  )
}
