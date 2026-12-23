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
  const loose = []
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

test('the delivery and the check share a single reader pin', () => {
  const workflows = files.map(file => readFileSync(file, 'utf8')).join('\n')
  assert.match(workflows, /uses: \.\/\.github\/actions\/reader/)
  for (const repo of ['octomation/install-action', 'octolab/hugs']) {
    const pins = [...workflows.matchAll(/uses: (\S+)@([0-9a-f]{40})/g)].filter(([, name]) => name === repo)
    assert.equal(new Set(pins.map(([, , sha]) => sha)).size, 1, repo)
  }
})
