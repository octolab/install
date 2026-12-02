import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const github = join(dirname(fileURLToPath(import.meta.url)), '..')
const files = [
  ...readdirSync(join(github, 'workflows')).filter((f) => /\.ya?ml$/.test(f)).map((f) => join(github, 'workflows', f)),
  ...readdirSync(join(github, 'actions'), { withFileTypes: true }).filter((d) => d.isDirectory())
    .flatMap((d) => ['action.yml', 'action.yaml'].map((f) => join(github, 'actions', d.name, f))).filter((f) => existsSync(f)),
]

// The scripts of this repository are piped into sh: every external action runs
// at the commit of its release, so a moved tag cannot change what builds them.
// Dependabot updates the SHA and its comment together.

test('every external action is pinned by full commit SHA, with its tag in a comment', () => {
  const loose = [], used = new Set()
  for (const file of files) {
    for (const [i, line] of readFileSync(file, 'utf8').split('\n').entries()) {
      // `uses: x`, and anywhere in a flow mapping: `- { name: y, uses: x }`
      const m = /(?:^\s*(?:-\s*)?|[{,]\s*)uses:\s*([^\s,}]+)([^,}]*)/.exec(line)
      if (!m || m[1].startsWith('./')) continue
      if (!/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/.test(m[1]) || !/^\s+# v\d+\.\d+\.\d+(?:\s+# hub:.*)?$/.test(m[2])) loose.push(`${file.slice(github.length - 7)}:${i + 1}: ${line.trim()}`)
    }
  }
  assert.deepEqual(loose, [])
})

// the check of the records runs the same package by npx: pinned by commit too
// npx github:o/r#ref, npx o/r#ref and npx --package=github:o/r#ref alike
const NPX = /npx\s+(?:-(?!-package)\S+\s+)*(?:--package[= ])?((?:github:)?[\w.-]+\/[\w.-]+#\S+)/g
test('every package that npx runs is pinned by full commit SHA, the same as its action', () => {
  const loose = [], pins = []
  for (const file of files) {
    for (const [i, line] of readFileSync(file, 'utf8').split('\n').entries()) {
      for (const m of line.matchAll(NPX)) {
        const pin = /^(?:github:)?([\w.-]+\/[\w.-]+)#([0-9a-f]{40})$/.exec(m[1])
        if (!pin) loose.push(`${file.slice(github.length - 7)}:${i + 1}: ${line.trim()}`)
        else pins.push(pin.slice(1))
      }
    }
  }
  assert.deepEqual(loose, [])
  // a uses: and an npx of one action run one commit: Dependabot moves the
  // uses: line only, so a moved pin fails here
  const actions = files.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/uses:\s*([\w.-]+\/[\w.-]+)@([0-9a-f]{40})/g)].map((m) => [m[1], m[2]]))
  for (const [repo, sha] of pins) {
    for (const [r, s] of actions) if (r === repo) assert.equal(sha, s, `npx ${repo}#${sha} and uses: ${r}@${s} must name one commit`)
  }
})
