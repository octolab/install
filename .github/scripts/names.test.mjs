import assert from 'node:assert/strict'
import { join } from 'node:path'
import { test } from 'node:test'
import { collisions, ownPaths } from './names.mjs'

const root = join(import.meta.dirname, '../..')
const site = 'https://install.octolab.org'

test('a name to admit may take a release script of dist/, never a path the site keeps', () => {
  const sum = 'a'.repeat(64)
  const manifest = Object.fromEntries(['index.html', 'index.json', 'feed.xml', 'kit/kit.css', 'catalog/pulse/index.html', 'pulse', 'dotfiles', 'vendor/gum', '.nojekyll'].map((p) => [`${site}/${p}`, sum]))
  const own = ownPaths(manifest, site, root)
  assert.deepEqual([...own].sort(), ['.nojekyll', 'catalog', 'feed.xml', 'history', 'index.html', 'index.json', 'kit'])
  assert.deepEqual(collisions(['maintainer', 'reminders', 'indexit', 'pulse', 'godownloader', 'fresh'], root, own), [])
  assert.deepEqual(collisions(['vendor', 'dotfiles', 'lookup', 'index.json', 'kit', 'history'], root, own).map((c) => c.split(':')[0]), ['vendor', 'dotfiles', 'lookup', 'index.json', 'kit', 'history'])
  assert.throws(() => ownPaths({ 'https://install.example.org/index.html': sum }, site, root), /not a build of this showcase/)
})
