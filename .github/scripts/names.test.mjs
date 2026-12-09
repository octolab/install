import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { collisions, ownPaths, parseOwnership, standing } from './names.mjs'

const root = join(import.meta.dirname, '../..')
const site = 'https://install.octolab.org'

test('a new installer name may take a release script of dist/, never a path the site keeps', () => {
  const sum = 'a'.repeat(64)
  const manifest = Object.fromEntries(['index.html', 'index.json', 'feed.xml', 'kit/kit.css', 'catalog/pulse/index.html', 'pulse', 'dotfiles', 'vendor/gum', '.nojekyll'].map((p) => [`${site}/${p}`, sum]))
  const own = ownPaths(manifest, site, root)
  assert.deepEqual([...own].sort(), ['.nojekyll', 'catalog', 'feed.xml', 'history', 'index.html', 'index.json', 'kit'])
  assert.deepEqual(collisions(['maintainer', 'reminders', 'indexit', 'pulse', 'godownloader', 'fresh'], root, own), [])
  assert.deepEqual(collisions(['vendor', 'dotfiles', 'lookup', 'index.json', 'kit', 'history'], root, own).map((c) => c.split(':')[0]), ['vendor', 'dotfiles', 'lookup', 'index.json', 'kit', 'history'])
  assert.throws(() => ownPaths({ 'https://install.example.org/index.html': sum }, site, root), /not a build of this showcase/)
})

test('ownership.yml: each name is yours, free or held; the file is read by its line grammar', () => {
  const text = 'indexit: {"1230552290": "octopot/indexit"}\nmaintainer: {"325270885": "octomation/maintainer"}\n'
  const { names } = parseOwnership(text)
  assert.deepEqual([...names.keys()], ['indexit', 'maintainer'])
  assert.deepEqual(standing(names, ['maintainer', 'fresh', 'indexit'], 325270885), {
    yours: ['maintainer: yours'],
    free: ['fresh: free, claimed by the first publication; a maintainer can reserve it now'],
    held: ['indexit: held by octopot/indexit (repository 1230552290)'],
  })
  // without a repository id, every line is another repository's
  assert.deepEqual(standing(names, ['maintainer'], null).held, ['maintainer: held by octomation/maintainer (repository 325270885)'])
  assert.deepEqual([...parseOwnership('').names], [])
  const expected = 'expected <name>: {"<repository id>": "owner/repo"}'
  for (const [bad, error] of [
    ['indexit: {"1": "a/b"}', `ownership.yml:1: ${expected}`],
    // file order: a malformed line wins over the missing final newline
    ['# names\nindexit: {"1": "a/b"}', `ownership.yml:1: ${expected}`],
    ['b: {"1": "a/b"}\na: {"1": "a/b"}\nc: {"1": "a/b"}', 'ownership.yml:2: a is out of order; lines are sorted by name'],
    ['a: {"1": "a/b"}\nb: {"1": "a/b"}', `ownership.yml:2: ${expected}`],
    ['# names\n', `ownership.yml:1: ${expected}`],
    ['indexit: {"01": "a/b"}\n', `ownership.yml:1: ${expected}`],
    ['indexit: {"1": "a"}\n', `ownership.yml:1: ${expected}`],
    ['b: {"1": "a/b"}\na: {"1": "a/b"}\n', 'ownership.yml:2: a is out of order; lines are sorted by name'],
    ['a: {"1": "a/b"}\na: {"1": "a/b"}\n', 'ownership.yml:2: a appears twice'],
  ]) assert.deepEqual(parseOwnership(bad), { error }, bad)
  // the file of this showcase parses, and holds every name with a card
  const own = parseOwnership(readFileSync(join(root, 'ownership.yml'), 'utf8'))
  assert.equal(own.error, undefined)
  for (const name of readdirSync(join(root, 'catalog'))) assert.ok(own.names.has(name), name)
})
